import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults } from '../app/content.js';
import { newEnv, origin, post, signIn, visit, withFetch } from './helpers.mjs';

const quote = { title: 'Krabi for four', customer: 'Private Customer', days: ['Arrive.'], items: [{ label: 'Hotels', amount: 40000 }, { label: 'Discount', amount: -5000 }], deposit: 10000 };
const trip = { title: 'Krabi trip', customer: 'Private Customer', days: [{ title: 'Arrive', text: 'Pickup at 9' }], contacts: [{ name: 'Driver', phone: '+91 98765 43210' }] };
const later = '2099-01-01';
async function desk(extra) {
  const env = await newEnv(extra), cookie = await signIn(env);
  const admin = async (path, body, method = 'POST') => {
    const res = await post(env, '/api/admin' + path, body, { method, cookie });
    return { status: res.status, ...(await res.json()) };
  };
  const make = (kind, data, expires = later) => admin('/' + kind, { data, expires }, 'PUT');
  return { env, cookie, admin, make };
}

test('quote links are unguessable, private and never listed', async () => {
  const { env, cookie, make } = await desk();
  const a = await make('quote', quote), b = await make('quote', quote);
  assert.match(a.token, /^[\w-]{43}$/);
  assert.notEqual(a.token, b.token);
  const page = await visit(env, '/quote/' + a.token + '/'), html = await page.text();
  assert.equal(page.status, 200);
  assert.ok(html.includes('Private Customer') && html.includes('₹35,000') && html.includes('noindex'));
  assert.equal(page.headers.get('cache-control'), 'private, no-store');
  assert.equal(page.headers.get('referrer-policy'), 'no-referrer');
  assert.ok(!html.includes(a.token) && !html.includes(a.id), 'neither the token nor the internal id is in the page');
  for (const path of ['/quote/' + 'A'.repeat(43) + '/', '/quote/' + a.id + '/', '/trip/' + a.token + '/', '/api/quote/' + 'A'.repeat(43)]) {
    const res = await visit(env, path);
    assert.equal(res.status, 404, path);
    assert.ok(!(await res.text()).includes('Private Customer'));
  }
  for (const path of ['/', '/sitemap.xml', '/api/content', '/robots.txt']) assert.ok(!(await (await visit(env, path)).text()).includes('Private Customer'));
  assert.equal((await visit(env, '/api/admin/desk')).status, 401);
  assert.equal((await post(env, '/api/admin/quote', { data: quote, expires: later }, { method: 'PUT' })).status, 401);
  assert.equal((await visit(env, '/api/admin/desk', { headers: { cookie } })).status, 200);
});
test('a customer approves exactly the version they saw, once', async () => {
  const { env, admin, make } = await desk();
  const { id, token } = await make('quote', quote);
  const approve = (body, headers) => post(env, '/api/quote/' + token + '/approve', body, { headers });
  assert.equal((await approve({ name: '', version: 1 })).status, 400);
  assert.equal((await approve({ name: 'A Customer', version: 1 }, { origin: 'https://evil.test' })).status, 403);
  await admin('/quote', { id, data: { ...quote, items: [{ label: 'Hotels', amount: 90000 }] }, expires: later }, 'PUT');
  assert.equal((await approve({ name: 'A Customer', version: 1 })).status, 409, 'price changed since the page was opened');
  const done = await (await approve({ name: 'A Customer', version: 2 })).json();
  assert.equal(done.approver, 'A Customer');
  assert.equal(done.total, 90000);
  assert.equal((await approve({ name: 'Someone else', version: 2 })).status, 409);
  assert.equal((await admin('/quote', { id, data: quote, expires: later }, 'PUT')).status, 409, 'approved quotes are locked');
});
test('expired, revoked and replaced quote links stop working', async () => {
  const { env, admin, make } = await desk();
  const old = await make('quote', quote, '2020-01-01');
  assert.equal((await post(env, '/api/quote/' + old.token + '/approve', { name: 'Late', version: 1 })).status, 409);
  const { id, token } = await make('quote', quote);
  await admin('/quote/revoke', { id, revoked: true });
  const page = await visit(env, '/quote/' + token + '/');
  assert.equal(page.status, 410);
  assert.ok(!(await page.text()).includes('Private Customer'));
  assert.equal((await post(env, '/api/quote/' + token + '/approve', { name: 'Late', version: 1 })).status, 410);
  const next = await admin('/quote/relink', { id });
  assert.equal((await visit(env, '/quote/' + token + '/')).status, 404);
  assert.equal((await visit(env, '/quote/' + next.token + '/')).status, 200);
});
test('quotes and trips are validated on the server', async () => {
  const { make } = await desk();
  for (const bad of [{ items: [] }, { items: [{ label: 'x', amount: 1.5 }] }, { items: [{ label: 'x', amount: -5 }] }, { deposit: 99999999 }, { customer: '' }, { photo: 'https://evil.test/x.jpg' }])
    assert.equal((await make('quote', { ...quote, ...bad })).status, 400, JSON.stringify(bad));
  assert.equal((await make('quote', quote, '')).status, 400);
  assert.equal((await make('trip', { ...trip, start: '2027-02-02', end: '2027-02-01' })).status, 400);
  assert.equal((await make('trip', { ...trip, contacts: [{ name: 'x', phone: 'javascript:1' }] })).status, 400);
});
test('trip documents open only through a live trip link', async () => {
  const { env, cookie, admin, make } = await desk();
  const one = await make('trip', trip), other = await make('trip', trip);
  const step = (path, body, auth = cookie) => post(env, '/api/admin/document/' + path, body, { cookie: auth });
  const upload = async (body, name) => {
    const { id, url } = await (await step('start', { trip: one.id })).json();
    assert.equal((await env.BUCKET.send(url, { method: 'PUT', body })).status, 200);
    return step('finish', { trip: one.id, id, name });
  };
  const pdf = new TextEncoder().encode('%PDF-1.7 secret ticket');
  assert.equal((await step('start', { trip: one.id }, '')).status, 401);
  assert.equal((await step('finish', { trip: one.id, id: crypto.randomUUID(), name: 'a.pdf' })).status, 404, 'nothing was uploaded');
  assert.equal((await upload(new TextEncoder().encode('<script>alert(1)</script>'), 'x.pdf')).status, 400, 'the contents decide, not the name');
  assert.equal((await upload(new Uint8Array([...pdf, ...new Uint8Array(10000000)]), 'big.pdf')).status, 400);
  assert.equal(env.BUCKET.objects.size, 0, 'refused files are removed');
  const doc = await (await upload(pdf, '../"e\r\n-ticket.html')).json();
  assert.equal(doc.name, '..\"e-ticket.html.pdf');
  const file = await visit(env, '/trip/' + one.token + '/doc/' + doc.id);
  assert.equal(file.status, 302);
  assert.equal(file.headers.get('referrer-policy'), 'no-referrer');
  const saved = await env.BUCKET.send(file.headers.get('location'));
  assert.match(saved.headers.get('content-disposition'), /^attachment/);
  assert.equal(await saved.text(), '%PDF-1.7 secret ticket');
  assert.equal(file.headers.get('cache-control'), 'private, no-store');
  const [key] = [...env.BUCKET.objects.keys()];
  assert.match(key, /^website\/private\//);
  assert.equal((await env.BUCKET.send('https://files.test/storage/v1/object/authenticated/' + key)).status, 401);
  for (const path of ['/media/' + key.slice(8), '/media/' + key, '/media/' + doc.id + '.pdf', '/media/' + doc.id, '/media/../' + key, '/media/' + doc.id + '.webp', '/' + key, '/trip/' + other.token + '/doc/' + doc.id, '/trip/' + 'B'.repeat(43) + '/doc/' + doc.id])
    assert.equal((await visit(env, path)).status, 404, path);
  const view = await (await visit(env, '/trip/' + one.token + '/')).text();
  assert.ok(view.includes('Pickup at 9') && view.includes('noindex') && !view.includes(one.id));
  await admin('/trip/revoke', { id: one.id, revoked: true });
  for (const path of ['/trip/' + one.token + '/', '/trip/' + one.token + '/doc/' + doc.id, '/api/trip/' + one.token]) assert.notEqual((await visit(env, path)).status, 200, path);
  await admin('/trip/revoke', { id: one.id, revoked: false });
  await env.DB.raw("UPDATE trips SET expires='2020-01-01' WHERE id=$1", one.id);
  assert.equal((await visit(env, '/trip/' + one.token + '/')).status, 410);
  assert.equal((await visit(env, '/trip/' + one.token + '/doc/' + doc.id)).status, 404);
  await admin('/trip', { id: one.id }, 'DELETE');
  assert.equal(env.BUCKET.objects.size, 0, 'deleting a trip deletes its files');
});
test('deposits are off by default, and test mode never claims to be live', async () => {
  for (const mode of [undefined, 'live', 'on']) {
    const { env, make } = await desk({ PAYMENTS_MODE: mode });
    const { token } = await make('quote', quote);
    const view = await (await post(env, '/api/quote/' + token + '/approve', { name: 'A Customer', version: 1 })).json();
    assert.equal(view.canPay, false);
    assert.equal((await post(env, '/api/quote/' + token + '/deposit', {})).status, 403);
  }
  const { env, make } = await desk({ PAYMENTS_MODE: 'test' });
  const { token } = await make('quote', quote), url = '/api/quote/' + token;
  assert.equal((await post(env, url + '/deposit', {})).status, 403, 'only after approval');
  await post(env, url + '/approve', { name: 'A Customer', version: 1 });
  assert.equal((await post(env, url + '/deposit/confirm', {})).status, 409, 'nothing started yet');
  assert.equal((await (await post(env, url + '/deposit', { amount: 1 })).json()).status, 'pending');
  const paid = await (await post(env, url + '/deposit/confirm', {})).json();
  assert.deepEqual([paid.payment, paid.testMode], ['paid', true]);
  const row = (await env.DB.raw('SELECT * FROM payments'))[0];
  assert.deepEqual([row.amount, row.live, row.provider], [10000, 0, 'test'], 'the amount comes from the quote, not the browser');
});

const answers = { days: 2, people: 2, interests: 'beaches' };
const plan = { possible: true, title: 'Two days by the sea', summary: 'A short break. It costs ₹9,000 in total.', days: [{ title: 'Arrive', plan: 'Walk on the beach.' }, { title: 'Home', plan: 'Swim, then travel.' }], tours: [defaults.tours[0].id, 'invented'], check: ['Sea conditions'] };
const reply = (body, extra = {}) => () => Response.json({ id: 'm', type: 'message', role: 'assistant', model: 'm', content: [{ type: 'text', text: JSON.stringify(body) }], stop_reason: 'end_turn', usage: { input_tokens: 1000, output_tokens: 1000 }, ...extra });
const spent = async (env) => (await env.DB.raw("SELECT count FROM limits WHERE key LIKE 'ai-spend:%'"))[0]?.count;
const ai = { ANTHROPIC_API_KEY: 'test-key-not-real' };

test('the planner is hidden without a key', async () => {
  const env = await newEnv();
  assert.equal((await visit(env, '/plan/')).status, 404);
  assert.equal((await post(env, '/api/plan', answers)).status, 404);
  assert.ok(!(await (await visit(env, '/')).text()).includes('/plan/'));
  const on = await newEnv(ai);
  const html = await (await visit(on, '/plan/')).text();
  assert.ok(html.includes('AI trip planner') && !html.includes(ai.ANTHROPIC_API_KEY));
});
test('the planner drafts a trip, drops prices and invented tours, and counts real spend', async () => {
  const env = await newEnv(ai);
  await withFetch(reply(plan), async (calls) => {
    const res = await post(env, '/api/plan', answers), out = await res.json();
    assert.equal(res.status, 200);
    assert.equal(out.summary, 'A short break.');
    assert.deepEqual(out.tours, [defaults.tours[0].id]);
    assert.equal(new URL(calls[0].url).hostname, 'api.anthropic.com');
    assert.equal(calls[0].body.output_config.format.type, 'json_schema');
  });
  assert.equal(await spent(env), 24000, '1,000 tokens in and out at $4 and $20 per million');
});
test('planner limits: input, per address, per day and monthly spend', async () => {
  // Slow enough that simultaneous requests really overlap.
  const slow = async () => (await new Promise((done) => setTimeout(done, 15)), reply(plan)());
  await withFetch(slow, async (calls) => {
    const env = await newEnv(ai);
    for (const bad of [{ days: 1 }, { days: 99 }, { people: 0 }, { interests: '' }, { interests: 'x'.repeat(401) }]) assert.equal((await post(env, '/api/plan', { ...answers, ...bad })).status, 400);
    for (let i = 0; i < 12; i++) assert.equal((await post(env, '/api/plan', answers)).status, 200);
    assert.equal((await post(env, '/api/plan', answers)).status, 429);
    const before = calls.length;
    const daily = await newEnv({ ...ai, AI_DAILY_LIMIT: '1' });
    assert.equal((await post(daily, '/api/plan', answers)).status, 200);
    assert.equal((await post(daily, '/api/plan', answers)).status, 503);
    const poor = await newEnv({ ...ai, AI_MONTHLY_USD: '0.3' });
    // Each request reserves its worst case ($0.26), so two at once cannot both start.
    const both = await Promise.all([1, 2].map(() => post(poor, '/api/plan', answers)));
    assert.deepEqual(both.map((r) => r.status).sort(), [200, 503]);
    assert.equal(calls.length, before + 2, 'blocked requests never reach the provider');
  });
});
test('planner failures are friendly and accounted for', async () => {
  const cases = [
    [reply(plan, { stop_reason: 'refusal' }), 502, 24000],
    [reply(plan, { stop_reason: 'max_tokens' }), 502, 24000],
    [reply({ ...plan, days: [] }), 502, 24000],
    [reply({ ...plan, possible: false }), 422, 24000],
    [() => Response.json({ error: { type: 'overloaded_error', message: 'busy' } }, { status: 529 }), 502, 0],
    [() => { throw new TypeError('network'); }, 502, 260000],
  ];
  for (const [handler, status, cost] of cases) {
    const env = await newEnv(ai);
    await withFetch(handler, async () => {
      const res = await post(env, '/api/plan', answers);
      assert.equal(res.status, status);
      assert.ok(!/overloaded|network|refusal/.test((await res.json()).error));
    });
    assert.equal(await spent(env), cost);
  }
});
