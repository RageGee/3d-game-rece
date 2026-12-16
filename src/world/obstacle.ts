/**
 * The blocked shortcut: a deterministic boulder gate on the northern path.
 *
 * A smash-capable creature (Stoneling) can clear it — the game's first
 * creature-powered environmental interaction. Until then the rocks collide
 * with the player, forcing a detour around the slopes.
 */
import * as THREE from 'three';
import { Terrain } from './terrain';
import type { AbilityKind } from '../creatures/abilities';

const COLLISION_RADIUS = 6.2;

interface RockPart {
  mesh: THREE.Mesh;
  base: THREE.Vector3;
}

export class BoulderGate {
  readonly center: { x: number; z: number };
  /** Which ability kinds can solve this gate (capability-based, never species). */
  readonly solvableBy: readonly AbilityKind[] = ['smash'];
  smashed = false;
  private readonly rocks: RockPart[] = [];
  private readonly group = new THREE.Group();
  private smashAnim = -1; // -1 idle, >=0 progress seconds
  private announced = false;

  constructor(
    private readonly scene: THREE.Scene,
    terrain: Terrain,
    x: number,
    z: number,
  ) {
    // Find a reasonably flat spot near the requested position.
    let bx = x;
    let bz = z;
    let best = terrain.slope(x, z);
    for (let a = 0; a < 10 && best > 0.55; a++) {
      const ang = (a / 10) * Math.PI * 2;
      const cx = x + Math.cos(ang) * 14;
      const cz = z + Math.sin(ang) * 14;
      const s = terrain.slope(cx, cz);
      if (s < best) {
        best = s;
        bx = cx;
        bz = cz;
      }
    }
    this.center = { x: bx, z: bz };

    const mat = new THREE.MeshStandardMaterial({ color: 0x7a746a, roughness: 0.95, flatShading: true });
    const matDark = new THREE.MeshStandardMaterial({ color: 0x5e584f, roughness: 0.95, flatShading: true });

    // A pile of boulders spanning the path.
    const layout: Array<[number, number, number, number]> = [
      // [offsetX, offsetZ, scale, heightScale]
      [0, 0, 3.4, 1.25],
      [-3.6, 1.2, 2.5, 1.0],
      [3.4, -1.1, 2.7, 1.1],
      [-1.8, -2.6, 1.9, 0.85],
      [1.6, 2.7, 2.1, 0.9],
      [0.3, -4.2, 1.5, 0.7],
      [-4.3, -1.6, 1.4, 0.65],
    ];
    for (const [ox, oz, s, hs] of layout) {
      const geo = new THREE.IcosahedronGeometry(1, 0);
      const mesh = new THREE.Mesh(geo, Math.abs(ox + oz) % 2 > 1 ? matDark : mat);
      const px = bx + ox;
      const pz = bz + oz;
      mesh.position.set(px, terrain.height(px, pz) + s * hs * 0.55, pz);
      mesh.rotation.set(ox * 0.35, oz * 0.5, oz * 0.22);
      mesh.scale.set(s, s * hs, s * 1.05);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      this.rocks.push({ mesh, base: mesh.scale.clone() });
    }
    scene.add(this.group);
  }

  /** Distance from a point to the gate centre (XZ). */
  distTo(x: number, z: number): number {
    return Math.hypot(x - this.center.x, z - this.center.z);
  }

  /** Circle collision against the rock pile. */
  collides(x: number, z: number): boolean {
    return !this.smashed && this.distTo(x, z) < COLLISION_RADIUS;
  }

  /** Push a position out of the collision circle. Returns adjusted x,z. */
  resolve(x: number, z: number): { x: number; z: number } {
    if (!this.collides(x, z)) return { x, z };
    const dx = x - this.center.x;
    const dz = z - this.center.z;
    const d = Math.hypot(dx, dz) || 1e-4;
    const push = COLLISION_RADIUS / d;
    return { x: this.center.x + dx * push, z: this.center.z + dz * push };
  }

  /** Called when the player first approaches: returns true once for a hint. */
  announceOnce(x: number, z: number): boolean {
    if (this.announced || this.smashed) return false;
    if (this.distTo(x, z) < 16) {
      this.announced = true;
      return true;
    }
    return false;
  }

  /** Clear the rocks (instant = restore from save). */
  smash(instant = false): void {
    if (this.smashed) return;
    this.smashed = true;
    if (instant) {
      this.smashAnim = -1;
      for (const r of this.rocks) r.mesh.visible = false;
    } else {
      this.smashAnim = 0;
    }
  }

  /** Animate the smash burst. Call every frame. */
  update(dt: number): void {
    if (this.smashAnim < 0) return;
    this.smashAnim += dt;
    const t = Math.min(1, this.smashAnim / 0.75);
    for (const r of this.rocks) {
      r.mesh.scale.copy(r.base).multiplyScalar(Math.max(0.001, 1 - t));
    }
    if (t >= 1) {
      for (const r of this.rocks) r.mesh.visible = false;
      this.smashAnim = -1;
    }
  }

  dispose(): void {
    this.scene.remove(this.group);
    for (const r of this.rocks) {
      r.mesh.geometry.dispose();
      const m = r.mesh.material;
      if (Array.isArray(m)) m.forEach((mm) => mm.dispose());
      else m.dispose();
    }
  }
}
