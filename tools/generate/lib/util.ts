/**
 * Content-factory utilities: deterministic sub-generators, slugs, sharding.
 * All randomness flows from the master seed through mulberry32 (same PRNG the
 * game uses) so a given seed always rebuilds byte-identical content.
 */
import { mulberry32, hash2dInt } from '../../../src/core/rng.ts';

export { mulberry32, hash2dInt };

export const MASTER_SEED = 0x4d595448; // "MYTH"

/** Deterministic sub-seed for a named generator region. */
export function subSeed(seed: number, region: string): number {
  let h = seed >>> 0;
  for (let i = 0; i < region.length; i++) {
    h ^= region.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Small wrapper with the pick/weighted helpers every generator needs. */
export class Gen {
  private readonly rnd: () => number;

  constructor(seed: number) {
    this.rnd = mulberry32(seed);
  }

  float(): number {
    return this.rnd();
  }

  /** Integer in [min, max] inclusive. */
  int(min: number, max: number): number {
    return min + Math.floor(this.rnd() * (max - min + 1));
  }

  chance(p: number): boolean {
    return this.rnd() < p;
  }

  pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.rnd() * arr.length)];
  }

  /** Weighted pick; weights must be > 0. */
  weighted<T>(items: readonly T[], weights: readonly number[]): T {
    let total = 0;
    for (const w of weights) total += w;
    let r = this.rnd() * total;
    for (let i = 0; i < items.length; i++) {
      r -= weights[i];
      if (r < 0) return items[i];
    }
    return items[items.length - 1];
  }

  shuffle<T>(arr: readonly T[]): T[] {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(this.rnd() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  /** Sample k distinct items (k <= arr.length). */
  sample<T>(arr: readonly T[], k: number): T[] {
    return this.shuffle(arr).slice(0, k);
  }
}

/** URL/id-safe slug from a display name. */
export function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

/**
 * Unique id allocator: base slug with numeric suffix on collision.
 * Ids are stable for a given seed because generation order is deterministic.
 */
export class IdPool {
  private readonly used = new Set<string>();

  claim(base: string): string {
    let id = base;
    let n = 2;
    while (this.used.has(id)) {
      id = `${base}_${n}`;
      n++;
    }
    this.used.add(id);
    return id;
  }

  has(id: string): boolean {
    return this.used.has(id);
  }

  get size(): number {
    return this.used.size;
  }
}

/** Compact JSON (no pretty printing) with trailing newline. */
export function toJson(value: unknown): string {
  return JSON.stringify(value) + '\n';
}

/** Split records into shards of `size`. Returns shard arrays. */
export function shard<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
}

/** Clamp helper. */
export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/** Title-case a slug: "ember_cub" → "Ember Cub". */
export function titleCase(slug: string): string {
  return slug
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}
