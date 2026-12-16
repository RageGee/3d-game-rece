import { describe, it, expect } from 'vitest';
import { Party } from '../src/creatures/party';
import { Creature } from '../src/creatures/creature';
import { speciesById } from '../src/creatures/species';
import { Terrain } from '../src/world/terrain';
import { seedFromString, mulberry32, hash2dInt } from '../src/core/rng';

const terrain = new Terrain(seedFromString('whispering-vale'));

function make(speciesId: string, x: number, z: number, seed = 1): Creature {
  return new Creature(speciesById(speciesId), x, z, terrain, mulberry32(hash2dInt(seed, x | 0, z | 0)));
}

describe('Party', () => {
  it('caps membership at four and reports full', () => {
    const p = new Party();
    for (let i = 0; i < 5; i++) {
      const ok = p.add(make('mossling', 10 + i, 10));
      if (i < 4) expect(ok).toBe(true);
      else expect(ok).toBe(false);
    }
    expect(p.size).toBe(4);
    expect(p.full).toBe(true);
  });

  it('marks recruits as recruited', () => {
    const p = new Party();
    const c = make('gustwing', 0, 0);
    p.add(c);
    expect(c.recruited).toBe(true);
  });

  it('select only accepts valid indices and active() follows', () => {
    const p = new Party();
    p.add(make('mossling', 0, 0, 1));
    p.add(make('stoneling', 5, 5, 2));
    p.select(1);
    expect(p.active()?.species.id).toBe('stoneling');
    p.select(99);
    expect(p.active()?.species.id).toBe('stoneling'); // unchanged
    p.select(-1);
    expect(p.active()?.species.id).toBe('stoneling');
    p.select(0);
    expect(p.active()?.species.id).toBe('mossling');
  });

  it('nearestTo finds the closest member within range', () => {
    const p = new Party();
    const a = make('mossling', 10, 0, 1);
    const b = make('stoneling', 20, 0, 2);
    p.add(a);
    p.add(b);
    expect(p.nearestTo(0, 0, 12)).toBe(a);
    expect(p.nearestTo(19, 0, 12)).toBe(b);
    expect(p.nearestTo(100, 100, 5)).toBeNull();
  });

  it('info reflects capabilities and active slot', () => {
    const p = new Party();
    p.add(make('stoneling', 0, 0, 1));
    p.add(make('gustwing', 5, 5, 2));
    p.select(1);
    const info = p.info();
    expect(info[0].canSmash).toBe(true);
    expect(info[0].canRide).toBe(true);
    expect(info[0].active).toBe(false);
    expect(info[1].active).toBe(true);
  });

  it('dispose empties the party', () => {
    const p = new Party();
    p.add(make('mossling', 0, 0, 1));
    p.add(make('mossling', 1, 1, 2));
    p.dispose();
    expect(p.size).toBe(0);
  });
});
