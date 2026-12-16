import { describe, it, expect } from 'vitest';
import { chirpPattern, cricketTrain, stepInterval } from '../src/audio/synth';

describe('audio pattern generators', () => {
  it('chirp patterns are deterministic per seed', () => {
    const a = chirpPattern(42);
    const b = chirpPattern(42);
    expect(a).toEqual(b);
    expect(chirpPattern(7)).not.toEqual(a);
  });

  it('chirp notes stay in an audible birdsong range', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const notes = chirpPattern(seed);
      expect(notes.length).toBeGreaterThanOrEqual(3);
      expect(notes.length).toBeLessThanOrEqual(6);
      for (const n of notes) {
        expect(n.freq).toBeGreaterThan(1500);
        expect(n.freq).toBeLessThan(5000);
        expect(n.dur).toBeGreaterThan(0.03);
        expect(n.dur).toBeLessThan(0.14);
        expect(n.gain).toBeGreaterThan(0);
        expect(n.gain).toBeLessThanOrEqual(0.25);
      }
    }
  });

  it('cricket trains are deterministic and high-pitched', () => {
    const a = cricketTrain(11);
    expect(a).toEqual(cricketTrain(11));
    expect(a.length).toBeGreaterThanOrEqual(3);
    expect(a.length).toBeLessThanOrEqual(5);
    for (const n of a) {
      expect(n.freq).toBeGreaterThan(3000);
      expect(n.dur).toBeLessThan(0.07);
    }
  });

  it('footstep interval is a sane stride length', () => {
    expect(stepInterval()).toBeGreaterThan(1);
    expect(stepInterval()).toBeLessThan(4);
  });
});
