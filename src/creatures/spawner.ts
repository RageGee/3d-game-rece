/**
 * Deterministic creature spawning around the player.
 *
 * Spawn slots are derived from (world seed, chunk coordinates), so the same
 * world always hosts the same creatures in the same places. Creatures beyond
 * the simulation radius are unloaded (their state is regenerated on return —
 * recruited party members live in the Party instead).
 */
import * as THREE from 'three';
import { Creature } from './creature';
import { speciesForBiome, type SpeciesDef } from './species';
import { hash2dInt, hash2d, mulberry32 } from '../core/rng';
import { CHUNK_SIZE, chunkKey } from '../world/chunk';
import type { Terrain } from '../world/terrain';

const SIM_RADIUS_CHUNKS = 2;
const DESPAWN_CHUNKS = 3;
const SLOTS_PER_CHUNK = 5;
const MAX_ACTIVE = 26;

export class CreatureSpawner {
  private readonly active = new Map<string, Creature[]>();

  constructor(
    private readonly scene: THREE.Scene,
    private readonly terrain: Terrain,
    private readonly seed: number,
    private readonly onDespawn?: (c: Creature) => void,
  ) {}

  /** All currently simulated creatures. */
  get creatures(): Creature[] {
    const out: Creature[] = [];
    for (const list of this.active.values()) out.push(...list);
    return out;
  }

  get count(): number {
    let n = 0;
    for (const list of this.active.values()) n += list.length;
    return n;
  }

  /** Spawn/update/despawn around the player. Call once per frame. */
  update(dt: number, px: number, pz: number, followTarget: { x: number; z: number } | null): void {
    const ccx = Math.floor(px / CHUNK_SIZE);
    const ccz = Math.floor(pz / CHUNK_SIZE);

    // Despawn far chunks.
    for (const [key, list] of this.active) {
      const [cx, cz] = key.split(',').map(Number);
      if (Math.abs(cx - ccx) > DESPAWN_CHUNKS || Math.abs(cz - ccz) > DESPAWN_CHUNKS) {
        for (const c of list) {
          this.onDespawn?.(c);
          c.dispose();
        }
        this.active.delete(key);
      }
    }

    // Spawn missing nearby chunks (nearest first), respecting the active cap.
    if (this.count < MAX_ACTIVE) {
      const missing: Array<{ cx: number; cz: number; d2: number }> = [];
      for (let dz = -SIM_RADIUS_CHUNKS; dz <= SIM_RADIUS_CHUNKS; dz++) {
        for (let dx = -SIM_RADIUS_CHUNKS; dx <= SIM_RADIUS_CHUNKS; dx++) {
          const key = chunkKey(ccx + dx, ccz + dz);
          if (!this.active.has(key)) missing.push({ cx: ccx + dx, cz: ccz + dz, d2: dx * dx + dz * dz });
        }
      }
      missing.sort((a, b) => a.d2 - b.d2);
      if (missing.length > 0) this.spawnChunk(missing[0].cx, missing[0].cz);
    }

    // Simulate.
    for (const list of this.active.values()) {
      for (const c of list) {
        c.update(dt, px, pz, c.recruited ? followTarget : null);
      }
    }
  }

  private spawnChunk(cx: number, cz: number): void {
    const key = chunkKey(cx, cz);
    const list: Creature[] = [];
    const t = this.terrain;

    for (let slot = 0; slot < SLOTS_PER_CHUNK; slot++) {
      const idHash = hash2dInt(this.seed ^ 0xc4e47, cx * 977 + slot, cz * 613 - slot);
      const x = cx * CHUNK_SIZE + hash2d(this.seed ^ 0x51, idHash, 11) * CHUNK_SIZE;
      const z = cz * CHUNK_SIZE + hash2d(this.seed ^ 0x52, idHash, 22) * CHUNK_SIZE;

      const biome = t.biomeAt(x, z);
      const candidates = speciesForBiome(biome.name);
      if (candidates.length === 0) continue;

      // Slope gate: creatures prefer walkable ground.
      const slope = t.slope(x, z);
      if (slope > 0.65) continue;

      // Deterministic species pick among habitat matches.
      const pick = Math.floor(hash2d(this.seed ^ 0x53, idHash, 33) * candidates.length);
      const species: SpeciesDef = candidates[Math.min(pick, candidates.length - 1)];

      const rnd = mulberry32(idHash);
      const creature = new Creature(species, x, z, t, rnd);
      this.scene.add(creature.model.root);
      list.push(creature);
    }
    this.active.set(key, list);
  }

  /** Remove a single creature from the simulation (e.g. after recruiting). */
  remove(creature: Creature): void {
    for (const list of this.active.values()) {
      const idx = list.indexOf(creature);
      if (idx >= 0) {
        list.splice(idx, 1);
        return;
      }
    }
  }

  dispose(): void {
    for (const list of this.active.values()) {
      for (const c of list) c.dispose();
    }
    this.active.clear();
  }
}
