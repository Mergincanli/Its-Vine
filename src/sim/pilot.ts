// A waypoint pilot: it drives the sim the way a player would, through the lantern and two
// buttons, and its per-step input stream is what gets saved as a replay.

import { CameraRig } from './camera.ts';
import { DT, STEP_HZ } from './config.ts';
import { hyp } from './dmath.ts';
import { CHECK_EVERY, checkSample, packInputs, quant, type Replay } from './replay.ts';
import type { Sim } from './sim.ts';
import type { Input, SimEvent } from './types.ts';

export type Script = Generator<Input, void, void>;

export class PilotAbort extends Error {}

export class Pilot {
  sim: Sim;
  lx: number;
  ly: number;
  /** Lantern speed in units per second: brisk, but a hand could do it. */
  speed = 9;
  /** The camera the player would be looking through; the lantern cannot leave its frame. */
  rig: CameraRig | null = null;

  constructor(sim: Sim, x: number, y: number) {
    this.sim = sim;
    this.lx = x;
    this.ly = y;
  }

  frame(grow = false, wither = false): Input {
    if (this.sim.state === 'resprout') throw new PilotAbort(`fell at tick ${this.sim.tick}`);
    if (this.rig) {
      // a hair inside the edge, so rounding to 64ths never lands outside the frame
      this.lx = Math.min(this.rig.clampX(this.lx + 0.02), this.rig.clampX(this.lx - 0.02) + 0.02);
      this.ly = Math.min(this.rig.clampY(this.ly + 0.02), this.rig.clampY(this.ly - 0.02) + 0.02);
    }
    return { x: quant(this.lx), y: quant(this.ly), grow, wither };
  }

  tip(): { x: number; y: number } {
    return this.sim.tipPoint();
  }

  tipVel(): { x: number; y: number } {
    return this.sim.tip.body.linvel();
  }

  /** Move the lantern one step toward a point. True once it is there. */
  approach(x: number, y: number, speed = this.speed): boolean {
    const dx = x - this.lx;
    const dy = y - this.ly;
    const d = hyp(dx, dy);
    const s = speed * DT;
    if (d <= s) {
      this.lx = x;
      this.ly = y;
      return true;
    }
    this.lx += (dx / d) * s;
    this.ly += (dy / d) * s;
    return false;
  }

  *move(x: number, y: number, grow = false): Script {
    while (!this.approach(x, y)) yield this.frame(grow);
    yield this.frame(grow);
  }

  *hold(steps: number, grow = false, wither = false): Script {
    for (let i = 0; i < steps; i++) yield this.frame(grow, wither);
  }

  /** Keep the lantern on (or heading to) a point until a condition holds. */
  *until(cond: () => boolean, timeout: number, x = this.lx, y = this.ly, grow = false, what = 'until'): Script {
    let rest = 0;
    for (let i = 0; i < timeout; i++) {
      if (cond()) return;
      this.approach(x, y);
      if (grow && this.sim.nibbled) rest = 80;
      if (rest > 0) {
        rest--;
        timeout++;
        yield this.frame(false);
      } else yield this.frame(grow);
    }
    throw new PilotAbort(`${what}: timed out at tick ${this.sim.tick}`);
  }

  /** True when moths have left their lamp for the lantern. */
  mothsOut(): boolean {
    for (const m of this.sim.insects.moths) if (m.state !== 'lamp') return true;
    return false;
  }

  /**
   * Grow until the tip is within `tol` of a point, leading it with the lantern.
   * If moths land on the tip, let go and wait for them to drift home before going on.
   */
  *growTo(x: number, y: number, tol = 0.3, timeout = 600, lead = 0.8): Script {
    let rest = 0;
    for (let i = 0; i < timeout; i++) {
      const t = this.tip();
      const dx = x - t.x;
      const dy = y - t.y;
      const d = hyp(dx, dy);
      if (d <= tol) return;
      // A point the tip has already swept past cannot be reached without circling: let it go.
      const a = this.sim.tip.a;
      if (d < 0.9 && dx * Math.cos(a) + dy * Math.sin(a) < -0.35 * d) return;
      if (this.sim.nibbled) rest = 80;
      if (rest > 0) {
        rest--;
        timeout++;
        yield this.frame(false);
        continue;
      }
      // With moths about, hold the lantern well ahead so they gather away from the tip.
      const l = this.mothsOut() ? Math.max(lead, 1.6) : lead;
      const k = d > 1e-6 ? l / d : 0;
      this.approach(x + dx * k, y + dy * k);
      yield this.frame(true);
    }
    const t = this.tip();
    throw new PilotAbort(`growTo(${x}, ${y}): tip stuck at (${t.x.toFixed(2)}, ${t.y.toFixed(2)}) tick ${this.sim.tick}`);
  }

  /** Grow through a list of points [x0, y0, x1, y1, ...]. */
  *creep(pts: number[], tol = 0.3, timeout = 600, lead = 0.8): Script {
    for (let i = 0; i < pts.length; i += 2) yield* this.growTo(pts[i], pts[i + 1], tol, timeout, lead);
  }

  *witherTo(n: number): Script {
    while (this.sim.segs.length > n) yield this.frame(false, true);
  }

  /** Wait for at least `n` rootlets among the last `last` segments. */
  *rooted(n: number, last = 6, timeout = 180): Script {
    yield* this.until(
      () => {
        let c = 0;
        const segs = this.sim.segs;
        for (let i = Math.max(0, segs.length - last); i < segs.length; i++) if (segs[i].root) c++;
        return c >= n;
      },
      timeout,
      this.lx,
      this.ly,
      false,
      `rooted(${n})`,
    );
  }

  /** Rootlets whose foot lies inside a box. */
  rootsIn(x0: number, y0: number, x1: number, y1: number): number {
    let c = 0;
    for (const s of this.sim.segs) {
      const r = s.root;
      if (r && r.qx >= x0 && r.qx <= x1 && r.qy >= y0 && r.qy <= y1) c++;
    }
    return c;
  }

  /**
   * Grow toward a point in bursts, the way to get past moths: when they land on the tip,
   * let go, draw the lantern away so they follow, and come back.
   */
  *growBursts(x: number, y: number, tol: number, done: () => boolean, timeout = 1500, lead = 1.5): Script {
    for (let i = 0; i < timeout; i++) {
      if (done()) return;
      const t = this.tip();
      const dx = x - t.x;
      const dy = y - t.y;
      const d = hyp(dx, dy);
      if (d <= tol) return;
      if (this.sim.nibbled) {
        // Let go and wait for them to drift back to their lamp.
        for (let k = 0; k < 75; k++) {
          this.approach(t.x + (dx / (d || 1)) * 2.4, t.y + (dy / (d || 1)) * 2.4 + 0.8);
          yield this.frame(false);
        }
        continue;
      }
      // Lead the lantern well ahead, so moths that come to it stay clear of the tip.
      const k = lead / (d || 1);
      this.approach(x + dx * k, y + dy * k);
      yield this.frame(true);
    }
    throw new PilotAbort(`growBursts(${x}, ${y}): timed out at tick ${this.sim.tick}`);
  }

  /** Creep along a rope (wire, string of lights) until a condition holds. */
  *alongRope(index: number, dirX: number, done: () => boolean, timeout = 1500, above = 0.14, ahead = 4): Script {
    const links = this.sim.ropes[index].links;
    let rest = 0;
    for (let i = 0; i < timeout; i++) {
      if (done()) return;
      const t = this.tip();
      // nearest link, then aim a few links further on (further still when moths are about)
      let best = 0;
      let bd = Infinity;
      for (let k = 0; k < links.length; k++) {
        const d = hyp(links[k].x - t.x, links[k].y - t.y);
        if (d < bd) {
          bd = d;
          best = k;
        }
      }
      const step = links[links.length - 1].x > links[0].x === dirX > 0 ? 1 : -1;
      const far = this.mothsOut() || this.sim.nibbled ? ahead + 4 : ahead;
      const raw = best + step * far;
      const k = Math.max(0, Math.min(links.length - 1, raw));
      const over = Math.abs(raw - k) * links[k].half * 2;
      const l = links[k];
      this.approach(l.x + dirX * (0.3 + over), l.y + above - over * 0.6);
      if (this.sim.nibbled) rest = 80;
      if (rest > 0) {
        rest--;
        timeout++;
        yield this.frame(false);
      } else yield this.frame(true);
    }
    throw new PilotAbort(`alongRope: timed out at tick ${this.sim.tick}`);
  }

  /**
   * Lay the vine down on a surface: grow toward a point just inside it until at least `n`
   * rootlets have their feet in the given box.
   */
  *land(x: number, y: number, x0: number, y0: number, x1: number, y1: number, n = 2, timeout = 420): Script {
    yield* this.until(() => this.rootsIn(x0, y0, x1, y1) >= n, timeout, x, y, true, `land(${x}, ${y})`);
  }

  /** Wither back any loose end beyond the last rootlet, leaving at most `loose` free segments. */
  *trim(loose = 1, timeout = 240): Script {
    for (let i = 0; i < timeout; i++) {
      const segs = this.sim.segs;
      let free = 0;
      for (let k = segs.length - 1; k >= 0 && !segs[k].root; k--) free++;
      if (free <= loose || segs.length <= this.sim.cfg.minLen) return;
      yield this.frame(false, true);
    }
  }

  /** Rootlets holding on to a moving thing (the sign). */
  signRoots(): number {
    let c = 0;
    for (const s of this.sim.segs) if (s.root && s.root.body) c++;
    return c;
  }

  /** Wait until the tip has nearly stopped moving. */
  *settle(timeout = 240, speed = 0.4): Script {
    let calm = 0;
    for (let i = 0; i < timeout; i++) {
      const v = this.tipVel();
      calm = hyp(v.x, v.y) < speed ? calm + 1 : 0;
      if (calm > 12) return;
      yield this.frame();
    }
  }

  /**
   * Pump a swing: keep the lantern a little ahead of the tip in the direction it is moving,
   * so the weak pull adds energy on every pass.
   */
  *pump(cond: () => boolean, timeout: number, reach = 1.4, drop = 0.2): Script {
    for (let i = 0; i < timeout; i++) {
      if (cond()) return;
      const t = this.tip();
      const v = this.tipVel();
      const dir = v.x >= 0 ? 1 : -1;
      this.approach(t.x + dir * reach, t.y - drop, 18);
      yield this.frame(false);
    }
    throw new PilotAbort(`pump: timed out at tick ${this.sim.tick}`);
  }
}

export interface Frame {
  tick: number;
  pts: number[];
  roots: number[];
  lx: number;
  ly: number;
  grow: boolean;
}

export interface RunResult {
  ok: boolean;
  error: string;
  inputs: Input[];
  checks: number[][];
  frames: Frame[];
  events: SimEvent[];
  seconds: number;
}

export function snapshot(sim: Sim, inp: Input): Frame {
  const pts: number[] = [];
  const roots: number[] = [];
  const h = sim.cfg.segLen / 2;
  sim.segs.forEach((s, i) => {
    const cx = Math.cos(s.a) * h;
    const cy = Math.sin(s.a) * h;
    if (i === 0) pts.push(s.x - cx, s.y - cy);
    pts.push(s.x + cx, s.y + cy);
    if (s.root) roots.push(s.root.qx, s.root.qy);
  });
  return { tick: sim.tick, pts, roots, lx: inp.x, ly: inp.y, grow: inp.grow };
}

/** Run a script against a sim, recording everything a replay needs. */
export function runPilot(
  sim: Sim,
  make: (p: Pilot) => Script,
  opts: { maxSteps?: number; frameEvery?: number; start?: { x: number; y: number }; tail?: number; camera?: boolean; sandbox?: boolean } = {},
): RunResult {
  const tp = sim.segs.length ? sim.tipPoint() : { x: 0, y: 0 };
  const pilot = new Pilot(sim, opts.start?.x ?? tp.x, opts.start?.y ?? tp.y + 1);
  const rig = opts.camera === false ? null : new CameraRig(!!opts.sandbox);
  if (rig) {
    rig.snap(sim, quant(pilot.lx), quant(pilot.ly));
    pilot.rig = rig;
  }
  const inputs: Input[] = [];
  const checks: number[][] = [];
  const frames: Frame[] = [];
  const events: SimEvent[] = [];
  const maxSteps = opts.maxSteps ?? 60 * 120;
  let error = '';
  const gen = make(pilot);
  const feed = (inp: Input) => {
    sim.step(inp);
    rig?.step(sim, inp.x, inp.y);
    inputs.push(inp);
    for (const e of sim.events) if (e.t !== 'grow' && e.t !== 'rootlet' && e.t !== 'wither_tail') events.push(e);
    if (sim.tick % CHECK_EVERY === 0) checks.push(checkSample(sim));
    if (opts.frameEvery && sim.tick % opts.frameEvery === 0) frames.push(snapshot(sim, inp));
  };
  try {
    for (let i = 0; i < maxSteps; i++) {
      const r = gen.next();
      if (r.done) break;
      feed(r.value);
      if (sim.state === 'done') break;
    }
  } catch (e) {
    if (e instanceof PilotAbort) error = e.message;
    else throw e;
  }
  // A short still tail so a replay ends at rest.
  const last = inputs[inputs.length - 1] ?? { x: 0, y: 0, grow: false, wither: false };
  for (let i = 0; i < (opts.tail ?? 30) && !error; i++) feed({ x: last.x, y: last.y, grow: false, wither: false });
  return { ok: error === '', error, inputs, checks, frames, events, seconds: inputs.length / STEP_HZ };
}

export function toReplay(level: string, beat: number, run: RunResult, expect: Replay['expect']): Replay {
  return {
    level,
    beat,
    steps: run.inputs.length,
    data: packInputs(run.inputs),
    checks: run.checks,
    expect,
    seconds: run.seconds,
  };
}
