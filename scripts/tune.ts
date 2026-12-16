// Measures the section-3 feel targets headlessly. Run: node scripts/tune.ts
import { DEFAULT_CONFIG, type VineConfig } from '../src/sim/config.ts';
import { DEG, HALF_PI } from '../src/sim/dmath.ts';
import { loadPhysics } from '../src/sim/physics.ts';
import { Sim } from '../src/sim/sim.ts';
import { emptyLevel } from '../src/level/empty.ts';
import type { Level } from '../src/sim/types.ts';

const R = await loadPhysics();
const idle = { x: 0, y: 0, grow: false, wither: false };
const over: Partial<VineConfig> = {};
for (const a of process.argv.slice(2)) {
  const [k, v] = a.split('=');
  (over as Record<string, number>)[k] = Number(v);
}
const cfg: VineConfig = { ...DEFAULT_CONFIG, ...over, pull: 0 };
const f = (n: number) => n.toFixed(2);

function span(n: number) {
  const sim = new Sim(R, emptyLevel(), cfg, { bare: true });
  sim.buildVine(0, 0, Array(n + 1).fill(0), true, 0, true);
  for (let i = 0; i < 300; i++) sim.step(idle);
  const tp = sim.tipPoint();
  const heading = (sim.tip.a / DEG) % 360;
  console.log(`span ${n}: tip (${f(tp.x)}, ${f(tp.y)}) of length ${f(n * 0.25)}  tip heading ${f(heading)}°`);
  sim.free();
}

function column(n: number, lean: number) {
  const sim = new Sim(R, emptyLevel(), cfg, { bare: true });
  sim.buildVine(0, 0, Array(n + 1).fill(HALF_PI), true, -lean * DEG, true);
  let maxOff = 0;
  for (let i = 0; i < 480; i++) {
    sim.step(idle);
    maxOff = Math.max(maxOff, Math.abs(sim.tipPoint().x));
  }
  const tp = sim.tipPoint();
  const h = (n + 1) * 0.25;
  console.log(`column ${n} lean ${lean}°: tip (${f(tp.x)}, ${f(tp.y)}) of height ${f(h)} -> ${tp.y > 0.8 * h ? 'STANDS' : 'falls'}  max sway ${f(maxOff)}`);
  sim.free();
}

function dangle(n: number) {
  const sim = new Sim(R, emptyLevel(), cfg, { bare: true });
  sim.buildVine(0, 0, Array(n).fill(-HALF_PI), true, 20 * DEG, true);
  const cross: number[] = [];
  let prev = sim.tipPoint().x;
  let amp = 0;
  for (let i = 0; i < 900; i++) {
    sim.step(idle);
    const x = sim.tipPoint().x;
    if (prev < 0 && x >= 0) cross.push(i / 60);
    if (i > 600) amp = Math.max(amp, Math.abs(x));
    prev = x;
  }
  const periods = cross.slice(1).map((t, i) => t - cross[i]);
  console.log(`dangle ${n}: periods ${periods.slice(0, 5).map(f).join(', ')}  amplitude after 10 s ${f(amp)}`);
  sim.free();
}

function ceiling(rooted: number, hanging: number): boolean {
  const level: Level = emptyLevel();
  level.pieces.push({ id: 'ceil', kit: 'box', tag: 'grip', shapes: [{ t: 'box', x: 0, y: 0.5, w: 20, h: 1 }] });
  const sim = new Sim(R, level, cfg, { bare: true });
  const heads: number[] = [];
  for (let i = 0; i < rooted; i++) heads.push(0);
  const bend = Math.min(4, hanging);
  for (let i = 0; i < bend; i++) heads.push((-(i + 1) * 90 * DEG) / bend);
  for (let i = bend; i < hanging; i++) heads.push(-HALF_PI);
  sim.buildVine(-2, -cfg.segRadius - 0.005, heads, false, 0, true);
  sim.rootNow();
  // only the first `rooted` segments keep their rootlets
  for (let i = rooted; i < sim.segs.length; i++) {
    sim.segs[i].root = null;
    sim.segs[i].cool = 100000;
  }
  let held = true;
  let maxLoad = 0;
  for (let i = 0; i < 360; i++) {
    sim.step(idle);
    for (const r of sim.runs()) maxLoad = Math.max(maxLoad, r.load);
    if (i > 30 && sim.rootCount() === 0) {
      held = false;
      break;
    }
  }
  console.log(`ceiling ${rooted} rooted + ${hanging} hanging: ${held ? 'HOLDS' : 'falls'}  rootlets ${sim.rootCount()}  peak run load ${f(maxLoad)}`);
  sim.free();
  return held;
}

function ceilDangle(rooted: number, hanging: number) {
  const level: Level = emptyLevel();
  level.pieces.push({ id: 'ceil', kit: 'box', tag: 'grip', shapes: [{ t: 'box', x: 0, y: 0.5, w: 20, h: 1 }] });
  const sim = new Sim(R, level, cfg, { bare: true });
  const heads: number[] = [];
  for (let i = 0; i < rooted; i++) heads.push(0);
  for (let i = 0; i < 4; i++) heads.push((-(i + 1) * 90 * DEG) / 4);
  for (let i = 4; i < hanging; i++) heads.push(-HALF_PI);
  sim.buildVine(-2, -cfg.segRadius - 0.005, heads, false, 0, true);
  sim.rootNow();
  // kick the hanging part sideways
  for (let i = rooted + 4; i < sim.segs.length; i++) {
    const k = (i - rooted - 3) / (hanging - 3);
    sim.segs[i].body.setLinvel({ x: 6 * k, y: 0 }, true);
  }
  const x0 = sim.tipPoint().x;
  const cross: number[] = [];
  let prev = 0;
  let amp = 0;
  let amp2 = 0;
  for (let i = 0; i < 900; i++) {
    sim.step(idle);
    const x = sim.tipPoint().x - x0;
    if (prev < 0 && x >= 0) cross.push(i / 60);
    if (i < 120) amp = Math.max(amp, Math.abs(x));
    if (i > 600) amp2 = Math.max(amp2, Math.abs(x));
    prev = x;
  }
  const periods = cross.slice(1).map((t, i) => t - cross[i]);
  console.log(`ceiling dangle ${rooted}+${hanging}: periods ${periods.slice(0, 5).map(f).join(', ')}  amp ${f(amp)} -> ${f(amp2)} after 10 s  rootlets ${sim.rootCount()}`);
  sim.free();
}

console.log('config', JSON.stringify(over));
ceilDangle(6, 16);
ceilDangle(6, 12);
for (const n of [6, 9, 12]) span(n);
for (const l of [0, 5, 10, 15, 20, 25]) column(14, l);
column(12, 15); column(16, 5); column(16, 10); column(18, 5); column(20, 3);
dangle(16);
for (const h of [3, 5, 6, 7, 9]) ceiling(1, h);
for (const h of [10, 12, 14, 16]) ceiling(2, h);
for (const h of [20, 24, 26, 30]) ceiling(4, h);
const t0 = performance.now();
{
  const sim = new Sim(R, emptyLevel(), cfg, { bare: true });
  sim.buildVine(0, 0, Array(40).fill(-HALF_PI), true, 30 * DEG, true);
  for (let i = 0; i < 600; i++) sim.step(idle);
  console.log(`40 segments: ${f((performance.now() - t0) / 600)} ms per 60 Hz step`);
}
