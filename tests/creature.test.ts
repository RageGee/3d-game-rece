import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { Creature } from '../src/creatures/creature';
import { speciesById } from '../src/creatures/species';
import { Terrain } from '../src/world/terrain';
import { seedFromString, mulberry32, hash2dInt } from '../src/core/rng';

const terrain = new Terrain(seedFromString('whispering-vale'));
const spawn = terrain.spawnPoint();

function make(speciesId: string, x = spawn.x, z = spawn.z, seed = 1): Creature {
  return new Creature(speciesById(speciesId), x, z, terrain, mulberry32(hash2dInt(seed, x | 0, z | 0)));
}

/** Step an AI creature for `seconds` at 30 Hz. */
function step(c: Creature, seconds: number, px: number, pz: number, target = null as { x: number; z: number } | null): void {
  for (let t = 0; t < seconds; t += 1 / 30) {
    c.update(1 / 30, px, pz, target);
  }
}

describe('Creature AI', () => {
  it('is deterministic for identical rng streams', () => {
    const a = make('mossling', 100, 100, 7);
    const b = make('mossling', 100, 100, 7);
    step(a, 4, 100, 100);
    step(b, 4, 100, 100);
    expect(a.position.x).toBeCloseTo(b.position.x, 10);
    expect(a.position.z).toBeCloseTo(b.position.z, 10);
    expect(a.state).toBe(b.state);
  });

  it('shy creatures flee when the player gets close', () => {
    const c = make('mossling', 100, 100);
    // Let it settle with the player far away.
    step(c, 1, 500, 500);
    const before = Math.hypot(c.position.x - 100, c.position.z - 100);
    // Chase it: the player stays glued to it so the flee condition persists.
    let px = c.position.x;
    let pz = c.position.z;
    for (let t = 0; t < 1.2; t += 1 / 30) {
      c.update(1 / 30, px, pz, null);
      px = c.position.x;
      pz = c.position.z;
    }
    expect(c.state).toBe('flee');
    const after = Math.hypot(c.position.x - 100, c.position.z - 100);
    expect(after).toBeGreaterThan(before + 2);
  });

  it('curious creatures approach the player at a distance', () => {
    const c = make('gustwing', 100, 100);
    const d1 = Math.hypot(c.position.x - 120, c.position.z - 100);
    step(c, 2, 120, 100); // player 20u away, inside detect radius 22
    const d2 = Math.hypot(c.position.x - 120, c.position.z - 100);
    expect(c.state).toBe('approach');
    expect(d2).toBeLessThan(d1);
  });

  it('neutral creatures wander within their territory instead of reacting', () => {
    const c = make('stoneling', 100, 100);
    step(c, 1, 100, 100);
    step(c, 2, 102, 102); // player very close but behaviour is neutral
    expect(c.state).not.toBe('flee');
    expect(c.state).not.toBe('approach');
  });

  it('recruited creatures follow their target', () => {
    const c = make('brookskip', 100, 100);
    c.recruited = true;
    step(c, 1, 100, 100);
    step(c, 3, 100, 100, { x: 130, z: 100 });
    expect(c.state).toBe('follow');
    expect(c.position.x).toBeGreaterThan(108);
  });

  it('recruited creatures with no follow target hold position (mounted case)', () => {
    const c = make('stoneling', 100, 100);
    c.recruited = true;
    const x0 = c.position.x;
    step(c, 2, 100, 100, null);
    expect(c.state).toBe('idle');
    expect(c.position.x).toBeCloseTo(x0, 6);
  });

  it('creatures always snap to the terrain surface', () => {
    const c = make('mossling', 100, 100);
    step(c, 3, 200, 200);
    expect(c.position.y).toBeCloseTo(terrain.height(c.position.x, c.position.z), 6);
  });
});

describe('Creature.ride (ground mounting)', () => {
  it('moves toward the input direction and follows terrain', () => {
    const c = make('stoneling', 100, 100);
    for (let i = 0; i < 60; i++) c.ride(1 / 30, 0, 1, 10); // drive +Z
    expect(c.position.z).toBeGreaterThan(112);
    expect(Math.abs(c.position.x - 100)).toBeLessThan(6);
    expect(c.position.y).toBeCloseTo(terrain.height(c.position.x, c.position.z), 6);
  });

  it('stays put with zero input', () => {
    const c = make('stoneling', 100, 100);
    for (let i = 0; i < 60; i++) c.ride(1 / 30, 0, 0, 10);
    expect(c.position.x).toBeCloseTo(100, 6);
    expect(c.position.z).toBeCloseTo(100, 6);
  });

  it('steep ground slows the mount', () => {
    // Locate a steep point in the high mountains and a flat one nearby.
    let steepX = 0, steepZ = 0, flatX = 0, flatZ = 0, foundSteep = false, foundFlat = false;
    for (let z = -1900; z <= -1400 && !foundSteep; z += 10) {
      for (let x = -200; x <= 300 && !foundSteep; x += 10) {
        if (terrain.slope(x, z) > 0.8) { steepX = x; steepZ = z; foundSteep = true; }
      }
    }
    for (let z = -300; z <= 300 && !foundFlat; z += 10) {
      for (let x = -300; x <= 300 && !foundFlat; x += 10) {
        if (terrain.slope(x, z) < 0.15) { flatX = x; flatZ = z; foundFlat = true; }
      }
    }
    expect(foundSteep && foundFlat).toBe(true);

    // Single step with identical forced heading isolates the slope slowdown.
    const steep = make('stoneling', steepX, steepZ, 3);
    const flat = make('stoneling', flatX, flatZ, 3);
    steep.heading = 0;
    flat.heading = 0;
    steep.ride(1 / 30, 0, 1, 10);
    flat.ride(1 / 30, 0, 1, 10);
    const steepStep = Math.hypot(steep.position.x - steepX, steep.position.z - steepZ);
    const flatStep = Math.hypot(flat.position.x - flatX, flat.position.z - flatZ);
    expect(flatStep).toBeGreaterThan(0.25); // sanity: flat step is a real move
    expect(steepStep).toBeLessThan(flatStep * 0.7); // 0.45x slowdown
  });

  it('dispose removes the model from its parent', () => {
    const c = make('mossling', 100, 100);
    const scene = new THREE.Scene();
    scene.add(c.model.root);
    expect(c.model.root.parent).toBe(scene);
    c.dispose();
    expect(c.model.root.parent).toBeNull();
  });
});
