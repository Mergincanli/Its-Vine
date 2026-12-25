// Runs the pilot's solutions and writes replays. The pilot is the only proof the level
// can be finished, so rerun this after every physics or level change.
//   node scripts/solve.ts 3            one beat, started the way ?beat=3 starts
//   node scripts/solve.ts all          every beat on its own
//   node scripts/solve.ts swing        the balcony level the bold way
//   node scripts/solve.ts full         the whole run from the seed
// Options: --viz x0,y0,x1,y1   --from tick   --every n   --nowrite
import { writeFileSync } from 'node:fs';
import { DEFAULT_CONFIG } from '../src/sim/config.ts';
import { loadPhysics } from '../src/sim/physics.ts';
import { runPilot, toReplay, type Pilot, type Script } from '../src/sim/pilot.ts';
import { Sim } from '../src/sim/sim.ts';
import { houseLevel } from '../src/level/house.ts';
import { BEAT_SCRIPTS, beat3swing } from '../src/level/solutions.ts';
import { strobeSvg, svgToPng } from './viz.ts';

const R = await loadPhysics();
const args = process.argv.slice(2);
const what = args[0] ?? 'all';
const opt = (name: string): string | undefined => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const OUT = process.env.VIZ ?? '/tmp/claude-0/s/647297220476/scratchpad/viz';
const level = houseLevel();

async function runBeat(n: number, way = BEAT_SCRIPTS[n], name = `beat${n}`): Promise<boolean> {
  const sim = new Sim(R, level, DEFAULT_CONFIG, { beat: n });
  const done = () => (n === 9 ? sim.state === 'done' : sim.beat > n);
  const script = function* (p: Pilot): Script {
    const g = way(p);
    for (;;) {
      const r = g.next();
      if (r.done) return;
      yield r.value;
    }
  };
  const run = runPilot(sim, script, { frameEvery: Number(opt('every') ?? 10), maxSteps: 60 * 150, tail: 20 });
  const ok = run.ok && done();
  console.log(
    `beat ${n}: ${ok ? 'OK' : 'FAILED'} ${run.error} ${run.seconds.toFixed(1)} s  segs ${sim.segs.length}/${sim.maxLen} roots ${sim.segs.length ? sim.rootCount() : 0} beat ${sim.beat}  events: ${run.events.map((e) => e.t).filter((t) => t !== 'blocked').join(' ')}`,
  );
  const viz = opt('viz');
  if (viz) {
    const [x0, y0, x1, y1] = viz.split(',').map(Number);
    const from = Number(opt('from') ?? 0);
    await svgToPng(strobeSvg(level, run.frames.filter((f) => f.tick >= from && f.tick <= Number(opt('to') ?? 1e9)), { x0, y0, x1, y1, scale: Number(opt('scale') ?? 70) }), `${OUT}/beat${n}.png`);
  }
  if (ok && !args.includes('--nowrite')) {
    writeFileSync(`replays/${name}.json`, JSON.stringify(toReplay('house', n, run, n === 9 ? { state: 'done' } : { beat: n + 1 })));
  }
  sim.free();
  return ok;
}

async function runFull(): Promise<boolean> {
  const sim = new Sim(R, level, DEFAULT_CONFIG, {});
  const times: number[] = [];
  const script = function* (p: Pilot): Script {
    for (let n = 0; n < BEAT_SCRIPTS.length; n++) {
      const t0 = sim.tick;
      yield* BEAT_SCRIPTS[n](p);
      times.push((sim.tick - t0) / 60);
    }
  };
  const run = runPilot(sim, script, { frameEvery: Number(opt('every') ?? 30), maxSteps: 60 * 900, tail: 30 });
  const ok = run.ok && sim.state === 'done';
  console.log(`full run: ${ok ? 'OK' : 'FAILED'} ${run.error} ${run.seconds.toFixed(1)} s  beat ${sim.beat}  falls ${sim.stats.falls} snips ${sim.stats.snips} nibbles ${sim.stats.nibbles}`);
  console.log('per beat (s):', times.map((t) => t.toFixed(1)).join('  '));
  console.log('events:', run.events.map((e) => e.t).filter((t) => t !== 'blocked').join(' '));
  const viz = opt('viz');
  if (viz) {
    const [x0, y0, x1, y1] = viz.split(',').map(Number);
    const from = Number(opt('from') ?? 0);
    await svgToPng(strobeSvg(level, run.frames.filter((f) => f.tick >= from && f.tick <= Number(opt('to') ?? 1e9)), { x0, y0, x1, y1, scale: Number(opt('scale') ?? 40) }), `${OUT}/full.png`);
  }
  if (ok && !args.includes('--nowrite')) writeFileSync('replays/full.json', JSON.stringify(toReplay('house', 0, run, { state: 'done' })));
  return ok;
}

if (what === 'map') {
  const [x0, y0, x1, y1] = (opt('viz') ?? '-3,-11,28,29').split(',').map(Number);
  await svgToPng(strobeSvg(level, [], { x0, y0, x1, y1, scale: Number(opt('scale') ?? 30) }), `${OUT}/map.png`);
} else if (what === 'full') {
  process.exit((await runFull()) ? 0 : 1);
} else if (what === 'all') {
  let all = true;
  for (let n = 0; n < BEAT_SCRIPTS.length; n++) all = (await runBeat(n)) && all;
  all = (await runBeat(3, beat3swing, 'beat3-swing')) && all;
  process.exit(all ? 0 : 1);
} else if (what === 'swing') {
  process.exit((await runBeat(3, beat3swing, 'beat3-swing')) ? 0 : 1);
} else {
  process.exit((await runBeat(Number(what))) ? 0 : 1);
}
