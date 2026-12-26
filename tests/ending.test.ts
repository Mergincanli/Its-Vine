// The ending: what blooms must stay cheap to draw at every size, and the vine stays on the wall.
import { describe, expect, it } from 'vitest';
import { drawLock, puff } from '../src/art/locks.ts';
import { rose } from '../src/art/curl.ts';
import '../src/art/kit/all.ts';
import { KIT, kit } from '../src/art/kit/index.ts';
import { Pen } from '../src/art/pen.ts';
import { ROLE as R } from '../src/art/palette.ts';
import { HOME } from '../src/level/buds.ts';
import { houseLevel } from '../src/level/house.ts';
import { DEFAULT_CONFIG } from '../src/sim/config.ts';
import { loadPhysics } from '../src/sim/physics.ts';
import { Sim } from '../src/sim/sim.ts';
import type { Input } from '../src/sim/types.ts';
import { clumsyFinish } from './helpers.ts';

const points = (pen: Pen) => pen.ops.reduce((n, o) => n + o.pts.length / 2, 0);
/** Sizes on the way up from nothing, as the first frames of a bloom meet them. */
const SIZES = [1e-9, 1e-6, 1e-5, 1e-4, 1e-3, 0.01, 0.011, 0.03, 0.1, 0.3, 0.6, 1];

describe('growing from nothing', () => {
  it('the window box never needs more than it does in full bloom', () => {
    const o = { x0: 0, y0: 0, x1: 1.4, y1: 0.28 };
    const at = (full: number) => {
      const pen = new Pen();
      kit(pen, 'window-box', 0, 0, { ...o, full });
      return points(pen);
    };
    const most = at(1);
    for (const f of SIZES) expect(at(f), `at ${f}`).toBeLessThanOrEqual(most);
  });

  it('no bush can ask for endless leaves, whatever sizes it is given', () => {
    for (const s of SIZES) {
      const pen = new Pen();
      puff(pen, 0, 0, 1, s, { seed: 1, lock: 0.8 * s, sprigs: 1 });
      puff(pen, 0, 0, s, s, { seed: 1, lock: 0.8 * s });
      puff(pen, 0, 0, 1, 1, { seed: 1, lock: s });
      expect(points(pen), `at ${s}`).toBeLessThan(400_000);
      expect(pen.ops.every((q) => q.pts.every(Number.isFinite)), `numbers at ${s}`).toBe(true);
    }
    for (const lock of [0, -1, NaN]) {
      const pen = new Pen();
      puff(pen, 0, 0, 1, 1, { seed: 1, lock });
      expect(points(pen)).toBeLessThan(400_000);
    }
  });

  it('nor can a leaf or a rose', () => {
    for (const s of [0, ...SIZES]) {
      const pen = new Pen();
      drawLock(pen, 0, 0, s, 1, 1, R.fig0);
      rose(pen, 0, 0, s, R.bloom0, R.bloom1);
      expect(points(pen)).toBeLessThan(2000);
    }
  });

  it('nor any piece of the kit, whichever of its amounts is on its way up', () => {
    // sizes and places are fixed when the house is drawn; these change while the game runs
    const fixed = /^(x|y|w|h|r|n|s|seed|rows|cols|size)\d*$/;
    for (const [id, item] of Object.entries(KIT))
      for (const [key, v] of Object.entries((item.sample ?? {}) as Record<string, unknown>)) {
        if (typeof v !== 'number' || fixed.test(key)) continue;
        for (const s of SIZES) {
          const pen = new Pen();
          kit(pen, id, 0, 0, { ...item.sample, [key]: v * s });
          expect(points(pen), `${id} ${key} ${s}`).toBeLessThan(60_000);
        }
      }
  });
});

describe('after the win', async () => {
  const phys = await loadPhysics();
  // clumsy players: before the roots held through the ending, these fell out of the world
  for (const run of [2, 6, 11, 15, 25, 27, 28, 37])
    it(`the vine stays where it arrived (player ${run})`, () => {
      const sim = new Sim(phys, houseLevel(), DEFAULT_CONFIG, { beat: 9 });
      const { x, y } = clumsyFinish(sim, run).pop() as Input;
      expect(sim.state).toBe('done');
      const box = HOME;
      for (let t = 0; t < 60 * 20; t++) {
        sim.step({ x, y, grow: false, wither: false });
        if (t % 30) continue;
        const tip = sim.tipPoint();
        expect(Math.hypot(tip.x - box.x, tip.y - box.y), `tip at ${t / 60} s`).toBeLessThan(2.5);
        for (const s of sim.segs) {
          expect(s.y).toBeGreaterThan(14);
          if (s.root) expect(Math.hypot(s.x - s.root.qx, s.y - s.root.qy), `root at ${t / 60} s`).toBeLessThan(0.6);
        }
      }
      sim.free();
    });
});
