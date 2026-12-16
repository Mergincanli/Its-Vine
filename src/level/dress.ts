// Dresses the level: draws every static thing into layer pens. Solid pieces are drawn from
// the same records the physics uses, so what looks holdable is holdable.

import { drawCurl, scroll, spiral } from '../art/curl.ts';
import { drawLance, foliageMass, waveRow } from '../art/foliage.ts';
import { ROLE as R, type Tone } from '../art/palette.ts';
import { Pen, arc, bez, circle, ellipse, move, rect, ribbon, rng, type Pts } from '../art/pen.ts';
import { kit } from '../art/kit/index.ts';
import '../art/kit/all.ts';
import { chimneyPot, consoleBracket, facadeGlow, ironPanel, ladder, pane, windowAt } from '../art/kit/house.ts';
import { birdMark } from '../art/kit/life.ts';
import { contactGlow, sparkle } from '../art/kit/light.ts';
import { lightColumns, neighbour, scallopCloud, skyline, spire } from '../art/kit/sky.ts';
import { insulator, lanternHead, pictogram } from '../art/kit/street.ts';
import { flagstone, root } from '../art/kit/under.ts';
import { bladeLeaf, fanLeaf } from '../art/kit/foliage.ts';
import type { Level, Piece, Shape } from '../sim/types.ts';
import { G } from './house.ts';

export interface Dressing {
  /** Static display lists by layer name. */
  layers: Record<string, Pen>;
  /** Parallax factor of each layer, for placing things. */
  parallax: Record<string, number>;
}

function bounds(shapes: Shape[]): { x0: number; y0: number; x1: number; y1: number } {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  const add = (x: number, y: number) => {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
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
  return { x0, y0, x1, y1 };
}

/** A branch: a limb with bark lines and crescent highlights on its upper side. */
function branch(pen: Pen, x0: number, y0: number, x1: number, y1: number, tipLeft: boolean): void {
  const h = y1 - y0;
  const pts = tipLeft
    ? [x0 + 0.1, y0 + h * 0.3, x0 + 0.5, y0, x1, y0, x1, y1, x0 + 0.5, y1, x0 + 0.1, y0 + h * 0.7]
    : [x0, y0, x1 - 0.5, y0, x1 - 0.1, y0 + h * 0.3, x1 - 0.1, y0 + h * 0.7, x1 - 0.5, y1, x0, y1];
  pen.shape(pts, R.trim0);
  const n = Math.floor((x1 - x0) / 0.42);
  for (let i = 1; i < n; i++) {
    const x = x0 + (i / n) * (x1 - x0);
    pen.fill([x - 0.13, y1 - h * 0.2, x, y1 - h * 0.06, x + 0.13, y1 - h * 0.2, x, y1 - h * 0.3], R.trim1);
    if (i % 2) pen.line([x - 0.1, y0 + h * 0.3, x + 0.14, y0 + h * 0.36]);
  }
}

/** Draw one solid piece on the play layer, from its record. Moving pieces are drawn live instead. */
export function drawPiece(pen: Pen, p: Piece, local = false): void {
  const b = bounds(p.shapes);
  const o = { ...b, ...(p.art ?? {}) };
  const w = b.x1 - b.x0;
  switch (p.kit) {
    case 'soil':
    case 'pavement':
    case 'street':
    case 'roof-deck':
      return; // drawn as part of the ground and roof art
    case 'root-beam': {
      const y = (b.y0 + b.y1) / 2;
      const dir = (p.art?.dir as number) ?? 1;
      const from = dir > 0 ? b.x0 - 0.2 : b.x1 + 0.2;
      const to = dir > 0 ? b.x1 - 0.12 : b.x0 + 0.12;
      const pts: number[] = [];
      for (let i = 0; i <= 10; i++) pts.push(from + ((to - from) * i) / 10, y + Math.sin(i * 1.3) * 0.03);
      pen.shape(ribbon(pts, (u) => (b.y1 - b.y0) * (1.05 - 0.25 * u)), R.wall3);
      for (let i = 1; i < 6; i++) {
        const x = from + ((to - from) * i) / 6;
        pen.line([x, y - 0.1, x + dir * 0.3, y + 0.04], false, 1, R.wall2);
      }
      drawCurl(pen, to + dir * 0.1, y + 0.06, 0.26, dir > 0 ? -1.2 : 1.2, dir, R.wall3, { inner: 1 });
      return;
    }
    case 'flagstone':
      flagstone(pen, b.x0, b.y0, b.x1, b.y1, p.id.length, R.wall3);
      return;
    case 'step': {
      const i = (p.art?.i as number) ?? 0;
      pen.shape(rect(b.x0, b.y0, b.x1, b.y1), i % 2 ? R.wall2 : R.wall1);
      pen.shape(rect(b.x0 - 0.05, b.y1 - 0.07, b.x1, b.y1), R.trim1);
      if (b.y1 - b.y0 > 0.2) pen.line([b.x0, b.y0 + (b.y1 - b.y0) * 0.45, Math.min(b.x1, b.x0 + 0.34), b.y0 + (b.y1 - b.y0) * 0.45]);
      return;
    }
    case 'handrail': {
      const s = p.shapes[0];
      if (s.t === 'cap') kit(pen, 'handrail', 0, 0, { ax: s.ax, ay: s.ay, bx: s.bx, by: s.by, r: s.r });
      return;
    }
    case 'railing-post':
      kit(pen, 'railing-post', 0, 0, b);
      return;
    case 'door-hood': {
      // a deep hood on two console brackets
      pen.shape(rect(b.x0, b.y1 - 0.3, b.x1, b.y1), R.trim1);
      pen.shape(rect(b.x0 + 0.06, b.y0, b.x1 - 0.06, b.y1 - 0.3), R.trim0);
      pen.line([b.x0 + 0.1, b.y1 - 0.15, b.x1 - 0.1, b.y1 - 0.15]);
      for (let i = 0; i < 9; i++) {
        const x = b.x0 + 0.2 + (i / 8) * (w - 0.4);
        pen.shape(rect(x - 0.05, b.y1 - 0.44, x + 0.05, b.y1 - 0.32), R.trim1);
      }
      return;
    }
    case 'bay-roof': {
      const s = p.shapes[0];
      if (s.t === 'poly') kit(pen, 'bay-roof', 0, 0, { pts: s.pts });
      return;
    }
    case 'hood':
      pen.push((b.x0 + b.x1) / 2, b.y0);
      pen.shape(rect(-w / 2, 0, w / 2, 0.12), R.trim1);
      pen.shape([-w / 2 + 0.05, 0.12, w / 2 - 0.05, 0.12, w / 2 - 0.14, b.y1 - b.y0, -w / 2 + 0.14, b.y1 - b.y0], R.trim0);
      pen.line([-w / 2 + 0.12, 0.2, w / 2 - 0.12, 0.2]);
      pen.pop();
      return;
    case 'sill':
      kit(pen, 'sill', 0, 0, b);
      return;
    case 'surround': {
      // a strip of dressed stone: quoins drawn as stacked blocks
      pen.shape(rect(b.x0, b.y0, b.x1, b.y1), R.trim0);
      const n = Math.round((b.y1 - b.y0) / 0.42);
      for (let i = 1; i < n; i++) {
        const y = b.y0 + (i / n) * (b.y1 - b.y0);
        pen.line([b.x0, y, b.x1, y]);
        if (i % 2) pen.fill(rect(b.x0 + 0.03, y + 0.04, b.x1 - 0.03, y + 0.1), R.trim1);
      }
      return;
    }
    case 'balcony':
      kit(pen, 'balcony', 0, 0, o);
      return;
    case 'awning': {
      const s = p.shapes[0];
      if (s.t === 'poly') kit(pen, 'awning', 0, 0, { x0: s.pts[0], y0: s.pts[1], x1: s.pts[2], y1: s.pts[5], drop: 0.24 });
      return;
    }
    case 'downpipe':
      kit(pen, 'downpipe', 0, 0, b);
      return;
    case 'pipe-jog':
      pen.shape(rect(b.x0, b.y0, b.x1, b.y1), R.trim0);
      pen.line([b.x0 + 0.05, (b.y0 + b.y1) / 2, b.x1 - 0.05, (b.y0 + b.y1) / 2]);
      pen.shape(rect(b.x0 - 0.04, b.y0 - 0.03, b.x0 + 0.1, b.y1 + 0.03), R.trim1);
      return;
    case 'gutter':
      kit(pen, 'gutter', 0, 0, b);
      return;
    case 'hanging-sign':
      if (local) kit(pen, 'hanging-sign', 0, 0, { w: G.sign.x1 - G.sign.x0, h: G.sign.y1 - G.sign.y0, arm: 0, drop: G.sign.hy - G.sign.y1 });
      return;
    case 'ladder':
      ladder(pen, (G.ladder.x0 + G.ladder.x1) / 2, G.ladder.y0, G.ladder.y1, G.ladder.x1 - G.ladder.x0 - 0.06);
      return;
    case 'fire-escape':
      kit(pen, 'fire-escape', 0, 0, { ...o, ladder: 0 });
      return;
    case 'pole':
      pen.shape([G.pole.x - 0.09, b.y0, G.pole.x + 0.09, b.y0, G.pole.x + 0.08, b.y1, G.pole.x - 0.08, b.y1], R.warm1);
      pen.line([G.pole.x, b.y0 + 0.2, G.pole.x, b.y1 - 0.1], false, 1, R.warm0);
      return;
    case 'pole-arm':
      pen.shape(rect(b.x0, b.y0, b.x1, b.y1), R.warm1);
      pen.line([b.x0 + 0.05, (b.y0 + b.y1) / 2, b.x1 - 0.05, (b.y0 + b.y1) / 2], false, 1, R.warm0);
      for (const x of [b.x0 + 0.38, b.x1 - 0.5, b.x1 - 0.2]) insulator(pen, x, b.y1);
      return;
    case 'trunk': {
      pen.shape([b.x0, b.y0, b.x1, b.y0, b.x1 - 0.06, b.y1, b.x0 + 0.1, b.y1], R.trim0);
      for (let y = b.y0 + 0.3; y < b.y1 - 0.2; y += 0.55) {
        pen.line([b.x0 + 0.12, y, b.x0 + 0.3, y + 0.3]);
        pen.line([b.x1 - 0.14, y + 0.2, b.x1 - 0.3, y + 0.5]);
      }
      return;
    }
    case 'branch':
      branch(pen, b.x0, b.y0, b.x1, b.y1, true);
      return;
    case 'lamp-arm':
      pen.shape(rect(b.x0, b.y0, b.x1, b.y1), R.trim0);
      for (const d of [-1, 1]) {
        pen.line(scroll(G.twin.x + d * 0.08, b.y0 - 0.5, G.twin.x + d * 0.4, b.y0 - 0.24, 0.13, d, 1.1), false, 1.3);
        pen.push(G.twin.x + d * G.twin.arm, G.twin.headY);
        lanternHead(pen, 0.9);
        pen.pop();
        pen.line([G.twin.x + d * G.twin.arm, b.y0, G.twin.x + d * G.twin.arm, G.twin.headY + 0.4]);
      }
      pen.shape([G.twin.x - 0.07, b.y1, G.twin.x + 0.07, b.y1, G.twin.x, b.y1 + 0.32], R.trim1);
      return;
    case 'cornice':
      kit(pen, 'cornice', 0, 0, b);
      return;
    case 'snow-cap':
      kit(pen, 'snow-cap', 0, 0, b);
      return;
    case 'slate-hip': {
      const s = p.shapes[0];
      if (s.t !== 'poly') return;
      pen.shape(s.pts, R.trim0);
      const n = 14;
      for (let i = 1; i < n; i++) {
        const t = i / n;
        const xa = s.pts[0] + (s.pts[6] - s.pts[0]) * t;
        const xb = s.pts[2] + (s.pts[4] - s.pts[2]) * t;
        const y = s.pts[1] + (s.pts[5] - s.pts[1]) * t;
        pen.line(arc((xa + xb) / 2, y, (xb - xa) / 2, Math.PI, Math.PI * 2, 6, 0.14));
      }
      return;
    }
    case 'water-tower':
      kit(pen, 'water-tower', (b.x0 + b.x1) / 2, G.deck.y, { w: w - 0.2, h: b.y1 - b.y0, legs: G.tower.legs - 0.1 });
      return;
    case 'chimney':
      kit(pen, 'chimney', 0, 0, { ...b, pots: 0 });
      return;
    case 'chimney-pot':
      chimneyPot(pen, (b.x0 + b.x1) / 2, b.y0, w, b.y1 - b.y0 - 0.07);
      return;
    case 'snow-gable': {
      const s = p.shapes[0];
      if (s.t === 'poly') pen.grad(s.pts, R.snow1, R.snow0, 0, s.pts[1], 0, s.pts[5]);
      return;
    }
    case 'window-box':
      kit(pen, 'window-box', 0, 0, b);
      return;
    default:
      for (const s of p.shapes) {
        if (s.t === 'box') pen.shape(rect(s.x - s.w / 2, s.y - s.h / 2, s.x + s.w / 2, s.y + s.h / 2), p.tag === 'grip' ? R.trim0 : R.metal0);
        else if (s.t === 'poly') pen.shape(s.pts, R.trim0);
        else if (s.t === 'circle') pen.shape(circle(s.x, s.y, s.r), R.trim0);
        else pen.shape(ribbon([s.ax, s.ay, s.bx, s.by], s.r * 2), R.trim0);
      }
  }
}

/** A window on the facade with its flat glow. */
function facadeWindow(pen: Pen, x: number, y: number, w: number, h: number, v: string, seed: number, arch = 0): void {
  if (v !== 'unlit') facadeGlow(pen, x, y - 0.25, w + 0.7, h + 0.75);
  pen.push(x, y);
  windowAt(pen, w, h, { v, flip: seed % 3 === 0, seed, arch, bars: h > 2.2 ? 2 : 1 });
  pen.pop();
}

export function dressHouse(level: Level, parallax: Record<string, number>): Dressing {
  const L: Record<string, Pen> = {};
  for (const name of Object.keys(parallax)) L[name] = new Pen();
  const rnd = rng(77);
  /** Place something on a parallax layer so it sits at world (x, y) when the camera is at (cx, cy). */
  const at = (layer: string, x: number, y: number, cx: number, cy: number): [number, number] => {
    const p = parallax[layer];
    return [x - cx * (1 - p), y - cy * (1 - p)];
  };

  // ---------------------------------------------------------------- sky objects
  {
    const pen = L.moon;
    pen.lines = false;
    const m = at('moon', 9.6, 17.5, 6, 12);
    kit(pen, 'moon-crescent', m[0], m[1], {}, 1.1);
    for (let i = 0; i < 7; i++) {
      const c = at('moon', 1 + rnd() * 11, 4 + i * 4.5 + rnd() * 2, 6, 6 + i * 3.5);
      pen.push(c[0], c[1]);
      scallopCloud(pen, 2.2 + rnd() * 2, 0.5 + rnd() * 0.3, i + 3);
      pen.pop();
    }
    for (let i = 0; i < 26; i++) {
      const c = at('moon', rnd() * 13 - 0.5, rnd() * 30, 6, 12);
      if (i % 3 === 0) sparkle(pen, c[0], c[1], 0.07 + rnd() * 0.06);
      else pen.fill(circle(c[0], c[1], 0.02 + rnd() * 0.02, 6), i % 5 === 0 ? R.third : R.cloud);
    }
  }
  {
    const pen = L.skyline;
    pen.lines = false;
    // the city sits on the horizon of every street-level frame
    const b = at('skyline', 0, 3.4, 6, 6);
    lightColumns(pen, b[0] - 12, b[0] + 26, b[1], 4.5, 5);
    skyline(pen, b[0] - 14, b[0] + 28, b[1], 4.6, 11);
    const sp = at('skyline', 11.0, 3.4, 6, 6);
    pen.push(sp[0], sp[1]);
    spire(pen, 0.9, 7.2);
    pen.pop();
    pen.fill(rect(b[0] - 20, b[1] - 12, b[0] + 34, b[1]), R.far0);
    for (let i = 0; i < 5; i++) {
      const bb = at('skyline', 2 + rnd() * 9, 12 + rnd() * 10, 6, 14);
      birdMark(pen, bb[0], bb[1], 0.1 + rnd() * 0.08, R.far0);
    }
  }
  {
    const pen = L.far;
    pen.lines = false;
    const b = at('far', 0, 2.6, 6, 6);
    waveRow(pen, b[0] - 14, b[0] + 30, b[1] + 1.4, 0.75, R.far1, 21, R.far2);
    waveRow(pen, b[0] - 14, b[0] + 30, b[1] + 0.5, 0.6, R.far0, 22, R.far1);
    pen.fill(rect(b[0] - 14, b[1] - 12, b[0] + 30, b[1] + 0.5), R.far0);
    // tall dark trees far behind the canopy
    for (let i = 0; i < 6; i++) {
      const t = at('far', 13 + i * 2.6 + rnd(), 3, 15, 14);
      pen.push(t[0], t[1]);
      pen.fill([-0.05, 0, 0.05, 0, 0.03, 9, -0.03, 9], R.far0);
      foliageMass(pen, 0, 11 + rnd() * 2, { seed: 40 + i, w: 2.2 + rnd(), h: 5 + rnd() * 2, lobe: 0.42, form: 'column', lineless: true, tones: [R.far1, R.far2], base: R.far0, leaves: 0 });
      pen.pop();
    }
  }
  {
    const pen = L.neighbours;
    // brick-red houses either side: a warm block against the cold sky
    const a = at('neighbours', -1.2, 0, 6, 6);
    pen.push(a[0], a[1]);
    neighbour(pen, 5.2, 17.5, 5, 0.35);
    pen.pop();
    const b = at('neighbours', 13.6, 0, 6, 6);
    pen.push(b[0], b[1]);
    neighbour(pen, 4.4, 8.2, 9, 0.3);
    pen.pop();
    const c = at('neighbours', 27.5, 0, 17, 18);
    pen.push(c[0], c[1]);
    neighbour(pen, 5, 26, 12, 0.3);
    pen.pop();
  }

  // ---------------------------------------------------------------- facade backdrop
  {
    const pen = L.facade;
    const x0 = G.houseL;
    const x1 = G.houseR;
    // underground: soil, with the shaft cut out of it by the play layer's dark burrow
    pen.fill(rect(-8, -20, 34, 0), R.soil1);
    pen.fill(rect(G.shaftL - 0.05, G.floor - 0.05, G.shaftR + 0.05, -0.3), R.soil0);
    pen.fill(rect(G.shaftR, -4.5, 8.35, -3.4), R.soil0);
    for (let i = 0; i < 46; i++) {
      const x = -6 + rnd() * 38;
      const y = -19 + rnd() * 18.4;
      if (x > G.shaftL - 0.6 && x < 8.9 && y > G.floor - 0.4) continue;
      const s = 0.12 + rnd() * 0.3;
      pen.fill(ellipse(x, y, s * 1.5, s, 9), i % 3 ? R.soil0 : R.soil2);
    }
    // strata: form from lines
    for (let i = 0; i < 16; i++) {
      const y = -9.8 - i * 0.62 - rnd() * 0.2;
      let x = -7 + rnd() * 3;
      while (x < 33) {
        const len = 1.2 + rnd() * 3.5;
        pen.line([x, y, x + len * 0.5, y + (rnd() - 0.5) * 0.12, x + len, y], false, 1, R.soil2);
        x += len + 0.6 + rnd() * 2.5;
      }
    }
    // a small lit door deep in the soil: somebody lives down here
    pen.fill(ellipse(2.05, -11.55, 0.62, 0.72, 20), R.glow);
    pen.shape([1.78, -12.0, 2.32, -12.0, 2.32, -11.5, ...arc(2.05, -11.5, 0.27, 0, Math.PI, 8)], R.red);
    pen.grad([...arc(2.05, -11.42, 0.14, 0, Math.PI, 8), 1.91, -11.42], R.pane1, R.pane0, 0, -11.42, 0, -11.28);
    pen.fill(circle(2.22, -11.76, 0.025, 6), R.lit);
    pen.line([1.6, -12.0, 2.5, -12.0]);
    // more roots reaching down from the street trees
    root(pen, bez(11.5, -8.5, 10.4, -10.2, 12.4, -11.4, 10.8, -13.2, 14), 0.34, 0.08, R.soil2, 31, 4);
    root(pen, bez(-1.5, -7.4, -0.2, -9.2, -1.6, -10.6, 0.3, -12.6, 14), 0.3, 0.08, R.soil2, 33, 4);
    root(pen, bez(5.2, -9.2, 6.4, -10.4, 4.6, -11.2, 6.1, -12.9, 12), 0.2, 0.06, R.wall3, 35, 3);
    // buried things, and something asleep
    kit(pen, 'buried-key', 1.9, -3.2);
    kit(pen, 'buried-teacup', 9.2, -6.6);
    kit(pen, 'buried-coin', 2.2, -7.4, {}, 0.9);
    kit(pen, 'buried-coin', 8.9, -1.6, {}, 0.7);
    kit(pen, 'snake', 8.6, -11.9, {}, 1.2);
    kit(pen, 'buried-teacup', 0.6, -10.3, {}, 0.9);
    kit(pen, 'buried-key', 10.7, -9.4, {}, 0.9);
    // roots lining the shaft
    root(pen, bez(G.shaftL + 0.02, -0.4, G.shaftL + 0.5, -1.2, G.shaftL + 0.1, -1.8, G.shaftL + 0.55, -2.3, 12), 0.16, 0.05, R.wall3, 5, 2);
    root(pen, bez(G.shaftR - 0.02, -5.2, G.shaftR - 0.5, -5.9, G.shaftR - 0.1, -6.6, G.shaftR - 0.5, -7.6, 12), 0.18, 0.05, R.wall3, 9, 3);
    root(pen, bez(G.shaftL + 0.02, -7.2, G.shaftL + 0.4, -7.7, G.shaftL + 0.15, -8.1, G.shaftL + 0.7, -8.5, 10), 0.14, 0.05, R.trim0, 12, 2);
    root(pen, bez(G.shaftR - 0.02, -0.5, G.shaftR - 0.4, -1.0, G.shaftR - 0.2, -1.7, G.shaftR - 0.7, -2.2, 10), 0.15, 0.05, R.trim0, 15, 2);
    root(pen, bez(-2, -0.6, 0, -2.5, 1.5, -1.5, 2.6, -4.6, 14), 0.3, 0.08, R.soil2, 21, 4);
    root(pen, bez(14, -0.6, 12.5, -3, 11, -2.2, 9.9, -5.2, 14), 0.3, 0.08, R.soil2, 23, 4);
    // the first sign: a pointer and a sprout
    kit(pen, 'road-sign', 3.82, -8.72, { all: false, what: 'grow', h: 0.55 }, 0.78);
    kit(pen, 'road-sign', 6.55, -4.52, { all: false, what: 'drop', h: 0.4 }, 0.7);

    // the street: pavement band, kerb, the wet road beyond
    pen.fill(rect(-8, -0.3, 34, 0), R.ground1);
    pen.line([-8, 0, 3.62, 0]);
    pen.line([4.78, 0, 34, 0]);
    for (let x = -7.6; x < 34; x += 0.92) if (x < 3.3 || x > 5.0) pen.line([x, 0, x + 0.07, -0.3], false, 1, R.ground0);

    // the house: one flat block, form from lines
    pen.shape(rect(x0, 0, x1, G.cornice.y0), R.wall1);
    pen.shape(rect(x0 - 0.12, 0, x1 + 0.12, 0.5), R.wall0);
    pen.fill(rect(x0, 0.5, x1, G.landing.y), R.wall0);
    // string courses
    for (const y of [G.landing.y, 5.95, 10.6, 15.55]) {
      pen.shape(rect(x0 - 0.06, y, x1 + 0.06, y + 0.13), R.wall2);
    }
    // sparse brick courses, in the second tone
    for (let i = 0; i < 150; i++) {
      const y = 2.2 + Math.floor(rnd() * 70) * 0.26;
      const x = x0 + 0.15 + rnd() * (x1 - x0 - 1);
      if (y > G.cornice.y0 - 0.2) continue;
      pen.line([x, y, x + 0.25 + rnd() * 0.5, y], false, 1, R.wall0);
    }
    // pilasters at the corners
    for (const px of [x0 + 0.2, x1 - 0.2]) {
      pen.shape(rect(px - 0.16, 0.5, px + 0.16, G.cornice.y0), R.wall2);
      pen.line([px - 0.06, 0.6, px - 0.06, G.cornice.y0 - 0.1], false, 1, R.wall1);
      pen.line([px + 0.06, 0.6, px + 0.06, G.cornice.y0 - 0.1], false, 1, R.wall1);
    }
    // basement windows behind the stoop railing
    for (const bx of [3.3, 4.4]) {
      pen.push(bx, 0.72);
      windowAt(pen, 0.62, 0.8, { v: bx > 4 ? 'lit' : 'unlit', bars: 0 });
      pen.pop();
    }
    kit(pen, 'railing', 3.6, 0, { w: 2.6, h: 0.9 });

    // the front door, its fanlight and its porch light
    facadeGlow(pen, G.doorX, G.landing.y, 2.4, 2.75);
    kit(pen, 'door', G.doorX, G.landing.y, { w: 1.15, h: 2.05 });
    pen.push(G.doorX, G.landing.y + 2.12, 0, 1, 0.55);
    kit(pen, 'fanlight', 0, 0, { w: 1.2 });
    pen.pop();
    for (const d of [-1, 1]) {
      pen.push(G.doorX + d * 0.82, G.hood.y0);
      consoleBracket(pen, 0.26, 0.7, 1, R.trim0);
      pen.pop();
    }
    kit(pen, 'planter', 9.25, G.landing.y, { w: 0.5, seed: 5 }, 0.62);

    // windows: three bays, four storeys. Lit ones carry a flat glow on the wall.
    const rows: [number, number, string[]][] = [
      [2.6, 2.0, ['curtain', 'lit']],
      [7.0, 2.4, ['lit', 'party', 'blinds']],
      [11.72, 2.3, ['room', 'lit', 'unlit']],
      [16.4, 2.5, ['party', 'curtain', 'party']],
    ];
    rows.forEach(([y, h, vs], r) => {
      const xs = r === 0 ? [G.winX, 5.85] : [G.winX, r === 2 ? 4.9 : 5.9, 8.45];
      xs.forEach((x, c) => facadeWindow(pen, x, y, r === 2 && c < 2 ? 1.0 : 1.08, h, vs[c] ?? 'lit', r * 7 + c, r === 1 && c === 1 ? 0.4 : 0));
    });
    // the oriel behind the gutter
    pen.shape(rect(G.gutter.x0 + 0.1, 12.0, G.gutter.x1 - 0.1, G.gutter.y0), R.wall2);
    pane(pen, G.gutter.x0 + 0.25, 12.15, G.pipe.x0 - 0.12, G.gutter.y0 - 0.15, { v: 'curtain' });
    // window boxes with a red bow, a red thread on the wall
    kit(pen, 'flower-box-spill', 5.9, 6.3, { w: 1.3, seed: 31, blooms: false }, 0.9);
    pen.shape([3.5, 16.2, 3.7, 16.2, 3.78, 16.02, 3.6, 16.1, 3.42, 16.02], R.red);
    // the scroll iron of the fire-escape brackets
    for (const fx of [2.9, 5.5, 7.4, 9.5]) pen.line(scroll(fx, G.deckA.y0, fx + 0.25, G.deckA.y0 - 0.5, 0.14, 1, 1), false, 1.3);

    // the mansard: fish-scale slates, the dormer, the deck's parapet
    kit(pen, 'slates', 0, 0, { x0: 2.2, y0: G.cornice.y1, x1: 9.8, y1: G.deck.y, slope: 0.7 });
    pen.shape(rect(2.9, G.deck.y - 0.02, G.deck.x1, G.deck.y + 0.1), R.trim0);
    // the dormer, lit, with the empty window box in front
    facadeGlow(pen, G.gable.x, G.box.y1 + 0.2, 2.3, 2.3);
    kit(pen, 'dormer', G.gable.x, G.box.y1 + 0.02, { w: 1.1, h: G.gable.y0 - G.box.y1 - 0.14, v: 'lit' });
  }

  // ---------------------------------------------------------------- behind the play layer
  {
    const pen = L.back;
    // the lower lengths of the far posts: they stand behind the wet street, out of reach
    pen.ink = [R.ink, R.wall1, 0.55];
    pen.shape([G.pole.x - 0.1, 0, G.pole.x + 0.1, 0, G.pole.x + 0.09, 15.4, G.pole.x - 0.09, 15.4], [R.warm1, R.dark, 0.45]);
    pen.shape([G.trunk.x0 - 0.2, 0, G.trunk.x1 + 0.2, 0, G.trunk.x1, 16.2, G.trunk.x0, 16.2], [R.trim0, R.dark, 0.45]);
    pen.shape(rect(G.twin.x - 0.07, 0, G.twin.x + 0.07, G.twin.armY0), [R.trim0, R.dark, 0.45]);
    pen.shape([G.twin.x - 0.2, 0, G.twin.x + 0.2, 0, G.twin.x + 0.09, 0.5, G.twin.x - 0.09, 0.5], [R.trim0, R.dark, 0.45]);
    pen.ink = R.ink;
    // the pole's stub above the cross-arm, and its light
    pen.shape([G.pole.x - 0.06, G.pole.armY1, G.pole.x + 0.06, G.pole.armY1, G.pole.x + 0.05, G.pole.top, G.pole.x - 0.05, G.pole.top], [R.warm1, R.dark, 0.3]);
    pen.push(G.pole.x, G.pole.top + 0.3);
    lanternHead(pen, 0.8, 'globe');
    pen.pop();
    // signs on the posts
    kit(pen, 'road-sign', G.pole.x - 0.02, 13.6, { all: false, what: 'beetle', h: 0.3 }, 0.8);
    kit(pen, 'road-sign', G.twin.x, 17.4, { all: false, what: 'moth', h: 0.3 }, 0.8);
    // the street lamp by the puddle, with the street-name blade
    kit(pen, 'lamp-single', G.lampX, 0, { h: 3.25 });
    pen.push(G.lampX + 0.22, 1.72, 0, 0.62);
    pen.shape([-0.1, 0.45, 2.7, 0.45, 2.7, 0.92, -0.1, 0.92], R.ground0);
    pen.line([-0.02, 0.5, 2.62, 0.5, 2.62, 0.87, -0.02, 0.87], true, 1, R.third);
    pen.text('ITS VINE!', 1.3, 0.685, 0.2, R.third, 0.16);
    pen.pop();
    // the canopy behind the branches: big, dark, layered
    foliageMass(pen, 19.6, 19.6, { seed: 3, w: 9.5, h: 6.4, lobe: 0.5, tones: [R.leaf0, R.leaf1, R.leaf2], base: R.leaf0, leaves: 0.25, sway: 0.25, lit: true });
    foliageMass(pen, 23.4, 16.6, { seed: 8, w: 5, h: 4.2, lobe: 0.46, tones: [R.leaf0, R.leaf1], base: R.leaf0, leaves: 0.2, sway: 0.25, lit: true });
    foliageMass(pen, 15.6, 22.4, { seed: 9, w: 4.6, h: 2.6, lobe: 0.42, tones: [R.leaf1, R.leaf2], base: R.leaf0, leaves: 0.3, sway: 0.3, lit: true });
    // roots of the tree and grass at its foot
    kit(pen, 'grass', 22.9, 0, { w: 3, seed: 2 });
    // far lamps along the street
    kit(pen, 'lamp-globe', 16.4, 0, { h: 3.4 });
    kit(pen, 'lamp-single', 25.6, 0, { h: 3.6 });
    kit(pen, 'birdhouse', 14.6, 0, { h: 2.1 });
    // the quiet moment: someone walking a small dog in the rain
    kit(pen, 'walker', 10.9, 0.02, { dir: -1 }, 0.86);
    kit(pen, 'car-bonnet', 12.6, 0, { dir: -1 }, 0.9);
  }

  // ---------------------------------------------------------------- the play layer: solids
  {
    const pen = L.play;
    for (const p of level.pieces) if (!p.mount) drawPiece(pen, p);
    // contact glow where the lit wall meets the wet ground
    contactGlow(pen, G.houseL, G.stepX0, 0.012);
    // the water tower's roof and the telegraph pole's cap sit above their colliders
    // (the pole's upper stub and its light are drawn behind the play layer: they are not solid)
    // the tree's own lantern, hung from the top branch
    pen.line([G.treeLamp.x, G.b3.y0, G.treeLamp.x, G.treeLamp.y + 0.3]);
    pen.push(G.treeLamp.x, G.treeLamp.y);
    lanternHead(pen, 0.7);
    pen.pop();
    // a crow on the cornice, pigeons on the fire escape and the gutter
    kit(pen, 'crow', 2.6, G.cornice.y1 + 0.02, {}, 0.5);
    kit(pen, 'pigeon', 7.3, G.deckB.y1 + 0.88, {}, 0.42);
    kit(pen, 'crow', 21.9, G.trunk.top + 0.02, {}, 0.5);
    // the puddle's sign
    kit(pen, 'road-sign', 1.72, 0, { all: false, what: 'drop', h: 0.85 }, 0.7);
  }

  // ---------------------------------------------------------------- near foliage: parts for the vine
  {
    const pen = L.near;
    // sprays of leaves on top of each branch: clear of the undersides the vine travels
    foliageMass(pen, 21.9, 17.95, { seed: 14, w: 1.6, h: 0.7, lobe: 0.22, tones: [R.leaf1, R.leaf2, R.leaf3], leaves: 1.2, sway: 0.5, lit: true, part: true, spacing: 0.7 });
    foliageMass(pen, 21.8, 19.65, { seed: 13, w: 1.7, h: 0.7, lobe: 0.22, tones: [R.leaf1, R.leaf2, R.leaf3], leaves: 1.2, sway: 0.5, lit: true, part: true, spacing: 0.7 });
    foliageMass(pen, 18.6, 21.4, { seed: 15, w: 5.4, h: 1.1, lobe: 0.26, tones: [R.leaf1, R.leaf2, R.leaf3], leaves: 0.9, sway: 0.5, lit: true, part: true, spacing: 0.7 });
    foliageMass(pen, 23.6, 21.6, { seed: 16, w: 2.6, h: 2.4, lobe: 0.34, tones: [R.leaf1, R.leaf2], leaves: 0.7, sway: 0.5, lit: true, part: true, spacing: 0.7 });
    foliageMass(pen, 1.4, -0.1, { seed: 18, w: 2.6, h: 1.1, lobe: 0.22, form: 'hedge', tones: [R.leaf1, R.leaf2], leaves: 1.1, sway: 0.4, lit: true, part: true });
    foliageMass(pen, 11.95, 0.1, { seed: 19, w: 1.7, h: 1.0, lobe: 0.2, form: 'hedge', tones: [R.leaf1, R.leaf2, R.leaf3], leaves: 1.1, sway: 0.4, lit: true, part: true });
  }
  return { layers: L, parallax };
}

/** The foreground frame, drawn in screen space (stage units, origin at the stage centre). */
export function drawFrame(which: 'bottom' | 'top' | 'roots'): Pen {
  const pen = new Pen();
  const rnd = rng(which === 'top' ? 5 : 9);
  if (which === 'bottom') {
    pen.lines = false;
    for (const d of [-1, 1]) {
      for (let i = 0; i < 7; i++) {
        pen.push(d * (6.2 - rnd() * 1.8), -7.9 + rnd() * 0.8, d * (0.25 + rnd() * 0.7), 1);
        if (i % 2) bladeLeaf(pen, 2.2 + rnd() * 1.6, 0.6 + rnd() * 0.3, d * -0.5, R.fg);
        else fanLeaf(pen, 1.6 + rnd() * 0.9, 1.3, R.fg, 5);
        pen.pop();
      }
      pen.fill(ellipse(d * 6.2, -7.7, 2.3, 1.1, 18), R.fg);
    }
  } else if (which === 'top') {
    for (const d of [-1, 1]) {
      foliageMass(pen, d * 5.6, 7.3, { seed: d > 0 ? 71 : 72, w: 4.2, h: 2.6, lobe: 0.36, tones: [R.leaf0, R.leaf1, R.leaf2], base: R.leaf0, leaves: 0.8, sway: 0.4, lit: true });
      // hanging strands
      for (let i = 0; i < 5; i++) {
        const x = d * (4.1 + rnd() * 1.7);
        const len = 0.6 + rnd() * 1.1;
        pen.anim(x, 6.2, 0.8, rnd());
        pen.line([x, 6.3, x + 0.03, 6.3 - len * 0.5, x - 0.02, 6.3 - len]);
        for (let k = 1; k <= 3; k++) drawLance(pen, x, 6.3 - (len * k) / 3, 0.2, Math.PI + (k % 2 ? 0.7 : -0.7), R.leaf2, 0.07);
      }
      pen.still();
    }
  } else {
    // under the pavement the corners are closed by roots and stones
    for (const d of [-1, 1]) {
      root(pen, bez(d * 6.4, 7.8, d * 4.6, 6.6, d * 5.6, 5.4, d * 4.3, 4.6, 14), 0.5, 0.12, R.soil2, d > 0 ? 3 : 4, 4);
      root(pen, bez(d * 6.6, 5.9, d * 5.9, 4.8, d * 6.1, 3.6, d * 5.2, 3.0, 12), 0.34, 0.1, R.wall3, d > 0 ? 7 : 8, 3);
    }
  }
  return pen;
}

export { spiral, move, type Pts, type Tone, pictogram };
