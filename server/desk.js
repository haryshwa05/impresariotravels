// Quotes and customer trip pages. Both are private to whoever holds the link: a 256-bit random
// token that is never listed, indexed or cached.
import { indiaToday } from '../app/site/helpers.js';
import { error, json, readBody } from './http.js';
import { allow, clientAddress } from './limits.js';
import { sendMail } from './mail.js';
import { confirmDeposit, paymentFor, provider, startDeposit } from './payments.js';
import { lines, list, opt, optText, photo, validDate, validPhone, validText } from './validate.js';

const newToken = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
export const tokenPattern = '[A-Za-z0-9_-]{43}';
const whole = (n) => Number.isSafeInteger(n) && Math.abs(n) <= 100000000;
export const totalOf = (q) => q.items.reduce((sum, i) => sum + i.amount, 0);
const people = (n) => Number.isInteger(n) && n >= 1 && n <= 1000;

function quoteProblem(q) {
  if (!q || typeof q !== 'object') return 'This quote could not be read.';
  const checks = [
    [validText(q.title, 120) && validText(q.customer, 90), 'Add the trip title and customer name.'],
    [optText(q.intro, 800) && optText(q.terms, 4000), 'Shorten the introduction or terms.'],
    [validDate(q.start) && opt(q.travellers, people), 'Check the start date and number of travellers.'],
    [opt(q.photo, photo), 'Check the photo.'],
    [lines(q.days, 60, 650), 'Shorten the itinerary.'],
    [lines(q.inclusions, 40) && lines(q.exclusions, 40), 'Shorten the inclusions or exclusions.'],
    [Array.isArray(q.items) && q.items.length > 0 && list(q.items, 30, (i) => validText(i.label, 120) && whole(i.amount) && i.amount !== 0), 'Add at least one price line, in whole rupees.'],
    [Array.isArray(q.items) && q.items.length > 0 && whole(totalOf(q)) && totalOf(q) > 0, 'The total must be more than zero.'],
    [opt(q.deposit, (n) => whole(n) && n > 0 && n <= totalOf(q)), 'The deposit can’t be more than the total.'],
  ];
  return checks.find(([ok]) => !ok)?.[1] || null;
}
function tripProblem(t) {
  if (!t || typeof t !== 'object') return 'This trip could not be read.';
  const checks = [
    [validText(t.title, 120) && validText(t.customer, 90), 'Add the trip title and customer name.'],
    [validDate(t.start) && validDate(t.end) && (!t.start || !t.end || t.start <= t.end), 'Check the trip dates.'],
    [opt(t.photo, photo) && optText(t.intro, 800) && optText(t.notes, 4000), 'Shorten the notes, or check the photo.'],
    [list(t.days, 90, (d) => validDate(d.date) && validText(d.title, 120) && optText(d.text, 1200)), 'Each day needs a title.'],
    [list(t.contacts, 15, (c) => validText(c.name, 90) && validPhone(c.phone)), 'Each contact needs a name and phone number.'],
  ];
  return checks.find(([ok]) => !ok)?.[1] || null;
}
const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o[k] !== undefined && o[k] !== null && o[k] !== '').map((k) => [k, o[k]]));
const kinds = {
  quote: { table: 'quotes', check: quoteProblem, keys: ['title', 'customer', 'intro', 'terms', 'start', 'travellers', 'photo', 'days', 'inclusions', 'exclusions', 'items', 'deposit'] },
  trip: { table: 'trips', check: tripProblem, keys: ['title', 'customer', 'intro', 'notes', 'start', 'end', 'photo', 'days', 'contacts'] },
};
const byToken = (db, kind, token) => db.prepare('SELECT * FROM ' + kinds[kind].table + ' WHERE token=?').bind(token).first();
const docsFor = async (db, trip) => (await db.prepare('SELECT id,name,type,size FROM documents WHERE trip=? ORDER BY added').bind(trip).all()).results;

// What the customer's page receives. Internal ids and the linked enquiry stay on the server.
async function customerView(env, kind, token) {
  const row = await byToken(env.DB, kind, token);
  if (!row) return { state: 'missing' };
  const today = indiaToday(), late = row.expires < today;
  if (row.revoked || (kind === 'trip' && late)) return { state: 'ended' };
  const data = JSON.parse(row.data);
  if (kind === 'trip') return { state: 'ok', row, view: { ...data, updated: row.updated, expires: row.expires, documents: await docsFor(env.DB, row.id) } };
  const pay = provider(env), payment = await paymentFor(env.DB, row.id);
  return {
    state: 'ok',
    row,
    view: {
      ...data, total: totalOf(data), version: row.version, expires: row.expires, late: late && !row.approved,
      approved: row.approved, approver: row.approver, canPay: !!(pay && row.approved && data.deposit), testMode: !!pay && !pay.live, payment: payment?.status || '',
    },
  };
}
export const privatePage = (env, kind, token) => customerView(env, kind, token);

const documentTypes = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
export async function tripDocument(env, token, id) {
  const { state, row } = await customerView(env, 'trip', token);
  const doc = state === 'ok' && (await env.DB.prepare('SELECT * FROM documents WHERE id=? AND trip=?').bind(id, row.id).first());
  // The storage link lasts a minute, just long enough to start the download.
  const file = doc && (await env.BUCKET.link('private/' + row.id + '/' + doc.id, 60, doc.name));
  if (!file) return error('This document isn’t available.', 404);
  return new Response(null, { status: 302, headers: { Location: file, ...privateHeaders } });
}
export const privateHeaders = {
  'Cache-Control': 'private, no-store',
  'Referrer-Policy': 'no-referrer', // so the link is never passed to WhatsApp, Maps or other sites
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'X-Content-Type-Options': 'nosniff',
};

// Customer actions: /api/quote/<token>[/approve|/deposit|/deposit/confirm] and /api/trip/<token>
export async function customerRoutes(req, env, ctx, path, recipient) {
  const m = path.match(new RegExp('^/api/(quote|trip)/(' + tokenPattern + ')(/[a-z/]+)?$'));
  if (!m) return null;
  const [, kind, token, action] = m, db = env.DB;
  const found = await customerView(env, kind, token);
  if (found.state !== 'ok') return error(found.state === 'ended' ? 'This link has ended.' : 'Not found', found.state === 'ended' ? 410 : 404);
  if (req.method === 'GET' && !action) return json(found.view, 200, privateHeaders);
  if (req.method !== 'POST' || kind !== 'quote') return error('Not found', 404);
  if (!(await allow(db, 'quote-action', clientAddress(req), 30, 600))) return error('Too many attempts. Please wait a few minutes.', 429);
  const { row, view } = found;
  if (action === '/approve') {
    const b = await readBody(req, 1000);
    if (!validText(b?.name, 90)) return error('Enter your full name to approve.');
    if (view.approved) return error('This quote is already approved.', 409);
    if (view.late) return error('This quote has expired. Ask us for a new one.', 409);
    // The version check means nobody can approve a price that changed after the page was opened.
    const done = await db
      .prepare('UPDATE quotes SET approved=?,approver=?,updated=? WHERE id=? AND approved IS NULL AND revoked=0 AND version=? AND expires>=? RETURNING id')
      .bind(Date.now(), b.name.trim(), Date.now(), row.id, Number(b.version) || 0, indiaToday()).first();
    if (!done) return error('This quote was updated. Reload the page to see the latest version.', 409);
    const mail = sendMail(env, {
      to: await recipient(),
      subject: 'Quote approved: ' + view.customer + ', ' + view.title,
      text: b.name.trim() + ' approved the quote for ' + view.title + '.\nTotal: INR ' + view.total + '\n\nOpen the travel desk (/admin/) to confirm the booking.',
    });
    if (ctx?.waitUntil) ctx.waitUntil(mail);
    else await mail;
  } else if (action === '/deposit' || action === '/deposit/confirm') {
    if (!view.canPay) return error('Online deposits aren’t available.', 403);
    if (action === '/deposit') return json(await startDeposit(env, row.id, view.deposit));
    if (!(await confirmDeposit(env, row.id, req))) return error('The payment could not be confirmed.', 409);
  } else return error('Not found', 404);
  return json((await customerView(env, kind, token)).view);
}

// Owner actions. admin.js calls this only after the session check. Returns null when nothing matches.
export async function deskRoutes(req, env, url, path) {
  const db = env.DB, method = req.method;
  if (method === 'GET' && path === '/desk') {
    const [quotes, trips, docs, payments] = await Promise.all(
      ['quotes', 'trips', 'documents', 'payments'].map((t) => db.prepare('SELECT * FROM ' + t).all()),
    );
    const open = ({ data, revoked, ...r }) => ({ ...r, revoked: !!revoked, data: JSON.parse(data) });
    const latest = (a, b) => b.updated - a.updated;
    return json({
      quotes: quotes.results.map((q) => ({ ...open(q), payment: payments.results.find((p) => p.quote === q.id)?.status || '' })).sort(latest),
      trips: trips.results.map((t) => ({ ...open(t), documents: docs.results.filter((d) => d.trip === t.id) })).sort(latest),
      payments: provider(env) ? 'test' : 'off',
    });
  }
  if (method === 'POST' && (path === '/document/start' || path === '/document/finish')) return uploadDocument(req, env, path.endsWith('start'));
  if (method === 'DELETE' && path === '/document') {
    const b = await readBody(req, 500);
    const doc = await db.prepare('DELETE FROM documents WHERE id=? RETURNING *').bind(String(b?.id || '')).first();
    if (!doc) return error('Document not found.', 404);
    await env.BUCKET.delete('private/' + doc.trip + '/' + doc.id);
    return json({ ok: true });
  }
  const kind = path.slice(1).split('/')[0], action = path.slice(kind.length + 1);
  if (!Object.hasOwn(kinds, kind)) return null;
  const { table, check, keys } = kinds[kind], now = Date.now();
  const b = await readBody(req, 200000);
  if (!b) return error('The details could not be read.');
  if (method === 'PUT' && !action) {
    const problem = check(b.data) || (!b.expires || !validDate(b.expires) ? 'Choose the last day this link should work.' : null);
    if (problem) return error(problem);
    const data = JSON.stringify(pick(b.data, keys));
    if (!b.id) {
      const id = crypto.randomUUID(), token = newToken();
      await (kind === 'quote'
        ? db.prepare('INSERT INTO quotes(id,token,enquiry,created,updated,data,expires) VALUES(?,?,?,?,?,?,?)').bind(id, token, optText(b.enquiry, 60) ? b.enquiry || '' : '', now, now, data, b.expires)
        : db.prepare('INSERT INTO trips(id,token,created,updated,data,expires) VALUES(?,?,?,?,?,?)').bind(id, token, now, now, data, b.expires)
      ).run();
      return json({ id, token }, 201);
    }
    const changed = await (kind === 'quote'
      ? db.prepare('UPDATE quotes SET data=?,expires=?,updated=?,version=version+1 WHERE id=? AND approved IS NULL')
      : db.prepare('UPDATE trips SET data=?,expires=?,updated=? WHERE id=?')
    ).bind(data, b.expires, now, String(b.id)).run();
    if (!changed.meta.changes) return error(kind === 'quote' ? 'An approved quote can’t be changed. Make a copy instead.' : 'Trip not found.', 409);
    return json({ id: b.id });
  }
  const one = (sql, ...args) => db.prepare('UPDATE ' + table + ' SET ' + sql + ' WHERE id=?').bind(...args, String(b.id || '')).run();
  let result;
  if (method === 'POST' && action === '/revoke') result = await one('revoked=?,updated=?', b.revoked ? 1 : 0, now);
  else if (method === 'POST' && action === '/relink') {
    const token = newToken();
    result = await one('token=?,revoked=0,updated=?', token, now);
    if (result.meta.changes) return json({ token });
  } else if (method === 'DELETE' && !action) {
    const id = String(b.id || '');
    if (kind === 'trip') {
      const docs = await docsFor(db, id);
      if (docs.length) await env.BUCKET.delete(docs.map((d) => 'private/' + id + '/' + d.id));
      await db.prepare('DELETE FROM documents WHERE trip=?').bind(id).run();
    } else await db.prepare('DELETE FROM payments WHERE quote=?').bind(id).run();
    result = await db.prepare('DELETE FROM ' + table + ' WHERE id=?').bind(id).run();
  } else return null;
  return result.meta.changes ? json({ ok: true }) : error('Not found', 404);
}

// The browser sends the file straight to storage with a signed link, then calls finish.
async function uploadDocument(req, env, start) {
  const db = env.DB, b = await readBody(req, 2000);
  const trip = await db.prepare('SELECT id FROM trips WHERE id=?').bind(String(b?.trip || '')).first();
  if (!trip) return error('Save the trip before adding documents.', 404);
  if ((await docsFor(db, trip.id)).length >= 30) return error('A trip can hold 30 documents.');
  if (start) {
    const id = crypto.randomUUID();
    return json({ id, url: await env.BUCKET.uploadLink('private/' + trip.id + '/' + id) }, 201);
  }
  if (!/^[0-9a-f-]{36}$/.test(b.id) || (await db.prepare('SELECT id FROM documents WHERE id=?').bind(b.id).first())) return error('Upload the document again.');
  const key = 'private/' + trip.id + '/' + b.id, file = await env.BUCKET.peek(key);
  if (!file) return error('The document didn’t finish uploading. Try again.', 404);
  // Decide the type from the file itself, not from what the browser or file name claims.
  const h = String.fromCharCode(...file.start.slice(0, 12));
  const type = h.startsWith('%PDF-') ? 'application/pdf' : h.startsWith('\xff\xd8\xff') ? 'image/jpeg' : h.startsWith('\x89PNG\r\n\x1a\n') ? 'image/png'
    : h.startsWith('RIFF') && h.slice(8) === 'WEBP' ? 'image/webp' : null;
  if (!type || file.size > 10000000) {
    await env.BUCKET.delete(key);
    return error(type ? 'Choose a file under 10 MB.' : 'Choose a PDF, JPG, PNG or WebP file.');
  }
  const base = String(b.name || 'Document').replace(/[\x00-\x1f\x7f/\\]/g, '').replace(/\.(pdf|jpe?g|png|webp)$/i, '').trim().slice(0, 100) || 'Document';
  const doc = { id: b.id, name: base + '.' + documentTypes[type], type, size: file.size };
  await db.prepare('INSERT INTO documents(id,trip,name,type,size,added) VALUES(?,?,?,?,?,?)').bind(doc.id, trip.id, doc.name, type, doc.size, Date.now()).run();
  await db.prepare('UPDATE trips SET updated=? WHERE id=?').bind(Date.now(), trip.id).run();
  return json(doc, 201);
}
