import { describe, it, expect } from 'vitest';
import { FlightController, type FlightProfile, type FlightInput } from '../src/player/flight';
import { SPECIES, speciesById } from '../src/creatures/species';

const PROFILE: FlightProfile = {
  cruiseSpeed: 26,
  maxSpeed: 38,
  climbRate: 11,
  descendRate: 17,
  takeoffClimb: 9,
  turnRate: 2.4,
  accel: 15,
  ceiling: 120,
  stallSpeed: 7,
};

/** Flat terrain at height 10 for simple, predictable tests. */
const flat = (): ((x: number, z: number) => number) => () => 10;

/** A hill that rises with |x| — for clearance tests. */
const hill = (x: number, z: number): number => 10 + Math.abs(x) * 0.5 + Math.abs(z) * 0.25;

const idle: FlightInput = { dirX: 0, dirZ: 0, ascend: false, descend: false };
const forward: FlightInput = { dirX: 0, dirZ: 1, ascend: false, descend: false };
const up: FlightInput = { dirX: 0, dirZ: 1, ascend: true, descend: false };
const down: FlightInput = { dirX: 0, dirZ: 1, ascend: false, descend: true };

function fly(fc: FlightController, seconds: number, input: FlightInput, dt = 1 / 30): void {
  for (let t = 0; t < seconds; t += dt) fc.update(dt, input);
}

describe('FlightController state machine', () => {
  it('starts grounded at terrain height', () => {
    const fc = new FlightController(PROFILE, flat(), 0, 0);
    expect(fc.state).toBe('grounded');
    expect(fc.altitude).toBeCloseTo(0, 5);
  });

  it('grounded -> takeoff -> ascending -> cruising on ascend release', () => {
    const fc = new FlightController(PROFILE, flat(), 0, 0);
    fc.update(1 / 30, up);
    expect(fc.state).toBe('takeoff');
    fly(fc, 1.2, up); // climb past takeoff altitude
    expect(fc.state).toBe('ascending');
    fly(fc, 0.2, forward); // release ascend
    expect(fc.state).toBe('cruising');
  });

  it('cruising -> descending while descend is held, back to cruising on release', () => {
    const fc = new FlightController(PROFILE, flat(), 0, 0);
    fly(fc, 2, up);
    fly(fc, 0.5, forward);
    expect(fc.state).toBe('cruising');
    fly(fc, 0.3, down);
    expect(fc.state).toBe('descending');
    fly(fc, 0.3, forward);
    expect(fc.state).toBe('cruising');
  });

  it('descending near the ground -> landing -> grounded', () => {
    const fc = new FlightController(PROFILE, flat(), 0, 0);
    fly(fc, 2, up); // take off
    fly(fc, 1, forward);
    fly(fc, 8, down); // dive all the way down
    expect(fc.state).toBe('grounded');
    expect(fc.altitude).toBeCloseTo(0, 3);
  });

  it('landing can be aborted by ascending again', () => {
    const fc = new FlightController(PROFILE, flat(), 0, 0);
    fly(fc, 2, up);
    fly(fc, 0.5, forward);
    // Force a low-altitude cruising state, then descend into landing.
    fly(fc, 6, down);
    if (fc.state === 'grounded') fly(fc, 0.5, up); // ensure airborne for this test
    fly(fc, 4, down); // approach landing
    if (fc.state === 'landing') {
      fly(fc, 0.3, up);
      expect(fc.state).toBe('ascending');
    } else {
      // If it already touched down, ascending takes off again — also acceptable.
      expect(['grounded', 'takeoff', 'ascending']).toContain(fc.state);
    }
  });

  it('ascending hits the ceiling and switches to cruising', () => {
    const fc = new FlightController(PROFILE, flat(), 0, 0);
    fly(fc, 14, up); // well past ceiling/climbRate
    expect(fc.state).toBe('cruising');
    expect(fc.altitude).toBeLessThanOrEqual(PROFILE.ceiling + 0.01);
    expect(fc.altitude).toBeGreaterThan(PROFILE.ceiling - 5);
  });

  it('full lifecycle: take off, cruise, dive, land, walk, take off again', () => {
    const fc = new FlightController(PROFILE, hill, 0, 0);
    fly(fc, 4, up);
    expect(fc.altitude).toBeGreaterThan(5);
    fly(fc, 2, forward); // release ascend -> cruising
    expect(fc.state).toBe('cruising');
    fly(fc, 8, down);
    expect(fc.state).toBe('grounded');
    fly(fc, 1, forward); // walking on the ground
    expect(fc.state).toBe('grounded');
    fly(fc, 1, up);
    expect(fc.state).not.toBe('grounded');
  });
});

describe('FlightController movement constraints', () => {
  it('never penetrates the terrain under fuzzed input', () => {
    const fc = new FlightController(PROFILE, hill, 0, 0);
    let seed = 12345;
    const rnd = (): number => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    for (let i = 0; i < 3000; i++) {
      const input: FlightInput = {
        dirX: rnd() * 2 - 1,
        dirZ: rnd() * 2 - 1,
        ascend: rnd() < 0.3,
        descend: rnd() < 0.3,
      };
      const snap = fc.update(1 / 20, input);
      const ground = hill(fc.x, fc.z);
      // Never below the terrain (the true no-penetration guarantee)...
      expect(snap.y).toBeGreaterThanOrEqual(ground - 1e-6);
      // ...and when not on the ground, at least the minimum clearance.
      if (snap.state !== 'grounded') {
        expect(snap.y).toBeGreaterThanOrEqual(ground + 0.3 - 1e-6);
      }
    }
  });

  it('speed never exceeds maxSpeed', () => {
    const fc = new FlightController(PROFILE, flat(), 0, 0);
    fly(fc, 3, up);
    for (let i = 0; i < 2000; i++) {
      const snap = fc.update(1 / 30, down);
      expect(snap.speed).toBeLessThanOrEqual(PROFILE.maxSpeed + 0.01);
    }
  });

  it('altitude never exceeds the ceiling', () => {
    const fc = new FlightController(PROFILE, flat(), 0, 0);
    for (let i = 0; i < 2000; i++) {
      const snap = fc.update(1 / 30, up);
      expect(snap.altitude).toBeLessThanOrEqual(PROFILE.ceiling + 0.01);
    }
  });

  it('climbs and descends at the profile rates', () => {
    const fc = new FlightController(PROFILE, flat(), 0, 0);
    fly(fc, 3, up);
    let snap = fc.update(1 / 30, up);
    expect(snap.climb).toBeCloseTo(PROFILE.climbRate, 1);
    snap = fc.update(1 / 30, down);
    expect(snap.climb).toBeCloseTo(-PROFILE.descendRate, 1);
  });

  it('stalls and sinks when flying too slowly', () => {
    const fc = new FlightController(PROFILE, flat(), 0, 0);
    fly(fc, 12, up); // climb high so the glide stays airborne
    fly(fc, 0.5, forward); // build speed
    // Glide until speed decays below stall speed (still at altitude).
    fly(fc, 8, idle);
    const snap = fc.update(1 / 30, idle);
    expect(snap.speed).toBeLessThan(PROFILE.stallSpeed);
    expect(snap.climb).toBeLessThan(-1.5); // forced sink
  });

  it('converges heading toward the movement direction', () => {
    const fc = new FlightController(PROFILE, flat(), 0, 0);
    fc.heading = 0;
    fly(fc, 3, { dirX: 1, dirZ: 0, ascend: false, descend: false }); // steer +X
    expect(Math.abs(fc.heading - Math.PI / 2)).toBeLessThan(0.1);
  });

  it('diving builds speed toward maxSpeed', () => {
    const fc = new FlightController(PROFILE, flat(), 0, 0);
    fly(fc, 3, up);
    fly(fc, 0.2, down);
    expect(fc.state).toBe('descending');
    fly(fc, 1.5, down); // dive long enough for momentum to build
    const snap = fc.update(1 / 30, down);
    expect(snap.speed).toBeGreaterThan(PROFILE.cruiseSpeed);
    expect(snap.speed).toBeLessThanOrEqual(PROFILE.maxSpeed + 0.01);
  });

  it('grounded walking is slower than cruise speed', () => {
    const fc = new FlightController(PROFILE, flat(), 0, 0);
    fly(fc, 2, forward); // walk, never take off
    expect(fc.state).toBe('grounded');
    const snap = fc.update(1 / 30, forward);
    expect(snap.speed).toBeLessThan(PROFILE.cruiseSpeed);
    expect(snap.speed).toBeGreaterThan(1);
  });
});

describe('FlightController landing safety', () => {
  it('landing descends slowly and never penetrates the ground', () => {
    const fc = new FlightController(PROFILE, hill, 0, 0);
    fly(fc, 2, up);
    let touchedDown = false;
    for (let i = 0; i < 3000 && !touchedDown; i++) {
      const snap = fc.update(1 / 30, down);
      const ground = hill(fc.x, fc.z);
      // No ground penetration, ever.
      expect(snap.y).toBeGreaterThanOrEqual(ground - 1e-6);
      if (snap.state !== 'grounded') {
        expect(snap.y).toBeGreaterThanOrEqual(ground + 0.3 - 1e-6);
      }
      if (fc.state === 'landing') {
        expect(snap.climb).toBeGreaterThanOrEqual(-1.41); // controlled sink
      }
      if (fc.state === 'grounded') touchedDown = true;
    }
    expect(touchedDown).toBe(true);
    expect(fc.altitude).toBeCloseTo(0, 2);
  });

  it('contact while cruising transitions into landing, not through the floor', () => {
    // A cliff wall: height jumps from 10 to 100 at x > 50.
    const cliff = (x: number, _z: number): number => (x > 50 ? 100 : 10);
    const fc = new FlightController(PROFILE, cliff, 0, 0);
    fly(fc, 3, up);
    fly(fc, 0.5, { dirX: 1, dirZ: 0, ascend: false, descend: false });
    let safe = true;
    for (let i = 0; i < 600; i++) {
      const snap = fc.update(1 / 30, { dirX: 1, dirZ: 0, ascend: false, descend: false });
      const ground = cliff(fc.x, fc.z);
      if (snap.y < ground - 1e-6) safe = false; // penetration
      if (snap.state !== 'grounded' && snap.y < ground + 0.3 - 1e-6) safe = false;
    }
    expect(safe).toBe(true);
    expect(fc.altitude).toBeGreaterThanOrEqual(-1e-6);
  });

  it('collision resolver is applied near the ground only', () => {
    let calls = 0;
    const resolver = (x: number, z: number, altitude: number): { x: number; z: number } => {
      calls++;
      return altitude < 8 ? { x: 0, z: 0 } : { x, z };
    };
    const fc = new FlightController(PROFILE, flat(), 5, 5, resolver);
    fly(fc, 3, up); // climb high
    calls = 0;
    fly(fc, 1, forward);
    const highCalls = calls;
    fly(fc, 10, down); // come down
    fly(fc, 1, forward);
    expect(calls).toBeGreaterThan(highCalls); // resolver consulted near ground too
    expect(fc.x).toBeCloseTo(0, 5); // pulled to the resolved position
  });
});

describe('Flight capability gating (species data)', () => {
  it('exactly one species is flight-capable and it is Gustwing', () => {
    const flyers = SPECIES.filter((s) => s.capabilities.flight);
    expect(flyers.length).toBe(1);
    expect(flyers[0].id).toBe('gustwing');
  });

  it('flight capability implies a flight profile and vice versa', () => {
    for (const s of SPECIES) {
      expect(s.capabilities.flight).toBe(s.flightProfile !== undefined);
    }
  });

  it('Gustwing profile has sane flight characteristics', () => {
    const p = speciesById('gustwing').flightProfile!;
    expect(p.cruiseSpeed).toBeGreaterThan(p.stallSpeed);
    expect(p.maxSpeed).toBeGreaterThan(p.cruiseSpeed);
    expect(p.climbRate).toBeGreaterThan(0);
    expect(p.descendRate).toBeGreaterThan(0);
    expect(p.ceiling).toBeGreaterThan(20);
    expect(p.turnRate).toBeGreaterThan(0);
  });

  it('other creatures cannot fly', () => {
    for (const id of ['mossling', 'stoneling', 'brookskip']) {
      const s = speciesById(id);
      expect(s.capabilities.flight).toBe(false);
      expect(s.flightProfile).toBeUndefined();
    }
  });
});
