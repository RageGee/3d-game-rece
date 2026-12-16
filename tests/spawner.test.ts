import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { CreatureSpawner } from '../src/creatures/spawner';
import { Terrain } from '../src/world/terrain';
import { seedFromString } from '../src/core/rng';

const terrain = new Terrain(seedFromString('whispering-vale'));

describe('CreatureSpawner', () => {
  it('spawns creatures deterministically for a seed', () => {
    const s1 = new CreatureSpawner(new THREE.Scene(), terrain, seedFromString('whispering-vale'));
    const s2 = new CreatureSpawner(new THREE.Scene(), terrain, seedFromString('whispering-vale'));
    for (let i = 0; i < 6; i++) {
      s1.update(1 / 30, 0, 0, null);
      s2.update(1 / 30, 0, 0, null);
    }
    const a = s1.creatures.map((c) => `${c.species.id}:${c.position.x.toFixed(6)},${c.position.z.toFixed(6)}`);
    const b = s2.creatures.map((c) => `${c.species.id}:${c.position.x.toFixed(6)},${c.position.z.toFixed(6)}`);
    expect(a.length).toBeGreaterThan(0);
    expect(a).toEqual(b);
    s1.dispose();
    s2.dispose();
  });

  it('different seeds spawn different populations', () => {
    const s1 = new CreatureSpawner(new THREE.Scene(), terrain, seedFromString('world-a'));
    const s2 = new CreatureSpawner(new THREE.Scene(), terrain, seedFromString('world-b'));
    for (let i = 0; i < 6; i++) {
      s1.update(1 / 30, 0, 0, null);
      s2.update(1 / 30, 0, 0, null);
    }
    const a = s1.creatures.map((c) => c.position.x.toFixed(4)).join(',');
    const b = s2.creatures.map((c) => c.position.x.toFixed(4)).join(',');
    expect(a).not.toBe(b);
    s1.dispose();
    s2.dispose();
  });

  it('despawns creatures when the player leaves the area', () => {
    const s = new CreatureSpawner(new THREE.Scene(), terrain, seedFromString('whispering-vale'));
    for (let i = 0; i < 6; i++) s.update(1 / 30, 0, 0, null);
    const before = s.count;
    expect(before).toBeGreaterThan(0);
    // Move far away (DESPAWN_CHUNKS = 3 chunks of 102.4u).
    for (let i = 0; i < 6; i++) s.update(1 / 30, 5000, 5000, null);
    expect(s.count).toBeLessThan(before + 6); // old population gone (new local one may exist)
    // All remaining creatures must be near the new position.
    for (const c of s.creatures) {
      expect(Math.abs(c.position.x - 5000)).toBeLessThan(700);
    }
    s.dispose();
  });

  it('remove() takes a single creature out of simulation', () => {
    const s = new CreatureSpawner(new THREE.Scene(), terrain, seedFromString('whispering-vale'));
    for (let i = 0; i < 6; i++) s.update(1 / 30, 0, 0, null);
    const target = s.creatures[0];
    const before = s.count;
    s.remove(target);
    expect(s.count).toBe(before - 1);
    expect(s.creatures).not.toContain(target);
    s.dispose();
  });

  it('respects the active population cap', () => {
    const s = new CreatureSpawner(new THREE.Scene(), terrain, seedFromString('whispering-vale'));
    for (let i = 0; i < 40; i++) s.update(1 / 30, 0, 0, null);
    // SLOTS_PER_CHUNK=5 can slightly overshoot the 26 cap by one chunk.
    expect(s.count).toBeLessThanOrEqual(31);
    s.dispose();
  });
});
