// The player must always see what is going on: nothing stalls without a word, the aim line
// tells the truth, and what holds is marked.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { holdEdges, movingEdges } from '../src/level/edges.ts';
import { houseLevel } from '../src/level/house.ts';
import { DEFAULT_CONFIG } from '../src/sim/config.ts';
import { HALF_PI } from '../src/sim/dmath.ts';
import { NIBBLE_FILL } from '../src/sim/insects.ts';
import { unpackInputs, type Replay } from '../src/sim/replay.ts';
import { Sim } from '../src/sim/sim.ts';
import { R, box, makeSim, room, run } from './helpers.ts';

const full = () => unpackInputs((JSON.parse(readFileSync('replays/full.json', 'utf8')) as Replay).data);

describe('growth never stops in silence', () => {
  it('a tip that faces a wall head on turns away within a second', () => {
    for (const tag of ['grip', 'slip'] as const) {
      const sim = makeSim(room([box('floor', tag, -8, -1, 8, 0)]), { gravity: 0 } as never);
      // straight down at the floor, with the lantern under it, as in the playtest
      sim.buildVine(0, 1.3, Array(4).fill(-HALF_PI), true, 0, true);
      let longest = 0;
      let quiet = 0;
      let grown = 0;
      run(sim, 240, { x: 0.3, y: -3, grow: true, wither: false }, () => {
        const said = sim.events.some((e) => ['grow', 'blocked', 'turned', 'wither_tip'].includes(e.t));
        if (sim.events.some((e) => e.t === 'grow')) grown++;
        quiet = said ? 0 : quiet + 1;
        longest = Math.max(longest, quiet);
      });
      expect(longest / 60, tag).toBeLessThan(1);
      expect(grown, tag).toBeGreaterThan(5);
    }
  });

  it('walled in on every side it says so at once, and backs out', () => {
    // a dead end just wider than the vine
    const sim = makeSim(room([box('l', 'slip', -1, 0, -0.1, 4), box('r', 'slip', 0.1, 0, 1, 4), box('top', 'slip', -1, 2.0, 1, 4)]));
    sim.buildVine(0, 0, Array(8).fill(HALF_PI), true, 0, true);
    const first = sim.segs.length;
    let blocked = -1;
    let least = first;
    run(sim, 180, { x: 0, y: 9, grow: true, wither: false }, (i) => {
      if (blocked < 0 && sim.events.some((e) => e.t === 'blocked')) blocked = i;
      least = Math.min(least, sim.segs.length);
    });
    expect(blocked).toBeGreaterThanOrEqual(0);
    expect(blocked).toBeLessThan(30);
    expect(least).toBeLessThan(first);
  });

  it('moths take a few bites and then leave, even if the player never lets go', () => {
    const sim = makeSim(
      room([box('floor', 'grip', -20, -1, 20, 0)], {
        seed: { x: 0, y: 0, dir: HALF_PI },
        lamps: [{ id: 'lamp', kit: 'lamp-single', x: 2.5, y: 2.5, radius: 1.5 }],
        moths: [{ id: 'm', lamp: 'lamp', n: 4 }],
      }),
      {},
      {},
    );
    run(sim, 60, { x: 0, y: 3, grow: true, wither: false });
    let bites = 0;
    let sated = -1;
    let grew = false;
    for (let i = 0; i < 420; i++) {
      const t = sim.tipPoint();
      sim.step({ x: t.x + 0.6, y: t.y + 0.3, grow: true, wither: false });
      for (const e of sim.events) {
        if (e.t === 'nibble' && sated < 0) bites++;
        if (e.t === 'sated' && sated < 0) sated = i;
        if (e.t === 'grow' && sated >= 0) grew = true;
      }
    }
    expect(bites).toBeGreaterThan(0);
    expect(bites).toBeLessThanOrEqual(NIBBLE_FILL);
    expect(sated).toBeGreaterThan(0);
    expect(grew).toBe(true);
  });
});

describe('the aim line', () => {
  it('goes where the vine then grows', () => {
    const sim = makeSim(room([box('floor', 'grip', -8, -1, 8, 0)]));
    sim.buildVine(0, 2, Array(4).fill(0), true, 0, true);
    run(sim, 30);
    const light = { x: 3.2, y: 3 };
    const look = sim.aim(light.x, light.y, 3);
    const n = sim.segs.length;
    for (let i = 0; i < 120 && sim.segs.length < n + 3; i++) sim.step({ ...light, grow: true, wither: false });
    const t = sim.tipPoint();
    expect(Math.hypot(t.x - look.pts[6], t.y - look.pts[7])).toBeLessThan(0.35);
  });

  it('says what it would meet', () => {
    for (const tag of ['grip', 'slip', 'bounce'] as const) {
      const sim = makeSim(room([box('wall', tag, 1.2, -4, 2, 4)]));
      sim.buildVine(-1, 0, Array(4).fill(0), true, 0, true);
      expect(sim.aim(5, 0, 11).hit).toBe(tag);
      expect(sim.aim(-1, 5, 6).hit).toBe(null);
    }
  });

  it('changes nothing: a run that is looked at ends exactly like one that is not', () => {
    const inputs = full().slice(0, 1500);
    const go = (look: boolean) => {
      const sim = new Sim(R, houseLevel(), DEFAULT_CONFIG);
      inputs.forEach((q, i) => {
        sim.step(q);
        if (look && i % 7 === 0 && sim.segs.length) sim.aim(q.x, q.y, 11);
      });
      return JSON.stringify(sim.segs.map((s) => [s.x, s.y, s.a]));
    };
    expect(go(true)).toBe(go(false));
  });
});

describe('what holds is marked', () => {
  const level = houseLevel();
  const edges = holdEdges(level);
  it('only on solids that hold', () => {
    const tags = new Map(level.pieces.map((p) => [p.id, p.tag]));
    for (const e of edges) expect(tags.get(e.id), e.id).toBe('grip');
  });

  it('everywhere the vine took hold on the way up, moving things too', () => {
    const sim = new Sim(R, houseLevel(), DEFAULT_CONFIG);
    const bare: string[] = [];
    let holds = 0;
    for (const q of full()) {
      sim.step(q);
      if (sim.tick % 60 || !sim.segs.length) continue;
      const all = [...edges, ...movingEdges(sim)];
      for (const s of sim.segs) {
        if (!s.root) continue;
        holds++;
        const d = Math.min(
          ...all.map((e) => {
            const l = (e.bx - e.ax) ** 2 + (e.by - e.ay) ** 2;
            const u = Math.min(1, Math.max(0, ((s.x - e.ax) * (e.bx - e.ax) + (s.y - e.ay) * (e.by - e.ay)) / l));
            return Math.hypot(s.x - e.ax - u * (e.bx - e.ax), s.y - e.ay - u * (e.by - e.ay));
          }),
        );
        if (d > 0.45) bare.push(`beat ${sim.beat}: ${s.x.toFixed(1)}, ${s.y.toFixed(1)} (${d.toFixed(2)})`);
      }
    }
    expect(holds).toBeGreaterThan(300);
    expect([...new Set(bare)]).toEqual([]);
  });
});
