import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

function openDatabaseInDir(dir: string): DatabaseSync {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const probePath = path.join(dir, `.write-test-${process.pid}`);
  fs.writeFileSync(probePath, '1');
  fs.unlinkSync(probePath);

  const dbFile = path.join(dir, 'yetmari.db');
  const instance = new DatabaseSync(dbFile);
  try {
    instance.exec('PRAGMA journal_mode = WAL;');
  } catch (walErr) {
    console.warn('SQLite WAL mode unsupported on this filesystem; using default journal mode.', walErr);
  }
  instance.exec('PRAGMA foreign_keys = ON;');
  return instance;
}

function initDatabase(): DatabaseSync {
  const preferred = process.env.DATA_DIR
    ? path.resolve(process.env.DATA_DIR)
    : path.resolve(process.cwd(), 'data');
  try {
    return openDatabaseInDir(preferred);
  } catch (err) {
    const fallback = path.join(os.tmpdir(), 'alfewz-data');
    console.warn(`Preferred data dir "${preferred}" failed (${err instanceof Error ? err.message : 'unknown'}); falling back to "${fallback}".`);
    return openDatabaseInDir(fallback);
  }
}

export const db = initDatabase();

db.exec(`

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS controllers (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'supervisor',
    branch TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    access_token TEXT NOT NULL UNIQUE,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    last_active_at TEXT
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    role TEXT NOT NULL,
    controller_id TEXT REFERENCES controllers(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS students (
    id TEXT PRIMARY KEY,
    student_code TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    qiraat_level TEXT NOT NULL DEFAULT '',
    class_time TEXT NOT NULL DEFAULT '',
    ustaz_name TEXT NOT NULL DEFAULT '',
    supervisor_id TEXT REFERENCES controllers(id) ON DELETE SET NULL,
    parent_phone TEXT NOT NULL DEFAULT '',
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS weekly_records (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    week_start TEXT NOT NULL,
    supervisor_id TEXT REFERENCES controllers(id) ON DELETE SET NULL,
    ustaz_name TEXT NOT NULL DEFAULT '',
    qiraat_level TEXT NOT NULL DEFAULT '',
    class_time TEXT NOT NULL DEFAULT '',
    link_status TEXT NOT NULL DEFAULT 'not_sent',
    day1 TEXT NOT NULL DEFAULT '',
    day2 TEXT NOT NULL DEFAULT '',
    day3 TEXT NOT NULL DEFAULT '',
    day4 TEXT NOT NULL DEFAULT '',
    day5 TEXT NOT NULL DEFAULT '',
    lifecycle_tags TEXT NOT NULL DEFAULT '["active"]',
    followup_status TEXT NOT NULL DEFAULT 'pending',
    followup_reason TEXT NOT NULL DEFAULT '',
    followup_notes TEXT NOT NULL DEFAULT '',
    qa_status TEXT NOT NULL DEFAULT 'pending',
    qa_note TEXT NOT NULL DEFAULT '',
    qa_reviewed_by TEXT NOT NULL DEFAULT '',
    qa_reviewed_at TEXT,
    updated_at TEXT NOT NULL,
    UNIQUE(student_id, week_start)
  );

  CREATE TABLE IF NOT EXISTS transfers (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    student_name TEXT NOT NULL,
    student_code TEXT NOT NULL,
    from_supervisor_id TEXT REFERENCES controllers(id) ON DELETE SET NULL,
    from_supervisor_name TEXT NOT NULL,
    to_supervisor_id TEXT REFERENCES controllers(id) ON DELETE SET NULL,
    to_supervisor_name TEXT NOT NULL,
    transfer_date TEXT NOT NULL,
    reason TEXT NOT NULL DEFAULT '',
    week_start TEXT NOT NULL,
    recorded_by TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    student_id TEXT,
    student_name TEXT NOT NULL DEFAULT '',
    actor_name TEXT NOT NULL,
    actor_role TEXT NOT NULL,
    action_type TEXT NOT NULL,
    summary TEXT NOT NULL,
    details_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_controllers_token ON controllers(access_token);
  CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
  CREATE INDEX IF NOT EXISTS idx_students_supervisor ON students(supervisor_id);
  CREATE INDEX IF NOT EXISTS idx_weekly_week ON weekly_records(week_start);
  CREATE INDEX IF NOT EXISTS idx_weekly_supervisor ON weekly_records(supervisor_id);
  CREATE INDEX IF NOT EXISTS idx_transfers_week ON transfers(week_start);
  CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);
`);

// Safe migration for pre-existing controllers table without role column
const controllerCols = db
  .prepare('PRAGMA table_info(controllers)')
  .all() as Array<{ name: string }>;
if (!controllerCols.some((c) => c.name === 'role')) {
  db.exec(`ALTER TABLE controllers ADD COLUMN role TEXT NOT NULL DEFAULT 'supervisor'`);
}

export function generateToken(bytes = 24): string {
  return crypto.randomBytes(bytes).toString('hex');
}

export function hashSessionToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function hashPasscode(passcode: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPasscodeHash(passcode: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const derivedBuf = crypto.scryptSync(passcode, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (derivedBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derivedBuf, expectedBuf);
}

export function getSetting(key: string): string | null {
  const row = db
    .prepare('SELECT value FROM settings WHERE key = ?')
    .get(key) as { value: string } | undefined;
  return row ? row.value : null;
}

export function setSetting(key: string, value: string): void {
  db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
  ).run(key, value);
}

export function pruneExpiredSessions(): void {
  const now = new Date().toISOString();
  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now);
}

export function writeAuditLog(entry: {
  studentId?: string | null;
  studentName?: string;
  actorName: string;
  actorRole: string;
  actionType: string;
  summary: string;
  details?: Record<string, unknown>;
}): void {
  const id = `aud_${crypto.randomUUID()}`;
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO audit_logs (
      id, student_id, student_name, actor_name, actor_role, action_type, summary, details_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    entry.studentId ?? null,
    entry.studentName ?? '',
    entry.actorName,
    entry.actorRole,
    entry.actionType,
    entry.summary,
    JSON.stringify(entry.details ?? {}),
    now,
  );
}
