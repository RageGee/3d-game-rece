/**
 * Stylized water surface: a large plane at sea level that follows the player,
 * with gentle procedural waves.
 */
import * as THREE from 'three';
import { SEA_LEVEL } from '../world/terrain';

const SIZE = 1600;
const SEG = 72;

export class Water {
  readonly mesh: THREE.Mesh;
  private readonly base: Float32Array;
  private time = 0;

  constructor(scene: THREE.Scene) {
    const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    this.base = new Float32Array(pos.array);

    const mat = new THREE.MeshStandardMaterial({
      color: 0x2f7fa8,
      transparent: true,
      opacity: 0.82,
      roughness: 0.22,
      metalness: 0.05,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.receiveShadow = true;
    this.mesh.renderOrder = 1;
    scene.add(this.mesh);
  }

  /** Animate waves and keep the plane centred near the player (snapped). */
  update(dt: number, px: number, pz: number): void {
    this.time += dt;
    const snap = 32;
    this.mesh.position.set(
      Math.round(px / snap) * snap,
      SEA_LEVEL,
      Math.round(pz / snap) * snap,
    );

    const pos = this.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    const t = this.time;
    for (let i = 0; i < arr.length; i += 3) {
      const x = this.base[i];
      const z = this.base[i + 2];
      arr[i + 1] =
        Math.sin(x * 0.055 + t * 1.15) * 0.16 +
        Math.sin(z * 0.042 - t * 0.9) * 0.13 +
        Math.sin((x + z) * 0.021 + t * 0.55) * 0.22;
    }
    pos.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
  }
}
