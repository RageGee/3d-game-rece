/**
 * Paper-doll character renderer tests — all builds, hairs and outfits render;
 * output is deterministic and distinct per appearance.
 */
import { describe, expect, it } from 'vitest';
import { renderCharacter } from '../src/art/characterArt.ts';
import { spriteHash } from '../src/art/raster.ts';
import type { Appearance, BuildKind } from '../src/content/schema.ts';

const HAIRS = ['short', 'cropped', 'long', 'ponytail', 'braided', 'topknot', 'wild', 'bald', 'bob', 'mohawk'];
const OUTFITS = ['tunic', 'coat', 'apron', 'robe', 'leathers', 'caleche', 'wrap', 'brigandine', 'dress', 'tabard'];
const BUILDS: BuildKind[] = ['short', 'stocky', 'round', 'tall', 'slim'];

function app(over: Partial<Appearance> = {}): Appearance {
  return {
    skin: '#c98a5f',
    hair: 'wild',
    hairColor: '#c94f4f',
    outfit: 'tunic',
    outfitColor: '#6b4a7a',
    accent: '#4f8fc9',
    build: 'short',
    ...over,
  };
}

function coverage(data: Uint8ClampedArray): number {
  let solid = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] > 0) solid++;
  return solid / data.length * 4;
}

describe('characterArt', () => {
  it('renders every build as a full-body sprite', () => {
    for (const build of BUILDS) {
      const b = renderCharacter(app({ build }));
      expect(b.w).toBe(32);
      expect(b.h).toBe(48);
      const c = coverage(b.data);
      expect(c, build).toBeGreaterThan(0.1);
      expect(c, build).toBeLessThan(0.8);
    }
  });

  it('renders every hair style and outfit without holes', () => {
    for (const hair of HAIRS) {
      expect(coverage(renderCharacter(app({ hair })).data), hair).toBeGreaterThan(0.1);
    }
    for (const outfit of OUTFITS) {
      expect(coverage(renderCharacter(app({ outfit })).data), outfit).toBeGreaterThan(0.1);
    }
  });

  it('renders portraits for every outfit family', () => {
    for (const outfit of OUTFITS) {
      const p = renderCharacter(app({ outfit }), { mode: 'portrait' });
      expect(p.w).toBe(48);
      expect(coverage(p.data), outfit).toBeGreaterThan(0.15);
    }
  });

  it('is deterministic per appearance', () => {
    const a = app({ hair: 'braided', outfit: 'brigandine', build: 'stocky' });
    const h1 = spriteHash(renderCharacter(a));
    const h2 = spriteHash(renderCharacter(a));
    expect(h1).toBe(h2);
  });

  it('different appearances render different sprites', () => {
    const hashes = new Set([
      spriteHash(renderCharacter(app())),
      spriteHash(renderCharacter(app({ hair: 'mohawk' }))),
      spriteHash(renderCharacter(app({ outfit: 'robe' }))),
      spriteHash(renderCharacter(app({ build: 'tall' }))),
      spriteHash(renderCharacter(app({ skin: '#5a3b2e', hairColor: '#2b2118' }))),
    ]);
    expect(hashes.size).toBe(5);
  });

  it('portrait face carries eye pixels', () => {
    const p = renderCharacter(app({ outfit: 'tunic' }), { mode: 'portrait' });
    // eye whites drawn with accent colour #4f8fc9
    let eyes = 0;
    for (let i = 3; i < p.data.length; i += 4) {
      if (p.data[i] === 0) continue;
      if (p.data[i - 3] === 79 && p.data[i - 2] === 143 && p.data[i - 1] === 201) eyes++;
    }
    expect(eyes).toBeGreaterThanOrEqual(6);
  });
});
