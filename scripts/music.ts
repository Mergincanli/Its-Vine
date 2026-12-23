// Renders the piano piece without a browser, as a player would hear it, and measures it.
//   node scripts/music.ts [out.wav] [--stuck]     --stuck: the player gets nowhere after beat 2
import { writeFileSync } from 'node:fs';
import { Conductor } from '../src/audio/conductor.ts';
import { LOUD } from '../src/audio/music.ts';
import { STRINGS, brightness, human, pick, room, stringTone } from '../src/audio/piano.ts';
import { BEATS, SECTIONS, UNITS, unit } from '../src/audio/score.ts';

const RATE = 32000;
const out = process.argv.slice(2).find((a) => a.endsWith('.wav'));
const stuckRun = process.argv.includes('--stuck');

// ---------------------------------------------------------------- what gets played
interface Ev { at: number; d: number; m: number; v: number; sec: number }
const ev: Ev[] = [];
const c = new Conductor();
c.reset(0);
/** Seconds a relaxed first-time player spends in each beat; a quarter of it getting nowhere. */
const PACE = [38, 42, 36, 40, 44, 40, 36, 40, 36, 38];
const starts = PACE.reduce((a, s) => [...a, a[a.length - 1] + s], [0]);
let t = 0.6;
let count = 0;
let waits = 0;
let played = 0;
const total = starts[BEATS];
const log: string[] = [];
let lastSec = -1;
while (true) {
  const at = Math.min(t, stuckRun ? starts[2] + 6 : 1e9);
  if (at < total) {
    const b = Math.max(0, starts.findIndex((s) => s > at) - 1);
    const u = (at - starts[b]) / PACE[b];
    // steady, then stuck for a while in the middle, then on again
    const w = u < 0.4 ? u * 1.25 : u < 0.65 ? 0.5 : 0.5 + ((u - 0.65) / 0.35) * 0.5;
    c.progress(b, w);
  } else c.finish();
  if (stuckRun && t > starts[2] + 90) break;
  const was = c.at;
  const u = c.next();
  if (!u) break;
  const q = 60 / u.bpm;
  const fin = at >= total;
  const sec = fin ? BEATS : Math.floor(Math.max(0, c.at) / UNITS);
  if (c.at === was && !fin) waits++;
  else played++;
  if (sec !== lastSec) {
    log.push(`${t.toFixed(0)}s:${sec}`);
    lastSec = sec;
  }
  for (const n of u.notes) ev.push({ at: t + n.t * q, d: Math.max(0.25, n.d * q), m: n.m, v: n.v, sec });
  t += u.len * q;
}
const secs = t + 3;
console.log(`${secs.toFixed(0)} s, ${ev.length} notes, ${played} units of the piece, ${waits} waiting; stretches start ${log.join(' ')}`);

// ---------------------------------------------------------------- how the notes sit together
const lo = Math.min(...ev.map((e) => e.m));
const hi = Math.max(...ev.map((e) => e.m));
let rough = 0;
let pairs = 0;
const worst: Record<string, number> = {};
for (let i = 0; i < BEATS * UNITS; i++) {
  const ns = unit(i).notes;
  for (let a = 0; a < ns.length; a++)
    for (let b = a + 1; b < ns.length; b++) {
      const over = Math.min(ns[a].t + ns[a].d, ns[b].t + ns[b].d) - Math.max(ns[a].t, ns[b].t);
      if (over < 0.4) continue;
      pairs++;
      const k = Math.abs(ns[a].m - ns[b].m);
      if (k === 1 || k === 13) {
        rough++;
        const key = `stretch ${Math.floor(i / UNITS)} unit ${i % UNITS}`;
        worst[key] = (worst[key] ?? 0) + 1;
      }
    }
}
console.log(`range ${lo}..${hi}; ${rough} of ${pairs} held pairs are a semitone or minor ninth apart`, JSON.stringify(worst));
for (let s = 0; s < BEATS; s++) {
  const n = Array.from({ length: UNITS }, (_, i) => unit(s * UNITS + i).notes.length);
  process.stdout.write(`  ${s}: key +${SECTIONS[s].key}${SECTIONS[s].minor ? 'm' : ''} ${SECTIONS[s].bpm} bpm, notes per unit ${n.join(' ')}\n`);
}
if (!out) process.exit(0);

// ---------------------------------------------------------------- the sound
const t0 = Date.now();
const tones = STRINGS.map((m) => stringTone(m, RATE));
console.log(`strings worked out in ${Date.now() - t0} ms, ${(tones.reduce((s, d) => s + d.length * 4, 0) / 1e6).toFixed(1)} MB`);
const N = Math.ceil(secs * RATE);
const L = new Float32Array(N);
const R = new Float32Array(N);
for (const e of ev) {
  const p = pick(e.m);
  const src = tones[p.string];
  const h = human(count++, e.m);
  const at = Math.round((e.at + h.late) * RATE);
  const peak = Math.pow(e.v * h.touch, 1.5) * 0.62;
  const w = (2 * Math.PI * brightness(e.m, e.v)) / RATE;
  // the same second-order low pass a browser uses
  const al = Math.sin(w) / (2 * Math.pow(10, 0.3 / 20));
  const cs = Math.cos(w);
  const a0 = 1 + al;
  const b0 = (1 - cs) / 2 / a0;
  const b1 = (1 - cs) / a0;
  const a1 = (-2 * cs) / a0;
  const a2 = (1 - al) / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  const off = e.d * RATE;
  const pan = Math.min(0.45, Math.max(-0.45, (e.m - 62) / 60));
  const gl = Math.cos(((pan + 1) * Math.PI) / 4);
  const gr = Math.sin(((pan + 1) * Math.PI) / 4);
  const len = Math.min((e.d + 1.6) * RATE, (src.length - 2) / p.rate, N - at - 1);
  for (let i = 0; i < len; i++) {
    const q = i * p.rate;
    const j = q | 0;
    const x = src[j] + (src[j + 1] - src[j]) * (q - j);
    const y = b0 * x + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    const g = i < off ? peak : peak * Math.exp(-(i - off) / (0.28 * RATE));
    L[at + i] += y * g * gl;
    R[at + i] += y * g * gr;
  }
}
/** Fast convolution, one long block. */
function fft(re: Float64Array, im: Float64Array, inv: boolean): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = ((inv ? 2 : -2) * Math.PI) / len;
    const wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2;
        const xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
        const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
      }
    }
  }
  if (inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}
const ir = room(RATE);
const B = 1 << 17;
const step = B - ir[0].length;
const wet = [new Float32Array(N), new Float32Array(N)];
[L, R].forEach((src, ch) => {
  const hr = new Float64Array(B), hi2 = new Float64Array(B);
  hr.set(ir[ch]);
  fft(hr, hi2, false);
  for (let s = 0; s < N; s += step) {
    const re = new Float64Array(B), im = new Float64Array(B);
    for (let i = 0; i < step && s + i < N; i++) re[i] = src[s + i];
    fft(re, im, false);
    for (let i = 0; i < B; i++) { const x = re[i] * hr[i] - im[i] * hi2[i]; im[i] = re[i] * hi2[i] + im[i] * hr[i]; re[i] = x; }
    fft(re, im, true);
    for (let i = 0; i < B && s + i < N; i++) wet[ch][s + i] += re[i];
  }
});
// as in the game: 0.8 dry, 0.34 wet
let peak = 0;
for (let i = 0; i < N; i++) {
  L[i] = (L[i] * 0.8 + wet[0][i] * 0.34) * LOUD;
  R[i] = (R[i] * 0.8 + wet[1][i] * 0.34) * LOUD;
  peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
}
const db = (v: number) => (20 * Math.log10(v + 1e-9)).toFixed(1);
console.log(`peak ${db(peak)} dBFS`);
const rows: string[] = [];
for (let s = 0; s <= BEATS; s++) {
  const mine = ev.filter((e) => e.sec === s);
  if (!mine.length) continue;
  const a = Math.round(mine[0].at * RATE), b = Math.min(N, Math.round((mine[mine.length - 1].at + 1) * RATE));
  let sum = 0, pk = 0;
  for (let i = a; i < b; i++) { sum += L[i] * L[i] + R[i] * R[i]; pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i])); }
  // spectral centre from one window a second
  let num = 0, den = 0;
  for (let i = a; i + 4096 < b; i += RATE) {
    const re = new Float64Array(4096), im = new Float64Array(4096);
    for (let k = 0; k < 4096; k++) re[k] = L[i + k] * (0.5 - 0.5 * Math.cos((2 * Math.PI * k) / 4095));
    fft(re, im, false);
    for (let k = 1; k < 2048; k++) { const p = re[k] * re[k] + im[k] * im[k]; num += p * k * (RATE / 4096); den += p; }
  }
  rows.push(`  ${s}: ${((b - a) / RATE).toFixed(0)} s, rms ${db(Math.sqrt(sum / (2 * (b - a))))} dB, peak ${db(pk)} dB, centre ${(num / den).toFixed(0)} Hz`);
}
console.log(rows.join('\n'));
const gain = 0.7 / peak;
const pcm = Buffer.alloc(44 + N * 4);
pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + N * 4, 4); pcm.write('WAVEfmt ', 8); pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(2, 22);
pcm.writeUInt32LE(RATE, 24); pcm.writeUInt32LE(RATE * 4, 28); pcm.writeUInt16LE(4, 32); pcm.writeUInt16LE(16, 34); pcm.write('data', 36); pcm.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { pcm.writeInt16LE(Math.round(L[i] * gain * 32767), 44 + i * 4); pcm.writeInt16LE(Math.round(R[i] * gain * 32767), 46 + i * 4); }
writeFileSync(out, pcm);
console.log(`wrote ${out}, ${(pcm.length / 1e6).toFixed(1)} MB`);
