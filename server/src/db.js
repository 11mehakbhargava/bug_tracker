import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const SEED_BUGS = [
  {
    title: 'Checkout coupon input clears on validation error',
    description: 'Applying an expired promo code erases the entire billing form instead of showing an inline message.',
    severity: 'High',
    status: 'Open',
    reporterName: 'Aarav (QA)',
    reviewNote: null,
    reviewNoteBy: null,
    reviewNoteAt: null
  },
  {
    title: 'Session timeout modal overlaps mobile navbar',
    description: 'On 375px viewports the inactivity warning dialog renders behind the sticky header.',
    severity: 'Medium',
    status: 'In Progress',
    reporterName: 'Meera (Support)',
    reviewNote: null,
    reviewNoteBy: null,
    reviewNoteAt: null
  },
  {
    title: 'Invoice PDF download returns blank page in Firefox',
    description: 'Clicking Download Receipt opens a white tab with no PDF stream in Firefox 132.',
    severity: 'Critical',
    status: 'Open',
    reporterName: 'Kabir (Tester)',
    reviewNote: 'Customers blocked on monthly billing export; please prioritize for hotfix.',
    reviewNoteBy: 'Kabir (Tester)',
    reviewNoteAt: '2026-12-10T14:20:00.000Z'
  },
  {
    title: 'Notification bell count lags after marking all read',
    description: 'Unread badge stays at 3 until the user navigates to another screen.',
    severity: 'Low',
    status: 'Resolved',
    reporterName: 'Riya (Product)',
    reviewNote: null,
    reviewNoteBy: null,
    reviewNoteAt: null,
    resolutionNote: 'Synced unread badge state with mark-all-read store action.',
    resolvedAt: '2026-12-10T16:45:00.000Z'
  },
  {
    title: 'Webhook retry schedule ignores exponential backoff',
    description: 'Failed delivery attempts retry every 5 seconds instead of waiting 1m, 5m, 15m.',
    severity: 'High',
    status: 'In Progress',
    reporterName: 'Devika (QA)',
    reviewNote: null,
    reviewNoteBy: null,
    reviewNoteAt: null
  },
  {
    title: 'Search bar trims trailing space while typing',
    description: 'Typing two words separated by a space jumps the cursor and strips the space character.',
    severity: 'Low',
    status: 'Closed',
    reporterName: 'Ishaan (Support)',
    reviewNote: null,
    reviewNoteBy: null,
    reviewNoteAt: null
  }
];

function escapeLike(value) {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

function mapRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    severity: row.severity,
    status: row.status,
    reporterName: row.reporter_name,
    reviewNote: row.review_note ?? null,
    reviewNoteBy: row.review_note_by ?? null,
    reviewNoteAt: row.review_note_at ?? null,
    resolutionNote: row.resolution_note ?? null,
    resolvedAt: row.resolved_at ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

/**
 * Open or initialize the SQLite database and seed fictional records when empty.
 */
export function createDb(dbPath) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec(`
    CREATE TABLE IF NOT EXISTS bugs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      severity TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Open',
      reporter_name TEXT NOT NULL,
      review_note TEXT,
      review_note_by TEXT,
      review_note_at TEXT,
      resolution_note TEXT,
      resolved_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  const existingColumns = new Set(
    db.prepare('PRAGMA table_info(bugs)').all().map((col) => col.name)
  );
  if (!existingColumns.has('resolution_note')) {
    db.exec('ALTER TABLE bugs ADD COLUMN resolution_note TEXT;');
  }
  if (!existingColumns.has('resolved_at')) {
    db.exec('ALTER TABLE bugs ADD COLUMN resolved_at TEXT;');
  }

  const countRow = db.prepare('SELECT COUNT(*) AS count FROM bugs').get();
  if (countRow.count === 0) {
    const now = new Date().toISOString();
    const insert = db.prepare(`
      INSERT INTO bugs (
        title, description, severity, status, reporter_name,
        review_note, review_note_by, review_note_at,
        resolution_note, resolved_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const seed of SEED_BUGS) {
      insert.run(
        seed.title,
        seed.description,
        seed.severity,
        seed.status,
        seed.reporterName,
        seed.reviewNote,
        seed.reviewNoteBy,
        seed.reviewNoteAt,
        seed.resolutionNote ?? null,
        seed.resolvedAt ?? null,
        now,
        now
      );
    }
  }

  return db;
}

/**
 * List bugs matching optional status, severity, and literal text search filters.
 */
export function listBugs(db, filters = {}) {
  const conditions = [];
  const params = [];

  if (filters.status && filters.status !== 'All') {
    conditions.push('status = ?');
    params.push(filters.status);
  }
  if (filters.severity && filters.severity !== 'All') {
    conditions.push('severity = ?');
    params.push(filters.severity);
  }
  if (filters.q && filters.q.trim()) {
    const term = `%${escapeLike(filters.q.trim().toLowerCase())}%`;
    conditions.push(
      "(LOWER(title) LIKE ? ESCAPE '\\' OR LOWER(description) LIKE ? ESCAPE '\\' OR LOWER(reporter_name) LIKE ? ESCAPE '\\')"
    );
    params.push(term, term, term);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const stmt = db.prepare(`SELECT * FROM bugs ${whereClause} ORDER BY id DESC`);
  return stmt.all(...params).map(mapRow);
}

/**
 * Fetch a single bug record by numeric ID.
 */
export function getBugById(db, id) {
  const row = db.prepare('SELECT * FROM bugs WHERE id = ?').get(id);
  return mapRow(row);
}

/**
 * Insert a newly reported bug with forced initial status 'Open'.
 */
export function createBug(db, { title, description, severity, reporterName }) {
  const now = new Date().toISOString();
  const result = db
    .prepare(`
      INSERT INTO bugs (
        title, description, severity, status, reporter_name, created_at, updated_at
      ) VALUES (?, ?, ?, 'Open', ?, ?, ?)
    `)
    .run(title, description, severity, reporterName, now, now);

  return getBugById(db, Number(result.lastInsertRowid));
}

/**
 * Update severity, status, and/or clear a pending reporter review note.
 */
export function updateBug(db, id, patch) {
  const existing = getBugById(db, id);
  if (!existing) return null;

  const sets = [];
  const params = [];

  const now = new Date().toISOString();

  if (patch.severity !== undefined) {
    sets.push('severity = ?');
    params.push(patch.severity);
  }
  if (patch.status !== undefined) {
    sets.push('status = ?');
    params.push(patch.status);
    if (patch.status === 'Resolved' && patch.resolutionNote === undefined && !existing.resolvedAt) {
      sets.push('resolved_at = ?');
      params.push(now);
    } else if (patch.status !== 'Resolved' && patch.status !== 'Closed' && patch.resolutionNote === undefined) {
      sets.push('resolution_note = NULL', 'resolved_at = NULL');
    }
  }
  if (patch.resolutionNote !== undefined) {
    sets.push('resolution_note = ?', 'resolved_at = ?');
    params.push(patch.resolutionNote, now);
  }
  if (patch.clearReviewNote === true) {
    sets.push('review_note = NULL', 'review_note_by = NULL', 'review_note_at = NULL');
  }

  if (sets.length === 0) return existing;

  sets.push('updated_at = ?');
  params.push(now, id);

  db.prepare(`UPDATE bugs SET ${sets.join(', ')} WHERE id = ?`).run(...params);
  return getBugById(db, id);
}

/**
 * Attach or replace the reporter review request note on a bug.
 */
export function setReviewNote(db, id, { reviewNote, reviewNoteBy }) {
  const existing = getBugById(db, id);
  if (!existing) return null;

  const now = new Date().toISOString();
  db.prepare(`
    UPDATE bugs
    SET review_note = ?, review_note_by = ?, review_note_at = ?, updated_at = ?
    WHERE id = ?
  `).run(reviewNote, reviewNoteBy, now, now, id);

  return getBugById(db, id);
}

/**
 * Compute dashboard summary counts across all persisted bugs.
 */
export function getSummaryStats(db) {
  const row = db.prepare(`
    SELECT
      COUNT(*) AS total,
      SUM(CASE WHEN status = 'Open' THEN 1 ELSE 0 END) AS open,
      SUM(CASE WHEN status = 'In Progress' THEN 1 ELSE 0 END) AS inProgress,
      SUM(CASE WHEN status = 'Resolved' THEN 1 ELSE 0 END) AS resolved,
      SUM(CASE WHEN status = 'Closed' THEN 1 ELSE 0 END) AS closed,
      SUM(CASE WHEN severity = 'Critical' THEN 1 ELSE 0 END) AS critical
    FROM bugs
  `).get();

  return {
    total: Number(row.total ?? 0),
    open: Number(row.open ?? 0),
    inProgress: Number(row.inProgress ?? 0),
    resolved: Number(row.resolved ?? 0),
    closed: Number(row.closed ?? 0),
    critical: Number(row.critical ?? 0)
  };
}
