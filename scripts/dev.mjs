import { context } from 'esbuild';
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const distDir = resolve('dist');
mkdirSync(distDir, { recursive: true });
if (existsSync(resolve('public'))) {
  cpSync(resolve('public'), distDir, { recursive: true });
}

const rawHtml = readFileSync(resolve('index.html'), 'utf8');
const devHtml = rawHtml
  .replace(
    '</head>',
    '  <link rel="stylesheet" href="./assets/app.css" />\n  </head>'
  )
  .replace(
    '<script type="module" src="/src/main.tsx"></script>',
    '<script type="module" src="./assets/app.js"></script>'
  );
writeFileSync(resolve(distDir, 'index.html'), devHtml, 'utf8');

const ctx = await context({
  entryPoints: { app: 'src/main.tsx' },
  bundle: true,
  splitting: true,
  sourcemap: true,
  format: 'esm',
  target: ['es2020'],
  outdir: resolve(distDir, 'assets'),
  chunkNames: 'chunks/[name]-[hash]',
  jsx: 'automatic',
  define: {
    'process.env.NODE_ENV': '"development"',
  },
});

await ctx.watch();
const { host, port } = await ctx.serve({
  servedir: distDir,
  port: 5173,
});
console.log(`SimpleMaths dev server running at http://${host === '0.0.0.0' ? 'localhost' : host}:${port}`);
