/**
 * Procedural audio: every sound is synthesized with the WebAudio API —
 * no audio files, no licences needed, original by construction.
 *
 * - Ambience: filtered-noise wind, day birdsong, night crickets (biome-free,
 *   driven by the day factor from the sky palette).
 * - SFX: footsteps, jump/land, splash, befriend chime, smash, cut, UI blips,
 *   discovery sting, flight takeoff/landing.
 *
 * The AudioContext is created only after a user gesture (browsers block
 * autoplay); every method is a no-op before that. Deterministic pattern
 * generators are pure functions (tested headlessly); the sound itself is
 * verified by ear in the live preview.
 */

// ---------------------------------------------------------------------------
// Pure pattern maths (tested in tests/audio-patterns.test.ts)
// ---------------------------------------------------------------------------

export interface PatternNote {
  freq: number;
  dur: number;
  gain: number;
}

/** Deterministic bird chirp phrase: 3–6 quick notes with pitch sweeps. */
export function chirpPattern(seed: number): PatternNote[] {
  let s = (seed * 2654435761) >>> 0 || 1;
  const rnd = (): number => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
  const base = 1900 + rnd() * 1400;
  const count = 3 + Math.floor(rnd() * 4);
  const notes: PatternNote[] = [];
  for (let i = 0; i < count; i++) {
    const up = rnd() > 0.35;
    notes.push({
      freq: base * (up ? 1 + rnd() * 0.42 : 1 - rnd() * 0.3),
      dur: 0.045 + rnd() * 0.075,
      gain: 0.10 + rnd() * 0.10,
    });
  }
  return notes;
}

/** Deterministic cricket pulse train: 3–5 short high pulses. */
export function cricketTrain(seed: number): PatternNote[] {
  let s = (seed * 40503) >>> 0 || 7;
  const rnd = (): number => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
  const count = 3 + Math.floor(rnd() * 3);
  const freq = 3800 + rnd() * 900;
  const notes: PatternNote[] = [];
  for (let i = 0; i < count; i++) {
    notes.push({ freq, dur: 0.03 + rnd() * 0.02, gain: 0.05 + rnd() * 0.04 });
  }
  return notes;
}

/** Metered footstep interval in distance units (tested for sanity). */
export function stepInterval(): number {
  return 2.1;
}

// ---------------------------------------------------------------------------
// WebAudio engine
// ---------------------------------------------------------------------------

type Ctx = AudioContext & { createGain(): GainNode };

export class AudioSynth {
  private ctx: Ctx | null = null;
  private master: GainNode | null = null;
  private windGain: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private birdTimer = 2.5;
  private cricketTimer = 1.8;
  private muted = false;

  /** Create/resume the AudioContext on a user gesture. Idempotent. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC: typeof AudioContext | undefined =
      typeof globalThis !== 'undefined'
        ? (globalThis as { AudioContext?: typeof AudioContext }).AudioContext ??
          (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        : undefined;
    if (!AC) return;
    try {
      this.ctx = new AC() as Ctx;
    } catch {
      return;
    }
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.8;
    this.master.connect(ctx.destination);

    // Shared white-noise buffer (1 s).
    const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let s = 987654321;
    for (let i = 0; i < data.length; i++) {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      data[i] = (s / 0x7fffffff) * 2 - 1;
    }
    this.noiseBuf = buf;

    // Wind: looping noise through a slowly-swept lowpass.
    const wind = ctx.createBufferSource();
    wind.buffer = buf;
    wind.loop = true;
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 380;
    filt.Q.value = 0.6;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.05;
    wind.connect(filt).connect(this.windGain).connect(this.master);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 140;
    lfo.connect(lfoGain).connect(filt.frequency);
    wind.start();
    lfo.start();
  }

  get isUnlocked(): boolean {
    return this.ctx !== null;
  }

  get isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.8, this.ctx.currentTime, 0.02);
    }
    return this.muted;
  }

  /** Advance ambience scheduling. `dayFactor` 0=night … 1=day. */
  update(dt: number, dayFactor: number): void {
    const ctx = this.ctx;
    if (!ctx || this.muted) return;

    // Wind swells slightly at night.
    if (this.windGain) {
      const target = 0.04 + (1 - dayFactor) * 0.03;
      this.windGain.gain.setTargetAtTime(target, ctx.currentTime, 1.5);
    }

    this.birdTimer -= dt;
    if (this.birdTimer <= 0) {
      this.birdTimer = 3.5 + Math.random() * 7;
      if (dayFactor > 0.45) {
        this.playNotes(chirpPattern((Date.now() & 0xffff) ^ this.birdTimer), 'triangle');
      }
    }
    this.cricketTimer -= dt;
    if (this.cricketTimer <= 0) {
      this.cricketTimer = 2.2 + Math.random() * 5;
      if (dayFactor < 0.3) {
        this.playNotes(cricketTrain((Date.now() & 0xffff) ^ this.cricketTimer), 'sine');
      }
    }
  }

  // ---- One-shot SFX ----

  step(): void {
    this.noiseBurst(0.035, 850, 'bandpass', 0.10);
  }

  jump(): void {
    this.sweep(220, 460, 0.16, 'sine', 0.16);
  }

  land(): void {
    this.noiseBurst(0.09, 300, 'lowpass', 0.16);
  }

  splash(): void {
    this.noiseBurst(0.28, 1100, 'bandpass', 0.18, 380);
  }

  befriend(): void {
    this.playNotes(
      [
        { freq: 523, dur: 0.11, gain: 0.16 },
        { freq: 659, dur: 0.11, gain: 0.16 },
        { freq: 784, dur: 0.18, gain: 0.18 },
      ],
      'triangle',
    );
  }

  discovery(): void {
    this.playNotes(
      [
        { freq: 392, dur: 0.09, gain: 0.14 },
        { freq: 523, dur: 0.09, gain: 0.15 },
        { freq: 659, dur: 0.09, gain: 0.16 },
        { freq: 880, dur: 0.22, gain: 0.18 },
      ],
      'triangle',
    );
  }

  smash(): void {
    this.noiseBurst(0.32, 260, 'lowpass', 0.3);
    this.sweep(110, 55, 0.3, 'sine', 0.28);
  }

  cut(): void {
    this.noiseBurst(0.09, 2400, 'bandpass', 0.16, 900);
    window.setTimeout?.(() => this.noiseBurst(0.09, 2100, 'bandpass', 0.14, 800), 110);
  }

  ui(): void {
    this.sweep(640, 720, 0.05, 'square', 0.05);
  }

  takeoff(): void {
    this.sweep(180, 520, 0.5, 'triangle', 0.14);
    this.noiseBurst(0.5, 700, 'bandpass', 0.1, 300);
  }

  landFlight(): void {
    this.sweep(420, 160, 0.4, 'triangle', 0.14);
    this.noiseBurst(0.18, 320, 'lowpass', 0.16);
  }

  // ---- Internals ----

  private playNotes(notes: PatternNote[], type: OscillatorType): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master) return;
    let t = ctx.currentTime + 0.02;
    for (const n of notes) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = n.freq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(n.gain, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + n.dur);
      osc.connect(g).connect(master);
      osc.start(t);
      osc.stop(t + n.dur + 0.02);
      t += n.dur * 0.92;
    }
  }

  private sweep(f0: number, f1: number, dur: number, type: OscillatorType, gain: number): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master) return;
    const t = ctx.currentTime + 0.01;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  private noiseBurst(
    dur: number,
    freq: number,
    type: BiquadFilterType,
    gain: number,
    endFreq?: number,
  ): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || !this.noiseBuf) return;
    const t = ctx.currentTime + 0.01;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filt = ctx.createBiquadFilter();
    filt.type = type;
    filt.frequency.setValueAtTime(freq, t);
    if (endFreq !== undefined) {
      filt.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), t + dur);
    }
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filt).connect(g).connect(master);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.master = null;
      this.windGain = null;
      this.noiseBuf = null;
    }
  }
}
