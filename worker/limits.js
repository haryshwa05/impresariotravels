// Counters for spam, login and spend limits. Keys never contain a raw address or phone number.
export async function digest(text) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
// Only Cloudflare's own header is used: x-forwarded-for can be set by the visitor.
// IPv6 visitors usually control a whole /64, so count that instead of the full address.
export function clientAddress(req) {
  const ip = req.headers.get('cf-connecting-ip') || '';
  if (!ip.includes(':')) return ip || 'unknown';
  const [head, tail = ''] = ip.split('::');
  const a = head.split(':').filter(Boolean),
    b = tail.split(':').filter(Boolean);
  if (ip.includes('::')) a.push(...Array(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b);
  return a.slice(0, 4).map((p) => p.toLowerCase().replace(/^0+(?=.)/, '')).join(':') + '::/64';
}
// One statement, so parallel requests cannot slip past the limit. Returns true while within it.
export async function allow(db, name, subject, max, seconds) {
  const now = Date.now();
  const key = name + ':' + (subject ? (await digest(name + '|' + subject)).slice(0, 40) : 'all');
  await db.prepare('DELETE FROM limits WHERE reset<=?').bind(now).run();
  const row = await db
    .prepare(
      'INSERT INTO limits(key,count,reset) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1 RETURNING count',
    )
    .bind(key, now + seconds * 1000)
    .first();
  return row.count <= max;
}
export async function clearLimit(db, name, subject) {
  await db.prepare('DELETE FROM limits WHERE key=?').bind(name + ':' + (await digest(name + '|' + subject)).slice(0, 40)).run();
}
