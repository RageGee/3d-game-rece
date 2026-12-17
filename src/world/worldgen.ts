/**
 * MYTHWEAVE world generation — pure, deterministic, shared by the runtime
 * (streaming tiles around the player) and the content factory (placing towns,
 * POIs and roads on the very same biome map the game will show).
 *
 * Layers: height → temperature → moisture → special masks → stamps
 * (towns, roads). No Math.random anywhere; everything derives from `seed`.
 */
import { ValueNoise } from './noise.ts';
import { hash2d, hash1d } from '../core/rng.ts';

export const OCEAN = 'ocean';

export interface TownStamp {
  x: number;
  y: number;
  radius: number;
  biome: string;
}

export interface RoadSeg {
  ax: number;
  ay: number;
  bx: number;
  by: number;
}

export interface TileData {
  biome: string;
  /** Visual elevation step: -1 water plane, 0 low, 1 mid, 2 high. */
  elevation: number;
  water: boolean;
  road: boolean;
  town: boolean;
  /** Encounter patch ("weave thicket") — wild encounters trigger here. */
  thicket: boolean;
}

const SEA = 0.335;

export class WorldGen {
  private readonly h: ValueNoise;
  private readonly t: ValueNoise;
  private readonly m: ValueNoise;
  private readonly patch: ValueNoise;
  private readonly special: ValueNoise;

  readonly size: number;
  readonly seed: number;
  private readonly towns: TownStamp[];
  private readonly roads: RoadSeg[];

  constructor(seed: number, size: number, towns: TownStamp[] = [], roads: RoadSeg[] = []) {
    this.seed = seed >>> 0;
    this.size = size;
    this.towns = towns;
    this.roads = roads;
    this.h = new ValueNoise(this.seed ^ 0x1a2b);
    this.t = new ValueNoise(this.seed ^ 0x3c4d);
    this.m = new ValueNoise(this.seed ^ 0x5e6f);
    this.patch = new ValueNoise(this.seed ^ 0x7081);
    this.special = new ValueNoise(this.seed ^ 0x92a3);
  }

  /** Normalised broad height in [0,1]. */
  height(x: number, y: number): number {
    const n = this.h.fbm(x * 0.0075, y * 0.0075, 5);
    const detail = this.h.fbm(x * 0.03, y * 0.03, 2) * 0.08;
    return (n + detail + 1) / 2;
  }

  /** Temperature in [0,1] — latitude gradient + noise (south warmer). */
  temperature(x: number, y: number): number {
    const n = (this.t.fbm(x * 0.0045 + 40, y * 0.0045 - 40, 4) + 1) / 2;
    const lat = y / this.size;
    return Math.max(0, Math.min(1, n * 0.7 + lat * 0.3));
  }

  /** Moisture in [0,1]. */
  moisture(x: number, y: number): number {
    return (this.m.fbm(x * 0.0058 - 90, y * 0.0058 + 90, 4) + 1) / 2;
  }

  /** Biome id WITHOUT town/road stamps — used by the content factory. */
  baseBiome(x: number, y: number): string {
    if (x < 0 || y < 0 || x >= this.size || y >= this.size) return OCEAN;
    const h = this.height(x, y);
    if (h < SEA) return OCEAN;
    const temp = this.temperature(x, y);
    const moist = this.moisture(x, y);

    // Special masks (low-frequency patches).
    const volc = (this.special.fbm(x * 0.0055 + 500, y * 0.0055 - 500, 3) + 1) / 2;
    const ruin = (this.special.fbm(x * 0.006 - 700, y * 0.006 + 700, 3) + 1) / 2;
    const gloam = (this.special.fbm(x * 0.005 + 900, y * 0.005 - 900, 3) + 1) / 2;

    if (h < SEA + 0.035) return 'coast';
    if (h > 0.66 && volc > 0.615 && temp > 0.5) return 'volcanic';
    if (temp < 0.26) return 'snow';
    if (temp > 0.64 && moist < 0.42 && h > 0.40) return 'desert';
    if (moist > 0.615 && h < 0.5 && temp > 0.34) return 'marsh';
    if (ruin > 0.70 && h > 0.42 && h < 0.66) return 'ruins';
    if (gloam > 0.685 && moist > 0.44 && temp < 0.6) return 'nightwood';
    if (h > 0.60) return 'highlands';
    if (moist > 0.485) return 'forest';
    return 'meadow';
  }

  private roadNear(x: number, y: number): boolean {
    for (const r of this.roads) {
      const dx = r.bx - r.ax;
      const dy = r.by - r.ay;
      const len2 = dx * dx + dy * dy || 1;
      let t = ((x - r.ax) * dx + (y - r.ay) * dy) / len2;
      t = Math.max(0, Math.min(1, t));
      const px = r.ax + dx * t;
      const py = r.ay + dy * t;
      const d2 = (x - px) * (x - px) + (y - py) * (y - py);
      if (d2 < 1.7) return true;
    }
    return false;
  }

  private townAt(x: number, y: number): TownStamp | null {
    for (const t of this.towns) {
      const dx = x - t.x;
      const dy = y - t.y;
      if (dx * dx + dy * dy <= t.radius * t.radius) return t;
    }
    return null;
  }

  /** Full tile sample including stamps. The runtime uses this. */
  tile(x: number, y: number): TileData {
    const town = this.townAt(x, y);
    const road = !town && this.roadNear(x, y);
    let biome = town ? town.biome : this.baseBiome(x, y);
    const water = biome === OCEAN;
    let elevation: number;
    if (water) elevation = -1;
    else {
      const h = this.height(x, y);
      elevation = h > 0.665 ? 2 : h > 0.52 ? 1 : 0;
    }
    const thicket = this.isThicket(x, y, biome, !!town, road, water);
    return { biome, elevation, water, road, town: !!town, thicket };
  }

  /** Weave-thicket (encounter patch) test. */
  isThicket(x: number, y: number, biome: string, town: boolean, road: boolean, water: boolean): boolean {
    if (town || road || water || biome === OCEAN) return false;
    if (biome === 'ruins') return false; // ruins are safe but haunted later
    const cluster = (this.patch.fbm(x * 0.045 + 31, y * 0.045 - 31, 2) + 1) / 2;
    if (cluster < 0.585) return false;
    return hash2d(this.seed ^ 0x7a3, x, y) > 0.35;
  }

  /**
   * Scatter for gathering nodes & props: deterministic per coordinate.
   * Returns a float in [0,1) — callers threshold by density.
   */
  scatter(x: number, y: number, salt: number): number {
    return hash2d((this.seed ^ salt) >>> 0, x, y);
  }

  /** Stable per-coordinate choice from a list (props, foliage variants). */
  choose<T>(x: number, y: number, salt: number, items: readonly T[]): T {
    const idx = Math.floor(hash2d((this.seed ^ salt) >>> 0, x, y) * items.length) % items.length;
    return items[idx];
  }

  /** Water tiles adjacent to land are fishable. */
  isFishable(x: number, y: number): boolean {
    const t = this.tile(x, y);
    if (!t.water) return false;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!this.tile(x + dx, y + dy).water) return true;
      }
    }
    return false;
  }

  /** Deterministic spawn point inside a town (used by generator + runtime). */
  pointInTown(t: TownStamp, salt: number): { x: number; y: number } {
    const a = hash1d(this.seed ^ salt, 1) * Math.PI * 2;
    const r = t.radius * 0.35 * (0.4 + hash1d(this.seed ^ salt, 2) * 0.6);
    return { x: Math.round(t.x + Math.cos(a) * r), y: Math.round(t.y + Math.sin(a) * r) };
  }
}
