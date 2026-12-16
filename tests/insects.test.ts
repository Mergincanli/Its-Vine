// The insect rules of section 5.
import { describe, expect, it } from 'vitest';
import { HALF_PI } from '../src/sim/dmath.ts';
import { BEETLE_SPEED, JAWS_SEC, MOTH_RANGE, NIBBLE_SEC } from '../src/sim/insects.ts';
import { houseLevel } from '../src/level/house.ts';
import type { Input, Level } from '../src/sim/types.ts';
import { box, idle, makeSim, room, run } from './helpers.ts';

function branchLevel(extra: Partial<Level> = {}, s0 = 3): Level {
  return room([box('branch', 'grip', -6, -0.3, 6, 0)], {
    seed: { x: -5, y: 0, dir: HALF_PI },
    beetles: [{ id: 'b', path: [-2, 0, 4, 0], loop: false, s0 }],
    ...extra,
  });
}

describe('stag beetles', () => {
  it('walk their path at 1.2 units per second and turn at its ends', () => {
    const sim = makeSim(branchLevel());
    const b = sim.insects.beetles[0];
    const x0 = b.x;
    run(sim, 60);
    expect(Math.abs(Math.abs(b.x - x0) - BEETLE_SPEED)).toBeLessThan(0.05);
    let min = Infinity;
    let max = -Infinity;
    run(sim, 900, idle, () => {
      min = Math.min(min, b.x);
      max = Math.max(max, b.x);
    });
    expect(min).toBeGreaterThanOrEqual(-2.01);
    expect(max).toBeLessThanOrEqual(4.01);
    expect(max - min).toBeGreaterThan(5.8);
  });

  it("never enter a lamp's pool of light: they turn round at its edge", () => {
    const sim = makeSim(branchLevel({ lamps: [{ id: 'lamp', kit: 'lamp-single', x: 3.5, y: 0.5, radius: 1.5 }] }, 1));
    const b = sim.insects.beetles[0];
    let closest = Infinity;
    run(sim, 900, idle, () => {
      closest = Math.min(closest, Math.hypot(b.x - 3.5, b.y - 0.5));
    });
    expect(closest).toBeGreaterThan(1.5);
  });

  it('stop at a vine segment, open their jaws for 0.7 seconds, then snip it and everything tailward', () => {
    const sim = makeSim(branchLevel({}, 0.2));
    // a vine lying along the branch ahead of the beetle, pointing at it: the tip is met first
    sim.buildVine(2.5, sim.cfg.segRadius + 0.002, Array(8).fill(Math.PI), false);
    run(sim, 14);
    expect(sim.rootCount()).toBe(8);
    let jawsAt = -1;
    let snipAt = -1;
    let lost = 0;
    let fell = false;
    run(sim, 400, idle, (i) => {
      for (const e of sim.events) {
        if (e.t === 'jaws' && jawsAt < 0) jawsAt = i;
        if (e.t === 'snip' && snipAt < 0) {
          snipAt = i;
          lost = e.lost;
        }
        if (e.t === 'fall') fell = true;
      }
    });
    expect(jawsAt).toBeGreaterThan(0);
    expect((snipAt - jawsAt) / 60).toBeGreaterThan(JAWS_SEC - 0.05);
    expect((snipAt - jawsAt) / 60).toBeLessThan(JAWS_SEC + 0.05);
    // met head-on at the tip: the cut is at the tip, so the whole vine is on the tail side
    expect(lost).toBe(8);
    expect(fell).toBe(true);
  });

  it('only trim the tail when they come up from behind', () => {
    const sim = makeSim(branchLevel({}, 0.2));
    // the vine points away from the beetle: its tail end is met first
    sim.buildVine(0.2, sim.cfg.segRadius + 0.002, Array(8).fill(0), false);
    run(sim, 14);
    let lost = 0;
    let snips = 0;
    run(sim, 120, idle, () => {
      for (const e of sim.events) if (e.t === 'snip') {
        snips++;
        lost += e.lost;
      }
    });
    expect(snips).toBe(1);
    expect(lost).toBe(1);
    expect(sim.segs.length).toBe(7);
    expect(sim.stats.snips).toBe(1);
  });
});

describe('moths', () => {
  const lampLevel = (): Level =>
    room([box('floor', 'grip', -20, -1, 20, 0)], {
      seed: { x: 0, y: 0, dir: HALF_PI },
      lamps: [{ id: 'lamp', kit: 'lamp-single', x: 2.5, y: 2.5, radius: 1.5 }],
      moths: [{ id: 'm', lamp: 'lamp', n: 4 }],
    });
  const farFromLamp = (sim: { insects: { moths: { x: number; y: number }[] } }) => Math.max(...sim.insects.moths.map((m) => Math.hypot(m.x - 2.5, m.y - 2.5)));

  it('three to five orbit their lamp when the lantern is at rest', () => {
    const sim = makeSim(lampLevel(), {}, {});
    expect(sim.insects.moths.length).toBe(4);
    run(sim, 240, { x: 0.3, y: 1.6, grow: false, wither: false });
    expect(farFromLamp(sim)).toBeLessThan(1);
    expect(sim.nibbled).toBe(false);
  });

  it('fly to the lantern while the player grows, land on the tip and nibble one segment every 0.4 seconds', () => {
    const sim = makeSim(lampLevel(), {}, {});
    run(sim, 60, { x: 0, y: 3, grow: true, wither: false });
    const before = sim.segs.length;
    expect(before).toBeGreaterThan(6);
    // hover the lantern right at the tip: bright, and the moths that come to it reach the tip
    const hover = (): Input => {
      const t = sim.tipPoint();
      return { x: t.x + 0.15, y: t.y + 0.15, grow: true, wither: false };
    };
    let nibbles = 0;
    let first = -1;
    let lastNibble = -1;
    let grewWhileNibbled = false;
    for (let i = 0; i < 240; i++) {
      const was = sim.nibbled;
      sim.step(hover());
      for (const e of sim.events) {
        if (e.t === 'nibble') {
          if (first < 0) first = i;
          else if (nibbles === 1) expect((i - first) / 60).toBeCloseTo(NIBBLE_SEC, 1);
          nibbles++;
          lastNibble = i;
        }
        if (e.t === 'grow' && was) grewWhileNibbled = true;
      }
    }
    expect(nibbles).toBeGreaterThanOrEqual(3);
    expect(lastNibble).toBeGreaterThan(first);
    expect(grewWhileNibbled).toBe(false);
    expect(sim.segs.length).toBeLessThan(before);
    expect(sim.maxLen).toBe(10);
    // stop growing: the lantern dims and the moths drift back to their lamp within 1.5 seconds
    const t = sim.tipPoint();
    run(sim, 90, { x: t.x + 0.15, y: t.y + 0.15, grow: false, wither: false });
    expect(sim.nibbled).toBe(false);
    expect(farFromLamp(sim)).toBeLessThan(1);
    // lost segments grow back
    run(sim, 120, { x: -6, y: 3, grow: true, wither: false });
    expect(sim.segs.length).toBe(10);
  });

  it('ignore a lantern more than 5 units away', () => {
    const level = lampLevel();
    level.seed = { x: -9, y: 0, dir: HALF_PI };
    const sim = makeSim(level, {}, {});
    run(sim, 300, { x: -9, y: 3, grow: true, wither: false });
    expect(Math.hypot(-9 - 2.5, 3 - 2.5)).toBeGreaterThan(MOTH_RANGE);
    expect(farFromLamp(sim)).toBeLessThan(1);
    expect(sim.stats.nibbles).toBe(0);
  });
});

describe('fair play in the level', () => {
  it('insects appear only after the fourth water', () => {
    const level = houseLevel();
    const fourth = level.waters[3];
    expect(fourth.id).toBe('insulator');
    for (const b of level.beetles) for (let i = 1; i < b.path.length; i += 2) expect(b.path[i]).toBeGreaterThan(fourth.y);
    for (const m of level.moths) {
      const lamp = level.lamps.find((l) => l.id === m.lamp);
      expect(lamp).toBeDefined();
      expect((lamp as { y: number }).y).toBeGreaterThan(fourth.y);
      expect(m.n).toBeGreaterThanOrEqual(2);
    }
    // each lamp has three to five moths (the twin lamp's two heads share four)
    const perPost = new Map<string, number>();
    for (const m of level.moths) perPost.set(m.lamp.replace(/-[lr]$/, ''), (perPost.get(m.lamp.replace(/-[lr]$/, '')) ?? 0) + m.n);
    for (const n of perPost.values()) {
      expect(n).toBeGreaterThanOrEqual(3);
      expect(n).toBeLessThanOrEqual(5);
    }
  });

  it('there are five waters, raising the maximum from 10 to 30', () => {
    const level = houseLevel();
    expect(level.waters.length).toBe(5);
    expect(10 + 4 * level.waters.length).toBe(30);
    expect(level.beats.map((b) => b.maxAtStart)).toEqual([10, 14, 18, 18, 22, 22, 26, 26, 26, 30]);
  });
});
