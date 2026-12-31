import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import adapter from '../node_modules/.cache/impresario/node.cjs';
import pg from '../node_modules/.cache/impresario/postgres.cjs';
import { defaults } from '../app/content.js';
import { database, migrate, migrations, newEnv, post, signIn } from './helpers.mjs';

test('migrations run once, and Supabase’s public API is locked out of every table', async () => {
  const db = await database();
  assert.deepEqual(await migrate(db.client, migrations), [], 'a second run changes nothing');
  const tables = await db.raw("SELECT c.relname AS name, c.relrowsecurity AS locked FROM pg_class c WHERE c.relkind='r' AND c.relnamespace=current_schema()::regnamespace");
  assert.equal(tables.length, migrations.reduce((n, m) => n + m.sql.split('CREATE TABLE').length - 1, 1));
  for (const t of tables) assert.equal(t.locked, true, t.name);
  assert.deepEqual(await db.raw('SELECT * FROM pg_policies WHERE schemaname=current_schema()'), []);
  await assert.rejects(migrate(db.client, [{ name: 'bad.sql', sql: 'CREATE TABLE half(id int);--> statement-breakpoint\nNOT SQL' }]));
  assert.equal((await db.raw("SELECT to_regclass('half') AS t"))[0].t, null, 'a failed migration leaves nothing behind');
});
test('two windows saving at once: one wins and history stays clean', async () => {
  const env = await newEnv(), cookie = await signIn(env);
  const save = () => post(env, '/api/admin/content', { content: defaults, revision: 0 }, { method: 'PUT', cookie });
  const both = await Promise.all([save(), save()]);
  assert.deepEqual(both.map((r) => r.status).sort(), [200, 409]);
  assert.equal((await env.DB.raw('SELECT id FROM history')).length, 1);
});
test('database connections are always verified, whatever the address says', () => {
  const c = pg.connection('postgres://u:p%40ss@db.example.com:6543/postgres?sslmode=no-verify&supa=base-pooler.x');
  assert.equal(c.connectionString, 'postgres://u:p%40ss@db.example.com:6543/postgres');
  assert.equal(c.ssl.rejectUnauthorized, true);
  assert.ok(c.ssl.ca.length > 50 && c.ssl.ca.at(-1).split('BEGIN CERTIFICATE').length === 3);
});
test('the Node adapter passes requests, cookies and odd addresses through safely', async () => {
  const env = await newEnv({ SETUP_CODE: 'test-setup-code-1234567890' });
  const server = createServer((req, res) => adapter.serve(env, req, res)).listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const ask = (path, { method = 'GET', headers = {}, body } = {}) =>
    new Promise((resolve, reject) => {
      const r = request({ port: server.address().port, host: '127.0.0.1', path, method, headers: { host: 'travel.test', ...headers } }, async (res) => {
        let text = '';
        for await (const c of res) text += c;
        resolve({ status: res.statusCode, headers: res.headers, text });
      }).on('error', reject);
      r.end(body);
    });
  try {
    const home = await ask('/');
    assert.equal(home.status, 200);
    assert.match(home.text, /<link rel="canonical" href="https:\/\/travel\.test\/"/);
    assert.equal((await ask('/', { method: 'HEAD' })).text, '');
    assert.equal((await ask('//evil.test/')).status, 404);
    const json = { 'content-type': 'application/json' }, body = JSON.stringify({ code: 'test-setup-code-1234567890', password: 'quiet river lantern' });
    assert.equal((await ask('/api/admin/setup', { method: 'POST', headers: { ...json, origin: 'https://evil.test' }, body })).status, 403);
    const setup = await ask('/api/admin/setup', { method: 'POST', headers: { ...json, origin: 'https://travel.test' }, body });
    assert.equal(setup.status, 200, setup.text);
    assert.match(setup.headers['set-cookie'][0], /^__Host-desk=/);
  } finally {
    server.close();
  }
});
