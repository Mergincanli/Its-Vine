// The leaves in front of the camera frame the climb. They draw aside wherever they would stand
// between the player and the way on.

import type { Sim } from '../sim/sim.ts';

const step = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a))); // works downhill too: a > b
  return t * t * (3 - 2 * t);
};

/** The way leads off the right of the house: along the wire, through the tree, and back. */
export const outside = (sim: Sim): boolean => sim.beat >= 5 && sim.beat <= 7;

/** How much of each foreground layer shows. `open` eases from 0 to 1 while the way is outside. */
export function veil(camX: number, open: number): [string, number][] {
  return [
    ['near', 1],
    ['nearRight', step(7.7, 6.4, camX) * (1 - open)],
    ['nearTree', step(13.5, 16, camX)],
  ];
}
