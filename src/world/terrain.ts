/**
 * Terrain model for the Whispering Vale region.
 *
 * The terrain is an analytic height field: height(x, z) is a pure function of
 * the world seed, so chunks never disagree and revisiting a location always
 * reproduces it. Chunk meshes sample this field.
 *
 * Layout (world units ~= meters, sea level at y = 0):
 *  - broad rolling hills (fBm)
 *  - a mountain range biased toward the north (-Z), with ridged crests
 *  - one meandering river carved along a deterministic curve
 *  - moisture field drives grass colour variation for the future forest
 */
import { ValueNoise } from './noise';

export const SEA_LEVEL = 0;

/** Smoothstep that tolerates reversed edges. */
export function sstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0 || 1e-6)));
  return t * t * (3 - 2 * t);
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Deterministic river centre-line: x as a function of z. */
export function riverCenterX(z: number): number {
  return (
    140 * Math.sin(z * 0.0021) +
    52 * Math.sin(z * 0.0067 + 1.7) +
    16 * Math.sin(z * 0.0131 + 0.4)
  );
}

export interface BiomeSample {
  name: 'water' | 'shore' | 'grass' | 'forest' | 'rock' | 'snow';
  /** 0..1 moisture proxy, used for colour variation and later vegetation. */
  moisture: number;
}

export class Terrain {
  private readonly heightNoise: ValueNoise;
  private readonly mountainNoise: ValueNoise;
  private readonly moistureNoise: ValueNoise;
  private readonly detailNoise: ValueNoise;

  constructor(readonly seed: number) {
    this.heightNoise = new ValueNoise(seed ^ 0x1a2b3c);
    this.mountainNoise = new ValueNoise(seed ^ 0x4d5e6f);
    this.moistureNoise = new ValueNoise(seed ^ 0x708192);
    this.detailNoise = new ValueNoise(seed ^ 0xa3b4c5);
  }

  /** Terrain height in world units at (x, z). */
  height(x: number, z: number): number {
    // Broad rolling hills.
    const hills = this.heightNoise.fbm(x * 0.0022, z * 0.0022, 4) * 24;

    // Mountain mask: stronger toward -Z (north), patchy elsewhere.
    const northBias = sstep(250, -900, z); // 0 south -> 1 far north
    const patch = this.mountainNoise.fbm(x * 0.0009 + 5.2, z * 0.0009 - 3.1, 3);
    const mask = clamp(sstep(0.08, 0.62, patch) * (0.35 + 0.65 * northBias), 0, 1);
    const mountains = this.mountainNoise.ridged(x * 0.0034, z * 0.0034, 4) * 78 * mask;

    // Small-scale detail.
    const detail = this.detailNoise.fbm(x * 0.015, z * 0.015, 2) * 1.6;

    let h = hills + mountains + detail + 3.5;

    // River carve: a meandering valley with a channel below sea level.
    const d = Math.abs(x - riverCenterX(z));
    const valley = sstep(88, 26, d); // gentle valley shoulders
    const channel = sstep(15, 5, d); // deep channel
    h = lerp(h, h * 0.25 - 1.5, valley * 0.85);
    h = lerp(h, -5.2, channel);

    return h;
  }

  /** Surface normal from central differences (continuous across chunks). */
  normal(x: number, z: number, e = 0.6): { x: number; y: number; z: number } {
    const hL = this.height(x - e, z);
    const hR = this.height(x + e, z);
    const hD = this.height(x, z - e);
    const hU = this.height(x, z + e);
    const nx = hL - hR;
    const nz = hD - hU;
    const ny = 2 * e;
    const len = Math.hypot(nx, ny, nz) || 1;
    return { x: nx / len, y: ny / len, z: nz / len };
  }

  /** Slope in radians (0 = flat, PI/2 = vertical). */
  slope(x: number, z: number): number {
    const n = this.normal(x, z);
    return Math.acos(clamp(n.y, -1, 1));
  }

  /** Moisture field in [0, 1] - higher near the river. */
  moisture(x: number, z: number): number {
    const base = this.moistureNoise.fbm(x * 0.0016, z * 0.0016, 3) * 0.5 + 0.5;
    const d = Math.abs(x - riverCenterX(z));
    const nearRiver = sstep(160, 20, d) * 0.45;
    return clamp(base * 0.75 + nearRiver, 0, 1);
  }

  /** Classify the biome at a location. */
  biomeAt(x: number, z: number): BiomeSample {
    const h = this.height(x, z);
    const slope = this.slope(x, z);
    const moisture = this.moisture(x, z);
    let name: BiomeSample['name'];
    if (h < SEA_LEVEL - 1.5) name = 'water';
    else if (h < SEA_LEVEL + 2.2) name = 'shore';
    else if (h > 58) name = 'snow';
    else if (slope > 0.85 || h > 40) name = 'rock';
    else if (moisture > 0.55) name = 'forest';
    else name = 'grass';
    return { name, moisture };
  }

  /**
   * Default player spawn point: a deterministic search for comfortable land
   * near the river bank (dry, walkable, above water).
   */
  spawnPoint(): { x: number; y: number; z: number } {
    const baseX = riverCenterX(120);
    const baseZ = 120;
    // Deterministic ring search around the nominal spot.
    for (let ring = 0; ring < 24; ring++) {
      for (let a = 0; a < 12; a++) {
        const ang = (a / 12) * Math.PI * 2 + ring * 0.37;
        const r = 26 + ring * 9;
        const x = baseX + 30 + Math.cos(ang) * r;
        const z = baseZ + Math.sin(ang) * r;
        const h = this.height(x, z);
        const slope = this.slope(x, z);
        if (h > SEA_LEVEL + 1.2 && h < SEA_LEVEL + 14 && slope < 0.38) {
          return { x, y: h + 1.6, z };
        }
      }
    }
    // Fallback (should be unreachable in practice).
    return { x: baseX + 30, y: this.height(baseX + 30, baseZ) + 1.6, z: baseZ };
  }
}
