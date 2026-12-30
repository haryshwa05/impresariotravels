const json = (value, status = 200) =>
  Response.json(value, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  });
const error = (message, status = 400) => json({ error: message }, status);
const validText = (s, n) => typeof s === 'string' && s.trim().length > 0 && s.length <= n;
const validEmail = (s) => validText(s, 150) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
const validPhone = (s) => validText(s, 24) && /^[+0-9() -]+$/.test(s) && s.replace(/\D/g, '').length >= 7;
const photo = (s) => typeof s === 'string' && /^(?:[a-z0-9-]{2,42}|\/media\/[0-9a-f-]{36}\.webp)$/.test(s);
function validContent(c) {
  if (!c || !Array.isArray(c.tours) || !Array.isArray(c.services) || !c.info) return false;
  const i = c.info;
  if (
    !validPhone(i.phone) ||
    !validPhone(i.second) ||
    !validEmail(i.email) ||
    !photo(i.aboutPhoto) ||
    !photo(i.adventurePhoto)
  )
    return false;
  if (!['address', 'title', 'about', 'adventureTitle', 'adventureText'].every((k) => validText(i[k], 1600)))
    return false;
  if (!c.services.every((s) => s && validText(s.title, 80) && validText(s.text, 800) &&
    (s.photo === undefined || photo(s.photo)))) return false;
  if (!c.tours.length || !c.tours.some((t) => t?.visible && !t.level)) return false;
  if (new Set(c.tours.map((t) => t?.id)).size !== c.tours.length) return false;
  return c.tours.every(
    (t) =>
      t &&
      /^[a-z0-9-]{1,64}$/.test(t.id) &&
      typeof t.visible === 'boolean' &&
      validText(t.name, 90) &&
      validText(t.place, 90) &&
      validText(t.kind, 45) &&
      ['India', 'International'].includes(t.region) &&
      validText(t.intro, 400) &&
      (!t.level || ['Easy', 'Moderate', 'Challenging'].includes(t.level)) &&
      Number.isInteger(t.days) &&
      t.days >= 2 &&
      t.days <= 120 &&
      photo(t.photo) &&
      (!t.extra || photo(t.extra)) &&
      (!t.hero || (photo(t.hero) && validText(t.headline, 30) && validText(t.location, 65))) &&
      Array.isArray(t.plan) &&
      t.plan.length <= t.days &&
      t.plan.every((d) => validText(d, 650)),
  );
}
const validDate = (s) =>
  !s ||
  (/^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s);
async function readBody(req, limit) {
  if (!req.headers.get('content-type')?.includes('application/json')) return null;
  if (Number(req.headers.get('content-length')) > limit) return null;
  const raw = await req.text();
  if (raw.length > limit) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
async function enquire(req, db) {
  const b = await readBody(req, 8000);
  if (
    !b ||
    !validText(b.name, 90) ||
    !validText(b.destination, 135) ||
    !validPhone(b.phone) ||
    !validEmail(b.email)
  )
    return error('Please enter your name, destination, phone number and email.');
  if (!Number.isInteger(+b.people) || +b.people < 1 || +b.people > 1000)
    return error('Please check the number of travellers.');
  const customer = {};
  for (const k of [
    'name',
    'city',
    'phone',
    'email',
    'destination',
    'start',
    'end',
    'people',
    'type',
    'notes',
  ]) {
    const value = String(b[k] ?? '').trim();
    if (value.length > (k === 'notes' ? 1500 : 150)) return error('Please shorten your message.');
    customer[k] = value;
  }
  if (
    !validDate(customer.start) ||
    !validDate(customer.end) ||
    (customer.start && customer.end && customer.end < customer.start)
  )
    return error('Please check the dates.');
  await db
    .prepare('INSERT INTO enquiries(id,added,customer) VALUES (?,?,?)')
    .bind(crypto.randomUUID(), Date.now(), JSON.stringify(customer))
    .run();
  return json({ ok: true }, 201);
}
async function handle(req, env) {
  const url = new URL(req.url),
    path = url.pathname,
    method = req.method,
    db = env.DB;
  if (path.startsWith('/media/') && method === 'GET') {
    if (!photo(path)) return error('Not found', 404);
    const object = await env.BUCKET.get(path.slice(7));
    return object
      ? new Response(object.body, {
          headers: {
            'Content-Type': 'image/webp',
            'X-Content-Type-Options': 'nosniff',
            'Cache-Control': 'public,max-age=31536000,immutable',
          },
        })
      : error('Not found', 404);
  }
  if (!path.startsWith('/api/'))
    return env.ASSETS ? env.ASSETS.fetch(req) : new Response('Not found', { status: 404 });
  if (
    method !== 'GET' &&
    (req.headers.get('origin') !== url.origin || req.headers.get('sec-fetch-site') === 'cross-site')
  )
    return error('Invalid request origin', 403);
  if (method === 'GET' && path === '/api/content') {
    const row = await db.prepare('SELECT content FROM portal WHERE id=1').first();
    if (!row?.content) return json({ content: null });
    const c = JSON.parse(row.content);
    return json({ content: { ...c, tours: c.tours.filter((t) => t.visible) } });
  }
  if (method === 'POST' && path === '/api/enquiries') return enquire(req, db);
  if (!path.startsWith('/api/admin')) return error('Not found', 404);
  const user = req.headers.get('oai-authenticated-user-id');
  if (!user) return error('Sign in to access the travel desk.', 401);
  // Activate only while the deployed site has its owner-only audience.
  // A single primary key ensures two sign-ins can never both claim ownership.
  if (
    path === '/api/admin/activate' &&
    method === 'POST' &&
    req.headers.get('x-portal-action') === 'activate'
  ) {
    await db.prepare('INSERT OR IGNORE INTO portal(id,owner) VALUES(1,?)').bind(user).run();
  }
  const portal = await db.prepare('SELECT * FROM portal WHERE id=1').first();
  if (!portal)
    return path === '/api/admin' && method === 'GET'
      ? json({ activate: true })
      : error('Activate your travel desk first.', 403);
  if (user !== portal.owner)
    return error('Only the registered travel desk owner can open this portal.', 403);
  if (path === '/api/admin/activate' && method === 'POST') return json({ ok: true });
  if (path === '/api/admin' && method === 'GET') {
    const rows = await db.prepare('SELECT * FROM enquiries ORDER BY added DESC').all();
    return json({
      content: portal.content ? JSON.parse(portal.content) : null,
      revision: portal.revision,
      enquiries: rows.results.map((r) => ({ ...r, customer: JSON.parse(r.customer) })),
    });
  }
  if (path === '/api/admin/content' && method === 'PUT') {
    const data = await readBody(req, 700000);
    if (!data || !validContent(data.content))
      return error('Check the required details and photos. Keep at least one regular holiday visible.');
    const r = await db
      .prepare('UPDATE portal SET content=?,revision=revision+1 WHERE id=1 AND revision=? AND owner=?')
      .bind(JSON.stringify(data.content), data.revision, user)
      .run();
    return r.meta.changes
      ? json({ revision: data.revision + 1 })
      : error('Another window saved changes. Reload the portal before editing again.', 409);
  }
  if (path === '/api/admin/photos' && method === 'POST') {
    if (req.headers.get('content-type') !== 'image/webp' || +req.headers.get('content-length') > 3000000)
      return error('Choose a smaller photo.');
    const bytes = await req.arrayBuffer();
    const h = String.fromCharCode(...new Uint8Array(bytes, 0, Math.min(16, bytes.byteLength)));
    if (bytes.byteLength > 3000000 || !h.startsWith('RIFF') || !h.slice(8).startsWith('WEBPVP8'))
      return error('Please upload a valid photo.');
    const key = crypto.randomUUID() + '.webp';
    await env.BUCKET.put(key, bytes, { httpMetadata: { contentType: 'image/webp' } });
    return json({ path: '/media/' + key }, 201);
  }
  if (path === '/api/admin/enquiry' && method === 'PATCH') {
    const v = await readBody(req, 1024);
    if (!v || !['New', 'Contacted', 'Quoted', 'Closed'].includes(v.status) || !validText(v.id, 60))
      return error('Invalid enquiry status.');
    const r = await db.prepare('UPDATE enquiries SET status=? WHERE id=?').bind(v.status, v.id).run();
    return r.meta.changes ? json({ ok: true }) : error('Enquiry not found', 404);
  }
  return error('Not found', 404);
}
export default {
  async fetch(request, env) {
    try {
      return await handle(request, env);
    } catch (e) {
      console.error('Travel API failed', e?.name);
      return error('Could not save or load the requested information. Please try again.', 500);
    }
  },
};
