/**
 * Vine thicket: a second environmental obstacle on the forest path.
 *
 * Same collision/interact contract as BoulderGate, but solvable by TWO
 * abilities — `cut` (Mossling's leaf-blades) or `smash` (Stoneling's mass) —
 * demonstrating capability-based interaction: one problem, multiple creature
 * solutions. The obstacle lists ability kinds, never species.
 */
import * as THREE from 'three';
import { Terrain } from './terrain';
import type { AbilityKind } from '../creatures/abilities';

const COLLISION_RADIUS = 5.6;

interface VinePart {
  mesh: THREE.Mesh;
  base: THREE.Vector3;
}

export class VineThicket {
  readonly center: { x: number; z: number };
  readonly solvableBy: readonly AbilityKind[] = ['cut', 'smash'];
  cleared = false;
  private readonly vines: VinePart[] = [];
  private readonly group = new THREE.Group();
  private clearAnim = -1;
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

    const mat = new THREE.MeshStandardMaterial({ color: 0x2e5c2e, roughness: 0.9, flatShading: true });
    const matDark = new THREE.MeshStandardMaterial({ color: 0x1f4020, roughness: 0.95, flatShading: true });
    const matLeaf = new THREE.MeshStandardMaterial({ color: 0x4c8a3c, roughness: 0.85, flatShading: true });

    // Tangled vertical vines spanning the path: leaning trunks + crossing bars.
    const layout: Array<[number, number, number, number, number]> = [
      // [offsetX, offsetZ, height, lean, radius]
      [0, 0, 7.5, 0.12, 0.75],
      [-2.6, 1.4, 6.8, -0.2, 0.6],
      [2.4, -1.2, 7.1, 0.18, 0.65],
      [-1.2, -2.8, 5.9, -0.1, 0.5],
      [1.4, 2.6, 6.2, 0.24, 0.55],
      [-3.6, -1.0, 5.2, -0.28, 0.45],
      [3.6, 1.8, 5.5, 0.3, 0.45],
    ];
    for (const [ox, oz, h, lean, r] of layout) {
      const geo = new THREE.CylinderGeometry(r * 0.7, r, h, 6);
      const mesh = new THREE.Mesh(geo, ox > 0 ? mat : matDark);
      const px = bx + ox;
      const pz = bz + oz;
      mesh.position.set(px, terrain.height(px, pz) + h * 0.5, pz);
      mesh.rotation.set(lean, ox * 0.4, lean * 1.4);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      this.vines.push({ mesh, base: mesh.scale.clone() });
    }
    // Leaf clusters for volume.
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2 + 0.4;
      const geo = new THREE.IcosahedronGeometry(1, 0);
      const mesh = new THREE.Mesh(geo, matLeaf);
      const px = bx + Math.cos(ang) * 2.6;
      const pz = bz + Math.sin(ang) * 2.6;
      mesh.position.set(px, terrain.height(px, pz) + 2.2 + (i % 3) * 1.1, pz);
      mesh.scale.setScalar(1.2 + (i % 4) * 0.35);
      mesh.castShadow = true;
      this.group.add(mesh);
      this.vines.push({ mesh, base: mesh.scale.clone() });
    }
    scene.add(this.group);
  }

  distTo(x: number, z: number): number {
    return Math.hypot(x - this.center.x, z - this.center.z);
  }

  collides(x: number, z: number): boolean {
    return !this.cleared && this.distTo(x, z) < COLLISION_RADIUS;
  }

  resolve(x: number, z: number): { x: number; z: number } {
    if (!this.collides(x, z)) return { x, z };
    const dx = x - this.center.x;
    const dz = z - this.center.z;
    const d = Math.hypot(dx, dz) || 1e-4;
    const push = COLLISION_RADIUS / d;
    return { x: this.center.x + dx * push, z: this.center.z + dz * push };
  }

  announceOnce(x: number, z: number): boolean {
    if (this.announced || this.cleared) return false;
    if (this.distTo(x, z) < 16) {
      this.announced = true;
      return true;
    }
    return false;
  }

  /** Clear the thicket (instant = restore from save). */
  clear(instant = false): void {
    if (this.cleared) return;
    this.cleared = true;
    if (instant) {
      this.clearAnim = -1;
      for (const v of this.vines) v.mesh.visible = false;
    } else {
      this.clearAnim = 0;
    }
  }

  /** Animate the clearing burst. Call every frame. */
  update(dt: number): void {
    if (this.clearAnim < 0) return;
    this.clearAnim += dt;
    const t = Math.min(1, this.clearAnim / 0.75);
    for (const v of this.vines) {
      v.mesh.scale.copy(v.base).multiplyScalar(Math.max(0.001, 1 - t));
    }
    if (t >= 1) {
      for (const v of this.vines) v.mesh.visible = false;
      this.clearAnim = -1;
    }
  }

  dispose(): void {
    this.scene.remove(this.group);
    for (const v of this.vines) {
      v.mesh.geometry.dispose();
      const m = v.mesh.material;
      if (Array.isArray(m)) m.forEach((mm) => mm.dispose());
      else m.dispose();
    }
  }
}
