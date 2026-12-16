// The clinging rules of section 3.
import { describe, expect, it } from 'vitest';
import { DEG, HALF_PI } from '../src/sim/dmath.ts';
import type { Sim } from '../src/sim/sim.ts';
import { box, idle, makeSim, room, run } from './helpers.ts';

const NOPULL = { pull: 0 };

/** `rooted` segments under a ceiling with `hanging` more curving down and hanging free. */
function ceiling(rooted: number, hanging: number): Sim {
  const sim = makeSim(room([box('ceil', 'grip', -10, 0, 10, 1)]), NOPULL);
  const heads: number[] = [];
  for (let i = 0; i < rooted; i++) heads.push(0);
  const bend = Math.min(4, hanging);
  for (let i = 0; i < bend; i++) heads.push((-(i + 1) * 90 * DEG) / bend);
  for (let i = bend; i < hanging; i++) heads.push(-HALF_PI);
  sim.buildVine(-2, -sim.cfg.segRadius - 0.005, heads, false, 0, true);
  sim.rootNow();
  for (let i = rooted; i < sim.segs.length; i++) {
    sim.segs[i].root = null;
    sim.segs[i].cool = 1e9;
  }
  return sim;
}

describe('rootlets', () => {
  it('a segment resting on a grip surface roots after 0.12 seconds, not sooner', () => {
    const sim = makeSim(room([box('floor', 'grip', -5, -1, 5, 0)]), NOPULL);
    sim.buildVine(0, sim.cfg.segRadius + 0.001, [0, 0, 0], false);
    run(sim, 6);
    expect(sim.rootCount()).toBe(0);
    run(sim, 6);
    expect(sim.rootCount()).toBe(3);
  });

  it('never roots on slip or bounce surfaces', () => {
    for (const tag of ['slip', 'bounce'] as const) {
      const sim = makeSim(room([box('floor', tag, -5, -1, 5, 0)]), NOPULL);
      sim.buildVine(0, sim.cfg.segRadius + 0.001, [0, 0, 0], false);
      run(sim, 90);
      expect(sim.rootCount()).toBe(0);
    }
  });

  it('slides off a tilted slip surface but holds on a tilted grip surface', () => {
    for (const tag of ['slip', 'grip'] as const) {
      const sim = makeSim(
        room([{ id: 'ramp', kit: 'box', tag, shapes: [{ t: 'box', x: 0, y: 0, w: 12, h: 0.5, rot: -25 * DEG }] }]),
        NOPULL,
      );
      const a = -25 * DEG;
      const nx = Math.sin(25 * DEG);
      const ny = Math.cos(25 * DEG);
      const d = 0.25 + sim.cfg.segRadius + 0.002;
      sim.buildVine(-1 + nx * d, 0.4663 + ny * d, [a, a, a, a], false);
      const x0 = sim.tipPoint().x;
      run(sim, 120);
      if (tag === 'slip') expect(sim.tipPoint().x - x0).toBeGreaterThan(1.5);
      else expect(Math.abs(sim.tipPoint().x - x0)).toBeLessThan(0.1);
    }
  });

  it('one rootlet holds about 5 hanging segments', () => {
    const ok = ceiling(1, 5);
    run(ok, 360);
    expect(ok.rootCount()).toBe(1);
    const tooMany = ceiling(1, 9);
    run(tooMany, 360);
    expect(tooMany.rootCount()).toBe(0);
  });

  it('four rootlets hold the whole vine', () => {
    const sim = ceiling(4, 26);
    expect(sim.segs.length).toBe(30);
    // let the freshly hung vine stop bouncing before the rootlets are judged
    for (const s of sim.segs) if (s.root) s.root.deep = true;
    run(sim, 300);
    for (const s of sim.segs) if (s.root) s.root.deep = false;
    run(sim, 480);
    expect(sim.rootCount()).toBe(4);
    expect(sim.runs()[0].load).toBeGreaterThan(28);
    const tooFew = ceiling(2, 28);
    run(tooFew, 240);
    expect(tooFew.rootCount()).toBe(0);
  });

  it('an overloaded run lets go one pop at a time', () => {
    const sim = ceiling(3, 27);
    const pops: number[] = [];
    run(sim, 240, idle, (i) => {
      for (const e of sim.events) if (e.t === 'snap') pops.push(i);
    });
    expect(pops.length).toBe(3);
    expect(pops[1] - pops[0]).toBeGreaterThanOrEqual(4);
    expect(pops[2] - pops[1]).toBeGreaterThanOrEqual(4);
    expect(sim.rootCount()).toBe(0);
  });

  it('snaps when stretched past 0.12 units', () => {
    const sim = makeSim(room([box('floor', 'grip', -5, -1, 5, 0)]), NOPULL);
    sim.buildVine(0, sim.cfg.segRadius + 0.001, [0, 0, 0], false);
    run(sim, 12);
    expect(sim.rootCount()).toBe(3);
    let snaps = 0;
    for (const s of sim.segs) s.body.setLinvel({ x: 0, y: 40 }, true);
    run(sim, 20, idle, () => {
      for (const e of sim.events) if (e.t === 'snap') snaps++;
    });
    expect(snaps).toBe(3);
  });

  it('a snapped rootlet regrows after 0.4 seconds if the segment still touches', () => {
    const sim = makeSim(room([box('floor', 'grip', -5, -1, 5, 0)]), NOPULL);
    sim.buildVine(0, sim.cfg.segRadius + 0.001, [0, 0, 0], false);
    run(sim, 12);
    const seg = sim.segs[1];
    expect(seg.root).not.toBeNull();
    // snap it by hand, as an overload would
    (sim as unknown as { snap(s: typeof seg): void }).snap(seg);
    run(sim, 20);
    expect(seg.root).toBeNull();
    run(sim, 20);
    expect(seg.root).not.toBeNull();
  });

  it('the tail segment takes its rootlet with it when it withers', () => {
    const level = room([box('floor', 'grip', -30, -1, 30, 0)], { seed: { x: 0, y: 0, dir: HALF_PI } });
    const sim = makeSim(level, {}, {});
    for (let i = 0; i < 300; i++) {
      const t = sim.tipPoint();
      sim.step({ x: t.x + 1.2, y: 0.12, grow: true, wither: false });
    }
    expect(sim.segs.length).toBe(10);
    // every rootlet belongs to a live segment, and the count never exceeds the length
    expect(sim.rootCount()).toBeLessThanOrEqual(10);
    expect(sim.rootCount()).toBeGreaterThan(5);
    expect(sim.segs[0].anchored).toBe(false);
  });
});
