// The stiffness, gravity and performance targets of section 3, measured headlessly.
import { describe, expect, it } from 'vitest';
import { DEG, HALF_PI, datan2, dcos, dsin } from '../src/sim/dmath.ts';
import { box, idle, makeSim, room, run } from './helpers.ts';

const NOPULL = { pull: 0 };

function span(n: number) {
  const sim = makeSim(room(), NOPULL);
  sim.buildVine(0, 0, Array(n + 1).fill(0), true, 0, true);
  run(sim, 300);
  const t = sim.tipPoint();
  return { drop: -t.y, length: n * 0.25, heading: sim.tip.a / DEG };
}

function column(n: number, lean: number): boolean {
  const sim = makeSim(room(), NOPULL);
  sim.buildVine(0, 0, Array(n + 1).fill(HALF_PI), true, -lean * DEG, true);
  run(sim, 480);
  return sim.tipPoint().y > 0.8 * (n + 1) * 0.25;
}

describe('deterministic maths', () => {
  it('matches the built-in functions closely', () => {
    for (let i = -200; i <= 200; i++) {
      const a = i * 0.0731;
      expect(Math.abs(dsin(a) - Math.sin(a))).toBeLessThan(1e-9);
      expect(Math.abs(dcos(a) - Math.cos(a))).toBeLessThan(1e-9);
      expect(Math.abs(datan2(Math.sin(a), Math.cos(a) * 1.7) - Math.atan2(Math.sin(a), Math.cos(a) * 1.7))).toBeLessThan(1e-9);
    }
  });
});

describe('stiffness feel targets', () => {
  it('6 free segments hold almost straight', () => {
    const s = span(6);
    expect(s.drop).toBeLessThan(0.15 * s.length);
  });
  it('9 sag clearly but do not fold', () => {
    const s = span(9);
    expect(s.drop).toBeGreaterThan(0.2 * s.length);
    expect(s.heading).toBeGreaterThan(-70);
  });
  it('12 fold and hang', () => {
    const s = span(12);
    expect(s.drop).toBeGreaterThan(0.6 * s.length);
  });
  it('a column of 14 stands when left alone and when nudged', () => {
    expect(column(14, 0)).toBe(true);
    expect(column(14, 10)).toBe(true);
  });
  it('a column of 14 topples once it leans past about 15 degrees', () => {
    expect(column(14, 22)).toBe(false);
    expect(column(14, 30)).toBe(false);
  });
  it('a taller column needs something to lean on', () => {
    expect(column(20, 4)).toBe(false);
  });
});

describe('gravity', () => {
  it('a 16-segment dangle swings with a period of 1.6 to 2.0 seconds', () => {
    const sim = makeSim(room([box('ceil', 'grip', -10, 0, 10, 1)]), NOPULL);
    const heads: number[] = [];
    for (let i = 0; i < 6; i++) heads.push(0);
    for (let i = 0; i < 4; i++) heads.push((-(i + 1) * 90 * DEG) / 4);
    for (let i = 4; i < 16; i++) heads.push(-HALF_PI);
    sim.buildVine(-2, -sim.cfg.segRadius - 0.005, heads, false, 0, true);
    sim.rootNow();
    for (let i = 10; i < sim.segs.length; i++) sim.segs[i].body.setLinvel({ x: (6 * (i - 9)) / 13, y: 0 }, true);
    const x0 = sim.tipPoint().x;
    const cross: number[] = [];
    let prev = 0;
    run(sim, 600, idle, (i) => {
      const x = sim.tipPoint().x - x0;
      if (prev < 0 && x >= 0) cross.push(i / 60);
      prev = x;
    });
    expect(cross.length).toBeGreaterThan(2);
    const period = (cross[cross.length - 1] - cross[0]) / (cross.length - 1);
    expect(period).toBeGreaterThan(1.6);
    expect(period).toBeLessThan(2.0);
    expect(sim.rootCount()).toBeGreaterThan(3);
  });
});

describe('budget', () => {
  it('40 segments step well inside a 60 Hz frame', () => {
    const sim = makeSim(room(), NOPULL);
    sim.buildVine(0, 0, Array(40).fill(-HALF_PI), true, 30 * DEG, true);
    run(sim, 60);
    const t0 = performance.now();
    run(sim, 600);
    const ms = (performance.now() - t0) / 600;
    expect(ms).toBeLessThan(4);
  });
});
