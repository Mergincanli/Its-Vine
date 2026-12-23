// Everything that moves, drawn fresh each frame into dynamic meshes: the vine, its trail,
// loose and swinging things, ropes, insects, the lantern, and the weather.

import { moss } from '../art/kit/moss.ts';
import { rose, scroll, scrollBand } from '../art/curl.ts';
import { drawLock, leaf } from '../art/locks.ts';
import { ROLE as R, type Tone } from '../art/palette.ts';
import { circle, edges, ellipse, rrect, smooth, type Pen } from '../art/pen.ts';
import { ladybird, moth as drawMoth, songbird, stagBeetle } from '../art/kit/life.ts';
import { sparkle } from '../art/kit/light.ts';
import { bulb, insulator } from '../art/kit/street.ts';
import { flagstone } from '../art/kit/under.ts';
import { G } from '../level/house.ts';
import type { Dried, Seg, Sim } from '../sim/sim.ts';

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const TAU = Math.PI * 2;
const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.pow(1 - t, 3));
/** Ease out with a small overshoot. */
const back = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2));

function lerpAngle(a: number, b: number, t: number): number {
  let d = b - a;
  d -= TAU * Math.round(d / TAU);
  return a + d * t;
}
const hash = (i: number, k: number) => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

export interface VineLook {
  /** 0..1 between the previous and current physics step. */
  alpha: number;
  time: number;
  lx: number;
  ly: number;
  /** Lights that brighten leaves. */
  lights: { x: number; y: number; r: number }[];
  /** Seconds since the last drink, or -1. */
  drinkAge: number;
  age: (seg: Seg) => number;
}

const RUST: Tone = [R.warm0, R.lit1, 0.4];

/**
 * The vine. It is the boldest scrollwork in the picture: a two-tone stem, leaves that uncoil
 * from tight fiddleheads, tendrils, and a bud that leans to the light. Its line is 1.5 times
 * the normal width.
 */
export function drawVine(pen: Pen, sim: Sim, look: VineLook): void {
  const segs = sim.segs;
  const n = segs.length;
  if (n === 0) return;
  const W = 1.5;
  const h = sim.cfg.segLen / 2;
  const a = look.alpha;
  const xs: number[] = [];
  const ys: number[] = [];
  const as: number[] = [];
  for (const s of segs) {
    xs.push(lerp(s.px, s.x, a));
    ys.push(lerp(s.py, s.y, a));
    as.push(lerpAngle(s.pa, s.a, a));
  }
  const tipAge = look.age(segs[n - 1]);
  const pop = back(tipAge / 0.24);

  // how close each run of rootlets is to letting go
  const strain = new Array<number>(n).fill(0);
  if (sim.state === 'play') for (const r of sim.runs()) if (!r.deep && r.cap > 0) for (let i = r.from; i <= r.to; i++) strain[i] = Math.min(1, Math.max(0, (r.load / r.cap - 0.5) / 0.45));

  // rootlets: a tendril reaches the surface and spreads two curling fingers along it
  for (let i = 0; i < n; i++) {
    const r = segs[i].root;
    if (!r) continue;
    const g = ease((sim.tick - r.born) / 11);
    const st = strain[i];
    const fx = lerp(xs[i], r.qx, g) + (st > 0.4 ? Math.sin(look.time * 60 + i * 2) * 0.014 * st : 0);
    const fy = lerp(ys[i], r.qy, g);
    const tone: Tone = r.deep ? R.fig1 : st > 0 ? [R.fig1, R.red, st] : R.fig1;
    const ta = Math.atan2(r.wnx, -r.wny); // along the surface
    pen.line([xs[i], ys[i], fx, fy], false, 3.4, R.ink);
    pen.line([xs[i], ys[i], fx, fy], false, 2, tone);
    if (g > 0.6 && (r.wnx !== 0 || r.wny !== 0)) {
      const k = (g - 0.6) / 0.4;
      for (const d of [-1, 1]) {
        const dir = ta + (d < 0 ? Math.PI : 0) + d * 0.35;
        const c = scroll(fx + r.wnx * 0.012, fy + r.wny * 0.012, dir, (0.15 + hash(segs[i].id, 3) * 0.08) * k, d, 0.95);
        pen.line(c, false, 1.6, tone);
      }
    }
  }

  const warn = sim.spare === 0 && sim.lantern.grow ? 3 : 0;
  const lit = (x: number, y: number) => look.lights.some((l) => Math.hypot(x - l.x, y - l.y) < l.r);
  const pulse = (i: number) => look.drinkAge >= 0 && Math.abs(i - (n - 1 - look.drinkAge * 38)) < 2.4;

  // leaves behind the stem, then the stem, then leaves in front
  const drawLeaves = (front: boolean) => {
    for (let i = 0; i < n; i++) {
      const s = segs[i];
      const id = s.id;
      if (((id >> 1) % 2 === 0) !== front || id % 2) continue;
      const age = look.age(s) - 0.12;
      if (age < 0) continue;
      const u = back(age / 0.55);
      const side = (id >> 1) % 2 ? 1 : -1;
      const nx = -Math.sin(as[i]) * side;
      const ny = Math.cos(as[i]) * side;
      const bx = xs[i] + nx * 0.05;
      const by = ys[i] + ny * 0.05;
      const on = lit(xs[i], ys[i]);
      let tone: Tone = on ? R.fig1 : R.fig0;
      let under: Tone = on ? R.fig0 : R.fig2;
      if (i < warn) tone = under = RUST;
      if (pulse(i)) tone = R.lamp0;
      const dir = as[i] + side * 1.02;
      const size = 0.86 + hash(id, 1) * 0.34;
      pen.anim(bx, by, 0.6, (id * 0.137) % 1);
      if ((id >> 1) % 3 !== 1) {
        // the curl uncoils as it opens
        leaf(pen, bx, by, 0.34 * size * u, as[i] + side * 1.7, under, 0.4, W * 0.9, u > 0.8);
        drawLock(pen, bx, by, 0.56 * size * (0.35 + 0.65 * u), dir, -side, tone, { curl: 1.35 - 0.6 * Math.min(1, u), fat: 0.42, bend: 0.5, hairs: 2, w: W });
      } else {
        drawLock(pen, bx, by, 0.36 * size * (0.35 + 0.65 * u), as[i] + side * 1.75, -side, under, { curl: 1.2 - 0.4 * Math.min(1, u), fat: 0.42, bend: 0.5, hairs: 1, w: W * 0.9 });
        leaf(pen, bx, by, 0.56 * size * u, dir - side * 0.15, tone, 0.38, W, true);
      }
      // a tendril at every third node, coiling and uncoiling a little as the vine moves
      if ((id >> 1) % 3 === 0 && age > 0.4) {
        const v = s.body.linvel();
        const sp = Math.min(1, Math.hypot(v.x, v.y) / 6);
        pen.line(scroll(bx, by, as[i] - side * 0.7, 0.36 * ease((age - 0.4) / 0.6), side, 1.5 - sp * 0.6 + 0.1 * Math.sin(look.time * 2 + id)), false, 1.3, i < warn ? RUST : on ? R.fig1 : R.stem0);
      }
      pen.still();
    }
  };
  drawLeaves(false);

  // the stem: old wood toward the tail, green toward the tip, one flat light along it
  const pts: number[] = [xs[0] - Math.cos(as[0]) * h, ys[0] - Math.sin(as[0]) * h];
  for (let i = 0; i < n; i++) {
    const k = i === n - 1 ? h * (2 * Math.max(0.05, pop) - 1) : h;
    pts.push(xs[i] + Math.cos(as[i]) * k, ys[i] + Math.sin(as[i]) * k);
  }
  const line = smooth(pts, false, 3);
  const m = line.length / 2;
  const segAt = (u: number) => Math.min(n - 1, Math.max(0, Math.floor(u * n)));
  const wid = (u: number) => {
    const old = Math.min(1, look.age(segs[segAt(u)]) / 2.2);
    const taper = Math.min(1, (1 - u) * n * 0.35 + 0.55);
    // the cut end of the tail withers to a point
    const tail = segs[0].anchored ? 1 : Math.min(1, 0.25 + u * n * 0.55);
    return (0.105 + 0.075 * old) * taper * tail;
  };
  const e = edges(line, wid);
  let split = 0;
  for (let i = 0; i < n; i++) if (look.age(segs[i]) > 1.5) split = i + 1;
  const cut = Math.round((split / n) * (m - 1));
  const part = (from: number, to: number, tone: Tone) => {
    if (to > from) pen.strip(e.left.slice(from * 2, (to + 1) * 2), e.right.slice(from * 2, (to + 1) * 2), tone);
  };
  part(0, cut, R.stem1);
  part(cut, m - 1, R.stem0);
  if (warn) part(0, Math.min(m - 1, warn * 3), RUST);
  // the light runs along the upper side
  const g1 = edges(line, (u) => wid(u) * 0.72);
  const g2 = edges(line, (u) => wid(u) * 0.24);
  const upL: number[] = [];
  const upR: number[] = [];
  for (let i = 0; i < m; i++) {
    const up = g1.left[i * 2 + 1] >= g1.right[i * 2 + 1];
    const A = up ? g1.left : g1.right;
    const B = up ? g2.left : g2.right;
    upL.push(A[i * 2], A[i * 2 + 1]);
    upR.push(B[i * 2], B[i * 2 + 1]);
  }
  if (cut > 1) pen.strip(upL.slice(0, (cut + 1) * 2), upR.slice(0, (cut + 1) * 2), R.stem0);
  if (cut < m - 1) pen.strip(upL.slice(cut * 2), upR.slice(cut * 2), R.fig1);
  // bark: a twist line on old wood
  for (let i = 0; i < split; i++) {
    const k = Math.min(m - 2, Math.round(((i + 0.5) / n) * (m - 1)));
    pen.line([e.left[k * 2], e.left[k * 2 + 1], e.right[(k + 1) * 2], e.right[(k + 1) * 2 + 1]], false, 0.9);
  }
  // the drink's pulse of light
  if (look.drinkAge >= 0) {
    const c = Math.round((1 - (look.drinkAge * 38) / n) * (m - 1));
    part(Math.max(0, c - 5), Math.min(m - 1, Math.max(0, c + 5)), R.lamp0);
  }
  pen.line(e.left, false, W);
  pen.line(e.right, false, W);

  drawLeaves(true);

  // the bud: a fiddlehead that leans toward the lantern
  const tx = pts[pts.length - 2];
  const ty = pts[pts.length - 1];
  const want = Math.atan2(look.ly - ty, look.lx - tx);
  const ta = lerpAngle(as[n - 1], want, 0.42);
  const s = 0.44 * Math.max(0.35, pop) * (sim.nibbled ? 0.7 : 1);
  const hand = Math.sin(want - as[n - 1]) >= 0 ? -1 : 1;
  const tone = look.drinkAge >= 0 && look.drinkAge < 0.25 ? R.lamp0 : R.fig1;
  for (const d of [-1, 1]) leaf(pen, tx, ty, s * 0.62, ta + d * 0.95, R.fig0, 0.44, W * 0.9, false);
  drawLock(pen, tx - Math.cos(ta) * 0.03, ty - Math.sin(ta) * 0.03, s, ta, hand, tone, { curl: 1.15 + 0.08 * Math.sin(look.time * 3), fat: 0.52, bend: 0.3, hairs: 2, w: W });
}

// ---------------------------------------------------------------- the trail

export interface TrailLook {
  time: number;
  /** Finale: everything above this height has bloomed. */
  bloomY: number | null;
}

/** Consecutive withered segments that join end to end. */
interface Chain {
  segs: number[];
  lastId: number;
  bx: number;
  by: number;
}

/**
 * The withered stem on the wall. Pieces that join end to end become one flowing line; loose
 * bits and pieces that would pile up where the wall is already full are left out, and so
 * repeated tries at one place do not turn into straw.
 */
export class Trail {
  private spots: { x: number; y: number; i: number; side: number; size: number; kind: number }[] = [];
  private chains: Chain[] = [];
  private grid = new Map<string, number>();
  private seen = 0;

  reset(): void {
    this.spots.length = 0;
    this.chains.length = 0;
    this.grid.clear();
    this.seen = 0;
  }

  private plan(d: Dried[]): void {
    if (d.length < this.seen) this.reset();
    for (let i = this.seen; i < d.length; i++) {
      const s = d[i];
      const x = (s.ax + s.bx) / 2;
      const y = (s.ay + s.by) / 2;
      const cell = `${Math.round(x / 0.42)},${Math.round(y / 0.42)}`;
      const full = this.grid.get(cell) ?? 0;
      if (full >= 3) continue;
      this.grid.set(cell, full + 1);
      const c = this.chains[this.chains.length - 1];
      if (c && s.id === c.lastId + 1 && Math.hypot(s.ax - c.bx, s.ay - c.by) < 0.17) {
        c.segs.push(i);
        c.lastId = s.id;
        c.bx = s.bx;
        c.by = s.by;
        // the ornament waits until the line is long enough to carry it
        if (c.segs.length < 4 || s.id % 2) continue;
        let near = 9;
        for (let k = this.spots.length - 1; k >= 0; k--) near = Math.min(near, Math.hypot(this.spots[k].x - x, this.spots[k].y - y));
        if (near < 0.5) continue;
        const k = this.spots.length;
        this.spots.push({ x, y, i, side: k % 2 ? 1 : -1, size: 0.34 + hash(s.id, 7) * 0.24, kind: k % 3 });
      } else this.chains.push({ segs: [i], lastId: s.id, bx: s.bx, by: s.by });
    }
    this.seen = d.length;
  }

  /** True while something in the trail is still drawing itself. */
  busy(sim: Sim): boolean {
    const d = sim.dried;
    return d.length > 0 && sim.tick - d[d.length - 1].tick < 80;
  }

  /**
   * Withered stem stays on the wall as engraving: one wandering line that throws off scrolls,
   * tone on tone. By the end the whole route is a carved panel up the house, and it blooms.
   */
  draw(pen: Pen, sim: Sim, look: TrailLook): void {
    const d = sim.dried;
    this.plan(d);
    const bloomed = (y: number) => look.bloomY !== null && y >= look.bloomY;
    const pale: Tone = R.dried;
    const lastChain = this.chains[this.chains.length - 1];
    for (const c of this.chains) {
      if (c.segs.length < 4 && c !== lastChain) continue;
      if (look.bloomY !== null) {
        for (const i of c.segs) {
          const s = d[i];
          const b = bloomed(s.ay);
          if (b) pen.line([s.ax, s.ay, s.bx, s.by], false, 5, R.ink);
          pen.line([s.ax, s.ay, s.bx, s.by], false, b ? 3 : 2.1, b ? R.stem0 : pale);
        }
        continue;
      }
      const pts: number[] = [d[c.segs[0]].ax, d[c.segs[0]].ay];
      for (const i of c.segs) pts.push(d[i].bx, d[i].by);
      // the line runs out to a point at both ends
      const line = smooth(pts, false, 3);
      const e = edges(line, (u) => 0.052 * Math.min(1, Math.min(u, 1 - u) * c.segs.length * 0.5 + 0.12));
      pen.strip(e.left, e.right, pale);
    }
    for (const q of this.spots) {
      const s = d[q.i];
      if (!s) continue;
      const a = Math.atan2(s.by - s.ay, s.bx - s.ax);
      const g = ease((sim.tick - s.tick) / 70);
      if (g <= 0) continue;
      const dir = a + q.side * 0.6;
      const b = bloomed(q.y);
      const t = b ? Math.min(1, (q.y - (look.bloomY as number)) / 2.6) : 0;
      if (!b) {
        const c = scroll(q.x, q.y, dir, q.size, q.side, 1.4);
        const k = Math.max(2, Math.round((c.length / 2) * g));
        pen.line(c.slice(0, k * 2), false, 1.7, pale);
        if (q.kind === 0 && g > 0.7) {
          const m = Math.floor(c.length / 2 / 5) * 2;
          drawLock(pen, c[m], c[m + 1], 0.2 * g, dir - q.side * 1.1, q.side, pale, { lineless: true, fat: 0.36, curl: 0.6 });
        } else if (q.kind === 1 && g > 0.7) {
          drawLock(pen, q.x, q.y, 0.24 * g, a - q.side * 0.9, -q.side, pale, { lineless: true, fat: 0.36, curl: 0.7 });
        }
        continue;
      }
      // in bloom: curled leaves first, then roses, then small blue flowers
      const o = back(t * 2.4);
      pen.anim(q.x, q.y, 0.5, hash(s.id, 2));
      drawLock(pen, q.x, q.y, 0.62 * o, dir + q.side * 0.35, q.side, R.fig0, { curl: 1.3 - 0.5 * Math.min(1, o), fat: 0.44, hairs: 2, w: 1.2 });
      drawLock(pen, q.x, q.y, 0.46 * o, a - q.side * 1.0, -q.side, R.fig1, { curl: 1.2 - 0.4 * Math.min(1, o), fat: 0.44, hairs: 1, w: 1.2 });
      const f = back((t - 0.3) * 2);
      const nx = -Math.sin(a) * q.side;
      const ny = Math.cos(a) * q.side;
      if (f > 0 && q.kind !== 2) rose(pen, q.x - nx * 0.16, q.y - ny * 0.16, (0.17 + hash(s.id, 4) * 0.09) * f, R.bloom0, [R.bloom0, R.snow0, 0.5], s.id, 1.2);
      else if (f > 0) {
        for (let k = 0; k < 3; k++) {
          const cx = q.x - nx * 0.2 + Math.cos(k * 2.1 + s.id) * 0.14;
          const cy = q.y - ny * 0.2 + Math.sin(k * 2.1 + s.id) * 0.14;
          const r = 0.06 * f;
          for (let j = 0; j < 5; j++) pen.fill(circle(cx + Math.cos((j / 5) * TAU) * r, cy + Math.sin((j / 5) * TAU) * r, r * 0.72, 7), R.bloom1);
          pen.fill(circle(cx, cy, r * 0.55, 7), R.lit3);
        }
      }
      pen.still();
    }
  }
}

// ---------------------------------------------------------------- props

/** A fat drop of water, point up. */
const water = (x: number, y: number, k: number) => smooth([x, y + k * 0.95, x + k * 0.22, y + k * 0.5, x + k * 0.62, y, x + k * 0.72, y - k * 0.36, x + k * 0.48, y - k * 0.78, x, y - k * 0.95, x - k * 0.48, y - k * 0.78, x - k * 0.72, y - k * 0.36, x - k * 0.62, y, x - k * 0.22, y + k * 0.5], true, 3);

export function drawProps(pen: Pen, sim: Sim, alpha: number, time: number, waterLeft: (id: string) => number): void {
  // the sign's bracket stays on the wall
  const { hx, hy } = G.sign;
  if (sim.props.some((p) => p.piece.kit === 'hanging-sign')) {
    scrollBand(pen, scroll(hx - 0.62, hy + 0.04, 0.32, 0.9, -1, 0.9, 1.9), 0.05, 0.02, R.ink, 1, false);
    pen.line([hx - 0.62, hy, hx + 0.46, hy], false, 2);
    pen.fill(circle(hx, hy, 0.045, 10), R.ink);
  }
  for (const p of sim.props) {
    const x = lerp(p.px, p.x, alpha);
    const y = lerp(p.py, p.y, alpha);
    pen.push(x, y, lerpAngle(p.pa, p.a, alpha));
    if (p.piece.kit === 'flagstone') {
      flagstone(pen, -0.25, -0.15, 0.25, 0.15, p.piece.id.length);
      moss(pen, 0.25, 0.15, -0.25, 0.15, 0, 1, { seed: 31, cover: 0.7, sprout: 0.5 });
    } else if (p.piece.kit === 'hanging-sign') {
      const w = G.sign.x1 - G.sign.x0;
      const top = G.sign.y1 - hy;
      const bot = G.sign.y0 - hy;
      for (const d of [-1, 1]) {
        pen.line([d * w * 0.3, 0, d * w * 0.3, top], false, 1.3);
        pen.line(circle(d * w * 0.3, top / 2, 0.035, 8), true, 1.1);
      }
      const q = rrect(-w / 2, bot, w / 2, top, 0.09);
      pen.fill(q, R.red);
      pen.fill([-w / 2 + 0.02, top - 0.07, w / 2 - 0.02, top - 0.07, w / 2 - 0.05, top - 0.01, -w / 2 + 0.05, top - 0.01], R.trim1);
      pen.line(q, true, 1.3);
      pen.line(rrect(-w / 2 + 0.06, bot + 0.06, w / 2 - 0.06, top - 0.09, 0.05), true, 1, R.lit3);
      // one emblem: a steaming cup
      const c = (top + bot) / 2 - 0.08;
      pen.fill(smooth([-0.19, c + 0.13, 0.19, c + 0.13, 0.16, c - 0.02, 0.07, c - 0.12, -0.07, c - 0.12, -0.16, c - 0.02], true, 3), R.lit3);
      pen.line([-0.22, c - 0.16, 0.22, c - 0.16], false, 1.6, R.lit3);
      for (const d of [-0.07, 0.07]) pen.line(scroll(d, c + 0.17, Math.PI / 2, 0.14, d > 0 ? 1 : -1, 0.8), false, 1.1, R.lit3);
      // it holds, so it has moss
      moss(pen, w / 2, top, -w / 2, top, 0, 1, { seed: 4, cover: 0.8, sprout: 0.6 });
      moss(pen, w / 2, bot, w / 2, top, 1, 0, { seed: 9, cover: 0.55, size: 0.85, sprout: 0.2 });
      moss(pen, -w / 2, top, -w / 2, bot, -1, 0, { seed: 12, cover: 0.55, size: 0.85, sprout: 0.2 });
      moss(pen, -w / 2, bot, w / 2, bot, 0, -1, { seed: 15, cover: 0.5, size: 0.85, sprout: 0.2 });
    }
    pen.pop();
  }

  for (const rope of sim.ropes) {
    const pts: number[] = [];
    rope.links.forEach((l, i) => {
      const x = lerp(l.px, l.x, alpha);
      const y = lerp(l.py, l.y, alpha);
      const a = lerpAngle(l.pa, l.a, alpha);
      if (i === 0) pts.push(x - Math.cos(a) * l.half, y - Math.sin(a) * l.half);
      pts.push(x + Math.cos(a) * l.half, y + Math.sin(a) * l.half);
    });
    const wire = rope.id === 'wire';
    if (wire) pen.line(pts, false, 4.6, R.ink).line(pts, false, 2.8, R.red);
    else pen.line(pts, false, 1.6);
    // a rope that holds has moss on it, like everything that holds
    if (sim.level.ropes.find((r) => r.id === rope.id)?.tag === 'grip')
      for (let i = 0; i + 3 < pts.length; i += 2) {
        const dx = pts[i + 2] - pts[i];
        const dy = pts[i + 3] - pts[i + 1];
        const l = (Math.hypot(dx, dy) || 1) * Math.sign(dx || 1);
        const nx = -dy / l;
        const ny = dx / l;
        moss(pen, pts[i] + nx * 0.03, pts[i + 1] + ny * 0.03, pts[i + 2] + nx * 0.03, pts[i + 3] + ny * 0.03, nx, ny, { seed: 21 + i, cover: 0.62, size: 0.9, sprout: 0.45 });
      }
    if (!wire) for (let i = 2; i < pts.length - 2; i += 4) bulb(pen, pts[i], pts[i + 1], 1.25);
  }

  // water: light, so lineless; it dims once it has been drunk
  for (const w of sim.level.waters) {
    const g = waterLeft(w.id);
    const beat = 1 + 0.07 * Math.sin(time * 2.2 + w.x);
    if (w.kit === 'puddle') {
      pen.glow(w.x, 0.2, 1.5, R.water1, 0.75 * g);
      pen.alpha(0.35 + 0.65 * g);
      pen.fill(ellipse(w.x, 0.05, 0.92, 0.15, 30), R.water1);
      pen.fill(ellipse(w.x - 0.05, 0.07, 0.68, 0.095, 24), [R.water1, R.water0, 0.4 + 0.6 * g]);
      for (let k = 0; k < 3; k++) {
        const t = (time * 0.5 + k / 3) % 1;
        pen.alpha(g * (1 - t)).line(ellipse(w.x + (k - 1) * 0.24, 0.075, 0.5 * t, 0.075 * t, 18), true, 1.3, R.white);
      }
      // drops leap out of it where the rain lands: this is water to drink
      for (let k = 0; k < 4; k++) {
        const t = (time * 0.75 + k * 0.27) % 1;
        const x = w.x + (k - 1.5) * 0.3 + (k % 2 ? 0.12 : -0.12) * t;
        pen.alpha(g * Math.min(1, (1 - t) * 3)).fill(water(x, 0.12 + Math.sin(t * Math.PI) * (0.34 + 0.12 * (k % 3)), 0.075), R.water0);
      }
      pen.alpha(1);
      const s = 0.2 * beat;
      const y = 0.72 + 0.06 * Math.sin(time * 2.2);
      pen.alpha(g).fill(water(w.x, y, s), R.water1).fill(water(w.x + s * 0.04, y - s * 0.1, s * 0.74), [R.water1, R.water0, 0.55]).fill(ellipse(w.x - s * 0.24, y - s * 0.3, s * 0.13, s * 0.26, 10), R.water0).alpha(1);
      if (g > 0.4) sparkle(pen, w.x + 0.1, y + 0.1, 0.24 * g * beat, R.white);
      continue;
    }
    pen.glow(w.x, w.y, w.r * 1.7, R.water1, 0.25 + 0.6 * g);
    if (w.kit === 'insulator') {
      insulator(pen, w.x, G.pole.armY1, 1.7);
      if (g > 0.4) sparkle(pen, w.x + 0.05, w.y + 0.12, 0.24 * g * beat, R.white);
      continue;
    }
    // a hanging drop, fat with light, and those already falling
    const s = w.r * 0.5 * beat;
    pen.alpha(0.4 + 0.6 * g);
    pen.fill(water(w.x, w.y, s), R.water1);
    pen.fill(water(w.x + s * 0.04, w.y - s * 0.1, s * 0.74), [R.water1, R.water0, 0.55]);
    pen.fill(ellipse(w.x - s * 0.24, w.y - s * 0.3, s * 0.13, s * 0.26, 10), R.water0);
    pen.alpha(1);
    for (let k = 0; k < 3; k++) {
      const t = (time * 0.8 + k / 3) % 1;
      pen.alpha(g * (1 - t * 0.8)).fill(water(w.x + (k - 1) * 0.03, w.y - 0.22 - t * t * 1.1, 0.075), R.water0).alpha(1);
    }
    if (g > 0.4) sparkle(pen, w.x + s * 0.3, w.y + s * 0.3, 0.2 * g * beat, R.white);
  }
}

export function drawInsects(pen: Pen, sim: Sim, alpha: number, time: number): void {
  const ins = sim.insects;
  for (const b of ins.beetles) {
    const jaws = b.state === 'jaws' ? 1 - b.timer / 42 : 0;
    pen.push(lerp(b.px, b.x, alpha), lerp(b.py, b.y, alpha) + 0.01, 0, b.hx >= 0 ? 1 : -1, 1);
    stagBeetle(pen, 0.78, jaws, b.state === 'jaws' ? 1 : 0, b.state === 'walk' ? time * 2.2 : 0);
    pen.pop();
  }
  for (const m of ins.moths) {
    const flap = m.state === 'landed' ? 0.85 : 0.5 + 0.5 * Math.sin(time * 24 + m.phase);
    pen.push(lerp(m.px, m.x, alpha), lerp(m.py, m.y, alpha), Math.max(-0.5, Math.min(0.5, m.vx * 0.12)));
    drawMoth(pen, 0.4, flap);
    pen.pop();
  }
  for (const b of ins.birds) {
    if (!b.gone) {
      pen.push(b.x, b.y + 0.05, 0, b.link % 2 ? 1 : -1, 1);
      songbird(pen, 0.55, null);
      pen.pop();
      continue;
    }
    const t = b.t / 60;
    if (t > 4) continue;
    const d = b.link % 2 ? 1 : -1;
    pen.push(b.x + t * 2.4 * d, b.y + 0.1 + t * 2.7 + Math.sin(t * 9) * 0.1, 0, d, 1);
    songbird(pen, 0.55, Math.sin(t * 24));
    pen.pop();
  }
}

/**
 * The lantern: a small brass cage round a flame, with a four-point star. The guide draws the
 * ring round it.
 */
export function drawLantern(pen: Pen, x: number, y: number, bright: number, time: number): void {
  const r = 0.15 + 0.03 * bright;
  pen.glow(x, y, 0.62 + 0.4 * bright, R.lit2, 0.5 + 0.3 * bright);
  sparkle(pen, x, y, 0.42 + 0.22 * bright + 0.03 * Math.sin(time * 5), R.lamp0, 0.07);
  pen.radial(x, y, r * 1.12, R.lamp0, R.lamp1, r * 1.35, 18);
  pen.line(ellipse(x, y, r * 1.12, r * 1.35, 20), true, 1.4);
  pen.line(ellipse(x, y, r * 0.42, r * 1.35, 14), true, 0.9);
  pen.fill(rrect(x - r * 0.62, y + r * 1.22, x + r * 0.62, y + r * 1.52, 0.015), R.ink);
  pen.fill(rrect(x - r * 0.62, y - r * 1.5, x + r * 0.62, y - r * 1.2, 0.015), R.ink);
  pen.line(circle(x, y + r * 1.85, r * 0.36, 10), true, 1.4);
}

/** A ladybird riding a leaf of the vine. */
export function drawLadybird(pen: Pen, sim: Sim, alpha: number): void {
  const n = sim.segs.length;
  if (n < 9) return;
  const s = sim.segs[n - 7];
  const a = lerpAngle(s.pa, s.a, alpha);
  pen.push(lerp(s.px, s.x, alpha) - Math.sin(a) * 0.08, lerp(s.py, s.y, alpha) + Math.cos(a) * 0.08, a);
  ladybird(pen, 0.07);
  pen.pop();
}

// ---------------------------------------------------------------- weather

export type WeatherKind = 'none' | 'rain' | 'slant' | 'wind' | 'fireflies' | 'snow' | 'sun';

/** Weather, over everything, in stage space (origin at the centre of the 12 by 15 frame). */
export function drawWeather(pen: Pen, kind: WeatherKind, amount: number, time: number, groundY: number): void {
  if (amount <= 0.01 || kind === 'none') return;
  if (kind === 'rain' || kind === 'slant') {
    const slant = kind === 'slant';
    const n = Math.round((slant ? 170 : 130) * amount);
    for (let i = 0; i < n; i++) {
      const z = i % 3;
      const speed = (slant ? 15 : 13) + z * 4 + hash(i, 1) * 3;
      const len = slant ? 0.24 + z * 0.12 : 0.9 + z * 0.6 + hash(i, 2) * 0.6;
      const span = 18;
      const fall = (time * speed + hash(i, 3) * span) % span;
      const y = 9 - fall;
      let x = (hash(i, 4) - 0.5) * 13.5;
      const dx = slant ? -len * 0.36 : 0;
      if (slant) x += fall * 0.36 - 3;
      const w = 0.007 + z * 0.004;
      pen.alpha(0.22 + z * 0.2);
      if (y - len < groundY) continue;
      pen.fill([x, y, x + w, y, x + w + dx, y - len, x + dx, y - len], R.white);
      if (!slant && z === 2) pen.fill([x, y - len - 0.12, x + w, y - len - 0.12, x + w, y - len - 0.44, x, y - len - 0.44], R.white);
    }
    // where it lands: small crowns along the pavement
    if (groundY > -7.6) {
      for (let i = 0; i < 26 * amount; i++) {
        const t = (time * (1.6 + hash(i, 6)) + hash(i, 7)) % 1;
        const cyc = Math.floor(time * (1.6 + hash(i, 6)) + hash(i, 7));
        const x = (hash(i + cyc * 31, 8) - 0.5) * 12.4;
        const y = groundY - hash(i + cyc * 17, 9) * 1.1;
        pen.alpha((1 - t) * 0.75);
        pen.line(ellipse(x, y, 0.05 + t * 0.16, 0.012 + t * 0.03, 10), true, 0.8, R.white);
        for (const d of [-1, 1]) pen.fill([x + d * t * 0.09, y + t * 0.16 * (1 - t) * 3, x + d * t * 0.09 + 0.014, y + t * 0.16 * (1 - t) * 3, x + d * t * 0.09 + 0.007, y + t * 0.16 * (1 - t) * 3 + 0.025], R.white);
      }
    }
    pen.alpha(1);
  } else if (kind === 'snow') {
    const n = Math.round(84 * amount);
    for (let i = 0; i < n; i++) {
      const z = i % 3;
      const span = 17;
      const fall = (time * (0.8 + z * 0.5) + hash(i, 3) * span) % span;
      const y = 8.5 - fall;
      const x = (hash(i, 4) - 0.5) * 13 + Math.sin(time * 0.8 + i) * 0.35;
      const r = 0.022 + z * 0.016;
      pen.glow(x, y, r * 3.4, R.white, 0.5);
      pen.fill(circle(x, y, r, 9), R.white);
    }
  } else if (kind === 'wind') {
    const n = Math.round(30 * amount);
    for (let i = 0; i < n; i++) {
      const span = 16;
      const t = (time * (2.2 + hash(i, 1) * 1.8) + hash(i, 2) * span) % span;
      const x = -8 + t;
      const y = (hash(i, 3) - 0.5) * 15 - t * 0.18 + Math.sin(time * 2 + i) * 0.25;
      const s = 0.2 + hash(i, 6) * 0.12;
      const tone = i % 5 === 0 ? R.red : i % 2 ? R.fig0 : R.lit2;
      if (i % 3 === 0) drawLock(pen, x, y, s, time * (1.4 + hash(i, 5)) + i, i % 2 ? 1 : -1, tone, { hairs: 0, fat: 0.4, curl: 0.7, w: 0.9 });
      else leaf(pen, x, y, s, time * (1.4 + hash(i, 5)) + i, tone, 0.44, 0.9, false);
    }
    // ribbons of mist
    for (let k = 0; k < 5; k++) {
      const y0 = -6 + k * 2.9 + Math.sin(time * 0.3 + k) * 0.5;
      const mid: number[] = [];
      for (let i = 0; i <= 28; i++) mid.push(-6.8 + i * 0.49, y0 + Math.sin(i * 0.42 + time * 0.8 + k * 2) * 0.24);
      const e = edges(mid, (u) => 0.02 + 0.5 * Math.pow(Math.sin(Math.PI * u), 1.5) * (0.55 + 0.45 * Math.sin(u * 7 + time * 0.8 + k * 1.7)));
      pen.alpha(0.15 * amount).strip(e.left, e.right, R.cloud).alpha(1);
    }
  } else if (kind === 'fireflies') {
    const n = Math.round(26 * amount);
    for (let i = 0; i < n; i++) {
      const x = (hash(i, 1) - 0.5) * 12 + Math.sin(time * (0.3 + hash(i, 2) * 0.3) + i) * 0.8;
      const y = (hash(i, 3) - 0.5) * 14 + Math.cos(time * (0.25 + hash(i, 4) * 0.3) + i * 2) * 0.7;
      const g = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(time * (1.2 + hash(i, 5)) + i * 3), 2);
      pen.glow(x, y, 0.2, R.lit2, 0.8 * g * amount);
      pen.alpha(g * amount).fill(circle(x, y, 0.04, 9), R.lit3).alpha(1);
    }
  } else if (kind === 'sun') {
    // flat diagonal shafts
    for (let i = 0; i < 6; i++) {
      const x = -4.4 + i * 2.3 + Math.sin(time * 0.15 + i) * 0.15;
      const w = 0.35 + (i % 3) * 0.42;
      pen.mist([x + 7, 7.6, x + 7 + w, 7.6, x + w * 1.5 - 3.4, -7.6, x - 3.4, -7.6], R.lit3, x + 7, 7.6, x - 3.4, -7.6, 0.26 * amount, 0.03);
    }
    for (let i = 0; i < 14; i++) {
      const tw = 0.5 + 0.5 * Math.sin(time * 1.7 + i * 2.1);
      sparkle(pen, (hash(i, 1) - 0.5) * 11.4, (hash(i, 2) - 0.5) * 14.4, (0.06 + hash(i, 3) * 0.12) * tw * amount, R.white);
    }
  }
}
