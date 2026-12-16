// Living things. Street figures are one big coat shape, a small head and one accent.
import { drawCurl, spiral } from '../curl.ts';
import { ROLE as R, type Tone } from '../palette.ts';
import { arc, bez, circle, ellipse, move, rect, ribbon, type Pen } from '../pen.ts';
import { defKit } from './index.ts';

/** A coat: a bell shape whose hem ends in the curl. Origin at the feet, `h` to the shoulders. */
function coat(pen: Pen, w: number, h: number, tone: Tone): void {
  pen.shape([-w * 0.5, 0.12, -w * 0.3, h * 0.55, -w * 0.2, h, w * 0.2, h, w * 0.3, h * 0.55, w * 0.5, 0.12, w * 0.2, 0.06, -w * 0.2, 0.06], tone);
  drawCurl(pen, -w * 0.44, 0.16, 0.1, 2.2, 1, tone, { inner: 0 });
  drawCurl(pen, w * 0.44, 0.16, 0.1, -2.2, -1, tone, { inner: 0 });
  pen.line([0, 0.1, 0, h * 0.9]);
  // boots
  pen.fill(rect(-w * 0.2, 0, -w * 0.04, 0.07), R.ink);
  pen.fill(rect(w * 0.04, 0, w * 0.2, 0.07), R.ink);
}

defKit({
  id: 'walker',
  group: 'life',
  w: 3,
  h: 2.6,
  sample: { dir: 1 },
  draw(pen, o) {
    pen.push(0, 0, 0, o.dir, 1);
    // the accent: a red umbrella. The dog pulls ahead on a red leash.
    coat(pen, 0.7, 1.25, R.coat);
    pen.shape(circle(0, 1.4, 0.13, 14), R.skin);
    pen.line([0.12, 0.85, 0.2, 1.55], false, 1.2);
    pen.shape([-0.5, 1.55, ...arc(0.2, 1.55, 0.7, Math.PI, 0, 14, 0.48), 0.9, 1.55, 0.55, 1.62, 0.2, 1.55, -0.15, 1.62], R.red);
    for (const a of [0.9, 1.57, 2.24]) pen.line([0.2, 1.55, 0.2 + Math.cos(a) * 0.68, 1.55 + Math.sin(a) * 0.46]);
    // the dog
    pen.shape([0.95, 0.12, 1.4, 0.12, 1.45, 0.34, 1.0, 0.36], R.pale);
    pen.shape(circle(1.5, 0.4, 0.1, 10), R.pale);
    pen.fill([1.55, 0.48, 1.62, 0.6, 1.5, 0.5], R.pale);
    for (const x of [1.0, 1.12, 1.3, 1.4]) pen.fill(rect(x, 0, x + 0.04, 0.13), R.ink);
    pen.line(move(spiral(0.07, 0.02, 0.9, 0, 1), 0.93, 0.42), false, 1);
    pen.line(bez(0.18, 0.8, 0.6, 0.5, 1.0, 0.6, 1.44, 0.42), false, 1.2, R.red);
    pen.pop();
  },
});

defKit({
  id: 'old-woman',
  group: 'life',
  w: 2.2,
  h: 2.2,
  sample: { can: true, pour: 0 },
  draw(pen, o) {
    // seen at a window: head, shoulders, white swirled hair, a red watering can
    pen.shape([-0.42, 0, -0.34, 0.62, -0.14, 0.78, 0.14, 0.78, 0.34, 0.62, 0.42, 0], R.coat);
    pen.line([0, 0.08, 0, 0.72]);
    pen.shape(circle(0, 0.98, 0.19, 16), R.skin);
    // hair: three curls
    drawCurl(pen, -0.02, 1.16, 0.19, 2.6, 1, R.snow0, { inner: 1, turns: 1.1 });
    drawCurl(pen, -0.2, 1.02, 0.12, 0.4, -1, R.snow0, { inner: 1 });
    drawCurl(pen, 0.18, 1.04, 0.12, -0.6, 1, R.snow0, { inner: 1 });
    pen.fill(circle(-0.06, 0.97, 0.018, 6), R.ink);
    pen.fill(circle(0.08, 0.97, 0.018, 6), R.ink);
    pen.line(arc(0.01, 0.92, 0.06, Math.PI * 1.15, Math.PI * 1.85, 5));
    if (o.can) {
      pen.push(0.62, 0.42, -(o.pour ?? 0) * 0.7);
      pen.shape([-0.17, -0.16, 0.17, -0.16, 0.14, 0.16, -0.14, 0.16], R.red);
      pen.line(arc(-0.2, 0, 0.11, Math.PI * 0.5, Math.PI * 1.5, 8), false, 1.3, R.red);
      pen.shape([0.14, -0.08, 0.46, 0.18, 0.5, 0.12, 0.16, -0.14], R.red);
      pen.shape(ellipse(0.5, 0.17, 0.06, 0.04, 8), R.red);
      pen.pop();
      pen.line([0.34, 0.5, 0.5, 0.42], false, 1.4, R.coat);
    }
  },
});

defKit({
  id: 'cat',
  group: 'life',
  w: 1.6,
  h: 1.4,
  sample: { look: 0 },
  draw(pen, o) {
    // a white cat, sitting, with an S-curved tail. `look` (-1..1) turns its head.
    const look = o.look ?? 0;
    pen.shape(ribbon(bez(0.2, 0.1, 0.75, 0.05, 0.3, 0.6, 0.62, 0.78, 12), 0.075), R.snow0);
    pen.shape([-0.26, 0, 0.26, 0, 0.22, 0.4, 0.1, 0.62, -0.12, 0.62, -0.24, 0.38], R.snow0);
    const hx = look * 0.06;
    pen.shape(circle(hx, 0.76, 0.17, 16), R.snow0);
    pen.shape([hx - 0.16, 0.84, hx - 0.13, 1.0, hx - 0.04, 0.9], R.snow0);
    pen.shape([hx + 0.16, 0.84, hx + 0.13, 1.0, hx + 0.04, 0.9], R.snow0);
    pen.fill(ellipse(hx - 0.06 + look * 0.03, 0.78, 0.022, 0.03, 6), R.ink);
    pen.fill(ellipse(hx + 0.07 + look * 0.03, 0.78, 0.022, 0.03, 6), R.ink);
    pen.fill([hx - 0.015 + look * 0.03, 0.72, hx + 0.025 + look * 0.03, 0.72, hx + 0.005 + look * 0.03, 0.695], R.red);
    pen.line([-0.08, 0.02, -0.08, 0.3]);
    pen.line([0.08, 0.02, 0.08, 0.3]);
  },
});

/** A bird body: a teardrop with a head, beak and tail. Faces right. */
function bird(pen: Pen, s: number, tone: Tone, beak: Tone): void {
  pen.shape([-0.42 * s, 0.02 * s, -0.1 * s, 0.26 * s, 0.14 * s, 0.3 * s, 0.24 * s, 0.14 * s, 0.1 * s, -0.04 * s, -0.12 * s, -0.04 * s], tone);
  pen.shape(circle(0.2 * s, 0.32 * s, 0.1 * s, 10), tone);
  pen.fill([0.28 * s, 0.34 * s, 0.44 * s, 0.3 * s, 0.28 * s, 0.27 * s], beak);
  pen.fill(circle(0.22 * s, 0.34 * s, 0.018 * s, 6), R.third);
  pen.line([-0.3 * s, 0.1 * s, 0.05 * s, 0.16 * s]);
  pen.line([0, -0.04 * s, 0, -0.14 * s]);
  pen.line([0.07 * s, -0.04 * s, 0.07 * s, -0.14 * s]);
}

defKit({
  id: 'crow',
  group: 'life',
  w: 1.4,
  h: 1,
  draw(pen) {
    pen.push(0, 0.2);
    bird(pen, 1.1, R.ink, R.ink);
    pen.pop();
  },
});

defKit({
  id: 'finial-crow',
  group: 'house',
  w: 1.2,
  h: 1.8,
  draw(pen) {
    pen.shape([-0.05, 0, 0.05, 0, 0.03, 0.75, -0.03, 0.75], R.trim0);
    pen.shape(circle(0, 0.82, 0.09, 10), R.trim1);
    pen.shape([-0.03, 0.9, 0.03, 0.9, 0, 1.12], R.trim0);
    pen.push(0.02, 1.26);
    bird(pen, 0.7, R.ink, R.ink);
    pen.pop();
  },
});

defKit({
  id: 'pigeon',
  group: 'life',
  w: 1.6,
  h: 0.9,
  draw(pen) {
    pen.push(-0.35, 0.18);
    bird(pen, 0.75, R.far2, R.lit);
    pen.pop();
    pen.push(0.45, 0.18, 0, -1, 1);
    bird(pen, 0.65, R.third, R.lit);
    pen.pop();
  },
});

/** A bird far away: a two-stroke mark. */
export function birdMark(pen: Pen, x: number, y: number, s: number, tone: Tone = R.ink): void {
  pen.line([x - s, y + s * 0.3, x - s * 0.45, y + s * 0.5, x, y, x + s * 0.45, y + s * 0.5, x + s, y + s * 0.3], false, 1, tone);
}

defKit({
  id: 'birds',
  group: 'sky',
  w: 2.4,
  h: 1.2,
  draw(pen) {
    birdMark(pen, -0.6, 0.7, 0.2);
    birdMark(pen, 0.1, 0.9, 0.14);
    birdMark(pen, 0.6, 0.55, 0.17);
    birdMark(pen, 0.85, 0.85, 0.1);
  },
});

defKit({
  id: 'ladybird',
  group: 'life',
  w: 1,
  h: 0.8,
  draw(pen) {
    ladybird(pen, 0, 0.3, 0.28);
  },
});

export function ladybird(pen: Pen, x: number, y: number, s: number): void {
  pen.shape([...arc(x, y, s, 0, Math.PI, 12), x - s, y], R.red);
  pen.line([x, y, x, y + s]);
  pen.fill(circle(x - s * 0.45, y + s * 0.4, s * 0.14, 6), R.ink);
  pen.fill(circle(x + s * 0.45, y + s * 0.4, s * 0.14, 6), R.ink);
  pen.fill([...arc(x + s * 1.05, y + s * 0.12, s * 0.3, 0, Math.PI, 8), x + s * 0.75, y + s * 0.12], R.ink);
}

/**
 * A stag beetle seen from the side, walking right: a dark flat fill with a blue sheen.
 * `jaws` opens the mandibles 0..1; `glint` 0..1 lights the red warning.
 */
export function stagBeetle(pen: Pen, s: number, jaws = 0, glint = 0, step = 0): void {
  // legs
  for (let i = 0; i < 3; i++) {
    const x = (-0.22 + i * 0.2) * s;
    const sw = Math.sin(step * Math.PI * 2 + i * 2.1) * 0.06 * s;
    pen.line([x, 0.1 * s, x + sw, -0.02 * s, x + sw + 0.05 * s, -0.02 * s], false, 1.3);
  }
  pen.shape([...arc(-0.05 * s, 0.1 * s, 0.34 * s, 0, Math.PI, 12, 0.24 * s), -0.39 * s, 0.1 * s], R.ink);
  pen.shape([...arc(0.33 * s, 0.1 * s, 0.14 * s, 0, Math.PI, 8, 0.15 * s), 0.19 * s, 0.1 * s], R.ink);
  // the sheen: light, so lineless
  pen.fill([...arc(-0.08 * s, 0.14 * s, 0.24 * s, 0.5, 2.2, 8, 0.15 * s), ...arc(-0.08 * s, 0.17 * s, 0.24 * s, 2.2, 0.5, 8, 0.11 * s)], R.metal0);
  // mandibles: two curls that open
  const open = 0.25 + jaws * 0.75;
  pen.push(0.44 * s, 0.17 * s, open * 0.55);
  pen.shape([0, -0.025 * s, 0.26 * s, 0.03 * s, 0.3 * s, 0.1 * s, 0.22 * s, 0.07 * s, 0, 0.03 * s], glint > 0.5 ? R.red : R.ink);
  pen.pop();
  pen.push(0.44 * s, 0.12 * s, -open * 0.55);
  pen.shape([0, 0.025 * s, 0.26 * s, -0.03 * s, 0.3 * s, -0.1 * s, 0.22 * s, -0.07 * s, 0, -0.03 * s], glint > 0.5 ? R.red : R.ink);
  pen.pop();
  if (glint > 0) pen.fill(circle(0.36 * s, 0.2 * s, 0.035 * s, 8), R.red);
}

defKit({
  id: 'beetle',
  group: 'life',
  w: 2.2,
  h: 0.9,
  draw(pen) {
    pen.push(-0.55, 0.2);
    stagBeetle(pen, 0.9, 0, 0);
    pen.pop();
    pen.push(0.5, 0.2);
    stagBeetle(pen, 0.9, 1, 1);
    pen.pop();
  },
});

/** A moth: white with swirl marks. `flap` 0..1 folds the wings. */
export function moth(pen: Pen, s: number, flap = 0): void {
  const f = 1 - flap * 0.75;
  for (const d of [-1, 1]) {
    pen.shape([0, 0.04 * s, d * 0.34 * s * f, 0.3 * s, d * 0.42 * s * f, 0.04 * s, d * 0.14 * s * f, -0.04 * s], R.white, 1, R.third);
    pen.shape([0, -0.01 * s, d * 0.26 * s * f, -0.08 * s, d * 0.22 * s * f, -0.3 * s, d * 0.05 * s, -0.16 * s], R.snow0, 1, R.third);
    pen.line(move(spiral(0.07 * s * f, 0.015 * s, 0.9, 0, d), d * 0.24 * s * f, 0.13 * s), false, 1, R.third);
  }
  pen.fill(ellipse(0, 0, 0.04 * s, 0.2 * s, 8), R.third);
}

defKit({
  id: 'moth',
  group: 'life',
  w: 1.8,
  h: 1,
  draw(pen) {
    pen.push(-0.4, 0.45);
    moth(pen, 0.9, 0);
    pen.pop();
    pen.push(0.45, 0.45, 0.3);
    moth(pen, 0.7, 0.6);
    pen.pop();
  },
});

defKit({
  id: 'firefly',
  group: 'life',
  w: 1,
  h: 0.8,
  draw(pen) {
    for (const [x, y, r] of [
      [-0.2, 0.3, 0.05],
      [0.15, 0.5, 0.035],
      [0.3, 0.2, 0.045],
    ]) {
      pen.fill(circle(x, y, r * 2.2, 12), R.glow);
      pen.radial(x, y, r, R.lamp0, R.lit);
    }
  },
});
