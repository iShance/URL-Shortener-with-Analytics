# URL Shortener with Analytics

A full-stack URL shortening service like Bitly, hosted at `go.ishance.com`.
Create short links, share them, and track detailed click analytics through a dashboard.

## Tech Stack

<!-- markdownlint-disable MD060 -->

| Layer    | Technology                                        |
| -------- | -------------------------------------------------- |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, Recharts |
| Backend  | Cloudflare Workers (Hono), `@planetscale/database` |
| Cache    | Cloudflare KV Store                               |
| Database | MySQL (via PlanetScale HTTP driver)               |
| Auth     | JWT (jose)                                        |

<!-- markdownlint-enable MD060 -->

## Project Structure

```text
url-shortener/
├── apps/
│   ├── web/          React dashboard — Cloudflare Pages
│   └── worker/       Edge worker — redirects + REST API + analytics
├── packages/
│   └── db/           Schema, migrations, seed scripts
├── tools/
│   ├── dev.mjs       Runs db + worker + web together (npm run dev)
│   └── dev-db/       Local PlanetScale-over-HTTP API backed by SQLite
└── README.md
```

## Quick Start

### Prerequisites

- Node.js 22+ (the local database uses the built-in `node:sqlite`)
- Cloudflare account — only needed to *deploy*, not to run locally

### Local development (nothing to install)

```bash
npm install
npm run dev
```

That starts three processes and streams their logs together:

| Process | URL | What it is |
| ------- | --- | ---------- |
| `web` | <http://localhost:5173> | React dashboard (Vite) |
| `worker` | <http://localhost:8788> | Redirects + REST API (Wrangler/Miniflare, KV simulated) |
| `db` | <http://127.0.0.1:3900> | Local database (see below) |

Open <http://localhost:5173> — no sign-in, the dashboard opens straight away. The
database seeds itself on first run with 10 sample links and ~30 days of click
history, so the dashboard and analytics charts have data immediately.

#### The dashboard password

`apps/worker/.dev.vars` ships with `AUTH_DISABLED=true`, which turns off the login
screen and the API's `Authorization` check for local development. `/api/health`
reports this as `authRequired`, and the dashboard skips its login screen when the
API says no password is needed.

To develop *with* the password instead, set `AUTH_DISABLED=false` in
`apps/worker/.dev.vars`, restart (`npm run dev`), and sign in with the value of
`JWT_SECRET` (`dev-secret-please-change` by default).

> **Deployed instances keep the password.** `AUTH_DISABLED` is `"false"` in
> `wrangler.toml`, and `.dev.vars` is local-only and gitignored. Setting it to
> `"true"` on a deployed worker would leave the whole API — create, edit and
> delete — open to anyone.

Ctrl+C stops all three. `npm run dev:db`, `npm run dev:worker` and `npm run dev:web`
still run each piece on its own.

#### How the local database works

The worker reaches MySQL through `@planetscale/database`, which speaks **HTTP**
rather than the MySQL wire protocol — so a plain local `mysqld` is not enough on
its own. [`tools/dev-db/server.mjs`](tools/dev-db/server.mjs) implements that same
HTTP protocol against a SQLite file at `.dev-db/local.sqlite` (gitignored), so the
whole stack runs offline with nothing to install.

```bash
node tools/dev-db/server.mjs --seed      # re-seed sample data
node tools/dev-db/server.mjs --no-seed   # start empty
rm -rf .dev-db                           # reset from scratch
DEV_DB_VERBOSE=1 npm run dev             # log every SQL statement
```

Ports come from `DEV_DB_PORT`, `WORKER_PORT` and `WEB_PORT`. Changing the worker
port also means updating `VITE_API_URL` in `apps/web/.env`.

### Running against a real MySQL / PlanetScale database

Create the schema and, optionally, sample data:

```bash
DATABASE_URL="mysql://user:pass@host/db" npm run migrate
DATABASE_URL="mysql://user:pass@host/db" npm run seed
```

Then point `apps/worker/.dev.vars` at the PlanetScale HTTP endpoint instead of the
local shim and run `npm run dev:worker` / `npm run dev:web`:

```env
DATABASE_URL="mysql://user:pass@aws.connect.psdb.cloud/db"
JWT_SECRET="your-secret-password"
SHORT_DOMAIN="localhost:8788"
```

`apps/web/.env`:

```env
VITE_API_URL="http://localhost:8788"
VITE_SHORT_DOMAIN="localhost:8788"
```

## Deploy

```bash
# Worker
npm run deploy:worker

# Web (build, then deploy dist/ to Cloudflare Pages)
npm run build:web
```

## Features

### Link Management

- Create short links with auto-generated or custom slugs
- Set expiration dates
- Password-protect individual links
- Toggle active/inactive
- Delete links

### Redirect Flow

1. Visitor hits `go.ishance.com/{slug}`
2. Worker checks KV cache (single-digit ms)
3. On miss, falls back to MySQL, populates KV
4. 301 redirect to destination URL
5. Async analytics event logged to MySQL

### Analytics per Link

- Total clicks
- Clicks over time (line chart)
- Top countries (pie chart)
- Device breakdown (mobile / desktop / tablet)
- Browser breakdown
- Top referrers
- Recent click list with timestamps

### Security

- JWT-based auth for dashboard & API (bypassed only when `AUTH_DISABLED=true`, for local dev)
- In-memory rate limiting (50 req/s for redirects, 200 req/s for API)
- Password-hashed link protection (PBKDF2 via Web Crypto)
- Link expiry enforcement

## API

All API routes require `Authorization: Bearer <token>` except login and health —
unless the worker runs with `AUTH_DISABLED=true`, which is for local dev only.

| Method | Path | Description |
| ------ | ---- | ----------- |
| GET | `/api/health` | Liveness, plus `authRequired` |
| POST | `/api/auth/login` | Auth with JWT_SECRET |
| GET | `/api/links` | List all links with click counts |
| POST | `/api/links` | Create a short link |
| GET | `/api/links/:id` | Get link details |
| PUT | `/api/links/:id` | Update link |
| DELETE | `/api/links/:id` | Delete link |
| GET | `/api/analytics/:linkId` | Full analytics (date range with `?from=&to=`) |
| GET | `/:slug` | 301 redirect (password via `?password=`) |

## Database Schema

```sql
links (
  id            VARCHAR(10) PRIMARY KEY,
  original      TEXT NOT NULL,
  created_at    DATETIME DEFAULT CURRENT_TIMESTAMP,
  expires_at    DATETIME NULL,
  is_active     BOOLEAN DEFAULT TRUE,
  password_hash VARCHAR(255) NULL
)

clicks (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  link_id     VARCHAR(10) NOT NULL,
  country     VARCHAR(50) NULL,
  city        VARCHAR(100) NULL,
  device      VARCHAR(50) NULL,
  browser     VARCHAR(50) NULL,
  referrer    TEXT NULL,
  clicked_at  DATETIME DEFAULT CURRENT_TIMESTAMP
)
```
