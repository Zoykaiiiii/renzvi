// Depuis prototype/ : node scripts/build-courrier.mjs.
import { build } from 'esbuild'

await build({
  entryPoints: ['courrier/index.tsx'],
  bundle: true,
  minify: true,
  format: 'esm',
  target: 'es2020',
  outfile: new URL('../../site/dash/courrier.js', import.meta.url).pathname,
  define: { 'process.env.NODE_ENV': '"production"' },
  jsx: 'automatic',
  legalComments: 'eof',
})
