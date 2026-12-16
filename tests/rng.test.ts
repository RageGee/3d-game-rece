import { describe, it, expect } from 'vitest';
import { mulberry32, hash2d, hash1d, seedFromString } from '../src/core/rng';

describe('rng', () => {
  it('mulberry32 is deterministic for a seed', () => {
    const a = mulberry32(12345);
    const b = mulberry32(12345);
    for (let i = 0; i < 100; i++) {
      expect(a()).toBe(b());
    }
  });

  it('mulberry32 produces values in [0, 1)', () => {
    const r = mulberry32(999);
    for (let i = 0; i < 1000; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('different seeds produce different streams', () => {
    const a = mulberry32(1);
    const b = mulberry32(2);
    const seqA = Array.from({ length: 10 }, () => a());
    const seqB = Array.from({ length: 10 }, () => b());
    expect(seqA).not.toEqual(seqB);
  });

  it('hash2d is deterministic and in [0, 1)', () => {
    for (let x = -20; x < 20; x++) {
      for (let y = -20; y < 20; y++) {
        const h = hash2d(42, x, y);
        expect(h).toBe(hash2d(42, x, y));
        expect(h).toBeGreaterThanOrEqual(0);
        expect(h).toBeLessThan(1);
      }
    }
  });

  it('hash1d varies with input', () => {
    expect(hash1d(7, 1)).not.toBe(hash1d(7, 2));
  });

  it('seedFromString is stable', () => {
    expect(seedFromString('whispering-vale')).toBe(seedFromString('whispering-vale'));
    expect(seedFromString('a')).not.toBe(seedFromString('b'));
  });
});
