// Street kit pieces.
import { drawCurl, scroll, spiral } from '../curl.ts';
import { foliageMass } from '../foliage.ts';
import { ROLE as R, type Tone } from '../palette.ts';
import { arc, circle, ellipse, move, rect, ribbon, rrect, type Pen } from '../pen.ts';
import { defKit } from './index.ts';

/**
 * A lantern head: a pale oval behind it, a radial core from white to orange, a dark cage.
 * Origin at the centre of the light.
 */
export function lanternHead(pen: Pen, s = 1, style: 'box' | 'globe' = 'box'): void {
  pen.fill(ellipse(0, 0, 0.34 * s, 0.44 * s, 22), R.glow);
  if (style === 'globe') {
    pen.radial(0, 0, 0.2 * s, R.lamp0, R.lamp1);
    pen.line(circle(0, 0, 0.2 * s, 18), true);
    pen.shape(rect(-0.07 * s, -0.27 * s, 0.07 * s, -0.19 * s), R.ink);
    return;
  }
  const w = 0.17 * s;
  const h = 0.26 * s;
  pen.radial(0, 0, w * 1.05, R.lamp0, R.lamp1, h * 0.95);
  // cage: tapered glass box, roof, finial
  pen.line([-w * 0.7, -h, -w, h, w, h, w * 0.7, -h], true, 1.2);
  pen.line([0, -h, 0, h]);
  pen.shape([-w * 1.25, h, w * 1.25, h, 0, h + 0.16 * s], R.ink);
  pen.shape(rect(-w * 0.5, -h - 0.05 * s, w * 0.5, -h), R.ink);
  pen.fill(circle(0, h + 0.19 * s, 0.03 * s, 8), R.ink);
}

function post(pen: Pen, h: number, w = 0.09): void {
  pen.shape([-w * 1.6, 0, w * 1.6, 0, w, 0.32, -w, 0.32], R.trim0);
  pen.shape(rect(-w / 2, 0.32, w / 2, h), R.trim0);
  pen.line([0, 0.4, 0, h - 0.05]);
  pen.shape(rect(-w, h * 0.42, w, h * 0.42 + 0.07), R.trim1);
}

defKit({
  id: 'lamp-single',
  group: 'street',
  w: 1.4,
  h: 3.4,
  sample: { h: 2.8 },
  draw(pen, o) {
    post(pen, o.h);
    pen.push(0, o.h + 0.34);
    lanternHead(pen);
    pen.pop();
  },
});

defKit({
  id: 'lamp-twin',
  group: 'street',
  w: 2.6,
  h: 3.6,
  sample: { h: 2.9, arm: 0.72 },
  draw(pen, o) {
    post(pen, o.h + 0.25);
    for (const d of [-1, 1]) {
      // a scroll bracket: the arm is the hold, the scroll dresses it
      pen.shape(rect(d > 0 ? 0 : -o.arm, o.h - 0.05, d > 0 ? o.arm : 0, o.h + 0.03), R.trim0);
      pen.line(scroll(d * 0.06, o.h - 0.5, d * o.arm * 0.5, o.h - 0.3, 0.15, d, 1.15), false, 1.3);
      pen.push(d * o.arm, o.h - 0.36);
      lanternHead(pen, 0.9);
      pen.pop();
      pen.line([d * o.arm, o.h - 0.05, d * o.arm, o.h - 0.1]);
    }
    pen.shape([-0.06, o.h + 0.25, 0.06, o.h + 0.25, 0, o.h + 0.48], R.trim1);
  },
});

defKit({
  id: 'lamp-globe',
  group: 'street',
  w: 1.4,
  h: 3.2,
  sample: { h: 2.5 },
  draw(pen, o) {
    post(pen, o.h, 0.07);
    pen.push(0, o.h + 0.27);
    lanternHead(pen, 1.1, 'globe');
    pen.pop();
  },
});

defKit({
  id: 'lamp-swan',
  group: 'street',
  w: 2,
  h: 3.6,
  sample: { h: 2.6 },
  draw(pen, o) {
    post(pen, o.h, 0.07);
    // a swan neck that ends in a scroll, the lantern hanging from it
    const neck = [0, o.h, ...arc(0.35, o.h, 0.35, Math.PI, 0.2, 12, 0.5)];
    pen.line(neck, false, 1.6);
    const ex = neck[neck.length - 2];
    const ey = neck[neck.length - 1];
    pen.line(move(spiral(0.13, 0.03, 1, Math.PI * 0.9, 1), ex + 0.13, ey), false, 1.4);
    pen.line([0.52, o.h + 0.36, 0.52, o.h + 0.08]);
    pen.push(0.52, o.h - 0.22);
    lanternHead(pen, 0.85);
    pen.pop();
  },
});

defKit({
  id: 'railing',
  group: 'street',
  w: 3,
  h: 1.6,
  sample: { w: 2.6, h: 1.1 },
  draw(pen, o) {
    // spear-tipped railing
    const n = Math.round(o.w / 0.2);
    for (let i = 0; i <= n; i++) {
      const x = -o.w / 2 + (i / n) * o.w;
      pen.fill(rect(x - 0.02, 0, x + 0.02, o.h), R.ink);
      pen.fill([x - 0.05, o.h, x + 0.05, o.h, x, o.h + 0.16], R.ink);
    }
    pen.fill(rect(-o.w / 2 - 0.04, o.h * 0.14, o.w / 2 + 0.04, o.h * 0.14 + 0.05), R.ink);
    pen.fill(rect(-o.w / 2 - 0.04, o.h * 0.82, o.w / 2 + 0.04, o.h * 0.82 + 0.05), R.ink);
  },
});

defKit({
  id: 'telegraph-pole',
  group: 'street',
  w: 2.4,
  h: 4.4,
  sample: { h: 4, arm: 1.6 },
  draw(pen, o) {
    pen.shape([-0.1, 0, 0.1, 0, 0.07, o.h, -0.07, o.h], R.warm1);
    pen.line([0, 0.2, 0, o.h - 0.2], false, 1, R.warm0);
    // cross-arm with glass insulators
    pen.shape(rect(-o.arm / 2, o.h - 0.5, o.arm / 2, o.h - 0.38), R.warm1);
    for (const u of [-0.42, -0.2, 0.2, 0.42]) insulator(pen, u * o.arm, o.h - 0.38);
    pen.line([-o.arm * 0.3, o.h - 0.5, 0, o.h - 0.85, o.arm * 0.3, o.h - 0.5]);
  },
});

/** A glass insulator: slick, so a lineless gradient. Origin at its foot. */
export function insulator(pen: Pen, x: number, y: number, s = 1): void {
  pen.grad([x - 0.06 * s, y, x + 0.06 * s, y, x + 0.075 * s, y + 0.1 * s, x + 0.04 * s, y + 0.19 * s, x - 0.04 * s, y + 0.19 * s, x - 0.075 * s, y + 0.1 * s], R.metal0, R.metal1, x, y, x, y + 0.19 * s);
}

defKit({
  id: 'wire',
  group: 'street',
  w: 3.2,
  h: 1,
  sample: { w: 2.8, sag: 0.45 },
  draw(pen, o) {
    const pts: number[] = [];
    for (let i = 0; i <= 20; i++) {
      const u = i / 20;
      pts.push(-o.w / 2 + u * o.w, 0.8 - 4 * o.sag * u * (1 - u));
    }
    // the red thread: a wire is one thick red line
    pen.line(pts, false, 2.2, R.red);
  },
});

/** One bulb of a string of lights. */
export function bulb(pen: Pen, x: number, y: number, s = 1): void {
  pen.fill(rect(x - 0.025 * s, y - 0.02 * s, x + 0.025 * s, y + 0.04 * s), R.ink);
  pen.radial(x, y - 0.08 * s, 0.055 * s, R.lamp0, R.lamp1, 0.075 * s, 10);
}

defKit({
  id: 'string-lights',
  group: 'street',
  w: 3.2,
  h: 1,
  sample: { w: 2.8, sag: 0.4 },
  draw(pen, o) {
    const pts: number[] = [];
    for (let i = 0; i <= 20; i++) {
      const u = i / 20;
      pts.push(-o.w / 2 + u * o.w, 0.82 - 4 * o.sag * u * (1 - u));
    }
    pen.line(pts, false, 1.3);
    for (let i = 1; i < 10; i++) {
      const u = i / 10;
      bulb(pen, -o.w / 2 + u * o.w, 0.82 - 4 * o.sag * u * (1 - u));
    }
  },
});

defKit({
  id: 'street-blade',
  group: 'lettering',
  w: 3,
  h: 1.2,
  sample: { text: 'ITS VINE!', w: 2.3 },
  draw(pen, o) {
    // a street-name blade on a bracket: pale serif capitals on a dark plate
    pen.line([-o.w / 2 - 0.25, 0.1, -o.w / 2 - 0.25, 1.0], false, 1.6);
    pen.line(scroll(-o.w / 2 - 0.25, 0.3, -o.w / 2 + 0.05, 0.36, 0.1, 1, 1), false, 1.2);
    pen.shape(rrect(-o.w / 2, 0.45, o.w / 2, 0.92, 0.05), R.ground0);
    pen.line(rrect(-o.w / 2 + 0.05, 0.5, o.w / 2 - 0.05, 0.87, 0.03), true, 1, R.third);
    pen.text(o.text, 0, 0.685, 0.19, R.third, 0.16);
  },
});

/** Pictograms for the diamond signs: the only tutorial. Drawn in a unit box centred on 0. */
export function pictogram(pen: Pen, what: string, tone: Tone): void {
  const ink = pen.ink;
  pen.ink = tone;
  if (what === 'grow') {
    // a pointer and a sprout
    pen.fill([-0.36, 0.32, -0.36, -0.1, -0.25, 0.0, -0.17, -0.2, -0.1, -0.17, -0.18, 0.03, -0.05, 0.03], tone);
    pen.line([0.2, -0.32, 0.2, 0.05], false, 1.6);
    drawCurl(pen, 0.31, 0.14, 0.14, -0.6, 1, tone, { inner: 0, lineless: true });
    drawCurl(pen, 0.09, 0.02, 0.11, 0.6, -1, tone, { inner: 0, lineless: true });
  } else if (what === 'drop') {
    pen.fill([0, 0.38, 0.2, -0.02, ...arc(0, -0.1, 0.22, 0.37, -Math.PI - 0.37, 14), -0.2, -0.02], tone);
  } else if (what === 'beetle') {
    pen.fill(ellipse(0, -0.04, 0.2, 0.26, 16), tone);
    pen.fill(circle(0, 0.25, 0.1, 10), tone);
    for (const d of [-1, 1]) {
      pen.line([d * 0.06, 0.33, d * 0.17, 0.42, d * 0.1, 0.48], false, 1.6);
      for (const y of [0.08, -0.06, -0.2]) pen.line([d * 0.18, y, d * 0.34, y - 0.07], false, 1.6);
    }
  } else if (what === 'moth') {
    for (const d of [-1, 1]) {
      pen.fill([0, 0.05, d * 0.36, 0.3, d * 0.4, 0.02, d * 0.12, -0.06], tone);
      pen.fill([0, -0.02, d * 0.26, -0.1, d * 0.22, -0.32, d * 0.05, -0.2], tone);
    }
    pen.fill(ellipse(0, 0, 0.045, 0.22, 10), tone);
  }
  pen.ink = ink;
}

defKit({
  id: 'road-sign',
  group: 'signs',
  w: 4.4,
  h: 2.4,
  sample: { all: true, what: 'grow', h: 1.3 },
  draw(pen, o) {
    const one = (what: string) => {
      pen.shape(rect(-0.035, 0, 0.035, o.h), R.trim0);
      pen.push(0, o.h + 0.42, Math.PI / 4);
      pen.shape(rrect(-0.4, -0.4, 0.4, 0.4, 0.06), R.lit);
      pen.line(rrect(-0.34, -0.34, 0.34, 0.34, 0.04), true);
      pen.pop();
      pen.push(0, o.h + 0.42, 0, 0.82);
      pictogram(pen, what, R.ink);
      pen.pop();
    };
    if (!o.all) return one(o.what);
    ['grow', 'drop', 'beetle', 'moth'].forEach((w, i) => {
      pen.push((i - 1.5) * 1.05, 0);
      one(w);
      pen.pop();
    });
  },
});

defKit({
  id: 'birdhouse',
  group: 'street',
  w: 1.4,
  h: 3,
  sample: { h: 2 },
  draw(pen, o) {
    pen.shape(rect(-0.035, 0, 0.035, o.h), R.trim0);
    pen.shape(rect(-0.24, o.h, 0.24, o.h + 0.42), R.warm0);
    pen.shape([-0.34, o.h + 0.42, 0.34, o.h + 0.42, 0, o.h + 0.72], R.red);
    pen.fill(circle(0, o.h + 0.25, 0.075, 12), R.ink);
    pen.line([-0.08, o.h + 0.1, 0.12, o.h + 0.1], false, 1.4);
  },
});

defKit({
  id: 'planter',
  group: 'street',
  w: 2,
  h: 2,
  sample: { w: 1.1, seed: 14 },
  draw(pen, o) {
    const w = o.w;
    foliageMass(pen, 0, 1.05, { seed: o.seed, w: w * 1.3, h: 1.0, lobe: 0.17, sway: 0.4, lit: true, leaves: 1.2 });
    pen.shape([-w / 2, 0.55, w / 2, 0.55, w * 0.36, 0, -w * 0.36, 0], R.warm0);
    pen.shape(rect(-w / 2 - 0.05, 0.55, w / 2 + 0.05, 0.68), R.warm1);
    pen.line([-w * 0.4, 0.3, w * 0.4, 0.3], false, 1, R.warm1);
  },
});

defKit({
  id: 'car-bonnet',
  group: 'street',
  w: 3.2,
  h: 1.8,
  sample: { dir: 1 },
  draw(pen, o) {
    // the cropped bonnet of a vintage car, entering from the frame edge
    pen.push(0, 0, 0, o.dir, 1);
    const body = [-1.5, 0.25, -1.5, 1.0, -0.6, 1.08, 0.2, 0.98, 0.9, 0.78, 1.15, 0.55, 1.15, 0.25];
    pen.shape(body, R.red);
    pen.line([-1.5, 0.78, 0.1, 0.8, 0.9, 0.62]);
    // mudguard as a big curl over the wheel
    pen.shape([...arc(0.45, 0.3, 0.52, Math.PI, 0, 12), 0.85, 0.3, ...arc(0.45, 0.3, 0.38, 0, Math.PI, 10)], R.ink);
    pen.shape(circle(0.45, 0.3, 0.3, 18), R.ground0);
    pen.shape(circle(0.45, 0.3, 0.13, 12), R.third);
    // headlamp: a light, so lineless
    pen.fill(ellipse(1.02, 0.9, 0.17, 0.2, 14), R.ink);
    pen.radial(1.05, 0.9, 0.11, R.lamp0, R.lamp1, 0.14);
    pen.line([-1.5, 0.25, 1.15, 0.25], false, 1.4);
    pen.pop();
  },
});

/** A puddle: water is a lineless gradient ellipse. */
defKit({
  id: 'puddle',
  group: 'street',
  w: 2,
  h: 0.7,
  sample: { w: 1.2 },
  draw(pen, o) {
    pen.grad(ellipse(0, 0.14, o.w / 2, 0.1, 20), R.water1, R.water0, 0, 0.04, 0, 0.24);
    pen.fill(ellipse(o.w * 0.12, 0.16, o.w * 0.16, 0.025, 10), R.white);
  },
});

/** Wet ground sample for the gallery (the live one is a mirrored render). */
defKit({
  id: 'wet-ground',
  group: 'light',
  w: 3,
  h: 1.2,
  draw(pen) {
    pen.fill(rect(-1.4, 0.1, 1.4, 1.0), R.ground0);
    for (const x of [-0.8, 0.1, 0.9]) pen.grad(rect(x - 0.18, 0.2, x + 0.18, 0.95), R.ground0, R.pane1, 0, 0.2, 0, 0.95);
    for (let i = 0; i < 7; i++) pen.fill(rect(-1.4, 0.2 + i * 0.11, 1.4, 0.2 + i * 0.11 + 0.012), R.ground1);
    pen.fill(rect(-1.4, 0.98, 1.4, 1.02), R.red);
  },
});

/** Lamp pool: a near-white ellipse on the ground with long simple shadows running out of it. */
defKit({
  id: 'lamp-pool',
  group: 'light',
  w: 3,
  h: 1,
  sample: { w: 2.2 },
  draw(pen, o) {
    pen.fill(ellipse(0, 0.3, o.w / 2, 0.16, 26), R.lamp0);
    pen.fill([-0.05, 0.32, 0.05, 0.32, 0.9, 0.12, 0.6, 0.1], R.ground0);
    pen.fill([-0.5, 0.3, -0.42, 0.3, -1.3, 0.14, -1.5, 0.16], R.ground0);
  },
});

export { ribbon };
