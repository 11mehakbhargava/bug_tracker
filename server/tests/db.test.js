import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  createDb,
  listBugs,
  getBugById,
  createBug,
  updateBug,
  setReviewNote,
  getSummaryStats
} from '../src/db.js';

function makeTempDbPath() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'novatrack-db-'));
  return { dir, dbPath: path.join(dir, 'test.db') };
}

describe('SQLite bug store', () => {
  const tempDirs = [];

  afterEach(() => {
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop();
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('seeds 6 fictional bugs on initial creation', () => {
    const { dir, dbPath } = makeTempDbPath();
    tempDirs.push(dir);
    const db = createDb(dbPath);

    try {
      const bugs = listBugs(db);
      assert.equal(bugs.length, 6);
      assert.ok(bugs.every((b) => b.id && b.title && b.severity && b.status && b.reporterName));
    } finally {
      db.close();
    }
  });

  it('preserves created and updated records across reopen without duplicating seeds', () => {
    const { dir, dbPath } = makeTempDbPath();
    tempDirs.push(dir);

    const db1 = createDb(dbPath);
    const created = createBug(db1, {
      title: 'Export CSV freezes on large filter',
      description: 'Clicking Export CSV with 200+ rows stalls the browser tab.',
      severity: 'High',
      reporterName: 'Vikram (QA)'
    });
    assert.equal(created.status, 'Open');

    const updated = updateBug(db1, created.id, {
      severity: 'Critical',
      status: 'In Progress'
    });
    assert.equal(updated.severity, 'Critical');
    assert.equal(updated.status, 'In Progress');
    db1.close();

    const db2 = createDb(dbPath);
    try {
      const allBugs = listBugs(db2);
      assert.equal(allBugs.length, 7);
      const reloaded = getBugById(db2, created.id);
      assert.equal(reloaded.title, 'Export CSV freezes on large filter');
      assert.equal(reloaded.severity, 'Critical');
      assert.equal(reloaded.status, 'In Progress');
    } finally {
      db2.close();
    }
  });

  it('filters bugs by status, severity, and literal search query including LIKE wildcards', () => {
    const { dir, dbPath } = makeTempDbPath();
    tempDirs.push(dir);
    const db = createDb(dbPath);

    try {
      const created = createBug(db, {
        title: '100% CPU spike on export_csv',
        description: 'Gateway hangs during export_csv batch.',
        severity: 'Critical',
        reporterName: 'Neha (QA)'
      });

      const byPercent = listBugs(db, { q: '100%' });
      assert.equal(byPercent.length, 1);
      assert.equal(byPercent[0].id, created.id);

      const justWildcard = listBugs(db, { q: '%' });
      assert.equal(justWildcard.length, 1);
      assert.equal(justWildcard[0].id, created.id);

      const byStatusAndSeverity = listBugs(db, { status: 'Open', severity: 'Critical', q: 'export_csv' });
      assert.equal(byStatusAndSeverity.length, 1);

      const unmatched = listBugs(db, { q: 'ThisDoesNotExistAnywhereXYZ' });
      assert.deepEqual(unmatched, []);
    } finally {
      db.close();
    }
  });

  it('stores reporter review note and clears it when requested by admin', () => {
    const { dir, dbPath } = makeTempDbPath();
    tempDirs.push(dir);
    const db = createDb(dbPath);

    try {
      const [first] = listBugs(db);
      const noted = setReviewNote(db, first.id, {
        reviewNote: 'Please escalate to Critical; blocking release.',
        reviewNoteBy: 'Aarav (QA)'
      });
      assert.equal(noted.reviewNote, 'Please escalate to Critical; blocking release.');
      assert.equal(noted.reviewNoteBy, 'Aarav (QA)');
      assert.ok(noted.reviewNoteAt);

      const cleared = updateBug(db, first.id, { clearReviewNote: true });
      assert.equal(cleared.reviewNote, null);
      assert.equal(cleared.reviewNoteBy, null);
      assert.equal(cleared.reviewNoteAt, null);
    } finally {
      db.close();
    }
  });

  it('computes accurate summary counts', () => {
    const { dir, dbPath } = makeTempDbPath();
    tempDirs.push(dir);
    const db = createDb(dbPath);

    try {
      const bugs = listBugs(db);
      const stats = getSummaryStats(db);
      assert.equal(stats.total, bugs.length);
      assert.equal(
        stats.open + stats.inProgress + stats.resolved + stats.closed,
        stats.total
      );
      assert.equal(
        stats.critical,
        bugs.filter((b) => b.severity === 'Critical').length
      );
    } finally {
      db.close();
    }
  });

  it('stores resolutionNote and resolvedAt, clears them on reopen, and migrates legacy DBs', async () => {
    const { DatabaseSync } = await import('node:sqlite');
    const { dir, dbPath } = makeTempDbPath();
    tempDirs.push(dir);

    // Simulate an existing DB created before resolution_note/resolved_at existed
    const legacy = new DatabaseSync(dbPath);
    legacy.exec(`
      CREATE TABLE bugs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        severity TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'Open',
        reporter_name TEXT NOT NULL,
        review_note TEXT,
        review_note_by TEXT,
        review_note_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      INSERT INTO bugs (title, description, severity, status, reporter_name, created_at, updated_at)
      VALUES ('Legacy bug', 'Legacy desc here', 'High', 'Open', 'Mehak (QA)', '2026-12-11T00:00:00.000Z', '2026-12-11T00:00:00.000Z');
    `);
    legacy.close();

    const db = createDb(dbPath);
    try {
      const resolved = updateBug(db, 1, {
        status: 'Resolved',
        resolutionNote: 'Fixed button handler and responsive width.'
      });
      assert.equal(resolved.status, 'Resolved');
      assert.equal(resolved.resolutionNote, 'Fixed button handler and responsive width.');
      assert.ok(resolved.resolvedAt);

      const reopened = updateBug(db, 1, { status: 'Open' });
      assert.equal(reopened.status, 'Open');
      assert.equal(reopened.resolutionNote, null);
      assert.equal(reopened.resolvedAt, null);
    } finally {
      db.close();
    }
  });
});
