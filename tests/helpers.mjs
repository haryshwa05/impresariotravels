import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { fakeStorage } from '../scripts/fake-storage.mjs';
import { liteClient } from '../scripts/pglite.mjs';
import server from '../node_modules/.cache/impresario/index.cjs';
import db from '../node_modules/.cache/impresario/db.cjs';
import files from '../node_modules/.cache/impresario/storage.cjs';
import setup from '../node_modules/.cache/impresario/setup.cjs';

const site = server.default;
export const origin = 'https://travel.test';
export const migrations = readdirSync('db/migrations').filter((f) => f.endsWith('.sql')).sort().map((name) => ({ name, sql: readFileSync('db/migrations/' + name, 'utf8') }));
export const { migrate } = setup;

// One real Postgres per test file. Each environment gets its own schema, built by the real migrations.
const lite = await PGlite.create();
let made = 0;
export async function database() {
  const schema = 'test' + ++made;
  await lite.query('CREATE SCHEMA ' + schema);
  const client = liteClient(lite, schema);
  await migrate(client, migrations);
  return { ...db.database(client), client, raw: async (sql, ...args) => (await client.query(sql, args)).rows };
}
export function bucket() {
  const fake = fakeStorage('test-secret');
  const send = (url, init) => fake.handle(new Request(url, init));
  return { ...files.storage('https://files.test', 'test-secret', send), objects: fake.files, send };
}
export const newEnv = async (extra = {}) => ({ DB: await database(), BUCKET: bucket(), ...extra });
export const visit = (env, path, init = {}) => site.fetch(new Request(origin + path, init), env);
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
