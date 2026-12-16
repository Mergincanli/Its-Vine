import type { Level } from '../sim/types.ts';

/** A level with nothing in it, for physics measurements. */
export function emptyLevel(): Level {
  return {
    name: 'empty',
    bounds: { x0: -50, y0: -50, x1: 50, y1: 50 },
    seed: { x: 0, y: 0, dir: Math.PI / 2 },
    goal: { x0: 999, y0: 999, x1: 1000, y1: 1000 },
    pieces: [],
    ropes: [],
    waters: [],
    lamps: [],
    beetles: [],
    moths: [],
    birds: [],
    beats: [],
  };
}
