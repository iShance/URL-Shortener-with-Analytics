import mysql from 'mysql2/promise';
import crypto from 'crypto';

const SHORT_DOMAIN = process.env.SHORT_DOMAIN || 'go.ishance.com';

function nanoid(size: number): string {
  const alphabet = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  return Array.from(crypto.randomBytes(size))
    .map((b) => alphabet[b % alphabet.length])
    .join('');
}

async function seed() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error('DATABASE_URL environment variable is required');
    process.exit(1);
  }

  const connection = await mysql.createConnection(connectionString);

  try {
    const links = [
      { original: 'https://ishance.com', slug: 'portfolio' },
      { original: 'https://github.com/hamdm', slug: 'github' },
      { original: 'https://linkedin.com/in/hamdm', slug: 'linkedin' },
      { original: 'https://twitter.com/hamdm', slug: 'x' },
      { original: 'https://ishance.com/blog', slug: 'blog' },
    ];

    for (const link of links) {
      await connection.execute(
        'INSERT IGNORE INTO links (id, original) VALUES (?, ?)',
        [link.slug, link.original]
      );
      const shortUrl = `https://${SHORT_DOMAIN}/${link.slug}`;
      console.log(`  ✓ ${shortUrl} → ${link.original}`);
    }

    const randomSlugs = ['abc123', 'def456', 'ghi789', 'jkl012', 'mno345'];
    for (const slug of randomSlugs) {
      const url = `https://example.com/page/${nanoid(6)}`;
      await connection.execute(
        'INSERT IGNORE INTO links (id, original) VALUES (?, ?)',
        [slug, url]
      );
      console.log(`  ✓ https://${SHORT_DOMAIN}/${slug} → ${url}`);
    }

    const [rows] = await connection.execute('SELECT id FROM links') as any;
    for (const row of rows) {
      const clickCount = Math.floor(Math.random() * 20) + 1;
      for (let i = 0; i < clickCount; i++) {
        const daysAgo = Math.floor(Math.random() * 30);
        const clickedAt = new Date(Date.now() - daysAgo * 86400000 - Math.random() * 86400000);
        const countries = ['US', 'GB', 'DE', 'FR', 'CA', 'AU', 'IN', 'BR', 'JP', 'NG'];
        const cities = ['New York', 'London', 'Berlin', 'Paris', 'Toronto', 'Sydney', 'Mumbai', 'São Paulo', 'Tokyo', 'Lagos'];
        const devices = ['desktop', 'mobile', 'tablet'];
        const browsers = ['Chrome', 'Firefox', 'Safari', 'Edge'];
        const referrers = ['https://google.com', 'https://twitter.com', 'https://github.com', ''];

        await connection.execute(
          `INSERT INTO clicks (link_id, country, city, device, browser, referrer, clicked_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            row.id,
            countries[Math.floor(Math.random() * countries.length)],
            cities[Math.floor(Math.random() * cities.length)],
            devices[Math.floor(Math.random() * devices.length)],
            browsers[Math.floor(Math.random() * browsers.length)],
            referrers[Math.floor(Math.random() * referrers.length)],
            clickedAt.toISOString().slice(0, 19).replace('T', ' '),
          ]
        );
      }
    }

    console.log(`\nSeeded ${rows.length} links with analytics data.`);
  } catch (err) {
    console.error('Seed failed:', err);
    process.exit(1);
  } finally {
    await connection.end();
  }
}

seed();
