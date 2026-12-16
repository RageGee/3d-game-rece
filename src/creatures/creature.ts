/**
 * Creature entity: position/heading, a small AI state machine, and the bridge
 * between species data and the procedural model.
 *
 * AI states: idle -> wander -> (flee | approach | follow) -> idle ...
 * Simulation is intentionally cheap: steering + terrain snapping, no rigid
 * body physics.
 */
import * as THREE from 'three';
import type { SpeciesDef } from './species';
import { buildCreatureModel, type CreatureModel, type AnimState } from './models';
import type { Terrain } from '../world/terrain';

export type CreatureState = 'idle' | 'wander' | 'flee' | 'approach' | 'follow';

export class Creature {
  readonly model: CreatureModel;
  state: CreatureState = 'idle';
  heading: number;
  position: THREE.Vector3;
  /** Whether this creature has joined the player's party. */
  recruited = false;
  /** True while a FlightController drives this creature's pose each frame. */
  flightPosed = false;

  private stateTime = 0;
  private readonly target = new THREE.Vector3();
  private anim: AnimState = { phase: 0, speed: 0, alert: 0 };

  constructor(
    readonly species: SpeciesDef,
    x: number,
    z: number,
    private readonly terrain: Terrain,
    private readonly rng: () => number,
  ) {
    this.position = new THREE.Vector3(x, terrain.height(x, z), z);
    this.heading = rng() * Math.PI * 2;
    this.model = buildCreatureModel(species);
    this.model.root.position.copy(this.position);
    this.model.root.rotation.y = this.heading;
    this.pickIdle();
  }

  private pickIdle(): void {
    this.state = 'idle';
    this.stateTime = 0.8 + this.rng() * 2.6;
  }

  private pickWander(): void {
    this.state = 'wander';
    const angle = this.rng() * Math.PI * 2;
    const dist = 8 + this.rng() * 22;
    this.target.set(
      this.position.x + Math.cos(angle) * dist,
      0,
      this.position.z + Math.sin(angle) * dist,
    );
    this.stateTime = 14;
  }

  /** Distance to the player in the XZ plane. */
  private distTo(px: number, pz: number): number {
    return Math.hypot(px - this.position.x, pz - this.position.z);
  }

  /**
   * Update AI + visuals.
   * @param followTarget world position to follow when recruited (null for wild).
   */
  update(
    dt: number,
    px: number,
    pz: number,
    followTarget: { x: number; z: number } | null,
  ): void {
    // A flying mount's pose comes entirely from the FlightController (poseFlight).
    if (this.flightPosed) return;
    const sp = this.species;
    let moveSpeed = 0;

    if (this.recruited) {
      if (followTarget) {
        // Follow behind the player.
        const d = Math.hypot(followTarget.x - this.position.x, followTarget.z - this.position.z);
        if (d > 3.2) {
          this.state = 'follow';
          const ang = Math.atan2(followTarget.x - this.position.x, followTarget.z - this.position.z);
          this.steerToward(ang, dt);
          moveSpeed = Math.min(sp.runSpeed, sp.speed * 1.35 + d * 0.25);
          this.position.x += Math.sin(this.heading) * moveSpeed * dt;
          this.position.z += Math.cos(this.heading) * moveSpeed * dt;
        } else {
          this.state = 'idle';
        }
      } else {
        // Recruited but no follow target (e.g. mounted): hold position.
        this.state = 'idle';
      }
      this.anim.alert *= Math.exp(-dt * 2);
    } else {
      // Wild behaviour.
      const dist = this.distTo(px, pz);
      const noticed = dist < sp.detectRadius;

      if (noticed && sp.behaviour === 'shy' && dist < sp.detectRadius * 0.8) {
        // Flee away from the player.
        this.state = 'flee';
        const away = Math.atan2(this.position.x - px, this.position.z - pz);
        this.steerToward(away, dt);
        moveSpeed = sp.runSpeed;
        this.position.x += Math.sin(this.heading) * moveSpeed * dt;
        this.position.z += Math.cos(this.heading) * moveSpeed * dt;
        this.anim.alert += (1 - this.anim.alert) * Math.min(1, dt * 5);
      } else if (noticed && (sp.behaviour === 'curious' || sp.behaviour === 'playful') && dist > 3.4) {
        // Slowly approach the player.
        this.state = 'approach';
        const toward = Math.atan2(px - this.position.x, pz - this.position.z);
        this.steerToward(toward, dt);
        moveSpeed = sp.speed * 0.9;
        this.position.x += Math.sin(this.heading) * moveSpeed * dt;
        this.position.z += Math.cos(this.heading) * moveSpeed * dt;
        this.anim.alert += (0.55 - this.anim.alert) * Math.min(1, dt * 3);
      } else {
        this.anim.alert *= Math.exp(-dt * 1.6);
        this.stateTime -= dt;
        if (this.state === 'idle') {
          if (this.stateTime <= 0) this.pickWander();
        } else if (this.state === 'wander') {
          const d = Math.hypot(this.target.x - this.position.x, this.target.z - this.position.z);
          if (d < 1.6 || this.stateTime <= 0) {
            this.pickIdle();
          } else {
            const ang = Math.atan2(this.target.x - this.position.x, this.target.z - this.position.z);
            this.steerToward(ang, dt);
            moveSpeed = sp.speed;
            this.position.x += Math.sin(this.heading) * moveSpeed * dt;
            this.position.z += Math.cos(this.heading) * moveSpeed * dt;
          }
        } else {
          // Fell out of an interaction state.
          this.pickIdle();
        }
      }
    }

    // Terrain following.
    this.position.y = this.terrain.height(this.position.x, this.position.z);

    // Animation state.
    const targetBlend = Math.min(1, moveSpeed / sp.speed);
    this.anim.speed += (targetBlend - this.anim.speed) * Math.min(1, dt * 8);
    this.anim.phase += dt * (1.4 + moveSpeed * 0.55);
    this.model.update(dt, this.anim);

    this.model.root.position.copy(this.position);
    this.model.root.rotation.y = this.heading;
  }

  private steerToward(angle: number, dt: number): void {
    let diff = angle - this.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.heading += diff * Math.min(1, dt * 6);
  }

  /**
   * Player-controlled riding: move in the given XZ direction at speed.
   * Skips AI entirely; used while the player is mounted.
   */
  ride(dt: number, dirX: number, dirZ: number, speed: number): void {
    const moving = Math.hypot(dirX, dirZ) > 0.01;
    if (moving) {
      const angle = Math.atan2(dirX, dirZ);
      this.steerToward(angle, dt);
      // Steep ground slows the mount.
      const slope = this.terrain.slope(this.position.x, this.position.z);
      const slow = slope > 0.8 ? 0.45 : 1;
      this.position.x += Math.sin(this.heading) * speed * slow * dt;
      this.position.z += Math.cos(this.heading) * speed * slow * dt;
    }
    this.position.y = this.terrain.height(this.position.x, this.position.z);

    const targetBlend = moving ? 1 : 0;
    this.anim.speed += (targetBlend - this.anim.speed) * Math.min(1, dt * 6);
    this.anim.phase += dt * (1.4 + speed * 0.32 * this.anim.speed);
    this.model.update(dt, this.anim);
    this.model.root.position.copy(this.position);
    this.model.root.rotation.y = this.heading;
  }

  /**
   * Flight pose: the FlightController owns movement; this applies its
   * snapshot to the model with bank/pitch tilt and wing-flap animation.
   */
  poseFlight(dt: number, snap: { x: number; y: number; z: number; heading: number; speed: number; climb: number; pitch: number; roll: number }): void {
    this.position.set(snap.x, snap.y, snap.z);
    this.heading = snap.heading;

    // Flap harder with speed; glide animates gently.
    const targetBlend = Math.min(1, snap.speed / Math.max(1, this.species.speed * 3));
    this.anim.speed += (targetBlend - this.anim.speed) * Math.min(1, dt * 5);
    this.anim.phase += dt * (1.8 + this.anim.speed * 3.2);
    this.model.update(dt, this.anim);

    this.model.root.position.copy(this.position);
    this.model.root.rotation.set(snap.pitch, snap.heading, snap.roll);
  }

  dispose(): void {
    this.model.root.removeFromParent();
    this.model.root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.geometry.dispose();
        const m = mesh.material;
        if (Array.isArray(m)) m.forEach((mm) => mm.dispose());
        else m.dispose();
      }
    });
  }
}
