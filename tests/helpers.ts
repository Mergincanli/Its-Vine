import { DEFAULT_CONFIG, type VineConfig } from '../src/sim/config.ts';
import { loadPhysics } from '../src/sim/physics.ts';
import { Sim, type SimOptions } from '../src/sim/sim.ts';
import { emptyLevel } from '../src/level/empty.ts';
import { HOME, wayTo } from '../src/level/buds.ts';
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

/** Someone who follows the light to the window but swings about, stops and starts: the inputs they gave. */
export function clumsyFinish(sim: Sim, player: number): Input[] {
  let seed = player * 7919 + 9 * 131 + 17;
  const r = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const out: Input[] = [];
  let input: Input = { x: 0, y: 0, grow: true, wither: false };
  let until = 0;
  for (let t = 0; t < 6000 && sim.state !== 'done'; t++) {
    const tip = sim.segs.length ? sim.tipPoint() : sim.checkpoint;
    if (t >= until) {
      const w = wayTo(tip.x, tip.y, HOME);
      const k = Math.min(w.length / 2 - 1, Math.round((1 + r() * 0.9) / 0.12));
      const a = r() < 0.75 ? Math.atan2(w[k * 2 + 1] - tip.y, w[k * 2] - tip.x) + (r() - 0.5) * 1.1 : Math.PI * 2 * r();
      const d = 1.2 + r() * 3;
      until = t + 25 + Math.floor(r() * 50);
      input = { x: tip.x + Math.cos(a) * d, y: tip.y + Math.sin(a) * d, grow: r() < 0.85, wither: false };
    }
    out.push(input);
    sim.step(input);
  }
  return out;
}
