const DEVICE_PATTERNS = [
  { pattern: /ipad|tablet|kindle|silk|playbook/i, device: 'tablet' },
  { pattern: /android(?!.*mobile)/i, device: 'tablet' },
  { pattern: /android|iphone|ipod|blackberry|opera mini|iemobile|wpdesktop/i, device: 'mobile' },
] as const;

const BROWSER_PATTERNS = [
  { pattern: /edge|edg\//i, name: 'Edge' },
  { pattern: /opr\//i, name: 'Opera' },
  { pattern: /chrome|chromium|crios/i, name: 'Chrome' },
  { pattern: /firefox|fxios/i, name: 'Firefox' },
  { pattern: /safari/i, name: 'Safari' },
  { pattern: /trident|msie/i, name: 'Internet Explorer' },
] as const;

export function parseDevice(ua: string): string {
  for (const { pattern, device } of DEVICE_PATTERNS) {
    if (pattern.test(ua)) return device;
  }
  return 'desktop';
}

export function parseBrowser(ua: string): string {
  for (const { pattern, name } of BROWSER_PATTERNS) {
    if (pattern.test(ua)) return name;
  }
  return 'Unknown';
}

export function nanoid(size: number = 8): string {
  const alphabet = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let id = '';
  const bytes = crypto.getRandomValues(new Uint8Array(size));
  for (let i = 0; i < size; i++) {
    id += alphabet[bytes[i] % alphabet.length];
  }
  return id;
}

function hex(bytes: Uint8Array): string {
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const hash = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' }, key, 256);
  return `${hex(salt)}:${hex(new Uint8Array(hash))}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [saltHex, hashHex] = stored.split(':');
  const salt = new Uint8Array(saltHex.match(/.{2}/g)!.map((b) => parseInt(b, 16)));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const hash = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' }, key, 256);
  return hex(new Uint8Array(hash)) === hashHex;
}

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const rateMap = new Map<string, RateLimitEntry>();

export function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = rateMap.get(key);

  if (!entry || now > entry.resetAt) {
    rateMap.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }

  if (entry.count >= maxRequests) return false;

  entry.count++;
  return true;
}

export function kvKey(slug: string): string {
  return `link:${slug}`;
}
