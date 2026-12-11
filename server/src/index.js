import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDb } from './db.js';
import { createApp } from './app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(__dirname, '..');

const port = Number(process.env.PORT || 3001);
const dbPath = process.env.DB_PATH || path.join(serverRoot, 'data', 'novatrack.db');

const db = createDb(dbPath);
const app = createApp(db);

const server = app.listen(port, () => {
  console.log(`NovaTrack Backend API listening on http://localhost:${port}`);
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
