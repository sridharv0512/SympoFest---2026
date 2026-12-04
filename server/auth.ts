import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import {
  createFirstAdminRecordDb,
  findAdminByEmailDb,
  findAdminByIdDb,
  getAdminSummaryDb,
  updateAdminPasswordHashDb,
} from './db.ts';
import type { AdminAuthStatus, AdminUser } from '../src/types/symposium.ts';

const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

function getSigningSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  return envSecret && envSecret.length >= 16 ? envSecret : EPHEMERAL_SESSION_SECRET;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

function timingSafeStringCompare(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

export async function getAdminAuthStatus(): Promise<AdminAuthStatus> {
  const envPasscode = process.env.ADMIN_PASSCODE?.trim() || '';
  const envPasscodeConfigured = envPasscode.length > 0;
  const summary = await getAdminSummaryDb();

  return {
    needsSetup: !envPasscodeConfigured && summary.count === 0,
    envPasscodeConfigured,
    adminEmailHint: envPasscodeConfigured
      ? process.env.ADMIN_EMAIL?.trim() || 'admin@silverton.edu.in'
      : summary.firstEmail,
  };
}

export async function setupFirstAdmin(
  name: string,
  email: string,
  password: string,
): Promise<AdminUser> {
  const envPasscode = process.env.ADMIN_PASSCODE?.trim() || '';
  if (envPasscode.length > 0) {
    throw new Error('ENV_PASSCODE_ACTIVE');
  }
  const normalizedEmail = email.trim().toLowerCase();
  const passwordHash = hashPassword(password);
  return createFirstAdminRecordDb(name.trim(), normalizedEmail, passwordHash);
}

export async function authenticateAdmin(
  email: string,
  password: string,
): Promise<AdminUser | null> {
  const normalizedEmail = email.trim().toLowerCase();
  const envPasscode = process.env.ADMIN_PASSCODE?.trim() || '';

  if (envPasscode.length > 0) {
    const configuredEmail = (
      process.env.ADMIN_EMAIL?.trim() || 'admin@silverton.edu.in'
    ).toLowerCase();
    if (
      timingSafeStringCompare(normalizedEmail, configuredEmail) &&
      timingSafeStringCompare(password, envPasscode)
    ) {
      return {
        id: 0,
        name: 'Symposium Administrator',
        email: configuredEmail,
        role: 'super_admin',
      };
    }
    return null;
  }

  const row = await findAdminByEmailDb(normalizedEmail);
  if (!row) return null;
  if (!verifyPassword(password, row.password_hash)) return null;

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
  };
}

export async function changeAdminPassword(
  adminId: number,
  currentPassword: string,
  newPassword: string,
): Promise<{
  ok: boolean;
  reason?: 'ENV_PASSCODE_ACTIVE' | 'NOT_FOUND' | 'INVALID_CURRENT_PASSWORD';
}> {
  const envPasscode = process.env.ADMIN_PASSCODE?.trim() || '';
  if (envPasscode.length > 0) {
    return { ok: false, reason: 'ENV_PASSCODE_ACTIVE' };
  }

  const row = await findAdminByIdDb(adminId);
  if (!row) {
    return { ok: false, reason: 'NOT_FOUND' };
  }

  if (!verifyPassword(currentPassword, row.password_hash)) {
    return { ok: false, reason: 'INVALID_CURRENT_PASSWORD' };
  }

  const nextHash = hashPassword(newPassword);
  const updated = await updateAdminPasswordHashDb(row.id, nextHash);
  return updated ? { ok: true } : { ok: false, reason: 'NOT_FOUND' };
}

interface AdminTokenPayload {
  type: 'admin';
  sub: number;
  name: string;
  email: string;
  role: string;
  exp: number;
}

interface PassTokenPayload {
  type: 'pass';
  code: string;
  exp: number;
}

function signPayload(payload: object): string {
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySignedPayload<T>(token: string): T | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');
  if (!timingSafeStringCompare(sig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as T & {
      exp?: number;
    };
    if (!parsed || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function issueAdminToken(user: AdminUser): string {
  const payload: AdminTokenPayload = {
    type: 'admin',
    sub: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    exp: Date.now() + 8 * 60 * 60 * 1000,
  };
  return signPayload(payload);
}

export function verifyAdminToken(token: string): AdminUser | null {
  const payload = verifySignedPayload<AdminTokenPayload>(token);
  if (!payload || payload.type !== 'admin') return null;
  return {
    id: payload.sub,
    name: payload.name,
    email: payload.email,
    role: payload.role,
  };
}

export function issuePassDownloadToken(registrationCode: string): string {
  const payload: PassTokenPayload = {
    type: 'pass',
    code: registrationCode.trim().toUpperCase(),
    exp: Date.now() + 30 * 60 * 1000,
  };
  return signPayload(payload);
}

export function verifyPassDownloadToken(token: string, registrationCode: string): boolean {
  const payload = verifySignedPayload<PassTokenPayload>(token);
  if (!payload || payload.type !== 'pass') return false;
  return payload.code === registrationCode.trim().toUpperCase();
}

export interface AuthenticatedRequest extends Request {
  adminUser?: AdminUser;
}

export function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Administrator authentication required.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const user = verifyAdminToken(token);
  if (!user) {
    res.status(401).json({ error: 'Invalid or expired administrator session.' });
    return;
  }
  req.adminUser = user;
  next();
}
