import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { DbLink } from '../database';

const links = new Map<string, DbLink>();

vi.mock('../database', () => ({
  getDb: () => ({}),
  getLink: async (_db: unknown, id: string) => links.get(id) ?? null,
  insertLink: async (_db: unknown, l: { id: string; original: string; expires_at: string | null; password_hash: string | null }) => {
    links.set(l.id, { ...l, created_at: '', is_active: 1 });
  },
  updateLink: async (_db: unknown, id: string, u: { original?: string; is_active?: boolean; expires_at?: string }) => {
    const link = links.get(id)!;
    if (u.original !== undefined) link.original = u.original;
    if (u.is_active !== undefined) link.is_active = u.is_active ? 1 : 0;
    if (u.expires_at !== undefined) link.expires_at = u.expires_at;
  },
  insertClick: async () => {},
}));

const { default: app } = await import('../index');

const kv = new Map<string, string>();
const env = {
  KV: {
    get: async (k: string) => kv.get(k) ?? null,
    put: async (k: string, v: string) => { kv.set(k, v); },
    delete: async (k: string) => { kv.delete(k); },
  },
  DATABASE_URL: '',
  JWT_SECRET: '',
  SHORT_DOMAIN: '',
  AUTH_DISABLED: 'true',
};
const ctx = { waitUntil: () => {}, passThroughOnException: () => {}, props: {} };
const call = (path: string, method = 'GET', body?: unknown) =>
  app.request(path, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }, env, ctx as any);

describe('a link that is changed keeps its protection in the cache', () => {
  beforeEach(async () => {
    links.clear();
    kv.clear();
    await call('/api/links', 'POST', { original: 'https://example.com/old', customSlug: 'secret', password: 'wool' });
  });

  it('still asks for the password after its address is changed', async () => {
    await call('/api/links/secret', 'PUT', { original: 'https://example.com/new' });

    expect((await call('/secret')).status).toBe(401);
    expect((await call('/secret?password=wrong')).status).toBe(401);
    const right = await call('/secret?password=wool');
    expect(right.status).toBe(301);
    expect(right.headers.get('Location')).toBe('https://example.com/new');
  });

  it('still ends when it should after its address is changed', async () => {
    links.get('secret')!.expires_at = '2020-01-01T00:00:00.000Z';
    await call('/api/links/secret', 'PUT', { original: 'https://example.com/new' });

    expect((await call('/secret?password=wool')).status).toBe(410);
  });

  it('obeys a new end date at once', async () => {
    await call('/api/links/secret', 'PUT', { expiresAt: '2020-01-01T00:00:00.000Z' });

    expect((await call('/secret?password=wool')).status).toBe(410);
  });

  it('stops working when it is turned off', async () => {
    await call('/api/links/secret', 'PUT', { is_active: false });

    expect((await call('/secret?password=wool')).status).toBe(404);
  });
});
