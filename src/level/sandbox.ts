import { HALF_PI } from '../sim/dmath.ts';
import type { Level, Piece } from '../sim/types.ts';

const box = (id: string, tag: Piece['tag'], x0: number, y0: number, x1: number, y1: number): Piece => ({
  id,
  kit: 'box',
  tag,
  shapes: [{ t: 'box', x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 }],
});

/**
 * The grey test room (milestone 0): grip, slip, a 3-unit gap, an overhang with a ledge
 * 3 units beyond it, and one water.
 */
export function sandboxLevel(): Level {
  return {
    name: 'sandbox',
    bounds: { x0: -4, y0: -2, x1: 26, y1: 14 },
    seed: { x: -1, y: 0, dir: HALF_PI },
    goal: { x0: 999, y0: 999, x1: 1000, y1: 1000 },
    pieces: [
      box('floor-grip', 'grip', -4, -1, 6, 0),
      box('floor-slip', 'slip', 6, -1, 12, 0),
      box('floor-grip-2', 'grip', 12, -1, 26, 0),
      box('pillar', 'grip', 2, 0, 2.4, 4),
      box('ledge-a', 'grip', 2, 4, 5, 4.4),
      box('ledge-b', 'grip', 8, 3.6, 12, 4),
      box('overhang', 'grip', 11, 7.5, 16, 7.9),
      box('ledge-c', 'grip', 19, 5.2, 22, 5.6),
      box('trampoline', 'bounce', 16.5, 0, 18.5, 0.3),
    ],
    ropes: [],
    waters: [{ id: 'water', kit: 'puddle', x: 0.6, y: 0.2, r: 0.4, sx: 0.6, sy: 0, sdir: HALF_PI }],
    lamps: [],
    beetles: [],
    moths: [],
    birds: [],
    beats: [],
  };
}
