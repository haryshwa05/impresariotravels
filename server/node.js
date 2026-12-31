// Connects Node's request and response to the site, for Vercel and for local use.
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { database } from './db.js';
import site from './index.js';
import { postgres } from './postgres.js';
import { storage } from './storage.js';

export function connect(env, attach) {
  const key = env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY;
  return {
    ...env,
    DB: env.POSTGRES_URL ? database(postgres(env.POSTGRES_URL, attach)) : null,
    BUCKET: env.SUPABASE_URL && key ? storage(env.SUPABASE_URL, key) : null,
  };
}
export async function serve(env, req, res, { protocol = 'https', waitUntil } = {}) {
  const gone = new AbortController();
  res.on('close', () => gone.abort());
  const headers = new Headers();
  for (let i = 0; i < req.rawHeaders.length; i += 2) if (!req.rawHeaders[i].startsWith(':')) headers.append(req.rawHeaders[i], req.rawHeaders[i + 1]);
  const body = req.method === 'GET' || req.method === 'HEAD' ? undefined : Readable.toWeb(req);
  let request;
  try {
    // Joined as text, so an address such as //other.site stays a path on this site.
    request = new Request(protocol + '://' + req.headers.host + req.url, { method: req.method, headers, body, duplex: 'half', signal: gone.signal });
  } catch {
    res.writeHead(400).end();
    return;
  }
  const reply = await site.fetch(request, env, { waitUntil });
  res.statusCode = reply.status;
  for (const [k, v] of reply.headers) if (k !== 'set-cookie') res.setHeader(k, v);
  const cookies = reply.headers.getSetCookie();
  if (cookies.length) res.setHeader('set-cookie', cookies);
  if (!reply.body || req.method === 'HEAD') return void res.end();
  await pipeline(Readable.fromWeb(reply.body), res).catch(() => {}); // the visitor left
}
