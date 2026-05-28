import { describe, it, expect, beforeAll } from 'vitest';

const WORKER_URL = 'http://localhost:8787';

async function fetchJson<T = any>(path: string, init?: RequestInit) {
  const res = await fetch(`${WORKER_URL}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  });
  return { status: res.status, body: (await res.json()) as T };
}

describe.skip('API routes (requires running worker)', () => {
  let token = '';

  beforeAll(async () => {
    const { status, body } = await fetchJson('/api/health');
    if (status !== 200) throw new Error('Worker not running');
  });

  it('POST /api/auth/login rejects wrong password', async () => {
    const { status } = await fetchJson('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ password: 'wrong' }),
    });
    expect(status).toBe(401);
  });

  it('POST /api/auth/login returns token', async () => {
    const { status, body } = await fetchJson('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ password: 'test-secret' }),
    });
    expect(status).toBe(200);
    expect(body).toHaveProperty('token');
    token = body.token;
  });

  it('GET /api/links returns empty array', async () => {
    const { status, body } = await fetchJson('/api/links', {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(status).toBe(200);
    expect(Array.isArray(body)).toBe(true);
  });

  it('POST /api/links creates a short link', async () => {
    const { status, body } = await fetchJson('/api/links', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ original: 'https://example.com' }),
    });
    expect(status).toBe(201);
    expect(body).toHaveProperty('id');
    expect(body.original).toBe('https://example.com');
  });

  it('POST /api/links rejects duplicate slug', async () => {
    const { status } = await fetchJson('/api/links', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ original: 'https://example.com', customSlug: 'dup' }),
    });
    expect(status).toBe(201);

    const { status: dupStatus } = await fetchJson('/api/links', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ original: 'https://other.com', customSlug: 'dup' }),
    });
    expect(dupStatus).toBe(409);
  });

  it('GET /api/links/:id returns link details', async () => {
    const { body: links } = await fetchJson('/api/links', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const first = links[0];
    const { status, body } = await fetchJson(`/api/links/${first.id}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(status).toBe(200);
    expect(body.id).toBe(first.id);
  });
});
