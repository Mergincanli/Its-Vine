// The recorded piece: its marks, when it moves on, and that the player of it does as told.
import { existsSync, readdirSync, statSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NOTICE, PATIENCE, ROOM, away, close, leave } from '../src/audio/conductor.ts';
import { Music } from '../src/audio/music.ts';
import { CODA, CODA_FILE, LAST, PAD, PLACES } from '../src/audio/places.ts';
import { houseLevel } from '../src/level/house.ts';

const file = (n: string) => `src/audio/loops/${n}.mp3`;

describe('places', () => {
  it('there is a loop for every beat, a closing phrase, and nothing else', () => {
    expect(PLACES).toHaveLength(houseLevel().beats.length);
    const want = [...PLACES.map((p) => p.file), CODA_FILE];
    for (const n of want) expect(existsSync(file(n)), n).toBe(true);
    expect(readdirSync('src/audio/loops').sort()).toEqual(want.map((n) => `${n}.mp3`));
  });

  it('is small: the first loop comes with the game, the rest one at a time', () => {
    expect(statSync(file(PLACES[0].file)).size).toBeLessThan(300_000);
    for (const p of PLACES) expect(statSync(file(p.file)).size, p.file).toBeLessThan(800_000);
  });

  it('marks are in order and inside the loop', () => {
    for (const p of PLACES) {
      const all = [...p.phrases, ...p.halves].sort((a, b) => a - b);
      expect(all[0], p.file).toBeGreaterThan(p.lead);
      expect(all[all.length - 1], p.file).toBeLessThan(p.len);
      for (let i = 1; i < all.length; i++) expect(all[i] - all[i - 1], p.file).toBeGreaterThan(2);
    }
  });
});

describe('conductor', () => {
  it('leaves only at the start of a phrase or at the end, and never keeps anyone waiting', () => {
    let longest = 0;
    PLACES.forEach((p, n) => {
      for (let pos = 0; pos < p.len; pos += 0.05) {
        const { wait, end } = leave(p, pos);
        const at = (pos + wait) % p.len;
        const marks = [0, p.len, ...p.phrases, ...p.halves];
        expect(Math.min(...marks.map((m) => Math.abs(m - at))), `${p.file} ${pos}`).toBeLessThan(1e-6);
        expect(end).toBe(Math.abs(pos + wait - p.len) < 1e-6);
        expect(wait).toBeGreaterThanOrEqual(NOTICE - 1e-9);
        // underground there are only a few notes to hold on to
        if (n > 0) longest = Math.max(longest, wait);
        else expect(wait).toBeLessThan(9.5);
      }
    });
    expect(longest).toBeLessThanOrEqual(PATIENCE + 0.1);
  });

  it('closes at the end of the last loop, with room for the finale', () => {
    const p = PLACES[LAST];
    for (let pos = 0; pos < p.len; pos += 0.1) {
      const left = close(p, pos);
      expect(left).toBeGreaterThanOrEqual(ROOM);
      const rounds = (pos + left) / p.len;
      expect(rounds).toBeCloseTo(Math.round(rounds), 6);
    }
  });

  it('steps back only from somebody who is really stuck', () => {
    expect(away(0)).toBe(0);
    expect(away(13)).toBe(0);
    expect(away(27)).toBeCloseTo(0.5, 1);
    expect(away(60)).toBe(1);
  });
});

// A clock and a few nodes that only write down what they were told.
interface Src { n: number; start: number; stop: number; loop: boolean; loopStart: number; loopEnd: number; gain: [string, number, number][] }
function desk() {
  const made: Src[] = [];
  const param = (log: [string, number, number][] = []) => ({ value: 0, setValueAtTime: (v: number, t: number) => log.push(['set', v, t]), linearRampToValueAtTime: (v: number, t: number) => log.push(['ramp', v, t]), setTargetAtTime: (v: number, t: number) => log.push(['to', v, t]) });
  const bus: [string, number, number][] = [];
  let gains = 0;
  const ctx = {
    currentTime: 0,
    state: 'running',
    createGain: () => {
      const log = gains++ ? [] : bus;
      const g = { gain: param(log), log, connect: (x: unknown) => x, disconnect: () => undefined };
      return g;
    },
    createBiquadFilter: () => ({ type: '', Q: param(), frequency: param(), connect: (x: unknown) => x }),
    createBufferSource: () => {
      const s = { n: -1, start: -1, stop: Infinity, loop: false, loopStart: 0, loopEnd: 0, gain: [] as [string, number, number][] };
      made.push(s);
      return {
        set buffer(b: { n: number }) { s.n = b.n; },
        set loop(v: boolean) { s.loop = v; },
        set loopStart(v: number) { s.loopStart = v; },
        set loopEnd(v: number) { s.loopEnd = v; },
        connect: (g: { log: [string, number, number][] }) => ((s.gain = g.log), g),
        start: (t: number) => (s.start = t),
        stop: (t: number) => (s.stop = Math.min(s.stop, t)),
      };
    },
    decodeAudioData: async (raw: { n: number }) => ({ n: raw.n }),
  };
  return { ctx, made, bus };
}

describe('music', () => {
  let broken: Set<number>;
  let asked: number[];
  beforeEach(() => {
    broken = new Set();
    asked = [];
    vi.stubGlobal('fetch', async (url: string) => {
      const n = Number(/(\d\d)-[a-z-]+\.mp3/.exec(url)![1]) - 1;
      asked.push(n);
      return { ok: !broken.has(n), status: 404, arrayBuffer: async () => ({ n }) };
    });
  });
  afterEach(() => void vi.unstubAllGlobals());

  async function run(m: Music, d: ReturnType<typeof desk>, seconds: number, stuck = 0): Promise<void> {
    const end = d.ctx.currentTime + seconds;
    while (d.ctx.currentTime < end) {
      m.update(stuck);
      await Promise.resolve();
      await Promise.resolve();
      if (Math.round(d.ctx.currentTime * 60) % 30 === 0) await new Promise((r) => setImmediate(r));
      d.ctx.currentTime += 1 / 60;
    }
  }

  function begin(beat = 0) {
    const d = desk();
    const m = new Music();
    m.attach(d.ctx as unknown as AudioContext, {} as AudioNode);
    m.play(beat);
    return { d, m };
  }

  it('repeats a loop inside its padding until the player gets further', async () => {
    const { d, m } = begin();
    await run(m, d, 120);
    expect(d.made).toHaveLength(1);
    expect(d.made[0]).toMatchObject({ n: 0, loop: true, stop: Infinity });
    expect(d.made[0].loopStart).toBe(PAD);
    expect(d.made[0].loopEnd - d.made[0].loopStart).toBeCloseTo(PLACES[0].len, 9);
    // only this loop and the next one were fetched
    expect(asked).toEqual([0, 1]);
  });

  it('crosses on a phrase: the new first note falls where the old phrase would have begun', async () => {
    const { d, m } = begin(3);
    await run(m, d, 7);
    m.reach(4);
    await run(m, d, 8);
    const [a, b] = d.made;
    expect(b.n).toBe(4);
    const pos = b.start + PLACES[4].lead - a.start;
    expect(PLACES[3].phrases[0]).toBeCloseTo(pos, 3);
    // the old one is silent before that note, and was untouched until just before it
    expect(a.gain.map((g) => g[0])).toEqual(['set', 'ramp']);
    expect(a.gain[1][2]).toBeLessThan(b.start + PLACES[4].lead);
    expect(a.gain[0][2]).toBeGreaterThan(b.start + PLACES[4].lead - 0.35);
  });

  it('skips stretches that are already behind, and never goes back', async () => {
    const { d, m } = begin(1);
    await run(m, d, 2);
    m.reach(2);
    await run(m, d, 0.5);
    m.reach(4);
    m.reach(3);
    await run(m, d, 20);
    expect(d.made.map((s) => s.n)).toEqual([1, 4]);
    expect(m.state().place).toBe(4);
  });

  it('plays on while the next file is missing, and tries again', async () => {
    broken.add(1);
    const { d, m } = begin();
    await run(m, d, 1);
    m.reach(1);
    await run(m, d, 30);
    expect(m.state().place).toBe(0);
    expect(d.made).toHaveLength(1);
    expect(d.made[0].stop).toBe(Infinity);
    broken.clear();
    const later = performance.now() + 60_000;
    vi.spyOn(performance, 'now').mockReturnValue(later);
    await run(m, d, 15);
    vi.restoreAllMocks();
    expect(m.state().place).toBe(1);
  });

  it('ends after the last loop, joined without a gap, and then keeps quiet', async () => {
    const { d, m } = begin(LAST);
    await run(m, d, 20);
    m.finish();
    await run(m, d, 60);
    const [a, b] = d.made;
    expect(d.made).toHaveLength(2);
    expect(b).toMatchObject({ n: CODA, loop: false });
    expect(a.stop).toBeCloseTo(b.start, 9);
    expect((b.start - a.start) % PLACES[LAST].len).toBeCloseTo(0, 3);
    // the first loop is ready again for another climb
    expect(asked).toContain(0);
    m.play(0);
    await run(m, d, 2);
    expect(d.made[2].n).toBe(0);
  });

  it('is softer for a player who is stuck and comes back at once', async () => {
    const { d, m } = begin(2);
    await run(m, d, 1);
    const full = d.bus[d.bus.length - 1][1];
    await run(m, d, 1, 60);
    expect(d.bus[d.bus.length - 1][1]).toBeCloseTo(full / 2, 5);
    await run(m, d, 0.1, 0);
    expect(d.bus[d.bus.length - 1][1]).toBeCloseTo(full, 5);
  });
});
