// Writes src/level/route.ts: the way up the house, taken from the recorded full run. The game
// uses it to know how far along a player is (for the music) and where to point a lost one.
//   node scripts/route.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { DEFAULT_CONFIG } from '../src/sim/config.ts';
import { loadPhysics } from '../src/sim/physics.ts';
import { unpackInputs, type Replay } from '../src/sim/replay.ts';
import { Sim } from '../src/sim/sim.ts';
import { houseLevel } from '../src/level/house.ts';

const replay = JSON.parse(readFileSync('replays/full.json', 'utf8')) as Replay;
const sim = new Sim(await loadPhysics(), houseLevel(), DEFAULT_CONFIG);
/** x, y, beat, and whether the tip has hold there. */
let path: [number, number, number, number][] = [];
for (const inp of unpackInputs(replay.data)) {
  sim.step(inp);
  if (sim.state !== 'play' || !sim.segs.length || sim.tick % 4) continue;
  const t = sim.tipPoint();
  const hold = sim.segs.slice(-2).some((s) => s.root) ? 1 : 0;
  // coming back to a place already on the path cuts out the detour in between
  const back = path.findIndex((p, i) => i < path.length - 3 && p[2] === sim.beat && Math.hypot(p[0] - t.x, p[1] - t.y) < 0.3);
  if (back >= 0) path = path.slice(0, back + 1);
  const last = path[path.length - 1];
  if (!last || Math.hypot(last[0] - t.x, last[1] - t.y) > 0.22) path.push([t.x, t.y, sim.beat, hold]);
  else if (hold) last[3] = 1;
}
// drop points that lie on the line between their neighbours, but keep the holds
const keep = path.filter((p, i) => {
  if (i === 0 || i === path.length - 1 || path[i - 1][2] !== p[2]) return true;
  const a = path[i - 1];
  const b = path[i + 1];
  const area = Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]));
  return area / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1) > 0.02 || i % 3 === 0;
});
const flat = keep.map((p) => `[${p[0].toFixed(2)}, ${p[1].toFixed(2)}, ${p[2]}, ${p[3]}]`);
let out = '// Written by scripts/route.ts from replays/full.json. Do not edit by hand.\n\n/** The way up: x, y, beat, and 1 where the tip has hold. */\nexport const ROUTE: readonly (readonly [number, number, number, number])[] = [\n';
for (let i = 0; i < flat.length; i += 5) out += `  ${flat.slice(i, i + 5).join(', ')},\n`;
writeFileSync('src/level/route.ts', `${out}];\n`);
const per = Array.from({ length: 10 }, (_, b) => keep.filter((p) => p[2] === b).length);
console.log(`${keep.length} points, per beat ${per.join(' ')}, state ${sim.state}`);
