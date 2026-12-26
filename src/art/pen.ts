// The drawing surface every kit piece draws on. A Pen records flat fills, lineless
// gradients and even-width lines as a display list; the renderer turns that list into
// meshes. Nothing here touches the DOM or three.js, so it also runs in tests.

import { ROLE, type Tone } from './palette.ts';

export const OP_FILL = 0;
export const OP_GRAD = 1;
export const OP_LINE = 2;
export const OP_RADIAL = 3;
/** A ribbon given as its two edges: never triangulated, so it may overlap itself. */
export const OP_STRIP = 4;

/** Lettering on an object in the scene, drawn with a system serif by the renderer. */
export interface TextOp {
  str: string;
  x: number;
  y: number;
  /** Capital height in units. */
  size: number;
  rot: number;
  tone: Tone;
  /** Letter spacing in em. */
  track: number;
  italic: boolean;
}

export interface Op {
  k: number;
  pts: number[];
  /** Tone: role a, role b, blend 0..1. For gradients: a at the axis start, b at its end. */
  a: number;
  b: number;
  t: number;
  /** Line width as a multiple of the one line. */
  w: number;
  closed: boolean;
  /** Gradient axis [ax, ay, bx, by]. */
  g: number[] | null;
  /** Pivot and animation flags, for foliage that sways, parts and lights up. */
  px: number;
  py: number;
  sway: number;
  phase: number;
  lit: number;
  part: number;
  /** Opacity 0..1 (used by light shapes only). */
  alpha: number;
  /** Opacity at the far end of a gradient or the rim of a radial. */
  alpha2: number;
}

export type Pts = number[];

export class Pen {
  ops: Op[] = [];
  texts: TextOp[] = [];
  /** Default line tone. */
  ink: Tone = ROLE.ink;
  /** When false, line() draws nothing: used for far layers that are lineless. */
  lines = true;
  private m: number[] = [1, 0, 0, 1, 0, 0];
  private stack: number[][] = [];
  private pv = { px: 0, py: 0, sway: 0, phase: 0, lit: 0, part: 0, on: false };
  private alphaNow = 1;

  /** Enter a local frame: translate, rotate, scale. */
  push(x = 0, y = 0, rot = 0, sx = 1, sy = sx): this {
    this.stack.push(this.m.slice());
    const [a, b, c, d, e, f] = this.m;
    const cs = Math.cos(rot);
    const sn = Math.sin(rot);
    // m = m * T(x,y) * R(rot) * S(sx,sy)
    const na = (a * cs + c * sn) * sx;
    const nb = (b * cs + d * sn) * sx;
    const nc = (-a * sn + c * cs) * sy;
    const nd = (-b * sn + d * cs) * sy;
    this.m = [na, nb, nc, nd, a * x + c * y + e, b * x + d * y + f];
    return this;
  }

  pop(): this {
    const m = this.stack.pop();
    if (m) this.m = m;
    return this;
  }

  /** Transform a local point to the pen's output space. */
  at(x: number, y: number): [number, number] {
    const m = this.m;
    return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  }

  /** Scale of the current frame (geometric mean), for sizing things that must not scale. */
  scale(): number {
    const m = this.m;
    return Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));
  }

  private tf(pts: Pts): number[] {
    const m = this.m;
    const out = new Array<number>(pts.length);
    for (let i = 0; i < pts.length; i += 2) {
      const x = pts[i];
      const y = pts[i + 1];
      out[i] = m[0] * x + m[2] * y + m[4];
      out[i + 1] = m[1] * x + m[3] * y + m[5];
    }
    return out;
  }

  /** Following shapes sway about a pivot (local coordinates), can part and can light up. */
  anim(px: number, py: number, sway: number, phase: number, lit = 0, part = 0): this {
    const p = this.at(px, py);
    this.pv = { px: p[0], py: p[1], sway, phase, lit, part, on: true };
    return this;
  }

  still(): this {
    this.pv.on = false;
    return this;
  }

  alpha(a: number): this {
    this.alphaNow = a;
    return this;
  }

  private op(k: number, pts: number[], tone: Tone, w: number, closed: boolean, g: number[] | null): void {
    const a = typeof tone === 'number' ? tone : tone[0];
    const b = typeof tone === 'number' ? tone : tone[1];
    const t = typeof tone === 'number' ? 0 : tone[2];
    const pv = this.pv;
    this.ops.push({
      k,
      pts,
      a,
      b,
      t,
      w,
      closed,
      g,
      px: pv.on ? pv.px : 0,
      py: pv.on ? pv.py : 0,
      sway: pv.on ? pv.sway : 0,
      phase: pv.on ? pv.phase : 0,
      lit: pv.on ? pv.lit : 0,
      part: pv.on ? pv.part : 0,
      alpha: this.alphaNow,
      alpha2: this.alphaNow,
    });
  }

  /** A ribbon from its left and right edges (same number of points each). */
  strip(left: Pts, right: Pts, tone: Tone): this {
    if (left.length >= 4) this.op(OP_STRIP, [...this.tf(left), ...this.tf(right)], tone, 0, false, null);
    return this;
  }

  /** Mist: one tone whose opacity runs from a0 at the axis start to a1 at its end. Air only. */
  mist(pts: Pts, tone: number, ax: number, ay: number, bx: number, by: number, a0: number, a1: number): this {
    this.grad(pts, tone, tone, ax, ay, bx, by);
    const o = this.ops[this.ops.length - 1];
    o.alpha = a0;
    o.alpha2 = a1;
    return this;
  }

  /** A soft round glow: one tone, fading to nothing at the rim. Light only. */
  glow(cx: number, cy: number, r: number, tone: number, a: number, ry = r): this {
    for (const [k, f] of [
      [1, 0.35],
      [0.55, 0.45],
      [0.26, 0.6],
    ]) {
      this.radial(cx, cy, r * k, tone, tone, ry * k, 22);
      const o = this.ops[this.ops.length - 1];
      o.alpha = a * f;
      o.alpha2 = 0;
    }
    return this;
  }

  /** A flat fill. */
  fill(pts: Pts, tone: Tone): this {
    if (pts.length >= 6) this.op(OP_FILL, this.tf(pts), tone, 0, true, null);
    return this;
  }

  /** A lineless two-stop gradient (light, glass, water, snow, sky only). */
  grad(pts: Pts, from: number, to: number, ax: number, ay: number, bx: number, by: number): this {
    if (pts.length < 6) return this;
    const A = this.at(ax, ay);
    const B = this.at(bx, by);
    this.op(OP_GRAD, this.tf(pts), [from, to, 0], 0, true, [A[0], A[1], B[0], B[1]]);
    return this;
  }

  /** A lineless radial gradient disc: light cores and glows only. */
  radial(cx: number, cy: number, rx: number, centre: number, rim: number, ry = rx, n = 20): this {
    const pts: number[] = [cx, cy];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      pts.push(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry);
    }
    this.op(OP_RADIAL, this.tf(pts), [centre, rim, 0], 0, true, null);
    return this;
  }

  /** Lettering, centred on (x, y). Only for objects in the scene: blades and one shop sign. */
  text(str: string, x: number, y: number, size: number, tone: Tone, track = 0.12, italic = false): this {
    const p = this.at(x, y);
    const m = this.m;
    this.texts.push({ str, x: p[0], y: p[1], size: size * this.scale(), rot: Math.atan2(m[1], m[0]), tone, track, italic });
    return this;
  }

  /** The one line. `w` multiplies its width (the vine uses 1.5). */
  line(pts: Pts, closed = false, w = 1, tone: Tone = this.ink): this {
    if (this.lines && pts.length >= 4) this.op(OP_LINE, this.tf(pts), tone, w, closed, null);
    return this;
  }

  /** A solid thing: flat fill with an outline. */
  shape(pts: Pts, tone: Tone, w = 1, lineTone: Tone = this.ink): this {
    return this.fill(pts, tone).line(pts, true, w, lineTone);
  }

  /** Append another pen's list (already in output space). */
  add(other: Pen): this {
    for (const o of other.ops) this.ops.push(o);
    for (const t of other.texts) this.texts.push(t);
    return this;
  }

  /** Empty, and back to the plain state, whatever the last drawing left behind. */
  clear(): this {
    this.ops.length = 0;
    this.texts.length = 0;
    this.m = [1, 0, 0, 1, 0, 0];
    this.stack.length = 0;
    this.pv.on = false;
    this.alphaNow = 1;
    return this;
  }
}

// ---------------------------------------------------------------- path helpers

export function rect(x0: number, y0: number, x1: number, y1: number): Pts {
  return [x0, y0, x1, y0, x1, y1, x0, y1];
}

export function circle(cx: number, cy: number, r: number, n = 24): Pts {
  return ellipse(cx, cy, r, r, n);
}

export function ellipse(cx: number, cy: number, rx: number, ry: number, n = 24): Pts {
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    out.push(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry);
  }
  return out;
}

/** An open arc from angle a0 to a1 (radians, counter-clockwise when a1 > a0). */
export function arc(cx: number, cy: number, r: number, a0: number, a1: number, n = 12, ry = r): Pts {
  const out: number[] = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push(cx + Math.cos(a) * r, cy + Math.sin(a) * ry);
  }
  return out;
}

/** Rounded rectangle. */
export function rrect(x0: number, y0: number, x1: number, y1: number, r: number, n = 4): Pts {
  r = Math.min(r, (x1 - x0) / 2, (y1 - y0) / 2);
  return [
    ...arc(x1 - r, y0 + r, r, -Math.PI / 2, 0, n),
    ...arc(x1 - r, y1 - r, r, 0, Math.PI / 2, n),
    ...arc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, n),
    ...arc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5, n),
  ];
}

/** A window or door top: a rectangle whose top is an arch of height `rise`. */
export function archRect(x0: number, y0: number, x1: number, y1: number, rise: number, n = 10): Pts {
  const cx = (x0 + x1) / 2;
  const rx = (x1 - x0) / 2;
  const out = [x0, y0, x1, y0];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI;
    out.push(cx + Math.cos(a) * rx, y1 - rise + Math.sin(a) * rise);
  }
  return out;
}

export function bez(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  x3: number,
  y3: number,
  n = 12,
): Pts {
  const out: number[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    const a = u * u * u;
    const b = 3 * u * u * t;
    const c = 3 * u * t * t;
    const d = t * t * t;
    out.push(a * x0 + b * x1 + c * x2 + d * x3, a * y0 + b * y1 + c * y2 + d * y3);
  }
  return out;
}

export function quad(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, n = 10): Pts {
  const out: number[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    out.push(u * u * x0 + 2 * u * t * x1 + t * t * x2, u * u * y0 + 2 * u * t * y1 + t * t * y2);
  }
  return out;
}

/** Join point lists into one, dropping a repeated joint. */
export function join(...parts: Pts[]): Pts {
  const out: number[] = [];
  for (const p of parts) {
    let s = 0;
    const n = out.length;
    if (n >= 2 && p.length >= 2 && Math.abs(out[n - 2] - p[0]) < 1e-6 && Math.abs(out[n - 1] - p[1]) < 1e-6) s = 2;
    for (let i = s; i < p.length; i++) out.push(p[i]);
  }
  return out;
}

export function reverse(pts: Pts): Pts {
  const out: number[] = [];
  for (let i = pts.length - 2; i >= 0; i -= 2) out.push(pts[i], pts[i + 1]);
  return out;
}

export function move(pts: Pts, dx: number, dy: number, sx = 1, sy = sx): Pts {
  const out = new Array<number>(pts.length);
  for (let i = 0; i < pts.length; i += 2) {
    out[i] = pts[i] * sx + dx;
    out[i + 1] = pts[i + 1] * sy + dy;
  }
  return out;
}

export function spin(pts: Pts, a: number, cx = 0, cy = 0): Pts {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const out = new Array<number>(pts.length);
  for (let i = 0; i < pts.length; i += 2) {
    const x = pts[i] - cx;
    const y = pts[i + 1] - cy;
    out[i] = cx + x * c - y * s;
    out[i + 1] = cy + x * s + y * c;
  }
  return out;
}

/** Round the corners of a polygon (one pass of corner cutting per level). */
export function soften(pts: Pts, levels = 2, closed = true): Pts {
  let p = pts;
  for (let l = 0; l < levels; l++) {
    const out: number[] = [];
    const n = p.length / 2;
    const last = closed ? n : n - 1;
    if (!closed) out.push(p[0], p[1]);
    for (let i = 0; i < last; i++) {
      const j = (i + 1) % n;
      const x0 = p[i * 2];
      const y0 = p[i * 2 + 1];
      const x1 = p[j * 2];
      const y1 = p[j * 2 + 1];
      out.push(x0 * 0.75 + x1 * 0.25, y0 * 0.75 + y1 * 0.25, x0 * 0.25 + x1 * 0.75, y0 * 0.25 + y1 * 0.75);
    }
    if (!closed) out.push(p[p.length - 2], p[p.length - 1]);
    p = out;
  }
  return p;
}

/** A smooth closed curve through its points (Catmull-Rom): organic bodies, coats, clouds. */
export function smooth(pts: Pts, closed = true, per = 6, tension = 0.5): Pts {
  const n = pts.length / 2;
  const out: number[] = [];
  const at = (i: number): [number, number] => {
    const k = closed ? ((i % n) + n) % n : Math.min(n - 1, Math.max(0, i));
    return [pts[k * 2], pts[k * 2 + 1]];
  };
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    for (let k = 0; k < per; k++) {
      const t = k / per;
      const t2 = t * t;
      const t3 = t2 * t;
      for (let d = 0; d < 2; d++) {
        const m1 = (p2[d] - p0[d]) * tension;
        const m2 = (p3[d] - p1[d]) * tension;
        out.push((2 * t3 - 3 * t2 + 1) * p1[d] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[d] + (t3 - t2) * m2);
      }
    }
  }
  if (!closed) out.push(pts[n * 2 - 2], pts[n * 2 - 1]);
  return out;
}

/** The two edges of a ribbon along a polyline, for Pen.strip. */
export function edges(pts: Pts, width: number | ((u: number) => number)): { left: Pts; right: Pts } {
  const n = pts.length / 2;
  const left: number[] = [];
  const right: number[] = [];
  for (let i = 0; i < n; i++) {
    const i0 = Math.max(0, i - 1);
    const i1 = Math.min(n - 1, i + 1);
    let dx = pts[i1 * 2] - pts[i0 * 2];
    let dy = pts[i1 * 2 + 1] - pts[i0 * 2 + 1];
    const d = Math.hypot(dx, dy) || 1;
    dx /= d;
    dy /= d;
    const w = (typeof width === 'number' ? width : width(n > 1 ? i / (n - 1) : 0)) / 2;
    left.push(pts[i * 2] - dy * w, pts[i * 2 + 1] + dx * w);
    right.push(pts[i * 2] + dy * w, pts[i * 2 + 1] - dx * w);
  }
  return { left, right };
}

/** A ribbon of even width along a polyline, as a closed polygon. */
export function ribbon(pts: Pts, width: number | ((u: number) => number)): Pts {
  const n = pts.length / 2;
  const left: number[] = [];
  const right: number[] = [];
  for (let i = 0; i < n; i++) {
    const i0 = Math.max(0, i - 1);
    const i1 = Math.min(n - 1, i + 1);
    let dx = pts[i1 * 2] - pts[i0 * 2];
    let dy = pts[i1 * 2 + 1] - pts[i0 * 2 + 1];
    const d = Math.hypot(dx, dy) || 1;
    dx /= d;
    dy /= d;
    const w = (typeof width === 'number' ? width : width(n > 1 ? i / (n - 1) : 0)) / 2;
    left.push(pts[i * 2] - dy * w, pts[i * 2 + 1] + dx * w);
    right.push(pts[i * 2] + dy * w, pts[i * 2 + 1] - dx * w);
  }
  return [...left, ...reverse(right)];
}

/** Seeded generator for art (not the simulation's). */
export function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash2(x: number, y: number, seed = 0): number {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth value noise in 0..1. */
export function noise2(x: number, y: number, seed = 0): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(xi, yi, seed);
  const b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed);
  const d = hash2(xi + 1, yi + 1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

export function strSeed(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
