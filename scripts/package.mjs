import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
rmSync('dist', { recursive: true, force: true });
mkdirSync('dist/server', { recursive: true });
mkdirSync('dist/.openai', { recursive: true });
cpSync('out', 'dist/client', { recursive: true });
cpSync('worker/index.js', 'dist/server/index.js');
cpSync('.openai/hosting.json', 'dist/.openai/hosting.json');
const config = {
  name: 'impresario',
  main: 'index.js',
  compatibility_date: '2026-05-15',
  assets: { directory: '../client', binding: 'ASSETS', html_handling: 'auto-trailing-slash' },
  d1_databases: [
    {
      binding: 'DB',
      database_name: 'impresario-local',
      database_id: '00000000-0000-4000-8000-000000000000',
    },
  ],
  r2_buckets: [{ binding: 'BUCKET', bucket_name: 'impresario-local' }],
};
writeFileSync('dist/server/wrangler.json', JSON.stringify(config, null, 2));
