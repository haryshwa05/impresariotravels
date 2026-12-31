// Prepares the database and storage. Runs during every Vercel build, and does nothing until
// Supabase is connected. Safe to run again.
import { readFileSync, readdirSync } from 'node:fs';
import { postgres } from '../server/postgres.js';
import { migrate } from '../server/setup.js';
import { storage } from '../server/storage.js';

const { POSTGRES_URL, SUPABASE_URL, SUPABASE_SECRET_KEY, SUPABASE_SERVICE_ROLE_KEY } = process.env;
const key = SUPABASE_SECRET_KEY || SUPABASE_SERVICE_ROLE_KEY;
if (POSTGRES_URL) {
  let pool;
  const files = readdirSync('db/migrations').filter((f) => f.endsWith('.sql')).sort().map((name) => ({ name, sql: readFileSync('db/migrations/' + name, 'utf8') }));
  const added = await migrate(postgres(POSTGRES_URL, (p) => { pool = p; }), files);
  await pool.end();
  console.log(added.length ? 'Database updated: ' + added.join(', ') : 'Database is up to date.');
} else console.log('POSTGRES_URL is not set, so the site will show starter content only.');
if (SUPABASE_URL && key) {
  await storage(SUPABASE_URL, key).prepare();
  console.log('Private storage bucket is ready.');
} else console.log('Supabase storage is not connected, so uploads are off.');
