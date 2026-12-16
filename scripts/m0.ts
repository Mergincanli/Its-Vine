// Milestone 0 proofs in the grey test room: a recorded topple across a 3-unit gap and a
// recorded swing to a ledge 3 units away. Writes replays/sandbox-*.json.
import { writeFileSync } from 'node:fs';
import { DEFAULT_CONFIG } from '../src/sim/config.ts';
import { loadPhysics } from '../src/sim/physics.ts';
import { Pilot, runPilot, toReplay, type Script } from '../src/sim/pilot.ts';
import { Sim } from '../src/sim/sim.ts';
import { sandboxLevel } from '../src/level/sandbox.ts';
import { configFor } from '../src/level/index.ts';
import { strobeSvg, svgToPng } from './viz.ts';

const R = await loadPhysics();
const OUT = process.env.VIZ ?? '/tmp/claude-0/s/647297220476/scratchpad/viz';
export const SANDBOX_CFG = { ...DEFAULT_CONFIG, ...configFor('sandbox') };

function* toLedgeA(p: Pilot): Script {
  // along the floor, through the water, up the pillar and onto ledge A
  yield* p.creep([0.6, 0.15, 1.7, 0.2], 0.25);
  yield* p.creep([1.85, 1.2, 1.85, 2.6, 1.85, 4.0, 2.0, 4.6, 3.2, 4.55, 4.5, 4.55], 0.3);
  yield* p.rooted(3);
}

function* topple(p: Pilot): Script {
  yield* toLedgeA(p);
  // tower: straight up from the ledge
  const base = p.tip();
  for (let i = 0; i < 400; i++) {
    const t = p.tip();
    if (t.y > base.y + 3.55) break;
    p.approach(base.x + 0.1, t.y + 1.2);
    yield p.frame(true);
  }
  yield* p.hold(20);
  // lean the lantern: the column falls across the gap
  yield* p.until(() => p.tip().y < 4.5 && p.tip().x > 7.9, 400, 9.5, 4.6, false, 'topple');
  yield* p.rooted(1, 3, 240);
  yield* p.creep([9.4, 4.15], 0.3);
  yield* p.rooted(3);
}

function* swing(p: Pilot): Script {
  yield* topple(p);
  // a short tower from ledge B up to the overhang's underside
  yield* p.creep([11.4, 4.2], 0.25);
  yield* p.rooted(2);
  for (let i = 0; i < 400; i++) {
    const t = p.tip();
    if (t.y > 7.25) break;
    p.approach(11.5, t.y + 1.2);
    yield p.frame(true);
  }
  // creep along the underside to its end
  yield* p.creep([12.4, 7.75, 13.6, 7.75, 14.8, 7.75, 15.6, 7.75], 0.4, 600, 0.9);
  yield* p.rooted(3, 5);
  // let the vine hang
  yield* p.until(() => p.tip().y < 4.9, 500, 15.9, 3.6, true, 'dangle');
  yield* p.hold(40);
  // pump the swing until the tip is high on the right, then grow to catch ledge C
  yield* p.pump(() => p.tip().x > 18.0 && p.tipVel().x > 0, 60 * 30);
  yield* p.until(() => p.rootsIn(18.9, 5.1, 22, 5.8) >= 1, 240, 20.0, 6.2, true, 'catch');
  yield* p.hold(10);
  yield* p.creep([19.6, 5.72, 20.5, 5.68, 21.3, 5.68], 0.3);
  yield* p.rooted(3);
}

const which = process.argv[2] ?? 'topple';
const level = sandboxLevel();
const sim = new Sim(R, level, SANDBOX_CFG);
const run = runPilot(sim, which === 'topple' ? topple : swing, { frameEvery: 12, maxSteps: 60 * 90, sandbox: true });
console.log(which, run.ok ? 'OK' : 'FAILED: ' + run.error, `${run.seconds.toFixed(1)} s`, 'segs', sim.segs.length, 'max', sim.maxLen, 'roots', sim.rootCount());
console.log(run.events.map((e) => e.t).join(' '));
const from = Number(process.argv[3] ?? 0);
await svgToPng(strobeSvg(level, run.frames.filter((f) => f.tick >= from), { x0: -3, y0: -1, x1: 24, y1: 11, scale: 55 }), `${OUT}/m0-${which}.png`);
if (run.ok) writeFileSync(`replays/sandbox-${which}.json`, JSON.stringify(toReplay('sandbox', 0, run, { reach: which === 'topple' ? { x: 9.4, y: 4.15, r: 0.5 } : { x: 21.3, y: 5.68, r: 0.5 } })));
