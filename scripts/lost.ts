// Players who do not know the way: bots that climb, and bots that follow the next bud. For each
// stretch it counts who reaches the next checkpoint, who comes to a later one another way, and how long it takes.
//   node scripts/lost.ts [beat ...] [--runs=12] [--secs=45] [--who=up|bud] [--show]
import { DEFAULT_CONFIG } from '../src/sim/config.ts';
import { loadPhysics } from '../src/sim/physics.ts';
import { Sim } from '../src/sim/sim.ts';
import { BUDS, HOME, wayTo } from '../src/level/buds.ts';
import { houseLevel } from '../src/level/house.ts';

const args = process.argv.slice(2);
const opt = (k: string, d: string) => args.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d;
const beats = args.filter((a) => /^\d$/.test(a)).map(Number);
const RUNS = Number(opt('runs', '12'));
const SECS = Number(opt('secs', '45'));
const who = opt('who', 'up');
const R = await loadPhysics();
const rng = (seed: number) => () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;

const top = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, n]) => `${k} (${(n / 60).toFixed(0)} s)`).join('  ');

for (const beat of beats.length ? beats : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) {
  const got: number[] = [];
  let past = 0;
  let won = 0;
  let high = -99;
  const skips: string[] = [];
  for (let run = 0; run < RUNS; run++) {
    const r = rng(run * 7919 + beat * 131 + 17);
    const sim = new Sim(R, houseLevel(), DEFAULT_CONFIG, { beat });
    let [tx, ty, until, grow] = [0, 0, 0, true];
    let end = '';
    const todo = [...BUDS, HOME].filter((b) => b.beat === beat);
    let where = 0;
    const spots = new Map<string, number>();
    for (let t = 0; t < SECS * 60 && !end; t++) {
      const tip = sim.segs.length ? sim.tipPoint() : { x: sim.checkpoint.x, y: sim.checkpoint.y };
      if (t >= until) {
        // a player who follows the light looks a little way ahead along it
        const way = wayTo(tip.x, tip.y, todo[where]);
        const k = Math.min(way.length / 2 - 1, Math.round((1 + r() * 0.9) / 0.12));
        const goal = { x: way[k * 2], y: way[k * 2 + 1] };
        const to = Math.atan2(goal.y - tip.y, goal.x - tip.x);
        const a = who === 'bud' && r() < 0.75 ? to + (r() - 0.5) * 1.1 : r() < 0.8 ? Math.PI * (0.2 + 0.6 * r()) : Math.PI * 2 * r();
        const d = 1.2 + r() * 3;
        tx = tip.x + Math.cos(a) * d;
        ty = tip.y + Math.sin(a) * d;
        until = t + (who === 'bud' ? 25 + Math.floor(r() * 50) : 40 + Math.floor(r() * 120));
        grow = r() < 0.85;
      }
      sim.step({ x: tx, y: ty, grow, wither: false });
      if (!sim.segs.length) continue;
      const q = sim.tipPoint();
      high = Math.max(high, q.y);
      const cell = `${Math.round(q.x)},${Math.round(q.y)}`;
      spots.set(cell, (spots.get(cell) ?? 0) + 1);
      if (where < todo.length - 1 && Math.hypot(q.x - todo[where].x, q.y - todo[where].y) < todo[where].r) [where, until] = [where + 1, 0];
      if (sim.state === 'done') end = 'won';
      else if (sim.beat === beat + 1) end = 'next';
      else if (sim.beat > beat) end = `past to ${sim.beat}`;
      if (end === 'next') got.push(t / 60);
      else if (end === 'won') won++;
      else if (end) {
        past++;
        skips.push(end.slice(8));
      }
    }
    if (args.includes('--show')) console.log(`   run ${run}: ${end || 'nowhere'}, bud ${where + 1} of ${todo.length}, falls ${sim.stats.falls}, most often at ${top(spots)}`);
    sim.free();
  }
  got.sort((a, b) => a - b);
  console.log(`beat ${beat} (${who}): next checkpoint ${got.length}/${RUNS}${got.length ? `, median ${got[got.length >> 1].toFixed(0)} s` : ''}; a later one ${past}${skips.length ? ` (to ${[...new Set(skips)].join(', ')})` : ''}; goal ${won}; nowhere ${RUNS - got.length - past - won}; highest ${high.toFixed(1)}`);
}
