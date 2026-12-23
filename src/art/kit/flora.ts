// The flower garden. Every plant is a big clear silhouette first and detail second: two flat
// tones to a petal, a dark and a light half to a leaf, one even line round the outside.

import { rose } from '../curl.ts';
import { drawLock, leaf, softInk } from '../locks.ts';
import { ROLE as R, type Tone } from '../palette.ts';
import { circle, edges, ellipse, rng, smooth, type Pen, type Pts } from '../pen.ts';
import { defKit } from './index.ts';

const TAU = Math.PI * 2;

/** Base, light and deep tone of a flower. */
export type Trio = [Tone, Tone, Tone];
export const PETAL: Trio = [R.petal0, R.petal1, R.petal2];
export const BUD: Trio = [R.bud0, R.bud1, [R.bud0, R.petal2, 0.5]];
/** Two halves of a leaf, dark and light, and its rib. */
export const LEAF: Trio = [R.leaf2, R.leaf3, R.leaf1];
export const FRESH: Trio = [R.vivid0, R.vivid1, R.leaf1];
export const DEEP: Trio = [R.leaf1, R.leaf2, R.leaf0];

/** Foliage flag for a flower that opens a little as the vine or its lantern comes near. */
export const WAKE = 2;

/** Petals are drawn in their own dark, not in the ink, so small flowers stay bright. */
function dyed(pen: Pen, deep: Tone, draw: () => void, t = 0.5): void {
  const was = pen.ink;
  pen.ink = [typeof deep === 'number' ? deep : deep[0], R.ink, t];
  draw();
  pen.ink = was;
}

// ---------------------------------------------------------------- petals and blooms

type PetalKind = 'round' | 'point' | 'heart';
const petalCache = new Map<string, Pts>();
function petal(kind: PetalKind, w: number): Pts {
  const key = `${kind}${w.toFixed(2)}`;
  let p = petalCache.get(key);
  if (!p) {
    const half =
      kind === 'round'
        ? [0.3, 0.2, 0.5, 0.58, 0.38, 0.9]
        : kind === 'point'
          ? [0.34, 0.24, 0.46, 0.5, 0.2, 0.84]
          : [0.28, 0.24, 0.53, 0.68, 0.36, 0.98];
    const tip = kind === 'heart' ? [0, 0.86] : [0, 1];
    const right: number[] = [];
    for (let i = 0; i < half.length; i += 2) right.push(half[i] * w, half[i + 1]);
    const left: number[] = [];
    for (let i = half.length - 2; i >= 0; i -= 2) left.push(-half[i] * w, half[i + 1]);
    p = smooth([0, 0, ...right, ...tip, ...left], true, 2);
    petalCache.set(key, p);
  }
  return p;
}

export interface BloomOpts {
  n?: number;
  kind?: PetalKind;
  /** Petal width against its length. */
  fat?: number;
  tones?: Trio;
  heart?: Tone;
  /** Size of the middle against the bloom. */
  eye?: number;
  rot?: number;
  /** Squash along y, for a face turned to the sky. */
  tilt?: number;
  /** A second ring of petals behind the first. */
  double?: boolean;
  w?: number;
}

/** An open flower seen from the front. */
export function bloom(pen: Pen, x: number, y: number, r: number, o: BloomOpts = {}): void {
  const n = o.n ?? 5;
  const [base, light, deep] = o.tones ?? PETAL;
  const p = petal(o.kind ?? 'heart', o.fat ?? 0.95);
  const w = o.w ?? 1;
  pen.push(x, y, 0, r, r * (o.tilt ?? 1));
  const ring = (rot: number, k: number, a: Tone, b: Tone) => {
    // every other petal first, so neighbours overlap by turns
    for (let q = 0; q < n; q++) {
      const i = q < Math.ceil(n / 2) ? q * 2 : (q - Math.ceil(n / 2)) * 2 + 1;
      pen.push(0, 0, rot + (i / n) * TAU, k);
      pen.fill(p, a);
      pen.push(0, 0.34, 0, 0.62, 0.58).fill(p, b).pop();
      pen.line(p, true, w);
      pen.pop();
    }
  };
  dyed(pen, deep, () => {
    if (o.double) ring((o.rot ?? 0) + Math.PI / n, 1.08, deep, base);
    ring(o.rot ?? 0, o.double ? 0.9 : 1, base, light);
  });
  const e = o.eye ?? 0.2;
  pen.fill(circle(0, 0, e, 10), o.heart ?? R.lit3).line(circle(0, 0, e, 10), true, w * 0.8);
  pen.pop();
}

/** A small flower with four or five lobes, for heads made of many. */
function floret(pen: Pen, x: number, y: number, r: number, rot: number, tone: Tone, ink: Tone, eye: Tone, lobes = 4): void {
  const p: number[] = [];
  for (let i = 0; i < lobes * 2; i++) {
    const a = rot + (i / (lobes * 2)) * TAU;
    const k = i % 2 ? 0.52 : 1;
    p.push(x + Math.cos(a) * r * k, y + Math.sin(a) * r * k);
  }
  const s = smooth(p, true, 2);
  pen.fill(s, tone).line(s, true, 0.6, ink);
  pen.fill(circle(x, y, r * 0.2, 5), eye);
}

export interface HeadOpts {
  tones?: Trio;
  seed?: number;
  lobes?: number;
  /** Size of one floret against the head. */
  grain?: number;
  tilt?: number;
}

/** A round head of many small flowers: hydrangea with four lobes, geranium with five. */
export function head(pen: Pen, x: number, y: number, r: number, o: HeadOpts = {}): void {
  const rnd = rng((o.seed ?? 1) * 911 + 5);
  const [base, light, deep] = o.tones ?? PETAL;
  const g = r * (o.grain ?? 0.36);
  const ky = o.tilt ?? 0.86;
  const back = ellipse(x, y, r * 0.93, r * 0.93 * ky, 18);
  pen.fill(back, deep);
  const pts: [number, number, number][] = [[0, 0, 0]];
  const rings = Math.max(2, Math.round((r - g * 0.5) / (g * 1.22)));
  for (let k = 1; k <= rings; k++) {
    const q = (k / rings) * (r - g * 0.62);
    const n = Math.max(5, Math.round((TAU * q) / (g * 1.55)));
    const a0 = rnd() * TAU;
    for (let i = 0; i < n; i++) pts.push([Math.cos(a0 + (i / n) * TAU) * q, Math.sin(a0 + (i / n) * TAU) * q * ky, q / r]);
  }
  pts.sort((a, b) => b[2] - a[2]);
  const ink: Tone = [typeof deep === 'number' ? deep : deep[0], R.ink, 0.35];
  for (const [px, py, e] of pts) {
    const lum = 0.52 + (py / r) * 0.62 - (px / r) * 0.24 + (rnd() - 0.5) * 0.3;
    const tone: Tone = lum > 0.6 ? light : lum > 0.16 ? base : [typeof base === 'number' ? base : base[0], typeof deep === 'number' ? deep : deep[0], 0.62];
    floret(pen, x + px, y + py, g * (1.02 - e * 0.18), rnd() * TAU, tone, ink, lum > 0.6 ? base : light, o.lobes ?? 4);
  }
}

// ---------------------------------------------------------------- leaves

type BladeKind = 'heart' | 'hosta' | 'monstera' | 'lance' | 'maple';

/** A large leaf: a dark half and a light half, a pale rib and ribs that run to the edge. */
export function bigLeaf(pen: Pen, x: number, y: number, len: number, dir: number, o: { kind?: BladeKind; tones?: Trio; bend?: number; fat?: number; w?: number; veins?: number } = {}): void {
  const kind = o.kind ?? 'hosta';
  const [dark, light, deep] = o.tones ?? LEAF;
  const bend = o.bend ?? 0.18;
  const fat = o.fat ?? { heart: 0.88, hosta: 0.62, monstera: 0.92, lance: 0.3, maple: 1 }[kind];
  const cuts = kind === 'monstera' ? 4 : 0;
  const n = cuts ? 40 : 12;
  const wide = (u: number) => {
    let v: number;
    if (kind === 'heart') v = Math.pow(Math.sin(Math.PI * Math.min(1, 0.16 + u * 0.84)), 0.72) * (1 - 0.42 * u);
    else if (kind === 'monstera') v = Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.88)), 0.6) * (1 - 0.3 * u);
    else if (kind === 'lance') v = Math.sin(Math.PI * Math.pow(u, 0.72));
    else v = Math.pow(Math.sin(Math.PI * Math.pow(u, 0.8)), 0.85);
    if (cuts && u > 0.16 && u < 0.88) {
      const f = (u * (cuts + 1.4) + 0.12) % 1;
      if (f > 0.8) v *= 0.36 + Math.abs(f - 0.9) * 3.4;
    }
    return v * fat * 0.5;
  };
  const rib = (u: number) => bend * u * u;
  const L: number[] = [];
  const Rr: number[] = [];
  const M: number[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const q = wide(u);
    // the lobes of a heart fall back past the stalk
    const drop = kind === 'heart' || kind === 'monstera' ? -0.2 * Math.pow(1 - u, 4) : 0;
    L.push(rib(u) - q, u + drop);
    Rr.push(rib(u) + q, u + drop);
    M.push(rib(u), u);
  }
  pen.push(x, y, dir - Math.PI / 2, len);
  pen.strip(L, M, dark).strip(M, Rr, light);
  const vein = softInk(dark, 0.55);
  const m = o.veins ?? (cuts ? 5 : 4);
  for (let i = 1; i <= m; i++) {
    const u = 0.08 + (i / (m + 1)) * 0.7;
    for (const d of [-1, 1]) {
      const v = Math.min(0.97, u + (cuts ? 0.09 : 0.17));
      const e = wide(v) * 0.86 * d;
      pen.line([rib(u), u, rib(u) + e * 0.55, u + (v - u) * 0.45, rib(v) + e, v], false, 0.8, d < 0 ? vein : softInk(light, 0.62));
    }
  }
  pen.line(M.slice(0, -2), false, 1.5, o.tones ? light : deep);
  const back: number[] = [];
  for (let i = Rr.length - 2; i >= 0; i -= 2) back.push(Rr[i], Rr[i + 1]);
  pen.line([...L, ...back], true, o.w ?? 1.1);
  pen.pop();
}

/** An arching frond with leaflets that shorten into a curled tip. */
export function fern(pen: Pen, x: number, y: number, len: number, dir: number, hand: number, o: { tones?: Trio; pairs?: number; arch?: number; fat?: number } = {}): void {
  const [dark, light, deep] = o.tones ?? LEAF;
  const arch = o.arch ?? 1.15;
  const n = 16;
  const c: number[] = [x, y];
  let px = x;
  let py = y;
  const at: [number, number, number][] = [[x, y, dir]];
  for (let i = 1; i <= n; i++) {
    const u = i / n;
    const a = dir - hand * (arch * u * u + (u > 0.86 ? (u - 0.86) * 9 : 0));
    const ds = (len / n) * (u > 0.86 ? 0.6 : 1.06);
    px += Math.cos(a) * ds;
    py += Math.sin(a) * ds;
    c.push(px, py);
    at.push([px, py, a]);
  }
  const pairs = o.pairs ?? Math.max(6, Math.round(len / 0.12));
  for (let i = 0; i < pairs; i++) {
    const u = 0.1 + (i / pairs) * 0.84;
    const k = Math.min(n, Math.round(u * n));
    const [bx, by, a] = at[k];
    const l = len * (o.fat ?? 0.3) * Math.pow(Math.sin(Math.PI * Math.min(1, 0.2 + u * 0.8)), 0.8) * (1 - 0.25 * u);
    // the side turned to the light is pale
    for (const d of [-1, 1]) leaf(pen, bx, by, l, a + d * (1.18 - 0.42 * u), (d > 0 ? hand > 0 : hand < 0) ? light : dark, 0.34, 0.85, false);
  }
  const e = edges(c, (u) => 0.03 * len * (1 - u * 0.8) + 0.006);
  pen.strip(e.left, e.right, deep).line(c, false, 1.3);
}

/** A crown of fronds opening from one point. */
export function fernCrown(pen: Pen, x: number, y: number, len: number, n: number, seed: number, o: { tones?: Trio[]; spread?: number; dir?: number; sway?: number; lit?: boolean } = {}): void {
  const rnd = rng(seed * 577 + 3);
  const tones = o.tones ?? [DEEP, LEAF, FRESH];
  const spread = o.spread ?? 2.4;
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => Math.abs(b - (n - 1) / 2) - Math.abs(a - (n - 1) / 2));
  order.forEach((i, k) => {
    const f = n === 1 ? 0 : i / (n - 1) - 0.5;
    const d = (o.dir ?? Math.PI / 2) - f * spread;
    pen.anim(x, y, o.sway ?? 0.35, rnd(), o.lit === false ? 0 : 1);
    fern(pen, x + f * 0.1 * len, y, len * (0.78 + rnd() * 0.32), d, f >= 0 ? 1 : -1, { tones: tones[Math.min(tones.length - 1, Math.floor((k / n) * tones.length))], arch: 0.7 + Math.abs(f) * 0.9 + rnd() * 0.2 });
  });
  pen.still();
}

/** A rosette of large leaves. */
export function hosta(pen: Pen, x: number, y: number, len: number, n: number, seed: number, o: { kind?: BladeKind; tones?: Trio[]; spread?: number; dir?: number } = {}): void {
  const rnd = rng(seed * 421 + 9);
  const tones = o.tones ?? [DEEP, LEAF, FRESH];
  const spread = o.spread ?? 2.7;
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => Math.abs(b - (n - 1) / 2) - Math.abs(a - (n - 1) / 2));
  order.forEach((i, k) => {
    const f = n === 1 ? 0 : i / (n - 1) - 0.5;
    const d = (o.dir ?? Math.PI / 2) - f * spread + (rnd() - 0.5) * 0.16;
    const l = len * (0.76 + rnd() * 0.3) * (1 - Math.abs(f) * 0.12);
    const st = l * 0.34;
    const sx = x + Math.cos(d) * st;
    const sy = y + Math.sin(d) * st;
    pen.anim(x, y, 0.3, rnd(), 1);
    pen.line([x, y, sx, sy], false, 2.2);
    bigLeaf(pen, sx, sy, l, d, { kind: o.kind ?? 'hosta', tones: tones[Math.min(tones.length - 1, Math.floor(((k + rnd() * 0.8) / n) * tones.length))], bend: -f * 0.55 });
  });
  pen.still();
}

// ---------------------------------------------------------------- flowers on stems and strings

/** A hanging raceme of blossom: wisteria. */
export function raceme(pen: Pen, x: number, y: number, len: number, w: number, seed: number, tones: Trio = BUD): void {
  const rnd = rng(seed * 317 + 1);
  const [base, light, deep] = tones;
  const n = Math.round(len / 0.088);
  pen.anim(x, y, 0.55, rnd(), 0, WAKE);
  pen.line([x, y + 0.02, x, y - len * 0.94], false, 1);
  dyed(pen, deep, () => {
    for (let i = n; i >= 0; i--) {
      const u = i / n;
      const half = w * 0.5 * Math.pow(1 - u, 0.62) * (u < 0.12 ? 0.6 + u * 3.3 : 1);
      const m = half > 0.09 ? 3 : half > 0.045 ? 2 : 1;
      for (let k = 0; k < m; k++) {
        const f = m === 1 ? 0 : (k / (m - 1)) * 2 - 1;
        const px = x + f * half * 0.72 + (rnd() - 0.5) * 0.02;
        const py = y - u * len + (1 - Math.abs(f)) * 0.012;
        const l = 0.12 + 0.07 * (1 - u);
        const d = -Math.PI / 2 + f * 0.95 + (rnd() - 0.5) * 0.4;
        const tone: Tone = u > 0.84 ? deep : k === 1 || f < 0 || rnd() < 0.22 ? light : base;
        leaf(pen, px, py, l, d, tone, 0.78, 0.7, false);
        if (u < 0.6 && rnd() < 0.3) pen.fill(circle(px + Math.cos(d) * l * 0.35, py + Math.sin(d) * l * 0.35, 0.018, 5), R.lit3);
      }
    }
  });
  pen.still();
}

/** An upright spike of bells: foxglove, lupin. */
export function spike(pen: Pen, x: number, y: number, len: number, w: number, seed: number, tones: Trio = PETAL, lean = 0): void {
  const rnd = rng(seed * 743 + 1);
  const [base, light, deep] = tones;
  pen.anim(x, y, 0.4, rnd(), 0, WAKE);
  pen.push(x, y, lean);
  pen.line([0, 0, 0, len], false, 2, R.ink).line([0, 0, 0, len], false, 0.9, R.vivid0);
  const from = 0.3;
  const n = Math.round((len * (1 - from)) / 0.075);
  dyed(pen, deep, () => {
    for (let i = n; i >= 0; i--) {
      const u = i / n;
      const half = w * 0.5 * (1 - u * 0.85);
      const py = len * (from + (1 - from) * u);
      for (const f of i % 2 ? [-1, 1] : [1, -0.15]) {
        const l = 0.07 + w * 0.36 * (1 - u * 0.8);
        const d = -Math.PI / 2 + f * (1.15 - 0.2 * u) + (rnd() - 0.5) * 0.2;
        leaf(pen, f * half * 0.12, py, l, u > 0.86 ? Math.PI / 2 + f * 0.6 : d, u > 0.82 ? R.vivid1 : f > 0 ? base : f < -0.5 ? light : rnd() < 0.5 ? light : deep, 0.72, 0.8, false);
      }
    }
  });
  pen.pop().still();
}

/** A trumpet seen from the front: morning glory. */
export function trumpet(pen: Pen, x: number, y: number, r: number, rot = 0, tones: Trio = PETAL, tilt = 0.92): void {
  const [base, light, deep] = tones;
  pen.push(x, y, rot, r, r * tilt);
  const p: number[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + 0.3;
    const k = i % 2 ? 0.9 : 1.02;
    p.push(Math.cos(a) * k, Math.sin(a) * k);
  }
  const s = smooth(p, true, 3);
  pen.fill(s, base);
  const star: number[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + 0.3;
    const k = i % 2 ? 0.26 : 0.9;
    star.push(Math.cos(a) * k, Math.sin(a) * k);
  }
  pen.fill(star, light);
  dyed(pen, deep, () => pen.line(s, true, 1.1));
  pen.fill(circle(0, 0, 0.24, 10), R.lit3).fill(circle(0.03, -0.03, 0.11, 7), R.lit1);
  pen.pop();
}

/** A tall daisy-like head with a dark middle: sunflower. */
export function sunHead(pen: Pen, x: number, y: number, r: number, rot = 0, tones: Trio = PETAL, tilt = 0.94): void {
  const p = petal('point', 0.52);
  const [base, light, deep] = tones;
  pen.push(x, y, rot, r, r * tilt);
  for (const [n, off, k, a, b] of [
    [13, 0.24, 1.0, deep, base],
    [13, 0, 0.92, base, light],
  ] as [number, number, number, Tone, Tone][])
    for (let i = 0; i < n; i++) {
      pen.push(0, 0, off + (i / n) * TAU, k * (i % 3 === 1 ? 1.06 : 1));
      pen.fill(p, a);
      pen.push(0, 0.42, 0, 0.5, 0.5).fill(p, b).pop();
      pen.line(p, true, 0.95);
      pen.pop();
    }
  pen.fill(circle(0, 0, 0.42, 20), R.warm1).line(circle(0, 0, 0.42, 20), true, 1.1);
  pen.fill(circle(-0.02, 0.02, 0.27, 16), R.warm0);
  for (let i = 1; i < 26; i++) {
    const q = Math.sqrt(i / 26) * 0.37;
    const a = i * 2.39996;
    pen.fill(circle(Math.cos(a) * q, Math.sin(a) * q, 0.022, 5), i > 14 ? R.lit2 : R.lit3);
  }
  pen.pop();
}

/** A whole sunflower: stalk, leaves and a head that looks down the street. */
export function sunflower(pen: Pen, x: number, y: number, h: number, r: number, seed: number, lean = 0): void {
  const rnd = rng(seed * 97 + 3);
  const tx = x + lean;
  const ty = y + h;
  const stem = smooth([x, y, x + lean * 0.2, y + h * 0.5, tx, ty], false, 6);
  pen.anim(x, y, 0.16, rnd(), 0);
  const e = edges(stem, 0.075);
  pen.strip(e.left, e.right, R.vivid0).line(e.left, false, 1.1).line(e.right, false, 1.1);
  const m = Math.max(2, Math.round(h / 0.42));
  for (let i = 0; i < m; i++) {
    const u = 0.14 + (i / m) * 0.66;
    const k = Math.min(stem.length / 2 - 1, Math.round((u * stem.length) / 2));
    const d = i % 2 ? 1 : -1;
    bigLeaf(pen, stem[k * 2], stem[k * 2 + 1], (0.42 - u * 0.14) * Math.min(1.25, h / 1.3), Math.PI / 2 - d * (1.05 + rnd() * 0.2), { kind: 'heart', tones: i % 3 === 1 ? LEAF : FRESH, bend: d * -0.2 });
  }
  pen.anim(tx, ty, 0.25, rnd(), 0, WAKE);
  sunHead(pen, tx, ty, r, rnd() * 0.5 + lean * -0.4);
  pen.still();
}

/** A poppy on a hair-thin stalk. */
export function poppy(pen: Pen, x: number, y: number, h: number, r: number, seed: number, tones: Trio = BUD): void {
  const rnd = rng(seed * 61 + 3);
  const tx = x + (rnd() - 0.5) * h * 0.4;
  pen.anim(x, y, 0.5, rnd(), 0, WAKE);
  pen.line(smooth([x, y, x + (rnd() - 0.5) * 0.1, y + h * 0.6, tx, y + h], false, 5), false, 1.8).line(smooth([x, y, x, y + h * 0.6, tx, y + h], false, 5), false, 0.8, R.vivid0);
  bloom(pen, tx, y + h, r, { n: 4, kind: 'round', fat: 1.35, tones, heart: R.ink, eye: 0.24, rot: rnd(), tilt: 0.84 });
  for (let i = 0; i < 6; i++) pen.fill(circle(tx + Math.cos(i * 1.05) * r * 0.36, y + h + Math.sin(i * 1.05) * r * 0.3, 0.014, 5), R.lit3);
  pen.still();
}

/** Bells of light on an arching stem, for places the sun never reaches. */
export function lightBells(pen: Pen, x: number, y: number, len: number, hand: number, n: number, seed: number, tones: Trio = BUD): void {
  const rnd = rng(seed * 733 + 9);
  const [base, light] = tones;
  const c = smooth([x, y, x + hand * len * 0.1, y + len * 0.55, x + hand * len * 0.42, y + len * 0.94, x + hand * len * 0.86, y + len * 0.88, x + hand * len * 1.08, y + len * 0.62], false, 6);
  pen.anim(x, y, 0.3, rnd());
  const e = edges(c, (u) => 0.04 * (1 - u * 0.6));
  pen.strip(e.left, e.right, R.vivid0).line(e.left, false, 1).line(e.right, false, 1);
  const m = c.length / 2;
  for (let i = 0; i < n; i++) {
    const k = Math.min(m - 1, Math.round((0.46 + (i / Math.max(1, n - 1)) * 0.54) * (m - 1)));
    const bx = c[k * 2];
    const by = c[k * 2 + 1];
    const s = len * (0.21 - 0.02 * i) * (0.9 + rnd() * 0.2);
    pen.glow(bx, by - s * 0.9, s * 2.4, typeof base === 'number' ? base : base[0], 0.4);
    pen.anim(bx, by, 0.8, rnd(), 0, WAKE);
    pen.line([bx, by, bx, by - s * 0.24], false, 1.1);
    const b = smooth([bx, by - s * 0.2, bx + s * 0.3, by - s * 0.34, bx + s * 0.36, by - s * 0.8, bx + s * 0.54, by - s * 1.18, bx + s * 0.28, by - s * 1.08, bx + s * 0.14, by - s * 1.28, bx, by - s * 1.1, bx - s * 0.14, by - s * 1.28, bx - s * 0.28, by - s * 1.08, bx - s * 0.54, by - s * 1.18, bx - s * 0.36, by - s * 0.8, bx - s * 0.3, by - s * 0.34], true, 2);
    pen.fill(b, base);
    pen.fill(smooth([bx - s * 0.02, by - s * 0.3, bx + s * 0.06, by - s * 0.7, bx + s * 0.02, by - s * 1.08, bx - s * 0.24, by - s * 1.0, bx - s * 0.26, by - s * 0.6], true, 2), light);
    pen.line(b, true, 1);
    pen.fill(circle(bx, by - s * 1.32, s * 0.09, 6), light);
  }
  pen.still();
}

/** One toadstool: a spotted cap over pale gills, giving off its own light. */
export function toadstool(pen: Pen, x: number, y: number, h: number, w: number, seed: number, tones: Trio = PETAL, glow = 0.5): void {
  const rnd = rng(seed * 191 + 7);
  const [base, light, deep] = tones;
  const lean = (rnd() - 0.5) * 0.24 * h;
  const cx = x + lean;
  const cy = y + h * 0.72;
  const s = w * 0.13;
  if (glow) pen.glow(cx, cy - h * 0.12, w * 1.15, typeof base === 'number' ? base : base[0], glow);
  const stem = smooth([x - s * 1.25, y, x - s * 0.7 + lean * 0.4, y + h * 0.4, cx - s * 0.8, cy, cx + s * 0.8, cy, x + s * 0.8 + lean * 0.4, y + h * 0.4, x + s * 1.35, y], true, 3);
  pen.fill(stem, [R.bud1, R.snow1, 0.28]).line(stem, true, 1.05);
  pen.fill([x - s * 0.9, y + h * 0.04, x - s * 0.3 + lean * 0.4, y + h * 0.4, cx - s * 0.4, cy, cx - s * 0.05, cy, x + s * 0.1 + lean * 0.4, y + h * 0.4, x - s * 0.1, y + h * 0.04], [R.bud1, R.petal2, 0.3]);
  // gills
  const under = ellipse(cx, cy + h * 0.02, w * 0.5, h * 0.09, 20);
  pen.fill(under, light).line(under, true, 1);
  for (let i = -4; i <= 4; i++) pen.line([cx + i * s * 0.2, cy - h * 0.02, cx + i * w * 0.112, cy + h * 0.02 + (Math.abs(i) < 4 ? -h * 0.045 : 0)], false, 0.75, softInk(deep, 0.5));
  const cap = smooth([cx - w * 0.52, cy + h * 0.02, cx - w * 0.46, cy + h * 0.16, cx - w * 0.22, cy + h * 0.31, cx, cy + h * 0.34, cx + w * 0.22, cy + h * 0.31, cx + w * 0.46, cy + h * 0.16, cx + w * 0.52, cy + h * 0.02, cx + w * 0.26, cy + h * 0.075, cx, cy + h * 0.09, cx - w * 0.26, cy + h * 0.075], true, 3);
  pen.fill(cap, base);
  pen.fill(smooth([cx - w * 0.4, cy + h * 0.13, cx - w * 0.2, cy + h * 0.27, cx + w * 0.04, cy + h * 0.3, cx - w * 0.1, cy + h * 0.21, cx - w * 0.24, cy + h * 0.1], true, 3), [typeof base === 'number' ? base : base[0], typeof light === 'number' ? light : light[0], 0.45]);
  pen.line(cap, true, 1.2);
  for (const [u, v, r] of [
    [-0.27, 0.19, 0.05],
    [0.02, 0.25, 0.066],
    [0.28, 0.18, 0.052],
    [-0.08, 0.14, 0.036],
    [0.16, 0.125, 0.032],
    [-0.4, 0.09, 0.028],
    [0.41, 0.085, 0.03],
  ]) pen.fill(ellipse(cx + u * w, cy + v * h, r * w, r * w * 0.74, 9), light);
}

/** A family of toadstools. */
export function toadstools(pen: Pen, x: number, y: number, s: number, seed: number, tones: Trio = PETAL, glow = 0.45): void {
  for (const [dx, h, w, k] of [
    [-0.42, 0.62, 0.42, 1],
    [0.4, 0.74, 0.5, 2],
    [-0.02, 1.12, 0.76, 3],
    [0.72, 0.36, 0.26, 4],
    [-0.74, 0.3, 0.22, 5],
  ]) toadstool(pen, x + dx * s, y, h * s, w * s, seed * 7 + k, tones, glow);
}

/** A feathery plume that the wind leans on. */
export function plume(pen: Pen, x: number, y: number, h: number, lean: number, seed: number, tone: Tone = R.bud1): void {
  const rnd = rng(seed * 389 + 1);
  const top = [x + lean * h, y + h];
  const s = smooth([x, y, x + lean * h * 0.22, y + h * 0.55, top[0], top[1]], false, 6);
  pen.anim(x, y, 0.35, rnd(), 0);
  pen.line(s, false, 1.6);
  const n = s.length / 2;
  const a = Math.atan2(s[n * 2 - 1] - s[n * 2 - 5], s[n * 2 - 2] - s[n * 2 - 6]);
  const hand = lean >= 0 ? 1 : -1;
  for (let i = 0; i < 9; i++) {
    const u = i / 8;
    const k = Math.round((0.52 + 0.46 * u) * (n - 1));
    const l = h * (0.3 - 0.08 * u);
    for (const d of [-1, 1]) drawLock(pen, s[k * 2], s[k * 2 + 1], l, a + d * (0.42 - 0.2 * u) - hand * 0.12, d * -1, i % 3 === 1 ? tone : [typeof tone === 'number' ? tone : tone[0], R.ink, d === hand ? 0.12 : 0.26], { fat: 0.2, curl: 0.28, bend: 0.4, hairs: 1, w: 0.85 });
  }
  pen.still();
}

/** Holly: spined leaves and red berries. */
export function holly(pen: Pen, x: number, y: number, s: number, dir: number, seed: number, tones: Trio = LEAF): void {
  const rnd = rng(seed * 83 + 1);
  for (const [d, l] of [
    [-0.85, 0.9],
    [0.85, 0.92],
    [0, 1.08],
  ]) {
    pen.push(x, y, dir + d - Math.PI / 2, s * l);
    const L: number[] = [];
    const Q: number[] = [];
    const M: number[] = [];
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      const w = Math.sin(Math.PI * Math.pow(u, 0.85)) * 0.24 * (i % 2 ? 1.22 : 0.72);
      L.push(-w, u);
      Q.push(w, u);
      M.push(0, u);
    }
    pen.strip(L, M, tones[0]).strip(M, Q, tones[1]);
    pen.line(M, false, 1, tones[2]);
    const back: number[] = [];
    for (let i = Q.length - 2; i >= 0; i -= 2) back.push(Q[i], Q[i + 1]);
    pen.line([...L, ...back], true, 1);
    pen.pop();
  }
  for (let i = 0; i < 4; i++) {
    const a = rnd() * TAU;
    const bx = x + Math.cos(a) * s * 0.15;
    const by = y + Math.sin(a) * s * 0.13;
    pen.fill(circle(bx, by, s * 0.11, 10), R.red).line(circle(bx, by, s * 0.11, 10), true, 0.95);
    pen.fill(circle(bx - s * 0.035, by + s * 0.035, s * 0.03, 5), R.petal1);
  }
}

/** A climbing plant along a path: big and small leaves with flowers wherever `flower` puts them. */
export function climber(
  pen: Pen,
  path: Pts,
  width: number,
  o: { seed: number; tones?: Trio[]; kind?: BladeKind; size?: number; density?: number; every?: number; flower?: (pen: Pen, x: number, y: number, i: number, rnd: () => number) => void; stem?: Tone },
): void {
  const rnd = rng(o.seed * 1009 + 7);
  const tones = o.tones ?? [DEEP, LEAF, LEAF, FRESH];
  const p = smooth(path, false, 6);
  const n = p.length / 2;
  const e = edges(p, 0.07);
  pen.strip(e.left, e.right, o.stem ?? R.warm1).line(e.left, false, 1).line(e.right, false, 1);
  let total = 0;
  for (let i = 1; i < n; i++) total += Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]);
  const size = o.size ?? 0.26;
  const count = Math.round(((total * width) / (size * size)) * 1.5 * (o.density ?? 1));
  const spots: [number, number][] = [];
  for (let k = 0; k < count; k++) {
    const u = (k + rnd()) / count;
    const i = Math.min(n - 2, Math.floor(u * (n - 1)));
    const env = 0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, Math.max(0.1, u)));
    const q = (rnd() - 0.5) * width * env;
    const a = Math.atan2(p[i * 2 + 3] - p[i * 2 + 1], p[i * 2 + 2] - p[i * 2]);
    const x = p[i * 2] - Math.sin(a) * q;
    const y = p[i * 2 + 1] + Math.cos(a) * q;
    const tone = tones[Math.floor(rnd() * tones.length)];
    pen.anim(x, y, 0.3, rnd(), 1);
    bigLeaf(pen, x, y, size * (0.72 + rnd() * 0.5), -Math.PI / 2 + (rnd() - 0.5) * 2 + (q > 0 ? -0.4 : 0.4), { kind: o.kind ?? 'heart', tones: tone, veins: size > 0.3 ? 3 : 1, w: 1 });
    if (o.flower && k % (o.every ?? 7) === 3) spots.push([x, y]);
  }
  pen.still();
  spots.forEach(([x, y], i) => {
    pen.anim(x, y, 0.15, rnd(), 0, WAKE);
    o.flower?.(pen, x, y, i, rnd);
  });
  pen.still();
}

/** A rose with its own two leaves. */
export function gardenRose(pen: Pen, x: number, y: number, r: number, seed: number, tones: Trio = PETAL): void {
  for (const d of [-1, 1]) bigLeaf(pen, x, y, r * 1.7, -0.5 * Math.PI + d * (0.9 + (seed % 3) * 0.2), { kind: 'heart', tones: FRESH, veins: 1, w: 1 });
  dyed(
    pen,
    tones[2],
    () => {
      // outer petals show behind the wound heart
      for (let i = 0; i < 5; i++) {
        const a = seed + (i / 5) * TAU;
        const c = circle(x + Math.cos(a) * r * 0.42, y + Math.sin(a) * r * 0.42, r * 0.66, 12);
        pen.fill(c, i % 2 ? tones[0] : tones[2]).line(c, true, 0.95);
      }
      rose(pen, x, y, r * 0.78, tones[0], tones[1], seed);
    },
    0.6,
  );
}

/** A strand of leaves and flowers that hangs from a sill. */
export function garland(pen: Pen, x: number, y: number, len: number, seed: number, tones: Trio = PETAL, r = 0.115): void {
  const rnd = rng(seed * 449 + 1);
  const b = (rnd() - 0.5) * 0.2;
  const p = smooth([x, y, x + b, y - len * 0.5, x + b * 0.4, y - len], false, 6);
  const n = p.length / 2;
  pen.anim(x, y, 0.5, rnd(), 1);
  pen.line(p, false, 1.1);
  const m = Math.max(3, Math.round(len / 0.1));
  for (let i = 1; i <= m; i++) {
    const k = Math.min(n - 1, Math.round((i / m) * (n - 1)));
    const d = i % 2 ? 1 : -1;
    leaf(pen, p[k * 2], p[k * 2 + 1], 0.15 + rnd() * 0.04, -Math.PI / 2 + d * 0.85, i % 3 ? R.leaf3 : R.vivid1, 0.6, 0.9, false);
  }
  pen.still();
  for (let i = 1; i < m; i += 3) {
    const k = Math.min(n - 1, Math.round((i / m) * (n - 1)));
    pen.anim(x, y, 0.5, 0.5, 0, WAKE);
    bloom(pen, p[k * 2] + (i % 2 ? 0.04 : -0.04), p[k * 2 + 1], r * (1.1 - (i / m) * 0.4), { n: 5, tones, rot: rnd() * 6, eye: 0.22 });
  }
  pen.still();
}

/** A window box in flower: heads on stems over leaves, and strands down the front. */
export function flowerBox(pen: Pen, x: number, y: number, w: number, seed: number, o: { heads?: Trio; trail?: Trio; tall?: number; drop?: number } = {}): void {
  const rnd = rng(seed * 263 + 5);
  const tall = o.tall ?? 0.42;
  const n = Math.max(3, Math.round(w / 0.24));
  for (let i = 0; i < n + 1; i++) garland(pen, x - w * 0.46 + (i / n) * w * 0.92, y + 0.02, (o.drop ?? 0.5) * (0.5 + rnd() * 0.7), seed * 11 + i, o.trail ?? BUD);
  for (let i = 0; i < n * 2; i++) {
    const px = x + ((i + 0.5) / (n * 2) - 0.5) * w;
    pen.anim(px, y, 0.3, rnd(), 1);
    bigLeaf(pen, px, y, tall * (0.55 + rnd() * 0.3), Math.PI / 2 + (rnd() - 0.5) * 1.5, { kind: 'heart', tones: [DEEP, LEAF, FRESH][Math.floor(rnd() * 3)], veins: 1, w: 1 });
  }
  for (let i = 0; i < n; i++) {
    const px = x + ((i + 0.5) / n - 0.5) * w * 0.94;
    const h = tall * (0.62 + rnd() * 0.5);
    pen.anim(px, y, 0.35, rnd(), 0, WAKE);
    pen.line([px, y, px + (rnd() - 0.5) * 0.08, y + h], false, 1.4);
    head(pen, px, y + h, 0.115 + rnd() * 0.04, { tones: o.heads ?? PETAL, seed: seed * 5 + i, lobes: 5, grain: 0.52 });
  }
  pen.still();
}

/** A bough of blossom. */
export function blossomBough(pen: Pen, path: Pts, seed: number, r = 0.12, tones: Trio = PETAL, density = 1): void {
  const rnd = rng(seed * 149 + 3);
  const p = smooth(path, false, 6);
  const n = p.length / 2;
  const e = edges(p, (u) => 0.12 * (1 - u * 0.7));
  pen.strip(e.left, e.right, R.warm1).line(e.left, false, 1.1).line(e.right, false, 1.1);
  const m = Math.round((n / 3) * density);
  for (let i = 0; i < m; i++) {
    const k = Math.min(n - 2, Math.round(((i + rnd()) / m) * (n - 1)));
    const a = Math.atan2(p[k * 2 + 3] - p[k * 2 + 1], p[k * 2 + 2] - p[k * 2]) + (i % 2 ? 1 : -1) * (0.7 + rnd() * 0.6);
    const l = r * (1.2 + rnd() * 2.4);
    const x = p[k * 2] + Math.cos(a) * l;
    const y = p[k * 2 + 1] + Math.sin(a) * l;
    pen.line([p[k * 2], p[k * 2 + 1], x, y], false, 1.1);
    if (i % 3 === 0) bigLeaf(pen, x, y, r * 2, a + 0.5, { kind: 'lance', tones: FRESH, fat: 0.44, veins: 0, w: 0.95 });
    pen.anim(x, y, 0.3, rnd(), 0, WAKE);
    bloom(pen, x, y, r * (0.85 + rnd() * 0.45), { n: 5, tones, rot: rnd() * 6, eye: 0.19, heart: R.bud0, tilt: 0.8 + rnd() * 0.2 });
    if (i % 2) pen.fill(circle(x + r * 1.1, y - r * 0.5, r * 0.3, 9), tones[2]).line(circle(x + r * 1.1, y - r * 0.5, r * 0.3, 9), true, 0.9);
    pen.still();
  }
}

/** A hydrangea bush: great round heads bedded in broad leaves. */
export function hydrangea(pen: Pen, x: number, y: number, w: number, h: number, seed: number, trios: Trio[] = [PETAL, BUD]): void {
  const rnd = rng(seed * 1117 + 5);
  const n = Math.max(3, Math.round(w / 0.42));
  for (let i = 0; i < n * 5; i++) {
    const a = rnd() * Math.PI;
    const q = 0.35 + rnd() * 0.6;
    const px = x + Math.cos(a) * w * 0.5 * q;
    const py = y + Math.sin(a) * h * 0.82 * q;
    pen.anim(px, py, 0.22, rnd(), 1);
    bigLeaf(pen, px, py, 0.34 + rnd() * 0.16, Math.atan2(py - y - h * 0.2, px - x) + (rnd() - 0.5) * 0.9, { kind: 'hosta', fat: 0.72, tones: [DEEP, DEEP, LEAF, FRESH][Math.floor(rnd() * 4)], veins: 3, w: 1 });
  }
  const rows = Math.max(1, Math.round(h / 0.5));
  for (let r = rows - 1; r >= 0; r--) {
    const m = Math.max(2, n - r);
    for (let i = 0; i < m; i++) {
      const u = (i + 0.5) / m - 0.5;
      const px = x + u * w * (0.92 - r * 0.16) + (rnd() - 0.5) * 0.08;
      const py = y + h * (0.34 + (r / rows) * 0.62) * (1 - u * u * 0.9) + (rnd() - 0.5) * 0.08;
      const k = 0.2 + rnd() * 0.06;
      pen.anim(px, py, 0.12, rnd(), 0, WAKE);
      head(pen, px, py, k, { seed: seed * 31 + r * 10 + i, tones: trios[(i + r) % trios.length] });
      if (rnd() < 0.7) {
        pen.anim(px, py, 0.2, rnd(), 1);
        bigLeaf(pen, px - 0.12, py - k * 0.7, 0.3, -2.4 + rnd() * 1.6, { kind: 'hosta', fat: 0.7, tones: rnd() < 0.5 ? FRESH : LEAF, veins: 2, w: 1 });
      }
    }
  }
  pen.still();
}

const G = 'flora';
defKit({ id: 'bloom', group: G, w: 2.6, h: 1.4, draw: (pen) => (bloom(pen, -0.75, 0.6, 0.5), bloom(pen, 0.2, 0.75, 0.42, { tones: BUD, n: 6, kind: 'round', double: true }), bloom(pen, 0.92, 0.42, 0.3, { n: 8, kind: 'point', fat: 0.6 })) });
defKit({ id: 'hydrangea', group: G, w: 2.6, h: 1.7, draw: (pen) => hydrangea(pen, 0, 0.1, 2.1, 1.2, 3) });
defKit({ id: 'hosta', group: G, w: 2.6, h: 1.6, draw: (pen) => hosta(pen, 0, 0.05, 0.95, 9, 4) });
defKit({ id: 'monstera', group: G, w: 2.8, h: 1.9, draw: (pen) => hosta(pen, 0, 0.05, 1.15, 6, 2, { kind: 'monstera', spread: 2.2 }) });
defKit({ id: 'fern', group: G, w: 3, h: 1.8, draw: (pen) => fernCrown(pen, 0, 0.05, 1.4, 8, 5) });
defKit({ id: 'wisteria', group: G, w: 2.4, h: 1.7, draw: (pen) => (climber(pen, [-1.1, 1.45, -0.3, 1.52, 0.4, 1.44, 1.1, 1.5], 0.3, { seed: 3, size: 0.22 }), [-0.85, -0.42, 0, 0.44, 0.84].forEach((x, i) => raceme(pen, x, 1.4, 0.8 + (i % 2) * 0.35, 0.3, i + 2))) });
defKit({ id: 'foxglove', group: G, w: 2, h: 1.9, draw: (pen) => (hosta(pen, 0, 0, 0.45, 6, 3), spike(pen, -0.45, 0.05, 1.4, 0.36, 2, PETAL, 0.08), spike(pen, 0.4, 0.05, 1.25, 0.34, 3, BUD, -0.08), spike(pen, 0, 0.05, 1.7, 0.4, 4)) });
defKit({ id: 'morning-glory', group: G, w: 2.4, h: 2.2, draw: (pen) => climber(pen, [-0.6, 0.1, 0.3, 0.7, -0.3, 1.3, 0.5, 2.0], 0.75, { seed: 6, size: 0.3, every: 4, flower: (p, x, y, i, r) => trumpet(p, x, y, 0.17 + r() * 0.05, r() * 6, i % 3 === 2 ? BUD : PETAL) }) });
defKit({ id: 'sunflower', group: G, w: 2.4, h: 2.6, draw: (pen) => (sunflower(pen, -0.45, 0.05, 1.45, 0.42, 1, -0.1), sunflower(pen, 0.45, 0.05, 1.8, 0.5, 2, 0.12)) });
defKit({ id: 'poppies', group: G, w: 2.2, h: 1.5, draw: (pen) => [-0.7, -0.3, 0.1, 0.5, 0.85].forEach((x, i) => poppy(pen, x, 0.05, 0.6 + ((i * 37) % 5) * 0.13, 0.22, i + 2)) });
defKit({ id: 'light-bells', group: G, w: 2.4, h: 1.7, draw: (pen) => (hosta(pen, 0, 0.02, 0.4, 6, 8), lightBells(pen, 0.05, 0.05, 1.05, 1, 4, 2), lightBells(pen, -0.05, 0.05, 0.85, -1, 3, 3, PETAL)) });
defKit({ id: 'toadstools', group: G, w: 2.6, h: 1.8, draw: (pen) => toadstools(pen, 0, 0.05, 1.3, 3) });
defKit({ id: 'plumes', group: G, w: 2.6, h: 2.4, draw: (pen) => [-0.6, -0.1, 0.3].forEach((x, i) => plume(pen, x, 0.05, 1.7 + (i % 2) * 0.3, 0.3, i + 1)) });
defKit({ id: 'holly', group: G, w: 1.8, h: 1.2, draw: (pen) => (holly(pen, -0.4, 0.35, 0.5, 1.9, 1), holly(pen, 0.45, 0.5, 0.42, 1.0, 2, FRESH)) });
defKit({ id: 'garden-rose', group: G, w: 2, h: 1.4, draw: (pen) => (gardenRose(pen, -0.45, 0.7, 0.32, 1), gardenRose(pen, 0.4, 0.55, 0.26, 2, BUD)) });
defKit({ id: 'flower-box', group: G, w: 2.4, h: 1.8, draw: (pen) => (flowerBox(pen, 0, 0.95, 1.8, 3), pen.shape([-0.95, 0.76, 0.95, 0.76, 0.95, 0.97, -0.95, 0.97], R.wall3)) });
defKit({ id: 'blossom-bough', group: G, w: 3, h: 1.5, draw: (pen) => blossomBough(pen, [-1.4, 0.4, -0.5, 0.7, 0.3, 0.75, 1.3, 1.1], 4, 0.16) });
