#!/usr/bin/env node
/**
 * One-command local dev: local database + worker + dashboard.
 *
 * Ports can be overridden with DEV_DB_PORT / WORKER_PORT / WEB_PORT, but the
 * worker port must match VITE_API_URL in apps/web/.env for the dashboard to
 * reach the API.
 */
import { spawn } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DB_PORT = process.env.DEV_DB_PORT || '3900';
const WORKER_PORT = process.env.WORKER_PORT || '8788';
const WEB_PORT = process.env.WEB_PORT || '5173';

const COLORS = { db: '\x1b[35m', worker: '\x1b[36m', web: '\x1b[32m' };
const RESET = '\x1b[0m';

const children = [];
let shuttingDown = false;

function start(name, command, args, env = {}) {
  const child = spawn(command, args, {
    cwd: ROOT,
    shell: process.platform === 'win32',
    env: { ...process.env, ...env, FORCE_COLOR: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  const prefix = `${COLORS[name]}[${name}]${RESET}`;
  const relay = (stream) => {
    let buffer = '';
    stream.setEncoding('utf8');
    stream.on('data', (chunk) => {
      buffer += chunk;
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) console.log(`${prefix} ${line}`);
    });
  };
  relay(child.stdout);
  relay(child.stderr);

  child.on('exit', (code) => {
    if (shuttingDown) return;
    console.log(`${prefix} exited with code ${code}`);
    shutdown(code ?? 1);
  });

  children.push(child);
  return child;
}

function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    if (child.exitCode === null) {
      try {
        if (process.platform === 'win32') spawn('taskkill', ['/pid', String(child.pid), '/T', '/F']);
        else child.kill('SIGTERM');
      } catch {}
    }
  }
  setTimeout(() => process.exit(code), 300);
}

for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => shutdown(0));

console.log('Starting URL shortener dev stack...\n');

start('db', process.execPath, ['tools/dev-db/server.mjs'], { DEV_DB_PORT: DB_PORT });
start('worker', 'npm', ['run', 'dev', '-w', 'apps/worker', '--', '--port', WORKER_PORT, '--ip', '127.0.0.1']);
start('web', 'npm', ['run', 'dev', '-w', 'apps/web', '--', '--port', WEB_PORT, '--strictPort']);

console.log(`
  dashboard  http://localhost:${WEB_PORT}
  api        http://localhost:${WORKER_PORT}
  database   http://127.0.0.1:${DB_PORT}  (SQLite, .dev-db/local.sqlite)

  Press Ctrl+C to stop everything.
`);
