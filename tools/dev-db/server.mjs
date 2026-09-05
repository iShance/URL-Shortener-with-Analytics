#!/usr/bin/env node
/**
 * Local stand-in for the PlanetScale HTTP database API, backed by node:sqlite.
 *
 * The worker talks to MySQL through `@planetscale/database`, which speaks HTTP
 * (POST /psdb.v1alpha1.Database/Execute) rather than the MySQL wire protocol.
 * This server implements that protocol against a local SQLite file so the whole
 * stack runs offline with nothing to install.
 *
 * Point the worker at it with:  DATABASE_URL="http://root:local@127.0.0.1:3900"
 */
import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const PORT = Number(process.env.DEV_DB_PORT || 3900);
const DB_PATH = process.env.DEV_DB_PATH || resolve(ROOT, '.dev-db/local.sqlite');
const NO_SEED = process.argv.includes('--no-seed');
const FORCE_SEED = process.argv.includes('--seed');

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS links (
  id            TEXT PRIMARY KEY,
  original      TEXT NOT NULL,
  created_at    TEXT DEFAULT (strftime('%Y-%m-%d %H:%M:%S', 'now')),
  expires_at    TEXT,
  is_active     INTEGER DEFAULT 1,
  password_hash TEXT
);

CREATE TABLE IF NOT EXISTS clicks (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  link_id    TEXT NOT NULL,
  country    TEXT,
  city       TEXT,
  device     TEXT,
  browser    TEXT,
  referrer   TEXT,
  clicked_at TEXT DEFAULT (strftime('%Y-%m-%d %H:%M:%S', 'now')),
  FOREIGN KEY (link_id) REFERENCES links(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_link_id ON clicks(link_id);
CREATE INDEX IF NOT EXISTS idx_clicked_at ON clicks(clicked_at);
`;

mkdirSync(dirname(DB_PATH), { recursive: true });
const isNewDb = !existsSync(DB_PATH);
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');
db.exec(SCHEMA_SQL);

/* ---------------------------------------------------------------- SQL shim */

const MYSQL_ESCAPES = {
  '0': '\0', b: '\b', n: '\n', r: '\r', t: '\t', Z: '\x1a',
  '\\': '\\', '"': '"', "'": "'",
};

/**
 * `@planetscale/database` inlines bound parameters using MySQL escaping rules
 * (a quote becomes \'), which SQLite reads literally. Re-quote every string
 * literal the SQLite way and translate the few MySQL-only keywords in play.
 */
function toSqlite(sql) {
  let out = '';
  let plain = '';
  let i = 0;

  const flushPlain = () => {
    out += plain.replace(/\bINSERT\s+IGNORE\s+INTO\b/gi, 'INSERT OR IGNORE INTO');
    plain = '';
  };

  while (i < sql.length) {
    if (sql[i] !== "'") {
      plain += sql[i++];
      continue;
    }
    flushPlain();
    i++; // opening quote
    let value = '';
    while (i < sql.length) {
      const c = sql[i];
      if (c === '\\' && i + 1 < sql.length) {
        const next = sql[i + 1];
        value += next in MYSQL_ESCAPES ? MYSQL_ESCAPES[next] : next;
        i += 2;
        continue;
      }
      if (c === "'") {
        if (sql[i + 1] === "'") { value += "'"; i += 2; continue; }
        i++;
        break;
      }
      value += c;
      i++;
    }
    out += `'${value.replace(/'/g, "''")}'`;
  }
  flushPlain();
  return out;
}

/* ------------------------------------------------ PlanetScale wire encoding */

function fieldType(value) {
  if (typeof value === 'bigint') return 'INT64';
  if (typeof value === 'number') return Number.isInteger(value) ? 'INT32' : 'FLOAT64';
  if (value instanceof Uint8Array) return 'BLOB';
  return 'VARCHAR';
}

function inferTypes(rows, names) {
  return names.map((name) => {
    for (const row of rows) {
      if (row[name] !== null && row[name] !== undefined) return fieldType(row[name]);
    }
    return 'NULL';
  });
}

/** Rows travel as base64 of the columns' UTF-8 bytes concatenated, plus byte lengths. */
function encodeRows(rows, names) {
  return rows.map((row) => {
    const chunks = [];
    const lengths = [];
    for (const name of names) {
      const value = row[name];
      if (value === null || value === undefined) {
        lengths.push('-1');
        continue;
      }
      const buf = value instanceof Uint8Array
        ? Buffer.from(value)
        : Buffer.from(String(value), 'utf8');
      lengths.push(String(buf.length));
      chunks.push(buf);
    }
    return { lengths, values: Buffer.concat(chunks).toString('base64') };
  });
}

function columnNames(stmt, rows) {
  if (rows.length > 0) return Object.keys(rows[0]);
  try {
    return stmt.columns().map((c) => c.name);
  } catch {
    return [];
  }
}

function execute(rawSql) {
  const sql = toSqlite(rawSql);
  const head = sql.trim().split(/\s+/, 1)[0].toUpperCase();

  if (['BEGIN', 'START', 'COMMIT', 'ROLLBACK', 'SAVEPOINT', 'RELEASE'].includes(head)) {
    db.exec(sql.replace(/^\s*START\s+TRANSACTION/i, 'BEGIN'));
    return { fields: [], rows: [], rowsAffected: '0', insertId: '0' };
  }

  const stmt = db.prepare(sql);
  const returnsRows =
    ['SELECT', 'WITH', 'PRAGMA', 'EXPLAIN'].includes(head) || /\bRETURNING\b/i.test(sql);

  if (!returnsRows) {
    const info = stmt.run();
    return {
      fields: [],
      rows: [],
      rowsAffected: String(Number(info.changes ?? 0)),
      insertId: String(Number(info.lastInsertRowid ?? 0)),
    };
  }

  const rows = stmt.all();
  const names = columnNames(stmt, rows);
  const types = inferTypes(rows, names);
  return {
    fields: names.map((name, ix) => ({
      name,
      type: types[ix],
      ...(types[ix] === 'BLOB' ? { charset: 63 } : {}),
    })),
    rows: encodeRows(rows, names),
    rowsAffected: '0',
    insertId: '0',
  };
}

/* ------------------------------------------------------------------ seeding */

function nanoid(size) {
  const alphabet = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  return Array.from(crypto.randomBytes(size)).map((b) => alphabet[b % alphabet.length]).join('');
}

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function seed() {
  const named = [
    { id: 'portfolio', original: 'https://ishance.com' },
    { id: 'github', original: 'https://github.com/hamdm' },
    { id: 'linkedin', original: 'https://linkedin.com/in/hamdm' },
    { id: 'x', original: 'https://twitter.com/hamdm' },
    { id: 'blog', original: 'https://ishance.com/blog' },
  ];
  const random = ['abc123', 'def456', 'ghi789', 'jkl012', 'mno345'].map((id) => ({
    id,
    original: `https://example.com/page/${nanoid(6)}`,
  }));

  const insertLink = db.prepare('INSERT OR IGNORE INTO links (id, original) VALUES (?, ?)');
  for (const link of [...named, ...random]) insertLink.run(link.id, link.original);

  const insertClick = db.prepare(
    `INSERT INTO clicks (link_id, country, city, device, browser, referrer, clicked_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  const countries = ['US', 'GB', 'DE', 'FR', 'CA', 'AU', 'IN', 'BR', 'JP', 'NG'];
  const cities = ['New York', 'London', 'Berlin', 'Paris', 'Toronto', 'Sydney', 'Mumbai', 'Sao Paulo', 'Tokyo', 'Lagos'];
  const devices = ['desktop', 'mobile', 'tablet'];
  const browsers = ['Chrome', 'Firefox', 'Safari', 'Edge'];
  const referrers = ['https://google.com', 'https://twitter.com', 'https://github.com', ''];

  const ids = db.prepare('SELECT id FROM links').all().map((row) => row.id);
  for (const id of ids) {
    const clicks = Math.floor(Math.random() * 20) + 1;
    for (let i = 0; i < clicks; i++) {
      const daysAgo = Math.floor(Math.random() * 30);
      const at = new Date(Date.now() - daysAgo * 86400000 - Math.random() * 86400000);
      insertClick.run(
        id,
        pick(countries),
        pick(cities),
        pick(devices),
        pick(browsers),
        pick(referrers),
        at.toISOString().slice(0, 19).replace('T', ' ')
      );
    }
  }
  const total = db.prepare('SELECT COUNT(*) AS n FROM clicks').get().n;
  console.log(`[db] seeded ${ids.length} links and ${total} clicks`);
}

const linkCount = db.prepare('SELECT COUNT(*) AS n FROM links').get().n;
if (FORCE_SEED || (isNewDb && linkCount === 0 && !NO_SEED)) seed();

/* ------------------------------------------------------------------- server */

function readBody(req) {
  return new Promise((res, rej) => {
    let data = '';
    req.on('data', (chunk) => { data += chunk; });
    req.on('end', () => res(data));
    req.on('error', rej);
  });
}

function json(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

const SESSION = { signature: 'local-dev' };

const server = createServer(async (req, res) => {
  if (req.method === 'GET' && (req.url === '/' || req.url === '/health')) {
    return json(res, 200, {
      status: 'ok',
      driver: 'node:sqlite',
      file: DB_PATH,
      links: db.prepare('SELECT COUNT(*) AS n FROM links').get().n,
      clicks: db.prepare('SELECT COUNT(*) AS n FROM clicks').get().n,
    });
  }

  if (req.method !== 'POST') {
    return json(res, 404, { error: { message: 'Not found', code: 'not_found' } });
  }

  const path = (req.url || '').split('?')[0];

  if (path === '/psdb.v1alpha1.Database/CreateSession') {
    return json(res, 200, { session: SESSION, timing: 0 });
  }

  if (path !== '/psdb.v1alpha1.Database/Execute') {
    return json(res, 404, { error: { message: `Unknown endpoint ${path}`, code: 'not_found' } });
  }

  let query = '';
  try {
    ({ query } = JSON.parse((await readBody(req)) || '{}'));
    const result = execute(query);
    if (process.env.DEV_DB_VERBOSE) console.log(`[db] ${query}`);
    return json(res, 200, { session: SESSION, result, timing: 0 });
  } catch (err) {
    console.error(`[db] query failed: ${query}`);
    console.error(`[db]   ${err.message}`);
    return json(res, 200, { session: SESSION, error: { message: err.message, code: 'unknown' } });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[db] PlanetScale-compatible SQLite API on http://127.0.0.1:${PORT}`);
  console.log(`[db] file: ${DB_PATH}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close();
    try { db.close(); } catch {}
    process.exit(0);
  });
}
