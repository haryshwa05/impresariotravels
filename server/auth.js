import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { error, json, readBody } from './http.js';
import { allow, clearLimit, clientAddress, digest } from './limits.js';

// scrypt N=16384 r=8 p=5: one of OWASP's recommended settings, using about 16 MB per attempt.
// The settings are stored with each hash, so they can be raised later without locking anyone out.
const COST = { N: 16384, r: 8, p: 5 };
const COOKIE = '__Host-desk';
const SESSION_DAYS = 14;
const ATTEMPTS = [8, 900];

const derive = (password, salt, { N, r, p }) =>
  new Promise((resolve, reject) =>
    scrypt(password.normalize('NFKC'), salt, 32, { N, r, p, maxmem: 64 * 1024 * 1024 }, (e, key) => (e ? reject(e) : resolve(key))),
  );
export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await derive(password, salt, COST);
  return ['scrypt', COST.N, COST.r, COST.p, salt.toString('base64'), key.toString('base64')].join('$');
}
export async function checkPassword(password, stored) {
  const [, N, r, p, salt, key] = stored.split('$');
  const expected = Buffer.from(key, 'base64');
  return timingSafeEqual(await derive(password, Buffer.from(salt, 'base64'), { N: +N, r: +r, p: +p }), expected);
}
const passwordProblem = (p) => {
  if (typeof p !== 'string' || p.length < 12) return 'Use at least 12 characters. Three or four unrelated words work well.';
  if (p.length > 200) return 'Use 200 characters or fewer.';
  if (new Set(p.toLowerCase()).size < 5 || /^(?:0123456789|1234567890|password|impresario)+[\d!]*$/i.test(p)) return 'That password is too easy to guess.';
  return null;
};
const cookie = (value, age) => `${COOKIE}=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict`;
const readCookie = (req) =>
  (req.headers.get('cookie') || '').split(/;\s*/).find((c) => c.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1);

async function newSession(db) {
  const token = randomBytes(32).toString('base64url'), now = Date.now(), life = SESSION_DAYS * 86400;
  await db.prepare('DELETE FROM sessions WHERE expires<=?').bind(now).run();
  await db.prepare('INSERT INTO sessions(id,created,expires) VALUES(?,?,?)').bind(await digest(token), now, now + life * 1000).run();
  return cookie(token, life);
}
// Returns the session id for a signed-in owner, or null.
export async function session(req, db) {
  const token = readCookie(req);
  if (!token || token.length > 100) return null;
  const row = await db.prepare('SELECT id FROM sessions WHERE id=? AND expires>?').bind(await digest(token), Date.now()).first();
  return row?.id ?? null;
}

const codeReady = (env) => typeof env.SETUP_CODE === 'string' && env.SETUP_CODE.length >= 16;
const tooMany = () => error('Too many attempts. Wait 15 minutes and try again.', 429);

// Handles the routes that work before sign-in. Returns null for anything else.
export async function authRoutes(req, env, path) {
  const db = env.DB, method = req.method;
  if (path === '/api/admin/state' && method === 'GET') {
    if (await session(req, db)) return json({ state: 'ready' });
    const row = await db.prepare('SELECT code FROM auth WHERE id=1').first();
    const canReset = codeReady(env) && row?.code !== (await digest(env.SETUP_CODE));
    return json({ state: row ? 'login' : 'setup', code: canReset });
  }
  if (path === '/api/admin/login' && method === 'POST') {
    const b = await readBody(req, 2000);
    if (typeof b?.password !== 'string' || b.password.length > 200) return error('Enter your password.');
    if (!(await allow(db, 'login', clientAddress(req), ...ATTEMPTS))) return tooMany();
    const row = await db.prepare('SELECT password FROM auth WHERE id=1').first();
    if (!row || !(await checkPassword(b.password, row.password))) return error('That password isn’t right.', 401);
    await clearLimit(db, 'login', clientAddress(req));
    return json({ ok: true }, 200, { 'Set-Cookie': await newSession(db) });
  }
  // First-time setup and password recovery are the same step: prove control of the hosting account
  // by entering the one-time code stored there. Without that code nobody can claim the portal.
  if (path === '/api/admin/setup' && method === 'POST') {
    const b = await readBody(req, 2000);
    if (!(await allow(db, 'setup', clientAddress(req), ...ATTEMPTS))) return tooMany();
    if (!codeReady(env)) return error('No setup code has been added to the hosting settings yet. See the README.', 403);
    const given = await digest(typeof b?.code === 'string' ? b.code.trim() : ''), expected = await digest(env.SETUP_CODE);
    if (!timingSafeEqual(Buffer.from(given), Buffer.from(expected))) return error('That setup code isn’t right.', 401);
    const problem = passwordProblem(b.password);
    if (problem) return error(problem);
    const row = await db
      .prepare(
        'INSERT INTO auth(id,password,code,changed) VALUES(1,?,?,?) ON CONFLICT(id) DO UPDATE SET password=excluded.password,code=excluded.code,changed=excluded.changed WHERE auth.code<>excluded.code RETURNING id',
      )
      .bind(await hashPassword(b.password), expected, Date.now())
      .first();
    if (!row) return error('That setup code has already been used. Put a new one in the hosting settings.', 403);
    await db.prepare("INSERT INTO portal(id,owner) VALUES(1,'owner') ON CONFLICT(id) DO NOTHING").run();
    await db.prepare('DELETE FROM sessions').run();
    return json({ ok: true }, 200, { 'Set-Cookie': await newSession(db) });
  }
  if (path === '/api/admin/logout' && method === 'POST') {
    const id = await session(req, db);
    if (id) await db.prepare('DELETE FROM sessions WHERE id=?').bind(id).run();
    return json({ ok: true }, 200, { 'Set-Cookie': cookie('', 0) });
  }
  return null;
}

export async function changePassword(req, db) {
  const b = await readBody(req, 2000);
  if (!(await allow(db, 'password', clientAddress(req), ...ATTEMPTS))) return tooMany();
  const row = await db.prepare('SELECT password FROM auth WHERE id=1').first();
  if (typeof b?.current !== 'string' || b.current.length > 200 || !(await checkPassword(b.current, row.password)))
    return error('Your current password isn’t right.', 401);
  const problem = passwordProblem(b.password);
  if (problem) return error(problem);
  await db.prepare('UPDATE auth SET password=?,changed=? WHERE id=1').bind(await hashPassword(b.password), Date.now()).run();
  await db.prepare('DELETE FROM sessions').run(); // signs out every other device
  return json({ ok: true }, 200, { 'Set-Cookie': await newSession(db) });
}
