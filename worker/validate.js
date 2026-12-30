import { inWindow } from '../app/site/helpers.js';
export const validText = (s, n) => typeof s === 'string' && s.trim().length > 0 && s.length <= n;
export const optText = (s, n) => s === undefined || s === null || (typeof s === 'string' && s.length <= n);
export const validEmail = (s) => validText(s, 150) && /^[^\s@<>"',;:]+@[^\s@<>"',;:]+\.[^\s@<>"',;:]+$/.test(s);
export const validPhone = (s) =>
  validText(s, 24) && /^[+0-9() -]+$/.test(s) && s.replace(/\D/g, '').length >= 7;
export const photo = (s) =>
  typeof s === 'string' && /^(?:[a-z0-9-]{2,42}|\/media\/[0-9a-f-]{36}\.webp)$/.test(s);
export const video = (s) => typeof s === 'string' && /^\/media\/[0-9a-f-]{36}\.mp4$/.test(s);
export const validDate = (s) =>
  !s ||
  (typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s);
const slug = (s) => typeof s === 'string' && /^[a-z0-9-]{1,64}$/.test(s);
// Only https links to a real host. This also rules out javascript: and data: URLs.
export const webLink = (s) => {
  if (typeof s !== 'string' || s.length > 500 || !/^https:\/\//i.test(s)) return false;
  try {
    return new URL(s).hostname.includes('.');
  } catch {
    return false;
  }
};
const siteLink = (s) => webLink(s) || (typeof s === 'string' && /^\/(?![/\\])[\w\-/?=#&.]{0,200}$/.test(s));
const amount = (n) => Number.isSafeInteger(n) && n > 0 && n <= 100000000;
const opt = (v, check) => v === undefined || v === null || v === '' || check(v);
// Every collection is optional, because content saved before it existed must stay valid.
const list = (v, max, check) => v === undefined || (Array.isArray(v) && v.length <= max && v.every((x) => x && check(x)));
const uniqueBy = (v, key) => !v || new Set(v.map(key)).size === v.length;
const faqs = (v, max) => list(v, max, (f) => validText(f.q, 200) && validText(f.a, 1500));
const lines = (v, max, n = 200) => list(v, max, (s) => validText(s, n));
const dated = (x) => validDate(x.from) && validDate(x.until) && (!x.from || !x.until || x.from <= x.until);
const seo = (x) => optText(x.seoTitle, 90) && optText(x.seoDescription, 220) && opt(x.shareImage, photo);

export const sectionIds = [
  'tours', 'offers', 'adventure', 'ideas', 'services', 'reviews', 'tripPhotos', 'team', 'accreditations', 'about', 'faqs',
];
export const audiences = ['honeymoon', 'family', 'school', 'corporate'];

export function tourProblem(t) {
  if (!t || typeof t !== 'object') return 'This tour could not be read.';
  const checks = [
    [slug(t.id), 'The tour address is not valid.'],
    [typeof t.visible === 'boolean', 'Choose whether the tour is visible.'],
    [validText(t.name, 90) && validText(t.place, 90) && validText(t.kind, 45), 'Add the tour name, destination and type.'],
    [['India', 'International'].includes(t.region), 'Choose a region.'],
    [validText(t.intro, 400), 'Add an introduction of up to 400 characters.'],
    [!t.level || ['Easy', 'Moderate', 'Challenging'].includes(t.level), 'Choose a difficulty.'],
    [Number.isInteger(t.days) && t.days >= 2 && t.days <= 120, 'Check the number of days.'],
    [photo(t.photo) && opt(t.extra, photo), 'Check the tour photos.'],
    [!t.hero || (photo(t.hero) && validText(t.headline, 30) && validText(t.location, 65)), 'Complete the slideshow details.'],
    [opt(t.video, video), 'Upload the slideshow video again.'],
    [Array.isArray(t.plan) && t.plan.length <= t.days && t.plan.every((d) => validText(d, 650)), 'Check the itinerary: one entry per day, no more days than the trip.'],
    [opt(t.price, amount) && optText(t.priceNote, 200), 'Enter the price as a whole number of rupees.'],
    [t.offer === undefined || t.offer === null ||
      (optText(t.offer.text, 60) && opt(t.offer.price, amount) && dated(t.offer) && (!t.offer.price || (!!t.price && t.offer.price < t.price))),
      'Check the offer. An offer price must be lower than the normal price.'],
    [lines(t.inclusions, 40) && lines(t.exclusions, 40), 'Shorten the inclusions or exclusions.'],
    [list(t.hotels, 20, (h) => validText(h.name, 120) && optText(h.place, 90) && optText(h.note, 200)), 'Each hotel needs a name.'],
    [list(t.departures, 100, (d) => d.date && validDate(d.date) && optText(d.note, 120)), 'Check the departure dates.'],
    [faqs(t.faqs, 20), 'Each question needs an answer.'],
    [list(t.gallery, 40, photo), 'Check the gallery photos.'],
    [list(t.stops, 25, (s) => validText(s.name, 60) && Number.isFinite(s.lat) && Math.abs(s.lat) <= 85 && Number.isFinite(s.lng) && Math.abs(s.lng) <= 180), 'Each map stop needs a name, latitude and longitude.'],
    [list(t.suits, 4, (s) => audiences.includes(s)), 'Check who the trip suits.'],
    [seo(t), 'Check the search title, description and share image.'],
  ];
  return checks.find(([ok]) => !ok)?.[1] || null;
}

// Returns null when the content is fine, or a sentence the owner can act on.
export function contentProblem(c) {
  if (!c || !Array.isArray(c.tours) || !Array.isArray(c.services) || !c.info) return 'The content is incomplete.';
  const i = c.info;
  if (!validPhone(i.phone) || !validPhone(i.second) || !validEmail(i.email)) return 'Check the phone numbers and email address.';
  if (!photo(i.aboutPhoto) || !photo(i.adventurePhoto)) return 'Check the About and Adventure photos.';
  if (!['address', 'title', 'about', 'adventureTitle', 'adventureText'].every((k) => validText(i[k], 1600))) return 'Complete the website text.';
  if (!opt(i.whatsapp, (n) => validPhone(n) && n.replace(/\D/g, '').length >= 10)) return 'Enter the WhatsApp number with its country code.';
  if (!['facebook', 'instagram', 'youtube'].every((k) => opt(i[k], webLink))) return 'Social links must start with https://';
  if (!c.services.every((s) => s && validText(s.title, 80) && validText(s.text, 800) && (s.photo === undefined || photo(s.photo)))) return 'Each service needs a title and description.';
  if (!c.tours.length || !c.tours.some((t) => t?.visible && !t.level)) return 'Keep at least one regular holiday visible.';
  for (const t of c.tours) {
    const problem = tourProblem(t);
    if (problem) return (t?.name ? t.name + ': ' : '') + problem;
  }
  if (!uniqueBy(c.tours, (t) => t.id)) return 'Two tours share the same address.';
  const checks = [
    [list(c.pages, 60, (p) => slug(p.id) && slug(p.slug) && ['trips', 'from-chennai', 'guides'].includes(p.section) &&
      validText(p.title, 90) && validText(p.intro, 400) && photo(p.photo) && validText(p.body, 12000) &&
      opt(p.suits, (s) => audiences.includes(s)) && list(p.tours, 24, slug) && faqs(p.faqs, 20) && seo(p) && typeof p.visible === 'boolean') &&
      uniqueBy(c.pages, (p) => p.section + '/' + p.slug) && uniqueBy(c.pages, (p) => p.id), 'Check the guides and landing pages. Each needs a title, introduction, text and its own address.'],
    [!c.google || (opt(c.google.rating, (n) => n >= 1 && n <= 5) && opt(c.google.count, (n) => Number.isInteger(n) && n >= 0) && opt(c.google.url, webLink) && validDate(c.google.asOf)), 'Check the Google rating, count and link.'],
    [list(c.reviews, 60, (r) => validText(r.name, 80) && validText(r.text, 1500) && optText(r.trip, 90) && optText(r.when, 40)), 'Each review needs a name and text.'],
    [list(c.team, 40, (p) => validText(p.name, 80) && validText(p.role, 90) && optText(p.bio, 500) && opt(p.photo, photo)), 'Each team member needs a name and role.'],
    [list(c.accreditations, 20, (a) => validText(a.name, 120) && optText(a.detail, 200) && opt(a.photo, photo)), 'Each accreditation needs a name.'],
    [list(c.tripPhotos, 60, (p) => photo(p.photo) && optText(p.caption, 120)), 'Check the customer trip photos.'],
    [list(c.offers, 12, (o) => validText(o.title, 90) && optText(o.text, 300) && opt(o.photo, photo) && opt(o.link, siteLink) && dated(o)), 'Check the seasonal offers. Links must start with https:// or /'],
    [!c.banner || (optText(c.banner.text, 160) && opt(c.banner.link, siteLink) && dated(c.banner)), 'Check the homepage banner.'],
    [list(c.sections, 20, (s) => sectionIds.includes(s.id) && typeof s.show === 'boolean') && uniqueBy(c.sections, (s) => s.id), 'Check the homepage section order.'],
    [lines(c.categories, 40, 45), 'Shorten the tour types.'],
    [faqs(c.faqs, 30), 'Each question needs an answer.'],
    [list(c.policies, 12, (p) => slug(p.id) && slug(p.slug) && validText(p.title, 90) && validText(p.body, 20000) && typeof p.visible === 'boolean') && uniqueBy(c.policies, (p) => p.slug), 'Each policy needs a title, text and its own address.'],
  ];
  return checks.find(([ok]) => !ok)?.[1] || null;
}

// What the public may see. Hidden or expired items never leave the server.
export function publicContent(c, today) {
  const tours = c.tours.filter((t) => t.visible);
  return {
    ...c,
    tours,
    pages: (c.pages || []).filter((p) => p.visible),
    policies: (c.policies || []).filter((p) => p.visible),
    offers: (c.offers || []).filter((o) => inWindow(o, today)),
    banner: c.banner?.text && inWindow(c.banner, today) ? c.banner : null,
  };
}
