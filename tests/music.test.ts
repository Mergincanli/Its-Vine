// The piano piece and the way it follows the player.
import { describe, expect, it } from 'vitest';
import { Conductor } from '../src/audio/conductor.ts';
import { STRINGS, pick, stringTone } from '../src/audio/piano.ts';
import { BEATS, UNITS, finale, unit, waiting, type Unit } from '../src/audio/score.ts';

const all = Array.from({ length: BEATS * UNITS }, (_, i) => unit(i));
const weight = (u: Unit) => u.notes.reduce((s, n) => s + n.v, 0);

describe('score', () => {
  it('has eight units of two bars for every beat, all inside the keyboard', () => {
    expect(all).toHaveLength(80);
    for (const u of [...all, ...finale()]) {
      expect(u.len).toBe(6);
      for (const n of u.notes) {
        expect(n.m).toBeGreaterThanOrEqual(24);
        expect(n.m).toBeLessThanOrEqual(104);
        expect(n.v).toBeGreaterThan(0);
        expect(n.v).toBeLessThan(1);
        expect(n.t).toBeLessThan(6);
      }
    }
  });

  it('grows from one note to two full hands', () => {
    expect(all[0].notes.filter((n) => n.v > 0.4)).toHaveLength(1);
    expect(all[1].notes.filter((n) => n.v > 0.4)).toHaveLength(2);
    expect(all[2].notes.filter((n) => n.v > 0.4)).toHaveLength(3);
    const mean = (b: number) => all.slice(b * UNITS, (b + 1) * UNITS).reduce((s, u) => s + weight(u), 0) / UNITS;
    for (let b = 0; b < 9; b++) expect(mean(9), `beat ${b}`).toBeGreaterThan(mean(b));
  });

  it('is consonant: held notes are almost never a semitone apart', () => {
    let rough = 0;
    let pairs = 0;
    for (const { notes } of all)
      for (let a = 0; a < notes.length; a++)
        for (let b = a + 1; b < notes.length; b++) {
          const over = Math.min(notes[a].t + notes[a].d, notes[b].t + notes[b].d) - Math.max(notes[a].t, notes[b].t);
          if (over < 0.4) continue;
          pairs++;
          const k = Math.abs(notes[a].m - notes[b].m);
          if (k === 1 || k === 13) rough++;
        }
    expect(rough / pairs).toBeLessThan(0.006);
  });
});

describe('conductor', () => {
  it('plays on only when the player gets on', () => {
    const c = new Conductor();
    c.reset(0);
    c.progress(0, 0);
    c.next();
    expect(c.at).toBe(0);
    for (let i = 0; i < 5; i++) c.next();
    expect(c.at).toBe(0);
    c.progress(0, 0.2);
    c.next();
    expect(c.at).toBe(1);
  });

  it('gets quieter and quieter while the player is stuck, and then nearly stops', () => {
    for (let b = 0; b < BEATS; b++) {
      const w = Array.from({ length: 13 }, (_, n) => weight(waiting(b * UNITS + 3, n)));
      expect(w[0]).toBeGreaterThan(w[1]);
      expect(w[1]).toBeGreaterThan(w[2]);
      const late = w.slice(5).reduce((s, v) => s + v, 0) / 8;
      expect(late).toBeLessThan(w[0] * 0.15);
      // never the same two bars twice running
      for (let n = 0; n < 5; n++) expect(JSON.stringify(waiting(b * UNITS, n).notes)).not.toBe(JSON.stringify(waiting(b * UNITS, n + 1).notes));
    }
  });

  it('starts each stretch at its beginning and never goes back', () => {
    const c = new Conductor();
    c.reset(0);
    c.progress(0, 0.4);
    c.next();
    c.progress(3, 0.6);
    c.next();
    expect(c.at).toBe(3 * UNITS);
    c.progress(1, 0);
    const was = c.at;
    c.next();
    expect(c.at).toBeGreaterThanOrEqual(was);
  });

  it('plays the last page once and ends', () => {
    const c = new Conductor();
    c.reset(9);
    c.finish();
    let n = 0;
    while (c.next()) n++;
    expect(n).toBe(finale().length);
    expect(c.finished).toBe(true);
  });
});

describe('piano', () => {
  it('is in tune and clean on every string', () => {
    const rate = 32000;
    for (const m of [STRINGS[2], STRINGS[8], STRINGS[14], STRINGS[20]]) {
      const d = stringTone(m, rate);
      let peak = 0;
      for (const v of d) {
        expect(Number.isFinite(v)).toBe(true);
        peak = Math.max(peak, Math.abs(v));
      }
      expect(peak).toBeLessThanOrEqual(0.95);
      expect(Math.abs(d[0])).toBeLessThan(0.01);
      expect(Math.abs(d[d.length - 1])).toBeLessThan(0.01);
      // pitch from the phase of the first partial, half a second apart
      const f = 440 * Math.pow(2, (m - 69) / 12);
      const at = (s: number) => {
        let re = 0;
        let im = 0;
        const n = Math.round(rate * 0.12);
        for (let i = 0; i < n; i++) {
          const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n);
          const a = (2 * Math.PI * f * (s * rate + i)) / rate;
          re += d[Math.round(s * rate) + i] * w * Math.cos(a);
          im -= d[Math.round(s * rate) + i] * w * Math.sin(a);
        }
        return Math.atan2(im, re);
      };
      let dp = at(0.24) - at(0.2);
      dp -= Math.round(dp / (2 * Math.PI)) * 2 * Math.PI;
      const cents = (1200 / Math.log(2)) * Math.log(1 + dp / (2 * Math.PI * 0.04) / f);
      expect(Math.abs(cents), `string ${m}`).toBeLessThan(6);
    }
  });

  it('never bends a string by more than a semitone and a half', () => {
    for (let m = 26; m <= 96; m++) expect(Math.abs(Math.log2(pick(m).rate) * 12)).toBeLessThanOrEqual(2.01);
  });
});
