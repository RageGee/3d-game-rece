/**
 * Deterministic pseudo-random number generation.
 *
 * RULE: every piece of world content (terrain, biomes, creature spawns, props)
 * must derive from a world seed through these helpers so that the same seed
 * always reproduces the same world.
 */

/** Fast, seedable PRNG (mulberry32). Returns floats in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministic integer hash of two coordinates -> uint32. */
export function hash2dInt(seed: number, x: number, y: number): number {
  let h = seed >>> 0;
  h = Math.imul(h ^ (x | 0), 0x27d4eb2d);
  h = Math.imul(h ^ (y | 0), 0x165667b1);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  return h >>> 0;
}

/** Deterministic hash of two integer coordinates -> [0, 1). */
export function hash2d(seed: number, x: number, y: number): number {
  return hash2dInt(seed, x, y) / 4294967296;
}

/** Deterministic hash of one integer coordinate -> [0, 1). */
export function hash1d(seed: number, x: number): number {
  let h = hash2dInt(seed, x, 0x9e3779b9);
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/** Convert a text seed (e.g. "whispering-vale") to a 32-bit numeric seed. */
export function seedFromString(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
