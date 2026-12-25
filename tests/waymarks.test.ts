// Where to go next must be plain at every checkpoint, whichever way the player came.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BUDS, HOME, wayTo } from '../src/level/buds.ts';
import { houseLevel } from '../src/level/house.ts';
import { Waymarks } from '../src/render/waymarks.ts';
import { CameraRig, VIEW_H, VIEW_W } from '../src/sim/camera.ts';
import { DEFAULT_CONFIG } from '../src/sim/config.ts';
import { HALF_PI } from '../src/sim/dmath.ts';
import { unpackInputs, type Replay } from '../src/sim/replay.ts';
import { Sim } from '../src/sim/sim.ts';
import type { Beat, Input } from '../src/sim/types.ts';
import { box, idle, makeSim, R, room, run } from './helpers.ts';

const DT = 1 / 60;
const level = houseLevel();

describe('the buds', () => {
  it('one stands where each stretch begins, in the order of the climb', () => {
    expect(BUDS.filter((b) => b.opens !== null).map((b) => b.opens)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    for (let i = 1; i < BUDS.length; i++) expect(BUDS[i].beat).toBeGreaterThanOrEqual(BUDS[i - 1].beat);
    for (const b of BUDS) {
      if (b.opens === null) continue;
      const z = level.beats[b.opens].zone;
      const d = Math.hypot(Math.max(z.x0 - b.x, 0, b.x - z.x1), Math.max(z.y0 - b.y, 0, b.y - z.y1));
      expect(d, `the bud of stretch ${b.opens} against the place that opens it`).toBeLessThan(0.55);
    }
    const g = level.goal;
    expect(HOME.x).toBeGreaterThan(g.x0 - 0.3);
    expect(HOME.x).toBeLessThan(g.x1 + 0.3);
  });

  it('the lit way leads from every start, and from a long fall, to the next bud', () => {
    for (const b of [...BUDS, HOME]) {
      const s = level.beats[b.beat].start;
      for (const [x, y] of [[s.x, s.y], [s.x + 3, s.y - 3], [6, 0.2]]) {
        const p = wayTo(x, y, b);
        expect(p.every(Number.isFinite)).toBe(true);
        expect([p[0], p[1]]).toEqual([x, y]);
        expect(Math.hypot(p[p.length - 2] - b.x, p[p.length - 1] - b.y)).toBeLessThan(0.5);
        for (let i = 2; i < p.length; i += 2) expect(Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1])).toBeLessThan(0.2);
      }
    }
  });

  it('all open in turn on the way up, and the next one is always shown', () => {
    const sim = new Sim(R, houseLevel(), DEFAULT_CONFIG);
    const rig = new CameraRig();
    const marks = new Waymarks();
    marks.reset(sim);
    const order: number[] = [];
    let trips = 0;
    let jump = 0;
    for (const q of unpackInputs((JSON.parse(readFileSync('replays/full.json', 'utf8')) as Replay).data)) {
      sim.step(q);
      rig.step(sim, q.x, q.y);
      const sees = (x: number, y: number) => {
        const c = rig.target(sim, q.x, q.y);
        return Math.abs(x - c.x) < VIEW_W / 2 - 0.5 && Math.abs(y - c.y) < VIEW_H / 2 - 0.5;
      };
      if (marks.step(sim, sees)) {
        order.push(marks.next);
        const b = marks.bud;
        // the camera goes to look exactly when the next bud is out of sight
        expect(marks.gliding, `next bud ${marks.next}`).toBe(!sees(b.x, b.y));
        if (marks.gliding) {
          trips++;
          let shown = 0;
          let secs = 0;
          let [px, py] = [rig.x, rig.y];
          while (marks.gliding && secs < 9) {
            marks.update(DT);
            secs += DT;
            const c = marks.look(rig.x, rig.y);
            jump = Math.max(jump, Math.hypot(c.x - px, c.y - py));
            [px, py] = [c.x, c.y];
            if (Math.abs(b.x - c.x) < VIEW_W / 2 - 1 && Math.abs(b.y - c.y) < VIEW_H / 2 - 1) shown += DT;
          }
          expect(shown).toBeGreaterThan(1);
          expect(secs).toBeLessThan(5);
          expect(marks.look(rig.x, rig.y)).toEqual({ x: rig.x, y: rig.y });
        }
      }
      marks.update(DT);
    }
    expect(order).toEqual(BUDS.map((_, i) => i + 1));
    expect(trips).toBeGreaterThan(0);
    expect(jump).toBeLessThan(0.5);
  });

  it('a click calls the camera back quickly and without a jump', () => {
    const sim = new Sim(R, houseLevel(), DEFAULT_CONFIG, { beat: 5 });
    for (const wait of [0.05, 0.4, 0.9, 1.6, 2.6]) {
      const marks = new Waymarks();
      marks.reset(sim);
      marks.show(sim, () => false);
      for (let t = 0; t < wait; t += DT) marks.update(DT);
      let c = marks.look(6, 17);
      marks.skip(6, 17);
      let secs = 0;
      let jump = 0;
      while (marks.gliding && secs < 5) {
        marks.update(DT);
        secs += DT;
        const n = marks.look(6, 17);
        jump = Math.max(jump, Math.hypot(n.x - c.x, n.y - c.y));
        c = n;
      }
      expect(secs).toBeLessThan(0.5);
      expect(jump).toBeLessThan(1);
      expect(c).toEqual({ x: 6, y: 17 });
    }
  });
});

describe('another way up', () => {
  const beat = (n: number, x0: number, y0: number, checkpoint: string): Beat => ({
    n, name: '', key: 'teal', weather: 'none', start: { x: x0 + 0.5, y: y0 + 0.02, dir: HALF_PI }, zone: { x0, y0, x1: x0 + 1, y1: y0 + 1 }, maxAtStart: 10, checkpoint,
  });
  // stretches 1 and 2 are far off to the side; stretch 3 is a ledge right above the start
  const stage = (far: boolean) =>
    makeSim(
      room([box('floor', 'grip', -5, -1, 5, 0), box('ledge', 'grip', 0.3, 1, 1.5, 1.2)], {
        seed: { x: 0, y: 0.02, dir: HALF_PI },
        waters: ['a', 'b'].map((id, i) => ({ id, kit: 'seep', x: 30 + i, y: 0, r: 0.3, sx: 30, sy: 0, sdir: HALF_PI })),
        beats: [beat(0, -90, -90, ''), beat(1, 30, 0, 'a'), beat(2, 40, 0, 'b'), beat(3, far ? -2 : 0.25, far ? 2.5 : 0.8, 'b')],
      }),
      {},
      {},
    );

  it('counts as soon as the vine holds on there, with the water it went past', () => {
    const sim = stage(false);
    const max = sim.maxLen;
    const seen: number[] = [];
    run(sim, 420, { x: 0.9, y: 1.7, grow: true, wither: false }, () => {
      for (const e of sim.events) if (e.t === 'beat_start') seen.push(e.beat);
    });
    expect(seen).toEqual([3]);
    expect([...sim.drunk]).toEqual(['a', 'b']);
    expect(sim.maxLen).toBe(max + 2 * DEFAULT_CONFIG.waterGain);
    expect(sim.checkpoint.y).toBeCloseTo(0.82);
    sim.free();
  });

  it('does not count while the vine only passes through the air', () => {
    const sim = stage(true);
    run(sim, 300, { x: -1.6, y: 4, grow: true, wither: false });
    expect(sim.beat).toBe(0);
    sim.free();
  });
});

describe('a fall', () => {
  it('onto something far below the last checkpoint brings a new shoot up there', () => {
    const sim = makeSim(room([box('floor', 'grip', -5, -1, 5, 0)], { seed: { x: 0, y: 0.02, dir: HALF_PI } }), {}, {});
    sim.checkpoint = { x: 0, y: 5, dir: HALF_PI, water: '' };
    let cause = '';
    const hold: Input = idle;
    run(sim, 60 * 3, hold, () => {
      for (const e of sim.events) if (e.t === 'fall') cause = e.cause;
    });
    expect(cause).toBe('low');
    expect(sim.stats.falls).toBe(1);
    sim.free();
  });

  it('after a stretch has begun starts again from that stretch', () => {
    const sim = new Sim(R, houseLevel(), DEFAULT_CONFIG);
    const last = [0];
    for (const q of unpackInputs((JSON.parse(readFileSync('replays/full.json', 'utf8')) as Replay).data)) {
      sim.step(q);
      if (sim.beat !== last[last.length - 1]) last.push(sim.beat);
      // the checkpoint is never more than one stretch behind
      if (sim.beat > 1) expect(sim.checkpoint.y).toBeGreaterThanOrEqual(level.beats[sim.beat - 1].start.y - 0.1);
    }
    expect(last).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(sim.stats.falls).toBe(0);
    sim.free();
  }, 20000);
});

describe('the wall under the roof', () => {
  it('is ice all along, so the way on from the fire escape is the wire', () => {
    const sim = new Sim(R, houseLevel(), DEFAULT_CONFIG, { beat: 5 });
    for (let x = 1.9; x < 9.9; x += 0.2) {
      const hit = sim.world.projectPoint({ x, y: 20.3 }, true, undefined, undefined);
      expect(hit && sim.colliderInfo(hit.collider.handle)?.tag, `at ${x.toFixed(1)}`).toBe('slip');
    }
    sim.free();
  });
});
