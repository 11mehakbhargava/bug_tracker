import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createDb } from '../src/db.js';
import { createApp } from '../src/app.js';

function startTestServer(appOptions) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'novatrack-api-'));
  const dbPath = path.join(dir, 'api-test.db');
  const db = createDb(dbPath);
  const app = createApp(db, appOptions);

  return new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({
        dir,
        dbPath,
        db,
        server,
        baseUrl: `http://127.0.0.1:${port}`
      });
    });
  });
}

describe('Express bug tracker API', () => {
  const active = [];

  afterEach(async () => {
    while (active.length > 0) {
      const ctx = active.pop();
      await new Promise((resolve) => ctx.server.close(resolve));
      ctx.db.close();
      fs.rmSync(ctx.dir, { recursive: true, force: true });
    }
  });

  it('allows CORS preflight and requests from Vite origin with X-User-Role header', async () => {
    const ctx = await startTestServer();
    active.push(ctx);

    const preflight = await fetch(`${ctx.baseUrl}/api/bugs/1`, {
      method: 'OPTIONS',
      headers: {
        Origin: 'http://localhost:5173',
        'Access-Control-Request-Method': 'PATCH',
        'Access-Control-Request-Headers': 'Content-Type, X-User-Role'
      }
    });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get('access-control-allow-origin'), 'http://localhost:5173');
    const allowedHeaders = (preflight.headers.get('access-control-allow-headers') || '').toLowerCase();
    assert.ok(allowedHeaders.includes('x-user-role'));
  });

  it('supports comma-separated CORS origins and strips trailing slashes', async () => {
    const ctx = await startTestServer({
      corsOrigin: 'https://novatrack-demo.vercel.app/, http://localhost:5173/'
    });
    active.push(ctx);

    const res = await fetch(`${ctx.baseUrl}/api/health`, {
      headers: { Origin: 'https://novatrack-demo.vercel.app' }
    });
    assert.equal(res.status, 200);
    assert.equal(
      res.headers.get('access-control-allow-origin'),
      'https://novatrack-demo.vercel.app'
    );
  });

  it('GET /api/bugs returns 6 seeded bugs, stats, and supports filters and empty results', async () => {
    const ctx = await startTestServer();
    active.push(ctx);

    const res = await fetch(`${ctx.baseUrl}/api/bugs`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.bugs.length, 6);
    assert.equal(body.stats.total, 6);

    const filteredRes = await fetch(`${ctx.baseUrl}/api/bugs?status=Open&severity=Critical`);
    const filteredBody = await filteredRes.json();
    assert.ok(filteredBody.bugs.length >= 1);
    assert.ok(filteredBody.bugs.every((b) => b.status === 'Open' && b.severity === 'Critical'));

    const emptyRes = await fetch(`${ctx.baseUrl}/api/bugs?q=NoMatchBugQuery999`);
    const emptyBody = await emptyRes.json();
    assert.equal(emptyRes.status, 200);
    assert.deepEqual(emptyBody.bugs, []);
    assert.equal(emptyBody.stats.total, 6);
  });

  it('POST /api/bugs creates a bug for reporter, rejects invalid input (400), and blocks missing role (403)', async () => {
    const ctx = await startTestServer();
    active.push(ctx);

    const noRoleRes = await fetch(`${ctx.baseUrl}/api/bugs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Valid title',
        description: 'Valid description',
        severity: 'Low',
        reporterName: 'Aarav'
      })
    });
    assert.equal(noRoleRes.status, 403);

    const badRes = await fetch(`${ctx.baseUrl}/api/bugs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-User-Role': 'reporter'
      },
      body: JSON.stringify({
        title: '  ',
        description: 'abc',
        severity: 'Extreme',
        reporterName: ''
      })
    });
    assert.equal(badRes.status, 400);
    const badBody = await badRes.json();
    assert.ok(badBody.errors.title);
    assert.ok(badBody.errors.description);
    assert.ok(badBody.errors.severity);
    assert.ok(badBody.errors.reporterName);

    const createRes = await fetch(`${ctx.baseUrl}/api/bugs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-User-Role': 'reporter'
      },
      body: JSON.stringify({
        title: 'Dark mode table border invisible',
        description: 'Table cell dividers blend into the card background in dark theme.',
        severity: 'Medium',
        reporterName: 'Tara (QA)',
        status: 'Closed'
      })
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    assert.equal(created.bug.title, 'Dark mode table border invisible');
    assert.equal(created.bug.status, 'Open');
    assert.equal(created.stats.total, 7);
  });

  it('PATCH /api/bugs/:id enforces admin role (403) and persists valid updates across DB reopen', async () => {
    const ctx = await startTestServer();
    active.push(ctx);

    const listBody = await (await fetch(`${ctx.baseUrl}/api/bugs`)).json();
    const targetId = listBody.bugs[0].id;

    for (const badRole of [undefined, 'reporter', 'guest', 'ADMIN']) {
      const headers = { 'Content-Type': 'application/json' };
      if (badRole !== undefined) headers['X-User-Role'] = badRole;
      const forbiddenRes = await fetch(`${ctx.baseUrl}/api/bugs/${targetId}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ status: 'Resolved' })
      });
      assert.equal(forbiddenRes.status, 403);
    }

    const patchRes = await fetch(`${ctx.baseUrl}/api/bugs/${targetId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-User-Role': 'admin'
      },
      body: JSON.stringify({ severity: 'Critical', status: 'Resolved' })
    });
    assert.equal(patchRes.status, 200);
    const patchBody = await patchRes.json();
    assert.equal(patchBody.bug.severity, 'Critical');
    assert.equal(patchBody.bug.status, 'Resolved');

    const reopenedDb = createDb(ctx.dbPath);
    try {
      const checkApp = createApp(reopenedDb);
      await new Promise((resolve) => {
        const s2 = checkApp.listen(0, '127.0.0.1', async () => {
          const { port } = s2.address();
          const reloadRes = await fetch(`http://127.0.0.1:${port}/api/bugs`);
          const reloadBody = await reloadRes.json();
          const saved = reloadBody.bugs.find((b) => b.id === targetId);
          assert.equal(saved.severity, 'Critical');
          assert.equal(saved.status, 'Resolved');
          s2.close(resolve);
        });
      });
    } finally {
      reopenedDb.close();
    }
  });

  it('returns clean JSON 400/404 for invalid IDs, empty/false bodies, malformed JSON, and unknown API paths', async () => {
    const ctx = await startTestServer();
    active.push(ctx);

    for (const badId of ['abc', '0']) {
      const badPatch = await fetch(`${ctx.baseUrl}/api/bugs/${badId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'X-User-Role': 'admin' },
        body: JSON.stringify({ status: 'Open' })
      });
      assert.equal(badPatch.status, 400);

      const badNote = await fetch(`${ctx.baseUrl}/api/bugs/${badId}/review-note`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-User-Role': 'reporter' },
        body: JSON.stringify({ reviewNote: 'Valid note', reviewNoteBy: 'Aarav' })
      });
      assert.equal(badNote.status, 400);
    }

    const emptyBodyRes = await fetch(`${ctx.baseUrl}/api/bugs/1`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'X-User-Role': 'admin' },
      body: JSON.stringify({})
    });
    assert.equal(emptyBodyRes.status, 400);

    const falseClearRes = await fetch(`${ctx.baseUrl}/api/bugs/1`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'X-User-Role': 'admin' },
      body: JSON.stringify({ clearReviewNote: false })
    });
    assert.equal(falseClearRes.status, 400);

    const malformedRes = await fetch(`${ctx.baseUrl}/api/bugs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-User-Role': 'reporter' },
      body: '{"title":'
    });
    assert.equal(malformedRes.status, 400);
    const malformedBody = await malformedRes.json();
    assert.ok(malformedBody.error);

    const missingPatch = await fetch(`${ctx.baseUrl}/api/bugs/999999`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'X-User-Role': 'admin' },
      body: JSON.stringify({ status: 'Closed' })
    });
    assert.equal(missingPatch.status, 404);

    const missingNote = await fetch(`${ctx.baseUrl}/api/bugs/999999/review-note`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-User-Role': 'reporter' },
      body: JSON.stringify({ reviewNote: 'Valid note', reviewNoteBy: 'Aarav' })
    });
    assert.equal(missingNote.status, 404);

    const unknownApi = await fetch(`${ctx.baseUrl}/api/nonexistent`);
    assert.equal(unknownApi.status, 404);
    const unknownBody = await unknownApi.json();
    assert.ok(unknownBody.error);
  });

  it('POST /api/bugs/:id/review-note lets reporter request admin review and admin clear it', async () => {
    const ctx = await startTestServer();
    active.push(ctx);

    const listBody = await (await fetch(`${ctx.baseUrl}/api/bugs`)).json();
    const targetId = listBody.bugs[0].id;

    const badNoteRes = await fetch(`${ctx.baseUrl}/api/bugs/${targetId}/review-note`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-User-Role': 'reporter' },
      body: JSON.stringify({ reviewNote: '  ', reviewNoteBy: 'Aarav' })
    });
    assert.equal(badNoteRes.status, 400);

    const noteRes = await fetch(`${ctx.baseUrl}/api/bugs/${targetId}/review-note`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-User-Role': 'reporter' },
      body: JSON.stringify({
        reviewNote: 'Still reproducible on staging; please raise to High.',
        reviewNoteBy: 'Aarav (QA)'
      })
    });
    assert.equal(noteRes.status, 200);
    const noteBody = await noteRes.json();
    assert.equal(noteBody.bug.reviewNote, 'Still reproducible on staging; please raise to High.');
    assert.equal(noteBody.bug.reviewNoteBy, 'Aarav (QA)');

    const clearRes = await fetch(`${ctx.baseUrl}/api/bugs/${targetId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'X-User-Role': 'admin' },
      body: JSON.stringify({ severity: 'High', clearReviewNote: true })
    });
    assert.equal(clearRes.status, 200);
    const clearBody = await clearRes.json();
    assert.equal(clearBody.bug.severity, 'High');
    assert.equal(clearBody.bug.reviewNote, null);
  });

  it('PATCH /api/bugs/:id lets admin resolve a bug with resolutionNote and rejects invalid/reporter attempts', async () => {
    const ctx = await startTestServer();
    active.push(ctx);

    const listBody = await (await fetch(`${ctx.baseUrl}/api/bugs`)).json();
    const targetId = listBody.bugs.find((b) => b.status === 'Open').id;

    const reporterAttempt = await fetch(`${ctx.baseUrl}/api/bugs/${targetId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'X-User-Role': 'reporter' },
      body: JSON.stringify({ status: 'Resolved', resolutionNote: 'Trying to resolve' })
    });
    assert.equal(reporterAttempt.status, 403);

    const badNote = await fetch(`${ctx.baseUrl}/api/bugs/${targetId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'X-User-Role': 'admin' },
      body: JSON.stringify({ status: 'Resolved', resolutionNote: '  ' })
    });
    assert.equal(badNote.status, 400);

    const resolveRes = await fetch(`${ctx.baseUrl}/api/bugs/${targetId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'X-User-Role': 'admin' },
      body: JSON.stringify({
        status: 'Resolved',
        resolutionNote: 'Added responsive CSS and fixed button click binding.',
        clearReviewNote: true
      })
    });
    assert.equal(resolveRes.status, 200);
    const resolvedBody = await resolveRes.json();
    assert.equal(resolvedBody.bug.status, 'Resolved');
    assert.equal(resolvedBody.bug.resolutionNote, 'Added responsive CSS and fixed button click binding.');
    assert.ok(resolvedBody.bug.resolvedAt);
    assert.equal(resolvedBody.bug.reviewNote, null);
  });
});
