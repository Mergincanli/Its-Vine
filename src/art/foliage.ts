// Foliage is scrollwork: a lumpy mass packed with interlocking curls in two to four flat
// tones, with slim lance leaves poking out at the edge.

import { drawCurl } from './curl.ts';
import { ROLE, type Tone } from './palette.ts';
import { arc, noise2, rng, type Pen, type Pts } from './pen.ts';

export interface MassOpts {
  seed: number;
  w: number;
  h: number;
  /** Mean curl radius. */
  lobe?: number;
  /** Lobe tones, 2 to 4 of them, laid in patches. */
  tones?: Tone[];
  /** Tone of the mass behind the lobes. */
  base?: Tone;
  /** Lance leaves at the edge, per unit of outline. */
  leaves?: number;
  /** Sway amplitude 0..1 (0 = still). */
  sway?: number;
  /** Lobes switch to the lit tone near a light. */
  lit?: boolean;
  /** Lobes move aside for the vine. */
  part?: boolean;
  /** No lines: for far layers. */
  lineless?: boolean;
  /** 'cloud' is roundish, 'column' is tall and narrow, 'hedge' is a wave-crested strip. */
  form?: 'cloud' | 'column' | 'hedge';
  /** Draw only curls whose centre passes this test (for cropping to a frame). */
  keep?: (x: number, y: number) => boolean;
  /** How tightly lobes pack: lower is denser. */
  spacing?: number;
}

interface Disk {
  x: number;
  y: number;
  r: number;
}

function disksFor(o: MassOpts, rnd: () => number): Disk[] {
  const { w, h } = o;
  const out: Disk[] = [];
  const form = o.form ?? 'cloud';
  if (form === 'hedge') {
    const n = Math.max(3, Math.round((w / h) * 1.6));
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      out.push({ x: (u - 0.5) * (w - h * 0.6), y: (rnd() - 0.5) * h * 0.18, r: h * (0.42 + rnd() * 0.14) });
    }
    return out;
  }
  if (form === 'column') {
    const n = Math.max(4, Math.round((h / w) * 2.2));
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      const taper = 0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, u * 1.25 + 0.12));
      out.push({ x: (rnd() - 0.5) * w * 0.12, y: (u - 0.5) * (h - w * 0.5), r: w * 0.5 * taper * (0.85 + rnd() * 0.2) });
    }
    return out;
  }
  const m = Math.min(w, h);
  const n = Math.max(5, Math.min(13, Math.round(5 + (Math.max(w, h) / m - 1) * 5 + rnd() * 2)));
  out.push({ x: 0, y: 0, r: m * 0.4 });
  for (let i = 1; i < n; i++) {
    const a = (i / (n - 1)) * Math.PI * 2 + rnd() * 0.5;
    const rr = 0.3 + rnd() * 0.16;
    out.push({
      x: Math.cos(a) * (w / 2 - m * rr) * (0.75 + rnd() * 0.25),
      y: Math.sin(a) * (h / 2 - m * rr) * (0.75 + rnd() * 0.25),
      r: m * rr,
    });
  }
  return out;
}

function inside(disks: Disk[], x: number, y: number, grow = 0): boolean {
  for (const d of disks) {
    const dx = x - d.x;
    const dy = y - d.y;
    const r = d.r + grow;
    if (r > 0 && dx * dx + dy * dy <= r * r) return true;
  }
  return false;
}

/** The lance leaf: slim, pointed, with a centre vein. Origin at its base, pointing up. */
export function lanceLeaf(len: number, wid: number): { outline: Pts; vein: Pts } {
  const outline: number[] = [];
  const n = 7;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    outline.push(-wid * Math.sin(Math.PI * Math.pow(u, 0.8)) * 0.5, len * u);
  }
  for (let i = n - 1; i > 0; i--) {
    const u = i / n;
    outline.push(wid * Math.sin(Math.PI * Math.pow(u, 0.8)) * 0.5, len * u);
  }
  return { outline, vein: [0, len * 0.06, 0, len * 0.86] };
}

export function drawLance(pen: Pen, x: number, y: number, len: number, rot: number, tone: Tone, wid = len * 0.3, w = 1): void {
  const g = lanceLeaf(len, wid);
  pen.push(x, y, rot);
  pen.shape(g.outline, tone, w);
  pen.line(g.vein, false, w);
  pen.pop();
}

/** Draw a foliage mass centred on (cx, cy). */
export function foliageMass(pen: Pen, cx: number, cy: number, o: MassOpts): void {
  const rnd = rng(o.seed);
  const lobe = o.lobe ?? 0.3;
  const tones = o.tones ?? [ROLE.leaf1, ROLE.leaf2, ROLE.leaf3];
  const base = o.base ?? ROLE.leaf0;
  const disks = disksFor(o, rnd);
  const sway = o.sway ?? 0;
  const keep = o.keep;
  const spacing = o.spacing ?? 0.63;

  pen.push(cx, cy);
  const wasLines = pen.lines;
  if (o.lineless) pen.lines = false;

  // 1. The lumpy outline, in the darkest tone.
  for (const d of disks) pen.fill(arc(d.x, d.y, d.r, 0, Math.PI * 2, 28).slice(0, -2), base);

  // 2-4. Curls by dart throwing, turned along a flow field, toned in patches.
  type C = { x: number; y: number; s: number; rot: number; hand: number; tone: Tone; ph: number };
  const curls: C[] = [];
  const bw = o.w + lobe * 2;
  const bh = o.h + lobe * 2;
  const tries = Math.round((bw * bh) / (lobe * lobe) * 14);
  const cell = lobe * 2.2;
  const grid = new Map<number, C[]>();
  const gk = (x: number, y: number) => Math.floor(x / cell) * 4099 + Math.floor(y / cell);
  const fs = 0.55 / lobe / 6;
  for (let i = 0; i < tries; i++) {
    const x = (rnd() - 0.5) * bw;
    const y = (rnd() - 0.5) * bh;
    const s = lobe * (0.68 + rnd() * 0.7);
    if (!inside(disks, x, y, -s * 0.35)) continue;
    let ok = true;
    const gx = Math.floor(x / cell);
    const gy = Math.floor(y / cell);
    for (let ax = gx - 1; ax <= gx + 1 && ok; ax++)
      for (let ay = gy - 1; ay <= gy + 1 && ok; ay++) {
        const list = grid.get(ax * 4099 + ay);
        if (!list) continue;
        for (const c of list) {
          const dd = (c.s + s) * spacing;
          if ((c.x - x) * (c.x - x) + (c.y - y) * (c.y - y) < dd * dd) {
            ok = false;
            break;
          }
        }
      }
    if (!ok) continue;
    // Flow: mostly radial at the edge (tails inward), drifting with smooth noise inside.
    const radial = Math.atan2(y, x * (o.h / o.w));
    const flow = (noise2(x * fs * 6 + 31, y * fs * 6 + 17, o.seed) - 0.5) * 3.4;
    const edge = inside(disks, x, y, -s * 1.6) ? 0.35 : 1;
    const rot = radial - Math.PI / 2 + flow * (1.25 - edge * 0.7);
    const hand = noise2(x * fs * 11 + 5, y * fs * 11 + 9, o.seed + 3) > 0.5 ? 1 : -1;
    const tn = noise2(x * fs * 4.2 + 3, y * fs * 4.2 + 11, o.seed + 7);
    const tone = tones[Math.min(tones.length - 1, Math.floor(tn * tones.length * 1.15))];
    const c = { x, y, s, rot, hand, tone, ph: rnd() };
    curls.push(c);
    const key = gk(x, y);
    const list = grid.get(key);
    if (list) list.push(c);
    else grid.set(key, [c]);
  }

  // 5. Lance leaves poking out at the edge (drawn first, so lobes overlap their feet).
  const perUnit = o.leaves ?? 0.9;
  if (perUnit > 0) {
    for (const d of disks) {
      const count = Math.round(d.r * Math.PI * 2 * perUnit);
      for (let i = 0; i < count; i++) {
        const a = rnd() * Math.PI * 2;
        const ex = d.x + Math.cos(a) * d.r * 0.92;
        const ey = d.y + Math.sin(a) * d.r * 0.92;
        if (inside(disks, d.x + Math.cos(a) * (d.r + 0.05), d.y + Math.sin(a) * (d.r + 0.05))) continue;
        if (keep && !keep(cx + ex, cy + ey)) continue;
        const len = lobe * (1.1 + rnd() * 0.9);
        if (sway) pen.anim(ex, ey, sway, rnd(), o.lit ? 1 : 0, 0);
        drawLance(pen, ex, ey, len, a - Math.PI / 2 + (rnd() - 0.5) * 0.9, tones[Math.floor(rnd() * tones.length)], len * 0.28);
      }
    }
  }

  // Lobes: outer ones first so the heart of the mass sits on top.
  curls.sort((a, b) => b.x * b.x + b.y * b.y * 1.3 - (a.x * a.x + a.y * a.y * 1.3) + (a.ph - b.ph) * lobe * lobe * 4);
  for (const c of curls) {
    if (keep && !keep(cx + c.x, cy + c.y)) continue;
    if (sway || o.lit || o.part) pen.anim(c.x, c.y, sway, c.ph, o.lit ? 1 : 0, o.part ? 1 : 0);
    drawCurl(pen, c.x, c.y, c.s, c.rot, c.hand, c.tone, {
      turns: [0.78, 0.9, 1.05, 1.2][Math.floor(c.ph * 4) % 4],
      inner: c.s > lobe * 1.05 ? 2 : 1,
      taper: [0.3, 0.6, 0.9][Math.floor(c.ph * 9) % 3],
      head: [0.56, 0.62, 0.68][Math.floor(c.ph * 17) % 3],
    });
  }
  pen.still();
  pen.lines = wasLines;
  pen.pop();
}

/** Far trees as waves, tone on tone: a row of lineless crests. */
export function waveRow(pen: Pen, x0: number, x1: number, y: number, h: number, tone: Tone, seed: number, crest: Tone = tone): void {
  const rnd = rng(seed);
  const pts: number[] = [x0, y - h * 2];
  let x = x0;
  const tops: number[] = [];
  while (x < x1) {
    const w = h * (1.4 + rnd() * 1.6);
    const hh = h * (0.6 + rnd() * 0.7);
    const n = 8;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      pts.push(x + w * u, y + Math.sin(Math.PI * u) * hh);
    }
    tops.push(x + w * 0.5, y + hh, hh);
    x += w;
  }
  pts.push(x, y - h * 2);
  pen.fill(pts, tone);
  if (crest !== tone) {
    for (let i = 0; i < tops.length; i += 3) {
      drawCurl(pen, tops[i], tops[i + 1] - tops[i + 2] * 0.55, tops[i + 2] * 0.5, rnd() * 0.6 - 0.3, rnd() > 0.5 ? 1 : -1, crest, {
        lineless: true,
        inner: 0,
        turns: 0.9,
      });
    }
  }
}
