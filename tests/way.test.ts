// Nothing may stand in front of the way on, and somebody who is lost is led back to it.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { OP_FILL, OP_STRIP } from '../src/art/pen.ts';
import { dressHouse } from '../src/level/dress.ts';
import { houseLevel } from '../src/level/house.ts';
import { ROUTE } from '../src/level/route.ts';
import { outside, veil } from '../src/level/veil.ts';
import { HINT_AT } from '../src/render/guide.ts';
import { CameraRig } from '../src/sim/camera.ts';
import { DEFAULT_CONFIG } from '../src/sim/config.ts';
import { Progress } from '../src/sim/progress.ts';
import { unpackInputs, type Replay } from '../src/sim/replay.ts';
import { Sim } from '../src/sim/sim.ts';
import type { Input } from '../src/sim/types.ts';
import { R } from './helpers.ts';

const full = () => unpackInputs((JSON.parse(readFileSync('replays/full.json', 'utf8')) as Replay).data);

describe('the way on', () => {
  const inside = (q: number[], x: number, y: number) => {
    let c = false;
    for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) if (q[i + 1] > y !== q[j + 1] > y && x < ((q[j] - q[i]) * (y - q[i + 1])) / (q[j + 1] - q[i + 1]) + q[i]) c = !c;
    return c;
  };

  it('is never hidden behind the leaves in front, and progress runs from start to end', () => {
    const k = 0.12;
    const names = ['moon', 'skyline', 'far', 'neighbours', 'facade', 'sun', 'last', 'back', 'play', 'near', 'nearRight', 'nearTree', 'blur'];
    const dressed = dressHouse(houseLevel(), Object.fromEntries(names.map((n) => [n, n.startsWith('near') ? 1 + k : 1])));
    const shapes = Object.fromEntries(
      ['near', 'nearRight', 'nearTree'].map((n) => [
        n,
        dressed.layers[n].flatMap((pen) =>
          pen.ops
            .filter((o) => o.k === OP_FILL || o.k === OP_STRIP)
            .map((o) => {
              let p = o.pts;
              if (o.k === OP_STRIP) {
                const h = p.length / 2;
                const back: number[] = [];
                for (let i = h - 2; i >= 0; i -= 2) back.push(p[h + i], p[h + i + 1]);
                p = [...p.slice(0, h), ...back];
              }
              const b = [Infinity, Infinity, -Infinity, -Infinity];
              for (let i = 0; i < p.length; i += 2) {
                b[0] = Math.min(b[0], p[i]);
                b[1] = Math.min(b[1], p[i + 1]);
                b[2] = Math.max(b[2], p[i]);
                b[3] = Math.max(b[3], p[i + 1]);
              }
              return { p, b };
            }),
        ),
      ]),
    );
    const sim = new Sim(R, houseLevel(), DEFAULT_CONFIG);
    const rig = new CameraRig();
    const prog = new Progress(0);
    const hidden: string[] = [];
    let open = 0;
    let seen = 0;
    let longest = 0;
    for (const q of full()) {
      sim.step(q);
      rig.step(sim, q.x, q.y);
      prog.step(sim);
      longest = Math.max(longest, prog.stuck);
      open = Math.min(1, Math.max(0, open + (outside(sim) ? 1 : -1) / 50));
      if (sim.tick % 20 || sim.state !== 'play' || !sim.segs.length) continue;
      const t = sim.tipPoint();
      const look: [string, number, number][] = [['tip', t.x, t.y], ['lantern', q.x, q.y]];
      for (let i = 2; i < 12; i += 2) if (ROUTE[prog.at + i]) look.push(['way', ROUTE[prog.at + i][0], ROUTE[prog.at + i][1]]);
      for (const [what, x, y] of look) {
        if (Math.abs(x - rig.x) > 6 || Math.abs(y - rig.y) > 7.5) continue;
        seen++;
        const px = x + rig.x * k;
        const py = y + rig.y * k;
        for (const [layer, f] of veil(rig.x, open))
          if (f > 0.25 && shapes[layer].some(({ p, b }) => px > b[0] && px < b[2] && py > b[1] && py < b[3] && inside(p, px, py))) hidden.push(`beat ${sim.beat}: ${what} at ${x.toFixed(1)}, ${y.toFixed(1)} behind ${layer}`);
      }
    }
    expect(seen).toBeGreaterThan(1500);
    expect(hidden).toEqual([]);
    expect(prog.at).toBe(ROUTE.length - 1);
    // somebody who knows the way is hardly ever told that they are lost
    expect(longest).toBeLessThan(HINT_AT + 1);
  });

  it('leads a player who missed the puddle back to it', () => {
    const inputs = full();
    const sim = new Sim(R, houseLevel(), DEFAULT_CONFIG);
    const prog = new Progress(0);
    let i = 0;
    while (sim.beat < 1 && i < inputs.length) {
      sim.step(inputs[i++]);
      prog.step(sim);
    }
    const puddle = sim.level.waters.find((w) => w.id === 'puddle');
    if (!puddle) throw new Error('no puddle');
    const way = prog.way(sim);
    expect(Math.hypot(way[way.length - 2] - puddle.x, way[way.length - 1] - puddle.y)).toBeLessThan(0.3);
    const idle: Input = { x: 5, y: 5, grow: false, wither: false };
    for (let k = 0; k < 900; k++) {
      sim.step(idle);
      prog.step(sim);
    }
    expect(prog.stuck).toBeGreaterThan(HINT_AT);
  });
});
