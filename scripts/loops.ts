// Turns the recorded loops (48 kHz WAV, as delivered) into the small files the game plays.
//   node scripts/loops.ts <folder with 01_*.wav .. 10_*.wav> [ItsVine_Full.wav]
// Each file gets PAD seconds of the loop's other end on both sides. Without the full recording
// the closing phrase is cut from the last loop: its first bars again, the last chord left to ring.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CODA_FILE, PAD, PLACES } from '../src/audio/places.ts';

const SR = 48000;
type Sound = [Float32Array, Float32Array];
const [dir, full] = process.argv.slice(2);
if (!dir) throw new Error('give the folder with the loops');
const tmp = mkdtempSync(join(tmpdir(), 'loops-'));
const out = 'src/audio/loops';
mkdirSync(out, { recursive: true });

function read(path: string): Sound {
  const b = readFileSync(path);
  let at = 12;
  let ok = false;
  while (at + 8 <= b.length) {
    const id = b.toString('latin1', at, at + 4);
    const size = b.readUInt32LE(at + 4);
    if (id === 'fmt ') ok = b.readUInt16LE(at + 10) === 2 && b.readUInt32LE(at + 12) === SR && b.readUInt16LE(at + 22) === 16;
    if (id === 'data') {
      if (!ok) throw new Error(`${path} is not 16-bit stereo at ${SR} Hz`);
      const n = Math.min(size, b.length - at - 8) >> 2;
      const s: Sound = [new Float32Array(n), new Float32Array(n)];
      for (let i = 0; i < n; i++) for (const c of [0, 1]) s[c][i] = b.readInt16LE(at + 8 + i * 4 + c * 2) / 32768;
      return s;
    }
    at += 8 + size + (size & 1);
  }
  throw new Error(`${path} has no sound in it`);
}

function write(path: string, s: Sound): void {
  const n = s[0].length;
  const b = Buffer.alloc(44 + n * 4);
  b.write('RIFF', 0, 'latin1');
  b.writeUInt32LE(36 + n * 4, 4);
  b.write('WAVEfmt ', 8, 'latin1');
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(2, 22);
  b.writeUInt32LE(SR, 24);
  b.writeUInt32LE(SR * 4, 28);
  b.writeUInt16LE(4, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36, 'latin1');
  b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) for (const c of [0, 1]) b.writeInt16LE(Math.round(Math.min(1, Math.max(-1, s[c][i])) * 32767), 44 + i * 4 + c * 2);
  writeFileSync(path, b);
}

const map = (s: Sound, f: (x: Float32Array) => Float32Array): Sound => [f(s[0]), f(s[1])];
const cut = (s: Sound, a: number, b: number): Sound => map(s, (x) => x.slice(Math.round(a * SR), Math.round(b * SR)));
const joined = (...p: Sound[]): Sound => {
  const s = [0, 1].map(() => new Float32Array(p.reduce((v, x) => v + x[0].length, 0))) as Sound;
  let at = 0;
  for (const x of p) {
    for (const c of [0, 1]) s[c].set(x[c], at);
    at += x[0].length;
  }
  return s;
};
const rms = (s: Sound, a: number, b: number): number => {
  const p = cut(s, a, b);
  return Math.sqrt((p[0].reduce((v, x) => v + x * x, 0) + p[1].reduce((v, x) => v + x * x, 0)) / (2 * p[0].length));
};

function encode(s: Sound, name: string): void {
  const wav = join(tmp, `${name}.wav`);
  write(wav, s);
  const mp3 = `${out}/${name}.mp3`;
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-map_metadata', '-1', '-c:a', 'libmp3lame', '-q:a', '4', mp3]);
  console.log(name.padEnd(20), `${(s[0].length / SR - 2 * PAD).toFixed(2)} s`, `${(statSync(mp3).size / 1024).toFixed(0)} kB`);
}

/** The first bars once more, a little softer, and the chord under the last note left to ring. */
function ring(last: Sound): Sound {
  const FROM = 3.55;
  const TO = 5.34;
  const TAIL = 7.5;
  // the ring is the chord itself in a large soft room: noise that dies away and darkens
  let seed = 7;
  const room = map([new Float32Array(TAIL * SR), new Float32Array(TAIL * SR)], (x) => {
    let a = 0;
    let b = 0;
    for (let i = 0; i < x.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const t = i / SR;
      const k = 1 - Math.exp((-2 * Math.PI * (700 + 4200 * Math.exp(-t * 0.9))) / SR);
      a += k * (seed / 2147483648 - 1 - a);
      b += k * (a - b);
      x[i] = b * Math.min(1, t / 0.04) * Math.exp((-6.9 * t) / 6.5) * 0.05;
    }
    return x;
  });
  write(join(tmp, 'chord.wav'), joined(cut(last, FROM, TO), map(room, (x) => x.map(() => 0))));
  write(join(tmp, 'room.wav'), room);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', join(tmp, 'chord.wav'), '-i', join(tmp, 'room.wav'), '-filter_complex', '[0][1]afir=dry=1:wet=1,volume=40dB', '-ar', String(SR), '-c:a', 'pcm_s16le', join(tmp, 'wet.wav')]);
  const wet = read(join(tmp, 'wet.wav'));
  // the room takes over at the level the strings have reached
  const gain = (rms(last, TO - 0.35, TO - 0.05) * 0.9) / rms(wet, TO - FROM + 0.05, TO - FROM + 0.35);
  const n = Math.round((TO + TAIL) * SR);
  return [0, 1].map((c) => {
    const x = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const dry = t < TO ? last[c][i] * Math.min(1, (TO - t) / 0.3) * (1 - 0.3 * (t / TO)) : 0;
      const j = i - Math.round(FROM * SR);
      const fade = Math.min(1, (TO + TAIL - t) / 2.5);
      const rise = Math.min(1, Math.max(0, (t - TO + 0.45) / 0.45));
      x[i] = dry + (j >= 0 ? (wet[c][j] ?? 0) * gain * rise * fade * fade : 0);
    }
    return x;
  }) as unknown as Sound;
}

const names = readdirSync(dir).filter((f) => /^\d\d_.*\.wav$/i.test(f)).sort();
if (names.length !== PLACES.length) throw new Error(`expected ${PLACES.length} loops, found ${names.length}`);
let last: Sound | null = null;
names.forEach((f, i) => {
  const s = read(join(dir, f));
  const len = s[0].length / SR;
  if (Math.abs(len - PLACES[i].len) > 0.001) throw new Error(`${f} is ${len} s long, places.ts says ${PLACES[i].len}`);
  encode(joined(cut(s, len - PAD, len), s, cut(s, 0, PAD)), PLACES[i].file);
  last = s;
});
const loops = PLACES.reduce((v, p) => v + p.len, 0);
const end = full ? map(read(full), (x) => x.slice(Math.round(loops * SR))) : ring(last!);
const hush: Sound = [new Float32Array(PAD * SR), new Float32Array(PAD * SR)];
encode(joined(hush, end, hush), CODA_FILE);
write(join(tmp, 'coda.wav'), end);
if (process.env.KEEP) console.log(tmp);
else rmSync(tmp, { recursive: true });
