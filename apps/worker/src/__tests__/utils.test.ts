import { describe, it, expect } from 'vitest';
import { parseDevice, parseBrowser, nanoid, checkRateLimit, hashPassword, verifyPassword } from '../utils';

describe('parseDevice', () => {
  it('detects mobile', () => {
    expect(parseDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 16_0)')).toBe('mobile');
    expect(parseDevice('Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 Mobile Safari/537.36')).toBe('mobile');
  });

  it('detects tablet', () => {
    expect(parseDevice('Mozilla/5.0 (iPad; CPU OS 16_0 like Mac OS X) AppleWebKit/605.1.15')).toBe('tablet');
    expect(parseDevice('Mozilla/5.0 (Linux; Android 13; SM-T870) AppleWebKit/537.36')).toBe('tablet');
  });

  it('defaults to desktop', () => {
    expect(parseDevice('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBe('desktop');
    expect(parseDevice('')).toBe('desktop');
  });
});

describe('parseBrowser', () => {
  it('detects Chrome', () => {
    expect(parseBrowser('Mozilla/5.0 Chrome/120.0')).toBe('Chrome');
    expect(parseBrowser('Mozilla/5.0 CriOS/120.0')).toBe('Chrome');
  });

  it('detects Firefox', () => {
    expect(parseBrowser('Mozilla/5.0 Firefox/120.0')).toBe('Firefox');
  });

  it('detects Safari', () => {
    expect(parseBrowser('Mozilla/5.0 Safari/605.1.15')).toBe('Safari');
  });

  it('detects Edge', () => {
    expect(parseBrowser('Mozilla/5.0 Edg/120.0')).toBe('Edge');
  });

  it('returns Unknown for unrecognized', () => {
    expect(parseBrowser('curl/7.0')).toBe('Unknown');
    expect(parseBrowser('')).toBe('Unknown');
  });
});

describe('nanoid', () => {
  it('generates IDs of the requested length', () => {
    expect(nanoid(8)).toHaveLength(8);
    expect(nanoid(12)).toHaveLength(12);
    expect(nanoid(4)).toHaveLength(4);
  });

  it('only contains alphanumeric characters', () => {
    const id = nanoid(100);
    expect(id).toMatch(/^[a-zA-Z0-9]+$/);
  });

  it('generates unique IDs', () => {
    const ids = new Set(Array.from({ length: 100 }, () => nanoid(8)));
    expect(ids.size).toBe(100);
  });
});

describe('checkRateLimit', () => {
  it('allows requests within limit', () => {
    const key = `test:${Date.now()}`;
    expect(checkRateLimit(key, 5, 60_000)).toBe(true);
    expect(checkRateLimit(key, 5, 60_000)).toBe(true);
  });

  it('blocks requests over limit', () => {
    const key = `test:block:${Date.now()}`;
    expect(checkRateLimit(key, 2, 60_000)).toBe(true);
    expect(checkRateLimit(key, 2, 60_000)).toBe(true);
    expect(checkRateLimit(key, 2, 60_000)).toBe(false);
  });

  it('resets after window expires', () => {
    const key = `test:reset:${Date.now()}`;
    expect(checkRateLimit(key, 1, 10)).toBe(true);
    expect(checkRateLimit(key, 1, 10)).toBe(false);
  });
});

describe('hashPassword / verifyPassword', () => {
  it('hashes and verifies a password', async () => {
    const hash = await hashPassword('hello123');
    expect(hash).toContain(':');
    expect(await verifyPassword('hello123', hash)).toBe(true);
  });

  it('rejects wrong password', async () => {
    const hash = await hashPassword('correct');
    expect(await verifyPassword('wrong', hash)).toBe(false);
  });

  it('produces different hashes each time', async () => {
    const [a, b] = await Promise.all([hashPassword('same'), hashPassword('same')]);
    expect(a).not.toBe(b);
  });
});
