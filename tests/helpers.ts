import { DEFAULT_CONFIG, type VineConfig } from '../src/sim/config.ts';
import { loadPhysics } from '../src/sim/physics.ts';
import { Sim, type SimOptions } from '../src/sim/sim.ts';
import { emptyLevel } from '../src/level/empty.ts';
import type { Input, Level, Piece } from '../src/sim/types.ts';

export const R = await loadPhysics();
export const idle: Input = { x: 0, y: 0, grow: false, wither: false };

export function box(id: string, tag: Piece['tag'], x0: number, y0: number, x1: number, y1: number): Piece {
  return { id, kit: 'box', tag, shapes: [{ t: 'box', x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 }] };
}

export function room(pieces: Piece[] = [], extra: Partial<Level> = {}): Level {
  return { ...emptyLevel(), pieces, ...extra };
}

export function makeSim(level: Level, cfg: Partial<VineConfig> = {}, opts: SimOptions = { bare: true }): Sim {
  const sim = new Sim(R, level, { ...DEFAULT_CONFIG, ...cfg }, opts);
  // A bare sim is a physics bench: nothing counts as a fall.
  if (opts.bare) sim.checkpoint.y = -1e6;
  return sim;
}

export function run(sim: Sim, steps: number, input: Input = idle, each?: (i: number) => void): void {
  for (let i = 0; i < steps; i++) {
    sim.step(input);
    if (each) each(i);
  }
}
