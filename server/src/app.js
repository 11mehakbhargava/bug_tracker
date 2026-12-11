import cors from 'cors';
import express from 'express';
import {
  listBugs,
  getBugById,
  createBug,
  updateBug,
  setReviewNote,
  getSummaryStats
} from './db.js';
import {
  ROLES,
  parseRole,
  validateCreateBug,
  validateUpdateBug,
  validateReviewNote
} from './validation.js';

function parsePositiveId(rawId) {
  if (typeof rawId !== 'string' || !/^[1-9]\d*$/.test(rawId)) {
    return null;
  }
  const num = Number(rawId);
  return Number.isSafeInteger(num) ? num : null;
}

function requireRole(allowedRoles, forbiddenMessage) {
  return (req, res, next) => {
    const role = parseRole(req.get('X-User-Role'));
    if (!role || !allowedRoles.includes(role)) {
      return res.status(403).json({
        error: forbiddenMessage
      });
    }
    req.userRole = role;
    return next();
  };
}

function parseAllowedOrigins(rawOrigin) {
  return String(rawOrigin || 'http://localhost:5173')
    .split(',')
    .map((item) => item.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

/**
 * Create the standalone Express REST API wired to the provided SQLite database.
 */
export function createApp(db, options = {}) {
  const app = express();
  const allowedOrigins = parseAllowedOrigins(options.corsOrigin || process.env.CORS_ORIGIN);

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true);
        const normalized = origin.replace(/\/+$/, '');
        if (allowedOrigins.includes(normalized)) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      methods: ['GET', 'POST', 'PATCH', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'X-User-Role']
    })
  );
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'novatrack-api' });
  });

  app.get('/api/bugs', (req, res) => {
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const severity = typeof req.query.severity === 'string' ? req.query.severity : undefined;
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;

    const bugs = listBugs(db, { status, severity, q });
    const stats = getSummaryStats(db);
    res.json({ bugs, stats });
  });

  app.post(
    '/api/bugs',
    requireRole(ROLES, 'Valid X-User-Role ("reporter" or "admin") is required to report a bug.'),
    (req, res) => {
      const check = validateCreateBug(req.body);
      if (!check.ok) {
        return res.status(400).json({
          error: check.message,
          errors: check.errors
        });
      }

      const bug = createBug(db, check.data);
      const stats = getSummaryStats(db);
      return res.status(201).json({ bug, stats });
    }
  );

  app.patch(
    '/api/bugs/:id',
    requireRole(['admin'], 'Access denied: only Developer / Admin role can update bug severity or status.'),
    (req, res) => {
      const id = parsePositiveId(req.params.id);
      if (!id) {
        return res.status(400).json({ error: 'Invalid bug ID.' });
      }

      const check = validateUpdateBug(req.body);
      if (!check.ok) {
        return res.status(400).json({
          error: check.message,
          errors: check.errors
        });
      }

      const updated = updateBug(db, id, check.data);
      if (!updated) {
        return res.status(404).json({ error: `Bug #${id} not found.` });
      }

      const stats = getSummaryStats(db);
      return res.json({ bug: updated, stats });
    }
  );

  app.post(
    '/api/bugs/:id/review-note',
    requireRole(ROLES, 'Valid X-User-Role ("reporter" or "admin") is required to submit a review note.'),
    (req, res) => {
      const id = parsePositiveId(req.params.id);
      if (!id) {
        return res.status(400).json({ error: 'Invalid bug ID.' });
      }

      const check = validateReviewNote(req.body);
      if (!check.ok) {
        return res.status(400).json({
          error: check.message,
          errors: check.errors
        });
      }

      const existing = getBugById(db, id);
      if (!existing) {
        return res.status(404).json({ error: `Bug #${id} not found.` });
      }

      const updated = setReviewNote(db, id, check.data);
      const stats = getSummaryStats(db);
      return res.json({ bug: updated, stats });
    }
  );

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.use((err, _req, res, next) => {
    if (err && err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Malformed JSON request body.' });
    }
    if (err && err.type === 'entity.too.large') {
      return res.status(413).json({ error: 'Request payload too large (max 64kb).' });
    }
    return next(err);
  });

  return app;
}
