import { bundleWorker } from './bundle.mjs';
const shell = '<!DOCTYPE html><html lang="en-IN"><head></head><body><div id="site"></div><div id="site-end" hidden=""></div></body></html>';
await bundleWorker({ shell, outfile: 'node_modules/.cache/impresario/worker.mjs', minify: false });
