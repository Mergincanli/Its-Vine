// Dresses the level. Solid pieces are drawn from the same records the physics uses, with the
// full dark line and a lit top edge; everything else is drawn in softer line, so a glance
// says what will hold. Each stretch of the climb is composed as its own picture.

import { scroll } from '../art/curl.ts';
import { ivy, mass, puff, softInk, sprig } from '../art/locks.ts';
import { ROLE as R, type Tone } from '../art/palette.ts';
import { Pen, arc, circle, ellipse, hash2, rect, ribbon, rng, smooth } from '../art/pen.ts';
import { kit } from '../art/kit/index.ts';
import '../art/kit/all.ts';
import { blades, braid, hedge, limb, strands } from '../art/kit/foliage.ts';
import { WALL_INK, basketArm, bracket, brickwork, chimneyPot, cornice, engrave, hold, icicles, ladder, slates, snowCap, tallWindow } from '../art/kit/house.ts';
import { contactGlow, ember, sparkle } from '../art/kit/light.ts';
import { birdMark } from '../art/kit/life.ts';
import { cloud, lightColumns, moon, neighbour, skyline, spire, streaks } from '../art/kit/sky.ts';
import { insulator, ironPost, lanternHead, roadSign, twinHead } from '../art/kit/street.ts';
import { moss } from '../art/kit/moss.ts';
import { root } from '../art/kit/under.ts';
import type { Level, Piece, Shape } from '../sim/types.ts';
import { holdEdges } from './edges.ts';
import { G } from './house.ts';
import { plantBehind, plantFront } from './plant.ts';

/** Clusters of drawing per layer, in painter's order. Each cluster is culled on its own. */
export class Dressing {
  layers: Record<string, Pen[]> = {};
  parallax: Record<string, number>;
  /** Blurred foreground: where to hang each card, in its own parallax layer. */
  blur: { x: number; y: number; kind: number; flip: number; scale: number; cx: number; cy: number }[] = [];

  constructor(parallax: Record<string, number>) {
    this.parallax = parallax;
    for (const k of Object.keys(parallax)) this.layers[k] = [];
  }

  /** Start a new cluster on a layer. */
  on(layer: string): Pen {
    const p = new Pen();
    this.layers[layer].push(p);
    return p;
  }

  /** Where to draw on a layer so that it shows at world (x, y) when the camera is at (cx, cy). */
  at(layer: string, x: number, y: number, cx: number, cy: number): [number, number] {
    const k = 1 - this.parallax[layer];
    return [x - cx * k, y - cy * k];
  }
}

function bounds(shapes: Shape[]): { x0: number; y0: number; x1: number; y1: number } {
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  const add = (x: number, y: number) => {
    b.x0 = Math.min(b.x0, x);
    b.y0 = Math.min(b.y0, y);
    b.x1 = Math.max(b.x1, x);
    b.y1 = Math.max(b.y1, y);
  };
  for (const s of shapes) {
    if (s.t === 'box') {
      add(s.x - s.w / 2, s.y - s.h / 2);
      add(s.x + s.w / 2, s.y + s.h / 2);
    } else if (s.t === 'circle') {
      add(s.x - s.r, s.y - s.r);
      add(s.x + s.r, s.y + s.r);
    } else if (s.t === 'cap') {
      add(Math.min(s.ax, s.bx) - s.r, Math.min(s.ay, s.by) - s.r);
      add(Math.max(s.ax, s.bx) + s.r, Math.max(s.ay, s.by) + s.r);
    } else for (let i = 0; i < s.pts.length; i += 2) add(s.pts[i], s.pts[i + 1]);
  }
  return b;
}

/** Draw one solid piece from its record. Moving pieces are drawn live instead. */
export function drawPiece(pen: Pen, p: Piece): void {
  const b = bounds(p.shapes);
  const w = b.x1 - b.x0;
  const cx = (b.x0 + b.x1) / 2;
  const s0 = p.shapes[0];
  switch (p.kit) {
    case 'soil':
    case 'pavement':
    case 'street':
      return; // drawn with the ground
    case 'root-beam': {
      const dir = (p.art?.dir as number) ?? 1;
      const y = (b.y0 + b.y1) / 2;
      const a = dir > 0 ? b.x0 - 0.5 : b.x1 + 0.5;
      const z = dir > 0 ? b.x1 - 0.16 : b.x0 + 0.16;
      const path: number[] = [];
      for (let i = 0; i <= 5; i++) path.push(a + ((z - a) * i) / 5, y + Math.sin(i * 1.9 + p.id.length) * 0.035);
      // the side roots hang below and above without pretending to hold anything
      for (let i = 0; i < 4; i++) {
        const x = a + (z - a) * (0.24 + i * 0.2);
        pen.line(scroll(x, y - 0.14, -Math.PI / 2 + dir * (0.3 - i * 0.1), 0.34 + (i % 2) * 0.14, i % 2 ? 1 : -1, 1.2), false, 1.1, softInk(R.grip0, 0.45));
      }
      const pts = smooth(path, false, 6);
      const body = ribbon(pts, (u) => (b.y1 - b.y0) * (1.06 - 0.1 * u));
      pen.fill(body, R.grip0);
      for (const f of [0.2, 0.02, -0.14]) pen.line(pts.map((v, i) => (i % 2 ? v + f * (0.7 + 0.3 * Math.sin(i)) : v)).slice(4, -8), false, 0.8, softInk(R.grip0, 0.4));
      pen.fill(ribbon(pts.map((v, i) => (i % 2 ? v + (b.y1 - b.y0) * 0.43 : v)), 0.055), R.grip1);
      pen.line(body, true, 1.25);
      // the end winds up into a boss
      const ex = z + dir * 0.02;
      const boss = circle(ex, y + 0.015, (b.y1 - b.y0) * 0.53, 24);
      pen.fill(boss, R.grip0).line(boss, true, 1.25);
      pen.line(scroll(ex - dir * 0.15, y - 0.08, dir > 0 ? 0.5 : Math.PI - 0.5, 0.3, dir, 1.35), false, 1.1);
      return;
    }
    case 'flagstone':
      return;
    case 'step': {
      const i = (p.art?.i as number) ?? 0;
      const last = i === G.steps - 1;
      pen.fill(rect(b.x0, b.y0, b.x1, b.y1), R.grip0);
      for (const t of [0.24, 0.42, 0.6]) pen.line([b.x0 + 0.03, b.y0 + (b.y1 - b.y0) * t, last ? b.x1 - 0.03 : Math.min(b.x1, b.x0 + 0.4), b.y0 + (b.y1 - b.y0) * t], false, 0.8, softInk(R.grip0, 0.3));
      pen.fill(rect(b.x0 - 0.05, b.y1 - 0.075, b.x1 + (last ? 0.05 : 0), b.y1), R.grip1);
      pen.line([b.x0, b.y0, b.x0, b.y1 - 0.075], false, 1.25);
      pen.line([b.x1, b.y1 - 0.075, b.x0 - 0.05, b.y1 - 0.075, b.x0 - 0.05, b.y1, b.x1 + (last ? 0.05 : 0), b.y1], false, 1.25);
      if (last) pen.line([b.x0, b.y0, b.x1, b.y0, b.x1, b.y1], false, 1.25);
      return;
    }
    case 'handrail':
      if (s0.t === 'cap') kit(pen, 'handrail', 0, 0, { ax: s0.ax, ay: s0.ay, bx: s0.bx, by: s0.by, r: s0.r });
      return;
    case 'railing-post':
      kit(pen, 'newel', 0, 0, b);
      return;
    case 'door-hood': {
      const h = b.y1 - b.y0;
      hold(pen, b.x0, b.y0, b.x1, b.y1, R.grip0, R.grip1, 0.08);
      pen.line([b.x0, b.y1 - 0.16, b.x1, b.y1 - 0.16]);
      pen.line([b.x0, b.y0 + 0.12, b.x1, b.y0 + 0.12]);
      const n = 17;
      for (let i = 0; i < n; i++) pen.shape(rect(b.x0 + 0.05 + (i / n) * (w - 0.08), b.y1 - 0.27, b.x0 + 0.05 + ((i + 0.55) / n) * (w - 0.08), b.y1 - 0.17), R.grip1, 0.9);
      for (const f of [0.18, 0.5, 0.82]) engrave(pen, b.x0 + w * f, b.y0 + h * 0.38, 0.13, 0.95);
      return;
    }
    case 'bay-roof':
      if (s0.t === 'poly') kit(pen, 'glass-roof', 0, 0, { pts: s0.pts });
      return;
    case 'hood': {
      hold(pen, b.x0, b.y0, b.x1, b.y1, R.grip0, R.grip1, 0.07);
      pen.line([b.x0 + 0.04, b.y0 + 0.09, b.x1 - 0.04, b.y0 + 0.09]);
      const n = Math.round(w / 0.17);
      for (let i = 0; i < n; i++) pen.line([b.x0 + ((i + 0.5) / n) * w, b.y0 + 0.1, b.x0 + ((i + 0.5) / n) * w, b.y1 - 0.08], false, 0.8, softInk(R.grip0, 0.3));
      return;
    }
    case 'sill':
      for (const x of [b.x0 + 0.2, b.x1 - 0.2]) bracket(pen, x, b.y0 + 0.01, 0.13, 0.28, x < cx ? 1 : -1, R.grip0, 1);
      hold(pen, b.x0, b.y0, b.x1, b.y1, R.grip0, R.grip1, 0.06);
      return;
    case 'surround': {
      hold(pen, b.x0, b.y0, b.x1, b.y1, R.grip0, R.grip0);
      const n = Math.round((b.y1 - b.y0) / 0.36);
      for (let i = 0; i < n; i++) {
        const y = b.y0 + (i / n) * (b.y1 - b.y0);
        pen.line([b.x0, y, b.x1, y]);
        if (i % 2 === 0) pen.fill(rect(b.x1 - 0.06, y + 0.035, b.x1 - 0.015, y + (b.y1 - b.y0) / n - 0.035), R.grip1);
      }
      return;
    }
    case 'balcony':
      kit(pen, 'balcony', 0, 0, { ...b, rail: 0.8 });
      return;
    case 'awning':
      if (s0.t === 'poly') kit(pen, 'awning', 0, 0, { x0: s0.pts[0], y0: s0.pts[1], x1: s0.pts[2], y1: s0.pts[5], drop: 0.2, inset: s0.pts[2] - s0.pts[4] });
      return;
    case 'downpipe':
      kit(pen, 'downpipe', 0, 0, b);
      return;
    case 'pipe-jog':
      hold(pen, b.x0, b.y0, b.x1, b.y1, R.grip0, R.grip1, 0.06);
      for (const x of [b.x0 - 0.03, b.x0 + 0.62, b.x1 - 0.16]) pen.shape(rect(x, b.y0 - 0.035, x + 0.11, b.y1 + 0.035), R.grip1);
      return;
    case 'gutter':
      for (const x of [b.x0 + 0.16, b.x1 - 0.16]) pen.line(scroll(x, b.y0, -Math.PI / 2, 0.28, x < cx ? 1 : -1, 1.2), false, 1.3);
      hold(pen, b.x0, b.y0, b.x1, b.y1, R.grip0, R.grip1, 0.05);
      return;
    case 'hanging-sign':
      return;
    case 'ladder':
      ladder(pen, (G.ladder.x0 + G.ladder.x1) / 2, G.ladder.y0, G.ladder.y1, G.ladder.x1 - G.ladder.x0 - 0.07);
      return;
    case 'fire-escape':
      kit(pen, 'fire-escape', 0, 0, { ...b, rail: 0.8 });
      return;
    case 'pole':
      pen.fill(rect(b.x0, b.y0, b.x1, b.y1), R.grip2);
      pen.fill(rect(b.x1 - 0.07, b.y0, b.x1 - 0.015, b.y1), R.grip1);
      pen.line(rect(b.x0, b.y0, b.x1, b.y1), true, 1.25);
      return;
    case 'pole-arm':
      hold(pen, b.x0, b.y0, b.x1, b.y1);
      for (const x of [b.x1 - 0.5, b.x1 - 0.18]) insulator(pen, x, b.y1, 1);
      return;
    case 'trunk':
      braid(pen, cx, b.y0, b.y1, w * 0.98, [R.grip0, R.grip2, R.grip1, R.grip2, R.grip0], 3.4);
      return;
    case 'branch': {
      const y = (b.y0 + b.y1) / 2;
      const h = b.y1 - b.y0;
      const path: number[] = [];
      const n = 6;
      for (let i = 0; i <= n; i++) path.push(b.x1 + 0.4 - ((b.x1 + 0.4 - b.x0) * i) / n, y + Math.sin(i * 2.1 + b.y0) * 0.03);
      limb(pen, path, h * 1.12, h * 0.8, R.grip0, Math.round(b.y0));
      pen.line(scroll(b.x0 + 0.1, y, Math.PI, 0.32, 1, 1.2), false, 1.4);
      return;
    }
    case 'lamp-arm':
      pen.push(cx, b.y1);
      twinHead(pen, w / 2, b.y1 - b.y0, b.y1 - G.twin.headY);
      pen.pop();
      return;
    case 'cornice':
      cornice(pen, b.x0 + 0.16, b.y0, b.x1 - 0.16, b.y1);
      return;
    case 'icicles':
      icicles(pen, b.x0, b.y0, b.x1, b.y1, 3);
      return;
    case 'basket-arm':
      basketArm(pen, b.x0, b.y0, b.x1, b.y1);
      return;
    case 'snow-cap':
      snowCap(pen, b.x0, b.y0, b.x1, b.y1 + 0.06, b.x0);
      return;
    case 'slate-hip': {
      if (s0.t !== 'poly') return;
      const q = s0.pts;
      pen.fill(q, R.grip0);
      const n = 15;
      for (let i = 0; i < n; i++) {
        const t = i / n;
        const xa = q[0] + (q[6] - q[0]) * t;
        const xb = q[2] + (q[4] - q[2]) * t;
        const y = q[1] + (q[5] - q[1]) * t;
        const a = arc((xa + xb) / 2, y + 0.14, (xb - xa) / 2, Math.PI, Math.PI * 2, 8, 0.14);
        // slates of one stone, each with a lit lip: stripes would say that it bounces
        if (i % 2) pen.fill([xa, y + 0.3, ...a, xb, y + 0.3], [R.grip0, R.grip2, 0.3]);
        const lip = arc((xa + xb) / 2, y + 0.19, (xb - xa) / 2, Math.PI * 1.08, Math.PI * 1.92, 8, 0.14);
        pen.line(lip, false, 2.2, R.grip1);
        pen.line(a, false, 1);
      }
      pen.line(q, true, 1.25);
      return;
    }
    case 'roof-deck':
      hold(pen, b.x0, b.y0, b.x1, b.y1, R.grip0, R.grip1, 0.06);
      for (let x = b.x0 + 0.3; x < b.x1; x += 0.4) pen.line([x, b.y0, x, b.y1 - 0.06], false, 0.8);
      return;
    case 'water-tower':
      kit(pen, 'water-tower', cx, G.deck.y, { w, h: b.y1 - b.y0, legs: b.y0 - G.deck.y });
      return;
    case 'chimney':
      kit(pen, 'chimney', 0, 0, b);
      return;
    case 'chimney-pot':
      chimneyPot(pen, cx, b.y0, w * 0.98, b.y1 - b.y0);
      return;
    case 'snow-gable':
      if (s0.t === 'poly') {
        const q = s0.pts;
        pen.grad(smooth([q[0] - 0.06, q[1] - 0.05, q[0] + 0.2, q[1] - 0.09, (q[0] + q[2]) / 2, q[1] - 0.03, q[2] - 0.2, q[1] - 0.1, q[2] + 0.06, q[1] - 0.05, q[2] - 0.02, q[1] + 0.1, q[4] + 0.12, q[5] - 0.02, q[4], q[5] + 0.03, q[4] - 0.12, q[5] - 0.02, q[0] + 0.02, q[1] + 0.1], true, 3), R.snow1, R.snow0, 0, q[1], 0, q[5]);
      }
      return;
    case 'window-box':
      return; // live: it is empty until the end
    default:
      for (const s of p.shapes) {
        const tone = p.tag === 'grip' ? R.grip0 : p.tag === 'slip' ? R.metal0 : R.red;
        if (s.t === 'box') {
          const q = rect(s.x - s.w / 2, s.y - s.h / 2, s.x + s.w / 2, s.y + s.h / 2);
          if (p.tag === 'slip') pen.grad(q, R.metal0, R.metal1, 0, s.y - s.h / 2, 0, s.y + s.h / 2);
          else hold(pen, s.x - s.w / 2, s.y - s.h / 2, s.x + s.w / 2, s.y + s.h / 2, tone);
        } else if (s.t === 'poly') pen.shape(s.pts, tone);
        else if (s.t === 'circle') pen.shape(circle(s.x, s.y, s.r), tone);
        else pen.shape(ribbon([s.ax, s.ay, s.bx, s.by], s.r * 2), tone);
      }
  }
}

/** A flat shadow under something that stands proud of the wall. */
function castShadow(pen: Pen, x0: number, x1: number, y: number, d: number): void {
  pen.fill([x0 - d * 0.35, y - d, x1 - d * 0.35, y - d, x1, y, x0, y], R.wall0);
}

export function dressHouse(level: Level, parallax: Record<string, number>): Dressing {
  const D = new Dressing(parallax);
  sky(D);
  distance(D);
  underground(D);
  street(D);
  house(D);
  roof(D);
  garden(D);
  canopy(D);
  plantBehind(D);
  solids(D, level);
  frame(D);
  plantFront(D);
  return D;
}

// ---------------------------------------------------------------- far away

function sky(D: Dressing): void {
  const rnd = rng(77);
  const pen = D.on('moon');
  pen.lines = false;
  // the moon keeps its place in the sky: it stands over the branch tip in the tree and over
  // the ridge on the roof, and hides behind the house in between
  const m = D.at('moon', 15.1, 23.3, 17.4, 19.6);
  pen.push(m[0], m[1]);
  moon(pen, 1.25);
  pen.pop();
  const put = (x: number, y: number, f: (p: Pen) => void) => {
    const c = D.at('moon', x, y, 6, 6);
    pen.push(c[0], c[1]);
    f(pen);
    pen.pop();
  };
  put(1.4, 11.0, (p) => streaks(p, 6, 3, R.cloud, 0.5));
  put(10.6, 8.6, (p) => streaks(p, 6, 5, R.cloud, 0.5));
  put(4.6, 7.0, (p) => streaks(p, 9, 8, R.cloud, 0.42));
  const big = D.on('moon');
  for (const [x, y, w, h, s] of [
    [0.6, 2.4, 6.5, 1.5, 3],
    [11.4, 3.2, 7.5, 1.9, 5],
    [5.6, 1.4, 8.5, 1.3, 8],
  ]) {
    const c = D.at('moon', x, y, 6, 6);
    big.push(c[0], c[1]);
    cloud(big, w, h, s, [R.cloud, [R.cloud, R.sky1, 0.34]], 0.92);
    big.pop();
  }
  const stars = D.on('moon');
  for (let i = 0; i < 34; i++) {
    const c = D.at('moon', rnd() * 13 - 0.5, 5.5 + rnd() * 8.4, 6, 6);
    if (i % 4 === 0) sparkle(stars, c[0], c[1], 0.09 + rnd() * 0.09, R.snow0);
    else stars.fill(circle(c[0], c[1], 0.018 + rnd() * 0.016, 6), R.snow0);
  }
}

function distance(D: Dressing): void {
  const rnd = rng(131);
  {
    const b = D.at('skyline', 0, 2.6, 6, 6);
    const back = D.on('skyline');
    back.lines = false;
    lightColumns(back, b[0] - 8, b[0] + 24, b[1], 8.5, 5, 0.26);
    skyline(back, b[0] - 9, b[0] + 25, b[1], 7.2, 11, [
      [R.far2, R.sky2, 0.55],
      [R.far2, R.sky2, 0.15],
    ]);
    const sp = D.at('skyline', 1.05, 2.6, 6, 6);
    back.push(sp[0], sp[1]);
    spire(back, 1.15, 9.2, [R.far2, R.far1, 0.4]);
    back.pop();
    const sp2 = D.at('skyline', 13.2, 14.6, 17.4, 19.6);
    back.push(sp2[0], sp2[1]);
    spire(back, 1.0, 7.4, [R.far2, R.far1, 0.4]);
    back.pop();
    const front = D.on('skyline');
    front.lines = false;
    front.mist(rect(b[0] - 12, b[1] - 1, b[0] + 28, b[1] + 3.4), R.cloud, 0, b[1] - 1, 0, b[1] + 3.4, 0.55, 0);
    skyline(front, b[0] - 9, b[0] + 25, b[1] - 1.6, 5.4, 23, [R.far1]);
    front.fill(rect(b[0] - 12, b[1] - 14, b[0] + 28, b[1] - 1.58), R.far1);
    for (let i = 0; i < 9; i++) {
      const p = D.at('skyline', 9 + rnd() * 6, 21 + rnd() * 3.5, 15, 19);
      birdMark(front, p[0], p[1], 0.09 + rnd() * 0.07, R.far0);
    }
  }
  {
    // a line of park trees, tone on tone, with mist at their feet
    const b = D.at('far', 0, 1.6, 6, 6);
    const pen = D.on('far');
    pen.lines = false;
    const T: Tone[] = [R.far0, [R.far0, R.far1, 0.35], [R.far0, R.far1, 0.7]];
    pen.mist(rect(b[0] - 9, b[1], b[0] + 26, b[1] + 4.4), R.cloud, 0, b[1], 0, b[1] + 4.4, 0.45, 0);
    for (let i = 0; i < 15; i++) {
      const x = b[0] - 7 + i * 2.05 + rnd() * 0.6;
      const r = 1.0 + rnd() * 0.55;
      puff(pen, x, b[1] + 1.3 + rnd() * 1.2, r * 1.15, r, { seed: 60 + i, lineless: true, tones: T, base: R.far0, sprigs: 0, lock: r * 0.62 });
    }
    pen.fill(rect(b[0] - 9, b[1] - 14, b[0] + 26, b[1] + 1.1), R.far0);
    const mist = D.on('far');
    mist.mist(rect(b[0] - 9, b[1] - 1.2, b[0] + 26, b[1] + 1.9), R.cloud, 0, b[1] - 1.2, 0, b[1] + 1.9, 0.5, 0);
    mist.alpha(0.5).fill(rect(b[0] - 9, b[1] - 14, b[0] + 26, b[1] - 1.2), R.cloud).alpha(1);
  }
  {
    // brick-red neighbours, half in shade
    const a = D.at('neighbours', -1.35, 0, 6, 6);
    let pen = D.on('neighbours');
    pen.push(a[0], a[1] - 6);
    neighbour(pen, 4.1, 15.6, 5, { lit: 0.42, split: 0.35, roof: 'mansard' });
    pen.pop();
    const b = D.at('neighbours', 13.35, 0, 6, 6);
    pen = D.on('neighbours');
    pen.push(b[0], b[1] - 6);
    neighbour(pen, 4.3, 14.4, 9, { lit: 0.4, split: 0.5 });
    pen.pop();
    // rooftops under the wire
    for (const [x, w, h, s, roof] of [
      [11.9, 3.2, 6.4, 21, 'mansard'],
      [15.2, 2.9, 4.9, 22, 'flat'],
    ] as [number, number, number, number, 'flat' | 'mansard'][]) {
      const c = D.at('neighbours', x, 6.8, 17.4, 19.6);
      pen = D.on('neighbours');
      pen.push(c[0], c[1] - 6);
      neighbour(pen, w, h + 6, s, { lit: 0.6, split: 0.4, roof });
      pen.pop();
    }
    const t = D.at('neighbours', 15.4, 12.9, 17.4, 19.6);
    pen = D.on('neighbours');
    kit(pen, 'water-tower', t[0], t[1], { w: 1.1, h: 1.1, legs: 0.7 });
    const low = D.on('neighbours');
    const q = D.at('neighbours', 0, 0, 6, 6);
    low.mist(rect(q[0] - 8, q[1] - 1, q[0] + 30, q[1] + 3.6), R.cloud, 0, q[1] - 1, 0, q[1] + 3.6, 0.6, 0);
    low.alpha(0.6).fill(rect(q[0] - 8, q[1] - 9, q[0] + 30, q[1] - 1), R.cloud).alpha(1);
  }
}

// ---------------------------------------------------------------- under the pavement

function underground(D: Dressing): void {
  const rnd = rng(17);
  let pen = D.on('facade');
  pen.ink = [R.ink, R.soil1, 0.2];
  pen.fill(rect(-9, -22, 34, 0), R.soil1);
  // strata: broad waves of a second tone, with lines that follow them
  for (let k = 0; k < 7; k++) {
    const y = -2.2 - k * 2.5;
    const top: number[] = [];
    const bot: number[] = [];
    for (let i = 0; i <= 44; i++) {
      const x = -9 + i;
      const u = Math.sin(x * 0.42 + k * 1.7) * 0.42 + Math.sin(x * 0.17 + k) * 0.5;
      top.push(x, y + u);
      bot.unshift(x, y + u - 0.55 - 0.4 * Math.sin(x * 0.31 + k * 2.3));
    }
    pen.fill([...top, ...bot], R.soil2);
    for (const d of [0.16, 0.34, -0.8]) {
      const l: number[] = [];
      for (let i = 4; i < 40; i++) l.push(top[i * 2], top[i * 2 + 1] + d + Math.sin(i * 0.9) * 0.05);
      pen.line(smooth(l, false, 2), false, 0.8, [R.soil2, R.wall3, 0.35]);
    }
  }
  // stones and pebbles
  pen = D.on('facade');
  for (let i = 0; i < 90; i++) {
    const x = -4 + rnd() * 20;
    const y = -20 + rnd() * 19;
    if (x > G.shaftL - 0.8 && x < 9 && y > G.floor - 0.7) continue;
    const s = 0.1 + rnd() * rnd() * 0.5;
    const st = smooth([x - s, y, x - s * 0.7, y + s * 0.6, x + s * 0.2, y + s * 0.72, x + s, y + s * 0.2, x + s * 0.8, y - s * 0.5, x - s * 0.4, y - s * 0.6], true, 3);
    const tone = i % 3 ? R.wall2 : R.soil2;
    pen.fill(st, tone).line(st, true, 1, softInk(tone, 0.2));
    if (s > 0.25) pen.line(smooth([x - s * 0.5, y + s * 0.3, x, y + s * 0.42, x + s * 0.4, y + s * 0.2], false, 3), false, 0.8, softInk(tone, 0.5));
  }
  // chambers: somebody's front door, and somebody asleep
  pen = D.on('facade');
  const room = (x: number, y: number, rx: number, ry: number, tone: Tone) => {
    const p: number[] = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const k = 1 + 0.09 * Math.sin(i * 2.4 + x);
      p.push(x + Math.cos(a) * rx * k, y + Math.max(-0.78, Math.sin(a)) * ry * k);
    }
    const s = smooth(p, true, 4);
    pen.fill(s, tone).line(s, true, 1.1);
  };
  room(1.35, -12.0, 2.0, 1.5, R.soil0);
  kit(pen, 'mole-door', 1.2, -13.15, {}, 1.12);
  kit(pen, 'mushrooms', 2.75, -13.12, {}, 0.72);
  kit(pen, 'mushrooms', -0.25, -13.12, {}, 0.5);
  room(9.35, -12.6, 2.3, 1.45, R.soil0);
  kit(pen, 'snake', 9.2, -13.7, {}, 1.18);
  room(5.3, -14.6, 1.5, 0.95, [R.soil0, R.soil1, 0.4]);
  kit(pen, 'fossil', 5.2, -15.5, { r: 0.7, tone: R.trim0 });
  // roots of the street trees, coming down either side in long tresses
  pen = D.on('facade');
  root(pen, [-2.4, 0.2, -1.6, -2.4, 0.6, -3.6, 0.9, -6.2, 2.0, -8.4], 0.72, 0.2, R.wall3, 21, 6, 5);
  root(pen, [-0.6, 0.2, 0.2, -1.4, 1.7, -2.0, 2.5, -3.8], 0.5, 0.14, R.wall3, 24, 4, 4);
  root(pen, [13.4, 0.2, 12.2, -2.2, 10.4, -3.0, 10.4, -6.0, 8.7, -8.6], 0.72, 0.2, R.wall3, 22, 6, 5);
  root(pen, [11.4, 0.2, 11.2, -1.2, 9.7, -1.6, 8.6, -2.8], 0.46, 0.13, R.wall3, 27, 4, 4);
  root(pen, [-3, -9, -1.6, -10.2, -1.6, -13, -0.8, -15.4], 0.5, 0.14, R.wall3, 28, 5, 4);
  root(pen, [14, -9, 12.4, -10.4, 12.6, -13.2, 11.6, -15.6], 0.5, 0.14, R.wall3, 29, 5, 4);
  root(pen, [6.6, -8.7, 6.3, -10.4, 7.1, -11.6, 6.4, -13.2], 0.26, 0.08, R.wall3, 30, 3, 3);
  root(pen, [4.0, -8.7, 4.5, -10.1, 3.6, -11.2, 4.2, -12.6], 0.22, 0.07, R.wall3, 33, 3, 3);
  // fine roots hang in tresses: the same locks as the leaves above, upside down
  const Rt: Tone[] = [R.soil1, R.wall1, R.wall2, R.wall3, [R.wall3, R.petal0, 0.28]];
  const tress = (x: number, y: number, w: number, h: number, seed: number, size: number, tones: Tone[] = Rt) => {
    const p = D.on('facade');
    mass(p, x, y, w, h, { seed, size, tones, base: tones[0], aim: -Math.PI / 2, light: -0.9, sprigs: 0, sway: 0.12, curl: 1.0, shade: 0.3 });
  };
  tress(0.2, -1.5, 5.4, 2.4, 141, 1.05);
  tress(11.6, -1.5, 6.2, 2.4, 142, 1.05);
  tress(2.3, -2.9, 1.7, 2.0, 143, 0.7);
  tress(9.2, -2.5, 1.9, 1.5, 144, 0.7);
  // buried things
  pen = D.on('facade');
  kit(pen, 'buried-key', 1.55, -5.1, {}, 1.15, 0.2);
  kit(pen, 'buried-teacup', 9.5, -4.4, {}, 1.2, -0.1);
  kit(pen, 'buried-coin', 9.1, -7.0, {}, 0.8);
  kit(pen, 'buried-coin', 9.75, -6.75, {}, 0.6);
  kit(pen, 'fossil', 0.4, -8.9, { r: 0.42, tone: R.wall3 });
  kit(pen, 'fossil', 11.1, -8.6, { r: 0.5, tone: R.wall3 });
  kit(pen, 'worm', 10.6, -10.3, {}, 0.9);
  kit(pen, 'worm', 2.3, -10.1, {}, 0.7, 0.5);
  for (let i = 0; i < 16; i++) ember(pen, -0.5 + rnd() * 12, -16 + rnd() * 6, 0.018 + rnd() * 0.02, i % 3 ? R.lit2 : R.third, 0.4);

  // the burrow itself: pale air, with the light pooling at the top where the way out is
  pen = D.on('facade');
  const L = G.shaftL;
  const Rr = G.shaftR;
  pen.fill([...rect(L, G.floor, Rr, -0.3)], R.soil0);
  pen.fill(rect(Rr - 0.02, -4.5, 8.3, -3.4), R.soil0);
  pen.mist(rect(L, -4.6, Rr, -0.3), R.cloud, 0, -4.6, 0, -0.3, 0, 0.4);
  pen.mist(rect(L, G.floor, Rr, G.floor + 2.6), R.glow, 0, G.floor, 0, G.floor + 2.6, 0.5, 0);
  // roots seen through the haze at the back
  pen.ink = [R.ink, R.soil0, 0.55];
  // a hollow beyond the burrow, paler still, with small lights in it
  pen.alpha(0.34).fill(smooth([L + 0.5, -8.3, L + 1.6, -8.75, Rr - 0.7, -8.5, Rr - 0.35, -7.3, Rr - 0.9, -6.1, L + 2.4, -5.9, L + 0.7, -6.6], true, 5), R.cloud);
  pen.alpha(0.3).fill(smooth([L + 0.45, -4.4, L + 0.9, -3.3, L + 2.2, -3.2, Rr - 0.9, -3.45, Rr - 0.4, -4.1, Rr - 1.4, -4.5, L + 1.6, -4.55], true, 5), R.cloud);
  pen.alpha(0.34).fill(smooth([L + 0.4, -2.2, L + 0.7, -0.9, L + 1.8, -0.45, Rr - 1.2, -0.5, Rr - 0.4, -1.4, Rr - 0.7, -2.5, L + 2.6, -2.5], true, 5), R.cloud).alpha(1);
  const Bt: Tone[] = [[R.soil0, R.wall2, 0.75], [R.soil0, R.wall3, 0.8], [R.soil0, R.wall3, 0.4], [R.soil0, R.cloud, 0.25]];
  for (const [x, y, rx, ry, sd] of [
    [L + 0.5, -0.75, 0.75, 0.6, 151],
    [Rr - 0.6, -0.8, 0.9, 0.7, 152],
    [Rr - 0.4, -5.35, 0.62, 0.5, 153],
    [L + 0.45, -7.3, 0.6, 0.45, 154],
    [L + 0.4, -3.3, 0.5, 0.42, 155],
    [Rr - 1.9, -5.3, 0.6, 0.4, 156],
  ]) puff(pen, x, y, rx, ry, { seed: sd, tones: Bt, base: Bt[0], aim: -Math.PI / 2, light: -1.2, sprigs: 0, lock: rx * 0.72, sway: 0.15, curl: 1 });
  root(pen, [L + 0.9, -0.3, L + 1.1, -1.3, L + 0.6, -2.0, L + 1.2, -2.6], 0.14, 0.05, [R.soil0, R.wall3, 0.35], 41, 3, 2);
  root(pen, [Rr - 0.8, -0.3, Rr - 1.0, -1.4, Rr - 0.5, -2.2, Rr - 1.2, -3.2], 0.16, 0.05, [R.soil0, R.wall3, 0.35], 42, 3, 2);
  root(pen, [Rr - 0.5, -5.0, Rr - 0.9, -5.8, Rr - 0.4, -6.7, Rr - 1.0, -7.7], 0.16, 0.05, [R.soil0, R.wall3, 0.35], 44, 3, 2);
  root(pen, [L + 0.5, -5.0, L + 0.8, -5.5, L + 0.5, -6.0, L + 0.9, -6.4], 0.1, 0.04, [R.soil0, R.wall3, 0.35], 45, 2, 2);
  pen = D.on('facade');
  pen.push(3.86, G.floor, 0, 0.8);
  roadSign(pen, 'grow', 0.42);
  pen.pop();
  pen.push(6.72, -4.6, 0, 0.62);
  roadSign(pen, 'drop', 0.3);
  pen.pop();
  // light that lives down here
  pen = D.on('facade');
  for (let i = 0; i < 26; i++) ember(pen, L + 0.3 + rnd() * (Rr - L - 0.6), G.floor + 0.4 + rnd() * 7.8, 0.016 + rnd() * 0.022, i % 4 ? R.lit2 : R.third, 0.5);
  // stones and packed earth line the burrow. Their faces are exactly where the walls are: a
  // continuous lit edge with a full line says this holds.
  const wall = (x: number, y0: number, y1: number, d: number) => {
    let y = y0;
    let i = 0;
    while (y < y1 - 0.04) {
      const k = hash2(i, Math.round(x * 10), 3);
      const h = Math.min(y1 - y, 0.2 + k * k * 0.75);
      const w = 0.16 + hash2(i, Math.round(x * 10), 7) * (0.2 + h * 0.75);
      const p = smooth([x, y, x, y + h, x + d * w * 0.6, y + h * 0.97, x + d * w, y + h * 0.62, x + d * w * 0.86, y + h * 0.2, x + d * w * 0.4, y + 0.01], true, 3, 0.4);
      const tone: Tone = [R.wall1, R.wall2, [R.wall2, R.wall3, 0.5], R.wall1][Math.floor(hash2(i, 5, Math.round(x * 3)) * 4)] as Tone;
      pen.fill(p, tone).line(p, true, 1, softInk(R.wall1, 0.1));
      if (h > 0.4) pen.line(smooth([x + d * w * 0.3, y + h * 0.7, x + d * w * 0.55, y + h * 0.55, x + d * w * 0.5, y + h * 0.3], false, 3), false, 0.8, softInk(R.wall2, 0.5));
      y += h;
      i++;
    }
    pen.fill(rect(Math.min(x, x + d * 0.05), y0, Math.max(x, x + d * 0.05), y1), R.grip1);
    pen.line([x, y0, x, y1], false, 1.35);
  };
  wall(L, G.floor, -0.3, -1);
  wall(Rr, G.floor, -4.5, 1);
  wall(8.3, -4.5, -3.4, 1);
  wall(Rr, -3.4, -0.3, 1);
  const floor = (x0: number, x1: number, y: number, d: number) => {
    let x = x0;
    let i = 0;
    while (x < x1 - 0.04) {
      const k = hash2(i, Math.round(y * 10), 5);
      const w = Math.min(x1 - x, 0.24 + k * k * 0.8);
      const h = 0.14 + hash2(i, Math.round(y * 10), 9) * (0.12 + w * 0.4);
      const p = smooth([x, y, x + w, y, x + w * 0.97, y - d * h * 0.6, x + w * 0.6, y - d * h, x + w * 0.2, y - d * h * 0.86, x + 0.01, y - d * h * 0.4], true, 3, 0.4);
      pen.fill(p, i % 2 ? R.wall2 : R.wall1).line(p, true, 1, softInk(R.wall1, 0.1));
      x += w;
      i++;
    }
    pen.fill(rect(x0, Math.min(y, y - d * 0.05), x1, Math.max(y, y - d * 0.05)), R.grip1);
    pen.line([x0, y, x1, y], false, 1.35);
  };
  floor(L, Rr, G.floor, 1);
  floor(Rr, 8.3, -4.5, 1);
  floor(Rr, 8.3, -3.4, -1);
}

// ---------------------------------------------------------------- the street

function street(D: Dressing): void {
  let pen = D.on('facade');
  // pavement: slabs with a pale worn edge
  for (const [x0, x1, wet] of [
    [-9, 3.62, 0],
    [4.78, 9.8, 0],
    [9.8, 34, 1],
  ]) {
    pen.fill(rect(x0, -0.3, x1, 0), R.grip2);
    if (wet) pen.grad(rect(x0, -0.1, x1, 0), R.metal0, R.metal1, 0, -0.1, 0, 0);
    else {
      pen.fill(rect(x0, -0.07, x1, 0), R.grip1);
      pen.line([x0, 0, x1, 0], false, 1.25);
    }
    let x = Math.ceil(x0 / 0.93) * 0.93;
    while (x < x1 - 0.1) {
      pen.line([x, wet ? -0.1 : 0, x + 0.03, -0.3], false, 1);
      pen.line([x + 0.3, -0.17, x + 0.62, -0.19], false, 0.8, softInk(R.grip2, 0.4));
      x += 0.93;
    }
    pen.line([x0, -0.3, x1, -0.3], false, 1.25);
  }
  // the lamp by the puddle, with its pool of light, and the street's name
  pen = D.on('facade');
  pen.alpha(0.3).fill(ellipse(G.lampX, 0.02, 2.3, 0.14, 34), R.lit2).alpha(1);
}

// ---------------------------------------------------------------- the house front

function house(D: Dressing): void {
  const x0 = G.houseL;
  const x1 = G.houseR;
  const top = G.cornice.y0;
  let pen = D.on('facade');
  pen.ink = WALL_INK;
  pen.fill(rect(x0, 0, x1, top), R.wall1);
  // one hard-edged fall of light across the upper wall, and the shade it leaves
  pen.fill([x0, 9.2, x1, 15.2, x1, top, x0 + 2.2, top, x0, 15.6], [R.wall1, R.wall2, 0.45]);
  pen.fill([x1, 0, x1, 6.4, 6.9, 2.2, 5.9, 0], [R.wall1, R.wall0, 0.7]);
  pen.fill([x0, 5.4, x0 + 3.6, 6.1, x0 + 2.0, 0, x0, 0], [R.wall1, R.wall0, 0.45]);
  // long construction arcs, as if the draughtsman had left them in
  pen.line(arc(1.2, 5.6, 9.4, 0.02, 0.98, 40), false, 0.8, [R.wall1, R.wall3, 0.5]);
  pen.line(arc(11.5, 6.5, 8.9, 1.75, 2.9, 40), false, 0.8, [R.wall1, R.wall3, 0.5]);
  brickwork(pen, x0 + 0.36, 5.9, x1 - 0.36, top - 1.3, 3, WALL_INK, 0.52);

  // rusticated base
  pen = D.on('facade');
  pen.ink = WALL_INK;
  pen.fill(rect(x0 - 0.06, 0, x1 + 0.06, 1.62), R.wall0);
  for (let r = 0; r < 5; r++) {
    const y = r * 0.324;
    pen.line([x0 - 0.06, y + 0.324, x1 + 0.06, y + 0.324]);
    for (let i = 0; i < 10; i++) {
      const x = x0 + (i + (r % 2 ? 0.5 : 0)) * 0.84;
      if (x > x0 + 0.1 && x < x1) pen.line([x, y, x, y + 0.324]);
    }
  }
  // corner quoins
  for (const [q, d] of [
    [x0, 1],
    [x1, -1],
  ]) {
    for (let i = 0; i < 34; i++) {
      const y = 1.9 + i * 0.52;
      if (y > top - 1.4) break;
      const w = i % 2 ? 0.44 : 0.3;
      pen.shape(rect(Math.min(q, q + d * w), y, Math.max(q, q + d * w), y + 0.48), i % 2 ? R.wall2 : [R.wall1, R.wall2, 0.5]);
    }
  }
  // string courses, each a bundle of lines
  for (const [y, h] of [
    [1.62, 0.26],
    [5.62, 0.3],
    [10.12, 0.3],
    [15.0, 0.28],
  ]) {
    pen.shape(rect(x0 - 0.1, y, x1 + 0.1, y + h), R.wall2);
    pen.shape(rect(x0 - 0.15, y + h * 0.66, x1 + 0.15, y + h), [R.wall2, R.wall3, 0.4]);
    pen.line([x0 - 0.1, y + h * 0.22, x1 + 0.1, y + h * 0.22], false, 0.8);
    pen.line([x0 - 0.1, y + h * 0.42, x1 + 0.1, y + h * 0.42], false, 0.8);
  }
  // attic frieze: a carved band of scrolls under the cornice
  pen.shape(rect(x0 - 0.05, top - 1.0, x1 + 0.05, top), R.wall2);
  pen.line([x0, top - 0.9, x1, top - 0.9], false, 0.8);
  for (let i = 0; i < 9; i++) {
    const cx = x0 + 0.5 + i * 0.875;
    engrave(pen, cx, top - 0.5, 0.26, 0.9);
  }
  castShadow(pen, x0, x1, top, 0.42);

  // ------- basement and stoop
  pen = D.on('facade');
  pen.ink = WALL_INK;
  for (const [x, v] of [
    [3.0, 'plant'],
    [4.3, 'unlit'],
  ] as [number, string][]) tallWindow(pen, x, 0.42, 0.72, 0.86, { v, nx: 3, ny: 2, spill: v !== 'unlit' });
  pen.ink = [R.ink, R.wall0, 0.15];
  kit(pen, 'railing', 3.35, 0, { w: 2.5, h: 0.82 });
  pen.ink = WALL_INK;
  // an arch under the landing with a lit area door
  pen.fill([7.15, 0, 9.5, 0, 9.5, 1.5, 7.15, 1.5], R.wall0);
  pen.shape([7.6, 0, 8.8, 0, 8.8, 0.72, ...arc(8.2, 0.72, 0.6, 0, Math.PI, 14, 0.52)], R.wall2);
  pen.fill([7.72, 0, 8.68, 0, 8.68, 0.7, ...arc(8.2, 0.7, 0.48, 0, Math.PI, 14, 0.42)], R.unlit);
  pen.fill([7.95, 0, 8.45, 0, 8.45, 0.86, 7.95, 0.86], R.pane1);
  pen.line([8.2, 0, 8.2, 0.86]).line([7.95, 0.43, 8.45, 0.43]).line(rect(7.95, 0, 8.45, 0.86), true);

  // ------- the front door
  pen = D.on('facade');
  pen.ink = WALL_INK;
  const dx = G.doorX;
  const dy = G.landing.y;
  pen.fill([dx - 1.5, dy, dx + 1.25, dy, dx + 1.25, dy + 1.8, ...arc(dx - 0.12, dy + 1.8, 1.38, 0, Math.PI, 20, 0.62)], [R.wall1, R.glow, 0.3]);
  pen.fill([dx - 1.12, dy, dx + 1.1, dy, dx + 1.1, dy + 1.7, ...arc(dx, dy + 1.7, 1.1, 0, Math.PI, 20, 0.62)], [R.wall1, R.glow, 0.7]);
  pen.push(dx, dy);
  kit(pen, 'door', 0, 0, { w: 1.12, h: 1.86 });
  kit(pen, 'fanlight', 0, 1.95, { w: 1.12, h: 0.4 });
  pen.pop();
  bracket(pen, 7.5, G.hood.y0, 0.3, 0.72, 1, R.wall3);
  bracket(pen, 9.3, G.hood.y0, 0.3, 0.72, -1, R.wall3);
  // porch lamp on a scroll
  pen.ink = R.ink;
  pen.push(9.62, 3.35);
  lanternHead(pen, 0.62);
  pen.pop();
  pen.line(scroll(9.86, 3.2, Math.PI * 0.62, 0.42, 1, 0.9), false, 1.3);
  pen.ink = WALL_INK;
  kit(pen, 'planter', 9.18, dy, { w: 0.46, seed: 5 });

  // ------- windows. Every lit one is somebody's evening.
  const W = (x: number, y: number, w: number, h: number, o: Parameters<typeof tallWindow>[5]) => {
    const p = D.on('facade');
    tallWindow(p, x, y, w, h, o);
  };
  W(G.winX, 2.62, 1.0, 1.92, { v: 'reader', hood: 'none', nx: 3, ny: 4 });
  W(5.62, 2.62, 1.0, 1.92, { v: 'shelf', hood: 'peak', seed: 7, apron: true, ny: 4 });
  W(G.winX, 7.0, 1.0, 2.3, { v: 'cello', hood: 'none', ny: 5 });
  W(5.6, 7.1, 1.1, 2.4, { v: 'party', arch: true, hood: 'arch', seed: 3, apron: true, ny: 3 });
  W(8.75, 7.1, 1.0, 2.1, { v: 'curtain', hood: 'fan', apron: true });
  W(3.42, 11.66, 1.0, 1.9, { v: 'room', hood: 'none', ny: 4 });
  W(4.98, 11.66, 1.0, 1.9, { v: 'lit', hood: 'none', ny: 4, flip: true });
  W(6.86, 11.1, 0.9, 2.1, { v: 'unlit', hood: 'shelf', apron: true });
  W(9.2, 11.1, 0.8, 2.1, { v: 'plant', hood: 'shelf', apron: true });
  W(3.45, 16.34, 1.0, 2.2, { v: 'party', hood: 'peak', seed: 11 });
  W(6.05, 16.34, 1.0, 2.2, { v: 'curtain', hood: 'peak' });
  W(8.6, 16.34, 1.0, 2.2, { v: 'party', hood: 'peak', seed: 6 });
  // medallion between floors
  pen = D.on('facade');
  pen.ink = WALL_INK;
  pen.shape(circle(3.4, 14.32, 0.4, 28), R.wall2);
  pen.line(circle(3.4, 14.32, 0.33, 26), true, 0.8);
  engrave(pen, 3.4, 14.28, 0.17, 1);
  pen.shape([5.9, 14.98, 6.7, 14.98, 6.62, 15.0, 5.98, 15.0], R.wall2);
  // cast shadows of the things that stand out
  for (const [a, b, y, d] of [
    [G.pHood.x0, G.pHood.x1, G.pHood.y0, 0.2],
    [G.balcony.x0, G.balcony.x1, G.balcony.y0, 0.36],
    [G.deckA.x0, G.deckA.x1, G.deckA.y0, 0.24],
    [G.deckB.x0, G.deckB.x1, G.deckB.y0, 0.24],
    [G.gutter.x0, G.gutter.x1, G.gutter.y0, 0.24],
    [G.sill2.x0, G.sill2.x1, G.sill2.y0, 0.18],
    [G.jog.x0, G.jog.x1, G.jog.y0, 0.14],
  ]) castShadow(pen, a, b, y, d);

  // ------- ivy on the corners
  pen = D.on('facade');
  const I: Tone[] = [R.leaf0, R.leaf1, R.leaf2, R.leaf3, R.vivid1];
  ivy(D.on('facade'), [2.05, 0.1, 2.25, 2.2, 2.02, 4.2, 2.3, 6.2], 0.62, { seed: 3, tones: I, sway: 0.25, lit: true });
  ivy(D.on('facade'), [2.2, 8.4, 2.12, 10.6, 2.35, 12.6, 2.1, 14.8, 2.4, 17.2], 0.6, { seed: 4, tones: I, sway: 0.25, lit: true });
  ivy(D.on('facade'), [9.9, 0.1, 9.78, 1.8, 9.92, 4.4, 9.7, 6.6, 9.9, 8.8], 0.62, { seed: 5, tones: I, sway: 0.25, lit: true });
  ivy(D.on('facade'), [9.86, 13.6, 9.72, 15.4, 9.9, 17.6, 9.6, 19.4], 0.5, { seed: 6, tones: I, sway: 0.25, lit: true });
}

function roof(D: Dressing): void {
  let pen = D.on('facade');
  const by = G.cornice.y1;
  const ty = G.deck.y;
  slates(pen, [2.2, by, 9.8, by, 9.1, ty, 2.9, ty], 5, [[R.wall0, R.wall1, 0.6], R.wall1, [R.wall1, R.wall2, 0.6]], [R.ink, R.wall1, 0.2]);
  slates(pen, [2.2, by, 3.3, by, 3.6, ty, 2.9, ty], 9, [R.wall0, R.wall0, [R.wall0, R.wall1, 0.4]], [R.ink, R.wall1, 0.2]);
  // iron cresting along the ridge
  pen = D.on('facade');
  pen.ink = [R.ink, R.wall2, 0.25];
  pen.shape(rect(2.86, ty - 0.12, 6.4, ty + 0.02), R.wall2);
  for (let i = 0; i < 9; i++) {
    const x = 3.05 + i * 0.4;
    for (const d of [-1, 1]) pen.line(scroll(x, ty + 0.02, Math.PI / 2 - d * 0.5, 0.26, d, 1.1), false, 1.1);
    pen.line([x, ty, x, ty + 0.36], false, 1.1);
  }
  // the crow on its finial
  pen.fill([2.92, ty, 3.02, ty, 2.97, ty + 0.9], R.ink);
  pen.fill(circle(2.97, ty + 0.46, 0.07, 10), R.ink);
  kit(pen, 'crow', 2.98, ty + 0.86, {}, 0.55);
  // the dormer: flat light on the slates, then the little house
  pen = D.on('facade');
  const gx = G.gable.x;
  const gy = G.box.y1;
  pen.alpha(0.5).fill(arc(gx, gy + 0.7, 1.75, -0.35, Math.PI + 0.35, 34, 1.7), R.glow);
  pen.alpha(0.75).fill(arc(gx, gy + 0.7, 1.3, -0.45, Math.PI + 0.45, 34, 1.36), R.glow).alpha(1);
  pen.ink = [R.ink, R.wall2, 0.2];
  pen.push(gx, gy - 0.02);
  kit(pen, 'dormer', 0, 0, { w: 1.12, h: G.gable.y0 - gy - 0.24, v: 'lit', gable: true });
  pen.pop();
}

/** The street's own furniture and people. None of it holds, so all of it is drawn softly, behind the play. */
function garden(D: Dressing): void {
  let pen = D.on('back');
  const iron: Tone = [R.ink, R.far0, 0.3];
  pen.ink = iron;
  pen.push(G.lampX, 0);
  kit(pen, 'lamp-single', 0, 0, { h: 3.12, tone: iron });
  kit(pen, 'street-blade', 0.02, 1.62, { x: 0.05, w: 2.05, h: 0.46, text: 'ITS VINE!' });
  pen.pop();
  pen.push(1.8, 0, 0, 0.78);
  roadSign(pen, 'drop', 0.62);
  pen.pop();
  pen = D.on('back');
  pen.ink = iron;
  kit(pen, 'car', 13.1, 0, { dir: -1 }, 0.95);
  kit(pen, 'walker', 11.15, 0.0, { dir: -1 }, 0.72);
  pen = D.on('back');
  // posts far enough back to be out of reach
  pen.ink = [R.ink, R.far0, 0.25];
  pen.push(G.twin.x, 0);
  ironPost(pen, G.twin.armY0, 0.12, [R.ink, R.far0, 0.12]);
  pen.pop();
  pen.fill(rect(G.pole.x - 0.09, 0, G.pole.x + 0.09, 15.4), [R.warm1, R.ink, 0.4]);
  pen.line([G.pole.x - 0.09, 0, G.pole.x - 0.09, 15.4]).line([G.pole.x + 0.09, 0, G.pole.x + 0.09, 15.4]);
  pen.push(G.pole.x, 14.0, 0, 0.8);
  roadSign(pen, 'beetle', 0, false);
  pen.pop();
  pen.push(G.twin.x, 18.4, 0, 0.8);
  roadSign(pen, 'moth', 0, false);
  pen.pop();
  pen = D.on('back');
  hedge(pen, 10.3, 12.6, -0.05, 1.15, 5, { lit: true });
  pen = D.on('last');
  hedge(pen, 12.4, 19.8, -0.05, 1.15, 15, { lit: true, lock: 0.58, hairs: 2 });
  kit(pen, 'lamp-globe', 16.2, 0, { h: 3.2 });
  kit(pen, 'birdhouse', 14.6, 0, { h: 2.1 });
  // two street trees that only the last picture sees whole
  const tree = (x: number, h: number, w: number, seed: number) => {
    const p = D.on('last');
    limb(p, [x, -0.1, x + 0.12, h * 0.4, x - 0.06, h * 0.75], 0.46, 0.26, R.trim0, seed);
    limb(p, [x, h * 0.55, x - 0.7, h * 0.8, x - 1.1, h], 0.22, 0.1, R.trim0, seed + 1);
    limb(p, [x, h * 0.5, x + 0.8, h * 0.76, x + 1.2, h * 0.95], 0.2, 0.1, R.trim0, seed + 2);
    mass(p, x, h + w * 0.18, w, w * 0.86, { seed, size: 1.7, hairs: 2, sprigs: 0.45, lit: true, sway: 0.2 });
  };
  tree(-2.7, 4.4, 5.2, 61);
  tree(15.6, 4.2, 5.0, 63);
  pen = D.on('last');
  hedge(pen, -7.4, 1.0, -0.05, 1.05, 6, { lit: true, lock: 0.58, hairs: 2 });
}

// ---------------------------------------------------------------- the tree

function canopy(D: Dressing): void {
  // the lower trunk stands in the street; the crown is a dark cloud cut out of a pale sky
  let pen = D.on('back');
  braid(pen, (G.trunk.x0 + G.trunk.x1) / 2, 0, 16.4, 0.9, [R.trim0, R.warm1, R.warm0, R.warm1, R.trim0], 4);
  const Dk: Tone[] = [R.leaf0, R.leaf0, R.leaf1, R.leaf2];
  const Md: Tone[] = [R.leaf0, R.leaf1, R.leaf2, R.leaf3, R.vivid1];
  pen = D.on('back');
  limb(pen, [22.9, 20.4, 22.0, 22.0, 20.2, 22.9, 18.2, 23.2], 0.42, 0.14, R.trim0, 4);
  limb(pen, [22.9, 20.8, 24.0, 22.4, 25.6, 23.2], 0.4, 0.14, R.trim0, 5);
  limb(pen, [22.9, 17.6, 24.2, 18.6, 25.8, 18.8], 0.36, 0.14, R.trim0, 6);
  const crown = (x: number, y: number, w: number, h: number, seed: number, size: number, tones: Tone[], shade = 0) => {
    const p = D.on('back');
    mass(p, x, y, w, h, { seed, size, tones, shade, sprigs: 0.45, sway: 0.22, lit: true });
  };
  crown(25.4, 17.6, 5.4, 5.6, 71, 1.35, Dk, -0.3);
  crown(20.4, 22.9, 9.6, 3.6, 72, 1.35, Md, 0.1);
  crown(26, 22.2, 5.6, 5.0, 73, 1.4, Md, 0);
  crown(21.2, 19.9, 4.4, 1.1, 74, 0.85, Dk, -0.4);
  crown(16.4, 22.3, 3.8, 1.9, 75, 1.0, Md, 0.2);
  // gold strands and small lights hanging in the crown
  pen = D.on('back');
  strands(pen, 16.2, 19.0, 21.5, 0.55, 3, R.leaf2);
  strands(pen, 23.4, 25.8, 16.2, 2.2, 4, R.leaf2);
  for (let i = 0; i < 26; i++) {
    const a = hash2(i, 1, 9) * 8.5;
    ember(pen, 17.2 + a, 21.6 + hash2(i, 2, 9) * 2.6, 0.026 + hash2(i, 3, 9) * 0.02, R.lit2, 0.6);
  }
}

// ---------------------------------------------------------------- everything that holds

function solids(D: Dressing, level: Level): void {
  let pen = D.on('play');
  contactGlow(pen, G.houseL, 3.6, 0.018);
  contactGlow(pen, 4.8, G.stepX0, 0.018);
  let n = 0;
  for (const p of level.pieces) {
    if (p.mount) continue;
    if (++n % 9 === 0) pen = D.on('play');
    drawPiece(pen, p);
  }
  // moss marks every face that will carry the vine
  holdEdges(level).forEach((e, i) => {
    if (i % 12 === 0) pen = D.on('play');
    // the box under the old woman's window is drawn, moss and all, by the scene
    if (e.kit === 'window-box') return;
    const ground = e.kit === 'pavement' || e.kit === 'soil';
    // nobody climbs outside the house front, so the far pavement stays bare
    if (e.kit === 'pavement' && e.bx < 1 && e.ax < 1) return;
    const top = e.ny > 0.5;
    moss(pen, e.ax, e.ay, e.bx, e.by, e.nx, e.ny, { seed: i + 3, cover: (top ? 0.72 : e.ny < -0.5 ? 0.34 : 0.5) * (ground ? 0.8 : 1), size: top ? 1.05 : 0.85, sprout: top ? 0.5 : 0.25 });
  });
  // lights that belong to the play layer
  pen = D.on('play');
  pen.fill([G.pole.x - 0.05, G.pole.armY1, G.pole.x + 0.05, G.pole.armY1, G.pole.x + 0.035, G.pole.top + 0.05, G.pole.x - 0.035, G.pole.top + 0.05], [R.warm1, R.ink, 0.3]);
  pen.push(G.pole.x, G.pole.top + 0.28);
  lanternHead(pen, 0.95, 'globe');
  pen.pop();
  pen.line([G.treeLamp.x, G.b3.y0, G.treeLamp.x, G.treeLamp.y + 0.3], false, 1.2);
  pen.push(G.treeLamp.x, G.treeLamp.y);
  lanternHead(pen, 0.72);
  pen.pop();
  // string lights wound round the trunk
  for (let i = 0; i < 17; i++) ember(pen, 22.9 + Math.sin(i * 1.35) * 0.27, 16.5 + i * 0.3, 0.034, R.lit2, 0.6);
  kit(pen, 'pigeon', 7.5, G.deckB.y1 + 0.84, {}, 0.5);
}

// ---------------------------------------------------------------- the frame: near trees and blurred leaves

function frame(D: Dressing): void {
  const near = (x: number, y: number, cx: number, cy: number, f: (p: Pen) => void) => {
    // things to the right of the house fade as the camera leaves for the wire, so they never
    // stand in front of the lamp or the branches; the tree's own framing fades in after them
    const layer = cx > 12 ? 'nearTree' : x > 8 && cy > 0 ? 'nearRight' : 'near';
    const c = D.at(layer, x, y, cx, cy);
    const p = D.on(layer);
    p.push(c[0], c[1]);
    f(p);
    p.pop();
  };
  const T: Tone[] = [R.leaf0, R.leaf1, R.leaf2, R.leaf3, R.vivid1];
  const Dk: Tone[] = [R.leaf0, R.leaf1, R.leaf1, R.leaf2, R.leaf3];
  const crown = (x: number, y: number, cx: number, cy: number, w: number, h: number, seed: number, size: number, tones: Tone[] = T) =>
    near(x, y, cx, cy, (p) => {
      strands(p, -w * 0.32, w * 0.3, -h * 0.22, 1.5, seed, tones[2]);
      mass(p, 0, 0, w, h, { seed, size, tones, sprigs: 0.6, sway: 0.3, lit: true });
    });
  // two street trees climb the edges of the frame, so every height has its own overhang
  const trunk = (x: number, seed: number, d: number) => {
    const p = D.on(x > 6 ? 'nearRight' : 'near');
    const path: number[] = [];
    for (let i = 0; i <= 8; i++) path.push(x + 0.72 + Math.sin(i * 1.3 + seed) * 0.28 + d * i * 0.05, -0.6 + i * 3.2);
    limb(p, path, 0.8, 0.34, R.fg, seed, [R.leaf1, R.fg, 0.2]);
  };
  trunk(-0.75, 3, -1);
  trunk(12.75, 8, 1);
  crown(0.1, 13.3, 6, 6, 4.6, 2.8, 81, 1.12, Dk);
  crown(12.0, 13.6, 6, 6, 4.2, 2.5, 82, 1.08, Dk);
  crown(12.3, 9.2, 6, 7, 2.4, 2.2, 88, 0.85);
  crown(-0.2, 20.0, 6, 13, 3.9, 3.0, 83, 1.12);
  crown(12.1, 18.4, 6, 11.5, 3.6, 2.8, 84, 1.1);
  crown(12.4, 24.6, 6, 17, 3.4, 2.6, 85, 1.05);
  crown(-0.1, 29.7, 6, 22.6, 4.4, 2.8, 86, 1.12, Dk);
  crown(12.1, 29.9, 6, 22.6, 4.2, 2.6, 87, 1.12, Dk);
  // over the wire and the tree
  crown(11.4, 26.6, 17.4, 19.6, 4.6, 2.6, 89, 1.1, Dk);
  crown(23.6, 26.4, 17.4, 19.6, 4.0, 2.2, 90, 1.1, Dk);
  // hedge and long grass at the street's two corners
  near(0.0, -0.4, 6, 6, (p) => {
    hedge(p, -1.9, 1.35, -0.2, 1.15, 7, { lit: true });
    blades(p, -0.6, -0.4, 1.7, 9, 1.35, 1.9, R.leaf1, 4);
  });
  near(12.2, -0.4, 6, 6, (p) => {
    hedge(p, -0.75, 1.7, -0.2, 0.95, 9, { lit: true });
    blades(p, 0.9, -0.4, 1.6, 9, 1.8, 1.9, R.leaf1, 6);
  });
  // under the pavement: heavy roots hang into the top corners
  const Ft: Tone[] = [R.fg, R.wall0, R.wall1, R.wall2];
  near(-0.5, 0.2, 5.6, -7.4, (p) => {
    root(p, [0, 0.8, 0.5, -1.0, 0.1, -2.6, 1.0, -4.2, 0.7, -5.4], 0.8, 0.2, R.wall0, 51, 5, 6);
    mass(p, 0.2, -0.6, 3.6, 3.4, { seed: 161, size: 1.1, tones: Ft, base: R.fg, aim: -Math.PI / 2, light: -0.8, sprigs: 0, sway: 0.2, curl: 1 });
  });
  near(12.0, 0.2, 5.6, -7.4, (p) => {
    root(p, [0, 0.8, -0.6, -1.2, 0.0, -2.8, -1.1, -4.4, -0.7, -5.8], 0.8, 0.2, R.wall0, 52, 5, 6);
    mass(p, -0.1, -0.6, 3.6, 3.2, { seed: 162, size: 1.1, tones: Ft, base: R.fg, aim: -Math.PI / 2, light: -2.2, sprigs: 0, sway: 0.2, curl: 1 });
  });

  // blurred leaves at the bottom corners, one pair for every height the camera rests at
  const pair = (cx: number, cy: number, seed: number) => {
    for (const d of [-1, 1]) {
      const c = D.at('blur', cx + d * 5.5, cy - 8.25, cx, cy);
      D.blur.push({ x: c[0], y: c[1], kind: (seed + (d > 0 ? 1 : 0)) % 4, flip: d, scale: 1 + (seed % 3) * 0.12, cx, cy });
    }
  };
  for (const [cx, cy] of [
    [6, 6],
    [6, 10.6],
    [6, 15],
    [6, 19],
    [6, 22.6],
    [17.4, 18],
    [17.4, 21],
    [12, 20.5],
  ]) pair(cx, cy, D.blur.length / 2);
}

/** One blurred foreground card, drawn sharp here in a 6 by 4.5 box; the scene blurs it. */
export function blurCard(kind: number): Pen {
  const pen = new Pen();
  const rnd = rng(kind * 17 + 3);
  for (let i = 0; i < 5; i++) blades(pen, -1.9 + i * 0.75, -2.4, 2.4 + rnd() * 1.3 - i * 0.3, 7, 1.45 - i * 0.05, 1.9, i % 2 ? R.leaf1 : R.fg, kind * 9 + i);
  if (kind % 2) mass(pen, -1.5, -1.7, 3.6, 2.2, { seed: kind + 90, size: 0.9, tones: [R.fg, R.fg, R.leaf1], base: R.fg, sprigs: 0.6 });
  else for (let i = 0; i < 6; i++) sprig(pen, -2.2 + i * 0.6, -2.0, 1.9 + rnd() * 0.9, 1.3 + rnd() * 0.7, i % 2 ? R.leaf1 : R.fg, 4, i + kind * 7);
  return pen;
}
