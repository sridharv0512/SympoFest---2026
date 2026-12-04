import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import {
  authenticateAdmin,
  type AuthenticatedRequest,
  changeAdminPassword,
  getAdminAuthStatus,
  issueAdminToken,
  issuePassDownloadToken,
  requireAdmin,
  setupFirstAdmin,
  verifyAdminToken,
  verifyPassDownloadToken,
} from './server/auth.ts';
import {
  createEvent,
  createRegistration,
  deleteEventById,
  deleteRegistrationByCode,
  DomainError,
  getAdminStats,
  getAllEvents,
  getEventByIdOrSlug,
  getRegistrationByCode,
  getSymposiumConfig,
  initializeDatabase,
  IS_POSTGRES,
  listRegistrations,
  resetAllRegistrations,
  updateEvent,
  updateRegistrationStatus,
  updateSymposiumConfig,
} from './server/db.ts';
import { generateQrDataUrl, generateRegistrationPassPdf } from './server/pdf.ts';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

const academicYearSchema = z.enum([
  '1st Year',
  '2nd Year',
  '3rd Year',
  '4th Year',
  'Postgraduate',
]);

const teamMemberSchema = z.object({
  name: z.string().trim().min(2, 'Team member name is required').max(100),
  email: z.string().trim().email('Valid team member email is required').max(150),
  department: z.string().trim().min(2, 'Department is required').max(100),
  year: academicYearSchema,
});

const registrationSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100),
  email: z.string().trim().email('Enter a valid email address').max(150),
  mobile: z
    .string()
    .trim()
    .refine(
      (val) => {
        const digits = val.replace(/\D/g, '');
        return /^[+\d\s()-]{8,20}$/.test(val) && digits.length >= 10 && digits.length <= 15;
      },
      { message: 'Enter a valid 10–15 digit mobile number' },
    ),
  college: z.string().trim().min(2, 'College name is required').max(150),
  department: z.string().trim().min(2, 'Department is required').max(100),
  academicYear: academicYearSchema,
  eventId: z.coerce.number().int().positive('Select a valid event'),
  teamName: z.string().trim().max(100).optional().nullable(),
  teamMembers: z.array(teamMemberSchema).max(6).default([]),
});

const lookupSchema = z.object({
  registrationCode: z
    .string()
    .trim()
    .regex(/^SYMP-\d{4}-\d{4,}$/i, 'Enter a valid Registration ID (e.g. SYMP-2026-0001)'),
  email: z.string().trim().email('Enter the registered email address'),
});

const adminAuthSetupSchema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(80),
  email: z.string().trim().email('Valid email is required').max(150),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

const adminLoginSchema = z.object({
  email: z.string().trim().email('Valid email is required').max(150),
  password: z.string().min(1, 'Password is required').max(128),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required').max(128),
  newPassword: z.string().min(8, 'New password must be at least 8 characters').max(128),
});

const upsertEventSchema = z.object({
  title: z.string().trim().min(3).max(120),
  category: z.string().trim().min(2).max(60),
  tagline: z.string().trim().min(5).max(180),
  shortDescription: z.string().trim().min(10).max(500),
  fullDescription: z.string().trim().min(15).max(3000),
  guidelines: z.array(z.string().trim().min(3).max(400)).min(1).max(12),
  judgingCriteria: z.array(z.string().trim().min(3).max(300)).min(1).max(10),
  isTeamEvent: z.boolean(),
  minTeamSize: z.coerce.number().int().min(1).max(10),
  maxTeamSize: z.coerce.number().int().min(1).max(10),
  maxCapacity: z.coerce.number().int().min(1).max(2000),
  eventDateLabel: z.string().trim().min(3).max(120),
  timeSlot: z.string().trim().min(3).max(120),
  venue: z.string().trim().min(3).max(150),
  prizePool: z.string().trim().min(2).max(120),
  registrationOpen: z.boolean(),
  imageUrl: z.string().trim().max(300).optional(),
  featured: z.boolean().optional(),
});

const updateConfigSchema = z.object({
  targetDateIso: z
    .string()
    .trim()
    .refine((val) => !Number.isNaN(Date.parse(val)), { message: 'Valid ISO date required' })
    .optional(),
  eventDatesLabel: z.string().trim().min(3).max(120).optional(),
  announcementText: z.string().trim().min(5).max(400).optional(),
  symposiumVenue: z.string().trim().min(3).max(160).optional(),
});

function formatZodError(err: z.ZodError): string {
  const first = err.issues[0];
  return first ? first.message : 'Invalid request payload.';
}

// Public Health & Config
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, storage: IS_POSTGRES ? 'postgres' : 'sqlite' });
});

app.get('/api/config', async (_req, res) => {
  try {
    res.json(await getSymposiumConfig());
  } catch (err) {
    console.error('Config load error:', err);
    res.status(500).json({ error: 'Unable to load symposium configuration.' });
  }
});

// Public Events
app.get('/api/events', async (_req, res) => {
  try {
    res.json({ events: await getAllEvents() });
  } catch (err) {
    console.error('Events load error:', err);
    res.status(500).json({ error: 'Unable to load symposium events.' });
  }
});

app.get('/api/events/:idOrSlug', async (req, res) => {
  try {
    const event = await getEventByIdOrSlug(req.params.idOrSlug);
    if (!event) {
      res.status(404).json({ error: 'Event not found.' });
      return;
    }
    res.json({ event });
  } catch (err) {
    console.error('Event detail error:', err);
    res.status(500).json({ error: 'Unable to load event details.' });
  }
});

// Public Registration Submission
app.post('/api/registrations', async (req, res) => {
  const parsed = registrationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: formatZodError(parsed.error) });
    return;
  }

  try {
    const registration = await createRegistration({
      ...parsed.data,
      teamName: parsed.data.teamName ?? null,
    });
    const qrDataUrl = await generateQrDataUrl(registration.registrationCode);
    const downloadToken = issuePassDownloadToken(registration.registrationCode);
    res.status(201).json({ registration, qrDataUrl, downloadToken });
  } catch (err) {
    if (err instanceof DomainError) {
      res.status(err.status).json({ error: err.message, code: err.code, ...(err.extra || {}) });
      return;
    }
    console.error('Registration error:', err);
    res.status(500).json({ error: 'Unable to complete registration. Please try again.' });
  }
});

// Public Registration ID Lookup (requires matching Registration ID + Email)
app.post('/api/registrations/lookup', async (req, res) => {
  const parsed = lookupSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: formatZodError(parsed.error) });
    return;
  }

  try {
    const registration = await getRegistrationByCode(parsed.data.registrationCode);
    if (!registration || registration.email !== parsed.data.email.trim().toLowerCase()) {
      res.status(404).json({
        error: 'No registration found matching that Registration ID and email address.',
      });
      return;
    }

    const qrDataUrl = await generateQrDataUrl(registration.registrationCode);
    const downloadToken = issuePassDownloadToken(registration.registrationCode);
    res.json({ registration, qrDataUrl, downloadToken });
  } catch (err) {
    console.error('Lookup error:', err);
    res.status(500).json({ error: 'Unable to verify registration pass.' });
  }
});

// Protected PDF Download (via signed pass token OR admin Bearer token)
app.get('/api/registrations/:code/pdf', async (req, res) => {
  const code = req.params.code.trim().toUpperCase();
  const queryToken = typeof req.query.token === 'string' ? req.query.token : '';
  const authHeader = req.headers.authorization || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  const hasValidPassToken = queryToken ? verifyPassDownloadToken(queryToken, code) : false;
  const hasValidAdminToken = bearerToken ? Boolean(verifyAdminToken(bearerToken)) : false;

  if (!hasValidPassToken && !hasValidAdminToken) {
    res.status(401).json({
      error: 'Pass verification required. Look up your pass using your Registration ID and email.',
    });
    return;
  }

  try {
    const registration = await getRegistrationByCode(code);
    if (!registration) {
      res.status(404).json({ error: 'Registration record not found.' });
      return;
    }

    const config = await getSymposiumConfig();
    const pdfBuffer = await generateRegistrationPassPdf(registration, config);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="SympoFest-Pass-${registration.registrationCode}.pdf"`,
    );
    res.setHeader('Cache-Control', 'no-store');
    res.send(pdfBuffer);
  } catch (err) {
    console.error('PDF generation error:', err);
    res.status(500).json({ error: 'Unable to generate PDF registration pass.' });
  }
});

// Admin Auth Routes
app.get('/api/admin/auth/status', async (_req, res) => {
  try {
    res.json(await getAdminAuthStatus());
  } catch (err) {
    console.error('Admin auth status error:', err);
    res.status(500).json({ error: 'Unable to check administrator status.' });
  }
});

app.post('/api/admin/auth/setup', async (req, res) => {
  const parsed = adminAuthSetupSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: formatZodError(parsed.error) });
    return;
  }

  try {
    const user = await setupFirstAdmin(parsed.data.name, parsed.data.email, parsed.data.password);
    const token = issueAdminToken(user);
    res.status(201).json({ token, user });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg === 'ADMIN_ALREADY_CLAIMED' || msg === 'ENV_PASSCODE_ACTIVE') {
      res.status(409).json({ error: 'Administrator account is already configured.' });
      return;
    }
    console.error('Admin setup error:', err);
    res.status(500).json({ error: 'Failed to configure administrator account.' });
  }
});

app.post('/api/admin/auth/login', async (req, res) => {
  const parsed = adminLoginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: formatZodError(parsed.error) });
    return;
  }

  try {
    const user = await authenticateAdmin(parsed.data.email, parsed.data.password);
    if (!user) {
      res.status(401).json({ error: 'Invalid administrator email or password.' });
      return;
    }

    const token = issueAdminToken(user);
    res.json({ token, user });
  } catch (err) {
    console.error('Admin login error:', err);
    res.status(500).json({ error: 'Unable to authenticate administrator.' });
  }
});

app.post('/api/admin/auth/change-password', requireAdmin, async (req, res) => {
  const parsed = changePasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: formatZodError(parsed.error) });
    return;
  }

  if (parsed.data.newPassword === parsed.data.currentPassword) {
    res.status(400).json({ error: 'New password must be different from your current password.' });
    return;
  }

  const adminUser = (req as AuthenticatedRequest).adminUser;
  if (!adminUser) {
    res.status(401).json({ error: 'Administrator authentication required.' });
    return;
  }

  try {
    const result = await changeAdminPassword(
      adminUser.id,
      parsed.data.currentPassword,
      parsed.data.newPassword,
    );
    if (!result.ok) {
      if (result.reason === 'ENV_PASSCODE_ACTIVE') {
        res.status(409).json({
          error:
            'Admin password is managed by the ADMIN_PASSCODE environment variable. Update it in your hosting Environment settings.',
        });
        return;
      }
      if (result.reason === 'INVALID_CURRENT_PASSWORD') {
        res.status(401).json({ error: 'Current password is incorrect.' });
        return;
      }
      res.status(404).json({ error: 'Administrator account not found.' });
      return;
    }

    res.json({ updated: true });
  } catch (err) {
    console.error('Change password error:', err);
    res.status(500).json({ error: 'Unable to update administrator password.' });
  }
});

// Protected Admin Dashboard Routes
app.get('/api/admin/stats', requireAdmin, async (_req, res) => {
  try {
    res.json(await getAdminStats());
  } catch (err) {
    console.error('Admin stats error:', err);
    res.status(500).json({ error: 'Unable to load registration statistics.' });
  }
});

app.get('/api/admin/registrations', requireAdmin, async (req, res) => {
  const search = typeof req.query.search === 'string' ? req.query.search : undefined;
  const eventId =
    typeof req.query.eventId === 'string' && /^\d+$/.test(req.query.eventId)
      ? Number(req.query.eventId)
      : undefined;
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;

  try {
    res.json({ registrations: await listRegistrations({ search, eventId, status }) });
  } catch (err) {
    console.error('Admin registrations list error:', err);
    res.status(500).json({ error: 'Unable to load registrations.' });
  }
});

app.patch('/api/admin/registrations/:code/status', requireAdmin, async (req, res) => {
  const statusSchema = z.object({
    status: z.enum(['CONFIRMED', 'CHECKED_IN', 'CANCELLED']),
  });
  const parsed = statusSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: formatZodError(parsed.error) });
    return;
  }

  try {
    const updated = await updateRegistrationStatus(req.params.code, parsed.data.status);
    if (!updated) {
      res.status(404).json({ error: 'Registration ID not found.' });
      return;
    }
    res.json({ registration: updated });
  } catch (err) {
    console.error('Registration status update error:', err);
    res.status(500).json({ error: 'Unable to update registration status.' });
  }
});

app.delete('/api/admin/registrations/:code', requireAdmin, async (req, res) => {
  try {
    const deleted = await deleteRegistrationByCode(req.params.code);
    if (!deleted) {
      res.status(404).json({ error: 'Registration ID not found.' });
      return;
    }
    res.json({ deleted: true, registrationCode: req.params.code.trim().toUpperCase() });
  } catch (err) {
    console.error('Delete registration error:', err);
    res.status(500).json({ error: 'Unable to delete registration.' });
  }
});

app.post('/api/admin/registrations/reset', requireAdmin, async (_req, res) => {
  try {
    const deletedCount = await resetAllRegistrations();
    res.json({ reset: true, deletedCount });
  } catch (err) {
    console.error('Reset registrations error:', err);
    res.status(500).json({ error: 'Unable to reset registrations.' });
  }
});

app.post('/api/admin/events', requireAdmin, async (req, res) => {
  const parsed = upsertEventSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: formatZodError(parsed.error) });
    return;
  }

  if (parsed.data.isTeamEvent && parsed.data.minTeamSize > parsed.data.maxTeamSize) {
    res.status(400).json({ error: 'Minimum team size cannot exceed maximum team size.' });
    return;
  }

  try {
    const created = await createEvent(parsed.data);
    res.status(201).json({ event: created });
  } catch (err) {
    console.error('Create event error:', err);
    res.status(500).json({ error: 'Unable to create event.' });
  }
});

app.patch('/api/admin/events/:id', requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid event ID.' });
    return;
  }

  const parsed = upsertEventSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: formatZodError(parsed.error) });
    return;
  }

  if (
    parsed.data.isTeamEvent &&
    parsed.data.minTeamSize !== undefined &&
    parsed.data.maxTeamSize !== undefined &&
    parsed.data.minTeamSize > parsed.data.maxTeamSize
  ) {
    res.status(400).json({ error: 'Minimum team size cannot exceed maximum team size.' });
    return;
  }

  try {
    const updated = await updateEvent(id, parsed.data);
    if (!updated) {
      res.status(404).json({ error: 'Event not found.' });
      return;
    }
    res.json({ event: updated });
  } catch (err) {
    console.error('Update event error:', err);
    res.status(500).json({ error: 'Unable to update event.' });
  }
});

app.delete('/api/admin/events/:id', requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid event ID.' });
    return;
  }

  try {
    const result = await deleteEventById(id);
    if (!result.deleted) {
      res.status(404).json({ error: 'Event not found.' });
      return;
    }
    res.json({
      deleted: true,
      eventId: id,
      deletedRegistrationsCount: result.deletedRegistrationsCount,
    });
  } catch (err) {
    console.error('Delete event error:', err);
    res.status(500).json({ error: 'Unable to delete event.' });
  }
});

app.patch('/api/admin/config', requireAdmin, async (req, res) => {
  const parsed = updateConfigSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: formatZodError(parsed.error) });
    return;
  }
  try {
    const config = await updateSymposiumConfig(parsed.data);
    res.json({ config });
  } catch (err) {
    console.error('Config update error:', err);
    res.status(500).json({ error: 'Unable to update symposium settings.' });
  }
});

async function startServer(): Promise<void> {
  await initializeDatabase();

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(
      `SympoFest server running at http://localhost:${port} (${IS_POSTGRES ? 'PostgreSQL' : 'SQLite'})`,
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start SympoFest server:', err);
  process.exit(1);
});
