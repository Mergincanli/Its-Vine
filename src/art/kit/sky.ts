// Sky and distance: everything here is lineless.
import { ROLE as R, type Tone } from '../palette.ts';
import { arc, circle, ellipse, rect, rng, type Pen } from '../pen.ts';
import { defKit } from './index.ts';

/** A skyline of overlapping slabs in a few tints, windows as sparse ticks. */
export function skyline(pen: Pen, x0: number, x1: number, y0: number, h: number, seed: number, tones: Tone[] = [R.far2, R.far1, R.far0], windows: Tone = R.pane1): void {
  const rnd = rng(seed);
  tones.forEach((tone, layer) => {
    let x = x0 - rnd() * 0.6;
    const scale = 1 - layer * 0.22;
    while (x < x1) {
      const w = 0.45 + rnd() * 0.9;
      const hh = h * scale * (0.35 + rnd() * 0.65);
      const top = y0 + hh;
      const step = rnd();
      if (step > 0.66) pen.fill([x, y0 - 1, x + w, y0 - 1, x + w, top - 0.2, x + w * 0.72, top - 0.2, x + w * 0.72, top, x + w * 0.28, top, x + w * 0.28, top - 0.2, x, top - 0.2], tone);
      else pen.fill(rect(x, y0 - 1, x + w, top), tone);
      if (step < 0.2) pen.fill(rect(x + w * 0.46, top, x + w * 0.54, top + 0.28), tone);
      // sparse window ticks
      const cols = Math.max(1, Math.floor(w / 0.16));
      const rows = Math.max(1, Math.floor(hh / 0.2));
      for (let c = 0; c < cols; c++)
        for (let r = 0; r < rows; r++) {
          if (rnd() > 0.13) continue;
          const wx = x + 0.07 + (c / cols) * (w - 0.1);
          const wy = y0 + 0.1 + (r / rows) * (hh - 0.25);
          pen.fill(rect(wx, wy, wx + 0.035, wy + 0.075), windows);
        }
      x += w * (0.55 + rnd() * 0.5);
    }
  });
}

defKit({
  id: 'skyline',
  group: 'sky',
  w: 3.2,
  h: 2.4,
  draw(pen) {
    skyline(pen, -1.5, 1.5, 0.3, 1.9, 4);
    pen.fill(rect(-1.6, -0.9, 1.6, 0.3), R.far0);
  },
});

/** A generic Art Deco spire: stacked arcs stepping in, and a needle. */
export function spire(pen: Pen, w: number, h: number, tone: Tone = R.far1, tick: Tone = R.pane1): void {
  pen.fill(rect(-w / 2, 0, w / 2, h * 0.45), tone);
  const tiers = 5;
  let y = h * 0.45;
  for (let i = 0; i < tiers; i++) {
    const tw = (w / 2) * (1 - i / (tiers + 0.6));
    const th = h * 0.085;
    pen.fill([-tw, y, tw, y, ...arc(0, y, tw, 0, Math.PI, 10, th * 1.6)], tone);
    for (let k = -1; k <= 1; k++) pen.fill([k * tw * 0.5 - 0.02, y + th * 0.3, k * tw * 0.5 + 0.02, y + th * 0.3, k * tw * 0.5, y + th * 0.95], tick);
    y += th;
  }
  pen.fill([-w * 0.035, y, w * 0.035, y, 0, h], tone);
}

defKit({
  id: 'spire',
  group: 'sky',
  w: 1.6,
  h: 3.4,
  draw(pen) {
    spire(pen, 0.8, 3.2);
  },
});

/** Pale vertical columns of light in the far city. */
export function lightColumns(pen: Pen, x0: number, x1: number, y0: number, h: number, seed: number): void {
  const rnd = rng(seed);
  const n = Math.round((x1 - x0) / 0.9);
  for (let i = 0; i < n; i++) {
    const x = x0 + ((i + rnd()) / n) * (x1 - x0);
    const w = 0.05 + rnd() * 0.08;
    pen.grad(rect(x, y0, x + w, y0 + h * (0.5 + rnd() * 0.5)), R.cloud, R.sky1, 0, y0, 0, y0 + h);
  }
}

defKit({
  id: 'light-columns',
  group: 'sky',
  w: 3,
  h: 2.4,
  draw(pen) {
    lightColumns(pen, -1.3, 1.3, 0.1, 2.1, 7);
  },
});

defKit({
  id: 'moon-crescent',
  group: 'sky',
  w: 1.4,
  h: 1.4,
  draw(pen) {
    pen.fill([...arc(0, 0.7, 0.45, -Math.PI * 0.5, Math.PI * 0.5, 16), ...arc(-0.18, 0.7, 0.48, Math.PI * 0.38, -Math.PI * 0.38, 14)], R.cloud);
  },
});

defKit({
  id: 'moon-full',
  group: 'sky',
  w: 1.6,
  h: 1.6,
  draw(pen) {
    pen.fill(circle(0, 0.8, 0.62, 30), R.far2);
    pen.radial(0, 0.8, 0.5, R.snow0, R.cloud);
  },
});

/** A scalloped cloud: a flat base with a row of half-round bumps. */
export function scallopCloud(pen: Pen, w: number, h: number, seed: number, tone: Tone = R.cloud): void {
  const rnd = rng(seed);
  const pts: number[] = [-w / 2, 0];
  let x = -w / 2;
  while (x < w / 2 - 0.05) {
    const r = Math.min(w / 2 - x, (0.14 + rnd() * 0.2) * w * 0.5);
    const mid = 1 - Math.abs((x + r) / (w / 2));
    pts.push(...arc(x + r, 0, r, Math.PI, 0, 8, h * (0.35 + 0.65 * mid) * (0.7 + rnd() * 0.3)));
    x += r * 2;
  }
  pts.push(w / 2, 0);
  pen.fill(pts, tone);
}

defKit({
  id: 'cloud-scallop',
  group: 'sky',
  w: 3,
  h: 1.2,
  draw(pen) {
    pen.push(0, 0.3);
    scallopCloud(pen, 2.5, 0.6, 3);
    pen.pop();
  },
});

defKit({
  id: 'cloud-soft',
  group: 'sky',
  w: 3,
  h: 1.2,
  draw(pen) {
    pen.grad(ellipse(0, 0.55, 1.3, 0.3, 26), R.sky1, R.cloud, 0, 0.25, 0, 0.85);
    pen.grad(ellipse(0.5, 0.75, 0.7, 0.2, 20), R.sky1, R.cloud, 0, 0.55, 0, 0.95);
  },
});

/** A neighbouring house: a brick-red block with dark windows, a warm mass against the sky. */
export function neighbour(pen: Pen, w: number, h: number, seed: number, lit = 0.25): void {
  const rnd = rng(seed);
  pen.shape(rect(-w / 2, 0, w / 2, h), R.nb0);
  pen.shape(rect(-w / 2 - 0.08, h, w / 2 + 0.08, h + 0.22), R.nb1);
  const cols = Math.max(2, Math.round(w / 1.3));
  const rows = Math.max(1, Math.floor(h / 3.6));
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const x = -w / 2 + ((c + 0.5) / cols) * w;
      const y = 1.2 + r * 3.6;
      if (y + 2 > h) continue;
      const on = rnd() < lit;
      pen.fill(rect(x - 0.36, y - 0.07, x + 0.36, y + 2.07), R.nb1);
      if (on) {
        pen.grad(rect(x - 0.3, y + 1, x + 0.3, y + 2), R.pane1, R.pane0, 0, y + 1, 0, y + 2);
        pen.grad(rect(x - 0.3, y, x + 0.3, y + 1), R.pane2, R.pane1, 0, y, 0, y + 1);
      } else pen.fill(rect(x - 0.3, y, x + 0.3, y + 2), R.unlit);
      pen.fill(rect(x - 0.03, y, x + 0.03, y + 2), R.nb1);
      pen.fill(rect(x - 0.3, y + 0.97, x + 0.3, y + 1.03), R.nb1);
      pen.fill(rect(x - 0.44, y - 0.16, x + 0.44, y - 0.07), R.nb1);
    }
  // brick courses
  for (let i = 0; i < Math.round(h * 1.4); i++) {
    const y = 0.3 + rnd() * (h - 0.5);
    const x = -w / 2 + 0.1 + rnd() * (w - 0.7);
    pen.line([x, y, x + 0.25 + rnd() * 0.35, y], false, 1, R.nb1);
  }
}

defKit({
  id: 'neighbour',
  group: 'sky',
  w: 3,
  h: 5,
  draw(pen) {
    neighbour(pen, 2.6, 4.6, 3, 0.4);
  },
});
