/**
 * Stage the production build for GitHub Pages.
 *
 * GitHub Pages (legacy "deploy from branch" mode) can only serve the repo
 * root or the /docs folder, and there is no CI available to build on push.
 * So the built site is committed into docs/ (which also holds the markdown
 * documentation — they coexist safely). Sourcemaps stay out of git.
 *
 * Usage: npm run pages:build   (builds first, then runs this)
 */
import { cpSync, existsSync, readdirSync, rmSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const docs = join(root, 'docs');

if (!existsSync(join(dist, 'index.html'))) {
  console.error('dist/index.html is missing — run `npm run build` first.');
  process.exit(1);
}

// Remove previous staged build (keep markdown + images in docs/).
rmSync(join(docs, 'assets'), { recursive: true, force: true });
rmSync(join(docs, 'index.html'), { force: true });

for (const entry of readdirSync(dist)) {
  if (entry.endsWith('.map')) continue; // sourcemaps are not deployed
  cpSync(join(dist, entry), join(docs, entry), { recursive: true });
}

// Strip sourcemaps that rode along inside copied directories (e.g. assets/).
(function stripMaps(dir) {
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    if (statSync(p).isDirectory()) stripMaps(p);
    else if (entry.endsWith('.map')) unlinkSync(p);
  }
})(docs);

// Tell GitHub Pages to skip Jekyll processing (Vite output needs none).
writeFileSync(join(docs, '.nojekyll'), '');
console.log('GitHub Pages site staged in docs/ (index.html + assets + .nojekyll)');
