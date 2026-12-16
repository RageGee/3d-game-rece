import { describe, it, expect } from 'vitest';
import { canSolve, solveKind, describeKind, type AbilityKind } from '../src/creatures/abilities';
import { SPECIES, speciesById, type CreatureCapabilities } from '../src/creatures/species';

function caps(over: Partial<CreatureCapabilities> = {}): CreatureCapabilities {
  return { ride: false, smash: false, cut: false, swim: false, glide: false, flight: false, ...over };
}

describe('capability-based ability resolution', () => {
  it('resolves smash and cut from capability flags only', () => {
    expect(canSolve(caps({ smash: true }), 'smash')).toBe(true);
    expect(canSolve(caps({ smash: true }), 'cut')).toBe(false);
    expect(canSolve(caps({ cut: true }), 'cut')).toBe(true);
    expect(canSolve(caps(), 'smash')).toBe(false);
    expect(canSolve(caps(), 'cut')).toBe(false);
  });

  it('future kinds are reserved and never solvable yet', () => {
    for (const c of SPECIES.map((s) => s.capabilities)) {
      expect(canSolve(c, 'burn')).toBe(false);
      expect(canSolve(c, 'illuminate')).toBe(false);
    }
  });

  it('solveKind picks the first accepted kind a creature can do', () => {
    const accepted: AbilityKind[] = ['cut', 'smash'];
    expect(solveKind(caps({ cut: true }), accepted)).toBe('cut');
    expect(solveKind(caps({ smash: true }), accepted)).toBe('smash');
    expect(solveKind(caps({ cut: true, smash: true }), accepted)).toBe('cut');
    expect(solveKind(caps(), accepted)).toBeNull();
    expect(solveKind(caps({ smash: true }), ['burn'])).toBeNull();
  });

  it('two different species solve the vine thicket differently', () => {
    const accepted: AbilityKind[] = ['cut', 'smash'];
    expect(solveKind(speciesById('mossling').capabilities, accepted)).toBe('cut');
    expect(solveKind(speciesById('stoneling').capabilities, accepted)).toBe('smash');
  });

  it('boulder kind smash is solved only by Stoneling today', () => {
    const smashers = SPECIES.filter((s) => canSolve(s.capabilities, 'smash'));
    expect(smashers.map((s) => s.id)).toEqual(['stoneling']);
    const cutters = SPECIES.filter((s) => canSolve(s.capabilities, 'cut'));
    expect(cutters.map((s) => s.id)).toEqual(['mossling']);
  });

  it('describes kinds for prompts', () => {
    expect(describeKind('smash')).toBe('smashes');
    expect(describeKind('cut')).toBe('cuts');
    expect(describeKind('burn')).toBe('burns');
    expect(describeKind('illuminate')).toBe('illuminates');
  });
});
