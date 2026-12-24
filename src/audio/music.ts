// Plays the piece: one recorded loop for each stretch of the climb. It moves on at the end of
// a phrase, once the player has; it steps back while they are stuck; the finale plays the last
// loop to its end and lets the closing phrase ring out.

import { away, close, leave } from './conductor.ts';
import { CODA, CODA_FILE, LAST, PAD, PLACES } from './places.ts';

const FILES = import.meta.glob<string>('./loops/*.mp3', { query: '?url', import: 'default', eager: true });
/** Level of the whole piece. Its loudest note then peaks about 3 dB under full scale. */
const LOUD = 1.5;
/** Crossfade between two loops, as the recording's cue sheet asks. */
const CROSS = 0.3;
/** A change is handed to the audio clock this long before it happens. */
const AHEAD = 0.45;
const TRIES = 6;

interface Tape {
  raw: ArrayBuffer | null;
  buf: AudioBuffer | null;
  busy: boolean;
  tries: number;
  again: number;
}

interface Voice {
  n: number;
  src: AudioBufferSourceNode;
  gain: GainNode;
  /** When its first round starts, on the audio clock. */
  t0: number;
}

export class Music {
  private ctx: AudioContext | null = null;
  private bus: GainNode | null = null;
  private veil: BiquadFilterNode | null = null;
  private tapes = new Map<number, Tape>();
  private on = false;
  /** The loop the player has earned. It never goes back. */
  private want = 0;
  private ending = false;
  private cur: Voice | null = null;
  private next: Voice | null = null;
  /** The moment chosen for the next change. */
  private cut: { at: number; end: boolean } | null = null;
  private shade = -1;

  attach(ctx: AudioContext, out: AudioNode): void {
    if (this.ctx) return;
    this.ctx = ctx;
    this.bus = ctx.createGain();
    this.bus.gain.value = LOUD;
    this.veil = ctx.createBiquadFilter();
    this.veil.type = 'lowpass';
    this.veil.Q.value = 0.2;
    this.veil.frequency.value = 20000;
    this.bus.connect(this.veil).connect(out);
  }

  /** Begin at a beat. Whatever was playing goes quietly. */
  play(beat: number): void {
    this.want = Math.min(LAST, Math.max(0, beat));
    this.ending = false;
    this.cut = null;
    this.on = true;
    const t = this.ctx?.currentTime ?? 0;
    for (const v of [this.cur, this.next]) if (v) this.hush(v, t, 0.8);
    this.cur = this.next = null;
    this.fetch();
  }

  /** The player has got to this beat. */
  reach(beat: number): void {
    this.want = Math.max(this.want, Math.min(LAST, beat));
  }

  /** The window has opened. */
  finish(): void {
    this.want = LAST;
    this.ending = true;
  }

  /** Notes that are in tune with what is playing. */
  tones(): number[] {
    return PLACES[Math.min(LAST, this.cur?.n ?? this.want)].tones;
  }

  /** What is sounding, for the browser checks. */
  state(): { place: number; at: number; next: number | null; want: number; away: number } {
    const v = this.cur;
    return { place: v?.n ?? -1, at: v && this.ctx ? this.pos(v, this.ctx.currentTime) : 0, next: this.next?.n ?? null, want: this.want, away: Math.max(0, this.shade) };
  }

  /** Call every frame. `stuck` is how long the player has got no further, in seconds. */
  update(stuck: number): void {
    if (!this.on) return;
    this.fetch();
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    this.step(t, this.ending ? 0 : away(stuck));
    if (!this.cur) {
      if (this.ready(this.want)) this.cur = this.voice(this.want, t + 0.25);
      return;
    }
    if (this.next) {
      if (t < this.next.t0) return;
      this.cur = this.next;
      this.next = null;
      if (this.cur.n === CODA) {
        this.on = false;
        return;
      }
    }
    const place = PLACES[this.cur.n];
    if (this.want > this.cur.n) {
      // until the file is here the old loop simply goes on
      if (!this.ready(this.want)) {
        this.cut = null;
        return;
      }
      if (!this.cut || this.cut.at < t + 0.05) {
        const l = leave(place, this.pos(this.cur, t));
        this.cut = { at: Math.max(t, this.cur.t0) + l.wait, end: l.end };
      }
      if (this.cut.at > t + AHEAD) return;
      this.change(this.want, this.cut.at, this.cut.end);
      this.cut = null;
    } else if (this.ending && this.cur.n === LAST && this.ready(CODA)) this.change(CODA, Math.max(t, this.cur.t0) + close(place, this.pos(this.cur, t)), true);
  }

  private pos(v: Voice, t: number): number {
    return Math.max(0, t - v.t0) % PLACES[Math.min(LAST, v.n)].len;
  }

  /** Hand over at `at`. At the end of a loop the next one just follows; anywhere else they cross. */
  private change(n: number, at: number, end: boolean): void {
    if (!this.cur) return;
    if (end) {
      this.cur.src.stop(at);
      this.next = this.voice(n, at);
      return;
    }
    // the first note of the new loop falls where the next phrase of the old one would have begun
    this.hush(this.cur, at - CROSS, CROSS - 0.01);
    this.next = this.voice(n, at - PLACES[n].lead);
  }

  private voice(n: number, at: number): Voice {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.tapes.get(n)!.buf;
    if (n !== CODA) {
      // the file repeats itself outside these marks, so the turn is seamless whatever the decoder added
      src.loop = true;
      src.loopStart = PAD;
      src.loopEnd = PAD + PLACES[n].len;
    }
    const gain = ctx.createGain();
    src.connect(gain).connect(this.bus!);
    src.onended = () => gain.disconnect();
    src.start(at, PAD);
    return { n, src, gain, t0: at };
  }

  private hush(v: Voice, at: number, time: number): void {
    v.gain.gain.setValueAtTime(1, at);
    v.gain.gain.linearRampToValueAtTime(0, at + time);
    v.src.stop(at + time + 0.02);
  }

  /** Step back from a player who is stuck: half as loud, and as if from the next room. */
  private step(t: number, want: number): void {
    if (Math.abs(want - this.shade) < 0.02 && want !== 0) return;
    if (want === this.shade) return;
    // back in a moment, away over several seconds
    const slow = want < this.shade ? 0.5 : 1.5;
    this.shade = want;
    this.bus!.gain.setTargetAtTime(LOUD * (1 - 0.5 * want), t, slow);
    this.veil!.frequency.setTargetAtTime(20000 * Math.pow(0.075, want), t, slow);
  }

  // ---------------------------------------------------------------- files

  private ready(n: number): boolean {
    return !!this.tapes.get(n)?.buf;
  }

  /** Have this loop and the one after it at hand, and let go of the rest. */
  private fetch(): void {
    const near = [this.want, this.want < LAST ? this.want + 1 : CODA];
    if (this.ending) near.push(0);
    for (const n of near) {
      this.load(n);
      // one at a time, the most urgent first
      if (!this.tapes.get(n)?.buf && !this.tapes.get(n)?.raw) break;
    }
    for (const n of this.tapes.keys()) if (!near.includes(n) && n !== this.cur?.n && n !== this.next?.n && !this.tapes.get(n)!.busy) this.tapes.delete(n);
  }

  private load(n: number): void {
    let tape = this.tapes.get(n);
    if (!tape) this.tapes.set(n, (tape = { raw: null, buf: null, busy: false, tries: 0, again: 0 }));
    const it = tape;
    if (it.buf || it.busy || it.tries >= TRIES || performance.now() < it.again) return;
    if (it.raw && !this.ctx) return;
    it.busy = true;
    const work = it.raw && this.ctx ? this.decode(it, this.ctx) : this.download(it, n);
    work
      .catch(() => {
        // no music is no reason to stop the game: try again a little later
        it.raw = null;
        it.tries++;
        it.again = performance.now() + 1500 * 2 ** it.tries;
      })
      .finally(() => {
        it.busy = false;
      });
  }

  private async download(it: Tape, n: number): Promise<void> {
    const r = await fetch(FILES[`./loops/${n === CODA ? CODA_FILE : PLACES[n].file}.mp3`]);
    if (!r.ok) throw new Error(`${r.status}`);
    it.raw = await r.arrayBuffer();
  }

  private async decode(it: Tape, ctx: AudioContext): Promise<void> {
    it.buf = await ctx.decodeAudioData(it.raw!);
    it.raw = null;
  }
}
