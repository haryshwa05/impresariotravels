export const duration = (t) => t.days + ' days / ' + (t.days - 1) + ' nights';
export const tel = (p) => 'tel:' + p.replace(/[^\d+]/g, '');
export const tourPath = (t) => '/tours/' + t.id + '/';
// Formatted by hand, not with Intl, so the server and every browser print exactly the same text.
export function money(n) {
  const s = String(Math.round(Number(n) || 0));
  return '₹' + (s.length > 3 ? s.slice(0, -3).replace(/\B(?=(\d{2})+$)/g, ',') + ',' + s.slice(-3) : s);
}

// Override the original catalogue artwork only on the homepage. Respect edits in the portal.
const homeArt = {
  manali: { hero: 'manali', photo: 'valley' },
  dubai: { hero: 'dubai', photo: 'dubai' },
};
export function homeImage(t, field) {
  return t[field] && homeArt[t.id]?.[field] === t[field] ? 'home-' + t.id : t[field];
}

// Dates are compared as YYYY-MM-DD strings in India time. An empty limit never expires.
export const inWindow = (x, today) => (!x.from || x.from <= today) && (!x.until || x.until >= today);
export const liveOffer = (t, today) => (t.offer?.text && inWindow(t.offer, today) ? t.offer : null);
export function priceText(t, today) {
  const offer = liveOffer(t, today);
  if (!t.price) return 'Price on request';
  return 'From ' + money(offer?.price || t.price) + ' per person';
}

export function waLink(number, text) {
  const digits = number.replace(/\D/g, '');
  return 'https://wa.me/' + (digits.length === 10 ? '91' + digits : digits) + (text ? '?text=' + encodeURIComponent(text) : '');
}
export const whatsapp = (info, tour) =>
  waLink(
    info.whatsapp,
    tour
      ? 'Hello Impresario, I’d like to know more about the ' + tour.name + ' trip (' + tour.days + ' days).'
      : 'Hello Impresario, I’d like help planning a trip.',
  );

const months = 'January February March April May June July August September October November December'.split(' ');
export function longDate(d) {
  const [y, m, day] = d.split('-').map(Number);
  return day + ' ' + months[m - 1] + ' ' + y;
}
export const indiaToday = () => new Date(Date.now() + 19800000).toISOString().slice(0, 10);
export const photosOf = (t) => [...new Set([t.photo, t.extra, ...(t.gallery || [])].filter(Boolean))];

export function similar(tour, tours) {
  const score = (t) =>
    (t.place === tour.place ? 3 : 0) +
    (t.kind === tour.kind ? 3 : 0) +
    (t.region === tour.region ? 1 : 0) +
    (!!t.level === !!tour.level ? 1 : 0) +
    (t.suits || []).filter((s) => tour.suits?.includes(s)).length;
  return tours
    .filter((t) => t.id !== tour.id)
    .map((t) => [score(t), t])
    .sort((a, b) => b[0] - a[0])
    .slice(0, 3)
    .map(([, t]) => t);
}
