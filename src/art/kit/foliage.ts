// Foliage kit pieces.
import { drawCurl, drawRose } from '../curl.ts';
import { drawLance, foliageMass, waveRow } from '../foliage.ts';
import { ROLE as R } from '../palette.ts';
import { rng } from '../pen.ts';
import { defKit } from './index.ts';

defKit({
  id: 'curl',
  group: 'foliage',
  w: 2.6,
  h: 1.3,
  draw(pen) {
    drawCurl(pen, -0.8, 0.6, 0.5, 0, 1, R.leaf2, { turns: 0.8, inner: 1, taper: 0.3 });
    drawCurl(pen, 0.05, 0.6, 0.5, 0, 1, R.leaf3, { turns: 1, inner: 2 });
    drawCurl(pen, 0.9, 0.6, 0.5, 0, -1, R.leaf1, { turns: 1.25, inner: 1, taper: 0.9 });
  },
});

defKit({
  id: 'lobe-mass',
  group: 'foliage',
  w: 3,
  h: 2.4,
  sample: { seed: 11, w: 2.6, h: 2, lobe: 0.28 },
  draw(pen, o) {
    foliageMass(pen, 0, o.h / 2 + 0.2, { seed: o.seed, w: o.w, h: o.h, lobe: o.lobe, sway: o.sway ?? 0.5, lit: true, tones: o.tones });
  },
});

defKit({
  id: 'lance-leaf',
  group: 'foliage',
  w: 1.2,
  h: 1.4,
  draw(pen) {
    drawLance(pen, -0.3, 0.1, 1.1, 0.15, R.leaf2, 0.3);
    drawLance(pen, 0.2, 0.1, 0.8, -0.5, R.leaf3, 0.22);
  },
});

function spray(points: number) {
  return (pen: import('../pen.ts').Pen) => {
    pen.line([0, 0, 0, 0.55]);
    for (let i = 0; i < points; i++) {
      const a = ((i + 0.5) / points - 0.5) * Math.PI * 1.5;
      drawLance(pen, 0, 0.55, 0.62 - Math.abs(a) * 0.08, a, i % 2 ? R.leaf2 : R.leaf3, 0.16);
    }
  };
}

defKit({ id: 'leaf-spray-6', group: 'foliage', w: 1.5, h: 1.4, draw: spray(6) });
defKit({ id: 'leaf-spray-8', group: 'foliage', w: 1.5, h: 1.4, draw: spray(8) });

defKit({
  id: 'grass',
  group: 'foliage',
  w: 2,
  h: 0.9,
  sample: { w: 1.7, seed: 3 },
  draw(pen, o) {
    const rnd = rng(o.seed);
    const n = Math.round(o.w * 9);
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1) - 0.5) * o.w + (rnd() - 0.5) * 0.06;
      const h = 0.3 + rnd() * 0.45;
      const lean = (rnd() - 0.5) * 0.5;
      pen.anim(x, 0, 0.6, rnd());
      pen.shape([x - 0.035, 0, x + 0.035, 0, x + lean * h * 0.6 + 0.012, h * 0.7, x + lean * h, h], rnd() > 0.5 ? R.leaf2 : R.leaf3);
    }
    pen.still();
  },
});

defKit({
  id: 'columnar-tree',
  group: 'foliage',
  w: 1.6,
  h: 4.4,
  sample: { h: 4, w: 1.1, seed: 5 },
  draw(pen, o) {
    pen.shape([-0.07, 0, 0.07, 0, 0.05, o.h * 0.3, -0.05, o.h * 0.3], R.wall0);
    foliageMass(pen, 0, o.h * 0.58, { seed: o.seed, w: o.w, h: o.h * 0.84, lobe: 0.2, form: 'column', sway: 0.35, leaves: 0.5 });
  },
});

/** A limb as a tapered ribbon with crescent highlights on its upper side. */
function limb(pen: import('../pen.ts').Pen, x0: number, y0: number, x1: number, y1: number, w0: number, w1: number, tone: number): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const d = Math.hypot(dx, dy) || 1;
  const nx = -dy / d;
  const ny = dx / d;
  pen.shape([x0 - nx * w0, y0 - ny * w0, x1 - nx * w1, y1 - ny * w1, x1 + nx * w1, y1 + ny * w1, x0 + nx * w0, y0 + ny * w0], tone);
  // crescents on the side that faces up
  const up = ny > 0 ? 1 : -1;
  const n = Math.max(1, Math.floor(d / 0.32));
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const w = w0 + (w1 - w0) * t;
    const cx = x0 + dx * t + nx * up * w * 0.45;
    const cy = y0 + dy * t + ny * up * w * 0.45;
    const l = Math.min(0.11, d / n / 2.6);
    pen.fill(
      [cx - (dx / d) * l, cy - (dy / d) * l, cx + nx * up * w * 0.42, cy + ny * up * w * 0.42, cx + (dx / d) * l, cy + (dy / d) * l, cx + nx * up * w * 0.12, cy + ny * up * w * 0.12],
      R.trim1,
    );
  }
}

defKit({
  id: 'bare-tree',
  group: 'foliage',
  w: 3,
  h: 4,
  sample: { h: 3.6, seed: 2 },
  draw(pen, o) {
    const rnd = rng(o.seed);
    const grow = (x: number, y: number, a: number, len: number, w: number, depth: number) => {
      const x1 = x + Math.cos(a) * len;
      const y1 = y + Math.sin(a) * len;
      limb(pen, x, y, x1, y1, w, w * 0.62, R.trim0);
      if (depth <= 0) return;
      const spread = 0.42 + rnd() * 0.3;
      grow(x1, y1, a + spread, len * (0.66 + rnd() * 0.1), w * 0.62, depth - 1);
      grow(x1, y1, a - spread * (0.7 + rnd() * 0.5), len * (0.66 + rnd() * 0.1), w * 0.62, depth - 1);
    };
    grow(0, 0, Math.PI / 2, o.h * 0.36, 0.13, 3);
  },
});

defKit({
  id: 'braided-trunk',
  group: 'foliage',
  w: 1.2,
  h: 3.2,
  sample: { h: 3, w: 0.55 },
  draw(pen, o) {
    // strands striped brown, red, gold and grey, crossing like a plait
    const tones = [R.warm1, R.red, R.lit, R.far2, R.warm0];
    const strands = 5;
    const n = 26;
    pen.shape([-o.w / 2, 0, o.w / 2, 0, o.w * 0.4, o.h, -o.w * 0.4, o.h], R.warm1);
    for (let s = 0; s < strands; s++) {
      const left: number[] = [];
      const right: number[] = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const wd = o.w * (0.5 - 0.1 * t);
        const ph = t * Math.PI * 3.2 + (s / strands) * Math.PI * 2;
        const c = Math.sin(ph) * wd * 0.72;
        const hw = wd * 0.17 * (0.6 + 0.4 * Math.abs(Math.cos(ph)));
        left.push(c - hw, t * o.h);
        right.push(c + hw, t * o.h);
      }
      const back: number[] = [];
      for (let i = right.length - 2; i >= 0; i -= 2) back.push(right[i], right[i + 1]);
      pen.shape([...left, ...back], tones[s % tones.length]);
    }
  },
});

defKit({
  id: 'gold-strands',
  group: 'foliage',
  w: 2,
  h: 2.2,
  sample: { w: 1.6, h: 1.9, seed: 9 },
  draw(pen, o) {
    const rnd = rng(o.seed);
    const n = Math.round(o.w * 7);
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1) - 0.5) * o.w;
      const len = o.h * (0.45 + rnd() * 0.55);
      pen.anim(x, o.h, 0.9, rnd(), 1);
      const pts: number[] = [];
      for (let k = 0; k <= 8; k++) {
        const t = k / 8;
        pts.push(x + Math.sin(t * 3 + i) * 0.035, o.h - t * len);
      }
      pen.line(pts, false, 1, R.lit);
      for (let k = 2; k <= 8; k += 2) {
        const t = k / 8;
        drawLance(pen, x + Math.sin(t * 3 + i) * 0.035, o.h - t * len, 0.14, Math.PI + (k % 4 ? 0.7 : -0.7), R.lit, 0.06);
      }
    }
    pen.still();
  },
});

defKit({
  id: 'wave-hedge',
  group: 'foliage',
  w: 3.2,
  h: 1.3,
  sample: { w: 2.8, h: 0.9, seed: 21 },
  draw(pen, o) {
    foliageMass(pen, 0, o.h / 2 + 0.05, { seed: o.seed, w: o.w, h: o.h, lobe: 0.2, form: 'hedge', sway: 0.3, leaves: 0.3 });
    // wave crests along the top
    const n = Math.round(o.w / 0.42);
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1) - 0.5) * (o.w - 0.4);
      drawCurl(pen, x, o.h * 0.9, 0.2, -0.3, 1, R.leaf3, { turns: 0.9, inner: 1 });
    }
  },
});

defKit({
  id: 'far-trees',
  group: 'foliage',
  w: 3.2,
  h: 1.4,
  sample: { w: 3, seed: 4 },
  draw(pen, o) {
    waveRow(pen, -o.w / 2, o.w / 2, 0.75, 0.3, R.far1, o.seed, R.far2);
    waveRow(pen, -o.w / 2, o.w / 2, 0.45, 0.26, R.far0, o.seed + 5, R.far1);
  },
});

defKit({
  id: 'flower-box-spill',
  group: 'foliage',
  w: 2.2,
  h: 1.4,
  sample: { w: 1.6, seed: 8, blooms: true },
  draw(pen, o) {
    const rnd = rng(o.seed);
    // trailing strands first, then the box, then the mound on top
    for (let i = 0; i < 5; i++) {
      const x = (rnd() - 0.5) * o.w * 0.9;
      const len = 0.3 + rnd() * 0.5;
      pen.anim(x, 0.6, 0.7, rnd());
      pen.line([x, 0.62, x + 0.03, 0.62 - len * 0.5, x - 0.02, 0.62 - len], false);
      drawCurl(pen, x - 0.02, 0.62 - len, 0.09, Math.PI, rnd() > 0.5 ? 1 : -1, R.leaf3, { inner: 0 });
    }
    pen.still();
    pen.shape([-o.w / 2, 0.4, o.w / 2, 0.4, o.w / 2 - 0.06, 0.66, -o.w / 2 + 0.06, 0.66], R.trim0);
    pen.line([-o.w / 2 + 0.03, 0.53, o.w / 2 - 0.03, 0.53]);
    if (o.empty) return;
    foliageMass(pen, 0, 0.86, { seed: o.seed, w: o.w * 0.95, h: 0.5, lobe: 0.13, form: 'hedge', sway: 0.4, leaves: 1.4 });
    if (o.blooms) {
      for (let i = 0; i < 4; i++) drawRose(pen, (i / 3 - 0.5) * o.w * 0.7, 0.92 + (i % 2) * 0.1, 0.1, R.bloom0, R.third, i);
    }
  },
});

defKit({
  id: 'spiral-rose',
  group: 'foliage',
  w: 1.6,
  h: 1.2,
  draw(pen) {
    drawRose(pen, -0.35, 0.6, 0.34, R.bloom0, R.third, 1);
    drawRose(pen, 0.4, 0.55, 0.22, R.bloom1, R.water0, 2.2);
  },
});

/** A big fan leaf with parallel veins, for the foreground frame. */
export function fanLeaf(pen: import('../pen.ts').Pen, r: number, spread: number, tone: number, veins = 7): void {
  const pts: number[] = [0, 0];
  const n = 14;
  for (let i = 0; i <= n; i++) {
    const a = Math.PI / 2 + (i / n - 0.5) * spread;
    const k = 1 + 0.1 * Math.abs(Math.sin((i / n) * Math.PI * veins));
    pts.push(Math.cos(a) * r * k, Math.sin(a) * r * k);
  }
  pen.shape(pts, tone);
  for (let i = 0; i < veins; i++) {
    const a = Math.PI / 2 + ((i + 0.5) / veins - 0.5) * spread;
    pen.line([Math.cos(a) * r * 0.12, Math.sin(a) * r * 0.12, Math.cos(a) * r * 0.96, Math.sin(a) * r * 0.96]);
  }
}

/** A long blade leaf with parallel veins. Origin at its base, pointing up. */
export function bladeLeaf(pen: import('../pen.ts').Pen, len: number, wid: number, bend: number, tone: number): void {
  const left: number[] = [];
  const right: number[] = [];
  const mid: number[] = [];
  const n = 10;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const cx = bend * t * t;
    const w = wid * Math.sin(Math.PI * Math.pow(t, 0.7)) * 0.5;
    left.push(cx - w, len * t);
    right.push(cx + w, len * t);
    mid.push(cx, len * t);
  }
  const rr: number[] = [];
  for (let i = right.length - 2; i >= 0; i -= 2) rr.push(right[i], right[i + 1]);
  pen.shape([...left, ...rr], tone);
  pen.line(mid);
  const q = (f: number) => {
    const out: number[] = [];
    for (let i = 1; i < n; i++) {
      const t = i / n;
      out.push(bend * t * t + wid * Math.sin(Math.PI * Math.pow(t, 0.7)) * 0.5 * f, len * t);
    }
    return out;
  };
  pen.line(q(0.5));
  pen.line(q(-0.5));
}

defKit({
  id: 'fan-leaf',
  group: 'foliage',
  w: 2,
  h: 1.8,
  draw(pen) {
    pen.push(0, 0.1, 0.15);
    fanLeaf(pen, 1.4, 1.5, R.leaf1);
    pen.pop();
  },
});

defKit({
  id: 'blade-leaf',
  group: 'foliage',
  w: 1.8,
  h: 2,
  draw(pen) {
    pen.push(-0.3, 0.05, 0.2);
    bladeLeaf(pen, 1.8, 0.5, -0.35, R.leaf1);
    pen.pop();
    pen.push(0.3, 0.05, -0.35);
    bladeLeaf(pen, 1.3, 0.4, 0.3, R.leaf2);
    pen.pop();
  },
});
