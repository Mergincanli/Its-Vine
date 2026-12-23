// Clumsy players: bots that hold the grow button and wave the lantern about, as a person does on
// a first run. It reports every stall: grow held, lantern well away from the tip, nothing growing.
//   node scripts/stuck.ts [beat ...] [--runs=12] [--secs=40] [--show]
import { DEFAULT_CONFIG } from '../src/sim/config.ts';
import { loadPhysics } from '../src/sim/physics.ts';
import { Sim } from '../src/sim/sim.ts';
import { houseLevel } from '../src/level/house.ts';

const args = process.argv.slice(2);
const opt = (k: string, d: number) => Number(args.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d);
const beats = args.filter((a) => /^\d$/.test(a)).map(Number);
const RUNS = opt('runs', 12);
const SECS = opt('secs', 40);
const R = await loadPhysics();
const rng = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};

for (const beat of beats.length ? beats : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) {
  let longest = 0;
  let stalls = 0;
  let stalled = 0;
  let held = 0;
  let where = '';
  const spots: string[] = [];
  for (let run = 0; run < RUNS; run++) {
    const r = rng(run * 977 + beat * 31 + 5);
    const sim = new Sim(R, houseLevel(), DEFAULT_CONFIG, { beat });
    let tx = 0;
    let ty = 0;
    let until = 0;
    let since = 0;
    let grow = true;
    for (let t = 0; t < SECS * 60; t++) {
      const tip = sim.segs.length ? sim.tipPoint() : { x: sim.checkpoint.x, y: sim.checkpoint.y };
      if (t >= until) {
        // mostly up, sometimes anywhere, and held for a while: a person who is trying to climb
        const up = r() < 0.7;
        const a = up ? Math.PI * (0.15 + 0.7 * r()) : Math.PI * 2 * r();
        const d = 1.5 + r() * 4;
        tx = tip.x + Math.cos(a) * d;
        ty = tip.y + Math.sin(a) * d;
        until = t + 60 + Math.floor(r() * 180);
        grow = r() < 0.9;
      }
      const before = sim.stats.grown;
      sim.step({ x: tx, y: ty, grow, wither: false });
      const far = Math.hypot(tx - tip.x, ty - tip.y) > 0.7;
      if (grow && sim.state === 'play' && far) {
        held++;
        if (sim.stats.grown > before) since = 0;
        else since++;
        if (since === 60) {
          stalls++;
          if (spots.length < 400) spots.push(`${tip.x.toFixed(1)},${tip.y.toFixed(1)}`);
        }
        if (since > 60) stalled++;
        if (since > longest) {
          longest = since;
          const s = sim.tip;
          where = `run ${run} at ${(t / 60).toFixed(1)} s, tip ${tip.x.toFixed(2)}, ${tip.y.toFixed(2)} facing ${((s.a * 180) / Math.PI).toFixed(0)}°, light ${tx.toFixed(1)}, ${ty.toFixed(1)}, ${sim.segs.length}/${sim.maxLen}`;
        }
      } else since = 0;
    }
    sim.free();
  }
  console.log(`beat ${beat}: ${stalls} stalls over 1 s in ${RUNS} runs, ${((100 * stalled) / Math.max(1, held)).toFixed(1)}% of holding time, longest ${(longest / 60).toFixed(1)} s (${where})`);
  if (args.includes('--show')) console.log('   ', [...new Set(spots)].slice(0, 14).join('  '));
}
