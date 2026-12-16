// The one curl. A comma-shaped hook: a band that follows a spiral for three-quarters to
// one and a quarter turns, pointed at its tail and rounded at its curled end, with one or
// two concentric lines inside. Leaves, ironwork, waves, smoke and coats all use it.

import type { Pen, Pts } from './pen.ts';
import { ROLE, type Tone } from './palette.ts';

export interface CurlOpts {
  /** Turns the tail makes round the head, 0.75 to 1.25. */
  turns?: number;
  /** Tail weight: 0 is a slim tail, 1 a heavy one. */
  taper?: number;
  /** Concentric inner lines: 0, 1 or 2. */
  inner?: number;
  /** Head radius as a fraction of the whole, 0.45 to 0.7. */
  head?: number;
}

export interface CurlGeo {
  outline: Pts;
  lines: Pts[];
}

const cache = new Map<string, CurlGeo>();

/**
 * Unit curl: tail tip at radius 1 at the bottom, head centred on the origin, the tail
 * winding counter-clockwise out of the head. Mirror it in x for the other hand.
 *
 * The outline is the outer spiral arc from the head round to the tail tip, closed by the
 * inner arc back along the hollow of the hook and round the head.
 */
export function curlGeo(o: CurlOpts = {}): CurlGeo {
  const turns = o.turns ?? 1;
  const taper = o.taper ?? 0.5;
  const inner = o.inner ?? 1;
  const h = o.head ?? 0.6;
  const key = `${turns}|${taper}|${inner}|${h}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const sweep = Math.PI * 2 * turns;
  const a0 = -Math.PI / 2 - sweep;
  const n = Math.round(22 * turns) + 4;
  const gap = 0.05;
  const wmax = 0.2 + 0.2 * taper;
  const t0 = 0.5 / sweep; // the tail's foot spans about half a radian of the head
  const outerR = (t: number) => h + (1 - h) * Math.pow(t, 0.8);
  const innerR = (t: number) => {
    const open = Math.min(1, (t - t0) / 0.1);
    const lift = h + gap * open * open * (3 - 2 * open);
    return Math.max(lift, outerR(t) - wmax * Math.pow(1 - t, 0.9));
  };

  const outline: number[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = a0 + sweep * t;
    outline.push(Math.cos(a) * outerR(t), Math.sin(a) * outerR(t));
  }
  for (let i = n - 1; i >= 1; i--) {
    const t = t0 + ((1 - t0) * i) / n;
    const a = a0 + sweep * t;
    outline.push(Math.cos(a) * innerR(t), Math.sin(a) * innerR(t));
  }
  const headSweep = Math.PI * 2 - sweep * t0;
  const m = 22;
  for (let i = 0; i < m; i++) {
    const a = a0 + sweep * t0 + (headSweep * i) / m;
    outline.push(Math.cos(a) * h, Math.sin(a) * h);
  }

  // Inner lines carry the hollow of the hook on into the head as a spiral.
  const lines: Pts[] = [];
  if (inner >= 1) {
    const line: number[] = [];
    const c = 16;
    for (let i = 0; i <= c; i++) {
      const u = i / c;
      const a = a0 + sweep * t0 + 0.25 - u * Math.PI * 1.55;
      const r = h * (0.94 - 0.56 * Math.pow(u, 0.85));
      line.push(Math.cos(a) * r, Math.sin(a) * r);
    }
    lines.push(line);
  }
  if (inner >= 2) {
    const line: number[] = [];
    const c = 10;
    for (let i = 0; i <= c; i++) {
      const u = i / c;
      const a = a0 + sweep * t0 - 0.9 - u * Math.PI * 0.95;
      const r = h * 0.8;
      line.push(Math.cos(a) * r, Math.sin(a) * r);
    }
    lines.push(line);
  }
  const geo = { outline, lines };
  cache.set(key, geo);
  return geo;
}

/**
 * Draw one curl. `size` is its outer radius, `rot` turns it (0 = tail down), `hand` is 1 or -1.
 * Solid curls get the line; pass `lineless` for waves, smoke and far foliage.
 */
export function drawCurl(
  pen: Pen,
  x: number,
  y: number,
  size: number,
  rot: number,
  hand: number,
  tone: Tone,
  o: CurlOpts & { lineless?: boolean; w?: number; lineTone?: Tone } = {},
): void {
  const g = curlGeo(o);
  pen.push(x, y, rot, size * hand, size);
  pen.fill(g.outline, tone);
  if (!o.lineless) {
    pen.line(g.outline, true, o.w ?? 1, o.lineTone ?? pen.ink);
    for (const l of g.lines) pen.line(l, false, o.w ?? 1, o.lineTone ?? pen.ink);
  }
  pen.pop();
}

/** A bare spiral polyline: centre at the origin, starting at radius r0 at angle a0. */
export function spiral(r0: number, r1: number, turns: number, a0 = 0, hand = 1, n = 0): Pts {
  const m = n || Math.round(20 * turns) + 4;
  const out: number[] = [];
  for (let i = 0; i <= m; i++) {
    const u = i / m;
    const r = r0 + (r1 - r0) * Math.pow(u, 0.85);
    const a = a0 + hand * Math.PI * 2 * turns * u;
    out.push(Math.cos(a) * r, Math.sin(a) * r);
  }
  return out;
}

/**
 * An ironwork scroll: a thin band from (x0, y0) running to a spiral that ends near (x1, y1).
 * Returned as a centre line; stroke it or wrap it in a ribbon.
 */
export function scroll(x0: number, y0: number, x1: number, y1: number, r: number, hand = 1, turns = 1.1): Pts {
  // The spiral sits at (x1, y1); the stem arrives tangent to its outer rim.
  const dx = x1 - x0;
  const dy = y1 - y0;
  const d = Math.hypot(dx, dy) || 1;
  const base = Math.atan2(dy, dx);
  // Tangent point on the rim: perpendicular to the approach, on the side set by hand.
  const ta = base - (hand * Math.PI) / 2;
  const sp = spiral(r, r * 0.18, turns, ta, hand);
  const out: number[] = [x0, y0];
  const steps = Math.max(2, Math.round(d / (r * 0.6)));
  const tx = x1 + Math.cos(ta) * r;
  const ty = y1 + Math.sin(ta) * r;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    out.push(x0 + (tx - x0) * t, y0 + (ty - y0) * t);
  }
  for (let i = 0; i < sp.length; i += 2) out.push(x1 + sp[i], y1 + sp[i + 1]);
  return out;
}

/** A spiral rose: nested curls seen from above (finale blooms, kit piece). */
export function drawRose(pen: Pen, x: number, y: number, r: number, tone: Tone, toneLight: Tone, seed = 0): void {
  pen.shape(circleish(x, y, r, 14, seed), tone);
  const petals = 5;
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2 + seed;
    drawCurl(pen, x + Math.cos(a) * r * 0.42, y + Math.sin(a) * r * 0.42, r * 0.55, a + Math.PI / 2, 1, i % 2 ? tone : toneLight, {
      turns: 0.8,
      inner: 0,
      taper: 0.3,
    });
  }
  pen.line(move(spiral(r * 0.34, r * 0.04, 1.4, seed), x, y), false);
}

function circleish(cx: number, cy: number, r: number, n: number, seed: number): Pts {
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = 1 + 0.08 * Math.sin(a * 5 + seed * 3);
    out.push(cx + Math.cos(a) * r * k, cy + Math.sin(a) * r * k);
  }
  return out;
}

function move(pts: Pts, dx: number, dy: number): Pts {
  const out = new Array<number>(pts.length);
  for (let i = 0; i < pts.length; i += 2) {
    out[i] = pts[i] + dx;
    out[i + 1] = pts[i + 1] + dy;
  }
  return out;
}

export const CURL_DEFAULT_TONE = ROLE.leaf2;
