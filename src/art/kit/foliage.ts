// Foliage kit pieces, all grown from the lock.
import { rose, scroll } from '../curl.ts';
import { drawLock, ivy, leaf, mass, puff, softInk, sprig } from '../locks.ts';
import { ROLE as R, type Tone } from '../palette.ts';
import { edges, rng, smooth, type Pen, type Pts } from '../pen.ts';
import { ember } from './light.ts';
import { defKit } from './index.ts';

defKit({ id: 'lock', group: 'foliage', w: 3, h: 1.6, draw: (pen) => [0, 1, 2].forEach((i) => drawLock(pen, -0.9 + i * 0.9, 0.1, 1.3, 1.57, i % 2 ? -1 : 1, [R.leaf1, R.leaf2, R.leaf3][i], { bend: 0.3 + i * 0.3, curl: 0.5 + i * 0.3, hairs: 4 })) });
defKit({ id: 'puff', group: 'foliage', w: 2.8, h: 2.2, draw: (pen) => puff(pen, 0, 1.1, 1.2, 1, { seed: 3, sprigs: 0.6, sway: 0.4, lit: true }) });
defKit({ id: 'crown', group: 'foliage', w: 4.6, h: 3.4, draw: (pen) => mass(pen, 0, 1.7, 4.4, 3.2, { seed: 9, size: 0.95, sprigs: 0.5, sway: 0.4, lit: true }) });
defKit({ id: 'leaf', group: 'foliage', w: 1.6, h: 1.3, draw: (pen) => (leaf(pen, -0.3, 0.1, 1.1, 1.75, R.leaf2), leaf(pen, 0.3, 0.1, 0.9, 1.2, R.leaf3)) });
defKit({ id: 'sprig', group: 'foliage', w: 1.6, h: 1.6, draw: (pen) => sprig(pen, 0, 0.1, 1.3, 1.57, R.leaf3, 3, 4) });
defKit({ id: 'ivy', group: 'foliage', w: 1.4, h: 2.6, draw: (pen) => ivy(pen, [0.1, 2.5, -0.1, 1.7, 0.15, 0.9, 0, 0.1], 0.6, { seed: 2 }) });

/** Tall grass: blades that bow over, some into hooks. */
export function grass(pen: Pen, x0: number, x1: number, y: number, h: number, seed: number, tones: Tone[] = [R.leaf1, R.leaf2, R.leaf3]): void {
  const rnd = rng(seed * 41 + 2);
  const n = Math.round((x1 - x0) / 0.075);
  for (let i = 0; i < n; i++) {
    const x = x0 + (i / n) * (x1 - x0) + rnd() * 0.05;
    const l = h * (0.5 + rnd() * 0.6);
    const d = Math.PI / 2 + (rnd() - 0.5) * 0.7;
    pen.anim(x, y, 0.55, rnd(), 1);
    drawLock(pen, x, y - 0.03, l, d, d < Math.PI / 2 ? 1 : -1, tones[Math.floor(rnd() * tones.length)], { hairs: 0, fat: 0.13, curl: rnd() < 0.3 ? 0.6 : 0.2, bend: 0.4 });
  }
  pen.still();
}
defKit({ id: 'grass', group: 'foliage', w: 2.4, h: 1, draw: (pen) => grass(pen, -1, 1, 0.05, 0.75, 3) });

/** A clipped hedge whose top breaks like a wave. */
export function hedge(pen: Pen, x0: number, x1: number, y: number, h: number, seed: number, o: { lit?: boolean; part?: boolean; tones?: Tone[]; lock?: number; hairs?: number } = {}): void {
  const rnd = rng(seed * 59 + 4);
  const n = Math.max(2, Math.round((x1 - x0) / (h * 0.62)));
  const order = Array.from({ length: n }, (_, i) => i).sort(() => rnd() - 0.5);
  for (const i of order) {
    const x = x0 + ((i + 0.5) / n) * (x1 - x0);
    puff(pen, x, y + h * (0.46 + rnd() * 0.12), h * (0.5 + rnd() * 0.12), h * (0.46 + rnd() * 0.12), { seed: seed * 13 + i, lock: h * (o.lock ?? 0.36), hairs: o.hairs, sprigs: 0.35, sway: 0.35, lit: o.lit ?? true, part: o.part, tones: o.tones });
  }
}
defKit({ id: 'hedge', group: 'foliage', w: 3.2, h: 1.3, draw: (pen) => hedge(pen, -1.4, 1.4, 0.05, 1, 5) });

/** A tall columnar tree. */
defKit({
  id: 'poplar',
  group: 'foliage',
  w: 1.6,
  h: 4.6,
  draw(pen) {
    pen.shape([-0.07, 0, 0.07, 0, 0.05, 1, -0.05, 1], R.warm1);
    for (let i = 6; i >= 0; i--) {
      const u = i / 6;
      puff(pen, 0, 0.9 + u * 3.1, 0.3 + 0.32 * Math.sin(Math.PI * Math.min(1, (1 - u) * 0.8 + 0.2)), 0.44, { seed: 40 + i, lock: 0.36, sprigs: 0.2, shade: 0.6 - (1 - u) * 1.1, sway: 0.3, lit: true });
    }
  },
});

/** A limb with grain lines, and a lit upper edge drawn as crescents. */
export function limb(pen: Pen, path: Pts, w0: number, w1: number, tone: Tone, seed = 1, light: Tone = R.trim1): void {
  const pts = smooth(path, false, 6);
  const wd = (u: number) => w0 + (w1 - w0) * Math.pow(u, 0.85);
  const e = edges(pts, wd);
  pen.strip(e.left, e.right, tone);
  const n = pts.length / 2;
  const rnd = rng(seed * 151 + 1);
  // the side facing up catches the light
  const up = pts[pts.length - 2] >= pts[0] ? 1 : -1;
  const hi = edges(pts, (u) => wd(u) * 0.86);
  const lo = edges(pts, (u) => wd(u) * 0.5);
  const A = up > 0 ? hi.left : hi.right;
  const B = up > 0 ? lo.left : lo.right;
  for (let i = 1; i < n - 5; i += 6) {
    const p: number[] = [];
    for (let k = 0; k <= 4; k++) p.push(A[(i + k) * 2], A[(i + k) * 2 + 1]);
    const m = i + 2;
    p.push(B[m * 2], B[m * 2 + 1]);
    pen.fill(p, light);
  }
  for (let k = 0; k < 3; k++) {
    const f = -0.4 + k * 0.4;
    const g = edges(pts, (u) => wd(u) * Math.abs(f));
    const s = f < 0 ? g.right : g.left;
    const a = Math.floor(rnd() * n * 0.3);
    pen.line(s.slice(a * 2, Math.floor(n * (0.6 + rnd() * 0.35)) * 2), false, 0.8, softInk(tone, 0.35));
  }
  const back: number[] = [];
  for (let i = e.right.length - 2; i >= 0; i -= 2) back.push(e.right[i], e.right[i + 1]);
  pen.line([...e.left, ...back], false, 1.1);
}

defKit({
  id: 'bare-tree',
  group: 'foliage',
  w: 3,
  h: 3.6,
  draw(pen) {
    const rnd = rng(6);
    const grow = (x: number, y: number, a: number, l: number, w: number, d: number): void => {
      const b = a + (rnd() - 0.5) * 0.5;
      const mx = x + Math.cos(a) * l * 0.5;
      const my = y + Math.sin(a) * l * 0.5;
      const ex = mx + Math.cos(b) * l * 0.5;
      const ey = my + Math.sin(b) * l * 0.5;
      if (d > 0) {
        grow(ex, ey, b + 0.35 + rnd() * 0.3, l * 0.72, w * 0.6, d - 1);
        grow(ex, ey, b - 0.4 - rnd() * 0.3, l * 0.72, w * 0.6, d - 1);
      } else pen.line(scroll(ex, ey, b, 0.22, rnd() < 0.5 ? 1 : -1, 1), false, 1.2);
      limb(pen, [x, y, mx, my, ex, ey], w, w * 0.62, R.trim0, d);
    };
    grow(0, 0, 1.6, 1.15, 0.2, 3);
  },
});

/** A braided trunk: strands of brown, red, gold and grey that cross and re-cross. */
export function braid(pen: Pen, x: number, y0: number, y1: number, w: number, tones: Tone[] = [R.trim0, R.warm0, R.trim1, R.warm1, R.trim0], turns = 0): void {
  const h = y1 - y0;
  const k = turns || h * 0.32;
  const strands = tones.length;
  const n = Math.round(h * 9);
  const at = (s: number, t: number) => {
    const flare = 1 + 1.1 * Math.pow(1 - t, 6);
    return Math.sin(t * Math.PI * k + (s / strands) * Math.PI * 2) * w * 0.34 * flare;
  };
  const depth = (s: number, t: number) => Math.cos(t * Math.PI * k + (s / strands) * Math.PI * 2);
  // short overlapping lengths, drawn back to front
  const parts: { s: number; i: number; z: number }[] = [];
  const step = 5;
  for (let s = 0; s < strands; s++) for (let i = 0; i < n; i += step) parts.push({ s, i, z: depth(s, (i + step / 2) / n) });
  parts.sort((a, b) => a.z - b.z);
  for (const p of parts) {
    const c: number[] = [];
    for (let i = p.i - 1; i <= p.i + step + 1; i++) {
      const t = Math.max(0, Math.min(1, i / n));
      c.push(x + at(p.s, t), y0 + t * h);
    }
    const e = edges(c, w * 0.42);
    pen.strip(e.left, e.right, tones[p.s]);
    pen.line(e.left, false, 1.05).line(e.right, false, 1.05);
    const g = edges(c, w * 0.16);
    pen.line(g.left, false, 0.8, softInk(tones[p.s], 0.4)).line(g.right, false, 0.8, softInk(tones[p.s], 0.4));
  }
}
defKit({ id: 'braided-trunk', group: 'foliage', w: 1.6, h: 3.6, draw: (pen) => braid(pen, 0, 0, 3.4, 0.7) });

/** Hanging gold strands. */
export function strands(pen: Pen, x0: number, x1: number, y: number, h: number, seed: number, tone: Tone = R.leaf3): void {
  const rnd = rng(seed * 17 + 5);
  const n = Math.max(2, Math.round((x1 - x0) / 0.22));
  for (let i = 0; i < n; i++) {
    const x = x0 + ((i + rnd() * 0.6) / n) * (x1 - x0);
    const l = h * (0.35 + rnd() * 0.65);
    const b = (rnd() - 0.5) * 0.16;
    pen.anim(x, y, 0.8, rnd(), 1);
    const p = smooth([x, y, x + b, y - l * 0.5, x, y - l], false, 5);
    pen.line(p, false, 1);
    const m = Math.round(l / 0.15);
    for (let k = 1; k <= m; k++) {
      const q = Math.min(p.length / 2 - 1, Math.round((k / m) * (p.length / 2 - 1)));
      leaf(pen, p[q * 2], p[q * 2 + 1], 0.15, -Math.PI / 2 + (k % 2 ? 0.7 : -0.7), tone, 0.44, 1, false);
    }
  }
  pen.still();
}
defKit({ id: 'strands', group: 'foliage', w: 2.2, h: 2.2, draw: (pen) => strands(pen, -0.9, 0.9, 2.1, 1.9, 3, R.lit2) });

defKit({ id: 'rose', group: 'foliage', w: 1.8, h: 1.2, draw: (pen) => (rose(pen, -0.4, 0.6, 0.4, R.bloom0, [R.bloom0, R.snow0, 0.45], 1), rose(pen, 0.5, 0.5, 0.26, R.bloom1, [R.bloom1, R.snow0, 0.5], 2)) });

/** A big fan of blade leaves, for the foreground. */
export function blades(pen: Pen, x: number, y: number, l: number, n: number, dir: number, spread: number, tone: Tone, seed = 1): void {
  const rnd = rng(seed * 71 + 3);
  for (let i = 0; i < n; i++) {
    const f = n === 1 ? 0 : i / (n - 1) - 0.5;
    const d = dir + f * spread + (rnd() - 0.5) * 0.12;
    drawLock(pen, x, y, l * (0.75 + rnd() * 0.4), d, f < 0 ? 1 : -1, tone, { hairs: 3, fat: 0.17, curl: 0.16 + rnd() * 0.18, bend: 0.5 });
  }
}
defKit({ id: 'blades', group: 'foliage', w: 3, h: 2, draw: (pen) => blades(pen, 0, 0, 1.6, 9, 1.57, 2.2, R.leaf1, 2) });

/** Tree in a light: string lights wound round a braided trunk. */
defKit({
  id: 'lit-trunk',
  group: 'foliage',
  w: 1.6,
  h: 3.6,
  draw(pen) {
    braid(pen, 0, 0, 3.4, 0.7);
    for (let i = 0; i < 16; i++) ember(pen, Math.sin(i * 1.1) * 0.34, 0.2 + i * 0.2, 0.035);
  },
});

/** Creeping root of scrolls, for engraving. */
defKit({ id: 'rinceau', group: 'foliage', w: 3.4, h: 1.2, draw: (pen) => rinceau(pen, [-1.5, 0.55, -0.7, 0.75, 0, 0.45, 0.8, 0.7, 1.5, 0.5], 0.42, R.trim1, 3) });

/** The wandering stem with scrolls thrown off either side: the dried trail's pattern. */
export function rinceau(pen: Pen, path: Pts, size: number, tone: Tone, seed = 1): void {
  const p = smooth(path, false, 8);
  const n = p.length / 2;
  pen.line(p, false, 1.8, tone);
  const step = 6;
  for (let i = 2, k = 0; i < n - 2; i += step, k++) {
    const a = Math.atan2(p[i * 2 + 3] - p[i * 2 + 1], p[i * 2 + 2] - p[i * 2]);
    const side = (k + seed) % 2 ? 1 : -1;
    pen.line(scroll(p[i * 2], p[i * 2 + 1], a + side * 0.45, size, side, 1.35), false, 1.4, tone);
  }
}
