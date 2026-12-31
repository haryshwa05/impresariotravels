import { error, json, readBody } from './http.js';
import { allow, clientAddress } from './limits.js';
import { mailReady, sendMail } from './mail.js';
import { validDate, validEmail, validPhone, validText } from './validate.js';
import { waLink } from '../app/site/helpers.js';

// Many Indian mobile customers share one public address, so the per-address limit is loose and
// the per-phone limit does the real work.
const PER_ADDRESS = [60, 600];
const PER_PHONE = [5, 3600];

// Suspicious enquiries are kept in the portal's Spam list, never silently dropped: a customer's
// autofill can trip these checks too.
export function looksLikeSpam(b) {
  if (b.website) return true;
  if (Number.isFinite(b.took) && b.took >= 0 && b.took < 2500) return true;
  const text = [b.name, b.notes, b.destination].join(' ');
  return (text.match(/https?:\/\/|www\./gi) || []).length > 1 || /https?:|www\./i.test(b.name || '');
}

const phoneKey = (p) => p.replace(/\D/g, '').slice(-10);

export async function enquire(req, env, ctx, { content, recipient }) {
  const db = env.DB;
  const b = await readBody(req, 8000);
  if (!b || !validText(b.name, 90) || !validText(b.destination, 135) || !validPhone(b.phone))
    return error('Please enter your name, destination and phone number.');
  if (b.email && !validEmail(b.email)) return error('Please check your email address, or leave it empty.');
  if (!Number.isInteger(+b.people) || +b.people < 1 || +b.people > 1000)
    return error('Please check the number of travellers.');
  const customer = {};
  for (const k of ['name', 'city', 'phone', 'email', 'destination', 'start', 'end', 'people', 'type', 'notes']) {
    const value = String(b[k] ?? '').trim();
    if (value.length > (k === 'notes' ? 1500 : 150)) return error('Please shorten your message.');
    customer[k] = value;
  }
  const tour = content.tours.find((t) => t.visible && t.id === b.tour);
  if (tour) customer.tour = tour.id;
  if (!validDate(customer.start) || !validDate(customer.end) || (customer.start && customer.end && customer.end < customer.start))
    return error('Please check the dates.');
  const busy = 'We’ve received several enquiries from you. Please call or WhatsApp ' + content.info.phone + '.';
  if (!(await allow(db, 'enquiry-address', clientAddress(req), ...PER_ADDRESS))) return error(busy, 429);
  if (!(await allow(db, 'enquiry-phone', phoneKey(customer.phone), ...PER_PHONE))) return error(busy, 429);

  const spam = looksLikeSpam(b);
  const id = crypto.randomUUID();
  const on = mailReady(env);
  await db
    .prepare('INSERT INTO enquiries(id,added,customer,status,alert) VALUES (?,?,?,?,?)')
    .bind(id, Date.now(), JSON.stringify(customer), spam ? 'Spam' : 'New', spam || !on ? 'off' : 'pending')
    .run();
  const confirm = on && !spam && !!customer.email;
  if (on && !spam) {
    const work = notify(env, { id, customer, tour, content, recipient });
    if (ctx?.waitUntil) ctx.waitUntil(work);
    else await work;
  }
  return json({ ok: true, confirmation: confirm }, 201);
}

async function notify(env, { id, customer: c, tour, content, recipient }) {
  const db = env.DB;
  let state = 'failed';
  // A cap on outgoing mail protects the sending account if the form is attacked. The enquiry is saved either way.
  if (await allow(db, 'alert-mail', '', 120, 3600)) {
    const sent = await sendMail(env, {
      to: recipient,
      replyTo: c.email || undefined,
      subject: 'New enquiry: ' + c.name + ', ' + c.destination,
      text: [
        'Name: ' + c.name,
        'Phone: ' + c.phone,
        'WhatsApp: ' + waLink(c.phone),
        c.email && 'Email: ' + c.email,
        'Destination: ' + c.destination,
        'Travellers: ' + c.people,
        c.type && 'Type: ' + c.type,
        c.start && 'From: ' + c.start,
        c.end && 'Until: ' + c.end,
        c.notes && '\nNotes:\n' + c.notes,
        '\nOpen the travel desk (/admin/) to follow up.',
      ].filter(Boolean).join('\n'),
    });
    if (sent) state = 'sent';
  }
  await db.prepare('UPDATE enquiries SET alert=? WHERE id=?').bind(state, id).run();
  if (c.email && (await allow(db, 'confirm-to', c.email.toLowerCase(), 3, 86400)) && (await allow(db, 'confirm-mail', '', 120, 3600))) {
    // The address is unverified, so never echo free text: this must not become a way to send
    // someone else's message through our account. The name is used only if it looks like a name.
    const name = /^[\p{L}\p{M} .'’-]{1,60}$/u.test(c.name) ? c.name : 'traveller';
    await sendMail(env, {
      to: c.email,
      replyTo: content.info.email,
      subject: 'We’ve received your enquiry | Impresario Tours & Travels',
      text: [
        'Hello ' + name + ',',
        '',
        'Thank you for your enquiry' + (tour ? ' about ' + tour.name : '') + '. Our Chennai team will contact you to plan the details.',
        'This message confirms we received it. It isn’t a booking.',
        '',
        'Phone: ' + content.info.phone,
        content.info.whatsapp ? 'WhatsApp: ' + waLink(content.info.whatsapp) : '',
        '',
        'If you didn’t send this enquiry, you can ignore this email.',
        'Impresario Tours & Travels',
      ].join('\n'),
    });
  }
}
