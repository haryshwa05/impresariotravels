import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults } from '../app/content.js';
import { waLink, whatsapp } from '../app/site/helpers.js';
import { enquiry, newEnv, origin, post, visit, withFetch } from './helpers.mjs';

function publish(env, content) {
  env.DB.raw.prepare("INSERT OR REPLACE INTO portal(id,owner,revision,content) VALUES(1,'o',1,?)").run(JSON.stringify(content));
}
const boot = (html) => JSON.parse(html.match(/id="boot">(.*?)<\/script>/s)[1]);

test('every visible tour has a complete page of its own', async () => {
  const env = newEnv();
  for (const t of defaults.tours) {
    const res = await visit(env, '/tours/' + t.id + '/');
    assert.equal(res.status, 200, t.id);
    const html = await res.text();
    assert.match(html, /<h1>/);
    assert.ok(html.includes('Day ' + t.days) || html.includes('Day <!-- -->' + t.days), t.id);
    assert.match(html, new RegExp('<link rel="canonical" href="' + origin + '/tours/' + t.id + '/">'));
    assert.match(html, /<meta property="og:image" content="https:\/\/travel\.test\/og\/[a-z-]+\.jpg">/);
    assert.ok(html.includes('https://wa.me/916383939810?text='));
    assert.ok(html.includes('Price on request'));
    assert.ok(!html.includes('aggregateRating'));
    const ld = JSON.parse(html.match(/ld\+json">(.*?)<\/script>/s)[1]);
    assert.ok(ld['@graph'].some((g) => g['@type'] === 'TouristTrip' && !g.offers));
  }
});
test('tours added in the portal get pages, and hidden tours are not served anywhere', async () => {
  const env = newEnv();
  const content = structuredClone(defaults);
  const id = crypto.randomUUID();
  content.tours.push({ ...content.tours[0], id, name: 'Meghalaya living bridges', price: 42500 });
  content.tours[1].visible = false;
  content.tours[1].intro = 'A secret unpublished introduction.';
  publish(env, content);
  const added = await visit(env, '/tours/' + id + '/');
  assert.equal(added.status, 200);
  const html = await added.text();
  assert.ok(html.includes('₹42,500'));
  assert.ok(html.includes('"priceCurrency":"INR"'));
  assert.equal((await visit(env, '/tours/manali/')).status, 404);
  assert.equal((await visit(env, '/maps/manali.svg')).status, 404);
  for (const path of ['/', '/destinations/', '/tours/krabi/', '/tours/manali/', '/api/content', '/sitemap.xml']) {
    const body = await (await visit(env, path)).text();
    assert.ok(!body.includes('secret unpublished'), path);
    assert.ok(!body.includes('/tours/manali/'), path);
  }
  const map = await (await visit(env, '/sitemap.xml')).text();
  assert.ok(map.includes('/tours/' + id + '/'));
});
test('old tour links and missing slashes redirect; unknown pages are 404', async () => {
  const env = newEnv();
  const go = async (p) => { const r = await visit(env, p); return [r.status, r.headers.get('location')]; };
  assert.deepEqual(await go('/?tour=krabi'), [301, '/tours/krabi/']);
  assert.deepEqual(await go('/tours/krabi'), [301, '/tours/krabi/']);
  assert.deepEqual(await go('/?tour=nope'), [200, null]);
  assert.equal((await go('/tours/nope/'))[0], 404);
  assert.equal((await go('/tours/constructor/'))[0], 404);
  assert.equal((await go('//evil.test/tours/krabi'))[0], 404);
  assert.equal((await go('/privacy/'))[0], 200);
});
test('page data cannot break out of its script tag', async () => {
  const env = newEnv();
  const content = structuredClone(defaults);
  content.tours[0].name = '</script><script>alert(1)</script>';
  publish(env, content);
  const html = await (await visit(env, '/tours/krabi/')).text();
  assert.ok(!html.includes('<script>alert(1)'));
  assert.equal(boot(html).content.tours[0].name, content.tours[0].name);
});
test('content saved by the first version still works', async () => {
  const env = newEnv();
  const old = structuredClone(defaults);
  for (const k of ['pages', 'faqs']) delete old[k];
  for (const k of ['whatsapp', 'facebook', 'instagram', 'youtube']) delete old.info[k];
  old.tours.forEach((t) => { delete t.stops; delete t.suits; });
  publish(env, old);
  for (const path of ['/', '/destinations/', '/adventure-tours/', '/tours/krabi/', '/privacy/'])
    assert.equal((await visit(env, path)).status, 200, path);
  const { content } = await (await visit(env, '/api/content')).json();
  assert.equal(content.info.whatsapp, '+91 63839 39810');
  assert.ok(content.tours[0].stops.length);
  assert.equal((await visit(env, '/maps/krabi.svg')).headers.get('content-type'), 'image/svg+xml');
});
test('WhatsApp links use the right number and name the tour', () => {
  const link = new URL(whatsapp(defaults.info, defaults.tours[1]));
  assert.equal(link.origin + link.pathname, 'https://wa.me/916383939810');
  assert.match(link.searchParams.get('text'), /Manali/);
  assert.equal(waLink('63839 39810'), 'https://wa.me/916383939810');
});
test('email is optional, and likely spam is kept apart rather than lost', async () => {
  const env = newEnv();
  assert.equal((await post(env, '/api/enquiries', { ...enquiry, tour: 'manali' })).status, 201);
  assert.equal((await post(env, '/api/enquiries', { ...enquiry, website: 'x' })).status, 201);
  assert.equal((await post(env, '/api/enquiries', { ...enquiry, took: 300 })).status, 201);
  const rows = env.DB.raw.prepare('SELECT * FROM enquiries ORDER BY rowid').all();
  assert.deepEqual(rows.map((r) => r.status), ['New', 'Spam', 'Spam']);
  assert.equal(rows[0].alert, 'off');
  assert.equal(JSON.parse(rows[0].customer).tour, 'manali');
});
test('rate limits stop one phone number but let many people share an address', async () => {
  const env = newEnv();
  const headers = { 'cf-connecting-ip': '49.37.1.1' };
  for (let i = 0; i < 40; i++)
    assert.equal((await post(env, '/api/enquiries', { ...enquiry, phone: '90000000' + String(10 + i) }, { headers })).status, 201);
  for (let i = 0; i < 5; i++) assert.equal((await post(env, '/api/enquiries', { ...enquiry, phone: '98400 98400' })).status, 201);
  assert.equal((await post(env, '/api/enquiries', { ...enquiry, phone: '+91-98400-98400' })).status, 429);
  const keys = env.DB.raw.prepare('SELECT key FROM limits').all().map((r) => r.key).join();
  assert.ok(!keys.includes('49.37') && !keys.includes('98400'));
});
test('alerts and confirmations go out when email is configured, and failures never lose an enquiry', async () => {
  const mail = { EMAIL_PROVIDER: 'resend', EMAIL_API_KEY: 'k', EMAIL_FROM: 'hello@example.com', ALERT_TO: 'owner@example.com' };
  await withFetch(() => new Response('{}'), async (calls) => {
    const env = newEnv(mail);
    const res = await post(env, '/api/enquiries', { ...enquiry, name: 'Buy pills now 100%!', email: 'a@example.com', notes: 'Private note' });
    assert.equal((await res.json()).confirmation, true);
    assert.deepEqual(calls.map((c) => c.body.to[0]), ['owner@example.com', 'a@example.com']);
    assert.match(calls[0].body.text, /Private note/);
    assert.doesNotMatch(calls[1].body.text, /Private note|pills/);
    assert.equal(env.DB.raw.prepare('SELECT alert FROM enquiries').get().alert, 'sent');
  });
  await withFetch(() => { throw new TypeError('down'); }, async () => {
    const env = newEnv(mail);
    assert.equal((await post(env, '/api/enquiries', enquiry)).status, 201);
    assert.equal(env.DB.raw.prepare('SELECT alert FROM enquiries').get().alert, 'failed');
  });
});
