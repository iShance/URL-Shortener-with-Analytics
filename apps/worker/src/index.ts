import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { getDb, getLink, insertLink, updateLink, deleteLink, listLinks, insertClick, getClickAnalytics, getClicksByDate, getClicksByCountry, getClicksByDevice, getClicksByBrowser, getClicksByReferrer, getTotalClicks } from './database';
import { parseDevice, parseBrowser, nanoid, hashPassword, verifyPassword, checkRateLimit, kvKey } from './utils';

type Env = {
  Bindings: {
    KV: KVNamespace;
    DATABASE_URL: string;
    JWT_SECRET: string;
    SHORT_DOMAIN: string;
    ENVIRONMENT?: string;
    /** Set to "true" for local dev to drop the dashboard password. Never set in production. */
    AUTH_DISABLED?: string;
  };
};

const app = new Hono<Env>();

app.use('*', logger());
app.use('/api/*', cors({ origin: '*' }));

const API_RATE_LIMIT = 200;
const REDIRECT_RATE_LIMIT = 50;
const RATE_WINDOW_MS = 60_000;

function rateLimit(c: any, max: number): boolean {
  const ip = c.req.header('CF-Connecting-IP') || c.req.header('x-forwarded-for') || 'unknown';
  return checkRateLimit(`rl:${ip}:${c.req.path}`, max, RATE_WINDOW_MS);
}

function authDisabled(c: any): boolean {
  return c.env.AUTH_DISABLED === 'true';
}

app.get('/api/health', (c) => c.json({ status: 'ok', authRequired: !authDisabled(c) }));

app.post('/api/auth/login', async (c) => {
  const { password } = await c.req.json<{ password: string }>();
  const { SignJWT } = await import('jose');

  if (password !== c.env.JWT_SECRET) {
    return c.json({ error: 'Invalid password' }, 401);
  }

  const secret = new TextEncoder().encode(c.env.JWT_SECRET);
  const token = await new SignJWT({ role: 'admin' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('24h')
    .sign(secret);

  return c.json({ token });
});

app.use('/api/*', async (c, next) => {
  if (c.req.path === '/api/auth/login' || c.req.path === '/api/health') {
    return next();
  }

  if (!rateLimit(c, API_RATE_LIMIT)) {
    return c.json({ error: 'Too many requests' }, 429);
  }

  if (authDisabled(c)) {
    return next();
  }

  const authHeader = c.req.header('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return c.json({ error: 'Unauthorized' }, 401);
  }

  try {
    const { jwtVerify } = await import('jose');
    const secret = new TextEncoder().encode(c.env.JWT_SECRET);
    await jwtVerify(authHeader.slice(7), secret);
    return next();
  } catch {
    return c.json({ error: 'Invalid token' }, 401);
  }
});

app.post('/api/links', async (c) => {
  const { original, customSlug, expiresAt, password } = await c.req.json<{
    original: string;
    customSlug?: string;
    expiresAt?: string;
    password?: string;
  }>();

  if (!original) return c.json({ error: 'original URL is required' }, 400);

  const id = customSlug || nanoid(8);
  const db = getDb(c.env.DATABASE_URL);

  const existing = await getLink(db, id);
  if (existing) return c.json({ error: 'Slug already taken' }, 409);

  let passwordHash: string | null = null;
  if (password) passwordHash = await hashPassword(password);

  const expiresAtISO = expiresAt ? new Date(expiresAt).toISOString() : null;
  await insertLink(db, { id, original, expires_at: expiresAtISO, password_hash: passwordHash });

  const kvTTL = expiresAt ? Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000) : undefined;
  await c.env.KV.put(
    kvKey(id),
    JSON.stringify({ original, expires_at: expiresAtISO, password_hash: passwordHash }),
    kvTTL ? { expirationTtl: kvTTL } : undefined
  );

  return c.json({ id, original }, 201);
});

app.get('/api/links', async (c) => {
  const db = getDb(c.env.DATABASE_URL);
  const links = await listLinks(db);

  const result = await Promise.all(
    links.map(async (link) => {
      const total = await getTotalClicks(db, link.id);
      return { ...link, total_clicks: total };
    })
  );

  return c.json(result);
});

app.get('/api/links/:id', async (c) => {
  const db = getDb(c.env.DATABASE_URL);
  const link = await getLink(db, c.req.param('id'));
  if (!link) return c.json({ error: 'Not found' }, 404);

  const total = await getTotalClicks(db, link.id);
  return c.json({ ...link, total_clicks: total });
});

app.put('/api/links/:id', async (c) => {
  const { original, is_active, expiresAt } = await c.req.json<{
    original?: string;
    is_active?: boolean;
    expiresAt?: string;
  }>();

  const db = getDb(c.env.DATABASE_URL);
  await updateLink(db, c.req.param('id'), {
    original,
    is_active,
    expires_at: expiresAt ? new Date(expiresAt).toISOString() : undefined,
  });

  // Forget the cached copy: the next visit reads the link again, with its
  // password and end date. Caching the bare address here dropped both.
  await c.env.KV.delete(kvKey(c.req.param('id')));

  return c.json({ success: true });
});

app.delete('/api/links/:id', async (c) => {
  const db = getDb(c.env.DATABASE_URL);
  await deleteLink(db, c.req.param('id'));
  await c.env.KV.delete(kvKey(c.req.param('id')));
  return c.json({ success: true });
});

app.get('/api/analytics/:linkId', async (c) => {
  const db = getDb(c.env.DATABASE_URL);
  const { linkId } = c.req.param();
  const from = c.req.query('from') ? new Date(c.req.query('from')!) : undefined;
  const to = c.req.query('to') ? new Date(c.req.query('to')!) : undefined;

  const [clicks, byDate, byCountry, byDevice, byBrowser, byReferrer, total] = await Promise.all([
    getClickAnalytics(db, linkId, from, to),
    getClicksByDate(db, linkId, from, to),
    getClicksByCountry(db, linkId, from, to),
    getClicksByDevice(db, linkId, from, to),
    getClicksByBrowser(db, linkId, from, to),
    getClicksByReferrer(db, linkId, from, to),
    getTotalClicks(db, linkId),
  ]);

  return c.json({ clicks, byDate, byCountry, byDevice, byBrowser, byReferrer, total });
});

app.get('/:slug', async (c) => {
  if (!rateLimit(c, REDIRECT_RATE_LIMIT)) {
    return c.json({ error: 'Too many requests' }, 429);
  }

  const slug = c.req.param('slug');
  const pass = c.req.query('password');
  let originalUrl: string | null = null;

  const kvRaw = await c.env.KV.get(kvKey(slug));
  if (kvRaw) {
    try {
      const parsed = JSON.parse(kvRaw);
      if (typeof parsed === 'string') {
        originalUrl = parsed;
      } else {
        if (parsed.password_hash) {
          if (!pass) return c.json({ protected: true, message: 'Password required' }, 401);
          if (!await verifyPassword(pass, parsed.password_hash)) return c.json({ error: 'Invalid password' }, 401);
        }
        if (parsed.expires_at && new Date(parsed.expires_at) < new Date()) return c.json({ error: 'Link expired' }, 410);
        originalUrl = parsed.original;
      }
    } catch {
      originalUrl = kvRaw;
    }
  }

  if (!originalUrl) {
    const db = getDb(c.env.DATABASE_URL);
    const link = await getLink(db, slug);
    if (!link || !link.is_active) return c.json({ error: 'Link not found' }, 404);
    if (link.expires_at && new Date(link.expires_at) < new Date()) return c.json({ error: 'Link expired' }, 410);

    if (link.password_hash) {
      if (!pass) return c.json({ protected: true, message: 'Password required' }, 401);
      if (!await verifyPassword(pass, link.password_hash)) return c.json({ error: 'Invalid password' }, 401);
    }

    originalUrl = link.original;
    c.executionCtx.waitUntil(
      c.env.KV.put(kvKey(slug), JSON.stringify({
        original: link.original,
        expires_at: link.expires_at,
        password_hash: link.password_hash,
      })).catch(() => {})
    );
  }

  const ua = c.req.header('User-Agent') || '';
  const referrer = c.req.header('Referer') || '';
  const cfCountry = c.req.header('CF-IPCountry') || '';
  const cfCity = c.req.header('CF-IPCity') || '';

  c.executionCtx.waitUntil(
    insertClick(getDb(c.env.DATABASE_URL), {
      link_id: slug,
      country: cfCountry,
      city: cfCity,
      device: parseDevice(ua),
      browser: parseBrowser(ua),
      referrer,
    }).catch(() => {})
  );

  return c.redirect(originalUrl, 301);
});

export default app;
