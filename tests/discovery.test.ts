import { describe, it, expect } from 'vitest';
import { DiscoveryState } from '../src/creatures/discovery';

const ALL = ['mossling', 'gustwing', 'stoneling', 'brookskip'] as const;

describe('DiscoveryState', () => {
  it('starts empty with unknown statuses', () => {
    const d = new DiscoveryState(ALL);
    expect(d.counts()).toEqual({ seen: 0, recruited: 0, total: 4 });
    expect(d.statusOf('mossling')).toBe('unknown');
    expect(d.completion()).toBe(0);
  });

  it('first sighting is a new discovery, repeat sightings are not', () => {
    const d = new DiscoveryState(ALL);
    expect(d.discover('mossling')).toBe(true);
    expect(d.discover('mossling')).toBe(false);
    expect(d.statusOf('mossling')).toBe('discovered');
  });

  it('recruitment counts as seen and upgrades status', () => {
    const d = new DiscoveryState(ALL);
    expect(d.recruit('stoneling')).toBe(true);
    expect(d.recruit('stoneling')).toBe(false);
    expect(d.statusOf('stoneling')).toBe('befriended');
    expect(d.isSeen('stoneling')).toBe(true);
    expect(d.discover('stoneling')).toBe(false); // already known
  });

  it('completion tracks seen fraction', () => {
    const d = new DiscoveryState(ALL);
    d.discover('mossling');
    d.recruit('gustwing');
    expect(d.completion()).toBeCloseTo(0.5, 5);
    expect(d.counts()).toEqual({ seen: 2, recruited: 1, total: 4 });
  });

  it('serializes and restores round-trip', () => {
    const a = new DiscoveryState(ALL);
    a.discover('mossling');
    a.recruit('brookskip');
    const b = DiscoveryState.restore(a.serialize(), ALL);
    expect(b.statusOf('mossling')).toBe('discovered');
    expect(b.statusOf('brookskip')).toBe('befriended');
    expect(b.statusOf('gustwing')).toBe('unknown');
    expect(b.counts()).toEqual(a.counts());
  });

  it('restores from an old save with missing fields without error', () => {
    const b = DiscoveryState.restore({}, ALL);
    expect(b.counts().seen).toBe(0);
    const c = DiscoveryState.restore(null, ALL);
    expect(c.counts().seen).toBe(0);
  });

  it('ignores unknown species ids in restored data', () => {
    const b = DiscoveryState.restore(
      { discovered: ['dragon', 'mossling'], recruitedSpecies: ['ghost'] },
      ALL,
    );
    expect(b.counts()).toEqual({ seen: 1, recruited: 0, total: 4 });
    expect(b.isSeen('mossling')).toBe(true);
    expect(b.isSeen('dragon')).toBe(false);
  });
});
