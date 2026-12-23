// How far along the way up the player is, and how long it has been since they got any further.
// The music and the guide both read it. It watches the sim and never touches it.

import { ROUTE } from '../level/route.ts';
import { DT } from './config.ts';
import type { Sim } from './sim.ts';

const N = ROUTE.length;
/** Distance along the route at each point. */
const CUM: number[] = [0];
for (let i = 1; i < N; i++) CUM.push(CUM[i - 1] + Math.hypot(ROUTE[i][0] - ROUTE[i - 1][0], ROUTE[i][1] - ROUTE[i - 1][1]));
const FIRST = Array.from({ length: 11 }, (_, b) => {
  const i = ROUTE.findIndex((p) => p[2] >= b);
  return i < 0 ? N - 1 : i;
});

export class Progress {
  /** Nearest route point to the tip. */
  at = 0;
  /** Furthest point reached since the last fall. */
  private mark = 0;
  /** Seconds without getting any further. */
  stuck = 0;
  /** True on the step a new place with hold was reached: the piano answers it. */
  gained = false;

  constructor(beat = 0) {
    this.reset(beat);
  }

  reset(beat = 0): void {
    this.at = this.mark = FIRST[beat];
    this.stuck = 0;
    this.gained = false;
  }

  step(sim: Sim): void {
    this.gained = false;
    if (sim.state === 'done') {
      this.at = N - 1;
      this.stuck = 0;
      return;
    }
    if (sim.state !== 'play' || !sim.segs.length) return;
    this.stuck += DT;
    for (const e of sim.events) {
      if (e.t === 'blocked') this.stuck += 2.5;
      else if (e.t === 'drink') this.stuck = 0;
      else if (e.t === 'resprout') this.mark = 0;
    }
    if (sim.tick % 6) return;
    const t = sim.tipPoint();
    const near = (lo: number, hi: number) => {
      let best = -1;
      let bd = 1.5;
      for (let i = Math.max(0, lo); i < Math.min(N, hi); i++) {
        const d = Math.hypot(ROUTE[i][0] - t.x, ROUTE[i][1] - t.y);
        if (d < bd) {
          bd = d;
          best = i;
        }
      }
      return best;
    };
    // close to where it was first; anywhere on the way up when it has fallen off
    let i = near(this.at - 14, this.at + 24);
    if (i < 0) i = near(0, FIRST[Math.min(10, sim.beat + 1)] + 6);
    if (i < 0) return;
    this.at = i;
    if (CUM[i] > CUM[this.mark] + 0.35) {
      this.gained = ROUTE[i][3] > 0;
      this.mark = i;
      this.stuck = 0;
    } else if (this.mark === 0) this.mark = i;
  }

  /** Progress through a beat, 0..1. */
  within(beat: number): number {
    const a = CUM[FIRST[beat]];
    const b = CUM[FIRST[beat + 1]];
    return Math.min(1, Math.max(0, (CUM[this.at] - a) / Math.max(0.1, b - a)));
  }

  /** Water the player needs before going on, or null. */
  thirst(sim: Sim): { x: number; y: number } | null {
    const want = [sim.level.beats[sim.beat]?.checkpoint, sim.beat === 1 ? 'puddle' : ''];
    const w = sim.level.waters.find((q) => want.includes(q.id) && !sim.drunk.has(q.id));
    return w ? { x: w.x, y: w.y } : null;
  }

  /** The way on from the tip: points to follow, ending at the next place with hold (or at water). */
  way(sim: Sim, length = 3.2): number[] {
    const t = sim.tipPoint();
    const dry = this.thirst(sim);
    if (dry) return [t.x, t.y, (t.x + dry.x) / 2, Math.max(t.y, dry.y) + 0.7, dry.x, dry.y + 0.1];
    const pts = [t.x, t.y];
    for (let i = this.at + 2; i < N; i++) {
      pts.push(ROUTE[i][0], ROUTE[i][1]);
      const d = CUM[i] - CUM[this.at];
      if ((d > length * 0.6 && ROUTE[i][3]) || d > length * 1.7) break;
    }
    return pts;
  }
}
