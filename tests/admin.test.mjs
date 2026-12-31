import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { defaults } from '../app/content.js';
import { cookieOf, database, enquiry, newEnv, origin, password, post, setupCode, signIn, visit } from './helpers.mjs';

const get = (env, path, cookie) => visit(env, '/api/admin' + path, { headers: cookie ? { cookie } : {} });
const from = (ip) => ({ headers: { 'x-real-ip': ip } });

test('setup needs the hosting code, works once per code and never stores the password', async () => {
  const env = await newEnv();
  const setup = (code, pass = password) => post(env, '/api/admin/setup', { code, password: pass });
  assert.deepEqual(await (await get(env, '/state')).json(), { state: 'setup', code: false });
  assert.equal((await setup('')).status, 403, 'no code configured');
  env.SETUP_CODE = 'short';
  assert.equal((await setup('short')).status, 403, 'short codes are refused');
  env.SETUP_CODE = setupCode;
  assert.equal((await setup('wrong')).status, 401);
  assert.equal((await setup(setupCode, 'tooshort')).status, 400);
  assert.equal((await setup(setupCode, 'aaaaaaaaaaaaaa')).status, 400);
  const res = await setup(setupCode);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('set-cookie'), /^__Host-desk=[\w-]{43}; Path=\/; Max-Age=\d+; HttpOnly; Secure; SameSite=Strict$/);
  assert.equal((await setup(setupCode, 'another long password')).status, 403, 'a used code cannot claim the portal again');
  const row = (await env.DB.raw('SELECT * FROM auth'))[0], sessionRow = (await env.DB.raw('SELECT * FROM sessions'))[0];
  assert.match(row.password, /^scrypt\$16384\$8\$5\$/);
  assert.ok(!JSON.stringify([row, sessionRow]).includes(password) && !JSON.stringify(row).includes(setupCode));
  assert.ok(!cookieOf(res).includes(sessionRow.id), 'only a hash of the session is stored');
});
test('a new setup code recovers a lost password and signs out old sessions', async () => {
  const env = await newEnv(), old = await signIn(env);
  assert.deepEqual(await (await get(env, '/state')).json(), { state: 'login', code: false });
  env.SETUP_CODE = 'a-second-code-for-recovery';
  assert.equal((await (await get(env, '/state')).json()).code, true);
  assert.equal((await post(env, '/api/admin/setup', { code: env.SETUP_CODE, password: 'new words entirely here' })).status, 200);
  assert.equal((await get(env, '', old)).status, 401);
  assert.equal((await post(env, '/api/admin/login', { password })).status, 401);
  assert.equal((await post(env, '/api/admin/login', { password: 'new words entirely here' })).status, 200);
});
test('sign in, sign out, session expiry and password change', async () => {
  const env = await newEnv(), first = await signIn(env);
  const second = cookieOf(await post(env, '/api/admin/login', { password }));
  assert.notEqual(first, second);
  assert.equal((await post(env, '/api/admin/logout', {}, { cookie: second })).status, 200);
  assert.equal((await get(env, '', second)).status, 401, 'signed out on the server');
  assert.equal((await get(env, '', first)).status, 200);
  assert.equal((await post(env, '/api/admin/password', { current: 'wrong', password: 'fresh long password' }, { cookie: first })).status, 401);
  const changed = await post(env, '/api/admin/password', { current: password, password: 'fresh long password' }, { cookie: first });
  assert.equal(changed.status, 200);
  assert.equal((await get(env, '', first)).status, 401);
  assert.equal((await get(env, '', cookieOf(changed))).status, 200);
  await env.DB.raw('UPDATE sessions SET expires=1');
  assert.equal((await get(env, '', cookieOf(changed))).status, 401);
});
test('repeated wrong passwords are blocked per address', async () => {
  const env = await newEnv();
  await signIn(env);
  const attempt = (pass, ip) => post(env, '/api/admin/login', { password: pass }, from(ip));
  for (let i = 0; i < 8; i++) assert.equal((await attempt('guess' + i, '203.0.113.5')).status, 401);
  assert.equal((await attempt(password, '203.0.113.5')).status, 429, 'even the right password waits');
  assert.equal((await attempt(password, '203.0.113.9')).status, 200, 'other addresses are unaffected');
});
test('content saved by the first version still works, and its old sign-in does not', async () => {
  const db = await database();
  const old = { tours: [{ ...defaults.tours[0], name: 'Kept from before' }], services: defaults.services.map(({ title, text }) => ({ title, text })), info: Object.fromEntries(['phone', 'second', 'email', 'address', 'title', 'about', 'adventureTitle', 'adventureText', 'aboutPhoto', 'adventurePhoto'].map((k) => [k, defaults.info[k]])) };
  await db.raw("INSERT INTO portal(id,owner,revision,content) VALUES(1,'someone',7,$1)", JSON.stringify(old));
  await db.raw("INSERT INTO enquiries(id,added,customer,status) VALUES('e1',1,$1,'New')", JSON.stringify(enquiry));
  const env = { ...await newEnv(), DB: db };
  assert.equal((await visit(env, '/api/admin', { headers: { 'oai-authenticated-user-id': 'someone' } })).status, 401);
  const cookie = await signIn(env), view = await (await get(env, '', cookie)).json();
  assert.equal(view.content.tours[0].name, 'Kept from before');
  assert.equal(view.revision, 7);
  assert.equal(view.enquiries[0].notes, '');
  assert.equal((await post(env, '/api/admin/content', { content: view.content, revision: 7 }, { method: 'PUT', cookie })).status, 200, 'the filled-in content saves back');
});
test('history restores an earlier version and can itself be undone', async () => {
  const env = await newEnv(), cookie = await signIn(env);
  const put = (title, revision) => {
    const content = structuredClone(defaults);
    content.info.title = title;
    return post(env, '/api/admin/content', { content, revision, label: 'Set ' + title }, { method: 'PUT', cookie });
  };
  const title = async () => (await (await visit(env, '/api/content')).json()).content.info.title;
  await put('One', 0);
  await put('Two', 1);
  const { history } = await (await get(env, '/history', cookie)).json();
  assert.deepEqual(history.map((h) => h.label), ['Set Two', 'Set One']);
  assert.equal((await post(env, '/api/admin/history', { id: history[0].id, revision: 1 }, { cookie })).status, 409, 'stale window');
  assert.equal((await post(env, '/api/admin/history', { id: history[0].id, revision: 2 }, { cookie })).status, 200);
  assert.equal(await title(), 'One');
  const again = (await (await get(env, '/history', cookie)).json()).history;
  assert.equal(again[0].label, 'Undo: Set Two');
  await post(env, '/api/admin/history', { id: again[0].id, revision: 3 }, { cookie });
  assert.equal(await title(), 'Two');
});
test('enquiry notes, follow-ups, quotes and deletion', async () => {
  const env = await newEnv(), cookie = await signIn(env);
  await post(env, '/api/enquiries', enquiry);
  const row = async () => (await (await get(env, '', cookie)).json()).enquiries[0];
  const { id } = await row();
  const patch = (body) => post(env, '/api/admin/enquiry', { id, ...body }, { method: 'PATCH', cookie });
  assert.equal((await patch({ notes: 'Prefers trains', followup: '2027-01-05', quote: 45000 })).status, 200);
  const saved = await row();
  assert.deepEqual([saved.notes, saved.followup, saved.quote, saved.status], ['Prefers trains', '2027-01-05', 45000, 'New']);
  for (const bad of [{ quote: -1 }, { quote: 1.5 }, { followup: '2027-02-31' }, { status: 'Won' }, { notes: 'x'.repeat(5001) }, { customer: '{}' }, {}])
    assert.equal((await patch(bad)).status, 400, JSON.stringify(bad));
  assert.equal((await post(env, '/api/admin/enquiry', { id }, { method: 'DELETE' })).status, 401);
  assert.equal((await post(env, '/api/admin/enquiry', { id }, { method: 'DELETE', cookie })).status, 200);
  assert.equal(await row(), undefined);
});
test('the spreadsheet export cannot run formulas', async () => {
  const env = await newEnv(), cookie = await signIn(env);
  await post(env, '/api/enquiries', { ...enquiry, name: '=HYPERLINK("evil","x")', city: '@SUM(A1)', notes: 'two\nlines, "quoted"' });
  assert.equal((await get(env, '/enquiries.csv')).status, 401);
  const csv = await (await get(env, '/enquiries.csv', cookie)).text();
  assert.ok(csv.includes('"\'=HYPERLINK(""evil"",""x"")"'));
  assert.ok(csv.includes('"\'@SUM(A1)"') && csv.includes('"\'+91 1234567890"'));
  assert.ok(csv.includes('"two\nlines, ""quoted"""'));
});
test('photo library: small copies, listing, and no deleting photos in use', async () => {
  const env = await newEnv(), cookie = await signIn(env);
  const file = readFileSync('public/images/thailand-sm.webp');
  const send = (path, body = file) => visit(env, '/api/admin' + path, { method: 'POST', headers: { origin, cookie, 'content-type': 'image/webp' }, body });
  const { path } = await (await send('/photos?name=Beach.jpg')).json();
  assert.equal((await send('/photos?small=' + path)).status, 201);
  assert.equal((await send('/photos?small=/media/' + crypto.randomUUID() + '.webp')).status, 404);
  assert.equal((await visit(env, path.replace('.webp', '-sm.webp'))).status, 200);
  assert.equal((await (await get(env, '/photos', cookie)).json()).photos[0].name, 'Beach.jpg');
  const content = structuredClone(defaults);
  content.tours[0].gallery = [path];
  await post(env, '/api/admin/content', { content, revision: 0 }, { method: 'PUT', cookie });
  const remove = () => post(env, '/api/admin/photos', { path }, { method: 'DELETE', cookie });
  assert.equal((await remove()).status, 409);
  await post(env, '/api/admin/content', { content: defaults, revision: 1 }, { method: 'PUT', cookie });
  assert.equal((await remove()).status, 200);
  assert.equal((await visit(env, path)).status, 404);
});
test('tour previews are private to the owner', async () => {
  const env = await newEnv(), cookie = await signIn(env);
  const tour = { ...defaults.tours[0], name: 'Unsaved draft tour', visible: false };
  assert.equal((await post(env, '/api/admin/preview', { tour })).status, 401);
  assert.equal((await post(env, '/api/admin/preview', { tour }, { cookie })).status, 200);
  assert.equal((await visit(env, '/admin/preview/')).status, 302);
  const page = await visit(env, '/admin/preview/', { headers: { cookie } });
  const html = await page.text();
  assert.ok(html.includes('Unsaved draft tour') && html.includes('noindex'));
  assert.equal(page.headers.get('cache-control'), 'no-store');
  assert.equal((await visit(env, '/admin/preview-map.svg', { headers: { cookie } })).status, 200);
  assert.ok(!(await (await visit(env, '/tours/' + tour.id + '/')).text()).includes('Unsaved draft tour'));
});
test('the alert address set in the portal is validated and used', async () => {
  const env = await newEnv({ ALERT_TO: 'env@example.com' }), cookie = await signIn(env);
  const put = (alertTo) => post(env, '/api/admin/settings', { alertTo }, { method: 'PUT', cookie });
  assert.equal((await put('nope')).status, 400);
  assert.deepEqual(await (await put('desk@example.com')).json(), { recipient: 'desk@example.com' });
  assert.deepEqual(await (await put('')).json(), { recipient: 'env@example.com' });
});
