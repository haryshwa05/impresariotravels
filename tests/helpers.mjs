import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import worker from '../node_modules/.cache/impresario/worker.mjs';

export const origin = 'https://travel.test';
// Applies the real migrations in order, so tests run against the schema production gets.
export function database(upTo = Infinity) {
  const db = new DatabaseSync(':memory:');
  const files = readdirSync('drizzle').filter((f) => f.endsWith('.sql')).sort();
  const migrate = (from, to) => files.slice(from, to).forEach((f) => db.exec(readFileSync('drizzle/' + f, 'utf8')));
  migrate(0, upTo);
  return {
    raw: db,
    finish: () => migrate(upTo),
    async batch(statements) {
      db.exec('BEGIN');
      try {
        const out = statements.map((s) => s.run());
        db.exec('COMMIT');
        return out;
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    },
    prepare(sql) {
      let args = [];
      const stmt = db.prepare(sql);
      return {
        bind(...a) { args = a; return this; },
        first() { return stmt.get(...args) ?? null; },
        all() { return { results: stmt.all(...args) }; },
        run() { return { meta: stmt.run(...args) }; },
      };
    },
  };
}
export function bucket() {
  const objects = new Map();
  return {
    objects,
    async put(key, body) { objects.set(key, { body, size: body.byteLength }); },
    async get(key, options) {
      const o = objects.get(key);
      if (!o) return null;
      const r = options?.range;
      return r ? { body: o.body.slice(r.offset, r.offset + r.length), size: o.size } : o;
    },
    async head(key) { return objects.get(key) ?? null; },
    async delete(keys) { [keys].flat().forEach((k) => objects.delete(k)); },
  };
}
export const newEnv = (extra = {}) => ({ DB: database(), BUCKET: bucket(), ...extra });
export const visit = (env, path, init = {}) => worker.fetch(new Request(origin + path, init), env);
export const post = (env, path, body, { method = 'POST', headers = {}, cookie } = {}) =>
  visit(env, path, {
    method,
    headers: { origin, 'content-type': 'application/json', ...(cookie && { cookie }), ...headers },
    body: JSON.stringify(body),
  });
export const enquiry = { name: 'Travel test', destination: 'Manali', phone: '+91 1234567890', people: 2, took: 9000 };
// Replaces fetch for one callback and records what would have been sent.
export async function withFetch(handler, run) {
  const real = globalThis.fetch, calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init, body: init?.body && JSON.parse(init.body) });
    return handler(calls.at(-1));
  };
  try {
    await run(calls);
  } finally {
    globalThis.fetch = real;
  }
}

export const setupCode = 'test-setup-code-1234567890', password = 'quiet river lantern';
export const cookieOf = (res) => res.headers.get('set-cookie')?.split(';')[0];
// Runs first-time setup and returns the owner's session cookie.
export async function signIn(env) {
  env.SETUP_CODE ??= setupCode;
  const res = await post(env, '/api/admin/setup', { code: setupCode, password });
  if (res.status !== 200) throw Error('Setup failed: ' + (await res.text()));
  return cookieOf(res);
}
