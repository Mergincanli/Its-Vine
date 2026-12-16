// Under the pavement.
import { drawCurl, scroll, spiral } from '../curl.ts';
import { ROLE as R, type Tone } from '../palette.ts';
import { arc, bez, circle, ellipse, move, rect, ribbon, rng, soften, type Pen } from '../pen.ts';
import { defKit } from './index.ts';

/**
 * A root as scrollwork: a tapering ribbon along a path that ends in a scroll, with side
 * rootlets that curl the same way.
 */
export function root(pen: Pen, pts: number[], w0: number, w1: number, tone: Tone, seed = 1, twigs = 3): void {
  const rnd = rng(seed);
  pen.shape(ribbon(pts, (u) => w0 + (w1 - w0) * u), tone);
  const n = pts.length / 2;
  for (let i = 0; i < twigs; i++) {
    const k = Math.min(n - 2, 1 + Math.floor(((i + 0.5) / twigs) * (n - 2)));
    const x = pts[k * 2];
    const y = pts[k * 2 + 1];
    const dx = pts[k * 2 + 2] - x;
    const dy = pts[k * 2 + 3] - y;
    const d = Math.hypot(dx, dy) || 1;
    const side = rnd() > 0.5 ? 1 : -1;
    const len = 0.25 + rnd() * 0.35;
    const ex = x + (-dy / d) * side * len + (dx / d) * len * 0.5;
    const ey = y + (dx / d) * side * len + (dy / d) * len * 0.5;
    pen.line(scroll(x, y, ex, ey, 0.07 + rnd() * 0.05, side, 1), false, 1.4);
  }
  // the end of the root curls up
  const ex = pts[n * 2 - 2];
  const ey = pts[n * 2 - 1];
  const a = Math.atan2(ey - pts[n * 2 - 3], ex - pts[n * 2 - 4]);
  drawCurl(pen, ex + Math.cos(a) * w1, ey + Math.sin(a) * w1, w1 * 2.6, a + Math.PI / 2, rnd() > 0.5 ? 1 : -1, tone, { inner: 1 });
}

defKit({
  id: 'roots',
  group: 'underground',
  w: 3,
  h: 2.6,
  draw(pen) {
    root(pen, bez(-1.1, 2.3, -0.9, 1.4, -0.2, 1.5, 0.1, 0.6, 14), 0.2, 0.06, R.wall3, 3, 4);
    root(pen, bez(0.9, 2.3, 1.2, 1.5, 0.3, 1.3, 0.8, 0.5, 14), 0.16, 0.05, R.trim0, 8, 3);
  },
});

/** A flagstone seen from below: an irregular polygon. */
export function flagstone(pen: Pen, x0: number, y0: number, x1: number, y1: number, seed: number, tone: Tone = R.wall2): void {
  const rnd = rng(seed);
  const j = () => (rnd() - 0.5) * 0.08;
  const pts = [x0 + j(), y0 + j(), (x0 + x1) / 2 + j(), y0 - 0.04 + j(), x1 + j(), y0 + j(), x1 + j(), y1 + j(), (x0 + x1) / 2 + j(), y1 + j(), x0 + j(), y1 + j()];
  pen.shape(pts, tone);
  pen.line([x0 + (x1 - x0) * 0.3, y0 + 0.05, x0 + (x1 - x0) * 0.42, y1 - 0.04], false, 1, R.wall1);
}

defKit({
  id: 'flagstones',
  group: 'underground',
  w: 3.2,
  h: 0.9,
  draw(pen) {
    let x = -1.5;
    const rnd = rng(5);
    for (let i = 0; i < 4; i++) {
      const w = 0.55 + rnd() * 0.4;
      flagstone(pen, x, 0.3, x + w, 0.6, i + 2, i % 2 ? R.wall2 : R.wall3);
      x += w + 0.05;
    }
  },
});

defKit({
  id: 'buried-key',
  group: 'underground',
  w: 1.2,
  h: 0.8,
  draw(pen) {
    pen.push(0, 0.35, 0.3);
    pen.shape(circle(-0.3, 0, 0.14, 14), R.lit);
    pen.fill(circle(-0.3, 0, 0.06, 10), R.soil0);
    pen.shape(rect(-0.17, -0.03, 0.38, 0.03), R.lit);
    pen.shape(rect(0.24, -0.13, 0.29, -0.03), R.lit);
    pen.shape(rect(0.33, -0.1, 0.38, -0.03), R.lit);
    pen.pop();
  },
});

defKit({
  id: 'buried-teacup',
  group: 'underground',
  w: 1.2,
  h: 0.8,
  draw(pen) {
    pen.push(0, 0.28, -0.25);
    pen.shape([-0.24, 0.16, 0.24, 0.16, 0.16, -0.12, -0.16, -0.12], R.third);
    pen.line(arc(0.3, 0.02, 0.1, -1.3, 1.3, 8), false, 1.3);
    pen.line([-0.2, 0.06, 0.2, 0.06], false, 1, R.red);
    pen.shape(ellipse(0, -0.16, 0.24, 0.035, 10), R.third);
    pen.pop();
  },
});

defKit({
  id: 'buried-coin',
  group: 'underground',
  w: 1,
  h: 0.8,
  draw(pen) {
    pen.shape(ellipse(0, 0.32, 0.2, 0.17, 16), R.lit);
    pen.line(ellipse(0, 0.32, 0.14, 0.11, 14), true);
    pen.line(move(spiral(0.07, 0.015, 1, 0), 0, 0.32));
  },
});

defKit({
  id: 'snake',
  group: 'underground',
  w: 3,
  h: 1.4,
  draw(pen) {
    // asleep in a coil: a solid dark silhouette with a blue sheen
    const body = [...move(spiral(0.62, 0.12, 1.75, Math.PI, 1, 40), 0, 0.72)];
    pen.shape(soften(ribbon(body, (u) => 0.2 - 0.07 * u), 1), R.ink);
    pen.shape(ellipse(body[body.length - 2] + 0.05, body[body.length - 1], 0.13, 0.09, 12), R.ink);
    // sheen: lineless
    const sheen = [...move(spiral(0.66, 0.4, 0.55, Math.PI * 0.75, 1, 14), 0, 0.72)];
    pen.fill(ribbon(sheen, (u) => 0.035 * Math.sin(Math.PI * u)), R.metal0);
    // a tail tip that curls
    pen.line(move(spiral(0.1, 0.02, 0.8, 0, -1), -0.78, 0.72), false, 1.6);
  },
});

/** The red seed. */
export function seed(pen: Pen, x: number, y: number, s: number, rot = 0): void {
  pen.push(x, y, rot);
  pen.shape([0, s, s * 0.62, 0.1 * s, 0, -s * 0.75, -s * 0.62, 0.1 * s], R.red);
  pen.line([0, s * 0.8, 0, -s * 0.5]);
  pen.pop();
}

defKit({
  id: 'seed',
  group: 'underground',
  w: 1,
  h: 0.8,
  draw(pen) {
    seed(pen, 0, 0.35, 0.22, 0.4);
  },
});

/** A seep of water between roots: a lineless glow. */
defKit({
  id: 'seep',
  group: 'underground',
  w: 1.6,
  h: 1,
  sample: { r: 0.35 },
  draw(pen, o) {
    pen.fill(ellipse(0, 0.4, o.r * 1.7, o.r * 1.2, 20), R.glow);
    pen.radial(0, 0.4, o.r, R.water0, R.water1, o.r * 0.7);
    for (const [x, y] of [
      [-0.1, 0.72],
      [0.12, 0.8],
      [0.02, 0.92],
    ])
      pen.fill([x, y + 0.07, x + 0.035, y, x, y - 0.04, x - 0.035, y], R.water0);
  },
});

export { rect };
