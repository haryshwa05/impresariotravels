import { rootCertificates } from 'node:tls';
import pg from 'pg';
import supabaseCa from './supabase-ca.js';

pg.types.setTypeParser(20, Number); // bigint columns hold times in milliseconds, well within a safe integer

// The address may carry sslmode or Supabase's own labels, which would override the check below.
export function connection(address) {
  const url = new URL(address);
  const local = ['localhost', '127.0.0.1'].includes(url.hostname);
  url.search = '';
  return { connectionString: url.href, ssl: local ? false : { ca: [...rootCertificates, supabaseCa], rejectUnauthorized: true } };
}
const shape = (r) => ({ rows: r.rows, changes: r.rowCount ?? 0 });

// Few connections per server, closed quickly: Supabase's pooler shares them between servers.
export function postgres(address, attach = () => {}) {
  const pool = new pg.Pool({ ...connection(address), max: 4, idleTimeoutMillis: 5000, connectionTimeoutMillis: 10000 });
  pool.on('error', (e) => console.error('Idle database connection closed', e.code || e.name));
  attach(pool);
  return {
    query: async (sql, args) => shape(await pool.query(sql, args)),
    async transaction(work) {
      const c = await pool.connect();
      let broken;
      try {
        await c.query('BEGIN');
        const out = await work({ query: async (sql, args) => shape(await c.query(sql, args)) });
        await c.query('COMMIT');
        return out;
      } catch (e) {
        await c.query('ROLLBACK').catch((x) => { broken = x; });
        throw e;
      } finally {
        c.release(broken);
      }
    },
  };
}
