// Moss. It grows wherever the vine can hold and nowhere else, so a player learns to read it:
// green cushions along an edge mean the edge will carry you.

import { leaf } from '../locks.ts';
import { ROLE as R, type Tone } from '../palette.ts';
import { circle, rng, smooth, type Pen } from '../pen.ts';
import { hold } from './house.ts';
import { defKit } from './index.ts';

export interface MossOpts {
  seed: number;
  /** Share of the edge that is covered, 0..1. */
  cover?: number;
  size?: number;
  /** Small leaves and flowers standing up out of it, 0..1. */
  sprout?: number;
}

/** Cushions of moss along an edge from a to b; (nx, ny) points into the open air. */
export function moss(pen: Pen, ax: number, ay: number, bx: number, by: number, nx: number, ny: number, o: MossOpts): void {
  const rnd = rng(o.seed * 7681 + 11);
  const len = Math.hypot(bx - ax, by - ay);
  const tx = (bx - ax) / len;
  const ty = (by - ay) / len;
  const cover = o.cover ?? 0.6;
  const size = o.size ?? 1;
  const top = ny > 0.5;
  const at = (s: number, h: number): [number, number] => [ax + tx * s + nx * h, ay + ty * s + ny * h];
  let s = rnd() * 0.12;
  while (s < len - 0.05) {
    const w = Math.min(len - s, (0.13 + rnd() * rnd() * 0.42) * size);
    if (w < 0.06) break;
    if (rnd() < cover) {
      const bumps = Math.max(2, Math.round(w / (0.075 * size)));
      const p: number[] = [...at(s, -0.012)];
      const crest: [number, number, number][] = [];
      for (let i = 0; i < bumps; i++) {
        const u = (i + 0.5) / bumps;
        const h = (0.028 + 0.05 * Math.sin(Math.PI * u) + rnd() * 0.02) * size;
        crest.push([s + w * u, h, (w / bumps) * 0.5]);
        p.push(...at(s + (w * (i + 0.12)) / bumps, h * 0.62), ...at(s + w * u, h), ...at(s + (w * (i + 0.88)) / bumps, h * 0.62));
      }
      p.push(...at(s + w, -0.012));
      // on top of a ledge it spills over the lip in tongues
      const under = top ? 0.05 : 0.02;
      for (let i = bumps - 1; i >= 0; i--) {
        const u = (i + 0.5) / bumps;
        p.push(...at(s + (w * (i + 0.9)) / bumps, -under * 0.5), ...at(s + w * u, -under * (0.8 + rnd() * 0.9) * size), ...at(s + (w * (i + 0.1)) / bumps, -under * 0.5));
      }
      const q = smooth(p, true, 2);
      pen.fill(q, R.moss0).line(q, true, 0.95);
      for (const [cs, h, r] of crest) {
        const c = at(cs + r * 0.1, h * 0.52);
        pen.fill(circle(c[0], c[1], Math.min(r * 0.78, h * 0.5), 7), R.moss1);
      }
      if (rnd() < (o.sprout ?? 0.4)) {
        const k = 1 + Math.floor(rnd() * 3);
        for (let i = 0; i < k; i++) {
          const u = s + w * (0.25 + rnd() * 0.5);
          const f = at(u, 0.03);
          const dir = Math.atan2(ny + (top ? 0 : 0.7), nx) + (rnd() - 0.5) * 1.5;
          pen.anim(f[0], f[1], 0.5, rnd());
          leaf(pen, f[0], f[1], (0.09 + rnd() * 0.08) * size, dir, (rnd() < 0.5 ? R.moss1 : R.moss0) as Tone, 0.52, 0.9, false);
          pen.still();
        }
      }
    }
    s += w + (0.02 + rnd() * 0.2 * (1.25 - cover)) * size;
  }
}

defKit({
  id: 'moss',
  group: 'foliage',
  w: 3,
  h: 1.2,
  draw(pen) {
    hold(pen, -1.3, 0.3, 1.3, 0.6);
    moss(pen, -1.3, 0.6, 1.3, 0.6, 0, 1, { seed: 3, cover: 0.75 });
    moss(pen, 1.3, 0.3, 1.3, 0.6, 1, 0, { seed: 5, cover: 0.6 });
  },
});
