/**
 * Seeded gradient-free value noise with fractal Brownian motion (fBm)
 * and ridged variants for mountain ridges.
 *
 * Written from scratch for this project (deterministic, dependency-free).
 */
import { hash2d } from '../core/rng.ts';

function fade(t: number): number {
  // Quintic fade curve (C2 continuous) - smooth, no grid artifacts.
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export class ValueNoise {
  private readonly seed: number;

  constructor(seed: number) {
    this.seed = seed;
  }

  /** Single octave value noise in [-1, 1]. */
  noise2(x: number, y: number): number {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const u = fade(x - xi);
    const v = fade(y - yi);
    const n00 = hash2d(this.seed, xi, yi);
    const n10 = hash2d(this.seed, xi + 1, yi);
    const n01 = hash2d(this.seed, xi, yi + 1);
    const n11 = hash2d(this.seed, xi + 1, yi + 1);
    return lerp(lerp(n00, n10, u), lerp(n01, n11, u), v) * 2 - 1;
  }

  /** Fractal Brownian motion, roughly normalized to [-1, 1]. */
  fbm(x: number, y: number, octaves = 4, lacunarity = 2.02, gain = 0.5): number {
    let amp = 1;
    let freq = 1;
    let sum = 0;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      sum += this.noise2(x * freq, y * freq) * amp;
      norm += amp;
      amp *= gain;
      freq *= lacunarity;
    }
    return sum / norm;
  }

  /** Ridged multifractal in [0, 1]: sharp crests, smooth valleys. */
  ridged(x: number, y: number, octaves = 4, lacunarity = 2.02, gain = 0.5): number {
    let amp = 1;
    let freq = 1;
    let sum = 0;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      const n = 1 - Math.abs(this.noise2(x * freq, y * freq));
      sum += n * n * amp;
      norm += amp;
      amp *= gain;
      freq *= lacunarity;
    }
    return sum / norm;
  }
}
