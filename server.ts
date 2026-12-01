import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import {
  db,
  generateToken,
  getSetting,
  hashPasscode,
  hashSessionToken,
  pruneExpiredSessions,
  setSetting,
  verifyPasscodeHash,
  writeAuditLog,
} from './server/db.ts';

type StaffRole =
  | 'owner'
  | 'admin'
  | 'finance'
  | 'supervisor'
  | 'operator'
  | 'qa'
  | 'media'
  | 'ustaz';

interface AuthContext {
  role: StaffRole;
  controllerId: string | null;
  actorName: string;
  tokenHash: string;
}

type AuthedRequest = Request & { auth?: AuthContext };

const VALID_ROLES = new Set<StaffRole>([
  'admin',
  'finance',
  'supervisor',
  'operator',
  'qa',
  'media',
  'ustaz',
]);

const VALID_ATTENDANCE = new Set(['', 'P', 'A', 'NL', 'L']);
const VALID_LINK_STATUS = new Set(['sent', 'not_sent']);
const VALID_FOLLOWUP_STATUS = new Set(['visited', 'pending']);
const VALID_QA_STATUS = new Set(['pending', 'approved', 'flagged']);
const VALID_LIFECYCLE_TAGS = new Set([
  'active',
  'completed_quran',
  'completed_qaida',
  'dropped_out',
  'returned',
  'changed_time',
  'changed_ustaz',
  'transferred_out',
  'transferred_in',
]);

function cleanStr(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function cleanDate(val: unknown): string {
  if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val.trim())) {
    return val.trim();
  }
  return new Date().toISOString().slice(0, 10);
}

function getMondayOfWeek(dateStr?: string): string {
  const base =
    dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)
      ? new Date(`${dateStr}T00:00:00Z`)
      : new Date();
  const day = base.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  base.setUTCDate(base.getUTCDate() + diff);
  return base.toISOString().slice(0, 10);
}

function parseTags(raw: string | null | undefined): string[] {
  if (!raw) return ['active'];
  try {
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return ['active'];
    const filtered = arr.filter((t) => typeof t === 'string' && VALID_LIFECYCLE_TAGS.has(t));
    return filtered.length > 0 ? Array.from(new Set(filtered)) : ['active'];
  } catch {
    return ['active'];
  }
}

function sanitizeTags(input: unknown): string[] {
  if (!Array.isArray(input)) return ['active'];
  const valid = input.filter((t): t is string => typeof t === 'string' && VALID_LIFECYCLE_TAGS.has(t));
  return valid.length > 0 ? Array.from(new Set(valid)) : ['active'];
}

function createSession(role: StaffRole, controllerId: string | null): string {
  pruneExpiredSessions();
  const rawToken = generateToken(32);
  const tokenHash = hashSessionToken(rawToken);
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + (role === 'owner' ? 12 : 24 * 7) * 60 * 60 * 1000,
  ).toISOString();

  db.prepare(
    'INSERT INTO sessions (token_hash, role, controller_id, expires_at, created_at) VALUES (?, ?, ?, ?, ?)',
  ).run(tokenHash, role, controllerId, expiresAt, now.toISOString());

  return rawToken;
}

function extractBearer(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || typeof header !== 'string') return null;
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

function authenticate(req: AuthedRequest): AuthContext | null {
  const rawToken = extractBearer(req);
  if (!rawToken) return null;
  const tokenHash = hashSessionToken(rawToken);
  const now = new Date().toISOString();

  const row = db
    .prepare(
      'SELECT token_hash, role, controller_id, expires_at FROM sessions WHERE token_hash = ? AND expires_at > ?',
    )
    .get(tokenHash, now) as
    | {
        token_hash: string;
        role: StaffRole;
        controller_id: string | null;
        expires_at: string;
      }
    | undefined;

  if (!row) return null;

  if (row.role === 'owner') {
    return {
      role: 'owner',
      controllerId: null,
      actorName: 'Owner',
      tokenHash: row.token_hash,
    };
  }

  if (!row.controller_id) return null;
  const staff = db
    .prepare('SELECT id, name, role, is_active FROM controllers WHERE id = ?')
    .get(row.controller_id) as
    | { id: string; name: string; role: StaffRole; is_active: number }
    | undefined;

  if (!staff || staff.is_active !== 1) {
    return null;
  }

  return {
    role: staff.role || row.role,
    controllerId: staff.id,
    actorName: staff.name,
    tokenHash: row.token_hash,
  };
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const auth = authenticate(req);
  if (!auth) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  req.auth = auth;
  next();
}

function requireRoles(allowed: StaffRole[]) {
  const allowedSet = new Set<StaffRole>(allowed);
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    const auth = authenticate(req);
    if (!auth) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!allowedSet.has(auth.role)) {
      res.status(403).json({ error: 'You do not have permission for this action.' });
      return;
    }
    req.auth = auth;
    next();
  };
}

function generateStudentCode(): string {
  const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM students').get() as { cnt: number };
  const baseNum = 1001 + Number(countRow.cnt);
  let candidate = `ALF-${baseNum}`;
  let suffix = 1;
  while (db.prepare('SELECT id FROM students WHERE student_code = ?').get(candidate)) {
    candidate = `ALF-${baseNum + suffix}`;
    suffix++;
  }
  return candidate;
}

interface JoinedStudentRow {
  id: string;
  student_code: string;
  full_name: string;
  qiraat_level: string;
  class_time: string;
  ustaz_name: string;
  supervisor_id: string | null;
  supervisor_name: string | null;
  parent_phone: string;
  is_active: number;
  created_at: string;
  updated_at: string;
  weekly_record_id: string | null;
  w_ustaz_name: string | null;
  w_qiraat_level: string | null;
  w_class_time: string | null;
  link_status: string | null;
  day1: string | null;
  day2: string | null;
  day3: string | null;
  day4: string | null;
  day5: string | null;
  lifecycle_tags: string | null;
  followup_status: string | null;
  followup_reason: string | null;
  followup_notes: string | null;
  qa_status: string | null;
  qa_note: string | null;
  qa_reviewed_by: string | null;
  qa_reviewed_at: string | null;
}

function formatStudentRow(row: JoinedStudentRow, weekStart: string) {
  const linkStatus = row.link_status === 'sent' ? 'sent' : 'not_sent';
  const day1 = row.day1 ?? '';
  const day2 = row.day2 ?? '';
  const day3 = row.day3 ?? '';
  const day4 = row.day4 ?? '';
  const day5 = row.day5 ?? '';
  const days = [day1, day2, day3, day4, day5];
  const followupStatus = row.followup_status === 'visited' ? 'visited' : 'pending';
  const qaStatus =
    row.qa_status === 'approved' || row.qa_status === 'flagged' ? row.qa_status : 'pending';

  const hasNlDay = days.includes('NL');
  const hasAbsentDay = days.includes('A');

  return {
    id: row.id,
    studentCode: row.student_code,
    fullName: row.full_name,
    qiraatLevel: row.w_qiraat_level || row.qiraat_level,
    classTime: row.w_class_time || row.class_time,
    ustazName: row.w_ustaz_name || row.ustaz_name,
    supervisorId: row.supervisor_id,
    supervisorName: row.supervisor_name || 'Unassigned',
    parentPhone: row.parent_phone,
    isActive: row.is_active === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    weekStart,
    weeklyRecordId: row.weekly_record_id,
    linkStatus,
    day1,
    day2,
    day3,
    day4,
    day5,
    lifecycleTags: parseTags(row.lifecycle_tags),
    followupStatus,
    followupReason: row.followup_reason ?? '',
    followupNotes: row.followup_notes ?? '',
    qaStatus,
    qaNote: row.qa_note ?? '',
    qaReviewedBy: row.qa_reviewed_by ?? '',
    qaReviewedAt: row.qa_reviewed_at ?? null,
    hasUnaddressedNl: (linkStatus === 'not_sent' && days.some((d) => d !== '')) || hasNlDay,
    hasUnvisitedAbsent: hasAbsentDay && followupStatus !== 'visited',
  };
}

function getPayrollRates() {
  const raw = getSetting('payroll_rates');
  const defaults = {
    perPresentDay: 120,
    khatmBonus: 1500,
    qaidaBonus: 600,
    returnBonus: 300,
    qaPenalty: 100,
  };
  if (!raw) return defaults;
  try {
    const parsed = JSON.parse(raw) as Partial<typeof defaults>;
    return {
      perPresentDay: Number(parsed.perPresentDay ?? defaults.perPresentDay),
      khatmBonus: Number(parsed.khatmBonus ?? defaults.khatmBonus),
      qaidaBonus: Number(parsed.qaidaBonus ?? defaults.qaidaBonus),
      returnBonus: Number(parsed.returnBonus ?? defaults.returnBonus),
      qaPenalty: Number(parsed.qaPenalty ?? defaults.qaPenalty),
    };
  } catch {
    return defaults;
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '5mb' }));

  app.get(['/api/health', '/health'], (_req, res) => {
    res.json({ ok: true });
  });

  // ---------------------------------------------------------------------------
  // Auth Status, Owner Claim/Login & Direct Staff Link Entry
  // ---------------------------------------------------------------------------

  app.get('/api/auth/status', (_req, res) => {
    const dbHash = getSetting('owner_passcode_hash');
    res.json({
      ownerPasscodeConfigured: Boolean(dbHash),
    });
  });

  app.post('/api/owner/claim', (req, res) => {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 4 || passcode.length > 100) {
      res.status(400).json({ error: 'Passcode must be between 4 and 100 characters.' });
      return;
    }

    const hashed = hashPasscode(passcode);
    const result = db
      .prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)')
      .run('owner_passcode_hash', hashed);

    if (result.changes === 0) {
      res.status(409).json({ error: 'Owner passcode has already been claimed. Please log in.' });
      return;
    }

    const sessionToken = createSession('owner', null);
    writeAuditLog({
      actorName: 'Owner',
      actorRole: 'owner',
      actionType: 'owner_claimed',
      summary: 'Owner passcode initialized for Alfewz Quran Center portal.',
    });
    res.json({ sessionToken });
  });

  app.post('/api/owner/login', (req, res) => {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (!passcode) {
      res.status(400).json({ error: 'Passcode is required.' });
      return;
    }

    const storedHash = getSetting('owner_passcode_hash');
    if (!storedHash) {
      res.status(409).json({ error: 'Owner passcode has not been set up yet.' });
      return;
    }

    if (!verifyPasscodeHash(passcode, storedHash)) {
      res.status(401).json({ error: 'Incorrect owner passcode.' });
      return;
    }

    const sessionToken = createSession('owner', null);
    res.json({ sessionToken });
  });

  app.post('/api/owner/change-passcode', requireRoles(['owner']), (req, res) => {
    const currentPasscode =
      typeof req.body?.currentPasscode === 'string' ? req.body.currentPasscode.trim() : '';
    const newPasscode =
      typeof req.body?.newPasscode === 'string' ? req.body.newPasscode.trim() : '';

    if (newPasscode.length < 4 || newPasscode.length > 100) {
      res.status(400).json({ error: 'New passcode must be 4–100 characters.' });
      return;
    }

    const storedHash = getSetting('owner_passcode_hash');
    if (!storedHash || !verifyPasscodeHash(currentPasscode, storedHash)) {
      res.status(401).json({ error: 'Current passcode is incorrect.' });
      return;
    }

    setSetting('owner_passcode_hash', hashPasscode(newPasscode));
    res.json({ ok: true });
  });

  app.post('/api/auth/logout', (req: AuthedRequest, res) => {
    const rawToken = extractBearer(req);
    if (rawToken) {
      const tokenHash = hashSessionToken(rawToken);
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    }
    res.json({ ok: true });
  });

  app.post('/api/staff/enter', (req, res) => {
    const inviteToken =
      typeof req.body?.inviteToken === 'string' ? req.body.inviteToken.trim() : '';
    if (!inviteToken || inviteToken.length > 128) {
      res.status(400).json({ error: 'Invalid access link.' });
      return;
    }

    const staff = db
      .prepare(
        'SELECT id, name, role, branch, phone, is_active, created_at, last_active_at FROM controllers WHERE access_token = ?',
      )
      .get(inviteToken) as
      | {
          id: string;
          name: string;
          role: StaffRole;
          branch: string;
          phone: string;
          is_active: number;
          created_at: string;
          last_active_at: string | null;
        }
      | undefined;

    if (!staff) {
      res.status(404).json({ error: 'Access link not found or has been revoked.' });
      return;
    }

    if (staff.is_active !== 1) {
      res.status(403).json({ error: 'This staff access link has been paused by the owner.' });
      return;
    }

    const now = new Date().toISOString();
    db.prepare('UPDATE controllers SET last_active_at = ? WHERE id = ?').run(now, staff.id);

    const role = VALID_ROLES.has(staff.role) ? staff.role : 'supervisor';
    const sessionToken = createSession(role, staff.id);

    res.json({
      sessionToken,
      staff: {
        id: staff.id,
        name: staff.name,
        role,
        branch: staff.branch,
        phone: staff.phone,
        isActive: true,
        createdAt: staff.created_at,
        lastActiveAt: now,
      },
    });
  });

  app.get('/api/portal/me', requireAuth, (req: AuthedRequest, res) => {
    const auth = req.auth!;
    if (auth.role === 'owner') {
      res.json({ role: 'owner', staff: null });
      return;
    }

    const staff = db
      .prepare(
        'SELECT id, name, role, branch, phone, is_active, created_at, last_active_at FROM controllers WHERE id = ?',
      )
      .get(auth.controllerId!) as
      | {
          id: string;
          name: string;
          role: StaffRole;
          branch: string;
          phone: string;
          is_active: number;
          created_at: string;
          last_active_at: string | null;
        }
      | undefined;

    if (!staff) {
      res.status(404).json({ error: 'Staff profile not found.' });
      return;
    }

    res.json({
      role: staff.role,
      staff: {
        id: staff.id,
        name: staff.name,
        role: staff.role,
        branch: staff.branch,
        phone: staff.phone,
        isActive: staff.is_active === 1,
        createdAt: staff.created_at,
        lastActiveAt: staff.last_active_at,
      },
    });
  });

  // ---------------------------------------------------------------------------
  // Staff / Supervisor Registry (Owner/Admin full control; directory for transfers)
  // ---------------------------------------------------------------------------

  app.get('/api/portal/staff', requireAuth, (req: AuthedRequest, res) => {
    const auth = req.auth!;
    const canSeeSecrets = auth.role === 'owner' || auth.role === 'admin';

    const rows = db
      .prepare(
        `SELECT
          c.id, c.name, c.role, c.branch, c.phone, c.access_token, c.is_active, c.created_at, c.last_active_at,
          (SELECT COUNT(*) FROM students s WHERE s.supervisor_id = c.id) AS student_count,
          (SELECT COUNT(*) FROM weekly_records w WHERE w.supervisor_id = c.id AND w.qa_status = 'approved') AS approved_weeks_count,
          (SELECT COUNT(*) FROM weekly_records w WHERE w.supervisor_id = c.id AND (w.qa_status = 'flagged' OR w.day1 = 'NL' OR w.day2 = 'NL' OR w.day3 = 'NL' OR w.day4 = 'NL' OR w.day5 = 'NL')) AS qa_flag_count
        FROM controllers c
        ORDER BY c.created_at DESC`,
      )
      .all() as Array<{
      id: string;
      name: string;
      role: StaffRole;
      branch: string;
      phone: string;
      access_token: string;
      is_active: number;
      created_at: string;
      last_active_at: string | null;
      student_count: number;
      approved_weeks_count: number;
      qa_flag_count: number;
    }>;

    res.json({
      staff: rows.map((r) => ({
        id: r.id,
        name: r.name,
        role: r.role || 'supervisor',
        branch: r.branch,
        phone: canSeeSecrets ? r.phone : '',
        accessToken: canSeeSecrets ? r.access_token : undefined,
        isActive: r.is_active === 1,
        createdAt: r.created_at,
        lastActiveAt: r.last_active_at,
        studentCount: Number(r.student_count),
        approvedWeeksCount: Number(r.approved_weeks_count),
        qaFlagCount: Number(r.qa_flag_count),
      })),
    });
  });

  app.post('/api/portal/staff', requireRoles(['owner', 'admin']), (req: AuthedRequest, res) => {
    const name = cleanStr(req.body?.name, 80);
    if (!name) {
      res.status(400).json({ error: 'Staff name is required.' });
      return;
    }

    const role: StaffRole = VALID_ROLES.has(req.body?.role) ? req.body.role : 'supervisor';
    const branch = cleanStr(req.body?.branch, 80);
    const phone = cleanStr(req.body?.phone, 30);
    const id = `ctrl_${crypto.randomUUID()}`;
    const accessToken = generateToken(18);
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO controllers (id, name, role, branch, phone, access_token, is_active, created_at, last_active_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?, NULL)`,
    ).run(id, name, role, branch, phone, accessToken, now);

    writeAuditLog({
      actorName: req.auth!.actorName,
      actorRole: req.auth!.role,
      actionType: 'staff_registered',
      summary: `Registered ${role}: ${name}`,
      details: { staffId: id, role, branch },
    });

    res.status(201).json({
      staff: {
        id,
        name,
        role,
        branch,
        phone,
        accessToken,
        isActive: true,
        createdAt: now,
        lastActiveAt: null,
        studentCount: 0,
        approvedWeeksCount: 0,
        qaFlagCount: 0,
      },
    });
  });

  app.patch('/api/portal/staff/:id', requireRoles(['owner', 'admin']), (req: AuthedRequest, res) => {
    const id = req.params.id;
    const existing = db
      .prepare('SELECT * FROM controllers WHERE id = ?')
      .get(id) as
      | {
          id: string;
          name: string;
          role: StaffRole;
          branch: string;
          phone: string;
          access_token: string;
          is_active: number;
          created_at: string;
          last_active_at: string | null;
        }
      | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Staff member not found.' });
      return;
    }

    const name = req.body?.name !== undefined ? cleanStr(req.body.name, 80) : existing.name;
    if (!name) {
      res.status(400).json({ error: 'Name cannot be empty.' });
      return;
    }
    const role: StaffRole = VALID_ROLES.has(req.body?.role) ? req.body.role : existing.role;
    const branch =
      req.body?.branch !== undefined ? cleanStr(req.body.branch, 80) : existing.branch;
    const phone =
      req.body?.phone !== undefined ? cleanStr(req.body.phone, 30) : existing.phone;
    const isActive =
      typeof req.body?.isActive === 'boolean' ? (req.body.isActive ? 1 : 0) : existing.is_active;

    db.prepare(
      'UPDATE controllers SET name = ?, role = ?, branch = ?, phone = ?, is_active = ? WHERE id = ?',
    ).run(name, role, branch, phone, isActive, id);

    if (isActive === 0) {
      db.prepare('DELETE FROM sessions WHERE controller_id = ?').run(id);
    }

    writeAuditLog({
      actorName: req.auth!.actorName,
      actorRole: req.auth!.role,
      actionType: 'staff_updated',
      summary: `Updated staff ${name} (${role}, active=${isActive === 1})`,
      details: { staffId: id, role, isActive: isActive === 1 },
    });

    res.json({
      staff: {
        id: existing.id,
        name,
        role,
        branch,
        phone,
        accessToken: existing.access_token,
        isActive: isActive === 1,
        createdAt: existing.created_at,
        lastActiveAt: existing.last_active_at,
      },
    });
  });

  app.post(
    '/api/portal/staff/:id/rotate-link',
    requireRoles(['owner', 'admin']),
    (req: AuthedRequest, res) => {
      const id = req.params.id;
      const existing = db
        .prepare('SELECT id, name FROM controllers WHERE id = ?')
        .get(id) as { id: string; name: string } | undefined;

      if (!existing) {
        res.status(404).json({ error: 'Staff member not found.' });
        return;
      }

      const newAccessToken = generateToken(18);
      db.prepare('UPDATE controllers SET access_token = ? WHERE id = ?').run(newAccessToken, id);
      db.prepare('DELETE FROM sessions WHERE controller_id = ?').run(id);

      writeAuditLog({
        actorName: req.auth!.actorName,
        actorRole: req.auth!.role,
        actionType: 'staff_link_rotated',
        summary: `Rotated direct access link for ${existing.name}`,
        details: { staffId: id },
      });

      res.json({ accessToken: newAccessToken });
    },
  );

  app.delete('/api/portal/staff/:id', requireRoles(['owner', 'admin']), (req: AuthedRequest, res) => {
    const id = req.params.id;
    const existing = db
      .prepare('SELECT id, name FROM controllers WHERE id = ?')
      .get(id) as { id: string; name: string } | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Staff member not found.' });
      return;
    }

    db.prepare('DELETE FROM controllers WHERE id = ?').run(id);
    writeAuditLog({
      actorName: req.auth!.actorName,
      actorRole: req.auth!.role,
      actionType: 'staff_deleted',
      summary: `Removed staff member ${existing.name}`,
      details: { staffId: id },
    });
    res.json({ ok: true });
  });

  // ---------------------------------------------------------------------------
  // Weekly Attendance & Tracking Table (Strict Supervisor / Ustaz Isolation)
  // ---------------------------------------------------------------------------

  app.get('/api/portal/attendance', requireAuth, (req: AuthedRequest, res) => {
    const auth = req.auth!;
    const weekStart = getMondayOfWeek(
      typeof req.query.weekStart === 'string' ? req.query.weekStart.trim() : undefined,
    );
    const requestedSupId =
      typeof req.query.supervisorId === 'string' ? req.query.supervisorId.trim() : '';
    const qaStatus = typeof req.query.qaStatus === 'string' ? req.query.qaStatus.trim() : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

    const conditions: string[] = ['s.is_active = 1'];
    const params: (string | number)[] = [weekStart];

    // Strict server-side isolation per role
    if (auth.role === 'supervisor') {
      conditions.push('s.supervisor_id = ?');
      params.push(auth.controllerId!);
    } else if (auth.role === 'ustaz') {
      conditions.push('LOWER(COALESCE(w.ustaz_name, s.ustaz_name)) = LOWER(?)');
      params.push(auth.actorName);
    } else if (requestedSupId && requestedSupId !== 'all') {
      conditions.push('s.supervisor_id = ?');
      params.push(requestedSupId);
    }

    if (qaStatus && VALID_QA_STATUS.has(qaStatus)) {
      conditions.push("COALESCE(w.qa_status, 'pending') = ?");
      params.push(qaStatus);
    }

    if (search) {
      conditions.push(
        '(LOWER(s.full_name) LIKE ? OR LOWER(s.student_code) LIKE ? OR LOWER(s.ustaz_name) LIKE ? OR LOWER(s.qiraat_level) LIKE ? OR LOWER(COALESCE(sup.name, \'\')) LIKE ?)',
      );
      const pattern = `%${search}%`;
      params.push(pattern, pattern, pattern, pattern, pattern);
    }

    const sql = `
      SELECT
        s.id, s.student_code, s.full_name, s.qiraat_level, s.class_time,
        s.ustaz_name, s.supervisor_id, sup.name AS supervisor_name,
        s.parent_phone, s.is_active, s.created_at, s.updated_at,
        w.id AS weekly_record_id,
        w.ustaz_name AS w_ustaz_name,
        w.qiraat_level AS w_qiraat_level,
        w.class_time AS w_class_time,
        w.link_status, w.day1, w.day2, w.day3, w.day4, w.day5,
        w.lifecycle_tags, w.followup_status, w.followup_reason, w.followup_notes,
        w.qa_status, w.qa_note, w.qa_reviewed_by, w.qa_reviewed_at
      FROM students s
      LEFT JOIN weekly_records w ON w.student_id = s.id AND w.week_start = ?
      LEFT JOIN controllers sup ON sup.id = s.supervisor_id
      WHERE ${conditions.join(' AND ')}
      ORDER BY s.student_code ASC, s.full_name ASC
    `;

    const rows = db.prepare(sql).all(...params) as unknown as JoinedStudentRow[];
    res.json({
      weekStart,
      rows: rows.map((r) => formatStudentRow(r, weekStart)),
    });
  });

  app.post(
    '/api/portal/students',
    requireRoles(['owner', 'admin', 'operator', 'supervisor']),
    (req: AuthedRequest, res) => {
      const auth = req.auth!;
      const fullName = cleanStr(req.body?.fullName, 100);
      if (!fullName) {
        res.status(400).json({ error: 'Student full name is required.' });
        return;
      }

      const rawCode = cleanStr(req.body?.studentCode, 30);
      const studentCode = rawCode || generateStudentCode();
      const duplicate = db
        .prepare('SELECT id FROM students WHERE student_code = ?')
        .get(studentCode);
      if (duplicate) {
        res.status(409).json({ error: 'Student ID already exists.' });
        return;
      }

      const qiraatLevel = cleanStr(req.body?.qiraatLevel, 60) || 'Qaida';
      const classTime = cleanStr(req.body?.classTime, 60);
      const ustazName = cleanStr(req.body?.ustazName, 80);
      const parentPhone = cleanStr(req.body?.parentPhone, 30);

      // Force supervisor ownership if created by a supervisor
      let supervisorId: string | null =
        auth.role === 'supervisor'
          ? auth.controllerId!
          : cleanStr(req.body?.supervisorId, 80) || null;

      if (supervisorId) {
        const sup = db
          .prepare('SELECT id FROM controllers WHERE id = ?')
          .get(supervisorId) as { id: string } | undefined;
        if (!sup) {
          res.status(400).json({ error: 'Selected supervisor does not exist.' });
          return;
        }
      }

      const id = `stu_${crypto.randomUUID()}`;
      const now = new Date().toISOString();
      const weekStart = getMondayOfWeek(
        typeof req.body?.weekStart === 'string' ? req.body.weekStart : undefined,
      );
      const initialTags = sanitizeTags(req.body?.lifecycleTags);
      const linkStatus = VALID_LINK_STATUS.has(req.body?.linkStatus)
        ? req.body.linkStatus
        : 'not_sent';
      const day1 = VALID_ATTENDANCE.has(req.body?.day1) ? req.body.day1 : '';
      const day2 = VALID_ATTENDANCE.has(req.body?.day2) ? req.body.day2 : '';
      const day3 = VALID_ATTENDANCE.has(req.body?.day3) ? req.body.day3 : '';
      const day4 = VALID_ATTENDANCE.has(req.body?.day4) ? req.body.day4 : '';
      const day5 = VALID_ATTENDANCE.has(req.body?.day5) ? req.body.day5 : '';
      const followupStatus = VALID_FOLLOWUP_STATUS.has(req.body?.followupStatus)
        ? req.body.followupStatus
        : 'pending';
      const followupReason = cleanStr(req.body?.followupReason, 250);
      const followupNotes = cleanStr(req.body?.followupNotes, 500);

      db.prepare(
        `INSERT INTO students (
          id, student_code, full_name, qiraat_level, class_time, ustaz_name,
          supervisor_id, parent_phone, is_active, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      ).run(
        id,
        studentCode,
        fullName,
        qiraatLevel,
        classTime,
        ustazName,
        supervisorId,
        parentPhone,
        now,
        now,
      );

      const recId = `wk_${crypto.randomUUID()}`;
      db.prepare(
        `INSERT INTO weekly_records (
          id, student_id, week_start, supervisor_id, ustaz_name, qiraat_level, class_time,
          link_status, day1, day2, day3, day4, day5,
          lifecycle_tags, followup_status, followup_reason, followup_notes, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        recId,
        id,
        weekStart,
        supervisorId,
        ustazName,
        qiraatLevel,
        classTime,
        linkStatus,
        day1,
        day2,
        day3,
        day4,
        day5,
        JSON.stringify(initialTags),
        followupStatus,
        followupReason,
        followupNotes,
        now,
      );

      writeAuditLog({
        studentId: id,
        studentName: fullName,
        actorName: auth.actorName,
        actorRole: auth.role,
        actionType: 'student_created',
        summary: `Enrolled student ${fullName} (${studentCode}) · ${qiraatLevel} ${classTime}`,
        details: { studentCode, qiraatLevel, classTime, ustazName, supervisorId },
      });

      res.status(201).json({ id, studentCode });
    },
  );

  app.patch(
    '/api/portal/students/:id',
    requireRoles(['owner', 'admin', 'operator', 'supervisor']),
    (req: AuthedRequest, res) => {
      const auth = req.auth!;
      const studentId = req.params.id;
      const existing = db
        .prepare('SELECT * FROM students WHERE id = ?')
        .get(studentId) as
        | {
            id: string;
            student_code: string;
            full_name: string;
            qiraat_level: string;
            class_time: string;
            ustaz_name: string;
            supervisor_id: string | null;
            parent_phone: string;
            is_active: number;
          }
        | undefined;

      if (!existing) {
        res.status(404).json({ error: 'Student not found.' });
        return;
      }

      if (auth.role === 'supervisor' && existing.supervisor_id !== auth.controllerId) {
        res.status(403).json({ error: 'You can only update your own assigned students.' });
        return;
      }

      const fullName =
        req.body?.fullName !== undefined
          ? cleanStr(req.body.fullName, 100)
          : existing.full_name;
      if (!fullName) {
        res.status(400).json({ error: 'Student name cannot be empty.' });
        return;
      }

      const qiraatLevel =
        req.body?.qiraatLevel !== undefined
          ? cleanStr(req.body.qiraatLevel, 60)
          : existing.qiraat_level;
      const classTime =
        req.body?.classTime !== undefined
          ? cleanStr(req.body.classTime, 60)
          : existing.class_time;
      const ustazName =
        req.body?.ustazName !== undefined
          ? cleanStr(req.body.ustazName, 80)
          : existing.ustaz_name;
      const parentPhone =
        req.body?.parentPhone !== undefined
          ? cleanStr(req.body.parentPhone, 30)
          : existing.parent_phone;
      const supervisorId =
        auth.role === 'supervisor'
          ? existing.supervisor_id
          : req.body?.supervisorId !== undefined
            ? cleanStr(req.body.supervisorId, 80) || null
            : existing.supervisor_id;

      const now = new Date().toISOString();
      db.prepare(
        `UPDATE students SET
          full_name = ?, qiraat_level = ?, class_time = ?, ustaz_name = ?,
          supervisor_id = ?, parent_phone = ?, updated_at = ?
         WHERE id = ?`,
      ).run(
        fullName,
        qiraatLevel,
        classTime,
        ustazName,
        supervisorId,
        parentPhone,
        now,
        studentId,
      );

      const weekStart = getMondayOfWeek(
        typeof req.body?.weekStart === 'string' ? req.body.weekStart : undefined,
      );
      const timeChanged = classTime !== existing.class_time;
      const ustazChanged = ustazName !== existing.ustaz_name;

      // Sync current week snapshot and auto-tag time/ustaz changes
      const wk = db
        .prepare('SELECT id, lifecycle_tags FROM weekly_records WHERE student_id = ? AND week_start = ?')
        .get(studentId, weekStart) as { id: string; lifecycle_tags: string } | undefined;

      const currentTags = parseTags(wk?.lifecycle_tags);
      if (timeChanged && !currentTags.includes('changed_time')) {
        currentTags.push('changed_time');
      }
      if (ustazChanged && !currentTags.includes('changed_ustaz')) {
        currentTags.push('changed_ustaz');
      }

      if (wk) {
        db.prepare(
          `UPDATE weekly_records SET
            supervisor_id = ?, ustaz_name = ?, qiraat_level = ?, class_time = ?,
            lifecycle_tags = ?, updated_at = ?
           WHERE id = ?`,
        ).run(
          supervisorId,
          ustazName,
          qiraatLevel,
          classTime,
          JSON.stringify(currentTags),
          now,
          wk.id,
        );
      } else {
        db.prepare(
          `INSERT INTO weekly_records (
            id, student_id, week_start, supervisor_id, ustaz_name, qiraat_level, class_time,
            link_status, lifecycle_tags, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 'not_sent', ?, ?)`,
        ).run(
          `wk_${crypto.randomUUID()}`,
          studentId,
          weekStart,
          supervisorId,
          ustazName,
          qiraatLevel,
          classTime,
          JSON.stringify(currentTags),
          now,
        );
      }

      if (timeChanged) {
        writeAuditLog({
          studentId,
          studentName: fullName,
          actorName: auth.actorName,
          actorRole: auth.role,
          actionType: 'time_changed',
          summary: `Class time changed for ${fullName}: "${existing.class_time}" -> "${classTime}"`,
          details: { from: existing.class_time, to: classTime, weekStart },
        });
      }
      if (ustazChanged) {
        writeAuditLog({
          studentId,
          studentName: fullName,
          actorName: auth.actorName,
          actorRole: auth.role,
          actionType: 'ustaz_changed',
          summary: `Ustaz changed for ${fullName}: "${existing.ustaz_name}" -> "${ustazName}"`,
          details: { from: existing.ustaz_name, to: ustazName, weekStart },
        });
      }
      if (!timeChanged && !ustazChanged) {
        writeAuditLog({
          studentId,
          studentName: fullName,
          actorName: auth.actorName,
          actorRole: auth.role,
          actionType: 'student_updated',
          summary: `Updated profile details for ${fullName}`,
        });
      }

      res.json({ ok: true });
    },
  );

  app.delete(
    '/api/portal/students/:id',
    requireRoles(['owner', 'admin', 'supervisor']),
    (req: AuthedRequest, res) => {
      const auth = req.auth!;
      const studentId = req.params.id;
      const existing = db
        .prepare('SELECT id, full_name, supervisor_id FROM students WHERE id = ?')
        .get(studentId) as
        | { id: string; full_name: string; supervisor_id: string | null }
        | undefined;

      if (!existing) {
        res.status(404).json({ error: 'Student not found.' });
        return;
      }

      if (auth.role === 'supervisor' && existing.supervisor_id !== auth.controllerId) {
        res.status(403).json({ error: 'You can only remove your own assigned students.' });
        return;
      }

      db.prepare('DELETE FROM students WHERE id = ?').run(studentId);
      writeAuditLog({
        studentId,
        studentName: existing.full_name,
        actorName: auth.actorName,
        actorRole: auth.role,
        actionType: 'student_deleted',
        summary: `Removed student ${existing.full_name}`,
      });
      res.json({ ok: true });
    },
  );

  app.put('/api/portal/weekly/:studentId', requireAuth, (req: AuthedRequest, res) => {
    const auth = req.auth!;
    const studentId = req.params.studentId;
    const weekStart = getMondayOfWeek(
      typeof req.body?.weekStart === 'string' ? req.body.weekStart : undefined,
    );

    const student = db
      .prepare('SELECT * FROM students WHERE id = ?')
      .get(studentId) as
      | {
          id: string;
          student_code: string;
          full_name: string;
          qiraat_level: string;
          class_time: string;
          ustaz_name: string;
          supervisor_id: string | null;
        }
      | undefined;

    if (!student) {
      res.status(404).json({ error: 'Student not found.' });
      return;
    }

    if (auth.role === 'supervisor' && student.supervisor_id !== auth.controllerId) {
      res.status(403).json({ error: 'You can only update your own assigned students.' });
      return;
    }

    if (
      auth.role === 'ustaz' &&
      student.ustaz_name.trim().toLowerCase() !== auth.actorName.trim().toLowerCase()
    ) {
      res.status(403).json({ error: 'You can only update your own assigned students.' });
      return;
    }

    const existing = db
      .prepare('SELECT * FROM weekly_records WHERE student_id = ? AND week_start = ?')
      .get(studentId, weekStart) as
      | {
          id: string;
          ustaz_name: string;
          qiraat_level: string;
          class_time: string;
          link_status: string;
          day1: string;
          day2: string;
          day3: string;
          day4: string;
          day5: string;
          lifecycle_tags: string;
          followup_status: string;
          followup_reason: string;
          followup_notes: string;
          qa_status: string;
          qa_note: string;
          qa_reviewed_by: string;
          qa_reviewed_at: string | null;
        }
      | undefined;

    const linkStatus = VALID_LINK_STATUS.has(req.body?.linkStatus)
      ? req.body.linkStatus
      : existing?.link_status ?? 'not_sent';

    const day1 = VALID_ATTENDANCE.has(req.body?.day1)
      ? req.body.day1
      : existing?.day1 ?? '';
    const day2 = VALID_ATTENDANCE.has(req.body?.day2)
      ? req.body.day2
      : existing?.day2 ?? '';
    const day3 = VALID_ATTENDANCE.has(req.body?.day3)
      ? req.body.day3
      : existing?.day3 ?? '';
    const day4 = VALID_ATTENDANCE.has(req.body?.day4)
      ? req.body.day4
      : existing?.day4 ?? '';
    const day5 = VALID_ATTENDANCE.has(req.body?.day5)
      ? req.body.day5
      : existing?.day5 ?? '';

    const canEditTagsAndFollowup =
      auth.role === 'owner' ||
      auth.role === 'admin' ||
      auth.role === 'supervisor' ||
      auth.role === 'operator';

    const lifecycleTags =
      canEditTagsAndFollowup && req.body?.lifecycleTags !== undefined
        ? sanitizeTags(req.body.lifecycleTags)
        : parseTags(existing?.lifecycle_tags);

    const followupStatus =
      canEditTagsAndFollowup && VALID_FOLLOWUP_STATUS.has(req.body?.followupStatus)
        ? req.body.followupStatus
        : existing?.followup_status ?? 'pending';

    const followupReason =
      canEditTagsAndFollowup && req.body?.followupReason !== undefined
        ? cleanStr(req.body.followupReason, 250)
        : existing?.followup_reason ?? '';

    const followupNotes =
      canEditTagsAndFollowup && req.body?.followupNotes !== undefined
        ? cleanStr(req.body.followupNotes, 500)
        : existing?.followup_notes ?? '';

    const canEditQa =
      auth.role === 'owner' ||
      auth.role === 'admin' ||
      auth.role === 'qa' ||
      auth.role === 'supervisor';

    let qaStatus = existing?.qa_status ?? 'pending';
    let qaNote = existing?.qa_note ?? '';
    let qaReviewedBy = existing?.qa_reviewed_by ?? '';
    let qaReviewedAt = existing?.qa_reviewed_at ?? null;

    if (canEditQa && VALID_QA_STATUS.has(req.body?.qaStatus)) {
      qaStatus = req.body.qaStatus;
      qaReviewedBy = auth.actorName;
      qaReviewedAt = new Date().toISOString();
    }
    if (canEditQa && req.body?.qaNote !== undefined) {
      qaNote = cleanStr(req.body.qaNote, 500);
    }

    const now = new Date().toISOString();
    if (existing) {
      db.prepare(
        `UPDATE weekly_records SET
          supervisor_id = ?, link_status = ?, day1 = ?, day2 = ?, day3 = ?, day4 = ?, day5 = ?,
          lifecycle_tags = ?, followup_status = ?, followup_reason = ?, followup_notes = ?,
          qa_status = ?, qa_note = ?, qa_reviewed_by = ?, qa_reviewed_at = ?, updated_at = ?
         WHERE id = ?`,
      ).run(
        student.supervisor_id,
        linkStatus,
        day1,
        day2,
        day3,
        day4,
        day5,
        JSON.stringify(lifecycleTags),
        followupStatus,
        followupReason,
        followupNotes,
        qaStatus,
        qaNote,
        qaReviewedBy,
        qaReviewedAt,
        now,
        existing.id,
      );
    } else {
      db.prepare(
        `INSERT INTO weekly_records (
          id, student_id, week_start, supervisor_id, ustaz_name, qiraat_level, class_time,
          link_status, day1, day2, day3, day4, day5,
          lifecycle_tags, followup_status, followup_reason, followup_notes,
          qa_status, qa_note, qa_reviewed_by, qa_reviewed_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        `wk_${crypto.randomUUID()}`,
        studentId,
        weekStart,
        student.supervisor_id,
        student.ustaz_name,
        student.qiraat_level,
        student.class_time,
        linkStatus,
        day1,
        day2,
        day3,
        day4,
        day5,
        JSON.stringify(lifecycleTags),
        followupStatus,
        followupReason,
        followupNotes,
        qaStatus,
        qaNote,
        qaReviewedBy,
        qaReviewedAt,
        now,
      );
    }

    const changes: string[] = [];
    if ((existing?.link_status ?? 'not_sent') !== linkStatus) {
      changes.push(`Link: ${linkStatus}`);
    }
    if (
      (existing?.day1 ?? '') !== day1 ||
      (existing?.day2 ?? '') !== day2 ||
      (existing?.day3 ?? '') !== day3 ||
      (existing?.day4 ?? '') !== day4 ||
      (existing?.day5 ?? '') !== day5
    ) {
      changes.push(`Attendance: [${day1 || '-'},${day2 || '-'},${day3 || '-'},${day4 || '-'},${day5 || '-'}]`);
    }
    if (JSON.stringify(parseTags(existing?.lifecycle_tags)) !== JSON.stringify(lifecycleTags)) {
      changes.push(`Tags: ${lifecycleTags.join(', ')}`);
    }
    if ((existing?.followup_status ?? 'pending') !== followupStatus) {
      changes.push(`Ziyara: ${followupStatus}`);
    }
    if ((existing?.qa_status ?? 'pending') !== qaStatus) {
      changes.push(`QA Approval: ${qaStatus}`);
    }

    if (changes.length > 0) {
      writeAuditLog({
        studentId,
        studentName: student.full_name,
        actorName: auth.actorName,
        actorRole: auth.role,
        actionType:
          (existing?.qa_status ?? 'pending') !== qaStatus ? 'qa_reviewed' : 'weekly_updated',
        summary: `Updated ${student.full_name} (${weekStart}): ${changes.join(' · ')}`,
        details: { weekStart, changes },
      });
    }

    res.json({ ok: true });
  });

  // ---------------------------------------------------------------------------
  // Supervisor Handover & Transfer Log
  // ---------------------------------------------------------------------------

  app.get('/api/portal/transfers', requireAuth, (req: AuthedRequest, res) => {
    const auth = req.auth!;
    const weekStart =
      typeof req.query.weekStart === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.weekStart)
        ? req.query.weekStart
        : '';

    const conditions: string[] = ['1 = 1'];
    const params: string[] = [];

    if (auth.role === 'supervisor') {
      conditions.push('(from_supervisor_id = ? OR to_supervisor_id = ?)');
      params.push(auth.controllerId!, auth.controllerId!);
    }

    if (weekStart) {
      conditions.push('week_start = ?');
      params.push(weekStart);
    }

    const rows = db
      .prepare(
        `SELECT * FROM transfers WHERE ${conditions.join(' AND ')} ORDER BY transfer_date DESC, created_at DESC`,
      )
      .all(...params) as Array<{
      id: string;
      student_id: string;
      student_name: string;
      student_code: string;
      from_supervisor_id: string | null;
      from_supervisor_name: string;
      to_supervisor_id: string | null;
      to_supervisor_name: string;
      transfer_date: string;
      reason: string;
      week_start: string;
      recorded_by: string;
      created_at: string;
    }>;

    res.json({
      transfers: rows.map((r) => ({
        id: r.id,
        studentId: r.student_id,
        studentName: r.student_name,
        studentCode: r.student_code,
        fromSupervisorId: r.from_supervisor_id,
        fromSupervisorName: r.from_supervisor_name,
        toSupervisorId: r.to_supervisor_id,
        toSupervisorName: r.to_supervisor_name,
        transferDate: r.transfer_date,
        reason: r.reason,
        weekStart: r.week_start,
        recordedBy: r.recorded_by,
        createdAt: r.created_at,
      })),
    });
  });

  app.post(
    '/api/portal/transfers',
    requireRoles(['owner', 'admin', 'operator', 'supervisor']),
    (req: AuthedRequest, res) => {
      const auth = req.auth!;
      const studentId = cleanStr(req.body?.studentId, 80);
      const toSupervisorId = cleanStr(req.body?.toSupervisorId, 80);
      const transferDate = cleanDate(req.body?.transferDate);
      const reason = cleanStr(req.body?.reason, 400);
      const weekStart = getMondayOfWeek(
        typeof req.body?.weekStart === 'string' ? req.body.weekStart : transferDate,
      );

      const student = db
        .prepare('SELECT * FROM students WHERE id = ?')
        .get(studentId) as
        | {
            id: string;
            student_code: string;
            full_name: string;
            qiraat_level: string;
            class_time: string;
            ustaz_name: string;
            supervisor_id: string | null;
          }
        | undefined;

      if (!student) {
        res.status(404).json({ error: 'Student not found.' });
        return;
      }

      if (auth.role === 'supervisor' && student.supervisor_id !== auth.controllerId) {
        res.status(403).json({ error: 'You can only transfer your own assigned students.' });
        return;
      }

      const toSup = db
        .prepare('SELECT id, name FROM controllers WHERE id = ?')
        .get(toSupervisorId) as { id: string; name: string } | undefined;

      if (!toSup) {
        res.status(400).json({ error: 'Receiving supervisor not found.' });
        return;
      }

      if (student.supervisor_id === toSup.id) {
        res.status(400).json({ error: 'Student is already assigned to this supervisor.' });
        return;
      }

      const fromSup = student.supervisor_id
        ? (db
            .prepare('SELECT id, name FROM controllers WHERE id = ?')
            .get(student.supervisor_id) as { id: string; name: string } | undefined)
        : undefined;

      const fromSupervisorId = fromSup?.id ?? null;
      const fromSupervisorName = fromSup?.name ?? 'Unassigned';
      const now = new Date().toISOString();

      // 1. Update student's active supervisor so receiving supervisor's dashboard updates immediately
      db.prepare('UPDATE students SET supervisor_id = ?, updated_at = ? WHERE id = ?').run(
        toSup.id,
        now,
        studentId,
      );

      // 2. Record handover in transfers table
      const transferId = `trf_${crypto.randomUUID()}`;
      db.prepare(
        `INSERT INTO transfers (
          id, student_id, student_name, student_code,
          from_supervisor_id, from_supervisor_name,
          to_supervisor_id, to_supervisor_name,
          transfer_date, reason, week_start, recorded_by, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        transferId,
        studentId,
        student.full_name,
        student.student_code,
        fromSupervisorId,
        fromSupervisorName,
        toSup.id,
        toSup.name,
        transferDate,
        reason,
        weekStart,
        auth.actorName,
        now,
      );

      // 3. Tag receiving weekly record with transferred_in and assign supervisor_id = toSup.id
      const wk = db
        .prepare('SELECT id, lifecycle_tags FROM weekly_records WHERE student_id = ? AND week_start = ?')
        .get(studentId, weekStart) as { id: string; lifecycle_tags: string } | undefined;

      const nextTags = parseTags(wk?.lifecycle_tags).filter((t) => t !== 'transferred_out');
      if (!nextTags.includes('transferred_in')) nextTags.push('transferred_in');

      if (wk) {
        db.prepare(
          'UPDATE weekly_records SET supervisor_id = ?, lifecycle_tags = ?, updated_at = ? WHERE id = ?',
        ).run(toSup.id, JSON.stringify(nextTags), now, wk.id);
      } else {
        db.prepare(
          `INSERT INTO weekly_records (
            id, student_id, week_start, supervisor_id, ustaz_name, qiraat_level, class_time,
            link_status, lifecycle_tags, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 'not_sent', ?, ?)`,
        ).run(
          `wk_${crypto.randomUUID()}`,
          studentId,
          weekStart,
          toSup.id,
          student.ustaz_name,
          student.qiraat_level,
          student.class_time,
          JSON.stringify(nextTags),
          now,
        );
      }

      writeAuditLog({
        studentId,
        studentName: student.full_name,
        actorName: auth.actorName,
        actorRole: auth.role,
        actionType: 'supervisor_transfer',
        summary: `Transferred ${student.full_name} from ${fromSupervisorName} to ${toSup.name} (${transferDate})`,
        details: { fromSupervisorName, toSupervisorName: toSup.name, transferDate, reason },
      });

      res.status(201).json({ id: transferId });
    },
  );

  // ---------------------------------------------------------------------------
  // 11 Automated Categorized Weekly & Monthly Reports
  // ---------------------------------------------------------------------------

  app.get('/api/portal/reports/categorized', requireAuth, (req: AuthedRequest, res) => {
    const auth = req.auth!;
    const period = req.query.period === 'month' ? 'month' : 'week';
    const weekStart = getMondayOfWeek(
      typeof req.query.weekStart === 'string' ? req.query.weekStart.trim() : undefined,
    );
    const month =
      typeof req.query.month === 'string' && /^\d{4}-\d{2}$/.test(req.query.month.trim())
        ? req.query.month.trim()
        : weekStart.slice(0, 7);

    const requestedSupId =
      typeof req.query.supervisorId === 'string' ? req.query.supervisorId.trim() : '';

    const effectiveSupId =
      auth.role === 'supervisor'
        ? auth.controllerId!
        : requestedSupId && requestedSupId !== 'all'
          ? requestedSupId
          : null;

    const conditions: string[] = [];
    const params: string[] = [];

    if (period === 'week') {
      conditions.push('w.week_start = ?');
      params.push(weekStart);
    } else {
      conditions.push('w.week_start LIKE ?');
      params.push(`${month}-%`);
    }

    if (effectiveSupId) {
      conditions.push('COALESCE(w.supervisor_id, s.supervisor_id) = ?');
      params.push(effectiveSupId);
    } else if (auth.role === 'ustaz') {
      conditions.push('LOWER(COALESCE(w.ustaz_name, s.ustaz_name)) = LOWER(?)');
      params.push(auth.actorName);
    }

    const sql = `
      SELECT
        w.student_id, s.student_code, s.full_name,
        COALESCE(w.qiraat_level, s.qiraat_level) AS qiraat_level,
        COALESCE(w.class_time, s.class_time) AS class_time,
        COALESCE(w.ustaz_name, s.ustaz_name) AS ustaz_name,
        COALESCE(w.supervisor_id, s.supervisor_id) AS supervisor_id,
        COALESCE(sup.name, 'Unassigned') AS supervisor_name,
        w.week_start, w.link_status, w.day1, w.day2, w.day3, w.day4, w.day5,
        w.lifecycle_tags, w.followup_status, w.followup_reason, w.followup_notes, w.qa_status
      FROM weekly_records w
      JOIN students s ON s.id = w.student_id
      LEFT JOIN controllers sup ON sup.id = COALESCE(w.supervisor_id, s.supervisor_id)
      WHERE ${conditions.join(' AND ')}
      ORDER BY w.week_start DESC, s.student_code ASC
    `;

    const records = db.prepare(sql).all(...params) as Array<{
      student_id: string;
      student_code: string;
      full_name: string;
      qiraat_level: string;
      class_time: string;
      ustaz_name: string;
      supervisor_id: string | null;
      supervisor_name: string;
      week_start: string;
      link_status: 'sent' | 'not_sent';
      day1: string;
      day2: string;
      day3: string;
      day4: string;
      day5: string;
      lifecycle_tags: string;
      followup_status: 'visited' | 'pending';
      followup_reason: string;
      followup_notes: string;
      qa_status: 'pending' | 'approved' | 'flagged';
    }>;

    // Also load transfers for Category 10 & 11
    const trfConditions: string[] = [];
    const trfParams: string[] = [];
    if (period === 'week') {
      trfConditions.push('week_start = ?');
      trfParams.push(weekStart);
    } else {
      trfConditions.push('transfer_date LIKE ?');
      trfParams.push(`${month}-%`);
    }

    const transferRows = db
      .prepare(
        `SELECT * FROM transfers WHERE ${trfConditions.join(' AND ')} ORDER BY transfer_date DESC`,
      )
      .all(...trfParams) as Array<{
      id: string;
      student_id: string;
      student_name: string;
      student_code: string;
      from_supervisor_id: string | null;
      from_supervisor_name: string;
      to_supervisor_id: string | null;
      to_supervisor_name: string;
      transfer_date: string;
      reason: string;
      week_start: string;
    }>;

    const toBucketItem = (r: (typeof records)[number]) => ({
      studentId: r.student_id,
      studentCode: r.student_code,
      fullName: r.full_name,
      qiraatLevel: r.qiraat_level,
      classTime: r.class_time,
      ustazName: r.ustaz_name,
      supervisorId: r.supervisor_id,
      supervisorName: r.supervisor_name,
      weekStart: r.week_start,
      linkStatus: r.link_status,
      days: [r.day1, r.day2, r.day3, r.day4, r.day5],
      lifecycleTags: parseTags(r.lifecycle_tags),
      followupStatus: r.followup_status,
      followupReason: r.followup_reason,
      followupNotes: r.followup_notes,
      qaStatus: r.qa_status,
    });

    const buckets: Record<string, ReturnType<typeof toBucketItem>[]> = {
      not_sent_link: [],
      sent_not_joined: [],
      visited: [],
      completed_quran: [],
      completed_qaida: [],
      dropped_out: [],
      returned: [],
      changed_time: [],
      changed_ustaz: [],
      transferred_out: [],
      transferred_in: [],
    };

    for (const r of records) {
      const item = toBucketItem(r);
      const days = item.days;
      const tags = item.lifecycleTags;

      if (item.linkStatus === 'not_sent' || days.includes('NL')) {
        buckets.not_sent_link.push(item);
      }
      if (item.linkStatus === 'sent' && days.includes('A')) {
        buckets.sent_not_joined.push(item);
      }
      if (item.followupStatus === 'visited') {
        buckets.visited.push(item);
      }
      if (tags.includes('completed_quran')) buckets.completed_quran.push(item);
      if (tags.includes('completed_qaida')) buckets.completed_qaida.push(item);
      if (tags.includes('dropped_out')) buckets.dropped_out.push(item);
      if (tags.includes('returned')) buckets.returned.push(item);
      if (tags.includes('changed_time')) buckets.changed_time.push(item);
      if (tags.includes('changed_ustaz')) buckets.changed_ustaz.push(item);
      if (tags.includes('transferred_out')) buckets.transferred_out.push(item);
      if (tags.includes('transferred_in')) buckets.transferred_in.push(item);
    }

    // Merge handover transfers into Category 10 (transferred_out) and 11 (transferred_in)
    for (const trf of transferRows) {
      const matchesOut = !effectiveSupId || trf.from_supervisor_id === effectiveSupId;
      const matchesIn = !effectiveSupId || trf.to_supervisor_id === effectiveSupId;

      const transferPayload = {
        fromSupervisorName: trf.from_supervisor_name,
        toSupervisorName: trf.to_supervisor_name,
        transferDate: trf.transfer_date,
        reason: trf.reason,
      };

      if (matchesOut && !buckets.transferred_out.some((i) => i.studentId === trf.student_id && i.weekStart === trf.week_start)) {
        buckets.transferred_out.push({
          studentId: trf.student_id,
          studentCode: trf.student_code,
          fullName: trf.student_name,
          qiraatLevel: '',
          classTime: '',
          ustazName: '',
          supervisorId: trf.from_supervisor_id,
          supervisorName: trf.from_supervisor_name,
          weekStart: trf.week_start,
          linkStatus: 'sent',
          days: ['', '', '', '', ''],
          lifecycleTags: ['transferred_out'],
          followupStatus: 'pending',
          followupReason: trf.reason,
          followupNotes: '',
          qaStatus: 'pending',
          transferInfo: transferPayload,
        } as ReturnType<typeof toBucketItem> & { transferInfo?: typeof transferPayload });
      }

      if (matchesIn) {
        const existingIn = buckets.transferred_in.find(
          (i) => i.studentId === trf.student_id && i.weekStart === trf.week_start,
        ) as (ReturnType<typeof toBucketItem> & { transferInfo?: typeof transferPayload }) | undefined;

        if (existingIn) {
          existingIn.transferInfo = transferPayload;
        } else {
          buckets.transferred_in.push({
            studentId: trf.student_id,
            studentCode: trf.student_code,
            fullName: trf.student_name,
            qiraatLevel: '',
            classTime: '',
            ustazName: '',
            supervisorId: trf.to_supervisor_id,
            supervisorName: trf.to_supervisor_name,
            weekStart: trf.week_start,
            linkStatus: 'sent',
            days: ['', '', '', '', ''],
            lifecycleTags: ['transferred_in'],
            followupStatus: 'pending',
            followupReason: trf.reason,
            followupNotes: '',
            qaStatus: 'pending',
            transferInfo: transferPayload,
          } as ReturnType<typeof toBucketItem> & { transferInfo?: typeof transferPayload });
        }
      }
    }

    const orderedKeys = [
      'not_sent_link',
      'sent_not_joined',
      'visited',
      'completed_quran',
      'completed_qaida',
      'dropped_out',
      'returned',
      'changed_time',
      'changed_ustaz',
      'transferred_out',
      'transferred_in',
    ];

    res.json({
      period,
      weekStart,
      month,
      categories: orderedKeys.map((key) => ({
        key,
        items: buckets[key],
      })),
    });
  });

  // ---------------------------------------------------------------------------
  // QA Alerts, Immutable Audit Log & Finance Payroll/Commission Metrics
  // ---------------------------------------------------------------------------

  app.get('/api/portal/audit-logs', requireAuth, (req: AuthedRequest, res) => {
    const auth = req.auth!;
    const limit = Math.min(200, Math.max(10, Number(req.query.limit) || 100));

    type RawAuditRow = {
      id: string;
      student_id: string | null;
      student_name: string;
      actor_name: string;
      actor_role: string;
      action_type: string;
      summary: string;
      details_json: string;
      created_at: string;
    };

    let rows: RawAuditRow[];
    if (auth.role === 'supervisor') {
      rows = db
        .prepare(
          `SELECT a.* FROM audit_logs a
           LEFT JOIN students s ON s.id = a.student_id
           WHERE s.supervisor_id = ? OR a.actor_name = ?
           ORDER BY a.created_at DESC LIMIT ?`,
        )
        .all(auth.controllerId!, auth.actorName, limit) as RawAuditRow[];
    } else if (auth.role === 'ustaz') {
      rows = db
        .prepare(
          `SELECT a.* FROM audit_logs a
           LEFT JOIN students s ON s.id = a.student_id
           WHERE LOWER(COALESCE(s.ustaz_name, '')) = LOWER(?) OR a.actor_name = ?
           ORDER BY a.created_at DESC LIMIT ?`,
        )
        .all(auth.actorName, auth.actorName, limit) as RawAuditRow[];
    } else {
      rows = db
        .prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT ?')
        .all(limit) as RawAuditRow[];
    }

    res.json({
      logs: rows.map((r) => ({
        id: r.id,
        studentId: r.student_id,
        studentName: r.student_name,
        actorName: r.actor_name,
        actorRole: r.actor_role,
        actionType: r.action_type,
        summary: r.summary,
        detailsJson: r.details_json,
        createdAt: r.created_at,
      })),
    });
  });

  app.get(
    '/api/portal/finance/payroll',
    requireRoles(['owner', 'admin', 'finance']),
    (req, res) => {
      const period = req.query.period === 'month' ? 'month' : 'week';
      const weekStart = getMondayOfWeek(
        typeof req.query.weekStart === 'string' ? req.query.weekStart.trim() : undefined,
      );
      const month =
        typeof req.query.month === 'string' && /^\d{4}-\d{2}$/.test(req.query.month.trim())
          ? req.query.month.trim()
          : weekStart.slice(0, 7);

      const rates = getPayrollRates();

      const rows = db
        .prepare(
          `SELECT
            w.student_id,
            COALESCE(w.ustaz_name, s.ustaz_name) AS ustaz_name,
            COALESCE(w.supervisor_id, s.supervisor_id) AS supervisor_id,
            COALESCE(sup.name, 'Unassigned') AS supervisor_name,
            w.link_status, w.day1, w.day2, w.day3, w.day4, w.day5,
            w.lifecycle_tags, w.followup_status, w.qa_status
          FROM weekly_records w
          JOIN students s ON s.id = w.student_id
          LEFT JOIN controllers sup ON sup.id = COALESCE(w.supervisor_id, s.supervisor_id)
          WHERE ${period === 'week' ? 'w.week_start = ?' : 'w.week_start LIKE ?'}`,
        )
        .all(period === 'week' ? weekStart : `${month}-%`) as Array<{
        student_id: string;
        ustaz_name: string;
        supervisor_id: string | null;
        supervisor_name: string;
        link_status: string;
        day1: string;
        day2: string;
        day3: string;
        day4: string;
        day5: string;
        lifecycle_tags: string;
        followup_status: string;
        qa_status: string;
      }>;

      type MetricAcc = {
        name: string;
        role: 'ustaz' | 'supervisor';
        studentSet: Set<string>;
        verifiedPresentDays: number;
        khatmCount: number;
        qaidaCount: number;
        returnedCount: number;
        qaAlertsCount: number;
      };

      const ustazMap = new Map<string, MetricAcc>();
      const supMap = new Map<string, MetricAcc>();

      const getOrInit = (map: Map<string, MetricAcc>, key: string, role: 'ustaz' | 'supervisor') => {
        let item = map.get(key);
        if (!item) {
          item = {
            name: key,
            role,
            studentSet: new Set(),
            verifiedPresentDays: 0,
            khatmCount: 0,
            qaidaCount: 0,
            returnedCount: 0,
            qaAlertsCount: 0,
          };
          map.set(key, item);
        }
        return item;
      };

      for (const r of rows) {
        const days = [r.day1, r.day2, r.day3, r.day4, r.day5];
        const presentDays = r.qa_status === 'approved' ? days.filter((d) => d === 'P').length : 0;
        const tags = parseTags(r.lifecycle_tags);
        const khatm = tags.includes('completed_quran') ? 1 : 0;
        const qaida = tags.includes('completed_qaida') ? 1 : 0;
        const ret = tags.includes('returned') ? 1 : 0;
        const hasNl = days.includes('NL') || (r.link_status === 'not_sent' && days.some((d) => d !== ''));
        const hasUnvisitedA = days.includes('A') && r.followup_status !== 'visited';
        const alert = hasNl || hasUnvisitedA || r.qa_status === 'flagged' ? 1 : 0;

        const uName = r.ustaz_name.trim() || 'Unassigned Ustaz';
        const uAcc = getOrInit(ustazMap, uName, 'ustaz');
        uAcc.studentSet.add(r.student_id);
        uAcc.verifiedPresentDays += presentDays;
        uAcc.khatmCount += khatm;
        uAcc.qaidaCount += qaida;
        uAcc.returnedCount += ret;
        uAcc.qaAlertsCount += alert;

        const sName = r.supervisor_name || 'Unassigned Supervisor';
        const sAcc = getOrInit(supMap, sName, 'supervisor');
        sAcc.studentSet.add(r.student_id);
        sAcc.verifiedPresentDays += presentDays;
        sAcc.khatmCount += khatm;
        sAcc.qaidaCount += qaida;
        sAcc.returnedCount += ret;
        sAcc.qaAlertsCount += alert;
      }

      const finalize = (acc: MetricAcc) => ({
        name: acc.name,
        role: acc.role,
        studentCount: acc.studentSet.size,
        verifiedPresentDays: acc.verifiedPresentDays,
        khatmCount: acc.khatmCount,
        qaidaCount: acc.qaidaCount,
        returnedCount: acc.returnedCount,
        qaAlertsCount: acc.qaAlertsCount,
        estimatedPay: Math.max(
          0,
          acc.verifiedPresentDays * rates.perPresentDay +
            acc.khatmCount * rates.khatmBonus +
            acc.qaidaCount * rates.qaidaBonus +
            acc.returnedCount * rates.returnBonus -
            acc.qaAlertsCount * rates.qaPenalty,
        ),
      });

      res.json({
        period,
        weekStart,
        month,
        rates,
        ustazMetrics: Array.from(ustazMap.values()).map(finalize),
        supervisorMetrics: Array.from(supMap.values()).map(finalize),
      });
    },
  );

  app.put(
    '/api/portal/finance/rates',
    requireRoles(['owner', 'admin', 'finance']),
    (req: AuthedRequest, res) => {
      const cleanNum = (v: unknown, fallback: number) => {
        const n = Number(v);
        return Number.isFinite(n) && n >= 0 ? Math.min(1_000_000, Math.round(n * 100) / 100) : fallback;
      };
      const current = getPayrollRates();
      const next = {
        perPresentDay: cleanNum(req.body?.perPresentDay, current.perPresentDay),
        khatmBonus: cleanNum(req.body?.khatmBonus, current.khatmBonus),
        qaidaBonus: cleanNum(req.body?.qaidaBonus, current.qaidaBonus),
        returnBonus: cleanNum(req.body?.returnBonus, current.returnBonus),
        qaPenalty: cleanNum(req.body?.qaPenalty, current.qaPenalty),
      };
      setSetting('payroll_rates', JSON.stringify(next));
      writeAuditLog({
        actorName: req.auth!.actorName,
        actorRole: req.auth!.role,
        actionType: 'payroll_rates_updated',
        summary: `Updated commission/penalty rates`,
        details: next,
      });
      res.json({ rates: next });
    },
  );

  // ---------------------------------------------------------------------------
  // Owner Full JSON Backup & Restore (Portable Free Hosting Support)
  // ---------------------------------------------------------------------------

  app.get('/api/owner/backup', requireRoles(['owner']), (_req, res) => {
    const controllers = db.prepare('SELECT * FROM controllers ORDER BY created_at ASC').all();
    const students = db.prepare('SELECT * FROM students ORDER BY created_at ASC').all();
    const weeklyRecords = db.prepare('SELECT * FROM weekly_records ORDER BY week_start ASC').all();
    const transfers = db.prepare('SELECT * FROM transfers ORDER BY created_at ASC').all();
    const auditLogs = db.prepare('SELECT * FROM audit_logs ORDER BY created_at ASC').all();
    const payrollRates = getPayrollRates();

    res.json({
      version: 1,
      exportedAt: new Date().toISOString(),
      payrollRates,
      controllers,
      students,
      weeklyRecords,
      transfers,
      auditLogs,
    });
  });

  app.post('/api/owner/restore', requireRoles(['owner']), (req: AuthedRequest, res) => {
    const body = req.body as Record<string, unknown> | undefined;
    if (
      !body ||
      !Array.isArray(body.controllers) ||
      !Array.isArray(body.students) ||
      !Array.isArray(body.weeklyRecords) ||
      !Array.isArray(body.transfers)
    ) {
      res.status(400).json({ error: 'Invalid backup file format.' });
      return;
    }

    const controllers = body.controllers as Array<Record<string, unknown>>;
    const students = body.students as Array<Record<string, unknown>>;
    const weeklyRecords = body.weeklyRecords as Array<Record<string, unknown>>;
    const transfers = body.transfers as Array<Record<string, unknown>>;
    const auditLogs = Array.isArray(body.auditLogs)
      ? (body.auditLogs as Array<Record<string, unknown>>)
      : [];

    db.exec('BEGIN');
    try {
      // Clear existing portal records cleanly while keeping owner_passcode_hash & active owner session
      db.prepare('DELETE FROM transfers').run();
      db.prepare('DELETE FROM weekly_records').run();
      db.prepare('DELETE FROM students').run();
      db.prepare('DELETE FROM controllers').run();
      db.prepare('DELETE FROM audit_logs').run();

      const insCtrl = db.prepare(
        `INSERT INTO controllers (id, name, role, branch, phone, access_token, is_active, created_at, last_active_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      );
      for (const c of controllers) {
        const id = cleanStr(c.id, 100);
        const name = cleanStr(c.name, 80);
        const accessToken = cleanStr(c.access_token, 128) || generateToken(18);
        if (!id || !name) continue;
        const role = VALID_ROLES.has(c.role as StaffRole) ? String(c.role) : 'supervisor';
        insCtrl.run(
          id,
          name,
          role,
          cleanStr(c.branch, 80),
          cleanStr(c.phone, 30),
          accessToken,
          Number(c.is_active) === 0 ? 0 : 1,
          cleanStr(c.created_at, 40) || new Date().toISOString(),
          typeof c.last_active_at === 'string' ? c.last_active_at : null,
        );
      }

      const insStu = db.prepare(
        `INSERT INTO students (
          id, student_code, full_name, qiraat_level, class_time, ustaz_name,
          supervisor_id, parent_phone, is_active, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      );
      for (const s of students) {
        const id = cleanStr(s.id, 100);
        const studentCode = cleanStr(s.student_code, 30);
        const fullName = cleanStr(s.full_name, 100);
        if (!id || !studentCode || !fullName) continue;
        insStu.run(
          id,
          studentCode,
          fullName,
          cleanStr(s.qiraat_level, 60),
          cleanStr(s.class_time, 60),
          cleanStr(s.ustaz_name, 80),
          typeof s.supervisor_id === 'string' && s.supervisor_id ? s.supervisor_id : null,
          cleanStr(s.parent_phone, 30),
          Number(s.is_active) === 0 ? 0 : 1,
          cleanStr(s.created_at, 40) || new Date().toISOString(),
          cleanStr(s.updated_at, 40) || new Date().toISOString(),
        );
      }

      const insWk = db.prepare(
        `INSERT INTO weekly_records (
          id, student_id, week_start, supervisor_id, ustaz_name, qiraat_level, class_time,
          link_status, day1, day2, day3, day4, day5,
          lifecycle_tags, followup_status, followup_reason, followup_notes,
          qa_status, qa_note, qa_reviewed_by, qa_reviewed_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      );
      for (const w of weeklyRecords) {
        const id = cleanStr(w.id, 100);
        const studentId = cleanStr(w.student_id, 100);
        const weekStart = cleanDate(w.week_start);
        if (!id || !studentId) continue;
        insWk.run(
          id,
          studentId,
          weekStart,
          typeof w.supervisor_id === 'string' && w.supervisor_id ? w.supervisor_id : null,
          cleanStr(w.ustaz_name, 80),
          cleanStr(w.qiraat_level, 60),
          cleanStr(w.class_time, 60),
          VALID_LINK_STATUS.has(String(w.link_status)) ? String(w.link_status) : 'not_sent',
          VALID_ATTENDANCE.has(String(w.day1 ?? '')) ? String(w.day1 ?? '') : '',
          VALID_ATTENDANCE.has(String(w.day2 ?? '')) ? String(w.day2 ?? '') : '',
          VALID_ATTENDANCE.has(String(w.day3 ?? '')) ? String(w.day3 ?? '') : '',
          VALID_ATTENDANCE.has(String(w.day4 ?? '')) ? String(w.day4 ?? '') : '',
          VALID_ATTENDANCE.has(String(w.day5 ?? '')) ? String(w.day5 ?? '') : '',
          typeof w.lifecycle_tags === 'string' ? w.lifecycle_tags : '["active"]',
          VALID_FOLLOWUP_STATUS.has(String(w.followup_status))
            ? String(w.followup_status)
            : 'pending',
          cleanStr(w.followup_reason, 250),
          cleanStr(w.followup_notes, 500),
          VALID_QA_STATUS.has(String(w.qa_status)) ? String(w.qa_status) : 'pending',
          cleanStr(w.qa_note, 500),
          cleanStr(w.qa_reviewed_by, 80),
          typeof w.qa_reviewed_at === 'string' ? w.qa_reviewed_at : null,
          cleanStr(w.updated_at, 40) || new Date().toISOString(),
        );
      }

      const insTrf = db.prepare(
        `INSERT INTO transfers (
          id, student_id, student_name, student_code,
          from_supervisor_id, from_supervisor_name, to_supervisor_id, to_supervisor_name,
          transfer_date, reason, week_start, recorded_by, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      );
      for (const tr of transfers) {
        const id = cleanStr(tr.id, 100);
        const studentId = cleanStr(tr.student_id, 100);
        if (!id || !studentId) continue;
        insTrf.run(
          id,
          studentId,
          cleanStr(tr.student_name, 100),
          cleanStr(tr.student_code, 30),
          typeof tr.from_supervisor_id === 'string' && tr.from_supervisor_id
            ? tr.from_supervisor_id
            : null,
          cleanStr(tr.from_supervisor_name, 80),
          typeof tr.to_supervisor_id === 'string' && tr.to_supervisor_id
            ? tr.to_supervisor_id
            : null,
          cleanStr(tr.to_supervisor_name, 80),
          cleanDate(tr.transfer_date),
          cleanStr(tr.reason, 400),
          cleanDate(tr.week_start),
          cleanStr(tr.recorded_by, 80),
          cleanStr(tr.created_at, 40) || new Date().toISOString(),
        );
      }

      const insAud = db.prepare(
        `INSERT INTO audit_logs (
          id, student_id, student_name, actor_name, actor_role, action_type, summary, details_json, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      );
      for (const a of auditLogs) {
        const id = cleanStr(a.id, 100);
        if (!id) continue;
        insAud.run(
          id,
          typeof a.student_id === 'string' && a.student_id ? a.student_id : null,
          cleanStr(a.student_name, 100),
          cleanStr(a.actor_name, 80),
          cleanStr(a.actor_role, 40),
          cleanStr(a.action_type, 60),
          cleanStr(a.summary, 400),
          typeof a.details_json === 'string' ? a.details_json : '{}',
          cleanStr(a.created_at, 40) || new Date().toISOString(),
        );
      }

      if (body.payrollRates && typeof body.payrollRates === 'object') {
        const pr = body.payrollRates as Record<string, unknown>;
        const num = (v: unknown, def: number) => {
          const n = Number(v);
          return Number.isFinite(n) && n >= 0 ? n : def;
        };
        setSetting(
          'payroll_rates',
          JSON.stringify({
            perPresentDay: num(pr.perPresentDay, 120),
            khatmBonus: num(pr.khatmBonus, 1500),
            qaidaBonus: num(pr.qaidaBonus, 600),
            returnBonus: num(pr.returnBonus, 300),
            qaPenalty: num(pr.qaPenalty, 100),
          }),
        );
      }

      writeAuditLog({
        actorName: req.auth!.actorName,
        actorRole: req.auth!.role,
        actionType: 'database_restored',
        summary: `Restored backup (${controllers.length} staff, ${students.length} students, ${weeklyRecords.length} weekly records)`,
      });

      db.exec('COMMIT');
      res.json({
        ok: true,
        counts: {
          staff: controllers.length,
          students: students.length,
          weeklyRecords: weeklyRecords.length,
          transfers: transfers.length,
        },
      });
    } catch (err) {
      db.exec('ROLLBACK');
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Failed to restore backup file.',
      });
    }
  });

  // ---------------------------------------------------------------------------
  // Frontend Serving (Vite Dev Middleware vs Production Static Dist)
  // ---------------------------------------------------------------------------

  const ROLE_TITLE_LABELS: Record<string, string> = {
    supervisor: 'ተቆጣጣሪ (Supervisor)',
    ustaz: 'ኡስታዝ (Ustaz)',
    admin: 'አስተዳዳሪ (Admin)',
    finance: 'ፋይናንስ (Finance)',
    operator: 'ኦፕሬተር (Operator)',
    qa: 'የጥራት ቁጥጥር (QA)',
    media: 'ሚዲያ (Media)',
  };

  const escapeHtml = (str: string): string =>
    str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const extractStaffTokenFromReq = (req: Request): string | null => {
    const q = typeof req.query.c === 'string' ? req.query.c.trim() : '';
    if (q && q.length <= 128) return q;
    const match = req.path.match(/^\/c\/([^/?#]+)/);
    if (match?.[1]) {
      try {
        const decoded = decodeURIComponent(match[1]).trim();
        return decoded && decoded.length <= 128 ? decoded : null;
      } catch {
        return null;
      }
    }
    return null;
  };

  const injectStaffMetaIntoHtml = (html: string, req: Request): string => {
    const token = extractStaffTokenFromReq(req);
    if (!token) return html;
    const staff = db
      .prepare('SELECT name, role FROM controllers WHERE access_token = ? AND is_active = 1')
      .get(token) as { name: string; role: string } | undefined;
    if (!staff) return html;

    const safeName = escapeHtml(staff.name);
    const safeRole = escapeHtml(ROLE_TITLE_LABELS[staff.role] ?? staff.role);
    const pageTitle = `${safeName} (${safeRole}) — አልፈውዝ ቁርአን ማዕከል (Alfewz Quran Center)`;
    const ogTitle = `${safeName} — አልፈውዝ ቁርአን ማዕከል (Alfewz Quran Center)`;
    const ogDesc = `የ${safeName} (${safeRole}) የግል ሳምንታዊ ክትትል እና ሪፖርት መግቢያ ሊንክ።`;

    return html
      .replace(/<title>[\s\S]*?<\/title>/i, `<title>${pageTitle}</title>`)
      .replace(
        /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
        `<meta name="description" content="${ogDesc}" />`,
      )
      .replace(
        /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
        `<meta property="og:title" content="${ogTitle}" />`,
      )
      .replace(
        /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
        `<meta property="og:description" content="${ogDesc}" />`,
      );
  };

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const transformed = await vite.transformRequest('/@vite/client');
        if (!transformed) {
          next();
          return;
        }
        const safeCode = transformed.code
          .replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR WebSocket disabled */',
          )
          .replace(
            'setupForwardConsoleHandler(transport, forwardConsole);',
            '/* Console WS forwarding disabled */',
          );
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.send(safeCode);
      } catch {
        next();
      }
    });
    app.get(['/', '/c/:token'], async (req, res, next) => {
      if (!extractStaffTokenFromReq(req)) {
        next();
        return;
      }
      try {
        const rawHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        const withMeta = injectStaffMetaIntoHtml(transformed, req);
        res.status(200).set({
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
        });
        res.send(withMeta);
      } catch {
        next();
      }
    });
    app.use(vite.middlewares);
  } else {
    const cwdDist = path.resolve(process.cwd(), 'dist');
    const serverDir = path.dirname(fileURLToPath(import.meta.url));
    const localDist = path.resolve(serverDir, 'dist');
    const distDir = fs.existsSync(path.join(cwdDist, 'index.html')) ? cwdDist : localDist;
    const indexPath = path.join(distDir, 'index.html');
    const cachedProdHtml = fs.existsSync(indexPath) ? fs.readFileSync(indexPath, 'utf8') : null;

    app.use(
      express.static(distDir, {
        index: false,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-store');
          }
        },
      }),
    );
    app.get('*', (req, res) => {
      if (req.path.startsWith('/assets/') || req.path.startsWith('/api/')) {
        res.status(404).end();
        return;
      }
      const baseHtml = cachedProdHtml ?? (fs.existsSync(indexPath) ? fs.readFileSync(indexPath, 'utf8') : null);
      if (baseHtml) {
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.send(injectStaffMetaIntoHtml(baseHtml, req));
      } else {
        res.status(404).send('Build output not found. Please run "npm run build".');
      }
    });
  }

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Unhandled Express error:', err);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Internal server error.' });
    }
  });

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Alfewz Quran Center portal listening on port ${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
