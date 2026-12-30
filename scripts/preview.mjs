import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
const args = process.argv.slice(2);
const port = args.includes('--port') ? args[args.indexOf('--port') + 1] : process.env.PORT || '5173';
if (!existsSync('dist/server/index.js')) throw Error('Run npm run build and apply the D1 migration first.');
const result = spawnSync(
  process.execPath,
  [
    './node_modules/wrangler/bin/wrangler.js',
    'dev',
    '--local',
    '--config',
    'dist/server/wrangler.json',
    '--persist-to',
    '.wrangler/state',
    '--inspector-port',
    '0',
    '--ip',
    '127.0.0.1',
    '--port',
    port,
    // Local settings such as SETUP_CODE. Copy .env.example to .dev.vars to start.
    ...(existsSync('.dev.vars') ? ['--env-file', resolve('.dev.vars')] : []),
  ],
  {
    stdio: 'inherit',
    env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CLOUDFLARE_CF_FETCH_ENABLED: 'false' },
  },
);
process.exitCode = result.status ?? 1;
