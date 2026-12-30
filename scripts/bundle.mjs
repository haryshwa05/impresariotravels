import { build } from 'esbuild';
// Bundles the Worker together with the React components it renders and the HTML shell from Next.js.
export const bundleWorker = ({ shell, outfile, ...options }) =>
  build({
    entryPoints: ['worker/index.js'],
    outfile,
    bundle: true,
    format: 'esm',
    platform: 'browser',
    target: 'es2022',
    conditions: ['workerd', 'worker', 'browser'],
    external: ['node:*'],
    jsx: 'automatic',
    minify: true,
    define: { 'process.env.NODE_ENV': '"production"' },
    logLevel: 'warning',
    plugins: [
      {
        name: 'shell',
        setup(b) {
          b.onResolve({ filter: /^virtual:shell$/ }, () => ({ path: 'shell', namespace: 'shell' }));
          b.onLoad({ filter: /.*/, namespace: 'shell' }, () => ({ contents: shell, loader: 'text' }));
        },
      },
    ],
    ...options,
  });
