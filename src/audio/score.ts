// The piece: a small waltz for felt piano that climbs with the vine. It is written here as
// data and nothing in this file makes a sound.
//
// The tune is the climb. Every odd bar reaches up three notes, every even bar settles on the
// way. Underground there is only its first note, then two, then three; the street gets the
// first whole tune; every stretch after that has its own key, touch and hand.
//
// It is cut into units of two bars, eight to a beat of the game. The next unit is only played
// once the player has got further, so the tune asks and the climb answers. Between units the
// left hand waits on the chord, thinner each time, until it is nearly silent.

export interface Note {
  /** Start and length in quarter notes from the start of the unit. */
  t: number;
  d: number;
  /** MIDI number. */
  m: number;
  /** Touch, 0..1. */
  v: number;
}

export interface Unit {
  bpm: number;
  /** Length in quarter notes. */
  len: number;
  notes: Note[];
  /** Chord tones around the middle of the keyboard: what the game's own sounds are tuned to. */
  chord: number[];
}

export const UNITS = 8;
export const BEATS = 10;
const BAR = 3;

const NAMES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function pc(s: string): number {
  let v = NAMES[s[0]];
  for (const c of s.slice(1)) v += c === '#' ? 1 : c === 'b' ? -1 : 0;
  return v;
}

const KINDS: Record<string, number[]> = {
  '': [0, 4, 7],
  m: [0, 3, 7],
  '7': [0, 4, 7, 10],
  m7: [0, 3, 7, 10],
  maj7: [0, 4, 7, 11],
  '7sus': [0, 5, 7, 10],
  add9: [0, 4, 7, 14],
  m6: [0, 3, 7, 9],
  m7b5: [0, 3, 6, 10],
  '6': [0, 4, 7, 9],
};

interface Chord {
  bass: number;
  root: number;
  tones: number[];
}
function chord(s: string): Chord {
  const [head, slash] = s.split('/');
  const m = /^([A-G][#b]?)(.*)$/.exec(head) as RegExpExecArray;
  const root = pc(m[1]);
  return { root, bass: slash ? pc(slash) : root, tones: KINDS[m[2]].map((k) => (root + k) % 12) };
}

/** "G4 C5 E5" is three quarters; "D5:2 B4" a half and a quarter; "r" rests; "(A5)G5" has a grace note. */
function tune(bar: string): { t: number; d: number; m: number; grace: number | null }[] {
  const out: { t: number; d: number; m: number; grace: number | null }[] = [];
  let t = 0;
  for (const tok of bar.trim().split(/\s+/)) {
    const q = /^(?:\(([A-G][#b]?)(\d)\))?(r|[A-G][#b]?)(\d)?(?::([\d.]+))?$/.exec(tok);
    if (!q) throw new Error(`score: cannot read "${tok}"`);
    const d = q[5] ? Number(q[5]) : 1;
    if (q[3] !== 'r') out.push({ t, d, m: pc(q[3]) + 12 * (Number(q[4]) + 1), grace: q[1] ? pc(q[1]) + 12 * (Number(q[2]) + 1) : null });
    t += d;
  }
  if (Math.abs(t - BAR) > 1e-6) throw new Error(`score: bar "${bar}" lasts ${t}`);
  return out;
}

// ---------------------------------------------------------------- the tune, written in C

type Bar = [chord: string, tune: string];

const A: Bar[] = [
  ['C', 'G4 C5 E5'],
  ['Em/B', 'D5:2 B4'],
  ['F/A', 'A4 C5 F5'],
  ['G', 'E5:2 D5'],
  ['Am7', 'C5 E5 A5'],
  ['Fmaj7', 'G5:2 E5'],
  ['G7', 'F5 E5 D5'],
  ['C', 'C5:3'],
];

/** The same tune once it has learned to walk between its own notes. */
const A2: Bar[] = [
  ['C', 'G4 C5:0.5 D5:0.5 E5'],
  ['Em/B', 'D5:1.5 C5:0.5 B4'],
  ['F/A', 'A4 C5:0.5 D5:0.5 F5'],
  ['G', 'E5:1.5 F5:0.5 D5'],
  ['Am7', 'C5:0.5 D5:0.5 E5 A5'],
  ['Fmaj7', 'G5:1.5 F5:0.5 E5'],
  ['G7', 'F5:0.5 G5:0.5 E5 D5'],
  ['C', 'C5:3'],
];

const B: Bar[] = [
  ['F', 'A5:2 G5'],
  ['C/E', 'G5:2 E5'],
  ['Dm7', 'F5:2 E5'],
  ['G7', 'D5 E5 F5'],
  ['Em7', 'E5 G5 B5'],
  ['Am7', 'A5:2 C6'],
  ['Fm6', 'C6 Ab5 F5'],
  ['G7sus', 'D5:2 G4'],
];

/** The tune in the minor, for the swing under the awnings and for the moths. */
const M: Bar[] = [
  ['Cm', 'G4 C5 Eb5'],
  ['Gm/Bb', 'D5:2 Bb4'],
  ['Fm/Ab', 'Ab4 C5 F5'],
  ['G', 'Eb5:2 D5'],
  ['Abmaj7', 'C5 Eb5 Ab5'],
  ['Eb/G', 'G5:2 Eb5'],
  ['Fm7', 'F5 Eb5 D5'],
  ['G7', 'D5:3'],
];

const N: Bar[] = [
  ['Ab', 'Ab5:2 G5'],
  ['Eb/G', 'G5:2 Eb5'],
  ['Fm7', 'F5:2 Eb5'],
  ['Bb7', 'D5 Eb5 F5'],
  ['Ebmaj7', 'Eb5 G5 Bb5'],
  ['Cm7', 'G5:2 C6'],
  ['Fm7', 'C6 Ab5 F5'],
  ['G7', 'D5:2 G4'],
];

/** The tune with only its peaks, over running water. */
const LONG: Bar[] = [
  ['C', 'E5:3'],
  ['Em/B', 'D5:3'],
  ['F/A', 'F5:3'],
  ['G', 'E5:2 D5'],
  ['Am7', 'A5:3'],
  ['Fmaj7', 'G5:3'],
  ['G7', 'F5:1.5 E5:1.5'],
  ['C', 'C5:3'],
];

const BURROW: Bar[] = [
  ['C', 'G4:3'],
  ['C', 'r:3'],
  ['C', 'G4 C5:2'],
  ['F/C', 'r:3'],
  ['C', 'G4 C5 E5'],
  ['F/C', 'r:3'],
  ['C', 'G4 C5 E5'],
  ['G/B', 'D5:3'],
  ['C', 'G4 C5 E5'],
  ['Em/B', 'D5:2 B4'],
  ['F/A', 'A4 C5 F5'],
  ['G', 'E5:2 D5'],
  ['Am7', 'C5 E5 A5'],
  ['Fmaj7', 'G5:3'],
  ['Dm7', 'F5 E5 D5'],
  ['G7sus', 'D5:3'],
];

const end = (bars: Bar[], last: Bar[]): Bar[] => [...bars.slice(0, bars.length - last.length), ...last];

// ---------------------------------------------------------------- the ten stretches

type Hand = 'pedal' | 'fifth' | 'lilt' | 'waltz' | 'flow' | 'wind' | 'box' | 'bell' | 'rock' | 'rich';

interface Section {
  /** Semitones above C. */
  key: number;
  minor?: boolean;
  bpm: number;
  bars: Bar[];
  hand: Hand | [Hand, Hand];
  /** Octaves the tune is moved by, first half and second half. */
  oct: [number, number];
  /** Touch of the tune and of the left hand. */
  v: [number, number];
  /** Second voice: a third or sixth below, an octave above, or an echo. */
  with?: 'below' | 'octave' | 'echo' | 'drops';
}

export const SECTIONS: Section[] = [
  // under the pavement: the first note, then two, then three
  { key: 0, bpm: 84, bars: BURROW, hand: ['pedal', 'lilt'], oct: [-1, 0], v: [0.5, 0.3] },
  // the street in the rain: the first whole tune
  { key: 0, bpm: 98, bars: [...A, ...B], hand: 'waltz', oct: [0, 0], v: [0.54, 0.29], with: 'drops' },
  // up the front of the house
  { key: 0, bpm: 102, bars: [...A2, ...end(B, [['C7', 'E5 G5 Bb5'], ['C7', 'C6:3']])], hand: 'flow', oct: [0, 0], v: [0.54, 0.25], with: 'below' },
  // the balcony, in the last of the evening
  { key: 5, bpm: 108, bars: [...A2, ...end(B, [['E7', 'B5 G#5 E5']])], hand: ['waltz', 'rich'], oct: [0, 0], v: [0.58, 0.27], with: 'echo' },
  // swinging under the awnings
  { key: 2, minor: true, bpm: 100, bars: [...M, ...N], hand: 'rock', oct: [0, 0], v: [0.56, 0.27] },
  // out on the wire, with the wind
  { key: 10, bpm: 112, bars: [...LONG, ...end(B, [['C7', 'E5:2 C5']])], hand: 'wind', oct: [0, 0], v: [0.6, 0.23], with: 'octave' },
  // the tree and its fireflies: a music box
  { key: 3, bpm: 104, bars: [...A2, ...end(B, [['G7', 'D5:2 G5']])], hand: 'box', oct: [1, 0], v: [0.5, 0.28], with: 'below' },
  // moths round the lamp
  { key: 0, minor: true, bpm: 88, bars: [...N, ...M], hand: ['bell', 'lilt'], oct: [0, 0], v: [0.54, 0.29] },
  // first snow
  { key: 8, bpm: 80, bars: [...A, ...end(B, [['B7', 'D#5 F#5 A5'], ['B7', 'B5:3']])], hand: 'bell', oct: [1, 0], v: [0.48, 0.27], with: 'echo' },
  // sunrise: the whole tune with both hands full
  { key: 0, bpm: 108, bars: [...A2, ...B], hand: 'rich', oct: [0, 0], v: [0.68, 0.32], with: 'octave' },
];

/** The last page, a tone higher: the tune once more, a late shadow, and home. */
const FINALE: Section = {
  key: 2,
  bpm: 96,
  bars: [...A2.slice(0, 7), ['Fm6', 'C5 D5 Ab4'], ['C/G', 'G4 C5 E5'], ['G7sus', 'D5:2 G5'], ['Cadd9', 'C5:3'], ['Cadd9', 'r:3'], ['Cadd9', 'G5 C6 E6'], ['C', 'G6:3']],
  hand: 'rich',
  oct: [0, 0],
  v: [0.72, 0.33],
  with: 'octave',
};

// ---------------------------------------------------------------- the left hand

const near = (p: number, lo: number): number => lo + ((((p - lo) % 12) + 12) % 12);

/** Three inner notes near the last ones, so the hand hardly moves. */
function voice(c: Chord, key: number, last: number[], lo: number): number[] {
  const want = c.tones.length > 3 ? [c.tones[1], c.tones[2], c.tones[3]] : c.tones;
  let best: number[] = [];
  let cost = Infinity;
  for (let base = lo - 4; base <= lo + 7; base++) {
    const v = want.map((p) => near(p + key, base)).sort((a, b) => a - b);
    const move = last.length ? v.reduce((s, m, i) => s + Math.abs(m - last[Math.min(i, last.length - 1)]), 0) : Math.abs(v[1] - lo - 4) * 2;
    const k = move + Math.max(0, lo - 2 - v[0]) * 4 + Math.max(0, v[2] - lo - 15) * 4;
    if (k < cost) {
      cost = k;
      best = v;
    }
  }
  return best;
}

function left(kind: Hand, c: Chord, key: number, inner: number[], v: number, bar: number): Note[] {
  const out: Note[] = [];
  const bass = near(c.bass + key, 36);
  const root = near(c.root + key, bass);
  const fifth = near(c.tones[2] + key, bass + 3);
  const put = (t: number, d: number, m: number, k = 1) => out.push({ t, d, m, v: v * k });
  const block = (t: number, d: number, k: number, notes = inner, roll = 0) => notes.forEach((m, i) => put(t + i * roll, d, m, k * (1 - 0.06 * (notes.length - 1 - i))));
  switch (kind) {
    case 'pedal':
      if (bar % 2 === 0) put(0, 6, bass, 1.05);
      if (bar % 2 === 1) put(0, 3, inner[1], 0.6);
      break;
    case 'fifth':
      put(0, 3, bass);
      put(1, 2, fifth, 0.7);
      break;
    case 'lilt':
      put(0, 3, bass, 1.1);
      block(1, 1.8, 0.72, inner.slice(0, 2));
      put(2, 1, inner[2], 0.66);
      break;
    case 'waltz':
      put(0, 2.6, bass, 1.2);
      block(1 - 0.02, 0.62, 0.78);
      block(2, 0.55, 0.66);
      break;
    case 'flow': {
      const up = [bass, fifth, inner[0], inner[1], inner[2], inner[1]];
      up.forEach((m, i) => put(i * 0.5, i ? 1.1 : 3, m, i ? 0.7 + (i === 4 ? 0.08 : 0) : 1.15));
      break;
    }
    case 'wind': {
      const hi = near(c.tones[0] + key, inner[2] + 1);
      const run = [bass, fifth, inner[0], inner[1], inner[2], hi, inner[2], inner[1], inner[0]];
      run.forEach((m, i) => put(i / 3, i ? 0.8 : 3, m, i ? 0.6 + 0.24 * Math.sin((i / 8) * Math.PI) : 1.2));
      break;
    }
    case 'box':
      put(0, 2.4, bass + 12, 1);
      for (const [t, m] of [[0.5, inner[0] + 12], [1, inner[2] + 12], [1.5, inner[1] + 12], [2, inner[2] + 12], [2.5, inner[1] + 12]]) put(t, 0.4, m, 0.62);
      break;
    case 'bell':
      put(0, 3, bass, 1);
      block(0.12, 2.8, 0.74, inner, 0.09);
      if (bar % 2) put(2, 1, inner[2] + 12, 0.55);
      break;
    case 'rock':
      put(0, 1.4, bass, 1.15);
      put(0.67, 0.6, inner[0], 0.62);
      put(1, 0.6, inner[1], 0.72);
      put(1.67, 0.6, inner[2], 0.6);
      put(2, 0.9, root, 0.85);
      put(2.67, 0.4, inner[1], 0.55);
      break;
    case 'rich':
      put(0, 3, bass, 1.15);
      put(0, 3, bass - 12 >= 28 ? bass - 12 : bass + 12, 0.85);
      block(1, 0.9, 0.8);
      put(1.5, 0.5, fifth, 0.6);
      block(2, 0.9, 0.7);
      put(2.5, 0.5, inner[2], 0.58);
      break;
  }
  return out;
}

// ---------------------------------------------------------------- both hands together

/** The nearest chord note at least a third below. */
function below(m: number, c: Chord, key: number): number {
  for (let k = 3; k < 12; k++) if (c.tones.includes((((m - k - key) % 12) + 12) % 12)) return m - k;
  return m - 12;
}

function compose(s: Section): Unit[] {
  const units: Unit[] = [];
  let inner: number[] = [];
  for (let b = 0; b < s.bars.length; b += 2) {
    const notes: Note[] = [];
    const late = b >= s.bars.length / 2;
    let tones: number[] = [];
    for (let k = 0; k < 2; k++) {
      const [name, line] = s.bars[b + k];
      const c = chord(name);
      const hand = typeof s.hand === 'string' ? s.hand : s.hand[late ? 1 : 0];
      inner = voice(c, s.key, inner, 55);
      const at = k * BAR;
      for (const n of left(hand, c, s.key, inner, s.v[1], b + k)) notes.push({ ...n, t: n.t + at });
      const up = s.key + 12 * s.oct[late ? 1 : 0] - (s.key > 6 ? 12 : 0);
      const right = tune(line);
      right.forEach((n, i) => {
        // the line leans into its highest note and lets go of the last
        const top = Math.max(...right.map((q) => q.m));
        const v = s.v[0] * (n.m === top ? 1.08 : i === right.length - 1 ? 0.86 : 0.95) * (k ? 0.95 : 1);
        const m = n.m + up;
        const hold = Math.max(n.d * 1.06, 0.5);
        if (n.grace !== null) notes.push({ t: at + n.t - 0.09, d: 0.14, m: n.grace + up, v: v * 0.6 });
        notes.push({ t: at + n.t, d: hold, m, v });
        const strong = n.t === 0 || n.d >= 1.5;
        if (s.with === 'below' && strong) notes.push({ t: at + n.t, d: hold, m: below(m, c, s.key), v: v * 0.56 });
        if (s.with === 'octave' && n.d >= 1 && m <= 84) notes.push({ t: at + n.t, d: hold, m: m + 12, v: v * 0.46 });
        if (s.with === 'echo' && n.d >= 2 && m <= 84) for (const e of [1, 1.5]) notes.push({ t: at + n.t + e, d: 0.9, m: m + 12, v: v * (e === 1 ? 0.4 : 0.26) });
      });
      // rain on the sill: a high drop between the beats
      if (s.with === 'drops') notes.push({ t: at + (k ? 1.5 : 2.5), d: 0.3, m: near(c.tones[(b + k) % 3] + s.key, 84), v: s.v[0] * 0.34 });
      tones = c.tones.map((p) => near(p + s.key, 60)).sort((x, y) => x - y);
    }
    units.push({ bpm: s.bpm, len: BAR * 2, notes: notes.filter((n) => n.t >= 0).sort((x, y) => x.t - y.t), chord: tones });
  }
  return units;
}

const PAGES = SECTIONS.map(compose);

/** Unit `i` of the piece, 0..79: eight to a stretch. */
export function unit(i: number): Unit {
  const n = Math.min(BEATS * UNITS - 1, Math.max(0, i));
  return PAGES[Math.floor(n / UNITS)][n % UNITS];
}

/**
 * What the piano does while the player is not getting further: it stays on the chord it had
 * reached and plays less and less. `n` counts the units already waited.
 */
export function waiting(i: number, n: number): Unit {
  const s = SECTIONS[Math.min(BEATS - 1, Math.floor(Math.max(0, i) / UNITS))];
  const u = unit(i);
  const v = s.v[1];
  const home = chord(s.minor ? 'Cm7' : 'Cadd9');
  const away = chord(s.minor ? 'Abmaj7' : 'Fmaj7');
  const notes: Note[] = [];
  const bass = near(s.key, 36);
  const inner = voice(home, s.key, [], 55);
  const other = voice(away, s.key, inner, 55);
  const bell = near(s.key + 7, 79);
  if (n === 0) {
    // the left hand alone, and one soft question
    notes.push({ t: 0, d: 6, m: bass, v: v }, { t: 1, d: 1.8, m: inner[1], v: v * 0.62 }, { t: 2, d: 1, m: inner[2], v: v * 0.58 });
    notes.push({ t: 4, d: 1.8, m: other[1], v: v * 0.56 }, { t: 5, d: 1, m: other[2], v: v * 0.52 });
    notes.push({ t: 3.5, d: 1.4, m: bell, v: v * 0.62 });
  } else if (n === 1) {
    notes.push({ t: 0, d: 6, m: bass, v: v * 0.86 }, { t: 2, d: 3, m: inner[1], v: v * 0.5 }, { t: 5, d: 1, m: other[2], v: v * 0.42 });
  } else if (n < 5) {
    if (n % 2 === 0) notes.push({ t: 0, d: 6, m: bass, v: v * 0.7 }, { t: 3, d: 3, m: (n % 4 ? inner : other)[1], v: v * 0.4 });
    else notes.push({ t: 1, d: 4, m: bell - (n % 4 === 1 ? 0 : 12), v: v * 0.4 });
  } else if (n % 4 === 1) {
    // from here on it only breathes
    notes.push({ t: 0, d: 6, m: bass, v: v * 0.5 }, { t: 2, d: 4, m: inner[1], v: v * 0.3 });
  }
  return { bpm: s.bpm * Math.max(0.84, 1 - n * 0.03), len: 6, notes, chord: n % 2 ? u.chord : home.tones.map((p) => near(p + s.key, 60)).sort((x, y) => x - y) };
}

/** The last page as one list of units, each slower than the one before at the very end. */
export function finale(): Unit[] {
  const page = compose(FINALE);
  return page.map((u, i) => {
    const left = page.length - 1 - i;
    return { ...u, bpm: u.bpm * (left === 2 ? 0.93 : left === 1 ? 0.8 : left === 0 ? 0.7 : 1), notes: left < 2 ? u.notes.filter((n) => left > 0 || n.m > 60 || n.t < 0.1) : u.notes };
  });
}
