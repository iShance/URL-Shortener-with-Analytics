import { connect, type Connection } from '@planetscale/database';

let db: Connection | null = null;

const fetchWithoutCache: typeof fetch = (input, init) => {
  if (init && 'cache' in init) {
    const { cache: _cache, ...rest } = init as RequestInit;
    return fetch(input, rest);
  }
  return fetch(input, init);
};

export function getDb(url: string): Connection {
  if (!db) db = connect({ url, fetch: fetchWithoutCache });
  return db;
}

export type DbLink = {
  id: string;
  original: string;
  created_at: string;
  expires_at: string | null;
  is_active: number;
  password_hash: string | null;
};

export type DbClick = {
  id: number;
  link_id: string;
  country: string | null;
  city: string | null;
  device: string | null;
  browser: string | null;
  referrer: string | null;
  clicked_at: string;
};

export async function getLink(db: Connection, id: string): Promise<DbLink | null> {
  const rows = await db.execute('SELECT * FROM links WHERE id = ?', [id]);
  return (rows.rows[0] as DbLink | undefined) ?? null;
}

export async function insertLink(
  db: Connection,
  link: { id: string; original: string; expires_at: string | null; password_hash: string | null }
) {
  await db.execute(
    'INSERT INTO links (id, original, expires_at, password_hash) VALUES (?, ?, ?, ?)',
    [link.id, link.original, link.expires_at, link.password_hash]
  );
}

export async function updateLink(
  db: Connection,
  id: string,
  updates: { original?: string; is_active?: boolean; expires_at?: string | null }
) {
  const fields: string[] = [];
  const values: any[] = [];

  if (updates.original !== undefined) { fields.push('original = ?'); values.push(updates.original); }
  if (updates.is_active !== undefined) { fields.push('is_active = ?'); values.push(updates.is_active ? 1 : 0); }
  if (updates.expires_at !== undefined) { fields.push('expires_at = ?'); values.push(updates.expires_at); }

  if (fields.length === 0) return;
  values.push(id);
  await db.execute(`UPDATE links SET ${fields.join(', ')} WHERE id = ?`, values);
}

export async function deleteLink(db: Connection, id: string) {
  await db.execute('DELETE FROM links WHERE id = ?', [id]);
}

export async function listLinks(db: Connection): Promise<DbLink[]> {
  const rows = await db.execute('SELECT * FROM links ORDER BY created_at DESC');
  return rows.rows as DbLink[];
}

export async function insertClick(
  db: Connection,
  click: { link_id: string; country?: string | null; city?: string | null; device?: string | null; browser?: string | null; referrer?: string | null }
) {
  await db.execute(
    'INSERT INTO clicks (link_id, country, city, device, browser, referrer) VALUES (?, ?, ?, ?, ?, ?)',
    [click.link_id, click.country ?? null, click.city ?? null, click.device ?? null, click.browser ?? null, click.referrer ?? null]
  );
}

async function queryRows(db: Connection, sql: string, params: any[]) {
  const rows = await db.execute(sql, params);
  return rows.rows as any[];
}

export async function getClickAnalytics(db: Connection, linkId: string, from?: Date, to?: Date) {
  let sql = 'SELECT * FROM clicks WHERE link_id = ?';
  const params: any[] = [linkId];
  if (from) { sql += ' AND clicked_at >= ?'; params.push(from.toISOString()); }
  if (to) { sql += ' AND clicked_at <= ?'; params.push(to.toISOString()); }
  sql += ' ORDER BY clicked_at DESC';
  return queryRows(db, sql, params) as Promise<DbClick[]>;
}

export async function getClicksByDate(db: Connection, linkId: string, from?: Date, to?: Date) {
  let sql = 'SELECT DATE(clicked_at) as date, COUNT(*) as total FROM clicks WHERE link_id = ?';
  const params: any[] = [linkId];
  if (from) { sql += ' AND clicked_at >= ?'; params.push(from.toISOString()); }
  if (to) { sql += ' AND clicked_at <= ?'; params.push(to.toISOString()); }
  sql += ' GROUP BY DATE(clicked_at) ORDER BY date ASC';
  return queryRows(db, sql, params) as Promise<{ date: string; total: number }[]>;
}

export async function getClicksByCountry(db: Connection, linkId: string, from?: Date, to?: Date) {
  let sql = 'SELECT country, COUNT(*) as total FROM clicks WHERE link_id = ?';
  const params: any[] = [linkId];
  if (from) { sql += ' AND clicked_at >= ?'; params.push(from.toISOString()); }
  if (to) { sql += ' AND clicked_at <= ?'; params.push(to.toISOString()); }
  sql += ' GROUP BY country ORDER BY total DESC';
  return queryRows(db, sql, params) as Promise<{ country: string; total: number }[]>;
}

export async function getClicksByDevice(db: Connection, linkId: string, from?: Date, to?: Date) {
  let sql = 'SELECT device, COUNT(*) as total FROM clicks WHERE link_id = ?';
  const params: any[] = [linkId];
  if (from) { sql += ' AND clicked_at >= ?'; params.push(from.toISOString()); }
  if (to) { sql += ' AND clicked_at <= ?'; params.push(to.toISOString()); }
  sql += ' GROUP BY device ORDER BY total DESC';
  return queryRows(db, sql, params) as Promise<{ device: string; total: number }[]>;
}

export async function getClicksByBrowser(db: Connection, linkId: string, from?: Date, to?: Date) {
  let sql = 'SELECT browser, COUNT(*) as total FROM clicks WHERE link_id = ?';
  const params: any[] = [linkId];
  if (from) { sql += ' AND clicked_at >= ?'; params.push(from.toISOString()); }
  if (to) { sql += ' AND clicked_at <= ?'; params.push(to.toISOString()); }
  sql += ' GROUP BY browser ORDER BY total DESC';
  return queryRows(db, sql, params) as Promise<{ browser: string; total: number }[]>;
}

export async function getClicksByReferrer(db: Connection, linkId: string, from?: Date, to?: Date) {
  let sql = 'SELECT referrer, COUNT(*) as total FROM clicks WHERE link_id = ?';
  const params: any[] = [linkId];
  if (from) { sql += ' AND clicked_at >= ?'; params.push(from.toISOString()); }
  if (to) { sql += ' AND clicked_at <= ?'; params.push(to.toISOString()); }
  sql += ' GROUP BY referrer ORDER BY total DESC';
  return queryRows(db, sql, params) as Promise<{ referrer: string; total: number }[]>;
}

export async function getTotalClicks(db: Connection, linkId: string): Promise<number> {
  const rows = await db.execute('SELECT COUNT(*) as total FROM clicks WHERE link_id = ?', [linkId]);
  const row = rows.rows[0] as { total: number } | undefined;
  return row?.total ?? 0;
}
