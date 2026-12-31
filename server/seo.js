import { imagePath, photos } from '../app/content.js';
import { pagePath, pageSections } from '../app/pages.js';
import { duration, liveOffer, tourPath } from '../app/site/helpers.js';

const brand = 'Impresario Tours & Travels';
export const siteOrigin = (env, url) => {
  try {
    return new URL(env.SITE_URL).origin;
  } catch {
    return url.origin;
  }
};
const cut = (s, n) => {
  const t = s.replace(/\s+/g, ' ').trim();
  return t.length <= n ? t : t.slice(0, n - 1).replace(/\s+\S*$/, '') + '…';
};
// Share previews need JPEG: several apps ignore WebP. Bundled photos have a JPEG copy in /og/.
const shareImage = (key) => (photos.includes(key) ? '/og/' + key + '.jpg' : imagePath(key));

const crumbs = (origin, items) => ({
  '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: origin + path })),
});
const faqPage = (faqs) =>
  faqs?.length && {
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  };
// No aggregateRating here on purpose: the Google rating belongs to Google's listing, and marking it
// up as the site's own would break search engines' review rules.
const agency = (origin, info) => ({
  '@type': 'TravelAgency',
  '@id': origin + '/#agency',
  name: brand,
  url: origin + '/',
  logo: origin + '/icon.png',
  image: origin + '/og/railay.jpg',
  telephone: info.phone,
  email: info.email,
  address: { '@type': 'PostalAddress', streetAddress: info.address, addressLocality: 'Chennai', addressRegion: 'Tamil Nadu', addressCountry: 'IN' },
  sameAs: [info.facebook, info.instagram, info.youtube].filter(Boolean),
});

export function describe({ route, content, today, origin }) {
  const { info } = content;
  const base = (title, description, path, image, graph = [], extra = {}) => ({
    title: title.includes('Impresario') ? title : title + ' | ' + brand,
    description: cut(description, 170),
    path,
    image,
    graph: graph.filter(Boolean),
    ...extra,
  });
  if (route.page === 'home')
    return base(
      brand + ' | Holidays & Adventure Tours from Chennai',
      'Holidays across India and overseas, from Himalayan hikes to the Andaman coast. Plan your own itinerary with our Chennai travel team.',
      '/', 'railay',
      [agency(origin, info), { '@type': 'WebSite', name: brand, url: origin + '/' }, faqPage(content.faqs)],
    );
  if (route.page === 'destinations')
    return base('All Destinations', 'Browse holidays in India and abroad. Each trip can be tailored to your dates, group and pace.', '/destinations/', 'krabi', [crumbs(origin, [['Home', '/'], ['Destinations', '/destinations/']])]);
  if (route.page === 'adventure')
    return base('Adventure Tours', 'Hiking, trekking, rafting, diving and kayaking itineraries, planned with our Chennai travel team.', '/adventure-tours/', 'hikers', [crumbs(origin, [['Home', '/'], ['Adventure Tours', '/adventure-tours/']])]);
  if (route.page === 'tour') {
    const t = content.tours.find((x) => x.id === route.id);
    const path = tourPath(t), offer = liveOffer(t, today);
    const image = t.shareImage || t.photo;
    return base(
      t.seoTitle || t.name + ' tour, ' + duration(t),
      t.seoDescription || t.intro + ' ' + duration(t) + '. Tailored to your dates by our Chennai team.',
      path, image,
      [
        {
          '@type': 'TouristTrip',
          name: t.name,
          description: t.intro,
          url: origin + path,
          image: origin + shareImage(image),
          touristType: t.kind,
          provider: agency(origin, info),
          ...(t.plan.length && {
            itinerary: { '@type': 'ItemList', itemListElement: t.plan.map((d, i) => ({ '@type': 'ListItem', position: i + 1, name: 'Day ' + (i + 1), description: d })) },
          }),
          ...(t.price && { offers: { '@type': 'Offer', price: offer?.price || t.price, priceCurrency: 'INR', url: origin + path } }),
        },
        crumbs(origin, [['Home', '/'], t.level ? ['Adventure Tours', '/adventure-tours/'] : ['Destinations', '/destinations/'], [t.name, path]]),
        faqPage([...(t.faqs || []), ...(content.faqs || [])]),
      ],
    );
  }
  if (route.page === 'page') {
    const p = content.pages.find((x) => x.id === route.id);
    return base(p.seoTitle || p.title, p.seoDescription || p.intro, pagePath(p), p.shareImage || p.photo, [crumbs(origin, [['Home', '/'], [pageSections[p.section], '/' + p.section + '/'], [p.title, pagePath(p)]]), faqPage(p.faqs)]);
  }
  if (route.page === 'section')
    return base(pageSections[route.section], route.section === 'from-chennai' ? 'Weekend trips, hill stations, islands and holidays abroad for travellers starting in Chennai.' : 'Trip ideas and planning notes from our Chennai travel team.', '/' + route.section + '/', 'railay', [crumbs(origin, [['Home', '/'], [pageSections[route.section], '/' + route.section + '/']])]);
  if (route.page === 'privacy') return base('Privacy', 'What this website collects, why, and how to ask us to change or delete it.', '/privacy/', 'railay');
  if (route.page === 'policy') {
    const p = content.policies.find((x) => x.id === route.id);
    return base(p.title, p.body, '/policies/' + p.slug + '/', 'railay');
  }
  if (route.page === 'planner') return base('AI trip planner', 'Draft a trip from your days, group, budget and interests. Our Chennai team checks and confirms every plan.', '/plan/', 'valley');
  return base(route.title || 'Page not found', 'This page isn’t available.', null, 'railay', [], { noindex: true });
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const safeJson = (v) => JSON.stringify(v).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, '');
export function headTags(meta, origin) {
  const url = meta.path && origin + meta.path, image = origin + shareImage(meta.image);
  return [
    `<title>${esc(meta.title)}</title>`,
    `<meta name="description" content="${esc(meta.description)}">`,
    meta.noindex || !url ? '<meta name="robots" content="noindex, nofollow">' : `<link rel="canonical" href="${esc(url)}">`,
    ...Object.entries({
      'og:site_name': brand, 'og:type': 'website', 'og:locale': 'en_IN', 'og:title': meta.title,
      'og:description': meta.description, ...(url && { 'og:url': url }), 'og:image': image,
    }).map(([k, v]) => `<meta property="${k}" content="${esc(v)}">`),
    '<meta name="twitter:card" content="summary_large_image">',
    meta.graph?.length ? `<script type="application/ld+json">${safeJson({ '@context': 'https://schema.org', '@graph': meta.graph })}</script>` : '',
  ].join('');
}

export function sitemap(content, origin, features) {
  const paths = [
    '/', '/destinations/', '/adventure-tours/',
    ...content.tours.map(tourPath),
    ...Object.keys(pageSections).filter((s) => content.pages.some((p) => p.section === s)).map((s) => '/' + s + '/'),
    ...content.pages.map(pagePath),
    ...content.policies.map((p) => '/policies/' + p.slug + '/'),
    ...(features.planner ? ['/plan/'] : []),
    '/privacy/',
  ];
  return '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    paths.map((p) => '<url><loc>' + esc(origin + p) + '</loc></url>').join('') + '</urlset>';
}
export const robots = (origin) =>
  ['User-agent: *', 'Disallow: /admin/', 'Disallow: /api/', '', 'Sitemap: ' + origin + '/sitemap.xml', ''].join('\n');
