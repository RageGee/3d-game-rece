import { describe, it, expect } from 'vitest';
import { Terrain, riverCenterX, SEA_LEVEL, sstep, clamp } from '../src/world/terrain';
import { seedFromString } from '../src/core/rng';

const terrain = new Terrain(seedFromString('whispering-vale'));

describe('Terrain', () => {
  it('height is deterministic', () => {
    for (let i = 0; i < 100; i++) {
      const x = i * 13.7 - 500;
      const z = i * -7.3 + 250;
      expect(terrain.height(x, z)).toBe(terrain.height(x, z));
    }
  });

  it('different seeds give different terrain', () => {
    const other = new Terrain(seedFromString('different-world'));
    let diffs = 0;
    for (let i = 0; i < 100; i++) {
      const x = i * 17;
      const z = i * -23;
      if (Math.abs(terrain.height(x, z) - other.height(x, z)) > 1e-9) diffs++;
    }
    expect(diffs).toBeGreaterThan(90);
  });

  it('carves a river channel below sea level along the centre line', () => {
    for (let z = -400; z <= 400; z += 100) {
      const x = riverCenterX(z);
      expect(terrain.height(x, z)).toBeLessThan(SEA_LEVEL - 1);
    }
  });

  it('river banks are higher than the channel', () => {
    for (let z = -300; z <= 300; z += 150) {
      const cx = riverCenterX(z);
      const channel = terrain.height(cx, z);
      const bank = terrain.height(cx + 120, z);
      expect(bank).toBeGreaterThan(channel + 2);
    }
  });

  it('spawn point is on land above water', () => {
    const s = terrain.spawnPoint();
    expect(s.y).toBeGreaterThan(SEA_LEVEL + 0.5);
    expect(terrain.height(s.x, s.z)).toBeGreaterThan(SEA_LEVEL);
  });

  it('north has higher peaks than the far south on average', () => {
    let north = 0;
    let south = 0;
    for (let x = -600; x <= 600; x += 120) {
      north += terrain.height(x, -800);
      south += terrain.height(x, 800);
    }
    expect(north).toBeGreaterThan(south);
  });

  it('normals are unit length and point upward', () => {
    for (let i = 0; i < 50; i++) {
      const n = terrain.normal(i * 31 - 200, i * -17 + 100);
      const len = Math.hypot(n.x, n.y, n.z);
      expect(len).toBeCloseTo(1, 5);
      expect(n.y).toBeGreaterThan(0);
    }
  });

  it('slope is in [0, PI/2]', () => {
    for (let i = 0; i < 50; i++) {
      const s = terrain.slope(i * 13, i * 29);
      expect(s).toBeGreaterThanOrEqual(0);
      expect(s).toBeLessThanOrEqual(Math.PI / 2 + 1e-9);
    }
  });

  it('biomeAt classifies water in the river channel', () => {
    for (let z = -200; z <= 200; z += 100) {
      const b = terrain.biomeAt(riverCenterX(z), z);
      expect(b.name === 'water' || b.name === 'shore').toBe(true);
    }
  });

  it('moisture is higher near the river than far away', () => {
    const z = 50;
    const near = terrain.moisture(riverCenterX(z) + 30, z);
    const far = terrain.moisture(riverCenterX(z) + 700, z);
    expect(near).toBeGreaterThan(far);
  });
});

describe('math helpers', () => {
  it('sstep handles both edge orders and clamps', () => {
    expect(sstep(0, 1, -5)).toBe(0);
    expect(sstep(0, 1, 5)).toBe(1);
    expect(sstep(1, 0, 5)).toBe(0);
    expect(sstep(1, 0, -5)).toBe(1);
    expect(sstep(0, 1, 0.5)).toBeCloseTo(0.5, 5);
  });

  it('clamp works', () => {
    expect(clamp(5, 0, 1)).toBe(1);
    expect(clamp(-5, 0, 1)).toBe(0);
    expect(clamp(0.4, 0, 1)).toBe(0.4);
  });
});
