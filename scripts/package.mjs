// Turns the Next.js export into Vercel's Build Output format: static files plus one function.
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { bundleServer } from './bundle.mjs';

const out = '.vercel/output', fn = out + '/functions/index.func';
rmSync(out, { recursive: true, force: true });
mkdirSync(fn, { recursive: true });
// Public HTML must come from the server, never straight from static files: a static page could show
// a tour the owner has hidden. So pages go into the function, and only assets are copied.
const shell = readFileSync('out/index.html', 'utf8'), admin = readFileSync('out/admin/index.html', 'utf8');
if (shell.split('<div id="site">').length !== 2 || !shell.includes('<div id="site-end"')) throw Error('Page shell markers are missing.');
for (const f of readdirSync('out')) if (f === '_next' || f === 'images' || f === 'og' || /\.(png|webp|ico)$/.test(f)) cpSync('out/' + f, out + '/static/' + f, { recursive: true });

await Promise.all([
  bundleServer({ entry: 'server/vercel.js', shell, admin, outfile: fn + '/index.js', minify: true, footer: { js: 'module.exports=module.exports.default;' } }),
  bundleServer({ entry: 'server/node.js', shell, admin, outfile: 'dist/local.cjs' }), // used by npm run dev
]);
writeFileSync(fn + '/package.json', '{"type":"commonjs"}');
const save = (file, value) => writeFileSync(file, JSON.stringify(value, null, 2));
save(fn + '/.vc-config.json', {
  runtime: 'nodejs24.x', handler: 'index.js', launcherType: 'Nodejs', shouldAddHelpers: false, supportsResponseStreaming: true,
  maxDuration: 120, // AI drafts can take over a minute
  regions: ['bom1'], // Mumbai: closest to customers, and to a Supabase project in Mumbai
});
const cache = (src, value) => ({ src, headers: { 'Cache-Control': value, 'X-Content-Type-Options': 'nosniff' }, continue: true });
save(out + '/config.json', {
  version: 3,
  routes: [
    cache('^/_next/static/.*$', 'public, max-age=31536000, immutable'),
    cache('^/(?:images|og)/.*$', 'public, max-age=86400'),
    { handle: 'filesystem' },
    { src: '^/.*$', dest: '/index' },
  ],
  // A daily database check, so a free Supabase project isn't paused in a quiet week.
  crons: [{ path: '/api/health', schedule: '17 3 * * *' }],
});
