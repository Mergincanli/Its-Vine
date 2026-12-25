// Every tunable of the vine. Forces are written in "segment weights" (mass * gravity)
// and torques in "segment weight * segment length", so the numbers read as game facts:
// rootCap 7 means one rootlet carries seven hanging segments.

export interface VineConfig {
  /** Physics sub-steps per 60 Hz step. */
  substeps: number;
  solverIters: number;
  gravity: number;
  segLen: number;
  segRadius: number;
  /** Joint spring, torque per radian, in weight*length. */
  stiff: number;
  /** Joint damping, in weight*length*seconds per radian. */
  damp: number;
  /** Torque cap of the joint spring, in weight*length. */
  torqueCap: number;
  /** Joint limit either way from the grown angle, degrees. */
  limitDeg: number;
  /** Seconds a segment stays young. */
  youngSec: number;
  /** Stiffness factor while young. */
  youngStiff: number;
  /** Torque cap factor while young. */
  youngCap: number;
  linDamp: number;
  angDamp: number;
  /** Segments grown per second. */
  growRate: number;
  /** Largest turn toward the lantern per new segment, degrees. */
  turnDeg: number;
  /** Growth pauses when the lantern is this close to the tip. */
  hover: number;
  /** Segments withered back per second. */
  witherRate: number;
  minLen: number;
  startMax: number;
  waterGain: number;
  /** Seconds a walled-in tip waits before it backs out, and between the segments it gives up. */
  backSec: number;
  /** Weak pull of the tip toward the lantern, in weights. */
  pull: number;
  /** Distance at which the pull reaches full strength. */
  pullRange: number;
  /** Seconds of contact before a rootlet grows. */
  rootDelay: number;
  /** Gap that still counts as touching. */
  rootReach: number;
  /** A rootlet holds its segment this far off the surface. */
  rootStandoff: number;
  /** A rootlet snaps when stretched past this. */
  rootSnap: number;
  /** Rootlet spring, in weights per unit. */
  rootK: number;
  /** Rootlet damping as a fraction of critical. */
  rootDamp: number;
  /** Load one rootlet adds to what its run of rootlets can carry, in weights. */
  rootCap: number;
  /** Seconds over which a rootlet's load is averaged before it is judged. */
  rootEase: number;
  /** Seconds before a snapped rootlet can regrow. */
  rootRegrow: number;
  /** Seconds between pops when a run of rootlets is overloaded. */
  popGap: number;
  /** Falling this far below the last water with nothing rooted re-sprouts. */
  fallDepth: number;
  /** The whole vine lying this far below the last checkpoint has fallen too, even if it caught hold. */
  lowDepth: number;
  /** Seconds it may lie there before it re-sprouts. */
  lowSec: number;
  /** Seconds both buttons must be held to re-sprout. */
  holdSec: number;
  /** Seconds between the old vine drying and the new shoot. */
  resproutSec: number;
  frictionGrip: number;
  frictionSlip: number;
  bounce: number;
}

export const DEFAULT_CONFIG: VineConfig = {
  substeps: 4,
  solverIters: 8,
  gravity: 19,
  segLen: 0.25,
  segRadius: 0.09,
  stiff: 1500,
  damp: 10,
  torqueCap: 36,
  limitDeg: 40,
  youngSec: 1.5,
  youngStiff: 0.5,
  youngCap: 0.8,
  linDamp: 0.04,
  angDamp: 0.4,
  growRate: 6,
  turnDeg: 25,
  hover: 0.4,
  witherRate: 12,
  minLen: 3,
  backSec: 0.18,
  startMax: 10,
  waterGain: 4,
  pull: 2.2,
  pullRange: 1.2,
  rootDelay: 0.12,
  rootReach: 0.045,
  rootStandoff: 0.03,
  rootSnap: 0.12,
  rootK: 600,
  rootDamp: 0.35,
  rootCap: 8.5,
  rootEase: 0.2,
  rootRegrow: 0.4,
  popGap: 0.07,
  fallDepth: 5,
  lowDepth: 3,
  lowSec: 1.5,
  holdSec: 1,
  resproutSec: 0.7,
  frictionGrip: 1.1,
  frictionSlip: 0.02,
  bounce: 0.88,
};

export const STEP_HZ = 60;
export const DT = 1 / STEP_HZ;

/** Editable constants shown in the game. */
export const TITLE = 'Its Vine!';
export const CREDIT = 'Visual language after the illustrations of Laura El. Unofficial prototype.';
