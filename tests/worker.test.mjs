import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import worker from '../node_modules/.cache/impresario/worker.mjs';
import { defaults, photos, thumb, imagePath } from '../app/content.js';

function database() {
  const db = new DatabaseSync(':memory:');
  for (const f of readdirSync('drizzle').filter((f) => f.endsWith('.sql')).sort()) db.exec(readFileSync('drizzle/' + f, 'utf8'));
  return {
    prepare(sql) {
      let args = [];
      const stmt = db.prepare(sql);
      return {
        bind(...a) {
          args = a;
          return this;
        },
        first() {
          return stmt.get(...args);
        },
        all() {
          return { results: stmt.all(...args) };
        },
        run() {
          return { meta: stmt.run(...args) };
        },
      };
    },
  };
}
function makeSite() {
  const objects = new Map();
  const env = {
    DB: database(),
    BUCKET: {
      put(key, body) {
        objects.set(key, { body });
      },
      get(key) {
        return objects.get(key);
      },
    },
  };
  return async (path, method = 'GET', body, identity = 'owner', origin = 'https://travel.test') => {
    const file = body instanceof Uint8Array;
    const headers = {
      origin,
      'content-type': file ? 'image/webp' : 'application/json',
      'x-portal-action': 'activate',
    };
    if (identity) headers['oai-authenticated-user-id'] = identity;
    return worker.fetch(
      new Request('https://travel.test' + path, {
        method,
        headers,
        body: file ? body : JSON.stringify(body),
      }),
      env,
    );
  };
}
test('only the activated user can administer the portal', async () => {
  const ask = makeSite();
  assert.equal((await ask('/api/admin', 'GET', undefined, null)).status, 401);
  assert.equal(
    (await ask('/api/admin/activate', 'POST', {}, 'owner', 'https://elsewhere.test')).status,
    403,
  );
  assert.equal((await ask('/api/admin/activate', 'POST', {})).status, 200);
  assert.equal((await ask('/api/admin/activate', 'POST', {}, 'other')).status, 403);
  assert.equal((await ask('/api/admin', 'GET', undefined, 'other')).status, 403);
  assert.equal(
    (await ask('/api/admin/content', 'PUT', { content: defaults, revision: 0 }, 'other')).status,
    403,
  );
});
test('saved changes persist, invisible tours stay out of the public API, stale edits do not overwrite', async () => {
  const ask = makeSite();
  await ask('/api/admin/activate', 'POST', {});
  const content = structuredClone(defaults);
  content.tours[0].visible = false;
  content.info.title = 'Updated headline';
  assert.equal((await ask('/api/admin/content', 'PUT', { content, revision: 0 })).status, 200);
  const publicView = await (await ask('/api/content')).json();
  assert.equal(publicView.content.info.title, content.info.title);
  assert.equal(publicView.content.tours.length, content.tours.length - 1);
  assert.equal((await ask('/api/admin/content', 'PUT', { content: defaults, revision: 0 })).status, 409);
  const { content: adminView } = await (await ask('/api/admin')).json();
  assert.equal(adminView.tours.length, content.tours.length);
});
test('enquiries are validated, stored and updatable by the owner', async () => {
  const ask = makeSite();
  await ask('/api/admin/activate', 'POST', {});
  const req = {
    name: 'Travel test',
    destination: 'Manali',
    phone: '+91 1234567890',
    people: 2,
    email: 'test@example.com',
  };
  assert.equal((await ask('/api/enquiries', 'POST', { ...req, email: 'wrong' }, null)).status, 400);
  assert.equal(
    (await ask('/api/enquiries', 'POST', { ...req, start: '2027-04-01', end: '2027-03-01' }, null)).status,
    400,
  );
  assert.equal((await ask('/api/enquiries', 'POST', req, null)).status, 201);
  const { enquiries } = await (await ask('/api/admin')).json();
  assert.equal(enquiries[0].customer.name, req.name);
  const update = { id: enquiries[0].id, status: 'Contacted' };
  assert.equal((await ask('/api/admin/enquiry', 'PATCH', update, 'other')).status, 403);
  assert.equal((await ask('/api/admin/enquiry', 'PATCH', update)).status, 200);
  assert.equal((await (await ask('/api/admin')).json()).enquiries[0].status, 'Contacted');
});
test('WebP uploads are restricted and readable after storage', async () => {
  const ask = makeSite();
  await ask('/api/admin/activate', 'POST', {});
  const file = readFileSync('public/images/thailand-sm.webp');
  assert.equal((await ask('/api/admin/photos', 'POST', file, 'other')).status, 403);
  assert.equal((await ask('/api/admin/photos', 'POST', new Uint8Array([1, 2]))).status, 400);
  const { path } = await (await ask('/api/admin/photos', 'POST', file)).json();
  const photo = await ask(path, 'GET', undefined, null);
  assert.equal(photo.headers.get('Content-Type'), 'image/webp');
  assert.deepEqual(Buffer.from(await photo.arrayBuffer()), file);
});
test('all default assets and sample itineraries are complete', () => {
  for (const p of photos) {
    assert.ok(existsSync('public' + thumb(p)), p);
    assert.ok(existsSync('public' + imagePath(p)), p);
  }
  for (const t of defaults.tours) {
    assert.equal(t.days, t.plan.length);
    for (const key of [t.photo, t.extra, t.hero].filter(Boolean)) assert.ok(photos.includes(key));
  }
});

test('service gallery supports legacy entries and validates new photo choices', async () => {
  const { servicePhoto } = await import('../app/content.js');
  const ask = makeSite();
  await ask('/api/admin/activate', 'POST', {});
  const content = structuredClone(defaults);
  for (const s of content.services) {
    assert.ok(existsSync('public' + thumb(s.photo)));
    assert.equal(servicePhoto({title: s.title}), s.photo);
  }
  delete content.services[0].photo;
  content.services[1].photo = 'krabi';
  assert.equal((await ask('/api/admin/content', 'PUT', { content, revision: 0 })).status, 200);
  const published = (await (await ask('/api/content')).json()).content;
  assert.equal(servicePhoto(published.services[0]), 'service-flights');
  assert.equal(servicePhoto(published.services[1]), 'krabi');
  content.services[0].photo = '../bad';
  assert.equal((await ask('/api/admin/content', 'PUT', { content, revision: 1 })).status, 400);
});
