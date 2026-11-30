import { build } from 'esbuild';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const distDir = resolve('dist');
const assetsDir = resolve(distDir, 'assets');
// Clean old hashed chunks so stale files never accumulate in dist/ or Android assets
rmSync(assetsDir, { recursive: true, force: true });
mkdirSync(assetsDir, { recursive: true });
if (existsSync(resolve('public'))) {
  cpSync(resolve('public'), distDir, { recursive: true });
}

await build({
  entryPoints: { app: 'src/main.tsx' },
  bundle: true,
  splitting: true,
  treeShaking: true,
  minify: true,
  sourcemap: false,
  format: 'esm',
  target: ['es2020'],
  outdir: assetsDir,
  chunkNames: 'chunks/[name]-[hash]',
  jsx: 'automatic',
  define: {
    'process.env.NODE_ENV': '"production"',
  },
});

const rawHtml = readFileSync(resolve('index.html'), 'utf8');
const builtHtml = rawHtml
  .replace(
    '</head>',
    '  <link rel="stylesheet" href="./assets/app.css" />\n  </head>'
  )
  .replace(
    '<script type="module" src="/src/main.tsx"></script>',
    '<script type="module" src="./assets/app.js"></script>'
  );

writeFileSync(resolve(distDir, 'index.html'), builtHtml, 'utf8');
console.log('Built dist/index.html, dist/assets/app.js, and dist/assets/app.css');
