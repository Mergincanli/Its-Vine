// Street furniture.
import { scroll, scrollBand, spiral } from '../curl.ts';
import { drawLock, puff } from '../locks.ts';
import { ROLE as R, type Tone } from '../palette.ts';
import { arc, circle, ellipse, move, rect, rrect, smooth, type Pen } from '../pen.ts';
import { hold } from './house.ts';
import { defKit } from './index.ts';

/** A lantern head: stepped pale ovals behind it, a white-to-orange core in a dark cage. */
export function lanternHead(pen: Pen, s = 1, style: 'box' | 'globe' = 'box', halo = true): void {
  if (halo) {
    pen.alpha(0.34).fill(ellipse(0, 0, 0.72 * s, 0.84 * s, 30), R.lit2);
    pen.alpha(0.5).fill(ellipse(0, 0, 0.44 * s, 0.54 * s, 28), R.lit3).alpha(1);
  }
  if (style === 'globe') {
    pen.radial(0, 0, 0.21 * s, R.lamp0, R.lamp1);
    pen.line(circle(0, 0, 0.21 * s, 22), true, 1.2);
    pen.fill(rrect(-0.08 * s, -0.3 * s, 0.08 * s, -0.19 * s, 0.02), R.ink);
    pen.fill([-0.07 * s, 0.19 * s, 0.07 * s, 0.19 * s, 0, 0.36 * s], R.ink);
    return;
  }
  const w = 0.17 * s;
  const h = 0.25 * s;
  pen.fill([-w * 0.68, -h, w * 0.68, -h, w, h, -w, h], R.lamp1);
  pen.radial(0, -h * 0.05, w * 0.82, R.lamp0, R.lamp1, h * 0.86, 18);
  pen.line([-w * 0.68, -h, -w, h, w, h, w * 0.68, -h], true, 1.5);
  pen.line([-w * 0.22, -h, -w * 0.32, h]);
  pen.line([w * 0.22, -h, w * 0.32, h]);
  pen.line([-w * 0.86, h * 0.34, w * 0.86, h * 0.34], false, 0.9);
  // roof, crown, finial
  pen.fill(smooth([-w * 1.4, h, w * 1.4, h, w * 0.7, h + 0.1 * s, w * 0.24, h + 0.2 * s, -w * 0.24, h + 0.2 * s, -w * 0.7, h + 0.1 * s], true, 3), R.ink);
  pen.fill([-0.02 * s, h + 0.18 * s, 0.02 * s, h + 0.18 * s, 0, h + 0.36 * s], R.ink);
  pen.fill(circle(0, h + 0.25 * s, 0.032 * s, 8), R.ink);
  pen.fill(rrect(-w * 0.74, -h - 0.07 * s, w * 0.74, -h, 0.02), R.ink);
  pen.fill([-w * 0.3, -h - 0.06 * s, w * 0.3, -h - 0.06 * s, 0, -h - 0.17 * s], R.ink);
}

/** A cast-iron post: fluted base, collars, a slim shaft. */
export function ironPost(pen: Pen, h: number, w = 0.1, tone: Tone = R.ink): void {
  pen.fill(smooth([-w * 2.4, 0, w * 2.4, 0, w * 2.2, 0.12, w * 1.5, 0.22, w * 1.3, 0.5, w * 0.8, 0.72, -w * 0.8, 0.72, -w * 1.3, 0.5, -w * 1.5, 0.22, -w * 2.2, 0.12], true, 3), tone);
  pen.fill(rect(-w / 2, 0.6, w / 2, h), tone);
  for (const y of [0.74, h * 0.48, h - 0.16]) {
    pen.fill(rrect(-w * 1.05, y, w * 1.05, y + 0.07, 0.03), tone);
    pen.fill(rrect(-w * 0.8, y + 0.09, w * 0.8, y + 0.12, 0.02), tone);
  }
  // one lit edge
  pen.fill(rect(w * 0.18, 0.9, w * 0.36, h - 0.2), [R.trim1, typeof tone === 'number' ? tone : tone[0], 0.35]);
}

defKit({
  id: 'lamp-single',
  group: 'street',
  w: 1.8,
  h: 4,
  sample: { h: 3 },
  draw(pen, o) {
    ironPost(pen, o.h, 0.1, o.tone ?? R.ink);
    for (const d of [-1, 1]) pen.line(scroll(0, o.h - 0.42, Math.PI / 2 - d * 1.1, 0.34, d, 1.2), false, 1.6, o.tone ?? R.ink);
    pen.push(0, o.h + 0.42);
    lanternHead(pen, 1.15);
    pen.pop();
  },
});

defKit({
  id: 'lamp-globe',
  group: 'street',
  w: 1.8,
  h: 3.8,
  sample: { h: 2.8 },
  draw(pen, o) {
    ironPost(pen, o.h, 0.085);
    pen.push(0, o.h + 0.3);
    lanternHead(pen, 1.2, 'globe');
    pen.pop();
  },
});

defKit({
  id: 'lamp-swan',
  group: 'street',
  w: 2.2,
  h: 4,
  sample: { h: 2.6 },
  draw(pen, o) {
    ironPost(pen, o.h, 0.085);
    const neck = scroll(0, o.h, Math.PI / 2 + 0.35, 1.5, -1, 0.92, 1.4);
    scrollBand(pen, neck, 0.085, 0.03, R.ink, 1, false);
    pen.line(scroll(0, o.h - 0.1, Math.PI / 2 + 0.7, 0.4, 1, 1.2), false, 1.5);
    pen.push(0.62, o.h + 0.12);
    lanternHead(pen, 0.95);
    pen.pop();
  },
});

/** The twin lamp: two lanterns on great scroll brackets. (0,0) is the middle of the arm. */
export function twinHead(pen: Pen, arm: number, armH: number, drop: number): void {
  for (const d of [-1, 1]) {
    scrollBand(pen, scroll(0, -0.95, Math.PI / 2 - d * 0.45, 0.78, d, 1.35, 1.6), 0.075, 0.025, R.ink, 1, false);
    pen.line(scroll(d * 0.05, -0.5, Math.PI / 2 - d * 1.25, 0.3, -d, 1.1), false, 1.5);
    pen.push(d * arm, -drop);
    lanternHead(pen, 1.05);
    pen.pop();
    pen.fill(rect(d * arm - 0.018, -drop + 0.36, d * arm + 0.018, -0.02), R.ink);
  }
  hold(pen, -arm, -armH, arm, 0, R.trim0, R.trim1, 0.05);
  for (const d of [-1, 1]) pen.fill(circle(d * arm, -armH / 2, 0.075, 12), R.ink);
  pen.fill([-0.05, 0, 0.05, 0, 0, 0.44], R.ink);
  pen.fill(circle(0, 0.16, 0.06, 10), R.ink);
}

defKit({
  id: 'lamp-twin',
  group: 'street',
  w: 2.6,
  h: 4,
  draw(pen) {
    ironPost(pen, 3.2);
    pen.push(0, 3.3);
    twinHead(pen, 0.78, 0.14, 0.48);
    pen.pop();
  },
});

defKit({
  id: 'railing',
  group: 'street',
  w: 3,
  h: 1.5,
  sample: { w: 2.6, h: 1.1 },
  draw(pen, o) {
    const n = Math.round(o.w / 0.17);
    const tone: Tone = pen.ink;
    for (let i = 0; i <= n; i++) {
      const x = -o.w / 2 + (i / n) * o.w;
      const big = i % 6 === 0;
      const h = o.h * (big ? 1.12 : 1);
      pen.fill(rect(x - (big ? 0.026 : 0.012), 0, x + (big ? 0.026 : 0.012), h), tone);
      pen.fill([x - 0.045, h, x, h - 0.05, x + 0.045, h, x, h + (big ? 0.2 : 0.14)], tone);
      if (!big && i % 6 === 3) for (const d of [-1, 1]) pen.line(scroll(x, o.h * 0.3, Math.PI / 2 - d * 1.1, 0.26, d, 1.1), false, 1.1, tone);
    }
    for (const t of [0.14, 0.8]) pen.fill(rect(-o.w / 2, o.h * t, o.w / 2, o.h * t + 0.035), tone);
  },
});

/** A glass insulator filled with rain: slick, so lineless. */
export function insulator(pen: Pen, x: number, y: number, s = 1): void {
  const p = smooth([x - 0.05 * s, y, x + 0.05 * s, y, x + 0.09 * s, y + 0.07 * s, x + 0.06 * s, y + 0.13 * s, x + 0.055 * s, y + 0.2 * s, x - 0.055 * s, y + 0.2 * s, x - 0.06 * s, y + 0.13 * s, x - 0.09 * s, y + 0.07 * s], true, 3);
  pen.grad(p, R.metal0, R.metal1, x, y, x, y + 0.2 * s);
}

defKit({
  id: 'telegraph-pole',
  group: 'street',
  w: 2.4,
  h: 4,
  draw(pen) {
    pen.shape([-0.1, 0, 0.1, 0, 0.07, 3.7, -0.07, 3.7], R.warm1);
    for (const y of [0.8, 1.6, 2.4]) pen.line([-0.02, y, 0.02, y + 0.5], false, 0.8, R.warm0);
    hold(pen, -0.9, 3, 0.9, 3.14, R.warm0, R.trim1);
    for (const x of [-0.7, -0.35, 0.35, 0.7]) insulator(pen, x, 3.14);
  },
});

defKit({
  id: 'string-lights',
  group: 'street',
  w: 3.4,
  h: 1.2,
  draw(pen) {
    const p: number[] = [];
    for (let i = 0; i <= 24; i++) p.push(-1.5 + (i / 24) * 3, 1 - 2 * (i / 24) * (1 - i / 24));
    pen.line(p, false, 1.3);
    for (let i = 2; i < 24; i += 3) bulb(pen, p[i * 2], p[i * 2 + 1], 1.1);
  },
});

/** One bulb of a string of lights. */
export function bulb(pen: Pen, x: number, y: number, s = 1): void {
  pen.glow(x, y - 0.09 * s, 0.32 * s, R.lit2, 0.5);
  pen.fill(rect(x - 0.022 * s, y - 0.035 * s, x + 0.022 * s, y + 0.03 * s), R.ink);
  pen.radial(x, y - 0.09 * s, 0.055 * s, R.lamp0, R.lamp1, 0.075 * s, 10);
}

/** The street-name blade: pale serif capitals on dark enamel. (0,0) is its left end at the post. */
defKit({
  id: 'street-blade',
  group: 'lettering',
  w: 3.4,
  h: 1.3,
  sample: { text: 'ITS VINE!', w: 2.9, h: 0.62, x: -1.45 },
  draw(pen, o) {
    const x0 = o.x ?? 0;
    const x1 = x0 + o.w;
    const y0 = 0.3;
    const y1 = y0 + o.h;
    pen.line(scroll(x0 - 0.02, y0 - 0.02, -0.5, 0.5, 1, 1.15), false, 1.5);
    pen.line(scroll(x0 - 0.02, y1 + 0.02, 0.5, 0.5, -1, 1.15), false, 1.5);
    pen.fill(rrect(x0, y0, x1, y1, 0.07), R.room0);
    pen.line(rrect(x0, y0, x1, y1, 0.07), true, 1.6);
    pen.line(rrect(x0 + 0.055, y0 + 0.055, x1 - 0.055, y1 - 0.055, 0.04), true, 0.9, R.third);
    pen.text(o.text, (x0 + x1) / 2, (y0 + y1) / 2, o.h * 0.44, R.snow0, 0.13);
  },
});

/** Pictograms for the diamond signs: the only tutorial. Drawn in a unit box centred on 0. */
export function pictogram(pen: Pen, what: string, tone: Tone): void {
  const ink = pen.ink;
  pen.ink = tone;
  if (what === 'grow') {
    pen.fill([-0.4, 0.36, -0.4, -0.12, -0.28, -0.01, -0.19, -0.22, -0.1, -0.18, -0.19, 0.03, -0.05, 0.03], tone);
    scrollBand(pen, [0.18, -0.36, 0.16, -0.14, 0.2, 0.06], 0.05, 0.04, tone, 1, false);
    drawLock(pen, 0.19, -0.1, 0.42, 1.0, 1, tone, { hairs: 0, lineless: true, fat: 0.4 });
    drawLock(pen, 0.18, -0.02, 0.4, 2.0, -1, tone, { hairs: 0, lineless: true, fat: 0.4 });
  } else if (what === 'drop') {
    pen.fill(smooth([0, 0.42, 0.14, 0.12, 0.25, -0.1, 0.17, -0.31, 0, -0.38, -0.17, -0.31, -0.25, -0.1, -0.14, 0.12], true, 4), tone);
  } else if (what === 'beetle') {
    pen.fill(ellipse(0, -0.09, 0.2, 0.26, 18), tone);
    pen.fill(ellipse(0, 0.2, 0.13, 0.09, 12), tone);
    for (const d of [-1, 1]) {
      scrollBand(pen, smooth([d * 0.06, 0.25, d * 0.2, 0.36, d * 0.13, 0.48, d * 0.04, 0.46], false, 4), 0.055, 0.03, tone, 1, false);
      for (const y of [0.05, -0.1, -0.24]) pen.line([d * 0.16, y, d * 0.31, y + 0.03, d * 0.37, y - 0.09], false, 1.8);
    }
  } else if (what === 'moth') {
    for (const d of [-1, 1]) {
      pen.fill(smooth([d * 0.02, 0.06, d * 0.2, 0.3, d * 0.42, 0.31, d * 0.36, 0.06, d * 0.08, -0.03], true, 4), tone);
      pen.fill(smooth([d * 0.02, -0.02, d * 0.26, -0.03, d * 0.28, -0.24, d * 0.13, -0.32, d * 0.03, -0.16], true, 4), tone);
      pen.line(scroll(d * 0.02, 0.18, Math.PI / 2 - d * 0.4, 0.2, d, 0.8), false, 1.5);
    }
    pen.fill(ellipse(0, -0.02, 0.045, 0.22, 10), tone);
  }
  pen.ink = ink;
}

/** A diamond sign on a stake. */
export function roadSign(pen: Pen, what: string, h: number, stake = true): void {
  if (stake) pen.shape(rect(-0.03, 0, 0.03, h), R.trim0);
  const c = h + 0.46;
  const d = (r: number) => [0, c - r, r, c, 0, c + r, -r, c];
  pen.fill(d(0.56), R.lit2).line(d(0.56), true, 1.5);
  pen.line(d(0.48), true, 0.9);
  pen.push(0, c, 0, 0.74);
  pictogram(pen, what, R.ink);
  pen.pop();
  pen.fill(circle(0, c + 0.42, 0.018, 6), R.ink);
  pen.fill(circle(0, c - 0.42, 0.018, 6), R.ink);
}

for (const what of ['grow', 'drop', 'beetle', 'moth']) defKit({ id: `sign-${what}`, group: 'signs', w: 1.5, h: 2.2, draw: (pen) => roadSign(pen, what, 0.9) });

defKit({
  id: 'birdhouse',
  group: 'street',
  w: 1.4,
  h: 3,
  sample: { h: 1.9 },
  draw(pen, o) {
    pen.shape(rect(-0.035, 0, 0.035, o.h), R.trim0);
    pen.shape(rect(-0.23, o.h, 0.23, o.h + 0.44), R.wall2);
    for (const k of [-0.1, 0.02, 0.14]) pen.line([k, o.h, k, o.h + 0.44], false, 0.8);
    pen.shape([-0.36, o.h + 0.4, 0.36, o.h + 0.4, 0, o.h + 0.76], R.red);
    pen.fill(circle(0, o.h + 0.27, 0.075, 12), R.ink);
    pen.line([0, o.h + 0.14, 0, o.h + 0.1, 0.12, o.h + 0.1], false, 1.4);
  },
});

defKit({
  id: 'planter',
  group: 'street',
  w: 1.8,
  h: 2,
  sample: { w: 0.8, seed: 14 },
  draw(pen, o) {
    const w = o.w;
    puff(pen, 0, 0.86 * w + 0.36, w * 0.72, w * 0.62, { seed: o.seed, lock: w * 0.46, sprigs: 0.9, sway: 0.4, lit: true });
    const p = smooth([-w * 0.32, 0, w * 0.32, 0, w * 0.36, 0.08, w * 0.24, 0.16, w * 0.46, 0.42, w * 0.5, 0.56, -w * 0.5, 0.56, -w * 0.46, 0.42, -w * 0.24, 0.16, -w * 0.36, 0.08], true, 3);
    pen.shape(p, R.wall3);
    pen.line([-w * 0.45, 0.4, w * 0.45, 0.4], false, 0.8);
    pen.line(scroll(-w * 0.2, 0.3, 0.3, 0.22, 1, 1), false, 0.8);
    pen.line(scroll(w * 0.2, 0.3, Math.PI - 0.3, 0.22, -1, 1), false, 0.8);
  },
});

defKit({
  id: 'hydrant',
  group: 'street',
  w: 1,
  h: 1.2,
  draw(pen) {
    pen.shape(rect(-0.2, 0, 0.2, 0.09), R.red);
    pen.shape(rect(-0.14, 0.09, 0.14, 0.62), R.red);
    pen.shape(arc(0, 0.62, 0.17, 0, Math.PI, 12, 0.2), R.red);
    pen.shape(rect(-0.18, 0.58, 0.18, 0.64), R.red);
    for (const d of [-1, 1]) pen.shape(rrect(d > 0 ? 0.13 : -0.25, 0.36, d > 0 ? 0.25 : -0.13, 0.5, 0.02), R.red);
    pen.shape(circle(0, 0.38, 0.085, 14), R.red);
    pen.line(move(spiral(0.055, 0.01, 1, 0), 0, 0.38));
    pen.fill(rect(-0.035, 0.8, 0.035, 0.88), R.ink);
  },
});

/** The cropped nose of a pre-war car, coming in from the frame edge. */
defKit({
  id: 'car',
  group: 'street',
  w: 4.4,
  h: 2.2,
  sample: { dir: 1 },
  draw(pen, o) {
    pen.push(-0.2, 0, 0, o.dir, 1);
    const body: Tone = [R.red, R.ink, 0.12];
    const cabin = smooth([-2.2, 1.05, -2.0, 1.62, -1.5, 1.86, -0.8, 1.84, -0.36, 1.52, -0.12, 1.06], false, 5);
    pen.shape([...cabin, -2.2, 1.0], body, 1.25);
    pen.grad([...smooth([-1.55, 1.12, -1.44, 1.62, -0.9, 1.68, -0.52, 1.42, -0.36, 1.12], false, 4)], R.unlit, R.sky1, 0, 1.1, 0, 1.7);
    pen.line(smooth([-1.55, 1.12, -1.44, 1.62, -0.9, 1.68, -0.52, 1.42, -0.36, 1.12, -1.55, 1.12], false, 4), false, 1.1);
    pen.line([-0.98, 1.12, -0.98, 1.68], false, 1.6);
    const hood = smooth([-2.2, 1.1, -0.2, 1.1, 0.6, 1.04, 1.24, 0.92, 1.46, 0.72, 1.48, 0.42, -2.2, 0.42], false, 5);
    pen.shape(hood, body, 1.25);
    for (let i = 0; i < 5; i++) pen.line([0.22 + i * 0.09, 0.94 - i * 0.012, 0.12 + i * 0.09, 0.66], false, 0.9);
    pen.line(smooth([-2.2, 0.92, -0.3, 0.94, 0.7, 0.88, 1.36, 0.74], false, 5), false, 1);
    // the wing: one long curl over the wheel
    const wing = smooth([-1.0, 0.3, -0.5, 0.34, -0.08, 0.44, 0.14, 0.78, 0.6, 0.9, 1.1, 0.78, 1.42, 0.42, 1.44, 0.22, 1.3, 0.24, 1.14, 0.56, 0.62, 0.66, 0.26, 0.5, 0.06, 0.24], true, 5);
    pen.shape(wing, [R.red, R.ink, 0.4], 1.25);
    pen.fill(circle(0.66, 0.33, 0.33, 26), R.ink);
    pen.fill(circle(0.66, 0.33, 0.21, 20), R.trim1).line(circle(0.66, 0.33, 0.21, 20), true);
    pen.line(move(spiral(0.16, 0.03, 1.2, 0), 0.66, 0.33));
    // lamp and bumper
    pen.glow(1.52, 0.86, 0.9, R.lit2, 0.6);
    pen.fill(ellipse(1.4, 0.88, 0.14, 0.17, 16), R.ink);
    pen.radial(1.45, 0.88, 0.1, R.lamp0, R.lamp1, 0.13);
    pen.grad(rrect(1.2, 0.16, 1.66, 0.27, 0.05), R.metal0, R.metal1, 0, 0.16, 0, 0.27);
    pen.pop();
  },
});

defKit({
  id: 'puddle',
  group: 'street',
  w: 2,
  h: 0.7,
  draw(pen) {
    pen.grad(ellipse(0, 0.2, 0.8, 0.12, 26), R.water1, R.water0, 0, 0.08, 0, 0.32);
    pen.alpha(0.8).fill(ellipse(0.16, 0.23, 0.3, 0.03, 12), R.white).alpha(1);
  },
});
