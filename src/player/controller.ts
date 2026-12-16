/**
 * Third-person player controller: camera-relative movement, gravity, jumping,
 * terrain following, simple water floating, and slope handling.
 */
import { Terrain, SEA_LEVEL, clamp, sstep } from '../world/terrain';
import type { Input } from '../core/input';

const WALK_SPEED = 9.5;
const SPRINT_SPEED = 16.5;
const ACCEL = 60;
const FRICTION = 10;
const GRAVITY = -26;
const JUMP_SPEED = 10.5;
const WATER_DRAG = 0.9;

export class PlayerController {
  readonly position = { x: 0, y: 0, z: 0 };
  readonly velocity = { x: 0, y: 0, z: 0 };
  /** Facing direction (radians, y-axis). */
  facing = 0;
  onGround = false;
  inWater = false;
  /** Procedural walk cycle phase. */
  walkPhase = 0;
  /** 0..1 how much the player is moving (for animation blending). */
  moveBlend = 0;

  constructor(
    private readonly terrain: Terrain,
    spawn?: { x: number; y: number; z: number },
  ) {
    const s = spawn ?? terrain.spawnPoint();
    this.position.x = s.x;
    this.position.y = s.y;
    this.position.z = s.z;
  }

  /** Head position for the camera target. */
  headY(): number {
    return this.position.y + 1.62;
  }

  update(dt: number, input: Input, cameraYaw: number): void {
    // --- Desired movement direction (camera-relative) ---
    let fwd = 0;
    let strafe = 0;
    if (input.isDown('KeyW') || input.isDown('ArrowUp')) fwd += 1;
    if (input.isDown('KeyS') || input.isDown('ArrowDown')) fwd -= 1;
    if (input.isDown('KeyD') || input.isDown('ArrowRight')) strafe += 1;
    if (input.isDown('KeyA') || input.isDown('ArrowLeft')) strafe -= 1;

    const mag = Math.hypot(fwd, strafe);
    let targetVx = 0;
    let targetVz = 0;
    if (mag > 1e-4) {
      fwd /= mag;
      strafe /= mag;
      const sin = Math.sin(cameraYaw);
      const cos = Math.cos(cameraYaw);
      // Camera forward on the ground plane.
      const dirX = -sin * fwd + cos * strafe;
      const dirZ = -cos * fwd - sin * strafe;
      const speed = input.isDown('ShiftLeft') || input.isDown('ShiftRight')
        ? SPRINT_SPEED
        : WALK_SPEED;
      const waterSpeed = this.inWater ? 0.55 : 1;
      targetVx = dirX * speed * waterSpeed;
      targetVz = dirZ * speed * waterSpeed;
      this.facing = Math.atan2(dirX, dirZ);
    }

    // --- Horizontal acceleration / friction ---
    const accel = this.onGround ? ACCEL : ACCEL * 0.45;
    this.velocity.x += (targetVx - this.velocity.x) * clamp(accel * dt / WALK_SPEED, 0, 1);
    this.velocity.z += (targetVz - this.velocity.z) * clamp(accel * dt / WALK_SPEED, 0, 1);
    if (mag < 1e-4 && this.onGround) {
      const f = Math.exp(-FRICTION * dt);
      this.velocity.x *= f;
      this.velocity.z *= f;
    }

    // --- Vertical physics ---
    const groundY = this.terrain.height(this.position.x, this.position.z);
    const waterDepth = SEA_LEVEL - groundY;
    this.inWater = waterDepth > 0.9 && this.position.y < SEA_LEVEL + 0.35;

    if (this.inWater) {
      // Gentle buoyancy: float near the surface, damped motion.
      const floatY = SEA_LEVEL - 0.55;
      this.velocity.y += (floatY - this.position.y) * 6 * dt;
      this.velocity.y *= Math.exp(-WATER_DRAG * 8 * dt);
      if (input.isDown('Space')) this.velocity.y += 14 * dt;
    } else {
      this.velocity.y += GRAVITY * dt;
      if (input.isDown('Space') && this.onGround) {
        this.velocity.y = JUMP_SPEED;
        this.onGround = false;
      }
    }

    // --- Integrate & collide with the height field ---
    this.position.x += this.velocity.x * dt;
    this.position.y += this.velocity.y * dt;
    this.position.z += this.velocity.z * dt;

    const ground = this.terrain.height(this.position.x, this.position.z);
    if (this.position.y <= ground + 0.02) {
      this.position.y = ground + 0.02;
      if (this.velocity.y < 0) this.velocity.y = 0;
      this.onGround = true;

      // Slide down steep slopes instead of climbing walls.
      const slope = this.terrain.slope(this.position.x, this.position.z);
      const slide = sstep(0.72, 1.15, slope);
      if (slide > 0.01) {
        const n = this.terrain.normal(this.position.x, this.position.z);
        this.velocity.x += n.x * 26 * slide * dt;
        this.velocity.z += n.z * 26 * slide * dt;
      }
    } else {
      this.onGround = false;
    }

    // --- Animation state ---
    const planar = Math.hypot(this.velocity.x, this.velocity.z);
    this.moveBlend += (clamp(planar / WALK_SPEED, 0, 1.2) - this.moveBlend) * clamp(8 * dt, 0, 1);
    this.walkPhase += planar * dt * 1.35;
  }
}
