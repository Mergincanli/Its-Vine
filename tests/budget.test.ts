// The length budget and water rules (sections 3 and 4).
import { describe, expect, it } from 'vitest';
import { HALF_PI } from '../src/sim/dmath.ts';
import type { Input } from '../src/sim/types.ts';
import { box, idle, makeSim, room, run } from './helpers.ts';

const floor = () =>
  room([box('floor', 'grip', -30, -1, 30, 0)], {
    seed: { x: 0, y: 0, dir: HALF_PI },
    waters: [{ id: 'w', kit: 'puddle', x: 3, y: 0.15, r: 0.35, sx: 3, sy: 0, sdir: HALF_PI }],
  });
const dryFloor = () => room([box('floor', 'grip', -30, -1, 30, 0)], { seed: { x: 0, y: 0, dir: HALF_PI } });
const growRight = (sim: { tipPoint(): { x: number; y: number } }): Input => {
  const t = sim.tipPoint();
  return { x: t.x + 1.2, y: 0.12, grow: true, wither: false };
};

describe('length budget', () => {
  it('starts at 3 segments with a maximum of 10', () => {
    const sim = makeSim(floor(), {}, {});
    expect(sim.segs.length).toBe(3);
    expect(sim.maxLen).toBe(10);
    expect(sim.spare).toBe(7);
  });

  it('grows 6 segments per second', () => {
    const sim = makeSim(floor(), {}, {});
    for (let i = 0; i < 60; i++) sim.step({ x: 0, y: 30, grow: true, wither: false });
    expect(sim.segs.length).toBe(9);
  });

  it('never exceeds the maximum: the oldest tail segment withers for each new one', () => {
    const sim = makeSim(dryFloor(), {}, {});
    const firstId = sim.segs[0].id;
    let peak = 0;
    for (let i = 0; i < 150; i++) {
      sim.step(growRight(sim));
      peak = Math.max(peak, sim.segs.length);
    }
    expect(peak).toBe(10);
    expect(sim.segs.length).toBe(10);
    expect(sim.segs[0].id).toBeGreaterThan(firstId);
    expect(sim.dried.length).toBeGreaterThan(0);
    expect(sim.dried[0].id).toBe(firstId);
  });

  it('pauses growth when the lantern hovers within 0.4 of the tip', () => {
    const sim = makeSim(floor(), {}, {});
    const n = sim.segs.length;
    for (let i = 0; i < 90; i++) {
      const t = sim.tipPoint();
      sim.step({ x: t.x + 0.1, y: t.y + 0.1, grow: true, wither: false });
    }
    expect(sim.segs.length).toBe(n);
  });

  it('withers back from the tip at 12 per second, down to 3', () => {
    const sim = makeSim(floor(), {}, {});
    for (let i = 0; i < 70; i++) sim.step({ x: 0, y: 30, grow: true, wither: false });
    const before = sim.segs.length;
    expect(before).toBe(10);
    for (let i = 0; i < 30; i++) sim.step({ x: 0, y: 30, grow: false, wither: true });
    expect(sim.segs.length).toBe(before - 6);
    for (let i = 0; i < 120; i++) sim.step({ x: 0, y: 30, grow: false, wither: true });
    expect(sim.segs.length).toBe(3);
    expect(sim.dried.length).toBe(0);
  });

  it('never spawns a segment inside a solid: it slides along the surface', () => {
    const sim = makeSim(floor(), {}, {});
    for (let i = 0; i < 200; i++) {
      const t = sim.tipPoint();
      sim.step({ x: t.x + 0.6, y: -3, grow: true, wither: false });
      for (const s of sim.segs) expect(s.y).toBeGreaterThan(0.02);
    }
    expect(sim.tipPoint().x).toBeGreaterThan(2);
  });
});

describe('water', () => {
  it('raises the maximum by 4, once, and becomes the checkpoint', () => {
    const sim = makeSim(floor(), {}, {});
    let drinks = 0;
    for (let i = 0; i < 400; i++) {
      sim.step(growRight(sim));
      for (const e of sim.events) if (e.t === 'drink') drinks++;
    }
    expect(drinks).toBe(1);
    expect(sim.maxLen).toBe(14);
    expect(sim.checkpoint.water).toBe('w');
    // touch it again by withering back and regrowing: no second gain
    for (let i = 0; i < 200; i++) sim.step({ x: 3, y: 0.12, grow: false, wither: true });
    expect(sim.maxLen).toBe(14);
  });

  it('holding both buttons for a second re-sprouts at the last water in under 2 seconds', () => {
    const sim = makeSim(floor(), {}, {});
    for (let i = 0; i < 400; i++) sim.step(growRight(sim));
    expect(sim.checkpoint.water).toBe('w');
    let fell = -1;
    let back = -1;
    for (let i = 0; i < 200; i++) {
      sim.step({ x: 10, y: 3, grow: true, wither: true });
      for (const e of sim.events) {
        if (e.t === 'fall') fell = i;
        if (e.t === 'resprout') back = i;
      }
      if (back >= 0) break;
    }
    expect(fell).toBeGreaterThanOrEqual(59);
    expect(fell).toBeLessThan(62);
    expect((back - fell) / 60).toBeLessThan(2);
    expect(sim.segs.length).toBe(3);
    expect(Math.abs(sim.segs[0].x - 3)).toBeLessThan(0.3);
    expect(sim.maxLen).toBe(14);
    expect(sim.dried.length).toBeGreaterThan(5);
  });

  it('re-sprouts when nothing is rooted and the tip is 5 units below the last water', () => {
    const level = room([box('shelf', 'slip', -1, 9, 1, 10)], { seed: { x: 0, y: 10, dir: 0 } });
    const sim = makeSim(level);
    sim.checkpoint = { x: 0, y: 10, dir: HALF_PI, water: '' };
    expect(sim.stats.falls).toBe(0);
    sim.buildVine(1.2, 10.2, Array(6).fill(0), false);
    let fell = false;
    run(sim, 200, idle, () => {
      for (const e of sim.events) if (e.t === 'fall') fell = true;
    });
    expect(fell).toBe(true);
    expect(sim.stats.falls).toBe(1);
  });
});
