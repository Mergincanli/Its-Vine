// Under the pavement: roots as scrollwork, buried things, somebody's front door.
import { scroll, scrollBand, spiral } from '../curl.ts';
import { softInk } from '../locks.ts';
import { ROLE as R, type Tone } from '../palette.ts';
import { arc, circle, edges, ellipse, move, rect, rng, smooth, type Pen, type Pts } from '../pen.ts';
import { defKit } from './index.ts';

/**
 * A root: a tapering body with lines running along its grain, side roots that peel off in
 * scrolls, and a curled end.
 */
export function root(pen: Pen, path: Pts, w0: number, w1: number, tone: Tone, seed = 1, twigs = 4, lines = 3): void {
  const rnd = rng(seed * 977 + 5);
  const pts = smooth(path, false, 7);
  const n = pts.length / 2;
  const tip = Math.atan2(pts[n * 2 - 1] - pts[n * 2 - 3], pts[n * 2 - 2] - pts[n * 2 - 4]);
  // side roots first, so the body covers their feet
  for (let i = 0; i < twigs; i++) {
    const k = Math.min(n - 2, 2 + Math.floor(((i + 0.3 + rnd() * 0.5) / twigs) * (n - 3)));
    const a = Math.atan2(pts[k * 2 + 3] - pts[k * 2 + 1], pts[k * 2 + 2] - pts[k * 2]);
    const side = (i + seed) % 2 ? 1 : -1;
    const u = k / n;
    const w = (w0 + (w1 - w0) * u) * 0.42;
    scrollBand(pen, scroll(pts[k * 2], pts[k * 2 + 1], a + side * (0.5 + rnd() * 0.5), 0.45 + rnd() * 0.75 + w, side, 1 + rnd() * 0.35), Math.max(0.05, w), 0.025, tone, 1);
  }
  // the end winds up
  const side = seed % 2 ? 1 : -1;
  const end = scroll(pts[n * 2 - 2], pts[n * 2 - 1], tip + side * 0.35, 0.55 + w1 * 2, side, 1.25);
  const all = [...pts, ...end.slice(2)];
  const total = all.length / 2;
  const cut = n / total;
  const width = (u: number) => (u < cut ? w0 + (w1 - w0) * (u / cut) : w1 * (1 - ((u - cut) / (1 - cut)) * 0.75));
  const e = edges(all, width);
  pen.strip(e.left, e.right, tone);
  for (let i = 0; i < lines; i++) {
    const f = -0.6 + (1.2 * (i + 0.5)) / lines;
    const g = edges(all, (u) => width(u) * Math.abs(f));
    const s = f < 0 ? g.right : g.left;
    const a = Math.floor(rnd() * total * 0.2);
    const b = Math.floor(total * (0.5 + rnd() * 0.3));
    pen.line(s.slice(a * 2, b * 2), false, 0.8, softInk(tone, 0.45));
  }
  const back: number[] = [];
  for (let i = e.right.length - 2; i >= 0; i -= 2) back.push(e.right[i], e.right[i + 1]);
  pen.line([...e.left, ...back], false, 1.1);
}

defKit({ id: 'root', group: 'underground', w: 3.4, h: 2.8, draw: (pen) => (root(pen, [-1.4, 2.6, -1, 1.8, -0.2, 1.7, 0.2, 0.9], 0.34, 0.12, R.wall3, 3, 4), root(pen, [1.3, 2.6, 1.0, 1.8, 1.3, 1.1, 0.9, 0.6], 0.24, 0.08, R.trim0, 8, 3)) });

/** A flagstone seen edge on: an irregular slab with a pale worn top. */
export function flagstone(pen: Pen, x0: number, y0: number, x1: number, y1: number, seed: number, tone: Tone = R.grip2): void {
  const rnd = rng(seed * 31 + 7);
  const j = () => (rnd() - 0.5) * 0.05;
  const p = [x0 + 0.01, y0 + 0.05 + j(), x0 + (x1 - x0) * 0.35, y0 + j() * 0.6, x0 + (x1 - x0) * 0.7, y0 + 0.02 + j() * 0.6, x1 - 0.01, y0 + 0.06 + j(), x1, y1 - 0.02, x0, y1 - 0.02];
  pen.fill(p, tone);
  pen.fill([x0, y1 - 0.075, x1, y1 - 0.065, x1, y1 - 0.015, x0, y1 - 0.015], R.grip1);
  pen.line(p, true, 1.25);
  pen.line([x0 + (x1 - x0) * 0.3, y0 + 0.06, x0 + (x1 - x0) * 0.42, y1 - 0.1], false, 0.8, softInk(tone, 0.4));
}
defKit({ id: 'flagstones', group: 'underground', w: 3, h: 0.8, draw: (pen) => [0, 1, 2, 3].forEach((i) => flagstone(pen, -1.3 + i * 0.66, 0.2, -0.68 + i * 0.66, 0.55, i + 2)) });

defKit({
  id: 'buried-key',
  group: 'underground',
  w: 1.4,
  h: 0.9,
  draw(pen) {
    pen.push(0, 0.42, 0.35);
    for (const [x, y] of [
      [-0.46, 0],
      [-0.33, 0.12],
      [-0.33, -0.12],
    ]) {
      pen.fill(circle(x, y, 0.12, 14), [R.red, R.lit2, 0.25]).line(circle(x, y, 0.12, 14), true);
      pen.fill(circle(x, y, 0.055, 10), R.soil1).line(circle(x, y, 0.055, 10), true);
    }
    pen.shape(rect(-0.24, -0.035, 0.5, 0.035), [R.red, R.lit2, 0.25]);
    pen.shape(rect(-0.18, -0.06, -0.12, 0.06), [R.red, R.lit2, 0.25]);
    pen.shape([0.3, -0.035, 0.3, -0.17, 0.37, -0.17, 0.37, -0.1, 0.42, -0.1, 0.42, -0.15, 0.49, -0.15, 0.49, -0.035], [R.red, R.lit2, 0.25]);
    pen.pop();
  },
});

defKit({
  id: 'buried-teacup',
  group: 'underground',
  w: 1.4,
  h: 0.9,
  draw(pen) {
    pen.push(0, 0.3, -0.2);
    pen.shape(ellipse(0, -0.14, 0.38, 0.06, 18), R.snow0);
    pen.line(smooth([0.27, 0.16, 0.46, 0.18, 0.44, -0.02, 0.22, -0.02], false, 4), false, 2);
    pen.shape(smooth([-0.31, 0.24, 0.31, 0.24, 0.28, 0.02, 0.14, -0.12, -0.14, -0.12, -0.28, 0.02], true, 4), R.snow0, 1.1);
    pen.line([-0.29, 0.14, 0.29, 0.14], false, 1.4, R.red);
    pen.line(scroll(-0.12, 0.0, 0.4, 0.2, 1, 1.1), false, 1, R.room0);
    pen.pop();
  },
});

defKit({
  id: 'buried-coin',
  group: 'underground',
  w: 0.9,
  h: 0.8,
  draw(pen) {
    pen.shape(ellipse(0, 0.38, 0.27, 0.27, 22), [R.red, R.lit1, 0.3]);
    pen.shape(ellipse(-0.02, 0.4, 0.25, 0.25, 22), [R.red, R.lit2, 0.35]);
    pen.line(circle(-0.02, 0.4, 0.2, 20), true, 0.9);
    pen.line(move(spiral(0.13, 0.02, 1.6, 0), -0.02, 0.4), false, 1);
  },
});

/** An ammonite: the curl, sixty million years early. */
defKit({
  id: 'fossil',
  group: 'underground',
  w: 1.6,
  h: 1.5,
  sample: { r: 0.6, tone: R.soil0 },
  draw(pen, o) {
    const r = o.r;
    const s = spiral(r, r * 0.08, 2.4, -0.6, 1, 60);
    const outer: number[] = [];
    for (let i = 0; i <= 26; i++) outer.push(Math.cos(-0.6 + (i / 26) * Math.PI * 2) * r * (1 - i * 0.0075), Math.sin(-0.6 + (i / 26) * Math.PI * 2) * r * (1 - i * 0.0075));
    pen.push(0, r + 0.1);
    pen.shape(outer, o.tone);
    pen.line(s, false, 1.1);
    for (let i = 2; i < 58; i += 2) {
      const x = s[i * 2];
      const y = s[i * 2 + 1];
      const k = 1 - 0.36 * (1 - (i / 60) * 0.5);
      pen.line([x * 0.97, y * 0.97, x * k * 1.05, y * k * 1.05], false, 0.8, softInk(o.tone, 0.3));
    }
    pen.pop();
  },
});

/** A sleeping snake: a dark silhouette in a coil, with a blue sheen. */
defKit({
  id: 'snake',
  group: 'underground',
  w: 3,
  h: 1.8,
  draw(pen) {
    const loops: [number, number, number, number][] = [
      [0, 0.3, 1.15, 0.3],
      [0.04, 0.58, 0.92, 0.27],
      [-0.02, 0.86, 0.68, 0.24],
      [0.02, 1.1, 0.44, 0.2],
    ];
    for (const [x, y, rx, ry] of loops) {
      const p = ellipse(x, y, rx, ry, 34);
      pen.fill(p, R.ink).line(p, true, 1.2, [R.ink, R.metal0, 0.3]);
      pen.fill([...arc(x, y + 0.02, rx * 0.86, 0.7, 2.5, 12, ry * 0.7), ...arc(x, y, rx * 0.84, 2.5, 0.7, 12, ry * 0.5)], [R.ink, R.metal0, 0.55]);
      for (let i = 0; i < 9; i++) {
        const a = Math.PI + 0.35 + (i / 8) * (Math.PI - 0.7);
        const cx = x + Math.cos(a) * rx * 0.8;
        const cy = y + Math.sin(a) * ry * 0.66;
        pen.line([cx - 0.05, cy, cx, cy + 0.05, cx + 0.05, cy, cx, cy - 0.05], true, 0.8, [R.ink, R.metal0, 0.35]);
      }
    }
    const h = smooth([0.1, 1.2, 0.36, 1.38, 0.62, 1.36, 0.78, 1.22, 0.62, 1.12, 0.34, 1.1], true, 5);
    pen.fill(h, R.ink).line(h, true, 1.2, [R.ink, R.metal0, 0.3]);
    pen.line(arc(0.58, 1.27, 0.05, Math.PI * 1.1, Math.PI * 1.9, 5), false, 1.2, R.metal1);
    pen.line(smooth([0.77, 1.2, 0.88, 1.17, 0.94, 1.21], false, 3), false, 1, R.red);
  },
});

/** A little red round-topped door with a lit pane and a step: somebody lives down here. */
defKit({
  id: 'mole-door',
  group: 'underground',
  w: 2.2,
  h: 2,
  draw(pen) {
    pen.alpha(0.3).fill(arc(0, 0.5, 1.02, -0.5, Math.PI + 0.5, 26, 1.05), R.glow);
    pen.alpha(0.55).fill(arc(0, 0.5, 0.78, -0.65, Math.PI + 0.65, 26, 0.84), R.glow).alpha(1);
    // stones round the arch
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI;
      const b = ((i + 1) / 9) * Math.PI;
      pen.shape([Math.cos(a) * 0.46, 0.62 + Math.sin(a) * 0.46, Math.cos(a) * 0.63, 0.62 + Math.sin(a) * 0.63, Math.cos(b) * 0.63, 0.62 + Math.sin(b) * 0.63, Math.cos(b) * 0.46, 0.62 + Math.sin(b) * 0.46], i % 2 ? R.trim0 : R.wall3);
    }
    for (const d of [-1, 1]) for (let i = 0; i < 3; i++) pen.shape(rect(d > 0 ? 0.46 : -0.63, 0.1 + i * 0.17, d > 0 ? 0.63 : -0.46, 0.27 + i * 0.17), i % 2 ? R.wall3 : R.trim0);
    pen.shape([-0.45, 0.1, 0.45, 0.1, 0.45, 0.62, ...arc(0, 0.62, 0.45, 0, Math.PI, 16)], R.red, 1.1);
    for (const x of [-0.22, 0, 0.22]) pen.line([x, 0.1, x, 0.6], false, 0.8, softInk(R.red, 0.35));
    pen.radial(0, 0.76, 0.19, R.pane0, R.pane1);
    pen.line(circle(0, 0.76, 0.19, 18), true, 1.3);
    pen.line([-0.19, 0.76, 0.19, 0.76]).line([0, 0.57, 0, 0.95]);
    pen.fill(circle(0.32, 0.42, 0.035, 8), R.lit3);
    pen.shape(rect(-0.72, 0, 0.72, 0.1), R.trim1);
    // scraper lamp
    pen.line(scroll(0.68, 0.95, 0.9, 0.34, -1, 0.9), false, 1.4);
    pen.glow(0.9, 0.9, 0.5, R.lit2, 0.7);
    pen.radial(0.9, 0.9, 0.07, R.lamp0, R.lamp1, 0.09);
  },
});

/** Mushrooms that give off their own light. */
defKit({
  id: 'mushrooms',
  group: 'underground',
  w: 2,
  h: 1.4,
  sample: { s: 1 },
  draw(pen) {
    pen.glow(0, 0.6, 1.1, R.lit2, 0.45);
    for (const [x, h, r, lean] of [
      [-0.42, 0.42, 0.24, -0.08],
      [0.36, 0.34, 0.2, 0.08],
      [0, 0.72, 0.36, 0.02],
    ]) {
      pen.shape(smooth([x - 0.06, 0, x + 0.06, 0, x + 0.045 + lean, h, x - 0.045 + lean, h], true, 3, 0.3), R.snow1);
      const cx = x + lean;
      pen.shape([...arc(cx, h, r, 0, Math.PI, 14, r * 0.86), ...arc(cx, h, r, Math.PI, Math.PI * 2, 8, r * 0.2)], R.lit2, 1.1);
      for (let i = 1; i < 6; i++) pen.line([cx - r + (i / 6) * 2 * r, h - Math.sin((i / 6) * Math.PI) * r * 0.17, cx - (r - (i / 6) * 2 * r) * 0.3, h + 0.02], false, 0.8, softInk(R.lit1, 0.5));
      for (const [a, k] of [
        [0.8, 0.6],
        [1.7, 0.66],
        [2.4, 0.5],
      ]) pen.fill(ellipse(cx + Math.cos(a) * r * k, h + Math.sin(a) * r * k * 0.86, r * 0.13, r * 0.09, 8), R.lit3);
    }
  },
});

/** The red seed: a teardrop with a parachute of down. */
export function seed(pen: Pen, s: number): void {
  for (let i = -3; i <= 3; i++) {
    const a = Math.PI / 2 + i * 0.3;
    pen.line(smooth([0, s * 0.9, Math.cos(a) * s * 1.2, s * 0.9 + Math.sin(a) * s * 1.1, Math.cos(a) * s * 1.9, s * 0.9 + Math.sin(a) * s * 1.6], false, 3), false, 0.9, R.snow0);
    pen.fill(circle(Math.cos(a) * s * 1.9, s * 0.9 + Math.sin(a) * s * 1.6, s * 0.1, 6), R.snow0);
  }
  pen.shape(smooth([0, s, s * 0.34, s * 0.3, s * 0.5, -s * 0.3, 0, -s * 0.8, -s * 0.5, -s * 0.3, -s * 0.34, s * 0.3], true, 4), R.red, 1.2);
  pen.line([0, s * 0.8, s * 0.06, 0, 0, -s * 0.6], false, 0.8);
}
defKit({ id: 'seed', group: 'underground', w: 1.2, h: 1.1, draw: (pen) => (pen.push(0, 0.35, 0.2), seed(pen, 0.26), pen.pop()) });

/** A worm, minding its own business. */
defKit({
  id: 'worm',
  group: 'underground',
  w: 1.4,
  h: 0.8,
  draw(pen) {
    const p = scroll(-0.5, 0.2, 0.3, 0.8, 1, 0.9);
    scrollBand(pen, p, 0.1, 0.06, R.lit2, 1.1);
    for (let i = 3; i < p.length / 2 - 4; i += 2) pen.line([p[i * 2] - 0.02, p[i * 2 + 1] - 0.04, p[i * 2] + 0.02, p[i * 2 + 1] + 0.04], false, 0.8, softInk(R.lit1, 0.4));
  },
});
