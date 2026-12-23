// A felt piano, computed: a few struck strings are worked out as plain sample arrays and the
// notes between them are the same strings played a little faster or slower.

/** MIDI numbers that get their own string. */
export const STRINGS = Array.from({ length: 23 }, (_, i) => 28 + i * 3);

const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

/**
 * One soft note. Partials are stretched as in a real string, start as a hammer near the end of
 * the string would start them, and die away twice: quickly while the strings move together and
 * slowly once they drift apart.
 */
export function stringTone(midi: number, rate: number): Float32Array<ArrayBuffer> {
  const f0 = hz(midi);
  const u = (midi - 28) / 66; // 0 at the bottom, 1 at the top
  const secs = 5.2 - 3.4 * u;
  const n = Math.round(secs * rate);
  const out = new Float32Array(n);
  const B = 0.00016 * Math.pow(2, (midi - 28) / 15);
  const slow = 2.6 * Math.pow(0.36, u);
  const top = Math.min(rate * 0.42, 5200);
  let seed = midi * 9973 + 17;
  const rnd = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296;
  for (let k = 1; k <= 16; k++) {
    const f = k * f0 * Math.sqrt(1 + B * k * k);
    if (f > top) break;
    // felt: bright partials hardly speak, and a hammer at an eighth of the string leaves a gap
    const felt = Math.exp(-f / (950 + 900 * u)) * (1 / Math.pow(k, 0.72));
    const a = felt * (0.25 + 0.75 * Math.abs(Math.sin((k * Math.PI) / 7.6)));
    if (a < 0.0012) continue;
    const long = slow / (1 + 0.42 * (k - 1));
    const fast = long * 0.2;
    // two strings, a hair apart
    for (const [cents, share] of [[-0.5, 0.56], [0.7, 0.44]]) {
      const w = (2 * Math.PI * f * Math.pow(2, cents / 1200)) / rate;
      const c2 = 2 * Math.cos(w);
      const p = rnd() * 0.6;
      let y1 = Math.sin(p - w);
      let y2 = Math.sin(p - 2 * w);
      const df = Math.exp(-1 / (fast * rate));
      const ds = Math.exp(-1 / (long * rate));
      let ef = a * share * 0.62;
      let es = a * share * 0.38;
      for (let i = 0; i < n; i++) {
        const y = c2 * y1 - y2;
        y2 = y1;
        y1 = y;
        out[i] += y * (ef + es);
        ef *= df;
        es *= ds;
      }
    }
  }
  // the hammer: a dull knock of felt and wood
  let lp = 0;
  let lp2 = 0;
  const knock = 0.5 + 0.5 * u;
  const cut = 1 - Math.exp((-2 * Math.PI * 320) / rate);
  for (let i = 0; i < Math.min(n, rate * 0.09); i++) {
    lp += cut * (rnd() * 2 - 1 - lp);
    lp2 += cut * (lp - lp2);
    out[i] += lp2 * knock * Math.exp(-i / (0.014 * rate));
  }
  // a soft start and a clean end
  const rise = Math.round(rate * (0.007 - 0.003 * u));
  for (let i = 0; i < rise; i++) out[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / rise);
  const tail = Math.round(rate * 0.3);
  for (let i = 0; i < tail; i++) out[n - 1 - i] *= i / tail;
  let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(out[i]));
  // high strings carry less, low ones more
  const level = (0.9 - 0.32 * u) / (peak || 1);
  for (let i = 0; i < n; i++) out[i] *= level;
  return out;
}

/** A small wooden room, left and right. */
export function room(rate: number, secs = 2.4): [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>] {
  const n = Math.round(secs * rate);
  const make = (seed0: number) => {
    const d = new Float32Array(n);
    let seed = seed0;
    let lp = 0;
    let sum = 0;
    for (let i = 0; i < n; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const t = i / rate;
      // the walls take the brightness first
      const cut = 0.62 * Math.exp(-t * 2.1) + 0.05;
      lp += cut * (seed / 2147483648 - 1 - lp);
      d[i] = lp * Math.exp(-t * 3.1) * Math.min(1, t / 0.012);
      sum += d[i] * d[i];
    }
    const k = 1 / Math.sqrt(sum || 1);
    for (let i = 0; i < n; i++) d[i] *= k;
    return d;
  };
  return [make(90210), make(48611)];
}

export interface Pick {
  string: number;
  /** Playback rate that brings the string to the note. */
  rate: number;
}

/** The nearest string to a note. */
export function pick(m: number): Pick {
  const i = Math.min(STRINGS.length - 1, Math.max(0, Math.round((m - STRINGS[0]) / 3)));
  return { string: i, rate: Math.pow(2, (m - STRINGS[i]) / 12) };
}

/** Small human differences in time and touch, the same every time. */
export function human(i: number, m: number): { late: number; touch: number } {
  const a = Math.sin(i * 12.9898 + m * 78.233) * 43758.5453;
  const b = Math.sin(i * 39.3461 + m * 11.135) * 24634.6345;
  return { late: (a - Math.floor(a)) * 0.016, touch: 0.93 + 0.14 * (b - Math.floor(b)) };
}

/** How open the felt is for a touch: the cutoff of the tone filter in Hz. */
export const brightness = (m: number, v: number) => Math.min(9000, 500 + hz(m) * (1.6 + v * 4.5) + v * 900);
