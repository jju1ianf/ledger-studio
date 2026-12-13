import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { LedgerDatabase } from './db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '../../..');

const dataDir = process.env.LEDGER_DATA_DIR || path.join(repoRoot, 'data');
const dbPath = process.env.LEDGER_DB_PATH || path.join(dataDir, 'ledger-studio.db');
const staticDir = process.env.LEDGER_STATIC_DIR || path.join(repoRoot, 'packages/web/dist');
const port = Number(process.env.PORT || 3855);
const host = process.env.HOST || '127.0.0.1';

const db = new LedgerDatabase(dbPath);
const app = createApp(db, { staticDir });

const server = app.listen(port, host, () => {
  console.log(`Ledger Studio server listening at http://${host}:${port}`);
  console.log(`SQLite database: ${db.dbPath}`);
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
