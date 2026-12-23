// Shared data types: the level record, the per-step input and sim events.
// The level record is the single source for both physics and art.

export type Surface = 'grip' | 'slip' | 'bounce';

export type Shape =
  | { t: 'box'; x: number; y: number; w: number; h: number; rot?: number }
  | { t: 'poly'; pts: number[] }
  | { t: 'circle'; x: number; y: number; r: number }
  | { t: 'cap'; ax: number; ay: number; bx: number; by: number; r: number };

export type Mount =
  /** Swings on a pin at (x, y). */
  | { t: 'hinge'; x: number; y: number; damping?: number; mass?: number }
  /** Slides along (dx, dy) between min and max from its start. */
  | { t: 'slide'; dx: number; dy: number; min: number; max: number; damping?: number; mass?: number };

export type ArtParams = Record<string, number | string | boolean | number[]>;

/** One solid thing in the scene. `shapes` are its colliders, `kit` draws it. */
export interface Piece {
  id: string;
  kit: string;
  tag: Surface;
  shapes: Shape[];
  mount?: Mount;
  /** Growth may push into it (flagstones). */
  pushable?: boolean;
  art?: ArtParams;
}

/** A sagging chain of links pinned at both ends: wires and string lights. */
export interface Rope {
  id: string;
  kit: string;
  tag: Surface;
  ax: number;
  ay: number;
  bx: number;
  by: number;
  links: number;
  /** Length as a multiple of the straight distance. */
  slack: number;
  r: number;
  art?: ArtParams;
}

export interface Water {
  id: string;
  kit: string;
  x: number;
  y: number;
  r: number;
  /** Where a new shoot sprouts, and its heading in radians. */
  sx: number;
  sy: number;
  sdir: number;
  art?: ArtParams;
}

export interface Lamp {
  id: string;
  kit: string;
  x: number;
  y: number;
  /** Radius of the pool of light: beetles turn at its edge, foliage is lit inside. */
  radius: number;
  art?: ArtParams;
}

export interface BeetleRec {
  id: string;
  /** Polyline the beetle walks, world coordinates. */
  path: number[];
  /** true: closed loop. false: back and forth. */
  loop: boolean;
  speed?: number;
  /** Starting distance along the path. */
  s0?: number;
}

export interface MothRec {
  id: string;
  lamp: string;
  n: number;
}

export interface BirdRec {
  id: string;
  rope: string;
  /** Position along the rope, 0..1. */
  u: number;
}

export interface Zone {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface Beat {
  n: number;
  name: string;
  key: string;
  weather: string;
  /** Where ?beat=n sprouts. */
  start: { x: number; y: number; dir: number };
  /** The tip entering this zone starts the beat. */
  zone: Zone;
  /** Maximum length the player has on arrival. */
  maxAtStart: number;
  /** Last water before this beat, or '' for the seed. */
  checkpoint: string;
  /** Camera focus region for this beat (the key blends between regions). */
  focus?: Zone;
}

export interface Level {
  name: string;
  bounds: Zone;
  seed: { x: number; y: number; dir: number };
  goal: Zone;
  pieces: Piece[];
  ropes: Rope[];
  waters: Water[];
  lamps: Lamp[];
  beetles: BeetleRec[];
  moths: MothRec[];
  birds: BirdRec[];
  beats: Beat[];
}

/** One fixed step of player input. The lantern is in world space. */
export interface Input {
  x: number;
  y: number;
  grow: boolean;
  wither: boolean;
}

export type SimEvent =
  | { t: 'grow'; x: number; y: number; id: number; len: number }
  /** Growth is walled in; the tip is about to back out. */
  | { t: 'blocked'; x: number; y: number }
  /** A walled-in tip turned hard and found a way out. */
  | { t: 'turned'; x: number; y: number }
  /** Moths have eaten their fill and fly off. */
  | { t: 'sated'; x: number; y: number }
  | { t: 'wither_tail'; x: number; y: number }
  | { t: 'wither_tip'; x: number; y: number }
  | { t: 'rootlet'; x: number; y: number; deep: boolean }
  | { t: 'snap'; x: number; y: number }
  | { t: 'drink'; id: string; x: number; y: number; max: number }
  | { t: 'fall'; beat: number; cause: string }
  | { t: 'resprout'; x: number; y: number }
  | { t: 'beat_start'; beat: number }
  | { t: 'beat_complete'; beat: number; seconds: number }
  | { t: 'run_start' }
  | { t: 'run_complete'; seconds: number }
  | { t: 'jaws'; x: number; y: number; id: string }
  | { t: 'snip'; x: number; y: number; id: string; lost: number }
  | { t: 'nibble'; x: number; y: number }
  | { t: 'bird'; x: number; y: number; id: string };
