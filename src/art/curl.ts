// Line versions of the one curl: spirals and scrolls for ironwork, tendrils and engraving.
import { type Tone } from './palette.ts';
import { edges, type Pen, type Pts } from './pen.ts';

/** A bare spiral polyline: centre at the origin, starting at radius r0 at angle a0. */
export function spiral(r0: number, r1: number, turns: number, a0 = 0, hand = 1, n = 0): Pts {
  const m = n || Math.round(16 * turns) + 4;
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
 * A scroll: a line that leaves (x0, y0) heading `dir`, swells away and winds up into a spiral.
 * `size` is the length of the free part, `hand` the way it winds. The rinceau's one stroke.
 */
export function scroll(x0: number, y0: number, dir: number, size: number, hand = 1, turns = 1.15, ease = 1.7): Pts {
  const n = Math.round(16 + turns * 12);
  const out: number[] = [x0, y0];
  let x = x0;
  let y = y0;
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const a = dir - hand * 0.35 + hand * turns * Math.PI * 2 * Math.pow(u, ease);
    const ds = (size * 1.9 * (1 - 0.86 * u)) / n;
    x += Math.cos(a) * ds;
    y += Math.sin(a) * ds;
    out.push(x, y);
  }
  return out;
}

/** A scroll with body: a tapering band, for stems, brackets and roots. */
export function scrollBand(pen: Pen, pts: Pts, w0: number, w1: number, tone: Tone, w = 1, lined = true): void {
  const e = edges(pts, (u) => w0 + (w1 - w0) * u);
  pen.strip(e.left, e.right, tone);
  if (lined) {
    const back: number[] = [];
    for (let i = e.right.length - 2; i >= 0; i -= 2) back.push(e.right[i], e.right[i + 1]);
    pen.line([...e.left, ...back], false, w);
  }
}

/** A spiral rose seen from above. */
export function rose(pen: Pen, x: number, y: number, r: number, tone: Tone, light: Tone, seed = 0, w = 1): void {
  const petals: number[] = [];
  const n = 20;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + seed;
    const k = 1 + 0.12 * Math.abs(Math.sin(a * 2.5)) - 0.06;
    petals.push(x + Math.cos(a) * r * k, y + Math.sin(a) * r * k);
  }
  pen.fill(petals, tone).line(petals, true, w);
  for (let i = 0; i < 3; i++) {
    const a = seed + (i / 3) * Math.PI * 2;
    const c: number[] = [];
    for (let k = 0; k <= 8; k++) {
      const u = k / 8;
      c.push(x + Math.cos(a + u * 2.5) * r * (0.86 - 0.34 * u), y + Math.sin(a + u * 2.5) * r * (0.86 - 0.34 * u));
    }
    for (let k = 8; k >= 0; k--) {
      const u = k / 8;
      c.push(x + Math.cos(a + u * 2.5) * r * (0.62 - 0.28 * u), y + Math.sin(a + u * 2.5) * r * (0.62 - 0.28 * u));
    }
    pen.fill(c, light);
  }
  const s = spiral(r * 0.66, r * 0.06, 1.6, seed, 1, 20);
  for (let i = 0; i < s.length; i += 2) {
    s[i] += x;
    s[i + 1] += y;
  }
  pen.line(s, false, w * 0.9);
}
