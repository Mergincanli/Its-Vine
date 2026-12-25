// The checkpoints, where a player can see them: a closed bud at every place to reach, in the
// order of the climb. The one that is next glows; the vine opens it by getting there.

import { smooth } from '../art/pen.ts';
import { G } from './house.ts';
import { ROUTE } from './route.ts';

export interface Bud {
  /** The stretch that begins when it opens, or null for one half way through a stretch. */
  opens: number | null;
  /** The stretch it is looked for in. */
  beat: number;
  x: number;
  y: number;
  /** Which way it grows, in radians: away from what it sits on. */
  dir: number;
  /** A bud half way opens when the tip comes this close. */
  r: number;
}

const UP = Math.PI / 2;

export const BUDS: Bud[] = [
  { opens: 1, beat: 0, x: G.seam, y: 0.02, dir: UP, r: 0.5 },
  // the puddle: without its water the vine is too short for the front door
  { opens: null, beat: 1, x: 2.95, y: 0.02, dir: UP, r: 1.0 },
  { opens: 2, beat: 1, x: 7.35, y: G.landing.y, dir: UP, r: 0.6 },
  { opens: 3, beat: 2, x: 3.6, y: G.pHood.y1, dir: UP, r: 0.8 },
  { opens: null, beat: 3, x: 5.45, y: G.balcony.y1, dir: UP, r: 0.75 },
  { opens: 4, beat: 3, x: 7.75, y: G.gutter.y1, dir: UP, r: 0.7 },
  { opens: 5, beat: 4, x: 5.75, y: G.deckB.y1, dir: UP, r: 0.7 },
  { opens: 6, beat: 5, x: 19.75, y: G.pole.armY1, dir: UP, r: 0.8 },
  { opens: 7, beat: 6, x: 15.35, y: G.b3.y1, dir: UP, r: 0.8 },
  { opens: 8, beat: 7, x: G.cornice.x1, y: 20.95, dir: 0, r: 0.8 },
  { opens: 9, beat: 8, x: G.chimney.x1, y: 26.7, dir: 0, r: 0.8 },
];

/** The last one: in the empty window box, under the cat. */
export const HOME: Bud = { opens: null, beat: 9, x: (G.box.x0 + G.box.x1) / 2 + 0.38, y: G.box.y1, dir: UP, r: 0.6 };

/** The bud to look for now: the first of the climb that the vine has not opened. */
export const budAt = (i: number): Bud => BUDS[i] ?? HOME;

/** Further than this from the known way counts as off it. */
export const OFF = 2.2;

/**
 * The way from a place to a bud, along the climb, as points about 0.12 apart. From somewhere off
 * the known way it goes straight over to where the way comes closest to the bud's side.
 */
export function wayTo(x: number, y: number, to: Bud): number[] {
  const near = (px: number, py: number, lo: number, hi: number) => {
    let best = -1;
    let bd = Infinity;
    for (let i = lo; i < hi; i++) {
      const d = Math.hypot(ROUTE[i][0] - px, ROUTE[i][1] - py);
      if (d < bd) [bd, best] = [d, i];
    }
    return { i: best, d: bd };
  };
  const ex = to.x + Math.cos(to.dir) * 0.34;
  const ey = to.y + Math.sin(to.dir) * 0.34;
  const from = ROUTE.findIndex((p) => p[2] >= to.beat);
  let last = ROUTE.length;
  while (last > 1 && ROUTE[last - 1][2] > to.beat + 1) last--;
  const end = near(ex, ey, Math.max(0, from), last).i;
  // close to here on this stretch first; after a long fall, wherever the climb is nearest
  let at = near(x, y, Math.max(0, from - 4), end + 1);
  if (at.d >= OFF) at = near(x, y, 0, end + 1);
  const raw = [x, y];
  if (at.d < OFF) {
    // skip what lies behind, and points that would lead back past the start
    for (let i = at.i + 1; i < end; i++) if (Math.hypot(ROUTE[i][0] - x, ROUTE[i][1] - y) > 0.5) raw.push(ROUTE[i][0], ROUTE[i][1]);
  } else raw.push((x + ex) / 2 + (y - ey) * 0.12, (y + ey) / 2 + Math.abs(x - ex) * 0.12);
  raw.push(ex, ey);
  // even steps along a rounded line
  const fine = smooth(raw, false, 6);
  const out = [fine[0], fine[1]];
  let left = 0.12;
  for (let i = 2; i < fine.length; i += 2) {
    let [ax, ay] = [fine[i - 2], fine[i - 1]];
    let d = Math.hypot(fine[i] - ax, fine[i + 1] - ay);
    while (d >= left && d > 0) {
      ax += ((fine[i] - ax) * left) / d;
      ay += ((fine[i + 1] - ay) * left) / d;
      out.push(ax, ay);
      d -= left;
      left = 0.12;
    }
    left -= d;
  }
  out.push(ex, ey);
  return out;
}
