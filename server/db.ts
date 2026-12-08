import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import type { Pool as PgPool, PoolClient } from 'pg';
import type {
  AcademicYear,
  AdminStats,
  RegistrationRecord,
  SymposiumConfig,
  SymposiumEvent,
  TeamMember,
} from '../src/types/symposium.ts';

const { Pool } = pg;

export const COLLEGE_INFO = {
  collegeName: 'Silverton Institute of Technology',
  symposiumName: 'SympoFest',
  location: 'Anna Nagar, Chennai',
  email: 'info@silverton.edu.in',
  phone: '+91 9893540326',
  website: 'www.silverton.edu.in',
} as const;

const DATABASE_URL = process.env.DATABASE_URL?.trim() || '';
export const IS_POSTGRES = DATABASE_URL.length > 0;

let pgPool: PgPool | null = null;
let sqliteDb: Database.Database | null = null;

function getPgPool(): PgPool {
  if (!pgPool) {
    const isLocal =
      /@(localhost|127\.0\.0\.1)(:|\/)/i.test(DATABASE_URL) ||
      /sslmode=disable/i.test(DATABASE_URL);
    pgPool = new Pool({
      connectionString: DATABASE_URL,
      ssl: isLocal ? undefined : { rejectUnauthorized: false },
      max: 10,
      idleTimeoutMillis: 30000,
    });
  }
  return pgPool;
}

function getSqliteDb(): Database.Database {
  if (!sqliteDb) {
    const configuredDbPath =
      process.env.SYMPOSIUM_DATABASE_PATH?.trim() || './data/sympofest.db';
    const resolvedDbPath = path.resolve(process.cwd(), configuredDbPath);
    const dbDir = path.dirname(resolvedDbPath);
    if (!fs.existsSync(dbDir)) {
      fs.mkdirSync(dbDir, { recursive: true });
    }
    sqliteDb = new Database(resolvedDbPath);
    sqliteDb.pragma('journal_mode = WAL');
    sqliteDb.pragma('foreign_keys = ON');
  }
  return sqliteDb;
}

function toPgSql(sql: string): string {
  let idx = 0;
  return sql.replace(/\?/g, () => `$${++idx}`);
}

async function dbAll<T>(sql: string, params: unknown[] = []): Promise<T[]> {
  if (IS_POSTGRES) {
    const res = await getPgPool().query(toPgSql(sql), params);
    return res.rows as T[];
  }
  return getSqliteDb().prepare(sql).all(...params) as T[];
}

async function dbGet<T>(sql: string, params: unknown[] = []): Promise<T | undefined> {
  if (IS_POSTGRES) {
    const res = await getPgPool().query(toPgSql(sql), params);
    return res.rows[0] as T | undefined;
  }
  return getSqliteDb().prepare(sql).get(...params) as T | undefined;
}

async function dbRun(
  sql: string,
  params: unknown[] = [],
): Promise<{ changes: number; lastInsertRowid?: number }> {
  if (IS_POSTGRES) {
    const res = await getPgPool().query(toPgSql(sql), params);
    return { changes: res.rowCount ?? 0 };
  }
  const info = getSqliteDb().prepare(sql).run(...params);
  return {
    changes: info.changes,
    lastInsertRowid: Number(info.lastInsertRowid),
  };
}

function normalizeTimestamp(val: unknown): string {
  if (val instanceof Date) return val.toISOString();
  return String(val ?? '');
}

const SEED_EVENTS = [
  {
    slug: '24-hour-hackathon',
    title: '24-Hour Hackathon',
    category: 'Hackathon',
    tagline: 'Build working prototypes for campus, sustainability, and industry challenges.',
    shortDescription:
      'Teams develop working prototypes addressing real-world campus, sustainability, or industry problem statements over a continuous 24-hour engineering sprint.',
    fullDescription:
      'SympoFest’s flagship 24-Hour Hackathon challenges cross-disciplinary student teams to take a problem from initial architecture to a live, testable prototype in one day and night. Problem tracks cover smart campus operations, urban climate resilience, accessible civic tooling, and industrial workflow automation. Mentors from partner engineering teams conduct midpoint architecture reviews before the final jury demonstration.',
    guidelines: [
      'Teams must consist of 2 to 4 participants from recognized engineering or science colleges.',
      'All core software, hardware integration, and design artifacts must be built during the 24-hour sprint.',
      'Open-source frameworks, public APIs, and hardware kits are permitted with clear attribution.',
      'Each team delivers a 5-minute live functional demo followed by a 3-minute technical Q&A.',
      'Bring valid college ID cards and your downloaded SympoFest Registration Pass PDF at check-in.',
    ],
    judgingCriteria: [
      'Problem Relevance & Feasibility (25%)',
      'Technical Architecture & Execution (35%)',
      'Prototype Completeness & Demo Reliability (25%)',
      'Clarity of Presentation & Impact (15%)',
    ],
    isTeamEvent: 1,
    minTeamSize: 2,
    maxTeamSize: 4,
    maxCapacity: 50,
    eventDateLabel: 'Dec 18–19, 2026 (24 Hours)',
    timeSlot: '09:30 AM Day 1 – 09:30 AM Day 2',
    venue: 'Silverton Innovation Atrium, Block A',
    prizePool: '₹50,000 + Internship Tracks',
    registrationOpen: 1,
    imageUrl: '/src/assets/images/event_hackathon_team_1796304619947.jpg',
    featured: 1,
  },
  {
    slug: 'ctf-bug-bounty',
    title: 'Capture the Flag (CTF) & Bug Bounty',
    category: 'Cybersecurity',
    tagline: 'Exploit challenges, forensic investigations, and live vulnerability patching.',
    shortDescription:
      'Participants solve cybersecurity challenges involving web security, cryptography, and digital forensics, or identify and patch vulnerabilities in intentionally vulnerable applications.',
    fullDescription:
      'Hosted inside Silverton’s dedicated Network Defense Lab, Capture the Flag (CTF) & Bug Bounty tests offensive security intuition alongside defensive remediation discipline. Round 1 runs a dynamic Jeopardy-style CTF board spanning web exploitation, applied cryptography, reverse engineering, and packet forensics. Top scorers advance to a live Bug Bounty arena where teams audit intentionally vulnerable staging services and submit reproducible patches.',
    guidelines: [
      'Open to individual competitors or teams of up to 3 participants.',
      'Participants must bring personal laptops with standard security tooling; isolated lab VPN credentials are issued on-site.',
      'Attacking symposium scoring infrastructure or interfering with fellow teams leads to immediate disqualification.',
      'Bug Bounty submissions require a clear reproduction path and a verified defensive patch.',
      'Valid college ID and SympoFest QR Registration Pass are mandatory for lab entry.',
    ],
    judgingCriteria: [
      'Verified Flag Captures & Challenge Difficulty (45%)',
      'Vulnerability Severity & Proof-of-Concept Quality (30%)',
      'Patch Accuracy Without Regressions (25%)',
    ],
    isTeamEvent: 1,
    minTeamSize: 1,
    maxTeamSize: 3,
    maxCapacity: 60,
    eventDateLabel: 'Dec 18, 2026 (Configurable)',
    timeSlot: '10:30 AM – 04:30 PM',
    venue: 'Cybersecurity Operations Lab, Block C',
    prizePool: '₹35,000 + Security Certificates',
    registrationOpen: 1,
    imageUrl: '/src/assets/images/event_ctf_cyberlab_1796304620990.jpg',
    featured: 1,
  },
  {
    slug: 'algorithmic-coding-sprint',
    title: 'Algorithmic Coding Sprint',
    category: 'Competitive Coding',
    tagline: 'High-precision problem solving across graphs, DP, and runtime optimization.',
    shortDescription:
      'An individual competitive programming contest testing algorithmic efficiency, edge-case rigor, and data structure mastery under timed test suites.',
    fullDescription:
      'Designed for programmers who thrive under strict time and memory constraints, the Algorithmic Coding Sprint comprises a 60-minute qualifier followed by a 2-hour finals leaderboard. Participants solve progressive problems covering graph traversal, dynamic programming, greedy optimization, and string algorithms in C++, Java, Python, or Rust.',
    guidelines: [
      'Strictly an individual participation event (1 participant per registration).',
      'Supported languages: C++20, Java 21, Python 3.12, and Rust.',
      'Internet access is restricted to the local judge portal and language standard documentation.',
      'Plagiarism detection runs automatically across all submissions.',
    ],
    judgingCriteria: [
      'Number of Accepted Test Suites (60%)',
      'Time & Space Complexity Efficiency (25%)',
      'Total Submission Time Penalty Tiebreaker (15%)',
    ],
    isTeamEvent: 0,
    minTeamSize: 1,
    maxTeamSize: 1,
    maxCapacity: 120,
    eventDateLabel: 'Dec 18, 2026 (Configurable)',
    timeSlot: '11:00 AM – 02:30 PM',
    venue: 'Turing Computing Hall, Block B',
    prizePool: '₹20,000 + Merit Honors',
    registrationOpen: 1,
    imageUrl: '/src/assets/images/event_coding_sprint_1796304622011.jpg',
    featured: 0,
  },
  {
    slug: 'applied-ai-ml-ideathon',
    title: 'Applied AI & ML Ideathon',
    category: 'AI & Research',
    tagline: 'Reproducible machine learning architectures for real-world engineering impact.',
    shortDescription:
      'Student teams pitch verifiable AI and machine learning system designs addressing healthcare diagnostics, precision agriculture, or civic infrastructure.',
    fullDescription:
      'The Applied AI & ML Ideathon bridges academic research and deployable engineering. Rather than high-level slide decks alone, teams present concrete model architectures, evaluation benchmarks, failure-mode mitigations, and latency budgets before a panel of faculty researchers and industry ML engineers.',
    guidelines: [
      'Teams of 2 to 3 members; interdisciplinary teams are encouraged.',
      'Submissions must include a 1-page architecture brief and benchmark plan at check-in.',
      'Pre-trained open weights are allowed; datasets and evaluation metrics must be cited transparently.',
      'Final pitch consists of 7 minutes presentation plus 5 minutes panel review.',
    ],
    judgingCriteria: [
      'Scientific Rigor & Evaluation Methodology (35%)',
      'System Feasibility & Cost/Latency Awareness (30%)',
      'Ethical Safety & Data Governance (20%)',
      'Presentation Clarity (15%)',
    ],
    isTeamEvent: 1,
    minTeamSize: 2,
    maxTeamSize: 3,
    maxCapacity: 45,
    eventDateLabel: 'Dec 19, 2026 (Configurable)',
    timeSlot: '10:00 AM – 03:00 PM',
    venue: 'Ramanujan Seminar Auditorium, Block A',
    prizePool: '₹25,000 + Research Mentorship',
    registrationOpen: 1,
    imageUrl: '/src/assets/images/event_ai_ideathon_1796304622216.jpg',
    featured: 0,
  },
  {
    slug: 'uiux-systems-designathon',
    title: 'UI/UX Systems Designathon',
    category: 'Product Design',
    tagline: 'Accessible interface systems, typography craft, and interactive prototyping.',
    shortDescription:
      'A focused 6-hour design sprint crafting high-contrast user journeys, component systems, and clickable prototypes from a live problem brief.',
    fullDescription:
      'The UI/UX Systems Designathon challenges designers and frontend thinkers to translate an unscripted civic or campus product brief into a cohesive, accessible interface system within 6 hours. Evaluators review information architecture, WCAG contrast discipline, responsive ergonomics, and interactive prototype clarity.',
    guidelines: [
      'Participate solo or in pairs (1 to 2 members).',
      'Design brief is unveiled live at the start of the session.',
      'Any standard prototyping tool (Figma, Penpot, or code prototypes) is permitted.',
      'Submissions must cover desktop and mobile viewports with documented component states.',
    ],
    judgingCriteria: [
      'Information Architecture & Task Flow Clarity (35%)',
      'Accessibility & Visual Hierarchy (30%)',
      'Component System Consistency (20%)',
      'Critique Defense (15%)',
    ],
    isTeamEvent: 1,
    minTeamSize: 1,
    maxTeamSize: 2,
    maxCapacity: 40,
    eventDateLabel: 'Dec 19, 2026 (Configurable)',
    timeSlot: '09:30 AM – 03:30 PM',
    venue: 'Design Studio 204, Block D',
    prizePool: '₹18,000 + Design Portfolio Review',
    registrationOpen: 1,
    imageUrl: '/src/assets/images/event_uiux_designathon_1796304622027.jpg',
    featured: 0,
  },
];

export async function initializeDatabase(): Promise<void> {
  if (IS_POSTGRES) {
    const pool = getPgPool();
    await pool.query(`
      CREATE TABLE IF NOT EXISTS events (
        id SERIAL PRIMARY KEY,
        slug TEXT NOT NULL UNIQUE,
        title TEXT NOT NULL,
        category TEXT NOT NULL,
        tagline TEXT NOT NULL,
        short_description TEXT NOT NULL,
        full_description TEXT NOT NULL,
        guidelines_json TEXT NOT NULL,
        judging_criteria_json TEXT NOT NULL,
        is_team_event INTEGER NOT NULL DEFAULT 0,
        min_team_size INTEGER NOT NULL DEFAULT 1,
        max_team_size INTEGER NOT NULL DEFAULT 1,
        max_capacity INTEGER NOT NULL DEFAULT 60,
        event_date_label TEXT NOT NULL,
        time_slot TEXT NOT NULL,
        venue TEXT NOT NULL,
        prize_pool TEXT NOT NULL,
        registration_open INTEGER NOT NULL DEFAULT 1,
        image_url TEXT NOT NULL,
        featured INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS participants (
        id SERIAL PRIMARY KEY,
        full_name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        mobile TEXT NOT NULL,
        college TEXT NOT NULL,
        department TEXT NOT NULL,
        academic_year TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS registrations (
        id SERIAL PRIMARY KEY,
        registration_code TEXT NOT NULL UNIQUE,
        event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE RESTRICT,
        participant_id INTEGER NOT NULL REFERENCES participants(id) ON DELETE RESTRICT,
        team_name TEXT,
        team_members_json TEXT NOT NULL DEFAULT '[]',
        status TEXT NOT NULL DEFAULT 'CONFIRMED',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE(event_id, participant_id)
      );

      CREATE INDEX IF NOT EXISTS idx_registrations_code ON registrations(registration_code);
      CREATE INDEX IF NOT EXISTS idx_registrations_event ON registrations(event_id);

      CREATE TABLE IF NOT EXISTS registration_sequences (
        year INTEGER PRIMARY KEY,
        last_number INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS administrators (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'admin',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS symposium_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
  } else {
    getSqliteDb().exec(`
      CREATE TABLE IF NOT EXISTS events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        slug TEXT NOT NULL UNIQUE,
        title TEXT NOT NULL,
        category TEXT NOT NULL,
        tagline TEXT NOT NULL,
        short_description TEXT NOT NULL,
        full_description TEXT NOT NULL,
        guidelines_json TEXT NOT NULL,
        judging_criteria_json TEXT NOT NULL,
        is_team_event INTEGER NOT NULL DEFAULT 0,
        min_team_size INTEGER NOT NULL DEFAULT 1,
        max_team_size INTEGER NOT NULL DEFAULT 1,
        max_capacity INTEGER NOT NULL DEFAULT 60,
        event_date_label TEXT NOT NULL,
        time_slot TEXT NOT NULL,
        venue TEXT NOT NULL,
        prize_pool TEXT NOT NULL,
        registration_open INTEGER NOT NULL DEFAULT 1,
        image_url TEXT NOT NULL,
        featured INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS participants (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        full_name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        mobile TEXT NOT NULL,
        college TEXT NOT NULL,
        department TEXT NOT NULL,
        academic_year TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS registrations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        registration_code TEXT NOT NULL UNIQUE,
        event_id INTEGER NOT NULL,
        participant_id INTEGER NOT NULL,
        team_name TEXT,
        team_members_json TEXT NOT NULL DEFAULT '[]',
        status TEXT NOT NULL DEFAULT 'CONFIRMED',
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE RESTRICT,
        FOREIGN KEY (participant_id) REFERENCES participants(id) ON DELETE RESTRICT,
        UNIQUE(event_id, participant_id)
      );

      CREATE INDEX IF NOT EXISTS idx_registrations_code ON registrations(registration_code);
      CREATE INDEX IF NOT EXISTS idx_registrations_event ON registrations(event_id);

      CREATE TABLE IF NOT EXISTS registration_sequences (
        year INTEGER PRIMARY KEY,
        last_number INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS administrators (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'admin',
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS symposium_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
    `);
  }

  await dbRun(
    IS_POSTGRES
      ? `INSERT INTO registration_sequences (year, last_number) VALUES (?, ?) ON CONFLICT (year) DO NOTHING`
      : `INSERT OR IGNORE INTO registration_sequences (year, last_number) VALUES (?, ?)`,
    [2026, 0],
  );

  const defaultSettings: Array<[string, string]> = [
    [
      'target_date_iso',
      process.env.SYMPOSIUM_TARGET_DATE?.trim() || '2026-12-18T09:00:00+05:30',
    ],
    ['event_dates_label', 'December 18–19, 2026 (Configurable)'],
    [
      'announcement_text',
      'Registrations are open for SympoFest 2026 at Silverton Institute of Technology, Anna Nagar, Chennai. Early team slots close December 15.',
    ],
    ['symposium_venue', 'Silverton Main Campus, Anna Nagar, Chennai'],
  ];

  const insertSettingSql = IS_POSTGRES
    ? `INSERT INTO symposium_settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO NOTHING`
    : `INSERT OR IGNORE INTO symposium_settings (key, value) VALUES (?, ?)`;

  for (const [key, value] of defaultSettings) {
    await dbRun(insertSettingSql, [key, value]);
  }

  const eventCountRow = await dbGet<{ count: number | string }>(
    `SELECT COUNT(*) AS count FROM events`,
  );
  if (Number(eventCountRow?.count ?? 0) === 0) {
    for (const ev of SEED_EVENTS) {
      await dbRun(
        `
        INSERT INTO events (
          slug, title, category, tagline, short_description, full_description,
          guidelines_json, judging_criteria_json, is_team_event, min_team_size, max_team_size,
          max_capacity, event_date_label, time_slot, venue, prize_pool,
          registration_open, image_url, featured
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
        [
          ev.slug,
          ev.title,
          ev.category,
          ev.tagline,
          ev.shortDescription,
          ev.fullDescription,
          JSON.stringify(ev.guidelines),
          JSON.stringify(ev.judgingCriteria),
          ev.isTeamEvent,
          ev.minTeamSize,
          ev.maxTeamSize,
          ev.maxCapacity,
          ev.eventDateLabel,
          ev.timeSlot,
          ev.venue,
          ev.prizePool,
          ev.registrationOpen,
          ev.imageUrl,
          ev.featured,
        ],
      );
    }
  }
}

interface RawEventRow {
  id: number;
  slug: string;
  title: string;
  category: string;
  tagline: string;
  short_description: string;
  full_description: string;
  guidelines_json: string;
  judging_criteria_json: string;
  is_team_event: number;
  min_team_size: number;
  max_team_size: number;
  max_capacity: number;
  registered_count: number | string;
  event_date_label: string;
  time_slot: string;
  venue: string;
  prize_pool: string;
  registration_open: number;
  image_url: string;
  featured: number;
  created_at: unknown;
  updated_at: unknown;
}

function safeJsonArray(value: string): string[] {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function mapEventRow(row: RawEventRow): SymposiumEvent {
  const registeredCount = Number(row.registered_count || 0);
  const maxCapacity = Number(row.max_capacity || 0);
  return {
    id: Number(row.id),
    slug: row.slug,
    title: row.title,
    category: row.category,
    tagline: row.tagline,
    shortDescription: row.short_description,
    fullDescription: row.full_description,
    guidelines: safeJsonArray(row.guidelines_json),
    judgingCriteria: safeJsonArray(row.judging_criteria_json),
    isTeamEvent: Number(row.is_team_event) === 1,
    minTeamSize: Number(row.min_team_size),
    maxTeamSize: Number(row.max_team_size),
    maxCapacity,
    registeredCount,
    spotsRemaining: Math.max(0, maxCapacity - registeredCount),
    eventDateLabel: row.event_date_label,
    timeSlot: row.time_slot,
    venue: row.venue,
    prizePool: row.prize_pool,
    registrationOpen: Number(row.registration_open) === 1,
    imageUrl: row.image_url,
    featured: Number(row.featured) === 1,
    createdAt: normalizeTimestamp(row.created_at),
    updatedAt: normalizeTimestamp(row.updated_at),
  };
}

export async function getAllEvents(): Promise<SymposiumEvent[]> {
  const rows = await dbAll<RawEventRow>(
    `
    SELECT e.*,
      COALESCE(SUM(CASE WHEN r.status != 'CANCELLED' THEN 1 ELSE 0 END), 0) AS registered_count
    FROM events e
    LEFT JOIN registrations r ON r.event_id = e.id
    GROUP BY e.id
    ORDER BY e.featured DESC, e.id ASC
  `,
  );
  return rows.map(mapEventRow);
}

export async function getEventByIdOrSlug(idOrSlug: string | number): Promise<SymposiumEvent | null> {
  const isNumeric = typeof idOrSlug === 'number' || /^\d+$/.test(String(idOrSlug));
  const row = await dbGet<RawEventRow>(
    `
    SELECT e.*,
      COALESCE(SUM(CASE WHEN r.status != 'CANCELLED' THEN 1 ELSE 0 END), 0) AS registered_count
    FROM events e
    LEFT JOIN registrations r ON r.event_id = e.id
    WHERE ${isNumeric ? 'e.id = ?' : 'e.slug = ?'}
    GROUP BY e.id
  `,
    [isNumeric ? Number(idOrSlug) : String(idOrSlug)],
  );
  return row ? mapEventRow(row) : null;
}

export async function getSymposiumConfig(): Promise<SymposiumConfig> {
  const rows = await dbAll<{ key: string; value: string }>(
    `SELECT key, value FROM symposium_settings`,
  );
  const map = new Map<string, string>(rows.map((r) => [r.key, r.value]));

  return {
    ...COLLEGE_INFO,
    targetDateIso: map.get('target_date_iso') || '2026-12-18T09:00:00+05:30',
    eventDatesLabel: map.get('event_dates_label') || 'December 18–19, 2026 (Configurable)',
    announcementText:
      map.get('announcement_text') ||
      'Registrations are open for SympoFest 2026 at Silverton Institute of Technology.',
    symposiumVenue: map.get('symposium_venue') || 'Silverton Main Campus, Anna Nagar, Chennai',
  };
}

export async function updateSymposiumConfig(updates: {
  targetDateIso?: string;
  eventDatesLabel?: string;
  announcementText?: string;
  symposiumVenue?: string;
}): Promise<SymposiumConfig> {
  const entries: Array<[string, string]> = [];
  if (updates.targetDateIso !== undefined) entries.push(['target_date_iso', updates.targetDateIso]);
  if (updates.eventDatesLabel !== undefined)
    entries.push(['event_dates_label', updates.eventDatesLabel]);
  if (updates.announcementText !== undefined)
    entries.push(['announcement_text', updates.announcementText]);
  if (updates.symposiumVenue !== undefined)
    entries.push(['symposium_venue', updates.symposiumVenue]);

  const now = new Date().toISOString();
  for (const [key, value] of entries) {
    await dbRun(
      `
      INSERT INTO symposium_settings (key, value, updated_at)
      VALUES (?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
    `,
      [key, value, now],
    );
  }
  return getSymposiumConfig();
}

export interface CreateRegistrationInput {
  fullName: string;
  email: string;
  mobile: string;
  college: string;
  department: string;
  academicYear: AcademicYear;
  eventId: number;
  teamName: string | null;
  teamMembers: TeamMember[];
}

interface RawRegistrationRow {
  id: number;
  registration_code: string;
  event_id: number;
  event_title: string;
  event_category: string;
  event_date_label: string;
  event_time_slot: string;
  event_venue: string;
  is_team_event: number;
  participant_id: number;
  full_name: string;
  email: string;
  mobile: string;
  college: string;
  department: string;
  academic_year: string;
  team_name: string | null;
  team_members_json: string;
  status: string;
  created_at: unknown;
}

function mapRegistrationRow(row: RawRegistrationRow): RegistrationRecord {
  let teamMembers: TeamMember[] = [];
  try {
    const parsed = JSON.parse(row.team_members_json);
    if (Array.isArray(parsed)) {
      teamMembers = parsed;
    }
  } catch {
    teamMembers = [];
  }

  return {
    id: Number(row.id),
    registrationCode: row.registration_code,
    eventId: Number(row.event_id),
    eventTitle: row.event_title,
    eventCategory: row.event_category,
    eventDateLabel: row.event_date_label,
    eventTimeSlot: row.event_time_slot,
    eventVenue: row.event_venue,
    isTeamEvent: Number(row.is_team_event) === 1,
    participantId: Number(row.participant_id),
    fullName: row.full_name,
    email: row.email,
    mobile: row.mobile,
    college: row.college,
    department: row.department,
    academicYear: row.academic_year as AcademicYear,
    teamName: row.team_name,
    teamMembers,
    status: (row.status as RegistrationRecord['status']) || 'CONFIRMED',
    createdAt: normalizeTimestamp(row.created_at),
  };
}

export class DomainError extends Error {
  status: number;
  code: string;
  extra?: Record<string, unknown>;

  constructor(status: number, code: string, message: string, extra?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

function validateEventEligibility(
  event: {
    id: number;
    title: string;
    registration_open: number;
    is_team_event: number;
    min_team_size: number;
    max_team_size: number;
    max_capacity: number;
  },
  input: CreateRegistrationInput,
): void {
  if (Number(event.registration_open) !== 1) {
    throw new DomainError(
      409,
      'REGISTRATION_CLOSED',
      `Registration for ${event.title} is currently closed.`,
    );
  }

  const totalTeamCount = 1 + input.teamMembers.length;
  if (Number(event.is_team_event) === 1) {
    if (
      totalTeamCount < Number(event.min_team_size) ||
      totalTeamCount > Number(event.max_team_size)
    ) {
      throw new DomainError(
        400,
        'INVALID_TEAM_SIZE',
        `${event.title} requires between ${event.min_team_size} and ${event.max_team_size} total participants (including the team lead).`,
      );
    }
    if (totalTeamCount > 1 && (!input.teamName || input.teamName.trim().length < 2)) {
      throw new DomainError(400, 'TEAM_NAME_REQUIRED', 'Please enter a valid team name.');
    }
  } else if (input.teamMembers.length > 0) {
    throw new DomainError(
      400,
      'INDIVIDUAL_EVENT_ONLY',
      `${event.title} is an individual event and does not accept additional team members.`,
    );
  }
}

async function createRegistrationPostgres(input: CreateRegistrationInput): Promise<string> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const client: PoolClient = await getPgPool().connect();

  try {
    await client.query('BEGIN');

    const evRes = await client.query(`SELECT * FROM events WHERE id = $1 FOR UPDATE`, [
      input.eventId,
    ]);
    const event = evRes.rows[0] as RawEventRow | undefined;
    if (!event) {
      throw new DomainError(404, 'EVENT_NOT_FOUND', 'Selected event does not exist.');
    }

    validateEventEligibility(event, input);

    const countRes = await client.query(
      `SELECT COUNT(*)::int AS count FROM registrations WHERE event_id = $1 AND status != 'CANCELLED'`,
      [event.id],
    );
    const currentCount = Number(countRes.rows[0]?.count ?? 0);
    if (currentCount >= Number(event.max_capacity)) {
      throw new DomainError(
        409,
        'CAPACITY_FULL',
        `${event.title} has reached its maximum capacity of ${event.max_capacity} registrations.`,
      );
    }

    const partRes = await client.query(`SELECT id FROM participants WHERE email = $1`, [
      normalizedEmail,
    ]);
    let participantId: number;

    if (partRes.rows[0]) {
      participantId = Number(partRes.rows[0].id);
      const existingRegRes = await client.query(
        `SELECT registration_code, status FROM registrations WHERE event_id = $1 AND participant_id = $2`,
        [event.id, participantId],
      );
      const existingReg = existingRegRes.rows[0] as
        | { registration_code: string; status: string }
        | undefined;

      if (existingReg && existingReg.status !== 'CANCELLED') {
        throw new DomainError(
          409,
          'DUPLICATE_REGISTRATION',
          `This email is already registered for ${event.title} (Registration ID: ${existingReg.registration_code}). Use the Pass Lookup page to download your PDF confirmation.`,
          { existingRegistrationCode: existingReg.registration_code },
        );
      }

      await client.query(
        `
        UPDATE participants
        SET full_name = $1, mobile = $2, college = $3, department = $4, academic_year = $5, updated_at = NOW()
        WHERE id = $6
      `,
        [
          input.fullName.trim(),
          input.mobile.trim(),
          input.college.trim(),
          input.department.trim(),
          input.academicYear,
          participantId,
        ],
      );

      if (existingReg && existingReg.status === 'CANCELLED') {
        await client.query(
          `DELETE FROM registrations WHERE event_id = $1 AND participant_id = $2`,
          [event.id, participantId],
        );
      }
    } else {
      const inserted = await client.query(
        `
        INSERT INTO participants (full_name, email, mobile, college, department, academic_year)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING id
      `,
        [
          input.fullName.trim(),
          normalizedEmail,
          input.mobile.trim(),
          input.college.trim(),
          input.department.trim(),
          input.academicYear,
        ],
      );
      participantId = Number(inserted.rows[0].id);
    }

    const seqRes = await client.query(
      `
      INSERT INTO registration_sequences (year, last_number) VALUES (2026, 1)
      ON CONFLICT (year) DO UPDATE SET last_number = registration_sequences.last_number + 1
      RETURNING last_number
    `,
    );
    const nextNum = Number(seqRes.rows[0].last_number);
    const registrationCode = `SYMP-2026-${String(nextNum).padStart(4, '0')}`;

    await client.query(
      `
      INSERT INTO registrations (
        registration_code, event_id, participant_id, team_name, team_members_json, status
      ) VALUES ($1, $2, $3, $4, $5, 'CONFIRMED')
    `,
      [
        registrationCode,
        event.id,
        participantId,
        input.teamName ? input.teamName.trim() : null,
        JSON.stringify(input.teamMembers),
      ],
    );

    await client.query('COMMIT');
    return registrationCode;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

function createRegistrationSqlite(input: CreateRegistrationInput): string {
  const db = getSqliteDb();
  const normalizedEmail = input.email.trim().toLowerCase();

  const runTx = db.transaction(() => {
    const event = db
      .prepare(`SELECT * FROM events WHERE id = ?`)
      .get(input.eventId) as RawEventRow | undefined;

    if (!event) {
      throw new DomainError(404, 'EVENT_NOT_FOUND', 'Selected event does not exist.');
    }

    validateEventEligibility(event, input);

    const countRow = db
      .prepare(
        `SELECT COUNT(*) AS count FROM registrations WHERE event_id = ? AND status != 'CANCELLED'`,
      )
      .get(event.id) as { count: number };

    if (countRow.count >= event.max_capacity) {
      throw new DomainError(
        409,
        'CAPACITY_FULL',
        `${event.title} has reached its maximum capacity of ${event.max_capacity} registrations.`,
      );
    }

    let participant = db
      .prepare(`SELECT id FROM participants WHERE email = ?`)
      .get(normalizedEmail) as { id: number } | undefined;

    if (participant) {
      const existingReg = db
        .prepare(
          `SELECT registration_code, status FROM registrations WHERE event_id = ? AND participant_id = ?`,
        )
        .get(event.id, participant.id) as
        | { registration_code: string; status: string }
        | undefined;

      if (existingReg && existingReg.status !== 'CANCELLED') {
        throw new DomainError(
          409,
          'DUPLICATE_REGISTRATION',
          `This email is already registered for ${event.title} (Registration ID: ${existingReg.registration_code}). Use the Pass Lookup page to download your PDF confirmation.`,
          { existingRegistrationCode: existingReg.registration_code },
        );
      }

      db.prepare(
        `
        UPDATE participants
        SET full_name = ?, mobile = ?, college = ?, department = ?, academic_year = ?, updated_at = datetime('now')
        WHERE id = ?
      `,
      ).run(
        input.fullName.trim(),
        input.mobile.trim(),
        input.college.trim(),
        input.department.trim(),
        input.academicYear,
        participant.id,
      );

      if (existingReg && existingReg.status === 'CANCELLED') {
        db.prepare(`DELETE FROM registrations WHERE event_id = ? AND participant_id = ?`).run(
          event.id,
          participant.id,
        );
      }
    } else {
      const inserted = db
        .prepare(
          `
          INSERT INTO participants (full_name, email, mobile, college, department, academic_year)
          VALUES (?, ?, ?, ?, ?, ?)
        `,
        )
        .run(
          input.fullName.trim(),
          normalizedEmail,
          input.mobile.trim(),
          input.college.trim(),
          input.department.trim(),
          input.academicYear,
        );
      participant = { id: Number(inserted.lastInsertRowid) };
    }

    db.prepare(`INSERT OR IGNORE INTO registration_sequences (year, last_number) VALUES (2026, 0)`).run();
    db.prepare(`UPDATE registration_sequences SET last_number = last_number + 1 WHERE year = 2026`).run();
    const seqRow = db
      .prepare(`SELECT last_number FROM registration_sequences WHERE year = 2026`)
      .get() as { last_number: number };

    const registrationCode = `SYMP-2026-${String(seqRow.last_number).padStart(4, '0')}`;

    db.prepare(
      `
      INSERT INTO registrations (
        registration_code, event_id, participant_id, team_name, team_members_json, status
      ) VALUES (?, ?, ?, ?, ?, 'CONFIRMED')
    `,
    ).run(
      registrationCode,
      event.id,
      participant.id,
      input.teamName ? input.teamName.trim() : null,
      JSON.stringify(input.teamMembers),
    );

    return registrationCode;
  });

  return runTx.immediate();
}

export async function createRegistration(
  input: CreateRegistrationInput,
): Promise<RegistrationRecord> {
  const code = IS_POSTGRES
    ? await createRegistrationPostgres(input)
    : createRegistrationSqlite(input);
  const created = await getRegistrationByCode(code);
  if (!created) {
    throw new Error('Failed to load created registration.');
  }
  return created;
}

export async function getRegistrationByCode(
  registrationCode: string,
): Promise<RegistrationRecord | null> {
  const normalizedCode = registrationCode.trim().toUpperCase();
  const row = await dbGet<RawRegistrationRow>(
    `
    SELECT
      r.id, r.registration_code, r.event_id,
      e.title AS event_title, e.category AS event_category,
      e.event_date_label, e.time_slot AS event_time_slot,
      e.venue AS event_venue, e.is_team_event,
      r.participant_id,
      p.full_name, p.email, p.mobile, p.college, p.department, p.academic_year,
      r.team_name, r.team_members_json, r.status, r.created_at
    FROM registrations r
    INNER JOIN events e ON e.id = r.event_id
    INNER JOIN participants p ON p.id = r.participant_id
    WHERE r.registration_code = ?
  `,
    [normalizedCode],
  );
  return row ? mapRegistrationRow(row) : null;
}

export async function listRegistrations(filters?: {
  search?: string;
  eventId?: number;
  status?: string;
}): Promise<RegistrationRecord[]> {
  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (filters?.eventId) {
    conditions.push('r.event_id = ?');
    params.push(filters.eventId);
  }

  if (filters?.status && filters.status !== 'ALL') {
    conditions.push('r.status = ?');
    params.push(filters.status);
  }

  if (filters?.search && filters.search.trim().length > 0) {
    const pattern = `%${filters.search.trim()}%`;
    const op = IS_POSTGRES ? 'ILIKE' : 'LIKE';
    conditions.push(
      `(r.registration_code ${op} ? OR p.full_name ${op} ? OR p.email ${op} ? OR p.college ${op} ? OR COALESCE(r.team_name, '') ${op} ?)`,
    );
    params.push(pattern, pattern, pattern, pattern, pattern);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const rows = await dbAll<RawRegistrationRow>(
    `
    SELECT
      r.id, r.registration_code, r.event_id,
      e.title AS event_title, e.category AS event_category,
      e.event_date_label, e.time_slot AS event_time_slot,
      e.venue AS event_venue, e.is_team_event,
      r.participant_id,
      p.full_name, p.email, p.mobile, p.college, p.department, p.academic_year,
      r.team_name, r.team_members_json, r.status, r.created_at
    FROM registrations r
    INNER JOIN events e ON e.id = r.event_id
    INNER JOIN participants p ON p.id = r.participant_id
    ${whereClause}
    ORDER BY r.id DESC
  `,
    params,
  );

  return rows.map(mapRegistrationRow);
}

export async function updateRegistrationStatus(
  registrationCode: string,
  status: RegistrationRecord['status'],
): Promise<RegistrationRecord | null> {
  const normalizedCode = registrationCode.trim().toUpperCase();
  const result = await dbRun(`UPDATE registrations SET status = ? WHERE registration_code = ?`, [
    status,
    normalizedCode,
  ]);
  if (result.changes === 0) return null;
  return getRegistrationByCode(normalizedCode);
}

export async function deleteRegistrationByCode(registrationCode: string): Promise<boolean> {
  const normalizedCode = registrationCode.trim().toUpperCase();

  if (IS_POSTGRES) {
    const client = await getPgPool().connect();
    try {
      await client.query('BEGIN');
      const existing = await client.query(
        `SELECT participant_id FROM registrations WHERE registration_code = $1`,
        [normalizedCode],
      );
      if (!existing.rows[0]) {
        await client.query('COMMIT');
        return false;
      }
      const participantId = Number(existing.rows[0].participant_id);
      await client.query(`DELETE FROM registrations WHERE registration_code = $1`, [
        normalizedCode,
      ]);
      const rem = await client.query(
        `SELECT COUNT(*)::int AS count FROM registrations WHERE participant_id = $1`,
        [participantId],
      );
      if (Number(rem.rows[0]?.count ?? 0) === 0) {
        await client.query(`DELETE FROM participants WHERE id = $1`, [participantId]);
      }
      await client.query('COMMIT');
      return true;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw err;
    } finally {
      client.release();
    }
  }

  const db = getSqliteDb();
  const tx = db.transaction(() => {
    const existing = db
      .prepare(`SELECT participant_id FROM registrations WHERE registration_code = ?`)
      .get(normalizedCode) as { participant_id: number } | undefined;
    if (!existing) return false;
    db.prepare(`DELETE FROM registrations WHERE registration_code = ?`).run(normalizedCode);
    const rem = db
      .prepare(`SELECT COUNT(*) AS count FROM registrations WHERE participant_id = ?`)
      .get(existing.participant_id) as { count: number };
    if (rem.count === 0) {
      db.prepare(`DELETE FROM participants WHERE id = ?`).run(existing.participant_id);
    }
    return true;
  });

  return tx.immediate();
}

export async function resetAllRegistrations(): Promise<number> {
  if (IS_POSTGRES) {
    const client = await getPgPool().connect();
    try {
      await client.query('BEGIN');
      const countRes = await client.query(`SELECT COUNT(*)::int AS count FROM registrations`);
      const deletedCount = Number(countRes.rows[0]?.count ?? 0);
      await client.query(`DELETE FROM registrations`);
      await client.query(`DELETE FROM participants`);
      await client.query(
        `INSERT INTO registration_sequences (year, last_number) VALUES (2026, 0) ON CONFLICT (year) DO UPDATE SET last_number = 0`,
      );
      await client.query(
        `SELECT CASE WHEN pg_get_serial_sequence('registrations', 'id') IS NOT NULL THEN setval(pg_get_serial_sequence('registrations', 'id'), 1, false) END`,
      );
      await client.query(
        `SELECT CASE WHEN pg_get_serial_sequence('participants', 'id') IS NOT NULL THEN setval(pg_get_serial_sequence('participants', 'id'), 1, false) END`,
      );
      await client.query('COMMIT');
      return deletedCount;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw err;
    } finally {
      client.release();
    }
  }

  const db = getSqliteDb();
  const tx = db.transaction(() => {
    const countRow = db.prepare(`SELECT COUNT(*) AS count FROM registrations`).get() as {
      count: number;
    };
    db.prepare(`DELETE FROM registrations`).run();
    db.prepare(`DELETE FROM participants`).run();
    db.prepare(
      `INSERT OR REPLACE INTO registration_sequences (year, last_number) VALUES (2026, 0)`,
    ).run();
    const hasSeqTable = db
      .prepare(`SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'sqlite_sequence'`)
      .get();
    if (hasSeqTable) {
      db.prepare(`DELETE FROM sqlite_sequence WHERE name IN ('registrations', 'participants')`).run();
    }
    return countRow.count;
  });

  return tx.immediate();
}

export interface UpsertEventInput {
  title: string;
  category: string;
  tagline: string;
  shortDescription: string;
  fullDescription: string;
  guidelines: string[];
  judgingCriteria: string[];
  isTeamEvent: boolean;
  minTeamSize: number;
  maxTeamSize: number;
  maxCapacity: number;
  eventDateLabel: string;
  timeSlot: string;
  venue: string;
  prizePool: string;
  registrationOpen: boolean;
  imageUrl?: string;
  featured?: boolean;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

export async function createEvent(input: UpsertEventInput): Promise<SymposiumEvent> {
  const baseSlug = slugify(input.title) || 'symposium-event';
  let slug = baseSlug;
  let suffix = 2;
  while (await dbGet(`SELECT 1 FROM events WHERE slug = ?`, [slug])) {
    slug = `${baseSlug}-${suffix++}`;
  }

  const defaultImage = '/src/assets/images/hero_symposium_auditorium_1796304620679.jpg';
  const values = [
    slug,
    input.title.trim(),
    input.category.trim(),
    input.tagline.trim(),
    input.shortDescription.trim(),
    input.fullDescription.trim(),
    JSON.stringify(input.guidelines),
    JSON.stringify(input.judgingCriteria),
    input.isTeamEvent ? 1 : 0,
    input.isTeamEvent ? input.minTeamSize : 1,
    input.isTeamEvent ? input.maxTeamSize : 1,
    input.maxCapacity,
    input.eventDateLabel.trim(),
    input.timeSlot.trim(),
    input.venue.trim(),
    input.prizePool.trim(),
    input.registrationOpen ? 1 : 0,
    input.imageUrl?.trim() || defaultImage,
    input.featured ? 1 : 0,
  ];

  if (IS_POSTGRES) {
    const row = await dbGet<{ id: number }>(
      `
      INSERT INTO events (
        slug, title, category, tagline, short_description, full_description,
        guidelines_json, judging_criteria_json, is_team_event, min_team_size, max_team_size,
        max_capacity, event_date_label, time_slot, venue, prize_pool,
        registration_open, image_url, featured
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      RETURNING id
    `,
      values,
    );
    const created = await getEventByIdOrSlug(Number(row?.id));
    if (!created) throw new Error('Failed to retrieve created event.');
    return created;
  }

  const result = await dbRun(
    `
    INSERT INTO events (
      slug, title, category, tagline, short_description, full_description,
      guidelines_json, judging_criteria_json, is_team_event, min_team_size, max_team_size,
      max_capacity, event_date_label, time_slot, venue, prize_pool,
      registration_open, image_url, featured
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `,
    values,
  );
  const created = await getEventByIdOrSlug(Number(result.lastInsertRowid));
  if (!created) throw new Error('Failed to retrieve created event.');
  return created;
}

export async function updateEvent(
  eventId: number,
  input: Partial<UpsertEventInput>,
): Promise<SymposiumEvent | null> {
  const existing = await getEventByIdOrSlug(eventId);
  if (!existing) return null;

  const isTeam = input.isTeamEvent ?? existing.isTeamEvent;
  const minTeam = isTeam ? input.minTeamSize ?? existing.minTeamSize : 1;
  const maxTeam = isTeam ? input.maxTeamSize ?? existing.maxTeamSize : 1;

  await dbRun(
    `
    UPDATE events SET
      title = ?,
      category = ?,
      tagline = ?,
      short_description = ?,
      full_description = ?,
      guidelines_json = ?,
      judging_criteria_json = ?,
      is_team_event = ?,
      min_team_size = ?,
      max_team_size = ?,
      max_capacity = ?,
      event_date_label = ?,
      time_slot = ?,
      venue = ?,
      prize_pool = ?,
      registration_open = ?,
      image_url = ?,
      featured = ?,
      updated_at = ?
    WHERE id = ?
  `,
    [
      (input.title ?? existing.title).trim(),
      (input.category ?? existing.category).trim(),
      (input.tagline ?? existing.tagline).trim(),
      (input.shortDescription ?? existing.shortDescription).trim(),
      (input.fullDescription ?? existing.fullDescription).trim(),
      JSON.stringify(input.guidelines ?? existing.guidelines),
      JSON.stringify(input.judgingCriteria ?? existing.judgingCriteria),
      isTeam ? 1 : 0,
      minTeam,
      maxTeam,
      input.maxCapacity ?? existing.maxCapacity,
      (input.eventDateLabel ?? existing.eventDateLabel).trim(),
      (input.timeSlot ?? existing.timeSlot).trim(),
      (input.venue ?? existing.venue).trim(),
      (input.prizePool ?? existing.prizePool).trim(),
      (input.registrationOpen ?? existing.registrationOpen) ? 1 : 0,
      (input.imageUrl ?? existing.imageUrl).trim(),
      (input.featured ?? existing.featured) ? 1 : 0,
      new Date().toISOString(),
      eventId,
    ],
  );

  return getEventByIdOrSlug(eventId);
}

export async function deleteEventById(
  eventId: number,
): Promise<{ deleted: boolean; deletedRegistrationsCount: number }> {
  if (IS_POSTGRES) {
    const client = await getPgPool().connect();
    try {
      await client.query('BEGIN');
      const existing = await client.query(`SELECT id FROM events WHERE id = $1 FOR UPDATE`, [
        eventId,
      ]);
      if (!existing.rows[0]) {
        await client.query('COMMIT');
        return { deleted: false, deletedRegistrationsCount: 0 };
      }

      const affectedParts = await client.query(
        `SELECT DISTINCT participant_id FROM registrations WHERE event_id = $1`,
        [eventId],
      );
      const participantIds = affectedParts.rows.map((r) => Number(r.participant_id));

      const delRegs = await client.query(`DELETE FROM registrations WHERE event_id = $1`, [
        eventId,
      ]);
      const deletedRegistrationsCount = delRegs.rowCount ?? 0;

      await client.query(`DELETE FROM events WHERE id = $1`, [eventId]);

      if (participantIds.length > 0) {
        await client.query(
          `
          DELETE FROM participants
          WHERE id = ANY($1::int[])
            AND NOT EXISTS (
              SELECT 1 FROM registrations r WHERE r.participant_id = participants.id
            )
        `,
          [participantIds],
        );
      }

      await client.query('COMMIT');
      return { deleted: true, deletedRegistrationsCount };
    } catch (err) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw err;
    } finally {
      client.release();
    }
  }

  const db = getSqliteDb();
  const tx = db.transaction(() => {
    const existing = db.prepare(`SELECT id FROM events WHERE id = ?`).get(eventId) as
      | { id: number }
      | undefined;
    if (!existing) {
      return { deleted: false, deletedRegistrationsCount: 0 };
    }

    const affectedParts = db
      .prepare(`SELECT DISTINCT participant_id FROM registrations WHERE event_id = ?`)
      .all(eventId) as Array<{ participant_id: number }>;

    const delRegs = db.prepare(`DELETE FROM registrations WHERE event_id = ?`).run(eventId);
    db.prepare(`DELETE FROM events WHERE id = ?`).run(eventId);

    for (const row of affectedParts) {
      const rem = db
        .prepare(`SELECT COUNT(*) AS count FROM registrations WHERE participant_id = ?`)
        .get(row.participant_id) as { count: number };
      if (rem.count === 0) {
        db.prepare(`DELETE FROM participants WHERE id = ?`).run(row.participant_id);
      }
    }

    return { deleted: true, deletedRegistrationsCount: delRegs.changes };
  });

  return tx.immediate();
}

export async function getAdminStats(): Promise<AdminStats> {
  const [events, totalRow, allRegs] = await Promise.all([
    getAllEvents(),
    dbGet<{
      total: number | string;
      confirmed: number | string | null;
      checked_in: number | string | null;
      unique_participants: number | string;
    }>(
      `
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'CONFIRMED' THEN 1 ELSE 0 END) AS confirmed,
        SUM(CASE WHEN status = 'CHECKED_IN' THEN 1 ELSE 0 END) AS checked_in,
        COUNT(DISTINCT participant_id) AS unique_participants
      FROM registrations
      WHERE status != 'CANCELLED'
    `,
    ),
    listRegistrations(),
  ]);

  return {
    totalRegistrations: Number(totalRow?.total || 0),
    confirmedRegistrations: Number(totalRow?.confirmed || 0),
    checkedInCount: Number(totalRow?.checked_in || 0),
    uniqueParticipants: Number(totalRow?.unique_participants || 0),
    totalEvents: events.length,
    openEvents: events.filter((e) => e.registrationOpen).length,
    totalCapacity: events.reduce((acc, e) => acc + e.maxCapacity, 0),
    perEvent: events.map((e) => ({
      eventId: e.id,
      title: e.title,
      category: e.category,
      registeredCount: e.registeredCount,
      maxCapacity: e.maxCapacity,
      registrationOpen: e.registrationOpen,
    })),
    recentRegistrations: allRegs.slice(0, 8),
  };
}

// Administrator DB helpers (used by server/auth.ts)
export async function getAdminSummaryDb(): Promise<{
  count: number;
  firstEmail: string | null;
}> {
  const [countRow, firstAdmin] = await Promise.all([
    dbGet<{ count: number | string }>(`SELECT COUNT(*) AS count FROM administrators`),
    dbGet<{ email: string }>(`SELECT email FROM administrators ORDER BY id ASC LIMIT 1`),
  ]);
  return {
    count: Number(countRow?.count ?? 0),
    firstEmail: firstAdmin?.email || null,
  };
}

export async function createFirstAdminRecordDb(
  name: string,
  normalizedEmail: string,
  passwordHash: string,
): Promise<{ id: number; name: string; email: string; role: string }> {
  if (IS_POSTGRES) {
    const client = await getPgPool().connect();
    try {
      await client.query('BEGIN');
      await client.query('LOCK TABLE administrators IN SHARE ROW EXCLUSIVE MODE');
      const countRes = await client.query(`SELECT COUNT(*)::int AS count FROM administrators`);
      if (Number(countRes.rows[0]?.count ?? 0) > 0) {
        throw new Error('ADMIN_ALREADY_CLAIMED');
      }
      const res = await client.query(
        `INSERT INTO administrators (name, email, password_hash, role) VALUES ($1, $2, $3, 'super_admin') RETURNING id`,
        [name, normalizedEmail, passwordHash],
      );
      await client.query('COMMIT');
      return {
        id: Number(res.rows[0].id),
        name,
        email: normalizedEmail,
        role: 'super_admin',
      };
    } catch (err) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw err;
    } finally {
      client.release();
    }
  }

  const db = getSqliteDb();
  const tx = db.transaction(() => {
    const countRow = db.prepare(`SELECT COUNT(*) AS count FROM administrators`).get() as {
      count: number;
    };
    if (countRow.count > 0) {
      throw new Error('ADMIN_ALREADY_CLAIMED');
    }
    const result = db
      .prepare(
        `INSERT INTO administrators (name, email, password_hash, role) VALUES (?, ?, ?, 'super_admin')`,
      )
      .run(name, normalizedEmail, passwordHash);

    return {
      id: Number(result.lastInsertRowid),
      name,
      email: normalizedEmail,
      role: 'super_admin',
    };
  });

  return tx.immediate();
}

export async function findAdminByEmailDb(normalizedEmail: string): Promise<{
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: string;
} | null> {
  const row = await dbGet<{
    id: number;
    name: string;
    email: string;
    password_hash: string;
    role: string;
  }>(`SELECT id, name, email, password_hash, role FROM administrators WHERE email = ?`, [
    normalizedEmail,
  ]);
  return row || null;
}

export async function findAdminByIdDb(adminId: number): Promise<{
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: string;
} | null> {
  const row = await dbGet<{
    id: number;
    name: string;
    email: string;
    password_hash: string;
    role: string;
  }>(`SELECT id, name, email, password_hash, role FROM administrators WHERE id = ?`, [adminId]);
  return row || null;
}

export async function updateAdminPasswordHashDb(
  adminId: number,
  passwordHash: string,
): Promise<boolean> {
  const res = await dbRun(`UPDATE administrators SET password_hash = ? WHERE id = ?`, [
    passwordHash,
    adminId,
  ]);
  return res.changes > 0;
}
