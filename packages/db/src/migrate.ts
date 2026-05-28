import mysql from 'mysql2/promise';
import { SCHEMA_SQL } from './schema';

async function migrate() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error('DATABASE_URL environment variable is required');
    process.exit(1);
  }

  const connection = await mysql.createConnection(connectionString);

  try {
    console.log('Running schema migration...');
    const statements = SCHEMA_SQL
      .split(';')
      .map(s => s.trim())
      .filter(s => s.length > 0);

    for (const stmt of statements) {
      await connection.execute(stmt + ';');
      console.log(`  ✓ Executed: ${stmt.substring(0, 60)}...`);
    }

    console.log('Migration complete.');
  } catch (err) {
    console.error('Migration failed:', err);
    process.exit(1);
  } finally {
    await connection.end();
  }
}

migrate();
