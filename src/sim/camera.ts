// The camera, as part of the deterministic step. It follows a point between the vine's
// middle and its tip, with soft lag and a small look-ahead toward the lantern.
//
// The player's lantern is clamped to the frame, so what the camera shows decides what the
// player can reach. The pilot runs this same camera and is clamped the same way: a recorded
// solution never puts the lantern anywhere a player could not.

import { hyp } from './dmath.ts';
import type { Sim } from './sim.ts';

export const VIEW_W = 12;
export const VIEW_H = 15;

// 1 - exp(-rate / 60), written out so every engine agrees.
const LAG_X = 0.031171; // rate 1.9 per second
const LAG_Y = 0.037609; // rate 2.3 per second

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);

export class CameraRig {
  x = 6;
  y = 6;
  px = 6;
  py = 6;
  /** The sandbox room has its own limits. */
  sandbox: boolean;

  constructor(sandbox = false) {
    this.sandbox = sandbox;
  }

  /** Where the camera wants to be, from where the vine is (never from which beat it is). */
  target(sim: Sim, lx: number, ly: number): { x: number; y: number } {
    const n = sim.segs.length;
    let fx = sim.checkpoint.x;
    let fy = sim.checkpoint.y + 1;
    let tipY = fy;
    if (n > 0) {
      const mid = sim.segs[n >> 1];
      const tp = sim.tipPoint();
      tipY = tp.y;
      fx = mid.x + (tp.x - mid.x) * 0.65;
      fy = mid.y + (tp.y - mid.y) * 0.65;
      const dx = lx - tp.x;
      const dy = ly - tp.y;
      const d = hyp(dx, dy);
      if (d > 1e-6) {
        const k = ((d < 1.6 ? d : 1.6) / d) * 0.3;
        fx += dx * k;
        fy += dy * k;
      }
    }
    if (this.sandbox) return { x: clamp(fx, 2.5, 19), y: clamp(fy + 1, 6, 9) };
    // Under the pavement: one room, its top edge just above the flagstones.
    if (tipY < -0.3) return { x: 5.6, y: clamp(fy, -9.3, -6.9) };
    // Above ground the house sits centred until the vine leaves it for the wire and the tree.
    const over = fx - 9.4;
    return { x: clamp(6 + (over > 0 ? over : 0), 6, 17.4), y: clamp(fy + 0.6, 6, 22.6) };
  }

  snap(sim: Sim, lx: number, ly: number): void {
    const t = this.target(sim, lx, ly);
    this.x = this.px = t.x;
    this.y = this.py = t.y;
  }

  /** One 60 Hz step, after the sim's. */
  step(sim: Sim, lx: number, ly: number): void {
    const t = this.target(sim, lx, ly);
    this.px = this.x;
    this.py = this.y;
    this.x += (t.x - this.x) * LAG_X;
    this.y += (t.y - this.y) * LAG_Y;
  }

  /** Keep a lantern position inside the frame. */
  clampX(x: number): number {
    return clamp(x, this.x - VIEW_W / 2, this.x + VIEW_W / 2);
  }

  clampY(y: number): number {
    return clamp(y, this.y - VIEW_H / 2, this.y + VIEW_H / 2);
  }

  inView(x: number, y: number, margin = 0): boolean {
    return x >= this.x - VIEW_W / 2 - margin && x <= this.x + VIEW_W / 2 + margin && y >= this.y - VIEW_H / 2 - margin && y <= this.y + VIEW_H / 2 + margin;
  }
}
