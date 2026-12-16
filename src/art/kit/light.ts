// The light kit: sparkles, sun, contact glow and signs of light. Lineless throughout.
import { ROLE as R, type Tone } from '../palette.ts';
import { circle, rect, type Pen } from '../pen.ts';
import { defKit } from './index.ts';

/** A four-point star. */
export function sparkle(pen: Pen, x: number, y: number, r: number, tone: Tone = R.white, thin = 0.12): void {
  const t = r * thin;
  pen.fill([x, y + r, x + t, y + t, x + r, y, x + t, y - t, x, y - r, x - t, y - t, x - r, y, x - t, y + t], tone);
}

defKit({
  id: 'sparkles',
  group: 'light',
  w: 2,
  h: 1.2,
  draw(pen) {
    sparkle(pen, -0.5, 0.7, 0.26);
    sparkle(pen, 0.1, 0.4, 0.14);
    // orange dots with soft halos, and a few purple dots
    for (const [x, y] of [
      [0.5, 0.8],
      [0.75, 0.45],
    ]) {
      pen.alpha(0.35).fill(circle(x, y, 0.13, 16), R.lit).alpha(1);
      pen.fill(circle(x, y, 0.05, 10), R.lit);
    }
    pen.fill(circle(-0.1, 0.9, 0.035, 8), R.third);
    pen.fill(circle(0.35, 0.25, 0.03, 8), R.third);
  },
});

/** Diagonal shafts of sun, for the end only. Drawn in a (w, h) box from the top-right. */
export function sunShafts(pen: Pen, w: number, h: number, n = 5, alpha = 0.22): void {
  pen.alpha(alpha);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.3) / n;
    const x = w * (0.2 + u * 0.9);
    const wd = w * (0.05 + 0.05 * ((i * 7) % 3));
    pen.fill([x, h, x + wd, h, x + wd - h * 0.55, 0, x - h * 0.55, 0], R.halo);
  }
  pen.alpha(1);
}

defKit({
  id: 'sun-shafts',
  group: 'light',
  w: 3,
  h: 2.6,
  draw(pen) {
    pen.push(-1.4, 0.1);
    sunShafts(pen, 2.4, 2.4, 4, 0.4);
    pen.pop();
  },
});

/** Rainbow lens flare: a row of translucent discs along a line. */
export function lensFlare(pen: Pen, x0: number, y0: number, x1: number, y1: number, s = 1): void {
  const tones: Tone[] = [R.red, R.lit, R.fig1, R.water1, R.third];
  tones.forEach((t, i) => {
    const u = (i + 1) / (tones.length + 0.5);
    pen.alpha(0.2).fill(circle(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, s * (0.12 + 0.07 * ((i * 3) % 4)), 18), t);
  });
  pen.alpha(1);
}

defKit({
  id: 'lens-flare',
  group: 'light',
  w: 3,
  h: 1.6,
  draw(pen) {
    lensFlare(pen, -1.2, 1.3, 1.2, 0.2, 1.4);
  },
});

/** Contact glow: a thin saturated red line where a lit wall meets wet ground or snow. */
export function contactGlow(pen: Pen, x0: number, x1: number, y: number): void {
  pen.fill(rect(x0, y - 0.022, x1, y + 0.022), R.red);
}

defKit({
  id: 'contact-glow',
  group: 'light',
  w: 3,
  h: 1,
  draw(pen) {
    pen.fill(rect(-1.3, 0.4, 1.3, 0.9), R.wall2);
    pen.fill(rect(-1.3, 0.1, 1.3, 0.4), R.ground0);
    contactGlow(pen, -1.3, 1.3, 0.4);
  },
});

/** Weather samples for the gallery: the live weather is drawn in screen space. */
defKit({
  id: 'weather',
  group: 'light',
  w: 4.2,
  h: 1.8,
  draw(pen) {
    // still rain, wind-driven rain, snow, wind leaves, mist
    for (let i = 0; i < 6; i++) pen.fill(rect(-1.9 + i * 0.11, 0.3 + (i % 3) * 0.25, -1.9 + i * 0.11 + 0.012, 0.75 + (i % 3) * 0.25), R.white);
    for (let i = 0; i < 6; i++) {
      const x = -1.05 + i * 0.12;
      const y = 0.4 + (i % 3) * 0.3;
      pen.fill([x, y, x + 0.014, y, x + 0.074, y + 0.17, x + 0.06, y + 0.17], R.white);
    }
    for (let i = 0; i < 5; i++) {
      const x = -0.2 + (i % 3) * 0.2;
      const y = 0.4 + i * 0.22;
      pen.alpha(0.3).fill(circle(x, y, 0.07, 12), R.white).alpha(1);
      pen.fill(circle(x, y, 0.03, 8), R.white);
    }
    for (let i = 0; i < 3; i++) {
      const x = 0.7 + i * 0.25;
      const y = 0.5 + i * 0.3;
      pen.fill([x - 0.1, y, x, y + 0.05, x + 0.1, y, x, y + 0.02], R.fig0);
    }
    for (let i = 0; i < 3; i++) {
      const pts: number[] = [];
      for (let k = 0; k <= 12; k++) pts.push(1.3 + k * 0.05, 0.5 + i * 0.3 + Math.sin(k * 0.9 + i) * 0.035);
      const back: number[] = [];
      for (let k = 12; k >= 0; k--) back.push(1.3 + k * 0.05, 0.53 + i * 0.3 + Math.sin(k * 0.9 + i) * 0.035);
      pen.alpha(0.4).fill([...pts, ...back], R.cloud).alpha(1);
    }
  },
});
