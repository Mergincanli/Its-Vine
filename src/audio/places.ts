// "A Windowful of Sun", the piano piece, as the game needs to know it: one loop for each of
// the ten beats and a closing phrase. The recordings are in loops/ (see scripts/loops.ts).

export interface Place {
  file: string;
  /** Length of the loop in seconds. */
  len: number;
  /** When its first note sounds. */
  lead: number;
  /** Notes that start a phrase of four bars: the best places to leave. */
  phrases: number[];
  /** Notes that start half a phrase: good enough for a player in a hurry. */
  halves: number[];
  /** Notes that fit anywhere in it, for the game's own sounds. MIDI numbers, low to high. */
  tones: number[];
}

/** Seconds of the loop repeated before and after it in every file, so an encoder's own delay is never heard. */
export const PAD = 0.25;

const OPEN = [62, 64, 67, 69];
const FULL = [62, 64, 69, 71];
const HOME = [62, 67, 69, 71];

export const PLACES: Place[] = [
  { file: '01-underground', len: 34.67, lead: 1.74, phrases: [11.32, 21.75], halves: [8.73, 19.17, 29.63], tones: OPEN },
  { file: '02-rainy-pavement', len: 44, lead: 0.13, phrases: [10.56, 20.13, 28.82, 36.65], halves: [5.34, 15.78, 24.47, 33.17, 41], tones: OPEN },
  { file: '03-front-door', len: 40.99, lead: 0.11, phrases: [10.44, 21, 30.56], halves: [5.27, 15.68, 25.73, 35.8], tones: FULL },
  { file: '04-iron-balcony', len: 42.16, lead: 0.12, phrases: [10.56, 21.15, 31.69], halves: [5.31, 15.87, 26.39, 37], tones: HOME },
  { file: '05-fire-escape', len: 41.92, lead: 0.13, phrases: [10.58, 21.01, 31.6], halves: [5.28, 15.74, 26.32, 36.76], tones: HOME },
  { file: '06-telegraph-wire', len: 41.54, lead: 0.14, phrases: [10.62, 20.97, 31.3], halves: [5.39, 15.83, 26.13, 36.51], tones: FULL },
  { file: '07-fireflies', len: 42.07, lead: 0.13, phrases: [10.65, 21.24, 31.6], halves: [5.31, 15.91, 26.45, 36.86], tones: FULL },
  { file: '08-treetop', len: 42.24, lead: 0.12, phrases: [10.69, 21.36, 31.68], halves: [5.42, 16, 26.52, 36.99], tones: HOME },
  { file: '09-snowy-roof', len: 38.94, lead: 0.13, phrases: [10.8, 21.24, 31.91], halves: [5.41, 16.02, 18.63, 26.52, 35.2], tones: FULL },
  { file: '10-sunrise', len: 42.82, lead: 0.04, phrases: [10.74, 21.45, 32.15], halves: [5.38, 16.09, 26.79, 37.5], tones: HOME },
];

export const LAST = PLACES.length - 1;
/** Index of the closing phrase, which follows the end of the last loop. */
export const CODA = PLACES.length;
export const CODA_FILE = '11-coda';
