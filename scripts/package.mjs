import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { bundleWorker } from './bundle.mjs';
rmSync('dist', { recursive: true, force: true });
mkdirSync('dist/server', { recursive: true });
mkdirSync('dist/.openai', { recursive: true });
cpSync('out', 'dist/client', { recursive: true });
// Public HTML must come from the Worker, never straight from static files: a static page could show
// a tour the owner has hidden. Next's copies become the Worker's shell and are removed here.
const shell = readFileSync('out/index.html', 'utf8');
if (shell.split('<div id="site">').length !== 2 || !shell.includes('<div id="site-end"')) throw Error('Page shell markers are missing.');
for (const f of ['index.html', 'index.txt', '404.html', '404', '_not-found', '_not-found.html', '_not-found.txt', '__next.__PAGE__.txt', '__next._tree.txt', '__next._full.txt', '__next._head.txt', '__next._index.txt'])
  rmSync('dist/client/' + f, { recursive: true, force: true });
await bundleWorker({ shell, outfile: 'dist/server/index.js' });
cpSync('.openai/hosting.json', 'dist/.openai/hosting.json');
const config = {
  name: 'impresario',
  main: 'index.js',
  compatibility_date: '2026-05-15',
  compatibility_flags: ['nodejs_compat'],
  assets: { directory: '../client', binding: 'ASSETS', html_handling: 'auto-trailing-slash', not_found_handling: 'none',
    run_worker_first: ['/*', '!/_next/*', '!/images/*', '!/og/*'] },
  d1_databases: [
    {
      binding: 'DB',
      database_name: 'impresario-local',
      database_id: '00000000-0000-4000-8000-000000000000',
      migrations_dir: '../../drizzle',
    },
  ],
  r2_buckets: [{ binding: 'BUCKET', bucket_name: 'impresario-local' }],
};
writeFileSync('dist/server/wrangler.json', JSON.stringify(config, null, 2));
