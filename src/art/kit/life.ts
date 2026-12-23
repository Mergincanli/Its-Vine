// Living things: big simple shapes with one accent, hems and tails that end in the curl.
import { scroll, scrollBand, spiral } from '../curl.ts';
import { drawLock, leaf, softInk } from '../locks.ts';
import { ROLE as R, type Tone } from '../palette.ts';
import { arc, circle, ellipse, move, smooth, type Pen } from '../pen.ts';
import { ember } from './light.ts';
import { defKit } from './index.ts';

/** A small stout dog, trotting right. */
export function dog(pen: Pen, tone: Tone = R.snow0): void {
  scrollBand(pen, scroll(-0.34, 0.36, 2.3, 0.26, -1, 0.8), 0.055, 0.02, tone, 1);
  for (const [x, l] of [
    [-0.27, -0.06],
    [-0.14, 0.05],
    [0.17, -0.05],
    [0.28, 0.06],
  ]) pen.shape(smooth([x - 0.045, 0.22, x + 0.045, 0.22, x + l + 0.035, 0, x + l - 0.035, 0], false, 2), tone);
  const b = smooth([-0.37, 0.3, -0.3, 0.43, 0.05, 0.42, 0.24, 0.47, 0.34, 0.63, 0.46, 0.68, 0.56, 0.6, 0.68, 0.53, 0.66, 0.46, 0.5, 0.43, 0.4, 0.3, 0.32, 0.18, 0.05, 0.19, -0.28, 0.17], true, 4);
  pen.shape(b, tone);
  pen.shape(smooth([0.36, 0.66, 0.44, 0.68, 0.42, 0.5, 0.34, 0.46, 0.31, 0.56], true, 3), [R.warm0, R.ink, 0.3]);
  pen.fill(ellipse(-0.08, 0.36, 0.12, 0.07, 10), [R.warm0, R.ink, 0.3]);
  pen.fill(circle(0.675, 0.52, 0.026, 7), R.ink);
  pen.fill(circle(0.52, 0.58, 0.016, 6), R.ink);
  pen.fill([0.3, 0.42, 0.36, 0.38, 0.45, 0.42, 0.4, 0.47], R.red);
}

/** Someone out walking: one long coat, a red umbrella, the dog ahead on its lead. */
defKit({
  id: 'walker',
  group: 'life',
  w: 3.6,
  h: 2.9,
  sample: { dir: 1 },
  draw(pen, o) {
    pen.push(-0.5 * o.dir, 0, 0, o.dir, 1);
    // boots mid-stride
    pen.shape(smooth([-0.2, 0.3, -0.1, 0.3, -0.12, 0.08, 0.0, 0.03, 0, 0, -0.22, 0, -0.24, 0.06], true, 3), R.ink);
    pen.shape(smooth([0.12, 0.3, 0.22, 0.28, 0.26, 0.09, 0.4, 0.05, 0.4, 0.01, 0.18, 0.01], true, 3), R.ink);
    // the coat, its hem blown back into a curl
    drawLock(pen, -0.1, 0.78, 0.62, -2.35, 1, R.coat, { fat: 0.5, curl: 0.75, hairs: 2 });
    const coat = smooth([-0.1, 1.52, 0.13, 1.52, 0.24, 1.3, 0.24, 0.95, 0.34, 0.26, 0.06, 0.2, -0.3, 0.26, -0.34, 0.5, -0.22, 0.95, -0.21, 1.3], true, 5);
    pen.shape(coat, R.coat, 1.1);
    pen.line(smooth([0.08, 1.46, 0.09, 1.0, 0.14, 0.26], false, 4), false, 0.8, softInk(R.coat, 0.3));
    pen.line(smooth([-0.1, 1.2, -0.12, 0.8, -0.2, 0.34], false, 4), false, 0.8, softInk(R.coat, 0.3));
    pen.line([-0.22, 0.98, 0.24, 0.96], false, 1);
    // scarf and head
    pen.shape(smooth([-0.13, 1.5, 0.15, 1.5, 0.15, 1.6, -0.12, 1.61], true, 3), R.red);
    drawLock(pen, -0.1, 1.55, 0.44, 2.95, -1, R.red, { fat: 0.34, curl: 0.6, hairs: 1 });
    pen.shape(ellipse(0.03, 1.74, 0.125, 0.145, 18), R.skin);
    pen.shape(smooth([-0.13, 1.76, -0.11, 1.91, 0.04, 1.95, 0.15, 1.88, 0.16, 1.82, 0.02, 1.84, -0.04, 1.72, -0.11, 1.64], true, 4), R.ink);
    pen.fill(circle(0.1, 1.74, 0.013, 6), R.ink);
    // arm and umbrella
    pen.line([0.31, 1.13, 0.25, 2.52], false, 1.5);
    pen.shape(smooth([0.08, 1.42, 0.2, 1.34, 0.36, 1.16, 0.33, 1.08, 0.1, 1.2], true, 4), R.coat);
    pen.shape(circle(0.31, 1.13, 0.045, 10), R.skin);
    const u: number[] = [];
    u.push(...arc(0.25, 1.98, 0.86, 0, Math.PI, 20, 0.52));
    for (let i = 0; i < 5; i++) u.push(...arc(-0.61 + 0.172 + i * 0.344, 1.98, 0.172, Math.PI, 0, 5, 0.07));
    pen.shape(u, R.red, 1.2);
    for (const k of [-0.516, -0.172, 0.172, 0.516]) pen.line(smooth([0.25 + k, 1.99, 0.25 + k * 0.8, 2.28, 0.25, 2.5], false, 4), false, 0.9);
    pen.line([0.25, 2.5, 0.25, 2.62], false, 1.5);
    // the lead and the dog
    pen.line(smooth([0.31, 1.1, 0.6, 0.72, 0.94, 0.62, 1.3, 0.44], false, 5), false, 1.2, R.red);
    pen.push(1.0, 0, 0, 0.92);
    dog(pen);
    pen.pop();
    pen.pop();
  },
});

/** The old woman at the window: white swirled hair, a shawl, a red can. */
defKit({
  id: 'old-woman',
  group: 'life',
  w: 2.4,
  h: 2,
  sample: { can: true, pour: 0.4 },
  draw(pen, o) {
    const body = smooth([-0.44, 0, -0.42, 0.36, -0.3, 0.62, -0.1, 0.74, 0.12, 0.74, 0.32, 0.6, 0.44, 0.34, 0.46, 0], false, 5);
    pen.shape(body, R.coat, 1.1);
    pen.shape(smooth([-0.36, 0.5, -0.14, 0.76, 0.14, 0.76, 0.38, 0.48, 0.2, 0.42, 0.02, 0.2, -0.16, 0.42], true, 4), R.third);
    for (const k of [-0.18, 0.02, 0.2]) pen.line([k, 0.68, k * 0.5, 0.38], false, 0.8, softInk(R.third, 0.4));
    // white hair: a soft cap swept back into a bun, with a curl at each cheek
    pen.shape(circle(0.03, 1.27, 0.13, 18), R.snow0, 1.1);
    pen.line(move(spiral(0.1, 0.012, 1.5, 1), 0.03, 1.27), false, 1);
    pen.shape(smooth([-0.17, 0.84, -0.23, 0.98, -0.18, 1.14, 0.02, 1.22, 0.22, 1.14, 0.27, 0.98, 0.21, 0.84], true, 4), R.snow0, 1.1);
    pen.shape(ellipse(0.02, 0.95, 0.16, 0.185, 20), R.skin);
    drawLock(pen, 0.05, 1.18, 0.3, -2.45, -1, R.snow0, { fat: 0.5, curl: 0.75, hairs: 2 });
    drawLock(pen, 0.02, 1.18, 0.3, -0.7, 1, R.snow0, { fat: 0.5, curl: 0.75, hairs: 2 });
    pen.line(circle(-0.045, 0.95, 0.045, 10), true, 0.9);
    pen.line(circle(0.085, 0.95, 0.045, 10), true, 0.9);
    for (const x of [-0.03, 0.095]) pen.fill(circle(x, 0.945, 0.013, 6), R.ink);
    pen.line(arc(0.02, 0.86, 0.05, Math.PI * 1.2, Math.PI * 1.8, 5), false, 1);
    if (o.can) {
      pen.push(0.62, 0.52, -(o.pour ?? 0) * 0.65);
      pen.shape([0.12, -0.12, 0.44, 0.17, 0.5, 0.12, 0.17, -0.18], R.red);
      pen.shape(ellipse(0.48, 0.15, 0.045, 0.085, 10), R.red);
      pen.shape(smooth([-0.17, -0.19, 0.17, -0.19, 0.15, 0.14, -0.15, 0.14], true, 3, 0.25), R.red, 1.1);
      pen.line(arc(-0.02, 0.12, 0.15, 0.1, Math.PI - 0.1, 9, 0.17), false, 1.6);
      pen.line([-0.15, 0.02, 0.15, 0.02], false, 0.8);
      pen.pop();
      pen.shape(smooth([0.24, 0.5, 0.38, 0.52, 0.56, 0.62, 0.56, 0.7, 0.36, 0.64, 0.22, 0.6], true, 3), R.coat);
      pen.shape(circle(0.57, 0.66, 0.045, 10), R.skin);
    }
  },
});

/** A white cat sitting tall, its tail one long S. `look` (-1..1) turns the head. */
defKit({
  id: 'cat',
  group: 'life',
  w: 1.6,
  h: 1.3,
  sample: { look: 0.4 },
  draw(pen, o) {
    const k = o.look ?? 0;
    scrollBand(pen, scroll(0.2, 0.08, 0.35, 0.62, 1, 1.0, 1.5), 0.1, 0.05, R.snow0, 1.1);
    pen.shape(smooth([-0.24, 0, 0.24, 0, 0.3, 0.14, 0.22, 0.36, 0.13, 0.6, -0.12, 0.6, -0.2, 0.34, -0.3, 0.14], true, 5), R.snow0, 1.1);
    pen.line(smooth([-0.06, 0.02, -0.09, 0.18, -0.06, 0.34], false, 3), false, 0.8, softInk(R.snow0, 0.5));
    pen.line(smooth([0.07, 0.02, 0.1, 0.18, 0.07, 0.34], false, 3), false, 0.8, softInk(R.snow0, 0.5));
    const x = k * 0.07;
    pen.shape([x - 0.17, 0.76, x - 0.17, 1.02, x - 0.03, 0.9], R.snow0, 1.1);
    pen.shape([x + 0.17, 0.76, x + 0.17, 1.02, x + 0.03, 0.9], R.snow0, 1.1);
    pen.shape(smooth([x - 0.19, 0.72, x - 0.15, 0.88, x, 0.93, x + 0.15, 0.88, x + 0.19, 0.72, x + 0.1, 0.59, x - 0.1, 0.59], true, 4), R.snow0, 1.1);
    for (const d of [-1, 1]) pen.fill(ellipse(x + d * 0.075 + k * 0.035, 0.76, 0.022, 0.036, 8), R.ink);
    pen.fill([x - 0.022 + k * 0.04, 0.69, x + 0.022 + k * 0.04, 0.69, x + k * 0.04, 0.665], R.red);
    pen.fill([-0.13, 0.585, 0.13, 0.585, 0.12, 0.54, -0.12, 0.54], R.red);
    pen.fill(circle(x * 0.4, 0.535, 0.028, 8), R.lit2);
  },
});

/** A bird: teardrop body, folded wing, facing right. */
function bird(pen: Pen, s: number, tone: Tone, wing: Tone, beak: Tone, tilt = 0): void {
  pen.push(0, 0.12 * s, tilt, s);
  pen.shape([-0.62, -0.04, -0.3, 0.1, -0.26, 0.0], tone);
  pen.shape(smooth([-0.36, 0.02, -0.12, 0.22, 0.1, 0.3, 0.16, 0.44, 0.28, 0.48, 0.37, 0.39, 0.34, 0.24, 0.22, 0.04, 0, -0.07, -0.2, -0.06], true, 4), tone, 1.1);
  pen.shape(smooth([-0.5, -0.02, -0.16, 0.18, 0.08, 0.2, 0.14, 0.08, -0.04, 0.0, -0.3, -0.02], true, 4), wing);
  pen.line([-0.3, 0.05, 0.02, 0.12], false, 0.8);
  pen.fill([0.35, 0.42, 0.5, 0.37, 0.35, 0.34], beak);
  pen.fill(circle(0.28, 0.4, 0.018, 6), R.lit3);
  pen.pop();
  pen.line([-0.02 * s, 0.06 * s, -0.02 * s, 0], false, 1.1);
  pen.line([0.08 * s, 0.06 * s, 0.08 * s, 0], false, 1.1);
}

defKit({ id: 'crow', group: 'life', w: 1.4, h: 1, draw: (pen) => bird(pen, 1, R.ink, [R.ink, R.sky0, 0.2], R.ink) });
defKit({
  id: 'pigeon',
  group: 'life',
  w: 1.6,
  h: 0.9,
  draw(pen) {
    pen.push(-0.3, 0);
    bird(pen, 0.75, R.far2, R.far0, R.red);
    pen.pop();
    pen.push(0.45, 0, 0, -1, 1);
    bird(pen, 0.68, R.snow1, R.far1, R.red, 0.15);
    pen.pop();
  },
});

/** A songbird on the wire; `wing` -1..1 beats when it flies. */
export function songbird(pen: Pen, s: number, wing: number | null): void {
  if (wing === null) return bird(pen, s, R.red, [R.red, R.ink, 0.3], R.lit2, 0.2);
  pen.push(0, 0, 0.25, s);
  pen.shape(smooth([-0.5, -0.02, -0.12, 0.12, 0.2, 0.16, 0.34, 0.06, 0.2, -0.06, -0.12, -0.06], true, 4), R.red, 1.1);
  for (const d of [0.12, -0.02]) pen.shape(smooth([d - 0.12, 0.06, d - 0.3, wing * 0.5 + 0.1, d - 0.05, wing * 0.62 + 0.1, d + 0.12, 0.08], true, 4), [R.red, R.ink, 0.3], 1);
  pen.pop();
}

/** Far birds: two strokes each. */
export function birdMark(pen: Pen, x: number, y: number, s: number, tone: Tone = R.ink): void {
  pen.line(smooth([x - s, y + s * 0.2, x - s * 0.4, y + s * 0.5, x, y], false, 3), false, 1.1, tone);
  pen.line(smooth([x, y, x + s * 0.4, y + s * 0.5, x + s, y + s * 0.2], false, 3), false, 1.1, tone);
}
defKit({ id: 'birds', group: 'sky', w: 2.2, h: 1.2, draw: (pen) => [[-0.6, 0.6, 0.22], [0, 0.9, 0.15], [0.5, 0.55, 0.19], [0.85, 0.85, 0.12]].forEach(([x, y, s]) => birdMark(pen, x, y, s)) });

/**
 * A stag beetle walking right: near-black armour with one blue sheen.
 * `jaws` opens the antlers 0..1; `glint` lights the red warning.
 */
export function stagBeetle(pen: Pen, s: number, jaws = 0, glint = 0, step = 0): void {
  pen.push(0, 0, 0, s);
  for (let i = 0; i < 3; i++) {
    const x = -0.28 + i * 0.24;
    const w = Math.sin(step * Math.PI * 2 + i * 2.1) * 0.06;
    pen.line(smooth([x, 0.14, x - 0.06 + w, 0.22, x + w - 0.12 + i * 0.09, 0], false, 3), false, 1.6);
    pen.line([x + w - 0.12 + i * 0.09, 0, x + w - 0.04 + i * 0.09, 0], false, 1.3);
  }
  const shell = smooth([-0.52, 0.12, -0.44, 0.32, -0.16, 0.43, 0.1, 0.36, 0.16, 0.13, -0.2, 0.09], true, 5);
  pen.fill(shell, R.ink).line(shell, true, 1.2, [R.ink, R.metal0, 0.25]);
  const pro = smooth([0.13, 0.12, 0.14, 0.33, 0.28, 0.35, 0.37, 0.24, 0.36, 0.12], true, 4);
  pen.fill(pro, R.ink).line(pro, true, 1.2, [R.ink, R.metal0, 0.25]);
  pen.fill(ellipse(0.42, 0.18, 0.09, 0.075, 12), R.ink);
  // sheen: light, so lineless
  pen.fill([...arc(-0.17, 0.17, 0.27, 0.6, 2.5, 9, 0.2), ...arc(-0.17, 0.2, 0.25, 2.5, 0.6, 9, 0.14)], R.metal0);
  pen.line(smooth([-0.4, 0.17, -0.12, 0.24, 0.1, 0.2], false, 4), false, 0.8, [R.ink, R.metal0, 0.4]);
  // antlers
  const tone = glint > 0.5 ? R.red : R.ink;
  for (const d of [1, -1]) {
    pen.push(0.47, 0.18 + d * 0.02, d * (0.12 + jaws * 0.62), 1, d);
    pen.fill(smooth([0, -0.035, 0.18, 0.0, 0.33, 0.12, 0.3, 0.2, 0.25, 0.11, 0.15, 0.13, 0.13, 0.06, 0, 0.04], true, 3), tone);
    pen.pop();
  }
  pen.fill(circle(0.44, 0.21, 0.022, 7), glint > 0 ? R.red : R.metal1);
  if (glint > 0) pen.glow(0.5, 0.2, 0.55, R.red, 0.7);
  pen.pop();
}

defKit({
  id: 'beetle',
  group: 'life',
  w: 2.8,
  h: 1,
  draw(pen) {
    pen.push(-0.75, 0.2);
    stagBeetle(pen, 1, 0, 0);
    pen.pop();
    pen.push(0.6, 0.2);
    stagBeetle(pen, 1, 1, 1);
    pen.pop();
  },
});

/** A moth: pale wings with a swirl on each. `flap` 0..1 folds them. */
export function moth(pen: Pen, s: number, flap = 0): void {
  const f = 1 - flap * 0.72;
  const line: Tone = [R.ink, R.third, 0.35];
  for (const d of [-1, 1]) {
    pen.push(0, 0, 0, s * f * d, s);
    const lo = smooth([0.02, 0, 0.24, -0.02, 0.34, -0.2, 0.2, -0.38, 0.06, -0.24], true, 4);
    pen.fill(lo, R.snow1).line(lo, true, 1, line);
    const hi = smooth([0.02, 0.04, 0.16, 0.26, 0.42, 0.42, 0.52, 0.32, 0.44, 0.1, 0.14, -0.04], true, 4);
    pen.fill(hi, R.snow0).line(hi, true, 1, line);
    pen.line(move(spiral(0.085, 0.01, 1.3, 0.4, 1, 14), 0.33, 0.24), false, 0.9, line);
    pen.pop();
  }
  pen.fill(ellipse(0, -0.02 * s, 0.045 * s, 0.22 * s, 10), R.third);
  for (const d of [-1, 1]) pen.line([0, 0.18 * s, d * 0.06 * s, 0.3 * s, d * 0.13 * s, 0.33 * s], false, 0.9, line);
}

defKit({
  id: 'moth',
  group: 'life',
  w: 2.2,
  h: 1.1,
  draw(pen) {
    pen.push(-0.5, 0.5);
    moth(pen, 1);
    pen.pop();
    pen.push(0.6, 0.5, 0.3);
    moth(pen, 0.8, 0.5);
    pen.pop();
  },
});

export function ladybird(pen: Pen, s: number): void {
  pen.fill(ellipse(s * 0.95, s * 0.32, s * 0.36, s * 0.34, 10), R.ink);
  pen.shape([...arc(0, 0, s, 0, Math.PI, 14, s * 0.92), -s, 0], R.red);
  pen.line([-s * 0.1, 0, 0, s * 0.92]);
  for (const [x, y] of [
    [-0.5, 0.36],
    [-0.25, 0.68],
    [0.42, 0.42],
  ]) pen.fill(circle(x * s, y * s, s * 0.14, 7), R.ink);
}
defKit({
  id: 'ladybird',
  group: 'life',
  w: 1.4,
  h: 1.1,
  draw(pen) {
    leaf(pen, -0.55, 0.12, 1.15, 0.25, R.leaf3, 0.4);
    pen.push(-0.02, 0.42, 0.25);
    ladybird(pen, 0.2);
    pen.pop();
  },
});

defKit({ id: 'firefly', group: 'life', w: 1.4, h: 1, draw: (pen) => (ember(pen, -0.3, 0.4, 0.06), ember(pen, 0.15, 0.7, 0.04), ember(pen, 0.4, 0.3, 0.05)) });
