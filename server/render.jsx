import { renderToString } from 'react-dom/server';
import shell from 'virtual:shell';
import Site from '../app/site/Site.jsx';
import { regions } from '../app/content.js';
import { pageSections } from '../app/pages.js';
import { describe, headTags, safeJson } from './seo.js';

// Turns a public address into { route } or { redirect }. Anything not published resolves to a 404.
export function resolve(url, content, features) {
  const path = url.pathname;
  const parts = path.split('/').filter(Boolean);
  if (path === '/') {
    const old = url.searchParams.get('tour'); // links shared from the previous version
    if (old && content.tours.some((t) => t.id === old)) return { redirect: '/tours/' + old + '/' };
    return { route: { page: 'home' } };
  }
  const known = () => {
    const [a, b, c] = parts;
    if (c) return null;
    if (a === 'destinations' && !b) {
      const region = url.searchParams.get('region');
      return { page: 'destinations', ...(regions.includes(region) && { region }) };
    }
    if (a === 'adventure-tours' && !b) return { page: 'adventure' };
    if (a === 'privacy' && !b) return { page: 'privacy' };
    if (a === 'plan' && !b && features.planner) return { page: 'planner' };
    if (a === 'tours' && b && content.tours.some((t) => t.id === b)) return { page: 'tour', id: b };
    if (a === 'policies' && b) {
      const p = content.policies.find((x) => x.slug === b);
      return p && { page: 'policy', id: p.id };
    }
    if (Object.hasOwn(pageSections, a || '')) {
      const list = content.pages.filter((p) => p.section === a);
      if (!b) return list.length ? { page: 'section', section: a } : null;
      const p = list.find((x) => x.slug === b);
      return p && { page: 'page', id: p.id };
    }
    return null;
  };
  if (parts[0] === 'tours' && parts.length === 1) return { redirect: '/destinations/' };
  const route = known();
  if (!route) return { route: { page: 'missing' }, status: 404 };
  if (!path.endsWith('/')) return { redirect: path + '/' + url.search };
  return { route };
}

// Other tours only need their card details, which keeps each page small.
const cardOnly = ({ plan, faqs, hotels, departures, inclusions, exclusions, gallery, stops, priceNote, seoTitle, seoDescription, shareImage, ...t }) => t;
export function pageContent(content, route) {
  const c = {
    ...content,
    tours: content.tours.map((t) => (route.page === 'tour' && t.id === route.id ? t : cardOnly(t))),
    pages: content.pages.map((p) => (route.page === 'page' && p.id === route.id ? p : { ...p, body: '', faqs: [] })),
    policies: content.policies.map((p) => (route.page === 'policy' && p.id === route.id ? p : { ...p, body: '' })),
  };
  if (route.page !== 'home') Object.assign(c, { reviews: [], team: [], tripPhotos: [], accreditations: [], offers: [] });
  return c;
}

const [before, rest] = shell.split('<div id="site">');
const after = rest.slice(rest.indexOf('<div id="site-end"'));
const [headStart, headEnd] = before.split('</head>');

export function renderPage({ route, content, today, features, origin, private: extra, noindex }) {
  const boot = { route, content: pageContent(content, route), today, features, ...(extra && { extra }) };
  const meta = describe({ route, content, today, origin });
  if (noindex) meta.noindex = true;
  let html = renderToString(<Site boot={boot} />);
  // React puts image preloads first. They belong in <head>, or hydration would trip over them.
  let preload = '';
  html = html.replace(/^(?:<link rel="preload"[^>]*>)+/, (tags) => ((preload = tags), ''));
  return (
    headStart + headTags(meta, origin) + preload +
    `<script type="application/json" id="boot">${safeJson(boot)}</script></head>` + headEnd +
    `<div id="site">${html}</div>` + after
  );
}
