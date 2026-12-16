/**
 * Third-person orbit camera with terrain collision (zoom-in when blocked).
 */
import * as THREE from 'three';
import { clamp } from '../world/terrain';
import type { Terrain } from '../world/terrain';
import type { Input } from '../core/input';
import type { PlayerController } from './controller';

const SENSITIVITY = 1;
const MIN_DIST = 2.6;
const MAX_DIST = 18;
const DEFAULT_DIST = 8.5;
const MIN_PITCH = -1.15;
const MAX_PITCH = 1.32;

export class CameraRig {
  yaw = Math.PI * 0.25;
  pitch = 0.32;
  distance = DEFAULT_DIST;

  private readonly target = new THREE.Vector3();
  private readonly desired = new THREE.Vector3();

  constructor(
    private readonly camera: THREE.PerspectiveCamera,
    private readonly terrain: Terrain,
    private readonly player: PlayerController,
  ) {}

  update(dt: number, input: Input): void {
    // Mouse look.
    const look = input.consumeLook();
    this.yaw -= look.yaw * SENSITIVITY;
    this.pitch = clamp(this.pitch + look.pitch * SENSITIVITY, MIN_PITCH, MAX_PITCH);

    // Wheel zoom.
    this.distance = clamp(this.distance + input.consumeZoom() * 6, MIN_DIST, MAX_DIST);

    // Target: slightly above the player's head.
    this.target.set(this.player.position.x, this.player.headY() + 0.35, this.player.position.z);

    // Spherical offset.
    const cosP = Math.cos(this.pitch);
    this.desired.set(
      this.target.x + Math.sin(this.yaw) * cosP * this.distance,
      this.target.y + Math.sin(this.pitch) * this.distance,
      this.target.z + Math.cos(this.yaw) * cosP * this.distance,
    );

    // Terrain collision: march from target toward the desired camera position
    // and pull the camera in front of any terrain that would block the view.
    const steps = 10;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const x = this.target.x + (this.desired.x - this.target.x) * t;
      const y = this.target.y + (this.desired.y - this.target.y) * t;
      const z = this.target.z + (this.desired.z - this.target.z) * t;
      const ground = this.terrain.height(x, z) + 0.45;
      if (y < ground) {
        this.desired.set(x, Math.max(ground, y + 0.2), z);
        break;
      }
    }

    // Smooth follow.
    const k = 1 - Math.exp(-dt * 11);
    this.camera.position.lerp(this.desired, k);
    this.camera.lookAt(this.target);
  }

  /** Yaw used for movement basis (camera forward). */
  movementYaw(): number {
    return this.yaw;
  }
}
