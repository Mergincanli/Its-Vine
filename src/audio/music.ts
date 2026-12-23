// Plays the piece. Strings are worked out in small slices so the game never stutters, and
// notes are booked a little ahead of time, so they stay even when a frame is late.

import { Conductor } from './conductor.ts';
import { STRINGS, brightness, human, pick, room, stringTone } from './piano.ts';
import type { Unit } from './score.ts';

const AHEAD = 0.35;
const RATE = 32000;
/** Level of the whole piano. Its loudest page then peaks about 7 dB under full scale. */
export const LOUD = 1.5;

export class Music {
  readonly conductor = new Conductor();
  private ctx: AudioContext | null = null;
  private dry: GainNode | null = null;
  private wet: GainNode | null = null;
  private raw: (Float32Array<ArrayBuffer> | undefined)[] = [];
  private strings: (AudioBuffer | undefined)[] = [];
  private playing = false;
  /** When the next unit starts, on the audio clock. */
  private nextAt = 0;
  private now: { unit: Unit; t0: number } | null = null;
  private count = 0;
  private lastCue = -9;

  /** Work out the strings before anybody clicks, one per call. Returns true while there is more to do. */
  prepare(): boolean {
    // the middle of the keyboard first: that is where the piece begins
    const order = STRINGS.map((_, i) => i).sort((a, b) => Math.abs(a - 9) - Math.abs(b - 9));
    const i = order.find((k) => !this.raw[k]);
    if (i === undefined) return false;
    this.raw[i] = stringTone(STRINGS[i], RATE);
    return true;
  }

  attach(ctx: AudioContext, out: AudioNode): void {
    if (this.ctx) return;
    this.ctx = ctx;
    const bus = ctx.createGain();
    bus.gain.value = LOUD;
    bus.connect(out);
    const dry = ctx.createGain();
    dry.gain.value = 0.8;
    dry.connect(bus);
    const wet = ctx.createGain();
    wet.gain.value = 0.34;
    const hall = ctx.createConvolver();
    hall.normalize = false;
    const [l, r] = room(ctx.sampleRate);
    const ir = ctx.createBuffer(2, l.length, ctx.sampleRate);
    ir.copyToChannel(l, 0);
    ir.copyToChannel(r, 1);
    hall.buffer = ir;
    wet.connect(hall).connect(bus);
    this.dry = dry;
    this.wet = wet;
  }

  /** Begin at a beat. The first note waits a moment, like somebody sitting down. */
  play(beat: number): void {
    this.conductor.reset(beat);
    this.playing = true;
    this.nextAt = 0;
    this.now = null;
  }

  stop(): void {
    this.playing = false;
  }

  /** Call every frame. */
  update(): void {
    const ctx = this.ctx;
    if (!ctx || !this.playing || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    if (this.nextAt === 0) this.nextAt = t + 0.6;
    // after a long pause, pick up from here rather than hurry through what was missed
    if (this.nextAt < t - 0.2) this.nextAt = t + 0.1;
    while (this.nextAt < t + AHEAD) {
      const u = this.conductor.next();
      if (!u) {
        this.playing = false;
        return;
      }
      const q = 60 / u.bpm;
      for (const n of u.notes) this.note(n.m, n.v, this.nextAt + n.t * q, n.d * q);
      this.now = { unit: u, t0: this.nextAt };
      this.nextAt += u.len * q;
    }
  }

  private note(m: number, v: number, at: number, dur: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.dry || !this.wet) return;
    const p = pick(m);
    let buf = this.strings[p.string];
    if (!buf) {
      const d = (this.raw[p.string] ??= stringTone(STRINGS[p.string], RATE));
      buf = this.strings[p.string] = ctx.createBuffer(1, d.length, RATE);
      buf.copyToChannel(d, 0);
    }
    const h = human(this.count++, m);
    const t = Math.max(ctx.currentTime, at + h.late);
    const s = ctx.createBufferSource();
    s.buffer = buf;
    s.playbackRate.value = p.rate;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.Q.value = 0.3;
    f.frequency.value = brightness(m, v);
    const g = ctx.createGain();
    const peak = Math.pow(v * h.touch, 1.5) * 0.62;
    // the dampers come down softly: the pedal is half down all the way through
    const off = t + Math.max(0.25, dur);
    g.gain.setValueAtTime(peak, t);
    g.gain.setValueAtTime(peak, off);
    g.gain.setTargetAtTime(0.0001, off, 0.28);
    // low strings to the left, high ones to the right
    const pan = ctx.createStereoPanner?.();
    s.connect(f).connect(g);
    if (pan) {
      pan.pan.value = Math.min(0.45, Math.max(-0.45, (m - 62) / 60));
      g.connect(pan);
      pan.connect(this.dry);
      pan.connect(this.wet);
    } else {
      g.connect(this.dry);
      g.connect(this.wet);
    }
    s.start(t);
    s.stop(off + 1.6);
  }

  /** Time of the next eighth note, so what happens in the game lands in the music. */
  private grid(): number {
    const ctx = this.ctx;
    if (!ctx) return 0;
    const t = ctx.currentTime + 0.02;
    if (!this.now) return t;
    const q = 30 / this.now.unit.bpm;
    return this.now.t0 + Math.ceil((t - this.now.t0) / q) * q;
  }

  private chord(): number[] {
    return this.now?.unit.chord ?? [60, 64, 67];
  }

  /** Water: the chord of the moment, rolled upward. */
  drink(): void {
    const c = this.chord();
    const at = this.grid();
    [...c.map((m) => m - 12), ...c, ...c.map((m) => m + 12)].forEach((m, i) => this.note(m, 0.4 + i * 0.012, at + i * 0.075, 2.4));
  }

  /** The vine has reached somewhere new: one quiet high note, never more than one a bar. */
  reach(k: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.now || ctx.currentTime - this.lastCue < 1.8) return;
    this.lastCue = ctx.currentTime;
    const c = this.chord();
    this.note(c[k % c.length] + 24, 0.2, this.grid(), 0.8);
  }

  /** It fell: a few steps down, soft. */
  fall(): void {
    const c = this.chord();
    const at = this.grid();
    [...c].reverse().forEach((m, i) => this.note(m, 0.32 - i * 0.04, at + i * 0.14, 0.5));
  }
}
