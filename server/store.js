import { normalise } from '../app/content.js';

export async function loadContent(db) {
  // Before a database is connected, the site shows its starter content.
  const row = db && (await db.prepare('SELECT content FROM portal WHERE id=1').first());
  // Fingerprint the text itself: a restored backup can reuse an old revision number.
  let print = 7;
  const raw = row?.content || '';
  for (let i = 0; i < raw.length; i++) print = (Math.imul(print, 31) + raw.charCodeAt(i)) | 0;
  return { content: normalise(raw ? JSON.parse(raw) : null), version: raw.length + '.' + print };
}
export async function setting(db, key) {
  return (await db.prepare('SELECT value FROM settings WHERE key=?').bind(key).first())?.value ?? null;
}
export const saveSetting = (db, key, value) =>
  db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(key, value).run();
export const recipientFor = async (env, content) => (await setting(env.DB, 'alertTo')) || env.ALERT_TO || content.info.email;
