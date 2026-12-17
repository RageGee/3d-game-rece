/**
 * CLI entry: node tools/generate/main.ts
 * Builds the full content bundle, validates it, and writes public/data/**.
 */
import { mkdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildContent, serializeBundle, buildManifest } from './build.ts';
import { validateBundle } from './validate.ts';
import { toJson, MASTER_SEED } from './lib/util.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outRoot = join(here, '..', '..', 'public', 'data');

function main(): void {
  const seed = process.argv.includes('--seed')
    ? Number(process.argv[process.argv.indexOf('--seed') + 1])
    : MASTER_SEED;

  const t0 = Date.now();
  const bundle = buildContent(seed);
  const errors = validateBundle(bundle);
  if (errors.length) {
    console.error(`✗ Content validation failed with ${errors.length} error(s):`);
    for (const e of errors.slice(0, 40)) console.error('  -', e);
    if (errors.length > 40) console.error(`  … and ${errors.length - 40} more`);
    process.exit(1);
  }

  const files = serializeBundle(bundle);
  const manifest = buildManifest(bundle, files);
  manifest.generatedAt = new Date().toISOString();

  if (existsSync(outRoot)) rmSync(outRoot, { recursive: true });
  mkdirSync(outRoot, { recursive: true });

  for (const f of files) {
    const target = join(outRoot, f.path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, f.json, 'utf8');
  }
  writeFileSync(join(outRoot, 'manifest.json'), toJson(manifest), 'utf8');

  const totalBytes = files.reduce((n, f) => n + f.json.length, 0);
  console.log(`✓ MYTHWEAVE content written to public/data (${files.length} files, ${(totalBytes / 1024 / 1024).toFixed(2)} MB) in ${Date.now() - t0} ms`);
  for (const [k, v] of Object.entries(manifest.counts)) {
    console.log(`  ${k}: ${v}`);
  }
}

main();
