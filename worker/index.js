import { normalise } from '../app/content.js';
import { indiaToday } from '../app/site/helpers.js';
import { enquire } from './enquiries.js';
import { error, json, readBody } from './http.js';
import { mailReady } from './mail.js';
import { routeMap } from './map.js';
import { renderPage, resolve } from './render.jsx';
import { robots, siteOrigin, sitemap } from './seo.js';
import { contentProblem, photo, publicContent, validText, video } from './validate.js';

const pageHeaders = {
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'public, max-age=0, must-revalidate',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Content-Security-Policy': "frame-ancestors 'self'; object-src 'none'; base-uri 'self'; form-action 'self'",
};
const recipientFor = (env, content) => env.ALERT_TO || content.info.email;

async function loadContent(db) {
  const row = await db.prepare('SELECT content FROM portal WHERE id=1').first();
  // Fingerprint the text itself: a restored backup can reuse an old revision number.
  let print = 7;
  const raw = row?.content || '';
  for (let i = 0; i < raw.length; i++) print = Math.imul(print, 31) + raw.charCodeAt(i) | 0;
  return { content: normalise(raw ? JSON.parse(raw) : null), version: raw.length + '.' + print };
}

// Rendering is the expensive part, so keep recent pages for this version and day in memory.
const rendered = new Map();
async function publicPage(req, env, url) {
  const loaded = await loadContent(env.DB);
  const today = indiaToday(),
    origin = siteOrigin(env, url),
    content = publicContent(loaded.content, today);
  const features = { email: mailReady(env) };
  const text = (body, type) => new Response(body, { headers: { 'Content-Type': type, 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' } });
  if (url.pathname === '/robots.txt') return text(robots(origin), 'text/plain; charset=utf-8');
  if (url.pathname === '/sitemap.xml') return text(sitemap(content, origin, features), 'application/xml; charset=utf-8');
  const map = url.pathname.match(/^\/maps\/([a-z0-9-]{1,64})\.svg$/);
  if (map) {
    const tour = content.tours.find((t) => t.id === map[1]);
    return tour?.stops.length ? text(routeMap(tour.stops, url.searchParams.has('small')), 'image/svg+xml') : new Response('Not found', { status: 404 });
  }
  const { route, redirect, status = 200 } = resolve(url, content, features);
  if (redirect) return new Response(null, { status: 301, headers: { Location: redirect, 'Cache-Control': 'no-cache' } });
  const key = [loaded.version, today, origin, JSON.stringify(features), JSON.stringify(route)].join('|');
  let html = rendered.get(key);
  if (!html) {
    html = renderPage({ route, content, today, features, origin });
    if (rendered.size > 60) rendered.clear();
    rendered.set(key, html);
  }
  return new Response(html, { status, headers: pageHeaders });
}

// Safari will not play a video unless the server answers byte-range requests.
async function movie(req, key, env) {
  const info = await env.BUCKET.head(key);
  if (!info) return error('Not found', 404);
  const headers = { 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'public,max-age=31536000,immutable' };
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') || '');
  if (!m || (!m[1] && !m[2])) {
    const whole = await env.BUCKET.get(key);
    return new Response(whole.body, { headers: { ...headers, 'Content-Length': String(info.size) } });
  }
  const start = m[1] ? +m[1] : Math.max(0, info.size - +m[2]);
  const end = m[1] && m[2] ? Math.min(+m[2], info.size - 1) : info.size - 1;
  if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + info.size } });
  const part = await env.BUCKET.get(key, { range: { offset: start, length: end - start + 1 } });
  return new Response(part.body, {
    status: 206,
    headers: { ...headers, 'Content-Range': `bytes ${start}-${end}/${info.size}`, 'Content-Length': String(end - start + 1) },
  });
}
async function media(req, path, env) {
  if (video(path)) return movie(req, path.slice(7), env);
  // Uploads have a small copy for cards. Photos uploaded before that existed fall back to the original.
  const full = path.replace(/-sm\.webp$/, '.webp');
  if (!photo(full)) return error('Not found', 404);
  const object = (await env.BUCKET.get(path.slice(7))) || (path !== full && (await env.BUCKET.get(full.slice(7))));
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

const isAsset = (path) => /^\/(?:_next|images|og|admin)(?:\/|$)/.test(path) || /\.(?!xml$|svg$|txt$)[a-z0-9]{2,8}$/i.test(path);
async function handle(req, env, ctx) {
  const url = new URL(req.url),
    path = url.pathname,
    method = req.method,
    db = env.DB;
  if (!path.startsWith('/api/')) {
    if (method !== 'GET' && method !== 'HEAD') return error('Not found', 404);
    if (path.startsWith('/media/')) return media(req, path, env);
    if (isAsset(path) && env.ASSETS) {
      const res = await env.ASSETS.fetch(req);
      if (res.status !== 404) {
        if (!path.startsWith('/admin')) return res;
        const page = new Response(res.body, res);
        for (const [k, v] of Object.entries(pageHeaders)) if (k !== 'Content-Type') page.headers.set(k, v);
        page.headers.set('Cache-Control', 'no-store');
        return page;
      }
    }
    return publicPage(req, env, url);
  }
  if (
    method !== 'GET' &&
    (req.headers.get('origin') !== url.origin || req.headers.get('sec-fetch-site') === 'cross-site')
  )
    return error('Invalid request origin', 403);
  if (method === 'GET' && path === '/api/content') {
    const { content } = await loadContent(db);
    return json({ content: publicContent(content, indiaToday()) });
  }
  if (method === 'POST' && path === '/api/enquiries') {
    const { content } = await loadContent(db);
    return enquire(req, env, ctx, { content, recipient: recipientFor(env, content) });
  }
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
      mail: mailReady(env),
      recipient: recipientFor(env, normalise(portal.content ? JSON.parse(portal.content) : null)),
      content: portal.content ? JSON.parse(portal.content) : null,
      revision: portal.revision,
      enquiries: rows.results.map((r) => ({ ...r, customer: JSON.parse(r.customer) })),
    });
  }
  if (path === '/api/admin/content' && method === 'PUT') {
    const data = await readBody(req, 700000);
    const problem = data ? contentProblem(data.content) : 'The content could not be read.';
    if (problem) return error(problem);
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
    if (!v || !['New', 'Contacted', 'Quoted', 'Closed', 'Spam'].includes(v.status) || !validText(v.id, 60))
      return error('Invalid enquiry status.');
    const r = await db.prepare('UPDATE enquiries SET status=? WHERE id=?').bind(v.status, v.id).run();
    return r.meta.changes ? json({ ok: true }) : error('Enquiry not found', 404);
  }
  return error('Not found', 404);
}
export default {
  async fetch(request, env, ctx) {
    try {
      return await handle(request, env, ctx);
    } catch (e) {
      console.error('Travel site failed', e?.name, e?.message);
      return error('Could not save or load the requested information. Please try again.', 500);
    }
  },
};
