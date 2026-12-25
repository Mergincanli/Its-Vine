// Where to go next, for everyone and all the time. A closed bud stands at every checkpoint and
// the next one glows. Reaching it opens the flower, and a light runs from there along the way
// up to the next bud and wakes it. If that one is out of sight, the camera goes along to look and
// comes back. While it is out of the frame, a small bud at the frame's edge says which way it is.

import { bloom, type Trio } from '../art/kit/flora.ts';
import { sparkle } from '../art/kit/light.ts';
import { drawLock, leaf } from '../art/locks.ts';
import { ROLE as R } from '../art/palette.ts';
import { circle, ellipse, smooth, type Pen } from '../art/pen.ts';
import { budAt, BUDS, wayTo, type Bud } from '../level/buds.ts';
import { VIEW_H, VIEW_W } from '../sim/camera.ts';
import type { Sim } from '../sim/sim.ts';

const TAU = Math.PI * 2;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const ease = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Everything that says where to go is gold with a red line, and nothing in the planting is. */
const GOLD: Trio = [R.lamp1, R.pane0, R.red];
const ASLEEP: Trio = [[R.lamp1, R.wall1, 0.42], [R.lamp1, R.wall3, 0.25], R.red];

/** Seconds: the flower opens, then the light sets off, then the look at the next bud, then the way back. */
const OPEN = 0.45;
const LOOK = 0.9;
const BACK = 0.8;
/** Seconds to come back when a click calls the camera. */
const CALL = 0.4;
/** How long the lit way stays after the light has run it. */
const STAY = 7;

interface Run {
  /** The way, x and y, in even steps. */
  path: number[];
  to: Bud;
  t: number;
  /** Seconds the light needs. */
  secs: number;
  /** The camera goes along, and the game waits for it. */
  glide: boolean;
  woke: boolean;
  /** Set when the player has called the camera back: when, and how far off it was. */
  called: { at: number; dx: number; dy: number } | null;
}

export class Waymarks {
  /** When each bud opened on this clock, or null while closed. */
  private open: (number | null)[] = BUDS.map(() => null);
  private t = 0;
  /** Index of the bud to look for; one past the end is the window box. */
  next = 0;
  /** How awake the next bud is, 0..1. */
  private awake = 1;
  private run: Run | null = null;
  /** Where the mark at the frame's edge is, while there is one. */
  edgeAt: { x: number; y: number } | null = null;
  private up: { x: number; y: number; at: number } | null = null;
  /** Whether the camera may go along. Scripts that step the game by hand turn it off. */
  glides = true;

  reset(sim: Sim): void {
    this.run = null;
    this.t = 0;
    this.awake = 1;
    this.open = BUDS.map((b) => ((b.opens === null ? b.beat < sim.beat : b.opens <= sim.beat) ? -99 : null));
    this.seek();
  }

  private seek(): void {
    let i = 0;
    while (i < BUDS.length && this.open[i] !== null) i++;
    this.next = i;
  }

  get bud(): Bud {
    return budAt(this.next);
  }

  /** The light sets off from the vine to the next bud. `sees` says whether a place is in the frame. */
  show(sim: Sim, sees: (x: number, y: number) => boolean): void {
    const b = this.bud;
    const s = sim.segs.length ? sim.tipPoint() : sim.checkpoint;
    const path = wayTo(s.x, s.y, b);
    const len = (path.length / 2) * 0.12;
    this.run = { path, to: b, t: 0, secs: clamp(len / 8, 0.8, 2.2), glide: this.glides && !sees(b.x, b.y), woke: false, called: null };
    this.awake = 0;
  }

  /** After each sim step. True when a bud has just opened. */
  step(sim: Sim, sees: (x: number, y: number) => boolean): boolean {
    if (sim.state === 'done') return false;
    let hit = -1;
    for (const e of sim.events) if (e.t === 'beat_start') hit = Math.max(hit, BUDS.findIndex((b) => b.opens === e.beat));
    const b = this.bud;
    if (hit < 0 && b.opens === null && this.next < BUDS.length && sim.beat === b.beat && sim.state === 'play' && sim.segs.length) {
      const t = sim.tipPoint();
      if (Math.hypot(t.x - b.x, t.y - b.y) < b.r) hit = this.next;
    }
    if (hit < 0 || this.open[hit] !== null) return false;
    // buds that another way up went past are simply open
    for (let i = 0; i < hit; i++) this.open[i] ??= -99;
    this.open[hit] = this.t;
    this.seek();
    this.show(sim, sees);
    return true;
  }

  /** Every frame. True when the light has just reached the next bud. */
  update(dt: number): boolean {
    this.t += dt;
    const r = this.run;
    if (!r) {
      this.awake = Math.min(1, this.awake + dt * 2);
      return false;
    }
    r.t += dt;
    const there = r.t >= OPEN + r.secs;
    if (there) this.awake = Math.min(1, this.awake + dt * 2.5);
    if (r.t > OPEN + r.secs + STAY) this.run = null;
    const wakes = there && !r.woke;
    if (there) r.woke = true;
    return wakes;
  }

  /** The camera is away: the game waits. */
  get gliding(): boolean {
    const r = this.run;
    if (!r?.glide) return false;
    return r.called ? this.t < r.called.at + CALL : r.t < OPEN + r.secs + LOOK + BACK;
  }

  /** A new shoot comes up from the last checkpoint: rings show where. */
  sprout(x: number, y: number): void {
    this.up = { x, y, at: this.t };
  }

  /** A click calls the camera back at once. (x, y) is where the game has it. */
  skip(x: number, y: number): void {
    const r = this.run;
    if (!r || !this.gliding || r.called) return;
    const l = this.look(x, y);
    r.called = { at: this.t, dx: l.x - x, dy: l.y - y };
    r.t = Math.max(r.t, OPEN + r.secs);
  }

  private along(r: Run): number {
    return ease(OPEN, OPEN + Math.max(0.01, r.secs), r.t);
  }

  private at(r: Run, u: number): [number, number] {
    const n = r.path.length / 2;
    const k = clamp(u, 0, 1) * (n - 1);
    const i = Math.min(n - 2, Math.floor(k));
    const f = k - i;
    return [r.path[i * 2] * (1 - f) + r.path[i * 2 + 2] * f, r.path[i * 2 + 1] * (1 - f) + r.path[i * 2 + 3] * f];
  }

  /** Where the camera looks while it is away, from where the game has it. */
  look(x: number, y: number): { x: number; y: number } {
    const r = this.run;
    if (!r || !this.gliding) return { x, y };
    if (r.called) {
      const k = 1 - ease(0, CALL, this.t - r.called.at);
      return { x: x + r.called.dx * k, y: y + r.called.dy * k };
    }
    const [px, py] = this.at(r, this.along(r));
    const back = ease(OPEN + r.secs + LOOK, OPEN + r.secs + LOOK + BACK, r.t);
    const k = ease(OPEN * 0.6, OPEN + Math.min(0.9, r.secs * 0.6), r.t) * (1 - back);
    // the light may run ahead inside the frame; the picture never leaves the house's surroundings
    const tx = clamp(px, 6, 17.4);
    const ty = py < 0 ? clamp(py, -9.3, -6.9) : clamp(py + 0.6, 6, 22.6);
    return { x: x + (tx - x) * k, y: y + (ty - y) * k };
  }

  /** The buds and the flowers they turn into, behind the vine. */
  draw(pen: Pen, time: number, home: boolean): void {
    BUDS.forEach((b, i) => {
      const at = this.open[i];
      if (at === null) this.closed(pen, b, i === this.next ? this.awake : 0, time);
      else this.flower(pen, b, this.t - at, i);
    });
    if (home) this.closed(pen, budAt(BUDS.length), this.next === BUDS.length ? this.awake : 0, time);
  }

  private stalk(pen: Pen, k: number): void {
    leaf(pen, -0.015, 0.03, 0.27 * k, Math.PI * 0.83, R.vivid0, 0.44, 1.1);
    leaf(pen, 0.015, 0.03, 0.25 * k, Math.PI * 0.19, R.vivid1, 0.44, 1.1);
    pen.line([0, 0, 0.012, 0.12 * k, 0, 0.24 * k], false, 5.2, R.ink).line([0, 0, 0.012, 0.12 * k, 0, 0.24 * k], false, 2.8, R.vivid1);
  }

  private closed(pen: Pen, b: Bud, on: number, time: number): void {
    const breathe = on * Math.sin(time * 3.1) * 0.5 + 0.5 * on;
    const k = 1.1 + 0.6 * on + 0.08 * breathe;
    pen.push(b.x, b.y, b.dir - Math.PI / 2 + Math.sin(time * 1.3 + b.x) * 0.05, k);
    this.stalk(pen, 1);
    // three folded petals, pointed at the top
    const q = smooth([0, 0.2, 0.13, 0.27, 0.135, 0.4, 0, 0.6, -0.135, 0.4, -0.13, 0.27], true, 4);
    const tones = on > 0.5 ? GOLD : ASLEEP;
    pen.fill(q, tones[0]);
    pen.fill(smooth([0.01, 0.22, 0.115, 0.29, 0.115, 0.4, 0.005, 0.57], true, 3), tones[1]);
    pen.line(q, true, 1.6);
    pen.line([0, 0.58, -0.035, 0.42, 0.005, 0.24], false, 1.3, on > 0.5 ? R.red : R.ink);
    for (const d of [-1, 1]) leaf(pen, 0, 0.2, 0.16, Math.PI / 2 + d * 0.62, R.vivid0, 0.5, 1, false);
    pen.pop();
  }

  private flower(pen: Pen, b: Bud, age: number, i: number): void {
    const s = clamp(age / 0.55, 0, 1);
    // it springs open past its size and settles
    const pop = s >= 1 ? 1 : 1 + 0.32 * Math.sin(s * Math.PI) - (1 - s) * (1 - s);
    pen.push(b.x, b.y, b.dir - Math.PI / 2, 1);
    this.stalk(pen, 1.15);
    for (const d of [-1, 1]) drawLock(pen, d * 0.03, 0.12, 0.24 * pop, Math.PI / 2 - d * 0.9, d, R.vivid1, { curl: 1 });
    bloom(pen, 0, 0.44, 0.36 * pop + 0.02, { n: 8, kind: 'point', fat: 0.86, tones: GOLD, double: true, heart: R.red, eye: 0.2, rot: (1 - s) * 1.6 + i });
    pen.pop();
  }

  /** The light that runs, the way it leaves behind, the call of the next bud, and the edge mark. */
  drawLight(pen: Pen, cx: number, cy: number, time: number): void {
    BUDS.forEach((b, i) => {
      const at = this.open[i];
      if (at === null || this.t - at > 1.3) return;
      const q = (this.t - at) / 1.3;
      const x = b.x + Math.cos(b.dir) * 0.4;
      const y = b.y + Math.sin(b.dir) * 0.4;
      this.rings(pen, x, y, q);
      pen.alpha((1 - q) * 0.95);
      // petals fly off all round
      for (let j = 0; j < 11; j++) {
        const a = (j / 11) * TAU + i;
        const d = 0.35 + ease(0, 0.9, q) * (1.15 + 0.5 * ((j * 7) % 5) / 5);
        leaf(pen, x + Math.cos(a) * d, y + Math.sin(a) * d - q * q * 0.5, 0.21, a + q * 4, j % 3 ? R.lamp1 : R.red, 0.6, 1, false);
      }
      pen.alpha(1);
    });
    if (this.up) {
      const q = (this.t - this.up.at) / 1.1;
      if (q >= 1) this.up = null;
      else this.rings(pen, this.up.x, this.up.y + 0.25, q);
    }
    const r = this.run;
    if (r && r.t > OPEN) {
      const n = r.path.length / 2;
      const u = this.along(r);
      const head = u * (n - 1);
      const old = clamp((r.t - OPEN - r.secs) / STAY, 0, 1);
      // small leaves of light along the way: they go out from the start, as a vine would follow
      for (let i = 4; i < Math.min(head, n - 5); i += 4) {
        const a = clamp((i / n - (old * 1.35 - 0.3)) / 0.3, 0, 1) * Math.min(1, (head - i) / 4 + 0.2);
        if (a <= 0.02) continue;
        const x = r.path[i * 2];
        const y = r.path[i * 2 + 1];
        const dir = Math.atan2(r.path[i * 2 + 3] - r.path[i * 2 - 1], r.path[i * 2 + 2] - r.path[i * 2 - 2]);
        const side = i % 2 ? 1 : -1;
        const beat = 1 + 0.18 * Math.sin(time * 6 - i * 0.5);
        pen.push(x, y, dir, beat).alpha(a);
        const p = [-0.14, 0, -0.015, 0.088 + side * 0.02, 0.19, 0, -0.015, -0.088 + side * 0.02];
        pen.line(p, true, 5, R.ink).fill(p, i % 2 ? R.pane0 : R.lamp1);
        pen.pop();
      }
      pen.alpha(1);
      if (r.t < OPEN + r.secs + 0.25) {
        const [x, y] = this.at(r, u);
        const go = 1 - ease(OPEN + r.secs, OPEN + r.secs + 0.25, r.t);
        pen.glow(x, y, 1.9, R.lamp1, go);
        pen.alpha(go).fill(circle(x, y, 0.24, 20), R.ink).fill(circle(x, y, 0.19, 20), R.lamp1).fill(circle(x, y, 0.11, 16), R.pane0);
        sparkle(pen, x, y, 0.62 + 0.1 * Math.sin(time * 17), R.white, 0.08);
        pen.alpha(1);
      }
    }
    // the next bud calls: a soft light, and a ring now and then
    const b = this.bud;
    const bx = b.x + Math.cos(b.dir) * 0.68;
    const by = b.y + Math.sin(b.dir) * 0.68;
    if (this.awake > 0) {
      pen.glow(bx, by, 1.5 + 0.15 * Math.sin(time * 3.1), R.lamp1, 0.75 * this.awake);
      const q = (time * 0.42) % 1;
      const c = circle(bx, by, 0.42 + q * 0.8, 30);
      const a = Math.sin(Math.min(1, q * 4) * Math.PI * 0.5) * (1 - q) * this.awake;
      pen.alpha(a).line(c, true, 6, R.ink).line(c, true, 3.4, R.pane0).alpha(1);
    }
    if (!this.gliding) this.edge(pen, bx, by, cx, cy, time);
  }

  /** Light goes out from a place in two rings, `q` from 0 to 1. */
  private rings(pen: Pen, x: number, y: number, q: number): void {
    pen.glow(x, y, 1.9 * (0.5 + q), R.lamp1, 0.95 * (1 - q));
    pen.alpha((1 - q) * 0.95);
    for (const f of [1, 0.62]) {
      const c = circle(x, y, 0.3 + ease(0, 1, q) * 1.5 * f, 36);
      pen.line(c, true, 6 * (1 - q) + 1.6, R.ink).line(c, true, 3.6 * (1 - q) + 0.8, R.pane0);
    }
    pen.alpha(1);
  }

  /** Out of the frame: a bud on a dark seed at the edge, with a leaf that points to it. */
  private edge(pen: Pen, bx: number, by: number, cx: number, cy: number, time: number): void {
    const hx = VIEW_W / 2;
    const hy = VIEW_H / 2;
    const out = Math.max(Math.abs(bx - cx) - hx, Math.abs(by - cy) - hy);
    const a = ease(-0.25, 0.25, out) * this.awake;
    this.edgeAt = null;
    if (a <= 0.01) return;
    const x = clamp(bx, cx - hx + 0.95, cx + hx - 0.95);
    const y = clamp(by, cy - hy + 0.95, cy + hy - 0.95);
    this.edgeAt = { x, y };
    const dir = Math.atan2(by - y, bx - x);
    const nod = 0.06 * Math.sin(time * 4.2);
    const px = x + Math.cos(dir) * nod;
    const py = y + Math.sin(dir) * nod;
    pen.alpha(a).glow(px, py, 1.3, R.lamp1, 0.7 * a);
    pen.push(px, py, dir);
    const tip = smooth([0.36, 0.2, 0.52, 0.13, 0.76, 0, 0.52, -0.13, 0.36, -0.2, 0.42, 0], true, 4);
    pen.line(tip, true, 5, R.ink).fill(tip, R.lamp1);
    pen.pop();
    pen.fill(circle(px, py, 0.4, 28), R.ink).fill(circle(px, py, 0.365, 28), R.lamp1).fill(circle(px, py, 0.32, 28), R.dark);
    pen.push(px, py - 0.22, 0, 0.78);
    this.stalk(pen, 0.7);
    const q = smooth([0, 0.14, 0.13, 0.21, 0.135, 0.34, 0, 0.54, -0.135, 0.34, -0.13, 0.21], true, 4);
    pen.fill(q, R.lamp1).fill(smooth([0.01, 0.16, 0.115, 0.23, 0.115, 0.34, 0.005, 0.51], true, 3), R.pane0).line(q, true, 1.2);
    pen.pop();
    pen.fill(ellipse(px - 0.15, py + 0.17, 0.05, 0.03, 8), R.pane0).alpha(1);
  }
}
