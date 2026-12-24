// Decides when the piece moves on. Pure: positions and seconds in, seconds out.

import type { Place } from './places.ts';

/** A change needs this much notice, for its crossfade. */
export const NOTICE = 0.5;
/** Wait this long for the end of a whole phrase; past that, half a phrase will do. */
export const PATIENCE = 6;
/** The finale needs at least this much of the last loop in front of the closing phrase. */
export const ROOM = 8;

/** The next good moment to leave a loop that is at `pos`, in seconds from now. */
export function leave(p: Place, pos: number): { wait: number; end: boolean } {
  const whole = [...p.phrases, p.len, p.phrases[0] + p.len].filter((t) => t - pos >= NOTICE);
  if (whole[0] - pos <= PATIENCE) return { wait: whole[0] - pos, end: whole[0] === p.len };
  const half = [...p.halves, p.halves[0] + p.len].filter((t) => t - pos >= NOTICE && t < whole[0]);
  const t = half[0] ?? whole[0];
  return { wait: t - pos, end: t === p.len };
}

/** Seconds until the last loop may give way to the closing phrase: always at its end. */
export function close(p: Place, pos: number): number {
  const left = p.len - pos;
  return left >= ROOM ? left : left + p.len;
}

/** How far the piano steps back, 0..1, for a player who has got no further for `stuck` seconds. */
export function away(stuck: number): number {
  const t = Math.min(1, Math.max(0, (stuck - 14) / 26));
  return t * t * (3 - 2 * t);
}
