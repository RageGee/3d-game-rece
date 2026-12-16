/**
 * Reusable aerial traversal controller.
 *
 * Species-agnostic: every flying creature supplies a FlightProfile with its own
 * characteristics (speed, climb rate, ceiling, stall behaviour). The controller
 * owns a full flight state machine:
 *
 *   grounded -> takeoff -> ascending <-> cruising <-> descending -> landing -> grounded
 *
 * Design rules:
 * - 3D movement with momentum: horizontal velocity is smoothed toward the
 *   camera-relative input direction; turning is rate-limited.
 * - Terrain clearance: altitude never drops below MIN_CLEARANCE, so ground
 *   penetration is impossible even with large time steps.
 * - Flight limitation (no stamina — the game has no resource systems):
 *   a climb-rate ceiling, an absolute ceiling above terrain, and a stall —
 *   fly below `stallSpeed` and the creature sinks until speed recovers.
 * - Safe landing: near the ground the controller enters a controlled landing
 *   descent and snaps to the surface at low speed.
 *
 * The controller is pure math over an injected height sampler, so it runs and
 * is tested headlessly.
 */

export interface FlightProfile {
  /** Horizontal cruise speed (world units/s). */
  cruiseSpeed: number;
  /** Top speed (reached in a dive). */
  maxSpeed: number;
  /** Vertical speed while climbing (u/s). */
  climbRate: number;
  /** Vertical speed while descending (u/s). */
  descendRate: number;
  /** Vertical speed during the initial takeoff (u/s). */
  takeoffClimb: number;
  /** Heading turn rate (rad/s). */
  turnRate: number;
  /** Horizontal acceleration (u/s²). */
  accel: number;
  /** Maximum altitude above terrain (u). */
  ceiling: number;
  /** Below this horizontal speed the flyer stalls and sinks (u/s). */
  stallSpeed: number;
}

export type FlightState =
  | 'grounded'
  | 'takeoff'
  | 'ascending'
  | 'cruising'
  | 'descending'
  | 'landing';

export interface FlightInput {
  /** Desired horizontal direction (camera-relative), need not be normalized. */
  dirX: number;
  dirZ: number;
  /** Hold to climb. */
  ascend: boolean;
  /** Hold to descend / dive. */
  descend: boolean;
}

export interface FlightSnapshot {
  x: number;
  y: number;
  z: number;
  heading: number;
  state: FlightState;
  /** Height above terrain. */
  altitude: number;
  /** Current horizontal speed (u/s). */
  speed: number;
  /** Current vertical speed (u/s, +up). */
  climb: number;
  /** Suggested visual tilt: pitch (rad, +nose down) and roll (rad). */
  pitch: number;
  roll: number;
}

export type CollisionResolver = (x: number, z: number, altitude: number) => { x: number; z: number };

const MIN_CLEARANCE = 0.35;
const TAKEOFF_ALTITUDE = 2.5;
const LANDING_ALTITUDE = 2.2;
/** Touchdown threshold must sit ABOVE MIN_CLEARANCE, or the clamp pins the
 *  flyer just off the ground and 'grounded' can never be reached. */
const LANDING_TOUCHDOWN = 0.4;
const LANDING_SINK = -1.4;
const WALK_FACTOR = 0.5; // grounded walk speed as a fraction of cruise
const STALL_SINK = -2.4;
const GLIDE_DRAG = 0.22; // 1/s speed decay without input
const TRIM_SINK = -0.35; // gentle sink while cruising hands-off

export class FlightController {
  x: number;
  y: number;
  z: number;
  heading = 0;

  private vx = 0;
  private vy = 0;
  private vz = 0;
  private _state: FlightState = 'grounded';
  private prevHeading = 0;
  private readonly height: (x: number, z: number) => number;
  private readonly resolve: CollisionResolver;
  constructor(
    readonly profile: FlightProfile,
    height: (x: number, z: number) => number,
    startX: number,
    startZ: number,
    resolve?: CollisionResolver,
  ) {
    this.height = height;
    this.resolve = resolve ?? ((x, z) => ({ x, z }));
    this.x = startX;
    this.z = startZ;
    this.y = height(startX, startZ);
  }

  get state(): FlightState {
    return this._state;
  }

  get altitude(): number {
    return this.y - this.height(this.x, this.z);
  }

  /** Advance one time step. `dt` should already be clamped by the caller. */
  update(dt: number, input: FlightInput): FlightSnapshot {
    const p = this.profile;
    const ground = this.height(this.x, this.z);
    const alt = this.y - ground;
    const dirMag = Math.hypot(input.dirX, input.dirZ);
    const hasDir = dirMag > 1e-4;
    const dirX = hasDir ? input.dirX / dirMag : 0;
    const dirZ = hasDir ? input.dirZ / dirMag : 0;

    // ----- State transitions -----
    switch (this._state) {
      case 'grounded':
        if (input.ascend) this._state = 'takeoff';
        break;
      case 'takeoff':
        if (alt >= TAKEOFF_ALTITUDE) this._state = 'ascending';
        break;
      case 'ascending':
        if (alt >= p.ceiling) this._state = 'cruising';
        else if (input.descend) this._state = 'descending';
        else if (!input.ascend) this._state = 'cruising';
        break;
      case 'cruising':
        if (input.descend) this._state = 'descending';
        else if (input.ascend && alt < p.ceiling) this._state = 'ascending';
        else if (alt <= LANDING_ALTITUDE && this.vy <= 0.5) this._state = 'landing';
        break;
      case 'descending':
        if (input.ascend && !input.descend) this._state = 'ascending';
        else if (!input.descend) this._state = 'cruising';
        else if (alt <= LANDING_ALTITUDE) this._state = 'landing';
        break;
      case 'landing':
        if (input.ascend) this._state = 'ascending'; // aborted landing
        else if (alt <= LANDING_TOUCHDOWN) {
          this._state = 'grounded';
          this.y = ground;
          this.vy = 0;
        }
        break;
    }

    // ----- Horizontal movement (momentum) -----
    let targetSpeed: number;
    switch (this._state) {
      case 'grounded':
        targetSpeed = p.cruiseSpeed * WALK_FACTOR;
        break;
      case 'landing':
        targetSpeed = p.cruiseSpeed * 0.4;
        break;
      case 'descending':
        // Gravity assist: diving builds speed up to maxSpeed.
        targetSpeed = Math.min(p.maxSpeed, p.cruiseSpeed * 1.25);
        break;
      default:
        targetSpeed = p.cruiseSpeed;
    }

    const targetVx = hasDir ? dirX * targetSpeed : 0;
    const targetVz = hasDir ? dirZ * targetSpeed : 0;
    const k = Math.min(1, (p.accel * dt) / Math.max(1, p.cruiseSpeed));
    if (hasDir) {
      this.vx += (targetVx - this.vx) * k;
      this.vz += (targetVz - this.vz) * k;
    } else {
      // Glide: speed decays slowly instead of stopping dead.
      const decay = Math.exp(-GLIDE_DRAG * dt);
      this.vx *= decay;
      this.vz *= decay;
    }
    // Hard speed cap.
    const hSpeed = Math.hypot(this.vx, this.vz);
    const cap = p.maxSpeed;
    if (hSpeed > cap) {
      this.vx = (this.vx / hSpeed) * cap;
      this.vz = (this.vz / hSpeed) * cap;
    }

    // Heading: turn toward the velocity direction at a limited rate.
    if (hSpeed > 0.5) {
      const desired = Math.atan2(this.vx, this.vz);
      let diff = desired - this.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.heading += diff * Math.min(1, p.turnRate * dt);
    } else if (hasDir) {
      const desired = Math.atan2(dirX, dirZ);
      let diff = desired - this.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.heading += diff * Math.min(1, p.turnRate * dt);
    }

    // ----- Vertical movement -----
    switch (this._state) {
      case 'grounded':
        this.vy = 0;
        break;
      case 'takeoff':
        this.vy = p.takeoffClimb;
        break;
      case 'ascending':
        this.vy = input.descend ? 0 : p.climbRate;
        break;
      case 'descending':
        this.vy = -p.descendRate;
        break;
      case 'cruising':
        this.vy = input.ascend && !input.descend ? p.climbRate * 0.6 : TRIM_SINK;
        break;
      case 'landing':
        this.vy = LANDING_SINK;
        break;
    }

    // Stall: flying too slow forces a sink (the flight limitation).
    const airborne =
      this._state === 'ascending' || this._state === 'cruising' || this._state === 'descending';
    if (airborne && Math.hypot(this.vx, this.vz) < p.stallSpeed) {
      this.vy = Math.min(this.vy, STALL_SINK);
    }

    // Ceiling clamp.
    const ceilingY = ground + p.ceiling;
    if (this.y + this.vy * dt > ceilingY) {
      this.y = ceilingY;
      if (this.vy > 0) this.vy = 0;
    }

    // ----- Integrate -----
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.z += this.vz * dt;

    // Terrain clearance: can never penetrate the ground.
    const groundNow = this.height(this.x, this.z);
    if (this.y < groundNow + MIN_CLEARANCE) {
      this.y = groundNow + MIN_CLEARANCE;
      if (this.vy < 0) {
        if (this._state === 'landing' || this._state === 'grounded') {
          this.vy = 0;
        } else if (this._state !== 'takeoff' && this._state !== 'ascending') {
          // Unexpected contact while cruising/descending: settle into landing.
          this._state = 'landing';
        } else {
          this.vy = 0;
        }
      }
    }
    if (this._state === 'grounded') {
      this.y = groundNow;
    }

    // Obstacle collision (2D, e.g. the boulder gate) — only near the ground.
    const altNow = this.y - groundNow;
    const fixed = this.resolve(this.x, this.z, altNow);
    this.x = fixed.x;
    this.z = fixed.z;

    // ----- Snapshot (for visuals/HUD) -----
    const speed = Math.hypot(this.vx, this.vz);
    const roll = clamp(
      -((speed > 1 ? shortestAngle(this.heading - this.prevHeading) : 0) / Math.max(dt, 1e-4)) * 0.05,
      -0.6,
      0.6,
    );
    this.prevHeading = this.heading;
    const pitch = clamp(-this.vy * 0.045, -0.55, 0.55);

    return {
      x: this.x,
      y: this.y,
      z: this.z,
      heading: this.heading,
      state: this._state,
      altitude: altNow,
      speed,
      climb: this.vy,
      pitch,
      roll,
    };
  }
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

function shortestAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
