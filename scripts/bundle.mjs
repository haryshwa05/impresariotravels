import { build } from 'esbuild';
// Bundles the server with the React components it renders and the HTML pages Next.js built.
export const bundleServer = ({ entry, shell, admin, outfile, ...options }) =>
  build({
    entryPoints: [entry],
    outfile,
    bundle: true,
    format: 'cjs',
    platform: 'node',
    target: 'node24',
    external: ['pg-native', 'cloudflare:sockets'],
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
    logLevel: 'warning',
    plugins: [
      {
        name: 'pages',
        setup(b) {
          b.onResolve({ filter: /^virtual:(shell|admin)$/ }, ({ path }) => ({ path, namespace: 'pages' }));
          b.onLoad({ filter: /.*/, namespace: 'pages' }, ({ path }) => ({ contents: path === 'virtual:shell' ? shell : admin, loader: 'text' }));
        },
      },
    ],
    ...options,
  });
