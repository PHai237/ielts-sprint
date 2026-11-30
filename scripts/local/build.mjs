/**
 * OFFLINE BUILD used only in environments where `npm install` is not possible
 * (the sandbox this project was built in had no npm registry access).
 * It produces the same app as `vite build` using preinstalled esbuild + tailwindcss:
 *   - `lucide-react` is aliased to a shim that re-exports the identical Lucide glyphs
 *     from react-icons/lu (react-icons bundles the Lucide set).
 * On a normal machine / CI, use `npm run build` (Vite) instead.
 *
 *   node scripts/local/build.mjs [--out dist-local]
 */
import * as esbuild from 'esbuild';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { compile } from 'tailwindcss';

const root = resolve(dirname(new URL(import.meta.url).pathname), '../..');
const out = resolve(root, process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : 'dist-local');
const require = createRequire(join(root, 'package.json'));

function walk(dir, acc = []) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p, acc);
    else if (/\.(tsx?|css|html)$/.test(f)) acc.push(p);
  }
  return acc;
}

// 1. lucide shim generated from the icons actually imported
const used = new Set();
for (const f of walk(join(root, 'src'))) {
  const src = readFileSync(f, 'utf8');
  for (const m of src.matchAll(/import\s*\{([^}]+)\}\s*from\s*'lucide-react'/g)) {
    for (const n of m[1].split(',')) { const name = n.trim().split(/\s+as\s+/)[0]; if (name && name !== 'type') used.add(name.replace(/^type\s+/, '')); }
  }
}
const shimDir = join(root, 'scripts/local/.gen');
mkdirSync(shimDir, { recursive: true });
const names = [...used].filter((n) => n !== 'LucideIcon' && n !== 'LucideProps');
writeFileSync(join(shimDir, 'lucide-react.tsx'), `import type { IconType } from 'react-icons';
import { ${names.map((n) => `Lu${n}`).join(', ')} } from 'react-icons/lu';
type P = { size?: number | string; className?: string; strokeWidth?: number; 'aria-hidden'?: boolean; 'aria-label'?: string };
const wrap = (I: IconType) => (p: P) => <I size={p.size ?? 24} className={p.className} aria-hidden={p['aria-label'] ? undefined : true} aria-label={p['aria-label']} />;
${names.map((n) => `export const ${n} = wrap(Lu${n});`).join('\n')}
export type LucideIcon = (p: P) => JSX.Element;
`);

// 2. JS bundle
rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'assets'), { recursive: true });
const t0 = Date.now();
const result = await esbuild.build({
  entryPoints: [join(root, 'src/main.tsx')],
  bundle: true,
  outfile: join(out, 'assets/app.js'),
  format: 'esm',
  jsx: 'automatic',
  minify: true,
  sourcemap: false,
  target: ['es2022'],
  alias: { 'lucide-react': join(shimDir, 'lucide-react.tsx') },
  nodePaths: [join(root, 'node_modules')],
  define: { 'import.meta.env.BASE_URL': '"./"', 'import.meta.env.DEV': 'false', 'process.env.NODE_ENV': '"production"' },
  loader: { '.css': 'empty' },
  metafile: true,
  logLevel: 'warning',
});

// 3. Tailwind v4 CSS: compile src/index.css against candidates scanned from the sources
const twDir = dirname(require.resolve('tailwindcss/package.json'));
const compiler = await compile(readFileSync(join(root, 'src/index.css'), 'utf8'), {
  base: join(root, 'src'),
  loadStylesheet: async (id, base) => {
    const p = id === 'tailwindcss' ? join(twDir, 'index.css') : id.startsWith('tailwindcss/') ? join(twDir, id.slice('tailwindcss/'.length)) : resolve(base, id);
    return { path: p, base: dirname(p), content: readFileSync(p, 'utf8') };
  },
});
const candidates = new Set();
for (const f of [...walk(join(root, 'src')), join(root, 'index.html')]) {
  for (const m of readFileSync(f, 'utf8').matchAll(/[^<>"'`\s{}()=;,]*[^<>"'`\s{}()=;,:.]/g)) candidates.add(m[0]);
}
writeFileSync(join(out, 'assets/app.css'), compiler.build([...candidates]));

// 4. static files + html
cpSync(join(root, 'public'), out, { recursive: true });
const html = readFileSync(join(root, 'index.html'), 'utf8')
  .replace('<script type="module" src="/src/main.tsx"></script>', '<script type="module" src="./assets/app.js"></script>')
  .replace('</head>', '    <link rel="stylesheet" href="./assets/app.css" />\n  </head>');
writeFileSync(join(out, 'index.html'), html);
const kb = (p) => (statSync(p).size / 1024).toFixed(0);
console.log(`built ${out} in ${Date.now() - t0} ms — app.js ${kb(join(out, 'assets/app.js'))} KB, app.css ${kb(join(out, 'assets/app.css'))} KB, ${names.length} icons, warnings: ${result.warnings.length}`);
if (!existsSync(join(out, 'data/manifest.json'))) console.warn('WARNING: public/data is empty — run the import script first');
