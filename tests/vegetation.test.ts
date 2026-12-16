import { describe, it, expect } from 'vitest';
import { hash2dInt, hash2d, mulberry32 } from '../src/core/rng';

/**
 * Vegetation placement determinism: the same (seed, chunk) must always produce
 * the same RNG stream and the same per-cell jitter values.
 */
describe('vegetation placement determinism', () => {
  it('per-chunk RNG streams match for identical chunk coordinates', () => {
    const a = mulberry32(hash2dInt(42 ^ 0x51ab77, 3, -7));
    const b = mulberry32(hash2dInt(42 ^ 0x51ab77, 3, -7));
    for (let i = 0; i < 50; i++) expect(a()).toBe(b());
  });

  it('different chunks get different streams', () => {
    const a = mulberry32(hash2dInt(42 ^ 0x51ab77, 3, -7));
    const b = mulberry32(hash2dInt(42 ^ 0x51ab77, 4, -7));
    const seqA = Array.from({ length: 10 }, () => a());
    const seqB = Array.from({ length: 10 }, () => b());
    expect(seqA).not.toEqual(seqB);
  });

  it('cell jitter is stable per world seed', () => {
    const seed = 1234;
    const id = hash2dInt(seed ^ 0x77, 10 * 64 + 5, -3 * 64 + 2);
    expect(hash2d(seed ^ 0x11, id, 1)).toBe(hash2d(seed ^ 0x11, id, 1));
    expect(hash2d(seed ^ 0x22, id, 2)).not.toBe(hash2d(seed ^ 0x11, id, 1));
  });
});
