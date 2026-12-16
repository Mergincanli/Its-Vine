// Replays are the solver: every recorded solution must still reach its goal, tick for tick.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../src/sim/config.ts';
import { packInputs, playReplay, unpackInputs, type Replay } from '../src/sim/replay.ts';
import { Sim } from '../src/sim/sim.ts';
import { levelByName, configFor } from '../src/level/index.ts';
import type { Input } from '../src/sim/types.ts';
import { R } from './helpers.ts';

describe('replay packing', () => {
  it('round-trips input exactly', () => {
    const inputs: Input[] = [];
    let x = 0;
    let y = 0;
    for (let i = 0; i < 2000; i++) {
      if (i % 7 < 4) x += ((i * 37) % 11) / 64 - 5 / 64;
      if (i % 300 === 0) y += 40.5;
      if (i % 5 === 0) y -= 3 / 64;
      inputs.push({ x, y, grow: i % 9 < 5, wither: i % 13 === 0 });
    }
    const back = unpackInputs(packInputs(inputs));
    expect(back.length).toBe(inputs.length);
    for (let i = 0; i < inputs.length; i++) expect(back[i]).toEqual(inputs[i]);
  });
});

describe('recorded solutions', () => {
  const files = readdirSync('replays').filter((f) => f.endsWith('.json')).sort();
  it('there is at least one replay', () => {
    expect(files.length).toBeGreaterThan(0);
  });
  for (const f of files) {
    it(`${f} still reaches its goal`, () => {
      const replay = JSON.parse(readFileSync(`replays/${f}`, 'utf8')) as Replay;
      const level = levelByName(replay.level);
      const sim = new Sim(R, level, { ...DEFAULT_CONFIG, ...configFor(replay.level) }, { beat: replay.beat });
      const res = playReplay(sim, replay, undefined, replay.level === 'sandbox');
      expect(res.reason).toBe('');
      expect(res.divergedAt).toBe(-1);
      // the lantern never leaves the frame a player would be looking through
      expect(res.offscreen).toBe(0);
      sim.free();
    });
  }
});
