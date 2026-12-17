/**
 * Content factory contract tests — the counts and uniqueness guarantees the
 * design docs promise, plus full validator + determinism.
 */
import { describe, expect, it } from 'vitest';
import { buildContent, buildManifest, serializeBundle } from '../tools/generate/build.ts';
import { validateBundle } from '../tools/generate/validate.ts';

const bundle = buildContent();

describe('MYTHWEAVE generated content', () => {
  it('passes the referential-integrity validator with zero errors', () => {
    expect(validateBundle(bundle)).toEqual([]);
  });

  it('meets the published count targets', () => {
    expect(bundle.species.length).toBeGreaterThanOrEqual(1700);
    expect(bundle.characters.length).toBeGreaterThanOrEqual(1000);
    expect(bundle.items.length).toBeGreaterThanOrEqual(350);
    expect(bundle.recipes.length).toBeGreaterThanOrEqual(120);
    expect(bundle.moves.length).toBeGreaterThanOrEqual(250);
    expect(bundle.abilities.length).toBeGreaterThanOrEqual(100);
    expect(bundle.quests.length).toBeGreaterThanOrEqual(100);
    expect(bundle.biomes.length).toBe(10);
    expect(bundle.world.towns.length).toBeGreaterThanOrEqual(5);
    expect(bundle.shops.length).toBeGreaterThanOrEqual(10);
    expect(bundle.dialogue.length).toBeGreaterThanOrEqual(10);
  });

  it('has unique species names, ids and silhouettes', () => {
    const names = new Set(bundle.species.map((s) => s.name));
    const ids = new Set(bundle.species.map((s) => s.id));
    const silhouettes = new Set(bundle.species.map((s) =>
      `${s.art.plan}|${[...s.art.features].sort().join(',')}|${s.art.patterning}`));
    expect(names.size).toBe(bundle.species.length);
    expect(ids.size).toBe(bundle.species.length);
    expect(silhouettes.size).toBe(bundle.species.length);
    for (const s of bundle.species) expect(s.name.length).toBeLessThanOrEqual(12);
  });

  it('has unique character names and ids; starters exist', () => {
    const names = new Set(bundle.characters.map((c) => c.name));
    const ids = new Set(bundle.characters.map((c) => c.id));
    expect(names.size).toBe(bundle.characters.length);
    expect(ids.size).toBe(bundle.characters.length);
    const starters = bundle.species.filter((s) => s.flags.starter);
    expect(starters.length).toBeGreaterThanOrEqual(3);
    expect(new Set(starters.map((s) => s.types[0])).size).toBeGreaterThanOrEqual(3);
  });

  it('has a legal evolution graph (no cycles, all targets exist)', () => {
    const ids = new Set(bundle.species.map((s) => s.id));
    const incoming = new Map<string, string>();
    for (const e of bundle.evolutions) {
      expect(ids.has(e.from)).toBe(true);
      expect(ids.has(e.to)).toBe(true);
      expect(e.from).not.toBe(e.to);
      expect(incoming.has(e.to)).toBe(false); // one evolution source per species
      incoming.set(e.to, e.from);
    }
    // walk chains — must terminate at a root
    for (const [to, from] of incoming) {
      let cur = from;
      const seen = new Set([to]);
      while (incoming.has(cur)) {
        expect(seen.has(cur)).toBe(false);
        seen.add(cur);
        cur = incoming.get(cur)!;
      }
    }
  });

  it('is deterministic — two builds are byte-identical', () => {
    const again = buildContent();
    expect(JSON.stringify(again)).toBe(JSON.stringify(bundle));
  });

  it('serializes every collection into the file manifest (loader contract)', () => {
    const files = serializeBundle(bundle);
    const paths = new Set(files.map((f) => f.path));
    const manifest = buildManifest(bundle, files);
    // every top-level record collection must be on disk, items included
    for (const required of [
      'types.json', 'skills.json', 'biomes.json', 'weather.json', 'world.json',
      'factions.json', 'events.json', 'abilities.json', 'moves.json', 'items.json',
      'recipes.json', 'evolutions.json', 'encounters.json', 'loot.json',
      'shops.json', 'battles.json', 'quests.json', 'manifest.json',
    ]) {
      if (required === 'manifest.json') continue;
      expect(paths.has(required), required).toBe(true);
    }
    expect(manifest.files.some((f) => f.path === 'items.json')).toBe(true);
    expect(manifest.counts.items).toBe(bundle.items.length);
    // every shard file listed
    expect(paths.has('species/shard-00.json')).toBe(true);
    expect(manifest.files.length).toBe(files.length);
  });
});
