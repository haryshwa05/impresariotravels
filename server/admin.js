import { changePassword } from './auth.js';
import { deskRoutes } from './desk.js';
import { error, json, readBody } from './http.js';
import { mailReady, sendMail } from './mail.js';
import { loadContent, recipientFor, saveSetting, setting } from './store.js';
import { contentProblem, optText, photo, publicContent, tourProblem, validDate, validEmail, validText, video } from './validate.js';

const KEEP_HISTORY = 40;
const statuses = ['New', 'Contacted', 'Quoted', 'Closed', 'Spam'];

// Spreadsheet apps run cells that start with these characters as formulas, so mark them as text.
export const csvCell = (value) => {
  let s = String(value ?? '');
  if (/^[\s]*[=+\-@\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
};
async function exportEnquiries(db) {
  const { results } = await db.prepare('SELECT * FROM enquiries ORDER BY added DESC').all();
  const fields = ['name', 'phone', 'email', 'city', 'destination', 'start', 'end', 'people', 'type', 'notes'];
  const rows = [
    ['Received (IST)', 'Status', 'Name', 'Phone', 'Email', 'City', 'Destination', 'From', 'Until', 'Travellers', 'Type', 'Message', 'Private notes', 'Follow up', 'Quote (INR)'],
    ...results.map((r) => {
      const c = JSON.parse(r.customer);
      return [new Date(r.added + 19800000).toISOString().slice(0, 16).replace('T', ' '), r.status, ...fields.map((f) => c[f]), r.notes, r.followup, r.quote];
    }),
  ];
  return new Response('\ufeff' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n'), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="impresario-enquiries.csv"',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

// Stores the version being replaced, then the new one, in one transaction. The first locks the
// row and both check the revision, so a stale window changes nothing.
async function saveContent(db, revision, content, label) {
  const [, saved] = await db.batch([
    db.prepare('INSERT INTO history(saved,label,content) SELECT CAST(? AS bigint),?,content FROM portal WHERE id=1 AND revision=? FOR UPDATE').bind(Date.now(), label, revision),
    db.prepare('UPDATE portal SET content=?,revision=revision+1 WHERE id=1 AND revision=?').bind(content, revision),
  ]);
  if (!saved.meta.changes) return error('Another window saved changes. Reload the portal before editing again.', 409);
  await db.prepare('DELETE FROM history WHERE id NOT IN (SELECT id FROM history ORDER BY id DESC LIMIT ?)').bind(KEEP_HISTORY).run();
  return json({ revision: revision + 1 });
}

async function uploadPhoto(req, env, url) {
  const db = env.DB, type = 'image/webp', limit = 3000000;
  if (req.headers.get('content-type') !== type) return error('Choose a photo.');
  if (+req.headers.get('content-length') > limit) return error('Choose a smaller photo.');
  const bytes = await req.arrayBuffer();
  const h = String.fromCharCode(...new Uint8Array(bytes, 0, Math.min(16, bytes.byteLength)));
  if (bytes.byteLength > limit || !h.startsWith('RIFF') || !h.slice(8).startsWith('WEBPVP8')) return error('Please upload a valid photo.');
  // A second, small copy of a photo that is already in the library.
  const small = url.searchParams.get('small');
  if (small !== null) {
    if (!photo(small) || !(await db.prepare('SELECT key FROM photos WHERE key=?').bind(small.slice(7)).first())) return error('Photo not found.', 404);
    await env.BUCKET.put(small.slice(7).replace('.webp', '-sm.webp'), bytes, type);
    return json({ ok: true }, 201);
  }
  const key = crypto.randomUUID() + '.webp';
  await env.BUCKET.put(key, bytes, type);
  const name = (url.searchParams.get('name') || 'Photo').replace(/[\x00-\x1f]/g, '').slice(0, 120);
  await db.prepare('INSERT INTO photos(key,name,added) VALUES(?,?,?)').bind(key, name, Date.now()).run();
  return json({ path: '/media/' + key }, 201);
}
// Large files go from the browser straight to storage with a signed link, because the host limits
// request size. They are checked here afterwards, and removed if they aren't what they should be.
async function finishVideo(req, env) {
  const b = await readBody(req, 500);
  if (!video(b?.path)) return error('Upload the video again.');
  const key = b.path.slice(7), file = await env.BUCKET.peek(key);
  if (!file) return error('The video didn’t finish uploading. Try again.', 404);
  if (file.size > 30000000 || String.fromCharCode(...file.start.slice(4, 8)) !== 'ftyp') {
    await env.BUCKET.delete(key);
    return error('Please upload a valid MP4 video under 30 MB.');
  }
  return json({ path: b.path });
}

// Everything here runs only for a signed-in owner; index.js checks the session first.
export async function adminRoutes(req, env, url) {
  const db = env.DB, path = url.pathname.slice('/api/admin'.length), method = req.method;
  const on = (m, p) => method === m && path === p;

  if (on('GET', '')) {
    const [{ content }, portal, enquiries] = await Promise.all([
      loadContent(db),
      db.prepare('SELECT revision FROM portal WHERE id=1').first(),
      db.prepare('SELECT * FROM enquiries ORDER BY added DESC').all(),
    ]);
    return json({
      content,
      revision: portal?.revision ?? 0,
      enquiries: enquiries.results.map((r) => ({ ...r, customer: JSON.parse(r.customer) })),
      mail: mailReady(env),
      recipient: await recipientFor(env, content),
    });
  }
  if (on('PUT', '/content')) {
    const data = await readBody(req, 700000);
    const problem = data ? contentProblem(data.content) : 'The content could not be read or is too large.';
    if (problem) return error(problem);
    if (!Number.isInteger(data.revision)) return error('Reload the portal and try again.');
    return saveContent(db, data.revision, JSON.stringify(data.content), validText(data.label, 120) ? data.label : 'Website changes');
  }
  if (on('GET', '/history')) {
    const { results } = await db.prepare('SELECT id,saved,label FROM history ORDER BY id DESC').all();
    return json({ history: results });
  }
  if (on('POST', '/history')) {
    const b = await readBody(req, 500);
    const row = b && (await db.prepare('SELECT * FROM history WHERE id=?').bind(+b.id || 0).first());
    if (!row) return error('That version is no longer available.', 404);
    return saveContent(db, b.revision, row.content, 'Undo: ' + row.label.replace(/^(Undo: )+/, ''));
  }

  if (on('POST', '/photos')) return uploadPhoto(req, env, url);
  if (on('POST', '/video/start')) {
    const key = crypto.randomUUID() + '.mp4';
    return json({ path: '/media/' + key, url: await env.BUCKET.uploadLink(key) }, 201);
  }
  if (on('POST', '/video/finish')) return finishVideo(req, env);
  if (on('GET', '/photos')) {
    const { results } = await db.prepare('SELECT key,name,added FROM photos ORDER BY added DESC').all();
    return json({ photos: results.map((r) => ({ path: '/media/' + r.key, name: r.name, added: r.added })) });
  }
  if (on('DELETE', '/photos')) {
    const b = await readBody(req, 500);
    if (!photo(b?.path) || !b.path.startsWith('/media/')) return error('Photo not found.', 404);
    const { content } = await loadContent(db);
    if (JSON.stringify(content).includes(b.path)) return error('This photo is used on the website. Replace it there first.', 409);
    const like = '%' + b.path + '%';
    if (await db.prepare('SELECT id FROM quotes WHERE data LIKE ? UNION SELECT id FROM trips WHERE data LIKE ?').bind(like, like).first())
      return error('This photo is used in a quote or customer trip. Replace it there first.', 409);
    const key = b.path.slice(7);
    await env.BUCKET.delete([key, key.replace('.webp', '-sm.webp')]);
    await db.prepare('DELETE FROM photos WHERE key=?').bind(key).run();
    return json({ ok: true });
  }

  if (on('PATCH', '/enquiry')) {
    const v = await readBody(req, 8000);
    if (!v || !validText(v.id, 60)) return error('Enquiry not found', 404);
    const checks = {
      status: (x) => statuses.includes(x),
      notes: (x) => typeof x === 'string' && x.length <= 5000,
      followup: (x) => typeof x === 'string' && validDate(x),
      quote: (x) => x === null || (Number.isSafeInteger(x) && x >= 0 && x <= 1000000000),
    };
    const keys = Object.keys(checks).filter((k) => v[k] !== undefined);
    if (!keys.length || !keys.every((k) => checks[k](v[k]))) return error('Check the status, follow-up date and quote amount.');
    const r = await db.prepare('UPDATE enquiries SET ' + keys.map((k) => k + '=?').join(',') + ' WHERE id=?').bind(...keys.map((k) => v[k]), v.id).run();
    return r.meta.changes ? json({ ok: true }) : error('Enquiry not found', 404);
  }
  if (on('DELETE', '/enquiry')) {
    const v = await readBody(req, 500);
    const r = await db.prepare('DELETE FROM enquiries WHERE id=?').bind(String(v?.id || '')).run();
    return r.meta.changes ? json({ ok: true }) : error('Enquiry not found', 404);
  }
  if (on('GET', '/enquiries.csv')) return exportEnquiries(db);

  if (on('PUT', '/settings')) {
    const b = await readBody(req, 1000);
    if (!b || !optText(b.alertTo, 150) || (b.alertTo && !validEmail(b.alertTo))) return error('Enter a valid email address.');
    await saveSetting(db, 'alertTo', b.alertTo || '');
    const { content } = await loadContent(db);
    return json({ recipient: await recipientFor(env, content) });
  }
  if (on('POST', '/test-alert')) {
    if (!mailReady(env)) return error('Email isn’t connected yet.');
    const { content } = await loadContent(db);
    const to = await recipientFor(env, content);
    const sent = await sendMail(env, { to, subject: 'Test alert from your website', text: 'Alerts are working. New enquiries will be sent to this address.' });
    return sent ? json({ ok: true, to }) : error('The email provider refused the message. Check its key and sender address.', 502);
  }
  if (on('POST', '/password')) return changePassword(req, db);

  // Holds one unsaved tour so the owner can look at it before publishing.
  if (on('POST', '/preview')) {
    const b = await readBody(req, 200000);
    const problem = b ? tourProblem({ ...b.tour, visible: true }) : 'This tour could not be read.';
    if (problem) return error(problem);
    await saveSetting(db, 'preview', JSON.stringify({ ...b.tour, visible: true }));
    return json({ ok: true });
  }
  return (await deskRoutes(req, env, url, path)) || error('Not found', 404);
}
export async function previewContent(db, content, today) {
  const tour = JSON.parse((await setting(db, 'preview')) || 'null');
  if (!tour) return null;
  const shown = publicContent(content, today);
  return { tour, content: { ...shown, tours: [tour, ...shown.tours.filter((t) => t.id !== tour.id)] } };
}
