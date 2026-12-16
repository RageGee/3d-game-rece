import { describe, it, expect } from 'vitest';
import { skyPalette, sunDirection } from '../src/render/sky';

function colorDist(a: number, b: number): number {
  const ar = (a >> 16) & 0xff, ag = (a >> 8) & 0xff, ab = a & 0xff;
  const br = (b >> 16) & 0xff, bg = (b >> 8) & 0xff, bb = b & 0xff;
  return Math.hypot(ar - br, ag - bg, ab - bb);
}

describe('skyPalette', () => {
  it('midnight and noon are clearly different', () => {
    const night = skyPalette(0);
    const noon = skyPalette(12.5);
    expect(colorDist(night.zenith, noon.zenith)).toBeGreaterThan(60);
    expect(night.sunIntensity).toBeLessThan(0.6);
    expect(noon.sunIntensity).toBeGreaterThan(1.5);
    expect(night.starAlpha).toBe(1);
    expect(noon.starAlpha).toBe(0);
    expect(night.dayFactor).toBe(0);
    expect(noon.dayFactor).toBe(1);
  });

  it('dusk is warmer than noon (horizon shifts toward orange)', () => {
    const noon = skyPalette(12.5);
    const dusk = skyPalette(19);
    const warm = (c: number): number => ((c >> 16) & 0xff) - (c & 0xff);
    expect(warm(dusk.horizon)).toBeGreaterThan(warm(noon.horizon) + 40);
  });

  it('all values stay in valid ranges across the whole day', () => {
    for (let h = 0; h < 24; h += 0.25) {
      const p = skyPalette(h);
      for (const c of [p.zenith, p.horizon, p.haze, p.fog, p.background, p.sunColor]) {
        expect(c).toBeGreaterThanOrEqual(0);
        expect(c).toBeLessThanOrEqual(0xffffff);
      }
      expect(p.sunIntensity).toBeGreaterThanOrEqual(0);
      expect(p.hemiIntensity).toBeGreaterThanOrEqual(0);
      expect(p.starAlpha).toBeGreaterThanOrEqual(0);
      expect(p.starAlpha).toBeLessThanOrEqual(1);
      expect(p.dayFactor).toBeGreaterThanOrEqual(0);
      expect(p.dayFactor).toBeLessThanOrEqual(1);
    }
  });

  it('is continuous across the day and wraps smoothly at midnight', () => {
    let maxJump = 0;
    let prev = skyPalette(0);
    for (let h = 0.1; h <= 24; h += 0.1) {
      const cur = skyPalette(h % 24);
      maxJump = Math.max(
        maxJump,
        colorDist(prev.zenith, cur.zenith),
        colorDist(prev.horizon, cur.horizon),
        colorDist(prev.fog, cur.fog),
      );
      prev = cur;
    }
    // No palette pops: consecutive 6-minute samples stay close.
    expect(maxJump).toBeLessThan(45);
  });

  it('accepts out-of-range and negative hours by wrapping', () => {
    expect(skyPalette(24.5)).toEqual(skyPalette(0.5));
    expect(skyPalette(-1)).toEqual(skyPalette(23));
    expect(skyPalette(48 + 7)).toEqual(skyPalette(7));
  });
});

describe('sunDirection', () => {
  it('rises in the east at 6h, peaks at noon, sets in the west at 18h', () => {
    const rise = sunDirection(6);
    const noon = sunDirection(12);
    const set = sunDirection(18);
    expect(rise.x).toBeCloseTo(1, 5);
    expect(Math.abs(rise.y)).toBeLessThan(0.01);
    expect(noon.y).toBeCloseTo(1, 5);
    expect(set.x).toBeCloseTo(-1, 5);
    expect(Math.abs(set.y)).toBeLessThan(0.01);
  });

  it('is below the horizon at midnight', () => {
    expect(sunDirection(0).y).toBeLessThan(-0.9);
    expect(sunDirection(23).y).toBeLessThan(0);
    expect(sunDirection(1).y).toBeLessThan(0);
  });

  it('stays above horizon exactly between 6h and 18h', () => {
    for (let h = 6.5; h <= 17.5; h += 0.5) {
      expect(sunDirection(h).y).toBeGreaterThan(0);
    }
    for (let h = 18.5; h <= 23.5; h += 0.5) {
      expect(sunDirection(h).y).toBeLessThan(0);
    }
    for (let h = 0.5; h <= 5.5; h += 0.5) {
      expect(sunDirection(h).y).toBeLessThan(0);
    }
  });
});
