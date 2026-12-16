/**
 * Chunked terrain meshing with streaming around the player.
 *
 * Each chunk is one merged BufferGeometry with vertex colours and analytic
 * normals sampled from the Terrain height field. Chunks are built at most
 * `BUILDS_PER_FRAME` per frame to avoid hitches, and disposed when they leave
 * the streaming radius.
 */
import * as THREE from 'three';
import { Terrain, SEA_LEVEL, sstep, clamp, lerp } from './terrain';

export const CHUNK_SEG = 32; // cells per chunk side
export const CELL = 3.2; // world units per cell
export const CHUNK_SIZE = CHUNK_SEG * CELL; // 102.4 units

/** Streaming radius in chunks (Chebyshev distance). */
export const STREAM_RADIUS = 5;
const BUILDS_PER_FRAME = 2;

export function chunkKey(cx: number, cz: number): string {
  return `${cx},${cz}`;
}

interface BuiltChunk {
  mesh: THREE.Mesh;
  cx: number;
  cz: number;
}

/** Terrain colour palette (linear-ish sRGB values chosen for a soft stylized look). */
const COL = {
  deepWater: new THREE.Color(0x1d4e63),
  shallowWater: new THREE.Color(0x2e7d94),
  sand: new THREE.Color(0xc9b684),
  grassLush: new THREE.Color(0x55924a),
  grassDry: new THREE.Color(0x87a052),
  forestFloor: new THREE.Color(0x3f7038),
  rock: new THREE.Color(0x77726c),
  rockDark: new THREE.Color(0x5c5852),
  snow: new THREE.Color(0xe8eef2),
};

export class ChunkManager {
  private readonly chunks = new Map<string, BuiltChunk>();
  private readonly material: THREE.MeshStandardMaterial;
  private queue: Array<{ cx: number; cz: number }> = [];

  constructor(
    private readonly scene: THREE.Scene,
    private readonly terrain: Terrain,
  ) {
    this.material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.96,
      metalness: 0.0,
    });
  }

  /** Number of live chunks (for HUD/debug). */
  get chunkCount(): number {
    return this.chunks.size;
  }

  /**
   * Stream chunks around (px, pz). Call once per frame.
   */
  update(px: number, pz: number): void {
    const ccx = Math.floor(px / CHUNK_SIZE);
    const ccz = Math.floor(pz / CHUNK_SIZE);
    const r = STREAM_RADIUS;

    // Rebuild the desired set (cheap: ~121 entries).
    const wanted = new Set<string>();
    const missing: Array<{ cx: number; cz: number; d2: number }> = [];
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        const cx = ccx + dx;
        const cz = ccz + dz;
        const key = chunkKey(cx, cz);
        wanted.add(key);
        if (!this.chunks.has(key)) {
          missing.push({ cx, cz, d2: dx * dx + dz * dz });
        }
      }
    }

    // Unload distant chunks.
    for (const [key, chunk] of this.chunks) {
      if (!wanted.has(key)) {
        this.scene.remove(chunk.mesh);
        chunk.mesh.geometry.dispose();
        this.chunks.delete(key);
      }
    }

    // Build nearest missing chunks first, a couple per frame.
    missing.sort((a, b) => a.d2 - b.d2);
    this.queue = missing;
    for (let i = 0; i < BUILDS_PER_FRAME && this.queue.length > 0; i++) {
      const next = this.queue.shift()!;
      this.buildChunk(next.cx, next.cz);
    }
  }

  /** Force-build every missing chunk immediately (used at startup). */
  warmUp(px: number, pz: number): void {
    const ccx = Math.floor(px / CHUNK_SIZE);
    const ccz = Math.floor(pz / CHUNK_SIZE);
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        this.buildChunk(ccx + dx, ccz + dz);
      }
    }
  }

  private buildChunk(cx: number, cz: number): void {
    const key = chunkKey(cx, cz);
    if (this.chunks.has(key)) return;

    const t = this.terrain;
    const seg = CHUNK_SEG;
    const verts = (seg + 1) * (seg + 1);
    const positions = new Float32Array(verts * 3);
    const normals = new Float32Array(verts * 3);
    const colors = new Float32Array(verts * 3);
    const indices = new Uint32Array(seg * seg * 6);

    const originX = cx * CHUNK_SIZE;
    const originZ = cz * CHUNK_SIZE;

    const color = new THREE.Color();
    const tmpA = new THREE.Color();
    const tmpB = new THREE.Color();

    for (let j = 0; j <= seg; j++) {
      for (let i = 0; i <= seg; i++) {
        const x = originX + i * CELL;
        const z = originZ + j * CELL;
        const h = t.height(x, z);
        const n = t.normal(x, z);
        const v = j * (seg + 1) + i;

        positions[v * 3 + 0] = x;
        positions[v * 3 + 1] = h;
        positions[v * 3 + 2] = z;
        normals[v * 3 + 0] = n.x;
        normals[v * 3 + 1] = n.y;
        normals[v * 3 + 2] = n.z;

        this.vertexColor(color, tmpA, tmpB, x, z, h, n.y, t.moisture(x, z));
        colors[v * 3 + 0] = color.r;
        colors[v * 3 + 1] = color.g;
        colors[v * 3 + 2] = color.b;
      }
    }

    let k = 0;
    for (let j = 0; j < seg; j++) {
      for (let i = 0; i < seg; i++) {
        const a = j * (seg + 1) + i;
        const b = a + 1;
        const c = a + seg + 1;
        const d = c + 1;
        indices[k++] = a;
        indices[k++] = c;
        indices[k++] = b;
        indices[k++] = b;
        indices[k++] = c;
        indices[k++] = d;
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    geometry.computeBoundingSphere();

    const mesh = new THREE.Mesh(geometry, this.material);
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();

    this.scene.add(mesh);
    this.chunks.set(key, { mesh, cx, cz });
  }

  /** Blend palette colours into `out` for one terrain vertex. */
  private vertexColor(
    out: THREE.Color,
    a: THREE.Color,
    b: THREE.Color,
    x: number,
    z: number,
    h: number,
    normalY: number,
    moisture: number,
  ): void {
    void x;
    void z;
    const flat = sstep(0.62, 0.88, normalY); // 1 flat, 0 steep
    const above = h - SEA_LEVEL;

    // Base ground: sand near water, grass, forest floor with moisture.
    const grassMix = clamp(moisture * 1.35 - 0.15, 0, 1);
    a.copy(COL.grassDry).lerp(COL.grassLush, grassMix);
    a.lerp(COL.forestFloor, sstep(0.55, 0.95, moisture) * 0.55);
    a.lerp(COL.sand, sstep(2.6, 0.6, above));

    // Rock on slopes and high ground.
    b.copy(COL.rock).lerp(COL.rockDark, sstep(0.9, 0.2, normalY));
    a.lerp(b, sstep(0.75, 0.45, flat));

    // Snow caps.
    a.lerp(COL.snow, sstep(46, 62, h) * sstep(0.55, 0.8, normalY));

    // Underwater tint.
    a.lerp(COL.shallowWater, sstep(0.6, -1.2, above));
    a.lerp(COL.deepWater, sstep(-2.5, -7, above));

    out.copy(a);
    void lerp;
  }

  dispose(): void {
    for (const chunk of this.chunks.values()) {
      this.scene.remove(chunk.mesh);
      chunk.mesh.geometry.dispose();
    }
    this.chunks.clear();
    this.material.dispose();
  }
}
