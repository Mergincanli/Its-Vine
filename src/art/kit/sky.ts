// Sky and distance: everything here is lineless and paler the farther it is.
import { scroll, scrollBand } from '../curl.ts';
import { drawLock } from '../locks.ts';
import { ROLE as R, type Tone } from '../palette.ts';
import { arc, circle, ellipse, hash2, rect, rng, type Pen } from '../pen.ts';
import { brickwork, pane } from './house.ts';
import { chimneyPot } from './house.ts';
import { defKit } from './index.ts';

/** One tower slab with setbacks, a crown and sparse lit windows. */
export function tower(pen: Pen, x: number, y0: number, w: number, h: number, tone: Tone, tick: Tone, kind: number, seed: number, lit = 0.14): void {
  const steps = kind === 0 ? 1 : kind === 1 ? 3 : 2;
  let y = y0;
  let hw = w / 2;
  for (let s = 0; s < steps; s++) {
    const sh = steps === 1 ? h : h * (s === 0 ? 0.62 : 0.38 / (steps - 1));
    pen.fill(rect(x - hw, y - (s ? 0.01 : 0), x + hw, y + sh), tone);
    const nx = Math.max(2, Math.round((hw * 2) / 0.13));
    const ny = Math.max(2, Math.round(sh / 0.2));
    for (let i = 0; i < nx; i++)
      for (let j = 1; j < ny; j++) {
        if (hash2(i + s * 17, j, seed) > lit) continue;
        const wx = x - hw + ((i + 0.5) / nx) * hw * 2;
        const wy = y + (j / ny) * sh;
        pen.fill(rect(wx - 0.018, wy - 0.045, wx + 0.018, wy + 0.045), tick);
      }
    y += sh;
    hw *= 0.66;
  }
  if (kind === 1) {
    pen.fill([x - hw, y - 0.01, x + hw, y - 0.01, x, y + w * 0.9], tone);
    pen.fill(rect(x - 0.012, y + w * 0.6, x + 0.012, y + w * 1.6), tone);
  } else if (kind === 2) {
    pen.fill(rect(x - 0.012, y, x + 0.012, y + w * 0.6), tone);
  }
}

/** Overlapping slabs in several tints, farthest first. */
export function skyline(pen: Pen, x0: number, x1: number, y0: number, h: number, seed: number, tones: Tone[] = [R.far2, R.far1, R.far0], tick: Tone = R.pane0): void {
  const rnd = rng(seed);
  tones.forEach((tone, k) => {
    let x = x0 + rnd() * 0.5;
    const scale = 1 - k * 0.24;
    while (x < x1) {
      const w = 0.5 + rnd() * 0.85;
      const hh = h * scale * (0.42 + rnd() * 0.58);
      tower(pen, x + w / 2, y0, w, hh, tone, tick, rnd() < 0.45 ? 0 : rnd() < 0.5 ? 1 : 2, Math.floor(rnd() * 9999), 0.07 + 0.05 * k);
      x += w * (0.72 + rnd() * 0.75);
    }
  });
}
defKit({ id: 'skyline', group: 'sky', w: 3.4, h: 3.2, draw: (pen) => skyline(pen, -1.5, 1.4, 0.1, 2.6, 4) });

/** An invented Deco tower: square setbacks with slit lights, two great volutes and a lantern on a stalk. */
export function spire(pen: Pen, w: number, h: number, tone: Tone = R.far1, tick: Tone = R.pane0): void {
  let y = 0;
  let hw = w / 2;
  for (const [k, t] of [
    [1, 0.38],
    [0.78, 0.17],
    [0.56, 0.12],
    [0.36, 0.07],
  ]) {
    hw = (w / 2) * k;
    const th = h * t;
    pen.fill(rect(-hw, y - 0.01, hw, y + th), tone);
    const n = Math.max(2, Math.round((hw * 2) / 0.17));
    for (let i = 0; i < n; i++) {
      const x = -hw + ((i + 0.5) / n) * hw * 2;
      if (hash2(i, Math.round(y * 10), 4) < 0.55) pen.fill(rect(x - 0.014, y + th * 0.42, x + 0.014, y + th * 0.86), tick);
    }
    y += th;
  }
  for (const d of [-1, 1]) scrollBand(pen, scroll(d * hw * 0.3, y - 0.02, Math.PI / 2 - d * 0.5, w * 0.42, d, 1.2), w * 0.075, w * 0.03, tone, 1, false);
  pen.fill([-w * 0.085, y - 0.02, w * 0.085, y - 0.02, w * 0.05, h * 0.92, -w * 0.05, h * 0.92], tone);
  pen.fill(ellipse(0, h * 0.94, w * 0.07, w * 0.09, 12), tick);
  pen.fill([-w * 0.012, h * 0.94, w * 0.012, h * 0.94, 0, h], tone);
}
defKit({ id: 'spire', group: 'sky', w: 1.6, h: 3.6, draw: (pen) => spire(pen, 0.95, 3.4) });

/** The moon in its rings of thinner light. */
export function moon(pen: Pen, r: number, tone: number = R.cloud): void {
  for (const [k, a] of [
    [2.3, 0.1],
    [1.75, 0.14],
    [1.32, 0.2],
  ]) pen.alpha(a).fill(circle(0, 0, r * k, 48), tone);
  pen.alpha(1).fill(circle(0, 0, r, 48), [R.snow1, tone, 0.62]);
  for (const [x, y, q] of [
    [-0.35, 0.2, 0.2],
    [0.25, 0.42, 0.13],
    [0.2, -0.3, 0.26],
    [-0.2, -0.45, 0.11],
  ]) pen.fill(circle(x * r, y * r, q * r, 18), [R.snow1, tone, 0.32]);
}
defKit({ id: 'moon-full', group: 'sky', w: 2.4, h: 2.4, draw: (pen) => (pen.push(0, 1.2), moon(pen, 0.5), pen.pop()) });
defKit({
  id: 'moon-crescent',
  group: 'sky',
  w: 1.4,
  h: 1.5,
  draw(pen) {
    pen.alpha(0.2).fill(circle(0, 0.75, 0.68, 34), R.cloud).alpha(1);
    pen.fill([...arc(0, 0.75, 0.46, -Math.PI * 0.62, Math.PI * 0.42, 20), ...arc(-0.17, 0.85, 0.42, Math.PI * 0.28, -Math.PI * 0.5, 16)], R.snow0);
  },
});

/** A cloud of lineless locks: billows that roll over at the crest. */
export function cloud(pen: Pen, w: number, h: number, seed: number, tones: Tone[] = [R.cloud], a = 1): void {
  const rnd = rng(seed * 311 + 9);
  const keep = pen.lines;
  pen.lines = false;
  pen.alpha(a);
  const n = Math.max(4, Math.round((w / h) * 2.4));
  const pts: number[] = [-w / 2, 0];
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const env = Math.pow(Math.sin(Math.PI * u), 0.75);
    const cx = -w / 2 + u * w;
    const rx = (w / n) * 0.72;
    const ry = h * env * (0.62 + rnd() * 0.38);
    pts.push(...arc(cx, 0, rx, Math.PI * 0.86, Math.PI * 0.14, 7, Math.max(0.05, ry)));
  }
  pts.push(w / 2, 0);
  pen.fill(pts, tones[0]);
  if (tones[1] !== undefined) {
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      const env = Math.pow(Math.sin(Math.PI * u), 0.75);
      const l = h * (0.34 + 0.4 * env);
      drawLock(pen, -w / 2 + u * w + (rnd() - 0.5) * 0.1, h * 0.05, l, Math.PI / 2 + (u < 0.5 ? 0.5 : -0.5), u < 0.5 ? -1 : 1, tones[1], { lineless: true, curl: 0.9, fat: 0.42 });
    }
  }
  pen.alpha(1);
  pen.lines = keep;
}
defKit({ id: 'cloud', group: 'sky', w: 3.4, h: 1.2, draw: (pen) => (pen.push(0, 0.2), cloud(pen, 3, 0.75, 3, [R.cloud, R.far2]), pen.pop()) });

/** Long flat streaks of high cloud. */
export function streaks(pen: Pen, w: number, seed: number, tone: Tone = R.cloud, a = 0.6): void {
  const rnd = rng(seed * 97 + 3);
  for (let i = 0; i < 5; i++) {
    const l = w * (0.35 + rnd() * 0.6);
    const x = (rnd() - 0.5) * (w - l);
    const y = (i - 2) * 0.17 + (rnd() - 0.5) * 0.08;
    const t = 0.03 + rnd() * 0.045;
    pen.alpha(a * (0.6 + rnd() * 0.4)).fill(ellipse(x, y, l / 2, t, 22), tone);
  }
  pen.alpha(1);
}
defKit({ id: 'cloud-streaks', group: 'sky', w: 3.4, h: 1.2, draw: (pen) => (pen.push(0, 0.6), streaks(pen, 3, 4), pen.pop()) });

/** Pale vertical columns of light between the far towers. */
export function lightColumns(pen: Pen, x0: number, x1: number, y0: number, h: number, seed: number, a = 0.4): void {
  const rnd = rng(seed);
  const n = Math.round((x1 - x0) / 0.75);
  for (let i = 0; i < n; i++) {
    const x = x0 + ((i + rnd()) / n) * (x1 - x0);
    const w = 0.12 + rnd() * 0.5;
    const hh = h * (0.5 + rnd() * 0.5);
    pen.mist(rect(x, y0, x + w, y0 + hh), R.cloud, 0, y0, 0, y0 + hh, a, 0);
  }
}
defKit({ id: 'light-columns', group: 'sky', w: 3.2, h: 2.6, draw: (pen) => lightColumns(pen, -1.4, 1.4, 0.1, 2.4, 7, 0.7) });

/** The neighbouring house: brick red in every key, one lit face and one in shade. */
export function neighbour(pen: Pen, w: number, h: number, seed: number, o: { lit?: number; split?: number; roof?: 'flat' | 'mansard' } = {}): void {
  const keep = pen.ink;
  pen.ink = [R.ink, R.nb1, 0.35];
  const s = o.split ?? 0.55;
  const xs = -w / 2 + w * s;
  pen.fill(rect(-w / 2, 0, w / 2, h), R.nb1);
  pen.fill([xs, 0, w / 2, 0, w / 2, h, xs - 0.5, h], [R.nb0, R.nb1, 0.35]);
  brickwork(pen, -w / 2, 0.2, w / 2, h - 0.2, seed, [R.ink, R.nb1, 0.35], 0.62, 0.16);
  const cols = Math.max(2, Math.round(w / 1.25));
  const rows = Math.max(1, Math.floor((h - 0.2) / 2.75));
  for (let r = 0; r < rows; r++) {
    const y = h - 2.62 - r * 2.75;
    if (y < -0.4) break;
    for (let c = 0; c < cols; c++) {
      const x = -w / 2 + ((c + 0.5) / cols) * w;
      const on = hash2(c, r, seed) < (o.lit ?? 0.35);
      if (on) pen.fill(rect(x - 0.5, y - 0.24, x + 0.5, y + 1.98), [R.nb0, R.lit2, 0.22]);
      pen.shape(rect(x - 0.4, y - 0.1, x + 0.4, y + 1.86), [R.nb0, R.nb1, 0.2]);
      pane(pen, x - 0.31, y, x + 0.31, y + 1.76, { v: on ? ['lit', 'curtain', 'plant', 'blinds'][Math.floor(hash2(c, r, seed + 4) * 4)] : 'unlit', seed: r * 7 + c });
      pen.line([x, y, x, y + 1.76]).line([x - 0.31, y + 0.9, x + 0.31, y + 0.9]);
      pen.line(rect(x - 0.31, y, x + 0.31, y + 1.76), true);
      pen.shape(rect(x - 0.5, y - 0.2, x + 0.5, y - 0.09), R.nb0);
      pen.shape([x - 0.48, y + 1.86, x + 0.48, y + 1.86, x + 0.4, y + 2.06, x - 0.4, y + 2.06], R.nb0);
    }
    pen.shape(rect(-w / 2, y + 2.3, w / 2, y + 2.4), [R.nb0, R.nb1, 0.4]);
  }
  for (const [a, b, q] of [
    [0, 0.14, 0.05],
    [0.14, 0.3, 0.1],
    [0.3, 0.38, 0.16],
  ]) pen.shape(rect(-w / 2 - q, h + a, w / 2 + q, h + b), a === 0.14 ? R.nb1 : R.nb0);
  if (o.roof === 'mansard') {
    pen.shape([-w / 2, h + 0.38, w / 2, h + 0.38, w / 2 - 0.5, h + 1.9, -w / 2 + 0.5, h + 1.9], [R.nb1, R.ink, 0.35]);
    for (let i = 0; i < 6; i++) pen.line([-w / 2 + 0.1 + i * 0.07, h + 0.6 + i * 0.22, w / 2 - 0.1 - i * 0.07, h + 0.6 + i * 0.22], false, 0.8);
  }
  const top = h + (o.roof === 'mansard' ? 1.9 : 0.38);
  pen.shape(rect(w * 0.12, top, w * 0.12 + 0.6, top + 0.8), R.nb0);
  chimneyPot(pen, w * 0.12 + 0.17, top + 0.8, 0.2, 0.4);
  chimneyPot(pen, w * 0.12 + 0.43, top + 0.8, 0.2, 0.4);
  pen.ink = keep;
}
defKit({ id: 'neighbour', group: 'sky', w: 3.2, h: 5.6, draw: (pen) => neighbour(pen, 2.8, 4, 3, { lit: 0.5, roof: 'mansard' }) });
