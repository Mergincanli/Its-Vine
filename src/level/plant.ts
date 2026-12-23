// The planting. Every stretch of the climb has its own garden: light-giving toadstools and
// bells underground, wisteria, roses and hydrangeas at the street, geraniums and jasmine on
// the balconies, morning glories by the wire, blossom in the tree, holly and winter roses in
// the snow, sunflowers at the end. The colours come from the key, so a bush that is pink at
// the door is violet in the wind and gold in the last sun.

import { ROLE as R } from '../art/palette.ts';
import { rng, smooth, type Pen } from '../art/pen.ts';
import { puff } from '../art/locks.ts';
import {
  BUD, DEEP, FRESH, LEAF, PETAL, WAKE, bigLeaf, bloom, blossomBough, climber, fernCrown, flowerBox, gardenRose, garland, head, holly, hosta, hydrangea,
  lightBells, plume, poppy, raceme, spike, sunflower, toadstools, trumpet, type Trio,
} from '../art/kit/flora.ts';
import type { Dressing } from './dress.ts';
import { G } from './house.ts';

/** Cream flowers that stay pale in every key. */
const CREAM: Trio = [R.bud1, R.snow0, R.bud0];
/** Leaves of the burrow: they have never seen the sun. */
const PALE: Trio = [R.leaf2, R.leaf3, R.leaf1];
const NIGHT: Trio = [R.leaf0, R.leaf1, R.leaf0];

type Draw = (p: Pen, x: number, y: number, i: number, rnd: () => number) => void;

/** Scatter flowers over a crown, thickest where the light falls. */
export function sprinkle(p: Pen, cx: number, cy: number, w: number, h: number, n: number, seed: number, f: Draw): void {
  const rnd = rng(seed * 2741 + 5);
  const put: [number, number][] = [];
  for (let i = 0, t = 0; i < n && t < n * 12; t++) {
    const a = rnd() * Math.PI * 2;
    const q = Math.sqrt(rnd());
    const x = cx + Math.cos(a) * q * w * 0.46;
    const y = cy + Math.sin(a) * q * h * 0.44 + h * 0.04;
    if (put.some(([px, py]) => Math.hypot(px - x, py - y) < Math.min(w, h) * 0.2)) continue;
    put.push([x, y]);
    p.anim(x, y, 0.15, rnd(), 0, WAKE);
    f(p, x, y, i, rnd);
    i++;
  }
  p.still();
}

/** A spray of three to five blossoms with leaves between them. */
export function spray(p: Pen, x: number, y: number, r: number, i: number, rnd: () => number, tones: Trio = PETAL): void {
  const n = 3 + (i % 3);
  for (let k = 0; k < 3; k++) bigLeaf(p, x, y, r * 2.5, rnd() * 6.28, { kind: 'lance', fat: 0.46, tones: k ? FRESH : LEAF, veins: 0, w: 1 });
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + i;
    const q = k ? r * 1.15 : 0;
    bloom(p, x + Math.cos(a) * q, y + Math.sin(a) * q, r * (0.85 + rnd() * 0.35), { n: 5, tones, rot: rnd() * 6, eye: 0.2, heart: R.bud0 });
  }
}

function underground(D: Dressing): void {
  const L = G.shaftL;
  const Rr = G.shaftR;
  const F = G.floor;
  let p = D.on('facade');
  // hanging ferns in the two top corners of the burrow
  fernCrown(p, L + 0.12, -0.42, 1.15, 5, 2, { dir: -0.95, spread: 1.5, tones: [PALE, PALE, FRESH] });
  fernCrown(p, Rr - 0.12, -0.42, 1.2, 5, 3, { dir: Math.PI + 0.95, spread: 1.5, tones: [PALE, PALE, FRESH] });
  fernCrown(p, Rr - 0.1, -5.12, 0.8, 4, 4, { dir: Math.PI + 1.0, spread: 1.3, tones: [PALE, FRESH] });
  // on the ledges, at the end where the vine does not land
  p = D.on('facade');
  fernCrown(p, L + 0.3, G.baffle1.y1, 0.72, 5, 5, { spread: 1.7, dir: 1.2, tones: [PALE, FRESH] });
  lightBells(p, L + 0.28, G.baffle1.y1, 0.95, 1, 4, 6, PETAL);
  hosta(p, Rr - 0.32, G.baffle2.y1, 0.34, 6, 7, { tones: [PALE, FRESH] });
  lightBells(p, Rr - 0.28, G.baffle2.y1, 0.88, -1, 4, 8, BUD);
  fernCrown(p, L + 0.3, G.baffle3.y1, 0.75, 5, 9, { spread: 1.7, dir: 1.2, tones: [PALE, FRESH] });
  lightBells(p, L + 0.34, G.baffle3.y1, 0.8, 1, 3, 10, BUD);
  // the floor of the burrow is a small wood
  p = D.on('facade');
  fernCrown(p, 3.55, F, 1.0, 7, 11, { tones: [PALE, PALE, FRESH] });
  toadstools(p, Rr - 0.72, F, 0.92, 12, PETAL, 0.5);
  hosta(p, Rr - 1.42, F, 0.36, 6, 13, { tones: [PALE, FRESH] });
  fernCrown(p, Rr - 0.2, F, 0.8, 5, 14, { dir: 2.0, spread: 1.5, tones: [PALE, FRESH] });
  p = D.on('facade');
  const spark: Draw = (q, x, y, i, r) => {
    q.glow(x, y, 0.3, i % 3 ? R.bud0 : R.petal0, 0.4);
    bloom(q, x, y, 0.095 + r() * 0.03, { n: 5, kind: 'point', fat: 0.8, tones: i % 3 ? BUD : PETAL, rot: r() * 6, eye: 0.24 });
  };
  // something climbs down every root towards the wet, and flowers in its own light
  const star: Draw = (q, x, y, i, r) => {
    q.glow(x, y, 0.42, i % 2 ? R.bud0 : R.petal0, 0.34);
    bloom(q, x, y, 0.15 + r() * 0.04, { n: 5, kind: 'point', fat: 0.86, tones: i % 2 ? BUD : PETAL, rot: r() * 6, eye: 0.22 });
  };
  const night = { size: 0.27, tones: [PALE, PALE, FRESH], every: 5, flower: star };
  climber(p, [-0.2, -2.7, 0.55, -3.5, 0.78, -4.8, 1.05, -6.2, 1.9, -7.9], 0.5, { seed: 17, ...night });
  climber(p, [12.0, -2.2, 10.75, -3.0, 10.35, -4.2, 10.4, -6.0, 9.4, -7.6], 0.5, { seed: 18, ...night });
  sprinkle(p, 0.2, -1.6, 4.6, 2.3, 8, 15, spark);
  sprinkle(p, 11.4, -1.6, 5.0, 2.3, 8, 16, spark);
  // lanterns of buds hang on threads out of the root hair
  const thread = (x: number, y: number, l: number, i: number) => {
    const t: Trio = i % 2 ? BUD : PETAL;
    p.anim(x, y, 0.4, (i * 0.37) % 1);
    p.line([x, y, x + 0.03, y - l * 0.5, x, y - l], false, 1);
    const n = Math.round(l / 0.24);
    for (let k = 1; k <= n; k++) {
      const by = y - (k / n) * l;
      const r = 0.055 + 0.05 * (k / n);
      if (k === n) p.glow(x, by, 0.5, i % 2 ? R.bud0 : R.petal0, 0.45);
      bigLeaf(p, x, by + r, r * 2.6, -Math.PI / 2 + (k % 2 ? 0.35 : -0.35) * (k === n ? 0 : 1), { kind: 'lance', fat: 0.7, tones: [t[0], t[1], t[2]], veins: 0, w: 1 });
    }
    p.still();
  };
  [[-0.35, -2.5, 1.3], [0.35, -2.6, 0.7], [1.95, -2.3, 0.85], [2.5, -2.2, 1.25], [9.0, -2.2, 1.05], [9.55, -2.4, 0.6], [11.0, -2.6, 0.95], [11.75, -2.5, 1.45]].forEach(([x, y, l], i) => thread(x, y, l, i));
  // pockets in the earth, each lit by what grows in it
  p = D.on('facade');
  const pocket = (x: number, y: number, rx: number, ry: number, f: (p: Pen, foot: number) => void) => {
    const q: number[] = [];
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const k = 1 + 0.07 * Math.sin(i * 2.1 + x);
      q.push(x + Math.cos(a) * rx * k, y + Math.max(-0.72, Math.sin(a)) * ry * k);
    }
    const s = smooth(q, true, 3);
    p.fill(s, R.soil0).line(s, true, 1.1);
    f(p, y - ry * 0.7);
  };
  pocket(1.35, -3.6, 1.2, 0.95, (q, y) => {
    fernCrown(q, 0.75, y, 0.72, 5, 21, { tones: [PALE, FRESH] });
    toadstools(q, 1.5, y, 0.82, 22, BUD, 0.5);
  });
  pocket(9.75, -8.3, 1.35, 1.0, (q, y) => {
    lightBells(q, 9.0, y, 1.0, 1, 4, 23, PETAL);
    hosta(q, 9.05, y, 0.36, 6, 24, { tones: [PALE, FRESH] });
    toadstools(q, 10.35, y, 0.66, 25, PETAL, 0.5);
  });
  pocket(1.2, -8.1, 1.1, 0.85, (q, y) => {
    lightBells(q, 1.7, y, 0.92, -1, 4, 26, BUD);
    fernCrown(q, 1.75, y, 0.55, 5, 27, { tones: [PALE, FRESH] });
    toadstools(q, 0.72, y, 0.5, 28, PETAL, 0.45);
  });
}

function street(D: Dressing): void {
  // the railings: hydrangeas in front of the area, and roses up both sides of the door
  let p = D.on('back');
  hydrangea(p, 0.25, -0.02, 1.7, 1.15, 31, [BUD, PETAL]);
  p = D.on('facade');
  hydrangea(p, 10.55, -0.02, 1.5, 1.3, 32, [PETAL, BUD, BUD]);
  spike(p, 9.72, 0, 1.45, 0.36, 33, PETAL, 0.05);
  spike(p, 9.92, 0, 1.75, 0.4, 34, BUD, -0.03);
  p = D.on('facade');
  const rose: Draw = (q, x, y, i, rnd) => gardenRose(q, x, y, 0.13 + rnd() * 0.05, i, i % 4 === 3 ? CREAM : PETAL);
  climber(p, [7.42, 1.82, 7.36, 2.7, 7.5, 3.5, 7.42, 4.2], 0.34, { seed: 35, size: 0.23, every: 4, flower: rose });
  climber(p, [9.4, 1.82, 9.48, 2.6, 9.36, 3.4, 9.45, 4.2], 0.3, { seed: 36, size: 0.22, every: 4, flower: rose });
  // wisteria runs the whole string course over the parlour and drips
  p = D.on('facade');
  const row: [number, number][] = [];
  const rnd = rng(37);
  for (let x = 2.5; x < 8.1; x += 0.27 + rnd() * 0.12) row.push([x, 0.42 + 0.62 * Math.abs(Math.sin(x * 1.25 + 0.5)) * (x < 4.8 ? 0.5 : 1)]);
  row.forEach(([x, l], i) => raceme(p, x, 5.78 + Math.sin(i * 1.7) * 0.05, l, 0.26 + l * 0.08, 40 + i, i % 5 === 2 ? PETAL : BUD));
  climber(p, [2.1, 5.7, 3.4, 5.92, 5.0, 5.8, 6.6, 5.94, 8.2, 5.82, 9.7, 5.96], 0.36, { seed: 38, size: 0.24 });
  // something in every pot
  flowerBox(D.on('facade'), 5.62, 2.44, 1.16, 41, { tall: 0.4, drop: 0.52, heads: PETAL, trail: CREAM });
  flowerBox(D.on('facade'), 8.75, 6.9, 1.12, 42, { tall: 0.42, drop: 0.62, heads: PETAL, trail: BUD });
  flowerBox(D.on('facade'), 9.2, 10.92, 0.92, 43, { tall: 0.42, drop: 0.6, heads: BUD, trail: PETAL });
  p = D.on('facade');
  for (const [x, y, w] of [
    [5.62, 2.42, 1.2],
    [8.75, 6.88, 1.15],
    [9.2, 10.9, 0.95],
  ]) p.shape([x - w / 2, y - 0.16, x + w / 2, y - 0.16, x + w / 2 + 0.03, y + 0.04, x - w / 2 - 0.03, y + 0.04], R.wall3).line([x - w / 2, y - 0.03, x + w / 2, y - 0.03], false, 0.8);
}

function balconies(D: Dressing): void {
  // geraniums along the inside of every rail, jasmine and creeper up the corners
  flowerBox(D.on('facade'), 4.2, G.balcony.y1 + 0.02, 2.7, 51, { tall: 0.52, drop: 0.02, heads: PETAL });
  flowerBox(D.on('facade'), 3.5, G.deckA.y1 + 0.02, 1.5, 52, { tall: 0.5, drop: 0.02, heads: BUD });
  flowerBox(D.on('facade'), 8.7, G.deckB.y1 + 0.02, 1.9, 53, { tall: 0.5, drop: 0.02, heads: PETAL });
  const star: Draw = (q, x, y, _i, rnd) => bloom(q, x, y, 0.1 + rnd() * 0.035, { n: 5, kind: 'point', fat: 0.72, tones: CREAM, rot: rnd() * 6, eye: 0.2 });
  climber(D.on('facade'), [2.16, 6.4, 2.3, 7.6, 2.08, 9.0, 2.26, 10.4, 2.1, 12.2], 0.46, { seed: 54, size: 0.25, every: 5, flower: star });
  climber(D.on('facade'), [2.2, 12.2, 2.34, 13.8, 2.1, 15.4, 2.3, 17.0, 2.14, 18.6], 0.42, { seed: 55, size: 0.24, every: 5, flower: star });
  // a creeper that has already turned
  const Turn: Trio = [R.petal2, R.petal0, R.warm1];
  climber(D.on('facade'), [9.82, 8.6, 9.62, 9.9, 9.86, 11.4, 9.58, 12.8, 9.8, 14.4], 0.5, { seed: 56, size: 0.26, tones: [Turn, Turn, [R.petal2, R.petal1, R.warm1], FRESH] });
  // sprays on the ivy that was here first
  const p = D.on('facade');
  for (const [x, y, k] of [
    [2.18, 1.7, 0],
    [2.1, 3.6, 1],
    [2.26, 5.1, 2],
    [9.86, 2.6, 3],
    [9.8, 4.9, 4],
    [9.74, 7.2, 5],
    [9.78, 15.8, 6],
    [9.8, 17.6, 7],
  ]) {
    const r = rng(k * 7 + 57);
    p.anim(x, y, 0.15, r(), 0, WAKE);
    spray(p, x, y, 0.105, k, r, k % 3 === 1 ? BUD : PETAL);
  }
  p.still();
}

function attic(D: Dressing): void {
  // morning glories all along the frieze and down between the windows
  const glory: Draw = (q, x, y, i, rnd) => trumpet(q, x, y, 0.15 + rnd() * 0.05, rnd() * 6, i % 4 === 2 ? BUD : PETAL);
  climber(D.on('facade'), [9.8, 19.3, 8.6, 19.62, 7.3, 19.32, 6.0, 19.6, 4.8, 19.3, 3.6, 19.55, 2.2, 19.3], 0.46, { seed: 61, size: 0.27, every: 5, flower: glory });
  climber(D.on('facade'), [7.34, 19.4, 7.2, 18.6, 7.4, 17.8, 7.26, 17.0], 0.34, { seed: 62, size: 0.24, every: 4, flower: glory });
  climber(D.on('facade'), [4.74, 19.4, 4.86, 18.7, 4.7, 18.0], 0.3, { seed: 63, size: 0.23, every: 4, flower: glory });
  let p = D.on('facade');
  for (let i = 0; i < 9; i++) garland(p, 2.6 + i * 0.86 + Math.sin(i * 3) * 0.12, 19.3, 0.5 + 0.35 * Math.abs(Math.sin(i * 1.9)), 64 + i, i % 3 ? PETAL : BUD);
  // up the two posts in the air
  p = D.on('back');
  climber(p, [G.pole.x, 7.4, G.pole.x + 0.1, 9.0, G.pole.x - 0.1, 10.8, G.pole.x + 0.06, 12.9], 0.5, { seed: 65, size: 0.27, every: 4, flower: glory });
  climber(p, [G.twin.x, 9.6, G.twin.x + 0.1, 11.6, G.twin.x - 0.1, 13.8, G.twin.x + 0.08, 15.6, G.twin.x, 17.3], 0.46, { seed: 66, size: 0.27, every: 4, flower: glory });
}

function rooftops(D: Dressing): void {
  // somebody gardens on every roof below the wire
  const at = (x: number, y: number, f: (p: Pen) => void) => {
    const c = D.at('neighbours', x, y, 17.4, 19.6);
    const p = D.on('neighbours');
    p.push(c[0], c[1]);
    f(p);
    p.pop();
  };
  at(16.15, 11.72, (p) => {
    puff(p, 0.1, 0.62, 0.52, 0.5, { seed: 71, lock: 0.34, sprigs: 0.5, sway: 0.3 });
    sprinkle(p, 0.1, 0.66, 1.1, 1.0, 7, 72, (q, x, y, i, r) => spray(q, x, y, 0.075, i, r));
    fernCrown(p, -0.75, 0.02, 0.6, 6, 73);
    head(p, 0.86, 0.36, 0.2, { seed: 74 });
    head(p, 1.16, 0.26, 0.17, { seed: 75, tones: BUD });
    p.shape([-1.0, 0, 1.4, 0, 1.4, 0.16, -1.0, 0.16], R.nb0);
  });
  at(12.4, 13.2, (p) => {
    for (let i = 0; i < 4; i++) plume(p, -0.5 + i * 0.3, 0, 1.0 + (i % 2) * 0.3, 0.26, 76 + i);
    hosta(p, 0.7, 0, 0.42, 7, 80);
  });
}

function tree(D: Dressing): void {
  // the crown is in flower, and things live on its branches
  const blossom: Draw = (q, x, y, i, r) => spray(q, x, y, 0.15 + r() * 0.03, i, r, i % 5 === 4 ? CREAM : PETAL);
  sprinkle(D.on('back'), 20.4, 23.1, 9.2, 3.5, 24, 81, blossom);
  sprinkle(D.on('back'), 25.4, 18.4, 4.6, 4.8, 13, 82, blossom);
  sprinkle(D.on('back'), 25.6, 22.6, 4.8, 4.2, 10, 83, blossom);
  sprinkle(D.on('back'), 16.4, 22.5, 3.4, 1.7, 6, 84, blossom);
  let p = D.on('back');
  // racemes of gold hang on the far side of the trunk, out of the way
  for (let i = 0; i < 9; i++) raceme(p, 23.45 + i * 0.3, 20.7 - Math.abs(i - 4) * 0.05, 0.8 + 0.5 * Math.abs(Math.sin(i * 1.3)), 0.3, 85 + i, BUD);
  for (let i = 0; i < 6; i++) raceme(p, 16.0 + i * 0.36, 21.75 + (i % 2) * 0.1, 0.55 + 0.35 * Math.abs(Math.sin(i * 2.1)), 0.26, 95 + i, BUD);
  // ferns and big leaves in the forks
  p = D.on('back');
  fernCrown(p, 22.62, 20.78, 0.95, 6, 101, { dir: 2.3, spread: 1.6 });
  fernCrown(p, 22.6, 19.18, 0.8, 6, 102, { dir: 2.3, spread: 1.6 });
  hosta(p, 23.3, 17.5, 0.7, 7, 103, { kind: 'monstera', dir: 0.9, spread: 2 });
  hosta(p, 23.25, 19.7, 0.6, 6, 104, { dir: 0.8, spread: 1.9 });
}

function roof(D: Dressing): void {
  // winter roses up the hip, holly along the ridge
  const winter: Draw = (q, x, y, i, rnd) => gardenRose(q, x, y, 0.14 + rnd() * 0.05, i, i % 3 === 2 ? CREAM : PETAL);
  climber(D.on('facade'), [2.42, 21.4, 2.62, 22.6, 2.74, 23.8, 2.98, 25.4], 0.44, { seed: 111, size: 0.27, every: 4, flower: winter });
  climber(D.on('facade'), [4.0, 21.5, 4.12, 22.4, 3.98, 23.4, 4.2, 24.3], 0.4, { seed: 112, size: 0.25, every: 4, flower: (q, x, y, _i, r) => bloom(q, x, y, 0.14 + r() * 0.03, { n: 5, kind: 'round', fat: 1.05, tones: CREAM, rot: r() * 6, eye: 0.26, heart: R.vivid1 }) });
  let p = D.on('facade');
  const ty = G.deck.y;
  for (let i = 0; i < 7; i++) {
    const x = 3.35 + i * 0.44;
    const r = rng(i + 113);
    p.anim(x, ty, 0.12, r(), 1);
    holly(p, x, ty + 0.16 + (i % 2) * 0.12, 0.36 + (i % 3) * 0.05, 1.57 + (r() - 0.5) * 0.9, i + 3, i % 3 === 1 ? FRESH : LEAF);
  }
  p.still();
  for (let i = 0; i < 5; i++) {
    const r = rng(i + 131);
    const x = 3.55 + i * 0.6;
    p.anim(x, ty + 0.2, 0.1, r(), 0, WAKE);
    bloom(p, x, ty + 0.2 + r() * 0.12, 0.13, { n: 5, kind: 'round', fat: 1.05, tones: CREAM, rot: r() * 6, eye: 0.26, heart: R.vivid1 });
  }
  p.still();
  // heather at the foot of the slates
  p = D.on('facade');
  for (let i = 0; i < 7; i++) spike(p, 6.15 + i * 0.16, G.cornice.y1 - 0.02, 0.42 + (i % 3) * 0.1, 0.16, 141 + i, i % 2 ? PETAL : BUD, (i - 3) * 0.06);
  // what the last sun brings up: this layer rises out of the ridge in the final beat
  p = D.on('sun');
  sunflower(p, 3.5, ty - 0.05, 1.25, 0.36, 151, -0.1);
  sunflower(p, 4.55, ty - 0.05, 1.9, 0.5, 152, 0.08);
  sunflower(p, 5.6, ty - 0.05, 1.5, 0.42, 153, 0.12);
  p = D.on('sun');
  sunflower(p, 4.05, ty - 0.05, 0.95, 0.3, 154, 0.05);
  sunflower(p, 5.1, ty - 0.05, 1.05, 0.33, 155, -0.06);
  for (let i = 0; i < 6; i++) poppy(p, 3.2 + i * 0.56, ty - 0.04, 0.42 + (i % 3) * 0.12, 0.17, 156 + i, BUD);
}

/** The frame's own garden: large leaves and flowers close to the eye, in colour and in focus. */
function foreground(D: Dressing): void {
  const near = (layer: string, x: number, y: number, cx: number, cy: number, f: (p: Pen) => void) => {
    const c = D.at(layer, x, y, cx, cy);
    const p = D.on(layer);
    p.push(c[0], c[1]);
    f(p);
    p.pop();
  };
  const left = (y: number, cy: number, f: (p: Pen) => void, x = -0.05) => near('near', x, y, 6, cy, f);
  const right = (y: number, cy: number, f: (p: Pen) => void, x = 12.05) => near('nearRight', x, y, 6, cy, f);

  // underground
  near('near', 0.15, -14.7, 5.6, -7.4, (p) => {
    fernCrown(p, 0.1, 0, 2.3, 7, 201, { tones: [NIGHT, NIGHT, DEEP], dir: 1.25, spread: 2.1 });
    toadstools(p, 0.55, -0.1, 1.55, 202, PETAL, 0.4);
  });
  near('near', 11.4, -14.7, 5.6, -7.4, (p) => {
    fernCrown(p, 0, 0, 2.2, 7, 203, { tones: [NIGHT, NIGHT, DEEP], dir: 1.9, spread: 2.1 });
    lightBells(p, -0.5, 0, 1.9, -1, 5, 204, BUD);
    toadstools(p, -0.1, -0.1, 1.2, 205, PETAL, 0.4);
  });
  // the street: great leaves, foxgloves and hydrangeas at both corners
  left(-1.35, 6, (p) => {
    hosta(p, 0.2, 0, 1.35, 7, 211, { kind: 'monstera', dir: 1.35, spread: 2 });
    spike(p, 0.95, 0.1, 2.3, 0.52, 212, PETAL, 0.04);
    spike(p, 1.4, 0.05, 1.85, 0.46, 213, BUD, -0.06);
    hydrangea(p, 0.5, -0.1, 2.0, 1.1, 214, [BUD, PETAL]);
  });
  right(-1.35, 6, (p) => {
    hosta(p, 0, 0, 1.3, 7, 215, { kind: 'monstera', dir: 1.8, spread: 2 });
    fernCrown(p, -0.9, 0, 1.5, 6, 216, { dir: 1.9, spread: 1.8 });
    hydrangea(p, -0.35, -0.1, 1.9, 1.2, 217, [PETAL, BUD]);
  });
  // big leaves and flowers hang on the two trunks, a cluster for every height
  const cluster = (kind: number, d: number, seed: number) => (p: Pen) => {
    const inward = d > 0 ? 0.25 : Math.PI - 0.25;
    const rnd = rng(seed);
    if (kind === 0) {
      hosta(p, 0, 0, 1.0, 7, seed, { kind: 'monstera', dir: inward, spread: 2.6 });
      for (let i = 0; i < 4; i++) {
        p.anim(d * (0.25 + i * 0.22), -0.1 + (i % 2) * 0.3, 0.12, rnd(), 0, WAKE);
        gardenRose(p, d * (0.2 + i * 0.24), -0.12 + (i % 2) * 0.34, 0.21 - i * 0.015, i + seed, i % 3 === 1 ? CREAM : PETAL);
      }
    } else if (kind === 1) {
      fernCrown(p, 0, 0, 1.35, 7, seed, { dir: inward, spread: 2.5 });
      for (let i = 0; i < 5; i++) {
        p.anim(d * (0.15 + i * 0.2), -0.05 + (i % 2) * 0.26, 0.12, rnd(), 0, WAKE);
        bloom(p, d * (0.12 + i * 0.2), -0.08 + (i % 2) * 0.28, 0.2 - i * 0.014, { n: 5, tones: i % 3 === 2 ? BUD : PETAL, rot: rnd() * 6 });
      }
    } else {
      hosta(p, 0, 0, 0.95, 8, seed, { kind: 'hosta', dir: inward, spread: 2.8 });
      for (let i = 0; i < 4; i++) raceme(p, d * (0.1 + i * 0.26), -0.12, 1.15 - i * 0.18, 0.36, seed + i, i % 2 ? BUD : PETAL);
    }
    p.still();
  };
  left(6.6, 10, cluster(2, 1, 221), 0.05);
  right(5.3, 8, cluster(1, -1, 222), 12.1);
  left(10.0, 13, cluster(1, 1, 223), 0.0);
  right(11.4, 13, cluster(0, -1, 224), 12.15);
  left(16.0, 16, cluster(0, 1, 225), 0.0);
  right(15.6, 16.5, cluster(2, -1, 226), 12.15);
  left(17.3, 22.6, cluster(1, 1, 227), 0.1);
  right(21.4, 21, cluster(1, -1, 228), 12.1);
  left(24.4, 22.6, cluster(2, 1, 229), -0.1);
  // flowers in the hanging crowns
  const big: Draw = (q, x, y, i, r) =>
    i % 3 === 1 ? gardenRose(q, x, y, 0.27 + r() * 0.05, i, i % 2 ? BUD : PETAL) : spray(q, x, y, 0.185, i, r, i % 4 === 3 ? CREAM : PETAL);
  const crown = (layer: string, x: number, y: number, cx: number, cy: number, w: number, h: number, n: number, seed: number) => near(layer, x, y, cx, cy, (p) => sprinkle(p, 0, 0, w, h, n, seed, big));
  crown('near', 0.1, 13.3, 6, 6, 4.2, 2.6, 7, 231);
  crown('nearRight', 12.0, 13.6, 6, 6, 3.8, 2.3, 6, 232);
  crown('nearRight', 12.3, 9.2, 6, 7, 2.2, 2.0, 4, 233);
  crown('near', -0.2, 20.0, 6, 13, 3.6, 2.8, 6, 234);
  crown('nearRight', 12.1, 18.4, 6, 11.5, 3.4, 2.6, 6, 235);
  crown('nearRight', 12.4, 24.6, 6, 17, 3.2, 2.4, 5, 236);
  crown('near', -0.1, 29.7, 6, 22.6, 4.2, 2.6, 6, 237);
  crown('nearRight', 12.1, 29.9, 6, 22.6, 4.0, 2.4, 6, 238);
  crown('nearTree', 11.4, 26.6, 17.4, 19.6, 4.4, 2.4, 6, 239);
  crown('nearTree', 23.6, 26.4, 17.4, 19.6, 3.8, 2.0, 5, 240);
  // by the wire and the tree: plumes the wind leans on, and a bough of blossom overhead
  // their feet stay below the frame however low the camera hangs
  near('nearTree', 11.6, 9.3, 17.4, 18.2, (p) => {
    for (let i = 0; i < 7; i++) plume(p, -0.6 + i * 0.32, 0, 3.5 + ((i * 7) % 4) * 0.34, 0.24, 241 + i, i % 3 === 1 ? R.petal1 : R.bud1);
    hosta(p, 0.3, 0.3, 1.7, 8, 249);
  });
  near('nearTree', 22.9, 9.9, 17.4, 18.2, (p) => {
    hosta(p, 0.1, 0, 2.0, 7, 250, { kind: 'monstera', dir: 1.8, spread: 2 });
    fernCrown(p, -0.9, 0, 2.3, 6, 251, { dir: 1.9, spread: 1.8 });
    for (let i = 0; i < 5; i++) {
      p.anim(-0.9 + i * 0.4, 1.0, 0.12, 0.2 * i, 0, WAKE);
      trumpet(p, -0.95 + i * 0.42, 0.95 + (i % 2) * 0.42, 0.27, i, i % 3 === 1 ? BUD : PETAL);
    }
    p.still();
  });
  near('nearTree', 11.6, 25.6, 17.4, 19.4, (p) => blossomBough(p, [-0.6, 0.5, 0.9, 0.1, 2.2, -0.25, 3.3, -0.9], 252, 0.19, PETAL, 1.1));
}

/** Plants behind the climb. */
export function plantBehind(D: Dressing): void {
  underground(D);
  street(D);
  balconies(D);
  attic(D);
  rooftops(D);
  roof(D);
  tree(D);
}

export const plantFront = foreground;
