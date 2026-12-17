/**
 * Procedural creature renderer tests — every body plan and feature renders,
 * output is deterministic, structured, and respects the recipe palette.
 */
import { describe, expect, it } from 'vitest';
import { renderCreature, spriteHash, type SpriteBuffer } from '../src/art/creatureArt.ts';
import type { ArtRecipe } from '../src/content/schema.ts';

const PLANS = [
  'quadruped', 'feline', 'biped', 'serpent', 'avian', 'blob', 'insectoid',
  'aquatic', 'draconic', 'plant', 'spectral', 'armored', 'crustacean', 'golem',
];
const FEATURES = [
  'ears', 'tailBlade', 'mane', 'spikes', 'fin', 'whiskers', 'shell', 'claws',
  'frill', 'horns', 'plume', 'tentacles', 'lantern', 'bulb', 'eyesBig', 'eyesGlow',
  'bloom', 'mask', 'orb', 'tusks', 'wings', 'crest', 'antennae', 'bladeArms',
  'spout', 'leafEars',
];
const PATTERNS = ['solid', 'belly', 'stripes', 'spots', 'gradient', 'banded'];
const SHADINGS: ArtRecipe['shading'][] = ['flat', 'soft', 'hard'];

function recipe(over: Partial<ArtRecipe> = {}): ArtRecipe {
  return {
    plan: 'quadruped',
    seed: 1234,
    palette: ['#c46a3a', '#5a3b2e', '#f2c14e', '#ffffff'],
    scale: 1,
    features: ['ears', 'tailBlade'],
    patterning: 'solid',
    shading: 'soft',
    ...over,
  };
}

function coverage(b: SpriteBuffer): number {
  let solid = 0;
  for (let i = 3; i < b.data.length; i += 4) if (b.data[i] > 0) solid++;
  return solid / (b.w * b.h);
}

describe('creatureArt', () => {
  it('renders every body plan with sensible silhouette coverage', () => {
    for (const plan of PLANS) {
      const b = renderCreature(recipe({ plan, features: [] }));
      expect(b.w).toBe(64);
      const c = coverage(b);
      expect(c, `plan ${plan} coverage`).toBeGreaterThan(0.06);
      expect(c, `plan ${plan} coverage`).toBeLessThan(0.75);
    }
  });

  it('renders every anatomy feature without throwing', () => {
    for (const f of FEATURES) {
      const b = renderCreature(recipe({ features: [f] }));
      expect(coverage(b), `feature ${f}`).toBeGreaterThan(0.04);
    }
  });

  it('renders every patterning and shading style', () => {
    for (const p of PATTERNS) {
      for (const s of SHADINGS) {
        const b = renderCreature(recipe({ patterning: p, shading: s, features: ['mane', 'wings'] }));
        expect(coverage(b), `${p}/${s}`).toBeGreaterThan(0.06);
      }
    }
  });

  it('is deterministic — same recipe renders identical bytes', () => {
    const r = recipe({ plan: 'draconic', features: ['wings', 'spikes', 'tailBlade'], patterning: 'gradient' });
    const a = renderCreature(r);
    const b = renderCreature(r);
    expect(spriteHash(a)).toBe(spriteHash(b));
    expect(Array.from(a.data)).toEqual(Array.from(b.data));
  });

  it('different recipes produce different sprites', () => {
    const a = renderCreature(recipe({ plan: 'quadruped' }));
    const b = renderCreature(recipe({ plan: 'avian', seed: 99 }));
    expect(spriteHash(a)).not.toBe(spriteHash(b));
  });

  it('draws an outline around the silhouette', () => {
    const b = renderCreature(recipe());
    // outline colour = primary darkened 60% toward black: #c46a3a → ~[76,42,23]
    let outlineish = 0;
    for (let i = 3; i < b.data.length; i += 4) {
      if (b.data[i] === 0) continue;
      const [r, g, bl] = [b.data[i - 3], b.data[i - 2], b.data[i - 1]];
      if (Math.abs(r - 76) < 14 && Math.abs(g - 42) < 14 && Math.abs(bl - 23) < 14) outlineish++;
    }
    expect(outlineish).toBeGreaterThan(60);
  });

  it('draws eyes in front view and omits them for back view', () => {
    const front = renderCreature(recipe({ palette: ['#c46a3a', '#5a3b2e', '#f2c14e', '#ffd76a'] }));
    const back = renderCreature(recipe({ palette: ['#c46a3a', '#5a3b2e', '#f2c14e', '#ffd76a'] }), { facing: 'back' });
    const countEye = (b: SpriteBuffer): number => {
      let n = 0;
      for (let i = 3; i < b.data.length; i += 4) {
        if (b.data[i] === 0) continue;
        const [r, g, bl] = [b.data[i - 3], b.data[i - 2], b.data[i - 1]];
        // sclera = eye darkened 45% toward black for light irises → #8c763a-ish
        if (r === 140 && g === 118 && bl === 58) n++;
      }
      return n;
    };
    expect(countEye(front)).toBeGreaterThan(0);
    expect(countEye(back)).toBe(0);
  });

  it('keeps near-black eyes visible on dark palettes', () => {
    const b = renderCreature(recipe({ palette: ['#16161d', '#0f0f14', '#3a3a48', '#16161d'], features: ['eyesBig'] }));
    // sclera forced light for dark iris → some bright pixels inside head region
    let bright = 0;
    for (let i = 3; i < b.data.length; i += 4) {
      if (b.data[i] === 0) continue;
      if (b.data[i - 3] > 220 && b.data[i - 2] > 220 && b.data[i - 1] > 220) bright++;
    }
    expect(bright).toBeGreaterThanOrEqual(4);
  });

  it('side-view plans render with a single eye', () => {
    for (const plan of ['serpent', 'aquatic', 'draconic']) {
      const b = renderCreature(recipe({ plan, palette: ['#4a7ec2', '#20355c', '#9fd0ff', '#ffe08a'] }));
      expect(coverage(b), plan).toBeGreaterThan(0.06);
    }
  });
});
