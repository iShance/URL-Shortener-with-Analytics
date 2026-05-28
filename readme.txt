You are helping me build a full-stack URL Shortener with Analytics project. Here is the full context:

PROJECT OVERVIEW
----------------
Build a custom URL shortening service similar to Bitly, hosted at go.ishance.com.
Users can create short links, share them, and track detailed click analytics through a dashboard.
Example: go.ishance.com/portfolio redirects to my full portfolio URL.

TECH STACK
----------
- Frontend: React + TypeScript, hosted on Cloudflare Pages
- Backend: Cloudflare Workers (edge functions) for redirects and API
- Cache/KV: Cloudflare KV Store for fast slug lookups
- Database: MySQL for storing links and click analytics
- Auth: JWT-based authentication for the dashboard

FRONTEND FEATURES
-----------------
- Dashboard to create, edit, and delete short links
- Support for custom slugs (e.g. /portfolio, /github)
- Analytics page showing: clicks over time, top countries, devices, browsers, referrers, peak hours
- QR code generator for each short link
- Charts using Recharts or Chart.js

BACKEND FEATURES
----------------
- Cloudflare Worker that intercepts short link requests and does a KV lookup then 301 redirect
- After redirect, fires an async analytics event to log click data into MySQL
- REST API for CRUD operations on links
- REST API for querying analytics data by link ID and date range

DATABASE SCHEMA
---------------
Table: links
  - id: VARCHAR(10) PRIMARY KEY (the short slug)
  - original: TEXT NOT NULL (the destination URL)
  - created_at: DATETIME DEFAULT NOW()
  - expires_at: DATETIME (nullable, for expiring links)
  - is_active: BOOLEAN DEFAULT TRUE

Table: clicks
  - id: INT AUTO_INCREMENT PRIMARY KEY
  - link_id: VARCHAR(10) (foreign key to links.id)
  - country: VARCHAR(50)
  - city: VARCHAR(100)
  - device: VARCHAR(50) (mobile / desktop / tablet)
  - browser: VARCHAR(50)
  - referrer: TEXT
  - clicked_at: DATETIME DEFAULT NOW()

REDIRECT FLOW
-------------
1. User visits go.ishance.com/abc123
2. Cloudflare Worker intercepts the request at the edge
3. Worker looks up the slug in KV Store (fast, global)
4. Worker responds with 301 redirect to the original URL
5. Worker fires an async event to write click metadata to MySQL
6. The redirect completes in under 10ms globally

ANALYTICS DATA COLLECTED PER CLICK
-----------------------------------
- IP address (used to resolve country and city, not stored raw)
- User-Agent (used to resolve device type and browser)
- Referrer header
- Timestamp

SECURITY
--------
- JWT auth required to access the dashboard and API
- Rate limiting on the Worker to prevent redirect abuse
- Support for link expiry via expires_at field
- Optional password protection per link

REPOSITORY STRUCTURE
--------------------
url-shortener/
├── apps/
│   ├── web/        (React + TypeScript dashboard, deployed to Cloudflare Pages)
│   └── worker/     (Cloudflare Worker handling redirects and analytics ingestion)
├── packages/
│   └── db/         (Shared MySQL schema, migrations, and query helpers)
└── README.md

GOALS OF THIS PROJECT
---------------------
This project is meant to demonstrate full-stack development skills including:
- Building a production-grade React frontend with auth and data visualization
- Designing and implementing a REST API
- Writing edge functions with Cloudflare Workers
- Designing a relational MySQL schema
- Handling async background jobs (analytics writes)
- Using KV caching for performance at the edge
- Deploying a complete app on Cloudflare infrastructure

Please help me build this step by step. Start with whichever part I ask about.
