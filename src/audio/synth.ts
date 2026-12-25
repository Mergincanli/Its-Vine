// The weather and the small noises of the garden, all synthesised with Web Audio and started
// on the first click. The piano piece is recorded and lives in music.ts.

import { Music } from './music.ts';

export class Synth {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private rainGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  muted = false;
  readonly music = new Music();
  private leaves = 0;

  /** Call from a click handler: browsers only start audio on a user gesture. */
  start(): void {
    if (this.ctx || this.muted) {
      void this.ctx?.resume().catch(() => undefined);
      return;
    }
    try {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      this.ctx = ctx;
      const master = ctx.createGain();
      master.gain.value = 0.5;
      const comp = ctx.createDynamicsCompressor();
      master.connect(comp).connect(ctx.destination);
      this.master = master;
      // the recording keeps its own dynamics; this only catches its loudest chord under a splash
      const guard = ctx.createDynamicsCompressor();
      guard.threshold.value = -5;
      guard.ratio.value = 6;
      guard.knee.value = 4;
      guard.connect(ctx.destination);
      this.music.attach(ctx, guard);
      // two seconds of white noise for rain, wind, ticks and pops
      const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = buf.getChannelData(0);
      let seed = 1234567;
      for (let i = 0; i < d.length; i++) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        d[i] = seed / 2147483648 - 1;
      }
      this.noise = buf;
      // rain: filtered noise
      const rain = ctx.createBufferSource();
      rain.buffer = buf;
      rain.loop = true;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 1800;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 7500;
      this.rainGain = ctx.createGain();
      this.rainGain.gain.value = 0;
      rain.connect(hp).connect(lp).connect(this.rainGain).connect(master);
      rain.start();
      // wind: low noise under a slow filter sweep
      const wind = ctx.createBufferSource();
      wind.buffer = buf;
      wind.loop = true;
      wind.playbackRate.value = 0.5;
      this.windFilter = ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 420;
      this.windFilter.Q.value = 0.9;
      this.windGain = ctx.createGain();
      this.windGain.gain.value = 0;
      wind.connect(this.windFilter).connect(this.windGain).connect(master);
      wind.start();
      void ctx.resume().catch(() => undefined);
    } catch {
      this.ctx = null;
    }
  }

  suspend(): void {
    void this.ctx?.suspend().catch(() => undefined);
  }

  resume(): void {
    void this.ctx?.resume().catch(() => undefined);
  }

  /** Weather beds, 0..1 each. `time` moves the wind. */
  setWeather(rain: number, wind: number, time: number): void {
    if (!this.ctx || !this.rainGain || !this.windGain || !this.windFilter) return;
    const t = this.ctx.currentTime;
    this.rainGain.gain.setTargetAtTime(0.036 * rain, t, 0.5);
    this.windGain.gain.setTargetAtTime(0.07 * wind, t, 0.6);
    this.windFilter.frequency.setTargetAtTime(380 + 220 * Math.sin(time * 0.37) + 90 * Math.sin(time * 1.1), t, 0.3);
  }

  private env(gain: GainNode, peak: number, attack: number, decay: number, at: number): void {
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(peak, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
  }

  /** The vine grows: every third leaf brushes the wall, barely louder than the rain. */
  rustle(): void {
    if (this.leaves++ % 3) return;
    const k = (this.leaves * 0.618) % 1;
    this.burst(1900 + 1500 * k, 0.9, 0.028 + 0.012 * k, 0.07);
  }

  private burst(freq: number, q: number, peak: number, decay: number, type: BiquadFilterType = 'bandpass'): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.noise) return;
    const now = ctx.currentTime;
    const s = ctx.createBufferSource();
    s.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    this.env(g, peak, 0.002, decay, now);
    s.connect(f).connect(g).connect(this.master);
    s.start(now, Math.random() * 1.5, decay + 0.05);
  }

  private tone(f0: number, f1: number, peak: number, decay: number, type: OscillatorType = 'sine', delay = 0): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const now = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, now);
    o.frequency.exponentialRampToValueAtTime(f1, now + decay);
    const g = ctx.createGain();
    this.env(g, peak, 0.005, decay, now);
    o.connect(g).connect(this.master);
    o.start(now);
    o.stop(now + decay + 0.05);
  }

  /** A rootlet draws itself onto the surface. */
  tick(): void {
    this.burst(3600, 5, 0.05, 0.03);
  }

  /** A rootlet snaps. */
  pop(): void {
    this.tone(520, 160, 0.22, 0.09);
    this.burst(900, 2, 0.1, 0.05);
  }

  /** A small glass bell: the garden's own voice, always on a note of the piece. */
  private bell(m: number, peak: number, decay: number, delay: number): void {
    const f = 440 * Math.pow(2, (m - 69) / 12);
    this.tone(f, f, peak, decay, 'sine', delay);
    this.tone(f * 3.01, f * 3, peak * 0.16, decay * 0.3, 'sine', delay);
  }

  /** Water: a drop falls in and bells run up. */
  drink(): void {
    this.tone(420, 980, 0.12, 0.11);
    this.tone(620, 1300, 0.08, 0.09, 'sine', 0.13);
    const c = this.music.tones();
    [...c, ...c.map((m) => m + 12), c[0] + 24].forEach((m, i) => this.bell(m + 12, 0.075 - i * 0.004, 0.9, 0.12 + i * 0.07));
  }

  /** A checkpoint's flower opens: a quick run up the chord. */
  opens(): void {
    const c = this.music.tones();
    this.burst(3200, 0.8, 0.045, 0.3);
    [c[0], c[1], c[2], c[0] + 12, c[1] + 12, c[2] + 12].forEach((m, i) => this.bell(m + 12, 0.07 - i * 0.004, 1.1, i * 0.055));
  }

  /** The light has reached the next bud: two notes from further off. */
  wakes(): void {
    const c = this.music.tones();
    this.bell(c[0] + 24, 0.04, 0.8, 0);
    this.bell(c[2] + 24, 0.05, 1.3, 0.13);
  }

  fall(): void {
    this.burst(700, 0.8, 0.07, 0.22);
    [...this.music.tones()].reverse().forEach((m, i) => this.bell(m, 0.085 - i * 0.012, 0.45, i * 0.13));
  }

  sprout(): void {
    this.tone(260, 420, 0.06, 0.16);
    this.burst(2400, 1.2, 0.05, 0.12);
  }

  /** Beetle jaws opening: a dry rattle. */
  jaws(): void {
    for (let i = 0; i < 4; i++) setTimeout(() => this.burst(2400, 9, 0.1, 0.025), i * 110);
  }

  snip(): void {
    this.burst(5200, 3, 0.3, 0.06, 'highpass');
    this.tone(300, 80, 0.18, 0.12, 'square');
  }

  nibble(): void {
    this.burst(6500, 10, 0.08, 0.02);
  }

  bird(): void {
    this.burst(1500, 1.2, 0.12, 0.25);
    this.tone(1900, 2600, 0.05, 0.12, 'sine', 0.05);
  }

  /** The tip knocks on something it cannot grow through: a finger on a wooden door. */
  blocked(): void {
    this.tone(210, 120, 0.2, 0.07);
    this.burst(620, 3, 0.14, 0.035);
    this.tone(190, 110, 0.12, 0.07, 'sine', 0.11);
  }

  /** The tip has found its own way out. */
  turned(): void {
    this.burst(2600, 1, 0.06, 0.12);
  }
}
