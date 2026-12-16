import { describe, it, expect } from 'vitest';
import { eyeBlink } from '../src/creatures/models';

describe('creature animation envelopes', () => {
  it('eyeBlink is deterministic and periodic', () => {
    expect(eyeBlink(3.3)).toBe(eyeBlink(3.3));
    // Period: phase * 0.37 wraps at 2π → period ≈ 16.98 phase units.
    expect(eyeBlink(0)).toBe(eyeBlink(Math.PI * 2 / 0.37));
  });

  it('eyes are open almost all the time and blink briefly', () => {
    let open = 0;
    let closed = 0;
    for (let p = 0; p < 200; p += 0.05) {
      const v = eyeBlink(p);
      expect(v).toBeGreaterThan(0);
      expect(v).toBeLessThanOrEqual(1);
      if (v < 0.5) closed++;
      else open++;
    }
    // Blink window is ~0.22 rad of a 2π cycle: < 4% closed.
    expect(closed).toBeGreaterThan(0);
    expect(closed / (open + closed)).toBeLessThan(0.05);
  });

  it('eyeBlink handles negative phases (time rewind safety)', () => {
    const v = eyeBlink(-3);
    expect(v).toBeGreaterThan(0);
    expect(v).toBeLessThanOrEqual(1);
  });
});
