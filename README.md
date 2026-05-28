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
└── README.md
```

## Quick Start

### Prerequisites

- Node.js 18+
- MySQL database (or PlanetScale account)
- Cloudflare account (for KV + Workers + Pages)

### 1. Install

```bash
npm install
```

### 2. Database

Create a MySQL database, then:

```bash
DATABASE_URL="mysql://user:pass@host/db" npm run migrate
```

Optionally seed with sample data:

```bash
DATABASE_URL="mysql://user:pass@host/db" npm run seed
```

### 3. Environment

Create `apps/worker/.dev.vars`:

```env
DATABASE_URL="mysql://user:pass@host/db"
JWT_SECRET="your-secret-password"
SHORT_DOMAIN="localhost:8787"
```

Create `apps/web/.env`:

```env
VITE_API_URL="http://localhost:8787"
VITE_SHORT_DOMAIN="localhost:8787"
```

### 4. Run

```bash
# Terminal 1 — Worker (redirect + API at :8787)
npm run dev:worker

# Terminal 2 — Dashboard (at :5173)
npm run dev:web
```

Open `http://localhost:5173` and sign in with your `JWT_SECRET`.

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

- JWT-based auth for dashboard & API
- In-memory rate limiting (50 req/s for redirects, 200 req/s for API)
- Password-hashed link protection (PBKDF2 via Web Crypto)
- Link expiry enforcement

## API

All API routes require `Authorization: Bearer <token>` except login.

| Method | Path | Description |
| ------ | ---- | ----------- |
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
