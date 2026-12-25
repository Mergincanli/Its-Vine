// Everything that tells the player what is going on, without a word: where the next growth will
// go and whether it will hold, how much stem is left, why nothing is growing, and, for a player
// who has got no further for a while, a firefly that flies the way on.

import { scroll } from '../art/curl.ts';
import { sparkle } from '../art/kit/light.ts';
import { ROLE as R, type Tone } from '../art/palette.ts';
import { arc, circle, ellipse, rrect, smooth, type Pen } from '../art/pen.ts';
import type { Edge } from '../level/edges.ts';
import type { Progress } from '../sim/progress.ts';
import type { Sim } from '../sim/sim.ts';
import type { Level } from '../sim/types.ts';

const TAU = Math.PI * 2;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const step = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Seconds without getting further before the firefly comes, and before the restart is suggested. */
export const HINT_AT = 13;
export const RESTART_AT = 36;

/** A water drop, point up. */
export function dropShape(x: number, y: number, k: number): number[] {
  return smooth([x, y + k, x + k * 0.24, y + k * 0.5, x + k * 0.62, y, x + k * 0.7, y - k * 0.36, x + k * 0.46, y - k * 0.76, x, y - k * 0.92, x - k * 0.46, y - k * 0.76, x - k * 0.7, y - k * 0.36, x - k * 0.62, y, x - k * 0.24, y + k * 0.5], true, 3);
}

export class Guide {
  /** Strength of the firefly, 0..1. */
  hint = 0;
  /** When the tip last met a wall, and where. */
  private bumpAt = -9;
  private bx = 0;
  private by = 0;
  private turnAt = -9;
  /** Seconds the player has used each lesson: once learned, it is not shown again. */
  private grown = 0;
  private withered = 0;
  private lesson: 'grow' | 'wither' | 'both' | null = null;
  private lessonA = 0;
  private t = 0;
  private fly = 0;

  reset(): void {
    this.hint = 0;
    this.lesson = null;
    this.lessonA = 0;
    this.bumpAt = this.turnAt = -9;
    this.fly = 0;
  }

  /** After each sim step. */
  step(sim: Sim, prog: Progress, dt: number): void {
    this.t += dt;
    for (const e of sim.events) {
      if (e.t === 'blocked') {
        this.bumpAt = this.t;
        this.bx = e.x;
        this.by = e.y;
      } else if (e.t === 'turned') this.turnAt = this.t;
      else if (e.t === 'grow') this.grown++;
    }
    if (sim.lantern.wither) this.withered += dt;
    const thirsty = prog.thirst(sim) !== null && sim.spare === 0;
    const want = sim.state === 'play' && prog.stuck > (thirsty ? 5 : HINT_AT) ? 1 : 0;
    this.hint += clamp(want - this.hint, -dt * 1.6, dt * 0.9);
    this.fly = this.hint > 0 ? this.fly + dt : 0;
    let next: typeof this.lesson = null;
    if (sim.state === 'play') {
      if (this.grown < 5 && this.t > 0.8) next = 'grow';
      else if (prog.stuck > RESTART_AT && sim.segs.length > sim.cfg.minLen + 1) next = 'both';
      else if (this.withered < 0.5 && (sim.walled > 0.3 || this.t - this.bumpAt < 3 || (prog.stuck > 9 && sim.spare === 0))) next = 'wither';
    }
    // the shown lesson fades out before another fades in
    if (next !== this.lesson && this.lessonA > 0) this.lessonA = Math.max(0, this.lessonA - dt * 4);
    else {
      this.lesson = next;
      if (next) this.lessonA = Math.min(1, this.lessonA + dt * 3);
    }
  }

  /**
   * What will hold lights up along its edge as the lantern or the tip comes near, brightest
   * where a rootlet could reach. What is slick gets a glint that runs off it.
   */
  drawHolds(pen: Pen, sim: Sim, edges: Edge[], lx: number, ly: number, time: number): void {
    if (sim.state !== 'play' || !sim.segs.length) return;
    const t = sim.tipPoint();
    const near = (x: number, y: number) => Math.max(1 - Math.hypot(x - t.x, y - t.y) / 2.4, (1 - Math.hypot(x - lx, y - ly) / 1.9) * 0.85);
    const beat = 0.86 + 0.14 * Math.sin(time * 3.2);
    for (const e of edges) {
      const len = Math.hypot(e.bx - e.ax, e.by - e.ay);
      // skip what is out of reach before cutting it up
      const mx = (e.ax + e.bx) / 2;
      const my = (e.ay + e.by) / 2;
      const d = Math.min(Math.hypot(mx - t.x, my - t.y) - 2.4, Math.hypot(mx - lx, my - ly) - 1.9);
      if (d > len / 2) continue;
      const n = Math.max(1, Math.round(len / 0.2));
      let run: number[] = [];
      let level = 0;
      const flush = () => {
        if (run.length >= 4) pen.alpha((level / 4) * beat).line(run, false, 7, R.moss0).alpha(Math.min(1, (level / 4) * 1.5) * beat).line(run, false, 3.2, R.moss1);
        run = [];
      };
      for (let i = 0; i < n; i++) {
        const at = (u: number): [number, number] => [e.ax + (e.bx - e.ax) * u + e.nx * 0.02, e.ay + (e.by - e.ay) * u + e.ny * 0.02];
        const c = at((i + 0.5) / n);
        const v = Math.ceil(clamp(near(c[0], c[1]) * 1.5, 0, 1) * 4);
        if (v !== level) {
          flush();
          level = v;
        }
        if (v === 0) continue;
        if (!run.length) run.push(...at(i / n));
        run.push(...at((i + 1) / n));
      }
      flush();
      level = 0;
    }
    pen.alpha(1);
  }

  /** A star of light that runs down whatever is slick. */
  drawGlints(pen: Pen, level: Level, cx: number, cy: number, time: number): void {
    for (const p of level.pieces) {
      if (p.tag !== 'slip' || p.kit === 'street') continue;
      const s = p.shapes[0];
      let a: [number, number];
      let b: [number, number];
      if (s.t === 'cap') [a, b] = [[s.bx, s.by + 0.04], [s.ax, s.ay + 0.04]];
      else if (s.t === 'box') [a, b] = [[s.x - s.w * 0.42, s.y + s.h * 0.35], [s.x + s.w * 0.42, s.y + s.h * 0.35]];
      else if (s.t === 'poly') [a, b] = [[s.pts[6] ?? s.pts[4], s.pts[7] ?? s.pts[5]], [s.pts[0], s.pts[1]]];
      else continue;
      if (Math.abs(a[0] - cx) > 8 || Math.abs(a[1] - cy) > 9) continue;
      const q = (time * 0.42 + p.id.length * 0.37) % 1.6;
      if (q > 1) continue;
      const x = a[0] + (b[0] - a[0]) * q * q;
      const y = a[1] + (b[1] - a[1]) * q * q;
      sparkle(pen, x, y, 0.3 * Math.sin(q * Math.PI), R.white, 0.09);
    }
  }

  /** The way the vine would grow, and a mark that says what it would find. */
  drawAim(pen: Pen, sim: Sim, lx: number, ly: number, time: number): void {
    if (sim.state !== 'play' || sim.nibbled || !sim.segs.length) return;
    const look = sim.aim(lx, ly, 11);
    const on = sim.lantern.grow;
    const n = look.pts.length / 2;
    const flow = on ? (time * 6) % 1 : 0;
    const bad = look.hit === 'wall' || sim.walled > 0;
    for (let i = 1; i < n; i++) {
      const u = i / 11;
      const k = Math.min(n - 1, i + flow);
      const j = Math.floor(k);
      const f = k - j;
      const j1 = Math.min(n - 1, j + 1);
      const x = look.pts[j * 2] * (1 - f) + look.pts[j1 * 2] * f;
      const y = look.pts[j * 2 + 1] * (1 - f) + look.pts[j1 * 2 + 1] * f;
      const r = 0.062 * (1 - u * 0.4);
      pen.alpha((on ? 1 : 0.82) * (1 - u * 0.4));
      pen.fill(circle(x, y, r + 0.026, 10), R.ink);
      pen.fill(circle(x, y, r, 10), bad ? R.red : R.lamp0);
    }
    pen.alpha(1);
    if (!look.hit) return;
    const x = look.pts[n * 2 - 2];
    const y = look.pts[n * 2 - 1];
    const a = Math.atan2(look.ny, look.nx);
    const px = x - look.nx * 0.12;
    const py = y - look.ny * 0.12;
    if (look.hit === 'grip') {
      // two rootlets open on the surface: it will hold here
      const s = 1 + 0.12 * Math.sin(time * 5);
      for (const w of [6, 3.2])
        for (const d of [-1, 1]) pen.line(scroll(px, py, a + d * 1.15, 0.36 * s, -d, 0.85), false, w, w > 4 ? R.ink : R.moss1);
      pen.fill(circle(px, py, 0.085, 12), R.ink).fill(circle(px, py, 0.056, 12), R.moss1);
    } else if (look.hit === 'slip') {
      // chevrons run off the surface: it will slide
      const tx = -look.ny;
      const ty = look.nx;
      const down = ty < 0 || (ty === 0 && tx > 0) ? 1 : -1;
      for (let i = 0; i < 3; i++) {
        const q = ((time * 1.4 + i / 3) % 1) * 0.5;
        const cx = px + tx * down * q;
        const cy = py + ty * down * q;
        const h = Math.atan2(ty * down, tx * down);
        const v = [cx + Math.cos(h + 2.5) * 0.13, cy + Math.sin(h + 2.5) * 0.13, cx, cy, cx + Math.cos(h - 2.5) * 0.13, cy + Math.sin(h - 2.5) * 0.13];
        pen.alpha(Math.sin(q * TAU)).line(v, false, 4, R.ink).line(v, false, 2.2, R.water0).alpha(1);
      }
    } else if (look.hit === 'wall') {
      // no room at all: a bar across the way
      const s = 0.2 + 0.03 * Math.sin(time * 9);
      const bar = [x + Math.cos(a + Math.PI / 2) * s, y + Math.sin(a + Math.PI / 2) * s, x - Math.cos(a + Math.PI / 2) * s, y - Math.sin(a + Math.PI / 2) * s];
      pen.line(bar, false, 7, R.ink).line(bar, false, 4, R.red);
    } else if (look.hit === 'bounce') {
      for (let i = 0; i < 2; i++) {
        const q = (time * 1.6 + i / 2) % 1;
        const c = arc(px, py, 0.1 + q * 0.26, a - 0.8, a + 0.8, 8);
        pen.alpha(1 - q).line(c, false, 4, R.ink).line(c, false, 2.2, R.third).alpha(1);
      }
    }
  }

  /** A bump against a wall: short strokes fly off the tip. A hard turn: a small star. */
  drawBumps(pen: Pen, sim: Sim, time: number): void {
    const t = this.t - this.bumpAt;
    if (t < 0.6 || sim.walled > 0) {
      const q = sim.walled > 0 ? (time * 2.4) % 1 : t / 0.6;
      const tp = sim.segs.length ? sim.tipPoint() : { x: this.bx, y: this.by };
      const a = sim.segs.length ? sim.tip.a + Math.PI : Math.PI / 2;
      pen.alpha(1 - q * q);
      for (let i = -2; i <= 2; i++) {
        const b = a + i * 0.55;
        const r0 = 0.2 + q * 0.2;
        const r1 = r0 + 0.16 - Math.abs(i) * 0.025;
        const s = [tp.x + Math.cos(b) * r0, tp.y + Math.sin(b) * r0, tp.x + Math.cos(b) * r1, tp.y + Math.sin(b) * r1];
        pen.line(s, false, 5, R.ink).line(s, false, 2.8, R.red);
      }
      pen.alpha(1);
    }
    const u = this.t - this.turnAt;
    if (u < 0.4 && sim.segs.length) {
      const tp = sim.tipPoint();
      pen.alpha(1 - u / 0.4);
      sparkle(pen, tp.x, tp.y, 0.2 + u * 0.7, R.lamp0, 0.08);
      pen.alpha(1);
    }
  }

  /**
   * The ring round the lantern is the whole length the vine can have: a leaf for each segment
   * still to come, a dot for each already grown. Out of leaves, it asks for water.
   */
  drawGauge(pen: Pen, sim: Sim, x: number, y: number, time: number): void {
    const total = sim.maxLen;
    const spare = sim.spare;
    const ring = 0.6;
    const gap = 0.5;
    const da = (TAU - gap * 2) / Math.max(1, total);
    const low = spare <= 3;
    const pulse = 0.5 + 0.5 * Math.sin(time * 7);
    // a dark band keeps it readable over any wall
    const out = arc(x, y, ring + 0.115, Math.PI / 2 + gap * 0.8, Math.PI / 2 + TAU - gap * 0.8, 40);
    const inn = arc(x, y, ring - 0.1, Math.PI / 2 + gap * 0.8, Math.PI / 2 + TAU - gap * 0.8, 40);
    pen.alpha(0.5).strip(out, inn, R.dark).alpha(1);
    for (let i = 0; i < total; i++) {
      const a = Math.PI / 2 + gap + da * (i + 0.5);
      const ux = Math.cos(a);
      const uy = Math.sin(a);
      const cx = x + ux * ring;
      const cy = y + uy * ring;
      if (i >= spare) {
        pen.fill(circle(cx, cy, 0.02, 6), spare === 0 ? [R.red, R.lit2, pulse * 0.5] : R.dried);
        continue;
      }
      const g = 0.056;
      const w = Math.min(0.034, da * ring * 0.44);
      const p = [cx - ux * g, cy - uy * g, cx - uy * w, cy + ux * w, cx + ux * g * 1.5, cy + uy * g * 1.5, cx + uy * w, cy - ux * w];
      pen.fill(p, low ? [R.third, R.red, pulse * 0.6] : R.fig1);
    }
    if (spare === 0) {
      const k = 0.13 + 0.02 * pulse;
      const d = dropShape(x, y - ring - 0.3, k);
      pen.line(d, true, 4.5, R.ink).fill(d, R.water1).fill(ellipse(x - k * 0.24, y - ring - 0.36, k * 0.16, k * 0.3, 8), R.water0);
    }
    // holding both buttons winds this ring round to a new shoot
    const h = sim.resproutHold;
    if (h > 0) {
      const c = arc(x, y, ring + 0.24, Math.PI / 2, Math.PI / 2 - TAU * h, 40);
      pen.line(c, false, 7, R.ink).line(c, false, 4, R.fig1);
    }
  }

  /** The firefly that flies the way on, leaving a dotted line, and a ring on the next place with hold. */
  drawHint(pen: Pen, sim: Sim, prog: Progress, time: number): void {
    if (this.hint <= 0.01 || !sim.segs.length) return;
    const way = prog.way(sim);
    if (way.length < 6) return;
    const path = smooth(way, false, 4);
    const m = path.length / 2;
    const tone = R.lit3;
    const cycle = 2.6;
    const u = Math.min(1, ((this.fly % cycle) / cycle) * 1.35);
    const head = u * u * (3 - 2 * u) * (m - 1);
    for (let i = 2; i < m; i += 2) {
      const lag = (head - i) / m;
      if (lag < 0) break;
      pen.alpha(this.hint * Math.max(0.55, 1 - lag * 1.1)).fill(circle(path[i * 2], path[i * 2 + 1], 0.074, 9), R.ink).fill(circle(path[i * 2], path[i * 2 + 1], 0.048, 9), tone);
    }
    const i = Math.min(m - 2, Math.floor(head));
    const f = head - i;
    const x = path[i * 2] * (1 - f) + path[i * 2 + 2] * f + Math.sin(time * 9) * 0.03;
    const y = path[i * 2 + 1] * (1 - f) + path[i * 2 + 3] * f + Math.cos(time * 7) * 0.03;
    pen.alpha(this.hint);
    pen.glow(x, y, 0.8, R.lit2, 0.9);
    for (const d of [-1, 1]) pen.alpha(this.hint * 0.75).fill(ellipse(x + d * 0.13, y + 0.1, 0.12, 0.055 + 0.03 * Math.sin(time * 40), 9), R.snow0);
    pen.alpha(this.hint).fill(circle(x, y, 0.12, 12), R.ink).fill(circle(x, y, 0.088, 12), tone);
    // the place to go
    const ex = way[way.length - 2];
    const ey = way[way.length - 1];
    const q = (time * 0.9) % 1;
    for (const k of [q, (q + 0.5) % 1]) {
      const c = circle(ex, ey, 0.24 + k * 0.5, 28);
      pen.alpha(this.hint * Math.min(1, (1 - k) * 1.8)).line(c, true, 7.5, R.ink).line(c, true, 4.2, tone);
    }
    pen.alpha(1);
  }

  /** A small mouse with the button to press lit up, and a sign of what it does. */
  drawLesson(pen: Pen, sim: Sim, cx: number, cy: number, lx: number, ly: number, time: number, keep: { x: number; y: number } | null = null): void {
    if (!this.lesson || this.lessonA <= 0.01) return;
    const t = sim.segs.length ? sim.tipPoint() : { x: cx, y: cy };
    // beside the tip, on the side the lantern is not
    let side = lx > t.x ? -1 : 1;
    if (Math.abs(t.x + side * 1.55 - cx) > 5) side = -side;
    const x = clamp(t.x + side * 1.55, cx - 5, cx + 5);
    let y = clamp(t.y + 0.5, cy - 6.2, cy + 6.2);
    if (Math.hypot(x - lx, y - ly) < 1.3) y = ly + (ly > cy ? -1.5 : 1.5);
    if (keep && Math.hypot(x - keep.x, y - keep.y) < 1.4) y = keep.y + (y > keep.y ? 1.5 : -1.5);
    const a = this.lessonA;
    const press = Math.sin(time * 5) > -0.2 ? 1 : 0;
    const w = 0.3;
    const h = 0.42;
    pen.push(x, y + 0.03 * Math.sin(time * 2.5), side * -0.06);
    pen.alpha(a);
    const body = rrect(-w, -h, w, h, 0.29, 7);
    pen.line(scroll(0, h, Math.PI / 2 + 0.3, 0.42, 1, 0.8), false, 5, R.ink).line(scroll(0, h, Math.PI / 2 + 0.3, 0.42, 1, 0.8), false, 2.6, R.fig1);
    pen.line(body, true, 6, R.ink).fill(body, R.pale);
    for (const d of [-1, 1]) {
      const lit = this.lesson === 'both' || (this.lesson === 'grow') === (d < 0);
      const b = [...arc(0, h - 0.29, 0.29, d < 0 ? Math.PI : 0, Math.PI / 2, 8), 0, h, 0, 0.02, d * w, 0.02];
      b[0] = d * w;
      if (lit) pen.fill(b, press ? R.red : [R.red, R.pale, 0.55]);
      pen.line(b, true, 1.6);
    }
    pen.fill(rrect(-0.035, 0.12, 0.035, 0.3, 0.035), R.ink);
    // what it does: the shoot reaches out, draws back, or starts again
    const s = side;
    const p = (time * 0.9) % 1;
    const mark: Tone = R.lit3;
    const curl = (pts: number[]) => pen.line(pts, false, 7.5, R.ink).line(pts, false, 4.4, mark);
    if (this.lesson === 'grow') {
      const c = scroll(s * 0.58, -0.34, Math.PI / 2 - s * 0.1, 0.75, -s, 1.1);
      curl(c.slice(0, Math.max(4, Math.round((c.length / 2) * step(0, 0.7, p)) * 2)));
    } else if (this.lesson === 'wither') {
      const c = scroll(s * 0.58, -0.34, Math.PI / 2 - s * 0.1, 0.75, -s, 1.1);
      curl(c.slice(0, Math.max(4, Math.round((c.length / 2) * (1 - step(0, 0.7, p))) * 2)));
    } else {
      const c = arc(s * 0.72, 0, 0.27, Math.PI * 0.6, Math.PI * 0.6 - TAU * 0.82, 20);
      curl(c);
      const ex = c[c.length - 2];
      const ey = c[c.length - 1];
      const g = Math.PI * 0.6 - TAU * 0.82 - Math.PI / 2;
      const head = [ex + Math.cos(g) * 0.16, ey + Math.sin(g) * 0.16, ex + Math.cos(g + 2.3) * 0.13, ey + Math.sin(g + 2.3) * 0.13, ex + Math.cos(g - 2.3) * 0.13, ey + Math.sin(g - 2.3) * 0.13];
      pen.line(head, true, 4, R.ink).fill(head, mark);
    }
    pen.alpha(1);
    pen.pop();
  }
}
