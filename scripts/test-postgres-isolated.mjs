import pg from 'pg';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
const url = new URL(process.env.DATABASE_URL);
// Neon's transaction pooler rejects startup search_path options.
// Use the matching direct endpoint for schema-isolated test connections.
if (url.hostname.endsWith('.neon.tech')) {
  url.hostname = url.hostname.replace('-pooler.', '.');
}
// Explicitly retain certificate and hostname verification.
url.searchParams.set('sslmode', 'verify-full');
const pool = new pg.Pool({ connectionString: url.toString(), connectionTimeoutMillis: 15000 });
const schema = `mirror_trap_test_${randomUUID().replaceAll('-', '')}`;
let created = false;
try {
  await pool.query('SELECT 1');
  console.log('Neon connection verified');
  await pool.query(`CREATE SCHEMA "${schema}"`);
  created = true;
  url.searchParams.set('options', `-c search_path=${schema}`);
  const probe = new pg.Pool({ connectionString: url.toString(), connectionTimeoutMillis: 15000 });
  try {
    const { rows } = await probe.query('SELECT current_schema() AS name');
    if (rows[0].name !== schema) throw new Error('Test schema isolation failed');
  } finally { await probe.end(); }
  process.exitCode = await new Promise((resolve, reject) => {
    const child = spawn('npm', ['test'], {
      stdio: 'inherit',
      env: { ...process.env, TEST_DATABASE_URL: url.toString() },
    });
    child.once('error', reject);
    child.once('exit', code => resolve(code ?? 1));
  });
} catch (error) {
  console.error('Isolated PostgreSQL test failed:', error.code || error.name);
  process.exitCode = 1;
} finally {
  try {
    if (created) {
      await pool.query(`DROP SCHEMA "${schema}" CASCADE`);
      console.log('Temporary test schema removed');
    }
  } finally { await pool.end(); }
}
