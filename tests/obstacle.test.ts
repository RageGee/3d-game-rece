import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { BoulderGate } from '../src/world/obstacle';
import { Terrain } from '../src/world/terrain';
import { seedFromString } from '../src/core/rng';

const terrain = new Terrain(seedFromString('whispering-vale'));
const scene = new THREE.Scene();

describe('BoulderGate (blocked shortcut)', () => {
  it('blocks movement near the pile until smashed', () => {
    const gate = new BoulderGate(scene, terrain, 100, 100);
    expect(gate.collides(gate.center.x, gate.center.z)).toBe(true);
    expect(gate.collides(gate.center.x + 100, gate.center.z)).toBe(false);
    gate.dispose();
  });

  it('resolve pushes positions outside the collision radius', () => {
    const gate = new BoulderGate(scene, terrain, 100, 100);
    const out = gate.resolve(gate.center.x + 1, gate.center.z);
    const d = Math.hypot(out.x - gate.center.x, out.z - gate.center.z);
    expect(d).toBeGreaterThanOrEqual(6.1);
    gate.dispose();
  });

  it('smash removes the collision permanently', () => {
    const gate = new BoulderGate(scene, terrain, 100, 100);
    gate.smash(true);
    expect(gate.smashed).toBe(true);
    expect(gate.collides(gate.center.x, gate.center.z)).toBe(false);
    // resolve is a no-op pass-through once smashed
    const p = { x: gate.center.x + 0.5, z: gate.center.z };
    expect(gate.resolve(p.x, p.z)).toEqual(p);
    gate.dispose();
  });

  it('announces only once when the player approaches', () => {
    const gate = new BoulderGate(scene, terrain, 100, 100);
    expect(gate.announceOnce(gate.center.x + 30, gate.center.z)).toBe(false);
    expect(gate.announceOnce(gate.center.x + 10, gate.center.z)).toBe(true);
    expect(gate.announceOnce(gate.center.x + 10, gate.center.z)).toBe(false);
    gate.dispose();
  });

  it('places itself on walkable-ish ground near the request point', () => {
    const gate = new BoulderGate(scene, terrain, 50, -50);
    const d = Math.hypot(gate.center.x - 50, gate.center.z - -50);
    expect(d).toBeLessThan(16);
    gate.dispose();
  });
});
