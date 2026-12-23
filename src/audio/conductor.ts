// Decides what the piano plays next. Pure: the game tells it how far the player has got, and
// it answers with one unit of music at a time.

import { BEATS, UNITS, finale, unit, waiting, type Unit } from './score.ts';

export class Conductor {
  /** Last unit of the piece that was played, or -1. */
  at = -1;
  /** Units spent waiting since then. */
  waited = 0;
  /** Where the player has got to, in units. */
  private goal = 0;
  private page: Unit[] | null = null;

  reset(beat = 0): void {
    this.at = beat * UNITS - 1;
    this.goal = beat * UNITS;
    this.waited = 0;
    this.page = null;
  }

  /** The player is `within` 0..1 of the way through a beat. The piece never goes back. */
  progress(beat: number, within: number): void {
    const g = Math.min(BEATS * UNITS - 1, beat * UNITS + Math.floor(Math.min(0.999, within) * UNITS));
    this.goal = Math.max(this.goal, g);
  }

  /** The window has opened: play the last page through. */
  finish(): void {
    if (!this.page) this.page = finale();
  }

  get finished(): boolean {
    return this.page !== null && this.page.length === 0;
  }

  next(): Unit | null {
    if (this.page) return this.page.shift() ?? null;
    if (this.goal > this.at) {
      const here = Math.floor(Math.max(0, this.at) / UNITS);
      const there = Math.floor(this.goal / UNITS);
      // a new stretch starts at its own beginning; inside one, never fall more than a phrase behind
      if (there > here && this.at < there * UNITS) this.at = there * UNITS;
      else if (this.goal - this.at > 4) this.at = Math.min(this.goal, (this.at + 3) & ~1);
      else this.at++;
      this.waited = 0;
      return unit(this.at);
    }
    return waiting(this.at, this.waited++);
  }
}
