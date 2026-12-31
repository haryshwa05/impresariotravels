import { bundleServer } from './bundle.mjs';
const shell = '<!DOCTYPE html><html lang="en-IN"><head></head><body><div id="site"></div><div id="site-end" hidden=""></div></body></html>';
const dir = 'node_modules/.cache/impresario/';
await Promise.all(
  ['index', 'db', 'storage', 'setup', 'postgres', 'node'].map((f) => bundleServer({ entry: 'server/' + f + '.js', shell, admin: '<title>Portal</title>', outfile: dir + f + '.cjs' })),
);
