import mysql, { RowDataPacket, ResultSetHeader } from 'mysql2/promise';

export type LinkRow = RowDataPacket & {
  id: string;
  original: string;
  created_at: Date;
  expires_at: Date | null;
  is_active: boolean;
  password_hash: string | null;
};

export type ClickRow = RowDataPacket & {
  id: number;
  link_id: string;
  country: string | null;
  city: string | null;
  device: string | null;
  browser: string | null;
  referrer: string | null;
  clicked_at: Date;
};

export type ClickAnalytics = RowDataPacket & {
  total: number;
  date: string;
};

export function createPool(connectionString: string) {
  return mysql.createPool(connectionString);
}

export async function getLink(pool: ReturnType<typeof createPool>, id: string) {
  const [rows] = await pool.execute<LinkRow[]>(
    'SELECT * FROM links WHERE id = ?',
    [id]
  );
  return rows[0] ?? null;
}

export async function insertLink(
  pool: ReturnType<typeof createPool>,
  link: { id: string; original: string; expires_at?: Date | null; password_hash?: string | null }
) {
  const [result] = await pool.execute<ResultSetHeader>(
    'INSERT INTO links (id, original, expires_at, password_hash) VALUES (?, ?, ?, ?)',
    [link.id, link.original, link.expires_at ?? null, link.password_hash ?? null]
  );
  return result;
}

export async function updateLink(
  pool: ReturnType<typeof createPool>,
  id: string,
  updates: { original?: string; is_active?: boolean; expires_at?: Date | null }
) {
  const fields: string[] = [];
  const values: unknown[] = [];

  if (updates.original !== undefined) {
    fields.push('original = ?');
    values.push(updates.original);
  }
  if (updates.is_active !== undefined) {
    fields.push('is_active = ?');
    values.push(updates.is_active);
  }
  if (updates.expires_at !== undefined) {
    fields.push('expires_at = ?');
    values.push(updates.expires_at);
  }

  if (fields.length === 0) return null;

  values.push(id);
  const [result] = await pool.execute<ResultSetHeader>(
    `UPDATE links SET ${fields.join(', ')} WHERE id = ?`,
    values as mysql.ExecuteValues
  );
  return result;
}

export async function deleteLink(pool: ReturnType<typeof createPool>, id: string) {
  const [result] = await pool.execute<ResultSetHeader>(
    'DELETE FROM links WHERE id = ?',
    [id]
  );
  return result;
}

export async function listLinks(pool: ReturnType<typeof createPool>) {
  const [rows] = await pool.execute<LinkRow[]>(
    'SELECT * FROM links ORDER BY created_at DESC'
  );
  return rows;
}

export async function insertClick(
  pool: ReturnType<typeof createPool>,
  click: {
    link_id: string;
    country?: string | null;
    city?: string | null;
    device?: string | null;
    browser?: string | null;
    referrer?: string | null;
  }
) {
  const [result] = await pool.execute<ResultSetHeader>(
    `INSERT INTO clicks (link_id, country, city, device, browser, referrer)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [click.link_id, click.country ?? null, click.city ?? null, click.device ?? null, click.browser ?? null, click.referrer ?? null]
  );
  return result;
}

export async function getClickAnalytics(
  pool: ReturnType<typeof createPool>,
  linkId: string,
  from?: Date,
  to?: Date
) {
  let query = 'SELECT * FROM clicks WHERE link_id = ?';
  const params: unknown[] = [linkId];

  if (from) {
    query += ' AND clicked_at >= ?';
    params.push(from);
  }
  if (to) {
    query += ' AND clicked_at <= ?';
    params.push(to);
  }

  query += ' ORDER BY clicked_at DESC';

  const [rows] = await pool.execute<ClickRow[]>(query, params as mysql.ExecuteValues);
  return rows;
}

export async function getClicksByDate(
  pool: ReturnType<typeof createPool>,
  linkId: string,
  from?: Date,
  to?: Date
) {
  let query = `
    SELECT DATE(clicked_at) as date, COUNT(*) as total
    FROM clicks
    WHERE link_id = ?
  `;
  const params: unknown[] = [linkId];

  if (from) {
    query += ' AND clicked_at >= ?';
    params.push(from);
  }
  if (to) {
    query += ' AND clicked_at <= ?';
    params.push(to);
  }

  query += ' GROUP BY DATE(clicked_at) ORDER BY date ASC';

  const [rows] = await pool.execute<ClickAnalytics[]>(query, params as mysql.ExecuteValues);
  return rows;
}

export async function getClicksByCountry(
  pool: ReturnType<typeof createPool>,
  linkId: string,
  from?: Date,
  to?: Date
) {
  let query = `
    SELECT country, COUNT(*) as total
    FROM clicks
    WHERE link_id = ?
  `;
  const params: unknown[] = [linkId];

  if (from) {
    query += ' AND clicked_at >= ?';
    params.push(from);
  }
  if (to) {
    query += ' AND clicked_at <= ?';
    params.push(to);
  }

  query += ' GROUP BY country ORDER BY total DESC';

  const [rows] = await pool.execute<RowDataPacket[]>(query, params as mysql.ExecuteValues);
  return rows as { country: string; total: number }[];
}

export async function getClicksByDevice(
  pool: ReturnType<typeof createPool>,
  linkId: string,
  from?: Date,
  to?: Date
) {
  let query = `
    SELECT device, COUNT(*) as total
    FROM clicks
    WHERE link_id = ?
  `;
  const params: unknown[] = [linkId];

  if (from) {
    query += ' AND clicked_at >= ?';
    params.push(from);
  }
  if (to) {
    query += ' AND clicked_at <= ?';
    params.push(to);
  }

  query += ' GROUP BY device ORDER BY total DESC';

  const [rows] = await pool.execute<RowDataPacket[]>(query, params as mysql.ExecuteValues);
  return rows as { device: string; total: number }[];
}

export async function getClicksByBrowser(
  pool: ReturnType<typeof createPool>,
  linkId: string,
  from?: Date,
  to?: Date
) {
  let query = `
    SELECT browser, COUNT(*) as total
    FROM clicks
    WHERE link_id = ?
  `;
  const params: unknown[] = [linkId];

  if (from) {
    query += ' AND clicked_at >= ?';
    params.push(from);
  }
  if (to) {
    query += ' AND clicked_at <= ?';
    params.push(to);
  }

  query += ' GROUP BY browser ORDER BY total DESC';

  const [rows] = await pool.execute<RowDataPacket[]>(query, params as mysql.ExecuteValues);
  return rows as { browser: string; total: number }[];
}

export async function getClicksByReferrer(
  pool: ReturnType<typeof createPool>,
  linkId: string,
  from?: Date,
  to?: Date
) {
  let query = `
    SELECT referrer, COUNT(*) as total
    FROM clicks
    WHERE link_id = ?
  `;
  const params: unknown[] = [linkId];

  if (from) {
    query += ' AND clicked_at >= ?';
    params.push(from);
  }
  if (to) {
    query += ' AND clicked_at <= ?';
    params.push(to);
  }

  query += ' GROUP BY referrer ORDER BY total DESC';

  const [rows] = await pool.execute<RowDataPacket[]>(query, params as mysql.ExecuteValues);
  return rows as { referrer: string; total: number }[];
}

export async function getTotalClicks(
  pool: ReturnType<typeof createPool>,
  linkId: string
) {
  const [rows] = await pool.execute<RowDataPacket[]>(
    'SELECT COUNT(*) as total FROM clicks WHERE link_id = ?',
    [linkId] as mysql.ExecuteValues
  );
  return rows[0].total as number;
}
