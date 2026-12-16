// The shape kit registry. Every piece comes from a function with a stable id, so it can
// appear in the gallery, be reused in the level, and be replaced later.

import type { Pen } from '../pen.ts';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type KitOpts = Record<string, any>;

export interface KitPiece {
  id: string;
  group: string;
  /** Size of the gallery sample in units. The sample is drawn with its origin at the bottom centre. */
  w: number;
  h: number;
  /** Options the gallery (and any caller that passes none) draws it with. */
  sample?: KitOpts;
  draw: (pen: Pen, o: KitOpts) => void;
}

export const KIT: Record<string, KitPiece> = {};

export function defKit(piece: KitPiece): void {
  if (KIT[piece.id]) throw new Error(`duplicate kit id ${piece.id}`);
  KIT[piece.id] = piece;
}

/** Draw a kit piece at (x, y). */
export function kit(pen: Pen, id: string, x = 0, y = 0, o: KitOpts = {}, scale = 1, rot = 0): void {
  const p = KIT[id];
  if (!p) throw new Error(`unknown kit piece ${id}`);
  pen.push(x, y, rot, scale);
  p.draw(pen, { ...(p.sample ?? {}), ...o });
  pen.pop();
}
