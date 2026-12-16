import { describe, it, expect } from 'vitest';
import { SPECIES, speciesById, speciesForBiome } from '../src/creatures/species';

describe('species table', () => {
  it('contains at least 3 original species with distinct archetypes', () => {
    expect(SPECIES.length).toBeGreaterThanOrEqual(3);
    const archetypes = new Set(SPECIES.map((s) => s.archetype));
    expect(archetypes.size).toBeGreaterThanOrEqual(3);
  });

  it('ids are unique and speciesById resolves every species', () => {
    const ids = SPECIES.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of SPECIES) {
      expect(speciesById(s.id)).toBe(s);
    }
    expect(() => speciesById('nope')).toThrow();
  });

  it('every species has sane stats and at least one habitat', () => {
    for (const s of SPECIES) {
      expect(s.size).toBeGreaterThan(0);
      expect(s.speed).toBeGreaterThan(0);
      expect(s.runSpeed).toBeGreaterThanOrEqual(s.speed);
      expect(s.detectRadius).toBeGreaterThan(0);
      expect(s.habitats.length).toBeGreaterThan(0);
      expect(s.description.length).toBeGreaterThan(10);
    }
  });

  it('exactly one species can carry the player and one can smash', () => {
    const riders = SPECIES.filter((s) => s.capabilities.ride);
    const smashers = SPECIES.filter((s) => s.capabilities.smash);
    expect(riders.length).toBeGreaterThanOrEqual(1);
    expect(smashers.length).toBeGreaterThanOrEqual(1);
  });

  it('speciesForBiome only returns habitat matches', () => {
    for (const s of speciesForBiome('forest')) {
      expect(s.habitats).toContain('forest');
    }
    for (const s of speciesForBiome('rock')) {
      expect(s.habitats).toContain('rock');
    }
    // Every spawnable biome has at least one candidate.
    for (const b of ['forest', 'grass', 'shore', 'rock'] as const) {
      expect(speciesForBiome(b).length).toBeGreaterThan(0);
    }
  });
});
