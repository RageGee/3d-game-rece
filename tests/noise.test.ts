import { describe, it, expect } from 'vitest';
import { ValueNoise } from '../src/world/noise';

describe('ValueNoise', () => {
  const n = new ValueNoise(1234);

  it('is deterministic', () => {
    expect(n.noise2(1.35, -7.21)).toBe(n.noise2(1.35, -7.21));
    expect(n.fbm(3.3, 4.4, 4)).toBe(n.fbm(3.3, 4.4, 4));
    expect(n.ridged(3.3, 4.4, 4)).toBe(n.ridged(3.3, 4.4, 4));
  });

  it('noise2 stays in [-1, 1]', () => {
    for (let i = 0; i < 2000; i++) {
      const v = n.noise2(i * 0.37, i * -0.19);
      expect(v).toBeGreaterThanOrEqual(-1.001);
      expect(v).toBeLessThanOrEqual(1.001);
    }
  });

  it('fbm stays roughly in [-1, 1]', () => {
    for (let i = 0; i < 500; i++) {
      const v = n.fbm(i * 0.61, i * 0.13, 5);
      expect(v).toBeGreaterThanOrEqual(-1.01);
      expect(v).toBeLessThanOrEqual(1.01);
    }
  });

  it('ridged stays in [0, 1]', () => {
    for (let i = 0; i < 500; i++) {
      const v = n.ridged(i * 0.23, i * -0.41, 4);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1.01);
    }
  });

  it('is continuous (small input deltas give small output deltas)', () => {
    for (let i = 0; i < 200; i++) {
      const x = i * 0.83;
      const a = n.fbm(x, 10, 4);
      const b = n.fbm(x + 1e-3, 10, 4);
      expect(Math.abs(a - b)).toBeLessThan(0.01);
    }
  });

  it('different seeds produce different fields', () => {
    const m = new ValueNoise(4321);
    let diffs = 0;
    for (let i = 0; i < 50; i++) {
      if (Math.abs(n.noise2(i * 0.5, 1) - m.noise2(i * 0.5, 1)) > 1e-6) diffs++;
    }
    expect(diffs).toBeGreaterThan(40);
  });
});
