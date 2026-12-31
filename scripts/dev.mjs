// Runs the built site on this computer with its own database and files in .local/. No accounts needed.
import { createReadStream, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { extname, join, normalize } from 'node:path';
import { Readable } from 'node:stream';
import { PGlite } from '@electric-sql/pglite';
import { database } from '../server/db.js';
import { migrate } from '../server/setup.js';
import { storage } from '../server/storage.js';
import { fakeStorage } from './fake-storage.mjs';
import { liteClient } from './pglite.mjs';

if (!existsSync('dist/local.cjs')) throw Error('Run npm run build first.');
if (existsSync('.env.local')) process.loadEnvFile('.env.local');
const { serve } = createRequire(import.meta.url)('../dist/local.cjs');
const port = Number(process.env.PORT) || 5173, address = 'http://127.0.0.1:' + port;

mkdirSync('.local/files', { recursive: true });
const lite = await PGlite.create('.local/db'), client = liteClient(lite);
await migrate(client, readdirSync('db/migrations').filter((f) => f.endsWith('.sql')).sort().map((name) => ({ name, sql: readFileSync('db/migrations/' + name, 'utf8') })));
const at = (name) => join('.local/files', Buffer.from(name).toString('base64url'));
const files = fakeStorage('local', {
  has: (n) => existsSync(at(n)),
  get: (n) => (existsSync(at(n)) ? { bytes: readFileSync(at(n)), type: readFileSync(at(n) + '.type', 'utf8') } : undefined),
  set: (n, f) => { writeFileSync(at(n), f.bytes); writeFileSync(at(n) + '.type', f.type || 'application/octet-stream'); },
  delete: (n) => { rmSync(at(n), { force: true }); rmSync(at(n) + '.type', { force: true }); },
});
const env = { ...process.env, DB: database(client), BUCKET: storage(address, 'local') };

const types = { '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(req.url.split('?')[0]);
    if (path.startsWith('/storage/v1/')) {
      const reply = await files.handle(new Request(address + req.url, { method: req.method, headers: req.headers, duplex: 'half', body: ['GET', 'HEAD'].includes(req.method) ? undefined : Readable.toWeb(req) }));
      res.writeHead(reply.status, Object.fromEntries(reply.headers)).end(Buffer.from(await reply.arrayBuffer()));
      return;
    }
    const file = join('.vercel/output/static', normalize(path));
    if (types[extname(file)] && file.startsWith(join('.vercel/output/static')) && existsSync(file) && statSync(file).isFile()) {
      res.writeHead(200, { 'Content-Type': types[extname(file)] });
      createReadStream(file).pipe(res);
      return;
    }
    req.rawHeaders.push('x-real-ip', '127.0.0.1');
    await serve(env, req, res, { protocol: 'http' });
  } catch (e) {
    console.error(e);
    if (!res.headersSent) res.writeHead(500);
    res.end();
  }
}).listen(port, '127.0.0.1', () => console.log('Website: ' + address + '\nPortal:  ' + address + '/admin/'));
