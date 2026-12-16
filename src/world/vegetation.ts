/**
 * Deterministic instanced vegetation: trees, rocks and grass tufts.
 *
 * Placement depends only on (world seed, chunk coordinates), so vegetation
 * regrows identically whenever a chunk is revisited. Instances are batched
 * per chunk in InstancedMesh objects and streamed/unloaded with the terrain.
 */
import * as THREE from 'three';
import { Terrain, sstep } from './terrain';
import { hash2dInt, hash2d, mulberry32 } from '../core/rng';
import { CHUNK_SIZE, chunkKey, STREAM_RADIUS } from './chunk';

const TREES_PER_CHUNK = 26;
const ROCKS_PER_CHUNK = 12;
const GRASS_PER_CHUNK = 110;
const BUILDS_PER_FRAME = 1;

interface ChunkProps {
  group: THREE.Group;
}

const TREE_TRUNK = new THREE.Color(0x6b4a2f);
const TREE_TRUNK_DARK = new THREE.Color(0x54371f);
const CANOPY_PINE = new THREE.Color(0x2f6b3a);
const CANOPY_PINE_LIGHT = new THREE.Color(0x4a8a4c);
const CANOPY_BROAD = new THREE.Color(0x477c3b);
const CANOPY_BROAD_LIGHT = new THREE.Color(0x69994c);
const ROCK_GREY = new THREE.Color(0x8a857c);
const ROCK_DARK = new THREE.Color(0x6f6a62);
const GRASS_GREEN = new THREE.Color(0x7fae52);
const GRASS_DRY = new THREE.Color(0xa8b05c);

export class VegetationManager {
  private readonly groups = new Map<string, ChunkProps>();
  private queue: Array<{ cx: number; cz: number }> = [];

  // Shared geometry & materials.
  private readonly trunkGeo: THREE.BufferGeometry;
  private readonly pineGeo: THREE.BufferGeometry;
  private readonly broadGeo: THREE.BufferGeometry;
  private readonly rockGeo: THREE.BufferGeometry;
  private readonly grassGeo: THREE.BufferGeometry;
  private readonly barkMat: THREE.MeshStandardMaterial;
  private readonly pineMat: THREE.MeshStandardMaterial;
  private readonly broadMat: THREE.MeshStandardMaterial;
  private readonly rockMat: THREE.MeshStandardMaterial;
  private readonly grassMat: THREE.MeshStandardMaterial;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly terrain: Terrain,
    private readonly seed: number,
  ) {
    // Geometry pivots sit at the base so instances rest on the ground.
    this.trunkGeo = new THREE.CylinderGeometry(0.2, 0.36, 2.3, 7);
    this.trunkGeo.translate(0, 1.15, 0);

    this.pineGeo = new THREE.ConeGeometry(1.55, 3.8, 8);
    this.pineGeo.translate(0, 3.9, 0);

    this.broadGeo = new THREE.IcosahedronGeometry(1.75, 1);
    this.broadGeo.scale(1, 0.82, 1);
    this.broadGeo.translate(0, 3.7, 0);

    this.rockGeo = new THREE.IcosahedronGeometry(1, 0);
    this.rockGeo.translate(0, 0.5, 0);

    this.grassGeo = new THREE.ConeGeometry(0.42, 0.85, 5);
    this.grassGeo.translate(0, 0.42, 0);

    const bark = (color: THREE.Color): THREE.MeshStandardMaterial =>
      new THREE.MeshStandardMaterial({ color, roughness: 0.95, flatShading: true });
    this.barkMat = bark(TREE_TRUNK);
    this.pineMat = bark(CANOPY_PINE);
    this.broadMat = bark(CANOPY_BROAD);
    this.rockMat = bark(ROCK_GREY);
    this.grassMat = bark(GRASS_GREEN);
  }

  get groupCount(): number {
    return this.groups.size;
  }

  /** Stream vegetation props around the player. Call once per frame. */
  update(px: number, pz: number): void {
    const ccx = Math.floor(px / CHUNK_SIZE);
    const ccz = Math.floor(pz / CHUNK_SIZE);
    const r = STREAM_RADIUS;

    const wanted = new Set<string>();
    const missing: Array<{ cx: number; cz: number; d2: number }> = [];
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        const cx = ccx + dx;
        const cz = ccz + dz;
        const key = chunkKey(cx, cz);
        wanted.add(key);
        if (!this.groups.has(key)) missing.push({ cx, cz, d2: dx * dx + dz * dz });
      }
    }

    for (const [key, props] of this.groups) {
      if (!wanted.has(key)) {
        this.scene.remove(props.group);
        // Only dispose InstancedMesh instances; geometry/materials are shared.
        props.group.traverse((obj) => {
          const im = obj as THREE.InstancedMesh;
          if (im.isInstancedMesh) im.dispose();
        });
        this.groups.delete(key);
      }
    }

    missing.sort((a, b) => a.d2 - b.d2);
    this.queue = missing;
    for (let i = 0; i < BUILDS_PER_FRAME && this.queue.length > 0; i++) {
      const next = this.queue.shift()!;
      this.buildChunk(next.cx, next.cz);
    }
  }

  /** Build props for the chunks around a point immediately (startup). */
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
    if (this.groups.has(key)) return;

    const t = this.terrain;
    const group = new THREE.Group();

    // Deterministic per-chunk RNG stream.
    const rnd = mulberry32(hash2dInt(this.seed ^ 0x51ab77, cx, cz));
    const cell = CHUNK_SIZE / 8; // candidate grid cell

    interface Placement {
      x: number;
      y: number;
      z: number;
      rot: number;
      scale: number;
      tint: number;
    }
    const trunks: Placement[] = [];
    const pines: Placement[] = [];
    const broads: Placement[] = [];
    const rocks: Placement[] = [];
    const grasses: Placement[] = [];

    for (let gz = 0; gz < 8; gz++) {
      for (let gx = 0; gx < 8; gx++) {
        const jitterSeedX = hash2dInt(this.seed ^ 0x77, cx * 64 + gx, cz * 64 + gz);
        const x = cx * CHUNK_SIZE + (gx + hash2d(this.seed ^ 0x11, jitterSeedX, 1)) * cell;
        const z = cz * CHUNK_SIZE + (gz + hash2d(this.seed ^ 0x22, jitterSeedX, 2)) * cell;
        const y = t.height(x, z);
        const slope = t.slope(x, z);
        const moisture = t.moisture(x, z);
        const flat = sstep(0.72, 0.3, slope);

        // Grass: flat, above water, in green country.
        const grassChance = flat * sstep(0.8, 2.5, y) * 0.55 + moisture * 0.25;
        if (rnd() < grassChance && grasses.length < GRASS_PER_CHUNK) {
          grasses.push({
            x, y, z,
            rot: rnd() * Math.PI * 2,
            scale: 0.7 + rnd() * 0.9,
            tint: rnd(),
          });
        }

        // Trees: prefer moist, flat-ish, above water, below the snow line.
        const treeChance = sstep(0.42, 0.8, moisture) * flat * sstep(1.6, 4, y) * sstep(46, 34, y);
        if (rnd() < treeChance * 1.35 && trunks.length < TREES_PER_CHUNK) {
          const pine = hash2d(this.seed ^ 0x33, jitterSeedX, 3) < 0.45;
          const place: Placement = {
            x, y, z,
            rot: rnd() * Math.PI * 2,
            scale: 0.85 + rnd() * 0.75,
            tint: rnd(),
          };
          trunks.push(place);
          (pine ? pines : broads).push(place);
        } else if (rnd() < 0.16 * flat * sstep(1.2, 3, y) && rocks.length < ROCKS_PER_CHUNK) {
          rocks.push({
            x, y, z,
            rot: rnd() * Math.PI * 2,
            scale: 0.5 + rnd() * 1.35,
            tint: rnd(),
          });
        }
      }
    }

    const addInstances = (
      geo: THREE.BufferGeometry,
      mat: THREE.MeshStandardMaterial,
      placements: Placement[],
      colorA: THREE.Color,
      colorB: THREE.Color,
      shadow: boolean,
    ): void => {
      if (placements.length === 0) return;
      const mesh = new THREE.InstancedMesh(geo, mat, placements.length);
      const dummy = new THREE.Object3D();
      const color = new THREE.Color();
      placements.forEach((p, i) => {
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, p.rot, 0);
        dummy.scale.setScalar(p.scale);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        color.copy(colorA).lerp(colorB, p.tint);
        mesh.setColorAt(i, color);
      });
      mesh.castShadow = shadow;
      mesh.receiveShadow = false;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      group.add(mesh);
    };

    addInstances(this.trunkGeo, this.barkMat, trunks, TREE_TRUNK_DARK, TREE_TRUNK, true);
    addInstances(this.pineGeo, this.pineMat, pines, CANOPY_PINE, CANOPY_PINE_LIGHT, true);
    addInstances(this.broadGeo, this.broadMat, broads, CANOPY_BROAD, CANOPY_BROAD_LIGHT, true);
    addInstances(this.rockGeo, this.rockMat, rocks, ROCK_DARK, ROCK_GREY, false);
    addInstances(this.grassGeo, this.grassMat, grasses, GRASS_DRY, GRASS_GREEN, false);

    this.scene.add(group);
    this.groups.set(key, { group });
  }

  dispose(): void {
    for (const props of this.groups.values()) {
      this.scene.remove(props.group);
      props.group.traverse((obj) => {
        const im = obj as THREE.InstancedMesh;
        if (im.isInstancedMesh) im.dispose();
      });
    }
    this.groups.clear();
    for (const g of [this.trunkGeo, this.pineGeo, this.broadGeo, this.rockGeo, this.grassGeo]) {
      g.dispose();
    }
    for (const m of [this.barkMat, this.pineMat, this.broadMat, this.rockMat, this.grassMat]) {
      m.dispose();
    }
  }
}
