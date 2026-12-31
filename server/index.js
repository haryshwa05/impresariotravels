import adminPage from 'virtual:admin';
import { indiaToday } from '../app/site/helpers.js';
import { adminRoutes, previewContent } from './admin.js';
import { authRoutes, session } from './auth.js';
import { customerRoutes, privateHeaders, privatePage, tokenPattern, tripDocument } from './desk.js';
import { enquire } from './enquiries.js';
import { error, json } from './http.js';
import { mailReady } from './mail.js';
import { routeMap } from './map.js';
import { draftPlan, plannerReady } from './planner.js';
import { renderPage, resolve } from './render.jsx';
import { robots, siteOrigin, sitemap } from './seo.js';
import { loadContent, recipientFor } from './store.js';
import { photo, publicContent, video } from './validate.js';

const pageHeaders = {
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'public, max-age=0, must-revalidate',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Content-Security-Policy': "frame-ancestors 'self'; object-src 'none'; base-uri 'self'; form-action 'self'",
};

const featuresOf = (env) => ({ email: mailReady(env), planner: plannerReady(env) });

// Rendering is the expensive part, so keep recent pages for this version and day in memory.
const rendered = new Map();
async function publicPage(req, env, url) {
  const loaded = await loadContent(env.DB);
  const today = indiaToday(),
    origin = siteOrigin(env, url),
    content = publicContent(loaded.content, today);
  const features = featuresOf(env);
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

// Shows the owner an unsaved tour exactly as visitors would see it.
async function preview(env, req, url) {
  if (!(await session(req, env.DB))) return new Response(null, { status: 302, headers: { Location: '/admin/' } });
  const today = indiaToday();
  const draft = await previewContent(env.DB, (await loadContent(env.DB)).content, today);
  if (!draft) return new Response(null, { status: 302, headers: { Location: '/admin/' } });
  if (url.pathname.endsWith('.svg'))
    return new Response(routeMap(draft.tour.stops, url.searchParams.has('small')), { headers: { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-store' } });
  const html = renderPage({
    route: { page: 'tour', id: draft.tour.id, preview: true }, content: draft.content, today, features: {}, origin: siteOrigin(env, url), noindex: true,
  });
  return new Response(html, { headers: { ...pageHeaders, 'Cache-Control': 'no-store' } });
}

// A customer's quote or trip. Never kept in the page cache above, and never cacheable elsewhere.
async function customerPage(env, url, [, kind, token, slash]) {
  if (!slash) return new Response(null, { status: 301, headers: { Location: url.pathname + '/', ...privateHeaders } });
  const { state, view } = await privatePage(env, kind, token);
  const today = indiaToday(), { content } = await loadContent(env.DB);
  const html = renderPage({
    route: state === 'missing' ? { page: 'missing' } : { page: kind, title: kind === 'quote' ? 'Your quote' : 'Your trip', ended: state === 'ended' },
    content: publicContent(content, today), today, features: featuresOf(env), origin: siteOrigin(env, url), private: view, noindex: true,
  });
  return new Response(html, { status: { ok: 200, ended: 410, missing: 404 }[state], headers: { ...pageHeaders, ...privateHeaders } });
}

async function media(path, env) {
  if (!env.BUCKET) return error('Not found', 404);
  if (video(path)) {
    // Storage serves the video itself, including the byte ranges Safari asks for.
    const link = await env.BUCKET.link(path.slice(7), 7200);
    return link ? new Response(null, { status: 302, headers: { Location: link, 'Cache-Control': 'private, max-age=3600' } }) : error('Not found', 404);
  }
  // Uploads have a small copy for cards. Photos uploaded before that existed fall back to the original.
  const full = path.replace(/-sm\.webp$/, '.webp');
  if (!photo(full)) return error('Not found', 404);
  const object = (await env.BUCKET.get(path.slice(7))) || (path !== full && (await env.BUCKET.get(full.slice(7))));
  return object
    ? new Response(object.body, {
        headers: {
          'Content-Type': 'image/webp',
          'X-Content-Type-Options': 'nosniff',
          'Cache-Control': 'public,max-age=31536000,s-maxage=31536000,immutable',
        },
      })
    : error('Not found', 404);
}

async function handle(req, env, ctx) {
  const url = new URL(req.url),
    path = url.pathname,
    method = req.method,
    db = env.DB;
  if (!path.startsWith('/api/')) {
    if (method !== 'GET' && method !== 'HEAD') return error('Not found', 404);
    if (path.startsWith('/media/')) return media(path, env);
    if (path === '/admin/') return new Response(adminPage, { headers: { ...pageHeaders, 'Cache-Control': 'no-store' } });
    if (path === '/admin') return new Response(null, { status: 308, headers: { Location: '/admin/' } });
    if (!db && /^\/(?:admin|quote|trip)\//.test(path)) return error('Not found', 404);
    if (path === '/admin/preview/' || path === '/admin/preview-map.svg') return preview(env, req, url);
    const link = path.match(new RegExp('^/(quote|trip)/(' + tokenPattern + ')(/)?$'));
    if (link) return customerPage(env, url, link);
    const doc = path.match(new RegExp('^/trip/(' + tokenPattern + ')/doc/([0-9a-f-]{36})$'));
    if (doc) return tripDocument(env, doc[1], doc[2]);
    return publicPage(req, env, url);
  }
  if (
    method !== 'GET' &&
    (req.headers.get('origin') !== url.origin || req.headers.get('sec-fetch-site') === 'cross-site')
  )
    return error('Invalid request origin', 403);
  if (!db) {
    if (path === '/api/enquiries') return error('Online enquiries aren’t connected yet. Please call or WhatsApp ' + (await loadContent(null)).content.info.phone + '.', 503);
    if (path !== '/api/content') return error('The database isn’t connected yet. See the README.', 503);
  }
  if (method === 'GET' && path === '/api/health') return (await db.prepare('SELECT 1 AS ok').first()) && json({ ok: true });
  if (method === 'GET' && path === '/api/content') {
    const { content } = await loadContent(db);
    return json({ content: publicContent(content, indiaToday()) });
  }
  if (method === 'POST' && path === '/api/enquiries') {
    const { content } = await loadContent(db);
    return enquire(req, env, ctx, { content, recipient: await recipientFor(env, content) });
  }
  if (method === 'POST' && path === '/api/plan') return draftPlan(req, env, publicContent((await loadContent(db)).content, indiaToday()));
  const customer = await customerRoutes(req, env, ctx, path, async () => recipientFor(env, (await loadContent(db)).content));
  if (customer) return customer;
  if (!/^\/api\/admin(?:\/|$)/.test(path)) return error('Not found', 404);
  const open = await authRoutes(req, env, path);
  if (open) return open;
  if (!(await session(req, db))) return error('Sign in to open the travel desk.', 401);
  return adminRoutes(req, env, url);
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
