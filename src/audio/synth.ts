// All sound is synthesised with Web Audio: no audio files. Started on the first click.

const PENTA = [0, 2, 4, 7, 9];

export class Synth {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private rainGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  muted = false;
  private lastPluck = 0;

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
    this.rainGain.gain.setTargetAtTime(0.11 * rain, t, 0.5);
    this.windGain.gain.setTargetAtTime(0.16 * wind, t, 0.6);
    this.windFilter.frequency.setTargetAtTime(380 + 220 * Math.sin(time * 0.37) + 90 * Math.sin(time * 1.1), t, 0.3);
  }

  private env(gain: GainNode, peak: number, attack: number, decay: number, at: number): void {
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(peak, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
  }

  /** A soft plucked string on a pentatonic scale; pitch rises with height. */
  pluck(height: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    if (now - this.lastPluck < 0.05) return;
    this.lastPluck = now;
    const step = Math.max(0, Math.round((height + 9) * 0.62));
    const semis = PENTA[step % 5] + 12 * Math.floor(step / 5);
    const f = 110 * Math.pow(2, semis / 12);
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = f;
    const o2 = ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.value = f * 2.003;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(9000, f * 6), now);
    lp.frequency.exponentialRampToValueAtTime(Math.max(300, f * 1.2), now + 0.35);
    const g = ctx.createGain();
    this.env(g, 0.2, 0.004, 0.5, now);
    const g2 = ctx.createGain();
    g2.gain.value = 0.3;
    o.connect(lp);
    o2.connect(g2).connect(lp);
    lp.connect(g).connect(this.master);
    o.start(now);
    o2.start(now);
    o.stop(now + 0.6);
    o2.stop(now + 0.6);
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
    this.burst(4200, 6, 0.12, 0.03);
  }

  /** A rootlet snaps. */
  pop(): void {
    this.tone(520, 160, 0.22, 0.09);
    this.burst(900, 2, 0.1, 0.05);
  }

  /** Water: a low string chord. */
  drink(): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    for (const [i, semis] of [0, 7, 12, 16].entries()) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = 82.4 * Math.pow(2, semis / 12) * (1 + (i - 1.5) * 0.0015);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(300, now);
      lp.frequency.linearRampToValueAtTime(1500, now + 0.7);
      lp.frequency.linearRampToValueAtTime(400, now + 2.6);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.085, now + 0.5);
      g.gain.linearRampToValueAtTime(0.0001, now + 2.8);
      o.connect(lp).connect(g).connect(this.master);
      o.start(now);
      o.stop(now + 3);
    }
  }

  fall(): void {
    this.tone(420, 90, 0.18, 0.7, 'triangle');
  }

  sprout(): void {
    [0, 4, 7, 12].forEach((s, i) => this.tone(220 * Math.pow(2, s / 12), 220 * Math.pow(2, s / 12), 0.1, 0.22, 'triangle', i * 0.07));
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

  blocked(): void {
    this.tone(140, 110, 0.06, 0.06, 'triangle');
  }

  /** The finale: a slow rising chord sequence. */
  bloom(): void {
    const chords = [
      [0, 4, 7],
      [5, 9, 12],
      [7, 11, 14],
      [12, 16, 19, 24],
    ];
    chords.forEach((ch, i) => ch.forEach((s) => this.tone(196 * Math.pow(2, s / 12), 196 * Math.pow(2, s / 12), 0.07, 2.4, 'triangle', i * 1.6)));
  }
}
