// The light kit: stars, dots, shafts. Lineless throughout.
import { ROLE as R, type Tone } from '../palette.ts';
import { circle, ellipse, rect, type Pen } from '../pen.ts';
import { defKit } from './index.ts';

/** A four-point star with waisted arms. */
export function sparkle(pen: Pen, x: number, y: number, r: number, tone: Tone = R.white, thin = 0.1): void {
  const p: number[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    p.push(x + Math.cos(a) * r, y + Math.sin(a) * r);
    for (const k of [0.25, 0.5, 0.75]) {
      const b = a + (k * Math.PI) / 2;
      const q = r * (thin + 0.16 * Math.pow(Math.abs(k - 0.5) * 2, 2));
      p.push(x + Math.cos(b) * q, y + Math.sin(b) * q);
    }
  }
  pen.fill(p, tone);
}

/** A warm dot with a soft halo: the small lights that are scattered through every print. */
export function ember(pen: Pen, x: number, y: number, r: number, tone: number = R.lit2, a = 0.55): void {
  pen.glow(x, y, r * 3.6, tone, a);
  pen.fill(circle(x, y, r, 9), R.lit3);
}

defKit({
  id: 'sparkles',
  group: 'light',
  w: 2.4,
  h: 1.4,
  draw(pen) {
    sparkle(pen, -0.7, 0.8, 0.34);
    sparkle(pen, 0, 0.5, 0.18);
    ember(pen, 0.5, 0.95, 0.05);
    ember(pen, 0.9, 0.5, 0.07);
    ember(pen, 0.25, 1.1, 0.035, R.third);
  },
});

/** Contact glow: a thin saturated red line where a lit wall meets wet ground or snow. */
export function contactGlow(pen: Pen, x0: number, x1: number, y: number): void {
  pen.fill(rect(x0, y - 0.022, x1, y + 0.022), R.red);
}

defKit({
  id: 'lamp-pool',
  group: 'light',
  w: 3.2,
  h: 1,
  draw(pen) {
    pen.alpha(0.5).fill(ellipse(0, 0.4, 1.5, 0.26, 30), R.lit2).alpha(1);
    pen.fill(ellipse(0, 0.4, 1.0, 0.16, 30), R.lamp0);
    pen.fill([-0.05, 0.42, 0.05, 0.42, 1.1, 0.2, 0.8, 0.17], R.ground0);
  },
});

defKit({
  id: 'weather',
  group: 'light',
  w: 4,
  h: 1.8,
  draw(pen) {
    for (let i = 0; i < 6; i++) pen.fill(rect(-1.8 + i * 0.12, 0.3 + (i % 3) * 0.25, -1.79 + i * 0.12, 0.8 + (i % 3) * 0.25), R.white);
    for (let i = 0; i < 6; i++) pen.fill([-0.9 + i * 0.13, 0.4 + (i % 3) * 0.3, -0.888 + i * 0.13, 0.4 + (i % 3) * 0.3, -0.82 + i * 0.13, 0.58 + (i % 3) * 0.3, -0.832 + i * 0.13, 0.58 + (i % 3) * 0.3], R.white);
    for (let i = 0; i < 6; i++) {
      pen.glow(0.2 + (i % 3) * 0.22, 0.4 + i * 0.2, 0.1, R.white, 0.5);
      pen.fill(circle(0.2 + (i % 3) * 0.22, 0.4 + i * 0.2, 0.032, 8), R.white);
    }
    for (let i = 0; i < 4; i++) {
      const x = 1.1 + (i % 2) * 0.4;
      const y = 0.45 + i * 0.3;
      pen.fill([x - 0.12, y, x, y + 0.06, x + 0.12, y, x, y + 0.02], R.fig0);
    }
  },
});
