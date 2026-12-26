// The house. Backdrop pieces are drawn with soft lines close to the wall's own tone; only
// things that can hold the vine get the full dark line and a lit top edge.
import { rose, scroll, spiral } from '../curl.ts';
import { drawLock, leaf, puff, softInk, sprig } from '../locks.ts';
import { ROLE as R, type Tone } from '../palette.ts';
import { arc, archRect, circle, ellipse, hash2, move, rect, rng, rrect, smooth, type Pen, type Pts } from '../pen.ts';
import { bloom, BUD, PETAL } from './flora.ts';
import { defKit } from './index.ts';

/** Line used on the backdrop: the ink pulled well into the wall. */
export const WALL_INK: Tone = [R.ink, R.wall2, 0.5];

/** Dressing on a solid that does not itself hold: railings, brackets, legs. */
export const SOFT_INK: Tone = [R.ink, R.wall2, 0.4];

/** A solid that holds: flat body, lit top face, full line. */
export function hold(pen: Pen, x0: number, y0: number, x1: number, y1: number, tone: Tone = R.grip0, top: Tone = R.grip1, lip = 0.07): void {
  pen.fill(rect(x0, y0, x1, y1), tone);
  pen.fill(rect(x0, y1 - lip, x1, y1), top);
  pen.line(rect(x0, y0, x1, y1), true, 1.5);
}

/** Sparse brick courses that gather in patches, the way an engraver hints at a wall. */
export function brickwork(pen: Pen, x0: number, y0: number, x1: number, y1: number, seed: number, tone: Tone, density = 0.5, course = 0.13): void {
  const rows = Math.floor((y1 - y0) / course);
  for (let r = 0; r < rows; r++) {
    const y = y0 + (r + 0.5) * course;
    let x = x0 + hash2(r, 1, seed) * 0.2;
    while (x < x1) {
      const w = 0.22 + hash2(Math.floor(x * 9), r, seed) * 0.12;
      const patch = Math.sin(x * 1.3 + seed) + Math.sin(y * 0.9 + seed * 2.1) + Math.sin((x + y) * 0.7 + seed * 0.7);
      if (patch > 1.6 - density * 2.4 && x + w < x1) {
        pen.line([x, y, x + w - 0.03, y], false, 0.8, tone);
        if (hash2(Math.floor(x * 31), r, seed + 5) > 0.45) pen.line([x + w - 0.015, y, x + w - 0.015, y - course], false, 0.8, tone);
      }
      x += w;
    }
  }
}

// ---------------------------------------------------------------- glass

export interface PaneOpts {
  v?: string;
  flip?: boolean;
  seed?: number;
}

/** Someone's evening behind the glass. Rooms are flat slate-teal; light is a gradient. */
export function pane(pen: Pen, x0: number, y0: number, x1: number, y1: number, o: PaneOpts = {}): void {
  const v = o.v ?? 'lit';
  const w = x1 - x0;
  const h = y1 - y0;
  const cx = (x0 + x1) / 2;
  const P = (u: number, t: number): [number, number] => [x0 + w * u, y0 + h * t];
  if (v === 'unlit') {
    pen.fill(rect(x0, y0, x1, y1), R.unlit);
    // the pale sky slides across dark glass
    pen.grad([...P(0, 1), ...P(0.86, 1), ...P(0.34, 0), ...P(0, 0)], R.unlit, R.sky0, x0, y0, x0, y1);
    pen.grad([...P(0.94, 1), ...P(1, 1), ...P(0.6, 0), ...P(0.44, 0)], R.unlit, R.sky0, x0, y0, x0, y1);
    return;
  }
  const m = y0 + h * 0.52;
  const top = o.flip ? R.pane2 : R.pane0;
  const bot = o.flip ? R.pane0 : R.pane2;
  pen.grad(rect(x0, m, x1, y1), R.pane1, top, 0, m, 0, y1);
  pen.grad(rect(x0, y0, x1, m), bot, R.pane1, 0, y0, 0, m);
  const dark = R.room0;
  const mid = R.room1;
  if (v === 'curtain' || v === 'lit') {
    // swagged curtains, tied back
    for (const d of [0, 1]) {
      const f = (u: number) => (d ? 1 - u : u);
      const c = smooth([...P(f(-0.02), 1.02), ...P(f(0.46), 1.02), ...P(f(0.36), 0.72), ...P(f(0.13), 0.42), ...P(f(0.2), 0.2), ...P(f(0.2), -0.02), ...P(f(-0.02), -0.02)], false, 4);
      clipFill(pen, c, x0, y0, x1, y1, v === 'lit' ? R.pane2 : dark);
      for (const k of [0.1, 0.2]) pen.line([...P(f(k * 1.6), 0.98), ...P(f(k * 1.2), 0.7), ...P(f(k * 0.55), 0.44)], false, 0.8, v === 'lit' ? R.frame : R.ink);
    }
  }
  if (v === 'shelf') {
    pen.fill(rect(x0, y0, x1, y0 + h * 0.62), dark);
    for (let r = 0; r < 3; r++) {
      const sy = y0 + h * (0.04 + r * 0.19);
      pen.fill(rect(x0, sy, x1, sy + h * 0.014), R.ink);
      let bx = x0 + w * 0.04;
      let i = 0;
      while (bx < x1 - w * 0.08) {
        const bw = w * (0.035 + hash2(i, r, o.seed ?? 1) * 0.05);
        const bh = h * (0.09 + hash2(i, r + 9, o.seed ?? 1) * 0.06);
        const t = [R.frame, R.pale, mid, R.pane1, R.warm0][Math.floor(hash2(i, r + 3, o.seed ?? 1) * 5)];
        pen.fill(rect(bx, sy + h * 0.014, bx + bw, sy + h * 0.014 + bh), t);
        bx += bw + w * 0.012;
        i++;
      }
    }
  } else if (v === 'room') {
    pen.fill(rect(x0, y0, x1, y0 + h * 0.3), dark);
    // a framed picture and a standing lamp
    pen.fill(rect(...P(0.1, 0.5), ...P(0.42, 0.78)), R.frame);
    pen.fill(rect(...P(0.15, 0.54), ...P(0.37, 0.74)), R.pale);
    pen.fill([...P(0.62, 0.62), ...P(0.94, 0.62), ...P(0.86, 0.82), ...P(0.7, 0.82)], R.pane0);
    pen.fill(rect(...P(0.765, 0.28), ...P(0.795, 0.62)), dark);
    // an armchair back
    pen.fill(clipBox(smooth([...P(0.08, 0), ...P(0.06, 0.3), ...P(0.2, 0.42), ...P(0.42, 0.42), ...P(0.56, 0.3), ...P(0.54, 0)], false, 4), x0, y0, x1, y1), mid);
  } else if (v === 'party') {
    const rnd = rng((o.seed ?? 1) * 97 + 5);
    const n = Math.max(2, Math.round(w / 0.3));
    for (let i = 0; i < n; i++) guest(pen, x0 + ((i + 0.5 + (rnd() - 0.5) * 0.3) / n) * w, y0, h * (0.46 + rnd() * 0.14), i % 2 ? dark : mid, Math.floor(rnd() * 4), x0, x1);
    // paper lanterns
    for (const u of [0.24, 0.72]) {
      pen.line([...P(u, 1), ...P(u, 0.88)], false, 0.8);
      pen.fill(ellipse(x0 + w * u, y0 + h * 0.84, w * 0.09, h * 0.035, 12), R.frame);
    }
  } else if (v === 'plant') {
    pen.fill(rect(x0, y0, x1, y0 + h * 0.12), dark);
    for (let i = 0; i < 7; i++) {
      const d = Math.PI / 2 - (i - 3) * 0.3;
      const l = Math.min(h * (0.4 + 0.08 * Math.cos(i * 2)), (w * 0.46) / Math.max(0.2, Math.abs(Math.cos(d))));
      leaf(pen, cx + (i - 3) * w * 0.03, y0 + h * 0.2, l, d, i % 2 ? dark : mid, 0.34, 0.8, false);
    }
    pen.fill([cx - w * 0.16, y0 + h * 0.22, cx + w * 0.16, y0 + h * 0.22, cx + w * 0.11, y0 + h * 0.04, cx - w * 0.11, y0 + h * 0.04], R.frame);
  } else if (v === 'reader') {
    // someone reading by a lamp
    pen.fill(rect(x0, y0, x1, y0 + h * 0.16), dark);
    pen.fill([...P(0.6, 0.74), ...P(0.96, 0.74), ...P(0.87, 0.92), ...P(0.69, 0.92)], R.pane0);
    guest(pen, x0 + w * 0.36, y0, h * 0.6, dark, 1, x0, x1);
    pen.fill([...P(0.46, 0.3), ...P(0.68, 0.38), ...P(0.7, 0.32), ...P(0.5, 0.23)], R.pale);
  } else if (v === 'cello') {
    guest(pen, x0 + w * 0.42, y0, h * 0.62, dark, 2, x0, x1);
    const c = smooth([...P(0.6, 0.04), ...P(0.76, 0.12), ...P(0.68, 0.24), ...P(0.75, 0.34), ...P(0.62, 0.42), ...P(0.5, 0.33), ...P(0.56, 0.22), ...P(0.46, 0.12)], true, 4);
    pen.fill(c, R.warm0).line(c, true, 0.8);
    pen.line([...P(0.62, 0.42), ...P(0.6, 0.66)], false, 1.4);
    pen.line([...P(0.34, 0.26), ...P(0.86, 0.2)], false, 0.8, R.pale);
  } else if (v === 'blinds') {
    const n = Math.max(4, Math.round(h / 0.11));
    for (let i = 0; i < n * 0.62; i++) pen.fill(rect(x0, y1 - (i + 0.8) * (h / n), x1, y1 - (i + 0.32) * (h / n)), mid);
    pen.fill(rect(cx - 0.008, y1 - h * 0.74, cx + 0.008, y1 - h * 0.6), R.ink);
  }
}

/** A party guest: one coat, a small head, a hat or a glass. */
function guest(pen: Pen, x: number, y: number, h: number, tone: Tone, kind: number, x0: number, x1: number): void {
  const w = h * 0.2;
  const body = clipX(smooth([x - w, y, x - w * 0.9, y + h * 0.45, x - w * 0.72, y + h * 0.68, x - w * 0.2, y + h * 0.77, x + w * 0.2, y + h * 0.77, x + w * 0.72, y + h * 0.68, x + w * 0.9, y + h * 0.45, x + w, y], false, 3), x0, x1);
  pen.fill(body, tone);
  if (x - w * 0.5 < x0 || x + w * 0.5 > x1) return;
  pen.fill(ellipse(x, y + h * 0.88, w * 0.42, h * 0.115, 12), tone);
  if (kind === 0) pen.fill([x - w * 0.62, y + h * 0.93, x + w * 0.62, y + h * 0.93, x + w * 0.36, y + h * 1.05, x - w * 0.36, y + h * 1.05], tone);
  if (kind === 2) pen.fill(ellipse(x + w * 0.2, y + h * 0.99, w * 0.3, h * 0.06, 8), tone);
  if (kind === 3 && x + w * 1.3 < x1) pen.fill([x + w * 0.9, y + h * 0.6, x + w * 1.2, y + h * 0.6, x + w * 1.05, y + h * 0.5], R.pane0);
}

function clipX(p: Pts, x0: number, x1: number): Pts {
  const out = p.slice();
  for (let i = 0; i < out.length; i += 2) out[i] = Math.min(x1, Math.max(x0, out[i]));
  return out;
}
function clipBox(p: Pts, x0: number, y0: number, x1: number, y1: number): Pts {
  const out = clipX(p, x0, x1);
  for (let i = 1; i < out.length; i += 2) out[i] = Math.min(y1, Math.max(y0, out[i]));
  return out;
}
function clipFill(pen: Pen, p: Pts, x0: number, y0: number, x1: number, y1: number, tone: Tone): void {
  pen.fill(clipBox(p, x0, y0, x1, y1), tone);
}

export interface WinOpts extends PaneOpts {
  arch?: boolean;
  /** Panes across and up. */
  nx?: number;
  ny?: number;
  /** Surround style. */
  hood?: 'none' | 'shelf' | 'arch' | 'fan' | 'peak';
  apron?: boolean;
  shutters?: boolean;
  /** Flat light on the wall round a lit window. */
  spill?: boolean;
}

/** A tall sash window with a carved surround. (x, y) is the bottom centre of the glass. */
export function tallWindow(pen: Pen, x: number, y: number, w: number, h: number, o: WinOpts = {}): void {
  const keep = pen.ink;
  pen.ink = WALL_INK;
  const lit = (o.v ?? 'lit') !== 'unlit';
  const x0 = x - w / 2;
  const x1 = x + w / 2;
  if (lit && o.spill !== false) {
    // two hard-edged steps of lighter wall
    pen.fill(archRect(x0 - 0.52, y - 0.5, x1 + 0.52, y + h + 0.62, w / 2 + 0.52, 18), [R.wall1, R.glow, 0.28]);
    pen.fill(archRect(x0 - 0.32, y - 0.32, x1 + 0.32, y + h + 0.36, w / 2 + 0.3, 18), [R.wall1, R.glow, 0.62]);
  }
  if (o.shutters) {
    for (const d of [-1, 1]) {
      const sx = d < 0 ? x0 - 0.13 : x1 + 0.13;
      const sw = 0.36;
      const a = d < 0 ? sx - sw : sx;
      pen.shape(rect(a, y, a + sw, y + h), R.wall2);
      const n = Math.round(h / 0.1);
      for (let i = 1; i < n; i++) if (Math.abs(i - n / 2) > 0.6) pen.line([a + 0.06, y + (i / n) * h, a + sw - 0.06, y + (i / n) * h - 0.03], false, 0.8);
      pen.line(rect(a + 0.05, y + 0.07, a + sw - 0.05, y + h - 0.07), true, 0.8);
    }
  }
  // moulding: two bands
  const f1 = 0.14;
  const f0 = 0.07;
  const shape = (f: number): Pts => (o.arch ? archRect(x0 - f, y - (f > 0.1 ? 0 : 0.02), x1 + f, y + h + f, w / 2 + f, 14) : rect(x0 - f, y - (f > 0.1 ? 0 : 0.02), x1 + f, y + h + f));
  pen.shape(shape(f1), R.wall3);
  pen.shape(shape(f0), R.wall1);
  // glass
  if (o.arch) {
    const top = y + h - w / 2;
    pane(pen, x0, y, x1, top, o);
    const tone: Tone = lit ? (o.flip ? R.pane2 : [R.pane0, R.pane1, 0.3]) : R.unlit;
    pen.fill([x1, top, ...arc(x, top, w / 2, 0, Math.PI, 12)], tone);
    pen.ink = keep;
    for (let i = 1; i < 6; i++) {
      const a = (i / 6) * Math.PI;
      pen.line([x + Math.cos(a) * w * 0.14, top + Math.sin(a) * w * 0.14, x + Math.cos(a) * w * 0.5, top + Math.sin(a) * w * 0.5]);
    }
    pen.fill([x + w * 0.14, top, ...arc(x, top, w * 0.14, 0, Math.PI, 8)], R.ink);
    grid(pen, x0, y, x1, top, o.nx ?? 3, o.ny ?? 4);
    pen.line(archRect(x0, y, x1, y + h, w / 2, 14), true, 1.1);
  } else {
    pane(pen, x0, y, x1, y + h, o);
    pen.ink = keep;
    grid(pen, x0, y, x1, y + h, o.nx ?? 3, o.ny ?? 5);
    pen.line(rect(x0, y, x1, y + h), true, 1.1);
  }
  pen.ink = WALL_INK;
  // carved head
  const ty = y + h + f1;
  if (o.hood === 'peak') {
    pen.shape([x0 - 0.26, ty, x1 + 0.26, ty, x1 + 0.26, ty + 0.08, x, ty + 0.42, x0 - 0.26, ty + 0.08], R.wall3);
    pen.shape([x0 - 0.08, ty + 0.07, x1 + 0.08, ty + 0.07, x, ty + 0.3], R.wall1);
    engrave(pen, x, ty + 0.15, 0.15);
  } else if (o.hood === 'fan') {
    pen.shape([x1 + 0.24, ty, ...arc(x, ty, w / 2 + 0.24, 0, Math.PI, 14, 0.42)], R.wall3);
    for (let i = 1; i < 10; i++) {
      const a = (i / 10) * Math.PI;
      pen.line([x + Math.cos(a) * w * 0.12, ty + Math.sin(a) * 0.08, x + Math.cos(a) * (w / 2 + 0.17), ty + Math.sin(a) * 0.36], false, 0.8);
    }
  } else if (o.hood === 'shelf') {
    pen.shape(rect(x0 - 0.22, ty + 0.1, x1 + 0.22, ty + 0.2), R.wall3);
    pen.shape(rect(x0 - 0.12, ty, x1 + 0.12, ty + 0.1), R.wall2);
    for (let i = 0; i < 8; i++) pen.line([x0 + (i / 7) * w, ty + 0.01, x0 + (i / 7) * w, ty + 0.09], false, 0.8);
  } else if (o.hood === 'arch') {
    pen.line(arc(x, y + h - w / 2, w / 2 + 0.24, 0.12, Math.PI - 0.12, 14), false, 1);
    pen.shape([x - 0.09, ty - 0.02, x + 0.09, ty - 0.02, x + 0.13, ty + 0.24, x - 0.13, ty + 0.24], R.wall3);
  }
  if (o.apron) {
    // a carved panel under the sill
    pen.shape(rect(x0 - 0.05, y - 0.62, x1 + 0.05, y - 0.22), R.wall2);
    pen.line(rect(x0 + 0.03, y - 0.56, x1 - 0.03, y - 0.28), true, 0.8);
    engrave(pen, x, y - 0.42, 0.13);
  }
  pen.ink = keep;
}

function grid(pen: Pen, x0: number, y0: number, x1: number, y1: number, nx: number, ny: number): void {
  for (let i = 1; i < nx; i++) pen.line([x0 + ((x1 - x0) * i) / nx, y0, x0 + ((x1 - x0) * i) / nx, y1], false, 1);
  for (let i = 1; i < ny; i++) {
    const mid = Math.abs(i - ny / 2) < 0.6;
    const y = y0 + ((y1 - y0) * i) / ny;
    if (mid) pen.fill(rect(x0, y - 0.028, x1, y + 0.028), R.ink);
    else pen.line([x0, y, x1, y], false, 1);
  }
}

/** A pair of engraved scrolls round a bud: the house's one carved motif. */
export function engrave(pen: Pen, x: number, y: number, s: number, w = 0.8): void {
  for (const d of [-1, 1]) {
    pen.line(scroll(x + d * s * 0.1, y - s * 0.4, d > 0 ? 0.5 : Math.PI - 0.5, s * 1.5, d, 1.1), false, w);
    pen.line(scroll(x + d * s * 0.9, y - s * 0.1, d > 0 ? -0.2 : Math.PI + 0.2, s * 1.1, -d, 1), false, w);
  }
  pen.line([x, y - s * 0.6, x - s * 0.18, y + s * 0.2, x, y + s * 0.75, x + s * 0.18, y + s * 0.2, x, y - s * 0.6], false, w);
}

defKit({
  id: 'window',
  group: 'house',
  w: 4.4,
  h: 3.2,
  draw(pen) {
    pen.fill(rect(-2.2, 0, 2.2, 3.2), R.wall1);
    tallWindow(pen, -1.35, 0.7, 0.8, 1.8, { v: 'reader', hood: 'peak', apron: true });
    tallWindow(pen, 0, 0.7, 0.8, 1.9, { v: 'party', arch: true, hood: 'arch', apron: true });
    tallWindow(pen, 1.35, 0.7, 0.8, 1.8, { v: 'unlit', hood: 'fan', apron: true });
  },
});
for (const v of ['curtain', 'lit', 'shelf', 'room', 'plant', 'cello', 'blinds'])
  defKit({
    id: `window-${v}`,
    group: 'house',
    w: 1.5,
    h: 2.9,
    draw(pen) {
      pen.fill(rect(-0.75, 0, 0.75, 2.9), R.wall1);
      tallWindow(pen, 0, 0.5, 0.9, 1.9, { v, hood: v === 'room' ? 'shelf' : 'peak', seed: 4 });
    },
  });

// ---------------------------------------------------------------- stone and iron

/** Console bracket: one big scroll. (x, y) is its top corner at the wall; it grows down and out. */
export function bracket(pen: Pen, x: number, y: number, w: number, h: number, dir: number, tone: Tone = R.trim0, lw = 1): void {
  const p = smooth([0, 0, w, 0, w * 1.02, -h * 0.16, w * 0.72, -h * 0.34, w * 0.46, -h * 0.62, w * 0.34, -h * 0.94, 0, -h], false, 4);
  pen.push(x, y, 0, dir, 1);
  pen.fill(p, tone).line([...p, 0, 0], false, lw);
  pen.line(move(spiral(h * 0.17, h * 0.03, 1.4, 0, 1), w * 0.58, -h * 0.2), false, lw * 0.9);
  pen.line([w * 0.12, -h * 0.12, w * 0.14, -h * 0.86], false, lw * 0.9);
  pen.line([w * 0.24, -h * 0.4, w * 0.22, -h * 0.84], false, lw * 0.9);
  pen.pop();
}

defKit({ id: 'console', group: 'house', w: 1.6, h: 1.3, draw: (pen) => (bracket(pen, -0.6, 1.2, 0.5, 1, 1), bracket(pen, 0.6, 1.2, 0.5, 1, -1, R.trim1)) });

/** The great cornice: bundled lines, dentils, a carved frieze and a row of brackets. */
export function cornice(pen: Pen, x0: number, y0: number, x1: number, y1: number): void {
  const h = y1 - y0;
  const b = [0, 0.13, 0.2, 0.52, 0.62, 0.74, 0.84, 1];
  const out = [0.02, 0.05, 0.02, 0.06, 0.1, 0.16, 0.2];
  const tones: Tone[] = [R.grip0, R.grip1, R.grip0, R.grip1, R.grip0, R.grip0, R.grip1];
  for (let i = 0; i < 7; i++) {
    const q = rect(x0 - out[i], y0 + h * b[i], x1 + out[i], y0 + h * b[i + 1]);
    pen.fill(q, tones[i]).line(q, true, 1);
  }
  const n = Math.round((x1 - x0) / 0.86);
  for (let i = 0; i < n; i++) {
    const cx = x0 + ((i + 0.5) / n) * (x1 - x0);
    engrave(pen, cx, y0 + h * 0.35, h * 0.13, 0.9);
  }
  const m = Math.round((x1 - x0) / 0.15);
  for (let i = 0; i < m; i++) {
    const cx = x0 + ((i + 0.5) / m) * (x1 - x0);
    pen.shape(rect(cx - 0.038, y0 + h * 0.62, cx + 0.038, y0 + h * 0.74), R.grip1, 0.9);
  }
  for (const t of [0.79, 0.9, 0.95]) pen.line([x0 - 0.16, y0 + h * t, x1 + 0.16, y0 + h * t], false, 0.8);
  pen.line([x0 - 0.2, y1, x1 + 0.2, y1], false, 1.3);
}

defKit({ id: 'cornice', group: 'house', w: 3.6, h: 1.4, draw: (pen) => cornice(pen, -1.5, 0.2, 1.5, 1.1) });

/** Bellied balcony railing of scrolls. */
export function scrollRail(pen: Pen, x0: number, y0: number, x1: number, h: number, tone: Tone = R.ink, w = 1.3): void {
  const n = Math.max(2, Math.round((x1 - x0) / 0.5));
  const cw = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const cx = x0 + (i + 0.5) * cw;
    for (const d of [-1, 1]) {
      pen.line(scroll(cx, y0 + 0.03, Math.PI / 2 - d * 0.7, h * 0.62, d, 1.15, 1.5), false, w, tone);
      pen.line(scroll(cx, y0 + h * 0.97, -Math.PI / 2 + d * 0.9, h * 0.36, -d, 1), false, w * 0.8, tone);
    }
    pen.line([x0 + i * cw, y0, x0 + i * cw, y0 + h], false, w, tone);
  }
  pen.line([x1, y0, x1, y0 + h], false, w, tone);
}

defKit({
  id: 'balcony',
  group: 'house',
  w: 3.4,
  h: 1.8,
  sample: { x0: -1.4, y0: 0.6, x1: 1.4, y1: 0.78, rail: 0.8 },
  draw(pen, o) {
    const n = Math.max(2, Math.round((o.x1 - o.x0) / 0.95));
    for (let i = 0; i <= n; i++) {
      const x = o.x0 + 0.12 + (i / n) * (o.x1 - o.x0 - 0.24);
      const d = i <= n / 2 ? 1 : -1;
      pen.line(scroll(x, o.y0, -Math.PI / 2 - d * 0.15, 0.4, d, 1.25), false, 1.5, SOFT_INK);
      pen.line(scroll(x + d * 0.02, o.y0, -Math.PI / 2 + d * 0.9, 0.24, -d, 1), false, 1.1, SOFT_INK);
    }
    scrollRail(pen, o.x0 + 0.04, o.y1, o.x1 - 0.04, o.rail, SOFT_INK);
    pen.fill(rect(o.x0 - 0.03, o.y1 + o.rail, o.x1 + 0.03, o.y1 + o.rail + 0.05), SOFT_INK);
    hold(pen, o.x0, o.y0, o.x1, o.y1);
  },
});

defKit({
  id: 'fire-escape',
  group: 'house',
  w: 3,
  h: 1.6,
  sample: { x0: -1.2, y0: 0.4, x1: 1.2, y1: 0.52, rail: 0.8 },
  draw(pen, o) {
    const n = Math.round((o.x1 - o.x0) / 0.13);
    for (let i = 0; i <= n; i++) {
      const x = o.x0 + 0.03 + (i / n) * (o.x1 - o.x0 - 0.06);
      pen.line([x, o.y1, x, o.y1 + o.rail], false, i % 6 === 0 ? 1.6 : 0.9, SOFT_INK);
    }
    for (const t of [0.5, 1]) pen.fill(rect(o.x0, o.y1 + o.rail * t - 0.02, o.x1, o.y1 + o.rail * t + 0.02), SOFT_INK);
    for (const x of [o.x0 + 0.15, o.x1 - 0.15]) {
      const d = x < (o.x0 + o.x1) / 2 ? 1 : -1;
      pen.line(scroll(x, o.y0, -Math.PI / 2 + d * 0.1, 0.55, d, 1.1), false, 1.5, SOFT_INK);
    }
    hold(pen, o.x0, o.y0, o.x1, o.y1, R.grip0, R.grip1, 0.05);
  },
});

/** A ladder between y0 and y1, centred on x. */
export function ladder(pen: Pen, x: number, y0: number, y1: number, w: number): void {
  const n = Math.max(2, Math.round((y1 - y0) / 0.24));
  for (let i = 0; i < n; i++) {
    const y = y0 + ((i + 0.6) / n) * (y1 - y0);
    pen.fill(rect(x - w / 2, y - 0.02, x + w / 2, y + 0.02), R.grip1).line([x - w / 2, y - 0.02, x + w / 2, y - 0.02]);
  }
  for (const d of [-1, 1]) hold(pen, x + (d * w) / 2 - 0.035, y0, x + (d * w) / 2 + 0.035, y1, R.grip0, R.grip0);
}

defKit({ id: 'ladder', group: 'house', w: 1, h: 2.2, draw: (pen) => ladder(pen, 0, 0.1, 2.1, 0.4) });

/** A striped awning with a scalloped, tasselled hem. */
defKit({
  id: 'awning',
  group: 'house',
  w: 3.4,
  h: 1.3,
  sample: { x0: -1.4, y0: 0.5, x1: 1.4, y1: 1.0, drop: 0.22, inset: 0.22 },
  draw(pen, o) {
    const n = Math.max(5, Math.round((o.x1 - o.x0) / 0.27)) | 1;
    const pale: Tone = [R.third, R.wall2, 0.22];
    const hem: number[] = [];
    for (let i = 0; i < n; i++) {
      const xa = o.x0 + (i / n) * (o.x1 - o.x0);
      const xb = o.x0 + ((i + 1) / n) * (o.x1 - o.x0);
      const ta = o.x0 + o.inset + (i / n) * (o.x1 - o.x0 - 2 * o.inset);
      const tb = o.x0 + o.inset + ((i + 1) / n) * (o.x1 - o.x0 - 2 * o.inset);
      const tone: Tone = i % 2 ? pale : R.red;
      pen.fill([xa, o.y0, xb, o.y0, tb, o.y1, ta, o.y1], tone);
      const s = arc((xa + xb) / 2, o.y0, (xb - xa) / 2, Math.PI, Math.PI * 2, 7, o.drop);
      pen.fill(s, i % 2 ? [R.third, R.wall2, 0.4] : [R.red, R.ink, 0.22]);
      hem.push(...s);
      if (i > 0) pen.line([xa, o.y0, ta, o.y1], false, 0.8);
    }
    pen.line(hem, false, 1);
    pen.line([o.x0, o.y0, o.x1, o.y0], false, 0.9);
    pen.line([o.x0, o.y0, o.x0 + o.inset, o.y1, o.x1 - o.inset, o.y1, o.x1, o.y0], false, 1.25);
  },
});

defKit({
  id: 'downpipe',
  group: 'house',
  w: 1,
  h: 3,
  sample: { x0: -0.1, y0: 0.1, x1: 0.1, y1: 2.9 },
  draw(pen, o) {
    pen.fill(rect(o.x0, o.y0, o.x1, o.y1), R.grip0);
    pen.fill(rect(o.x1 - 0.06, o.y0, o.x1 - 0.015, o.y1), R.grip1);
    pen.line(rect(o.x0, o.y0, o.x1, o.y1), true, 1.25);
    const n = Math.max(1, Math.round((o.y1 - o.y0) / 1));
    for (let i = 0; i <= n; i++) {
      const y = o.y0 + 0.02 + (i / n) * (o.y1 - o.y0 - 0.14);
      pen.shape(rrect(o.x0 - 0.05, y, o.x1 + 0.05, y + 0.1, 0.02), R.grip1);
    }
  },
});

/** The slick glass canopy over the door: lineless gradient panes. */
defKit({
  id: 'glass-roof',
  group: 'house',
  w: 3,
  h: 1.4,
  sample: { pts: [-1.2, 0.2, 1.2, 0.2, 1.2, 0.9, -0.7, 0.9] },
  draw(pen, o) {
    const p = o.pts as number[];
    pen.grad(p, R.metal0, R.metal1, 0, p[1], 0, p[5]);
    const n = 6;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.15) / n;
      const v = (i + 0.5) / n;
      const L = (a: number, b: number, t: number) => a + (b - a) * t;
      pen.alpha(0.5).fill([L(p[0], p[2], u), p[1], L(p[0], p[2], v), p[1], L(p[6], p[4], v), p[5], L(p[6], p[4], u), p[5]], R.metal1).alpha(1);
    }
  },
});

defKit({
  id: 'handrail',
  group: 'house',
  w: 3,
  h: 1.6,
  sample: { ax: -1.2, ay: 0.3, bx: 1.2, by: 1.2, r: 0.07 },
  draw(pen, o) {
    // brass is slick: a lineless gradient bar that ends in a scroll
    const dx = o.bx - o.ax;
    const dy = o.by - o.ay;
    const d = Math.hypot(dx, dy) || 1;
    const nx = (-dy / d) * o.r;
    const ny = (dx / d) * o.r;
    pen.grad([o.ax - nx, o.ay - ny, o.bx - nx, o.by - ny, o.bx + nx, o.by + ny, o.ax + nx, o.ay + ny], R.metal0, R.metal1, o.ax - nx, o.ay - ny, o.ax + nx, o.ay + ny);
    pen.radial(o.ax, o.ay, o.r * 1.7, R.metal1, R.metal0);
    pen.radial(o.bx, o.by, o.r * 1.7, R.metal1, R.metal0);
  },
});

/** A turned stone post with a ball. */
defKit({
  id: 'newel',
  group: 'house',
  w: 1,
  h: 2.1,
  sample: { x0: -0.12, y0: 0.1, x1: 0.12, y1: 1.6 },
  draw(pen, o) {
    const cx = (o.x0 + o.x1) / 2;
    hold(pen, o.x0, o.y0, o.x1, o.y1);
    pen.line(rect(o.x0 + 0.05, o.y0 + 0.24, o.x1 - 0.05, o.y1 - 0.2), true, 0.9);
    pen.shape(rect(o.x0 - 0.05, o.y0, o.x1 + 0.05, o.y0 + 0.14), R.grip1);
    pen.shape(rect(o.x0 - 0.06, o.y1 - 0.08, o.x1 + 0.06, o.y1), R.grip1);
    pen.shape(circle(cx, o.y1 + 0.13, 0.13, 16), R.grip1);
    pen.line(move(spiral(0.09, 0.02, 1.2, 0), cx, o.y1 + 0.13));
  },
});

/** The front door: carved red leaves, a sunburst, and somebody's wreath. */
defKit({
  id: 'door',
  group: 'house',
  w: 2.4,
  h: 3.4,
  sample: { w: 1.2, h: 2.1 },
  draw(pen, o) {
    const w = o.w;
    const h = o.h;
    // columns either side
    for (const d of [-1, 1]) {
      const x = d * (w / 2 + 0.2);
      pen.shape(rect(x - 0.12, 0, x + 0.12, h + 0.06), R.wall3);
      for (const k of [-0.05, 0, 0.05]) pen.line([x + k, 0.22, x + k, h - 0.14], false, 0.8);
      pen.shape(rect(x - 0.17, 0, x + 0.17, 0.16), R.wall3);
      pen.shape(rect(x - 0.17, h - 0.08, x + 0.17, h + 0.08), R.wall3);
    }
    pen.shape(rect(-w / 2 - 0.06, 0, w / 2 + 0.06, h + 0.05), R.ink);
    for (const d of [-1, 1]) {
      const a = d < 0 ? -w / 2 : 0.012;
      const b = d < 0 ? -0.012 : w / 2;
      pen.shape(rect(a, 0, b, h), R.red);
      const m = 0.09;
      pen.fill(rrect(a + m, h * 0.5, b - m, h - m, 0.05), [R.red, R.ink, 0.28]).line(rrect(a + m, h * 0.5, b - m, h - m, 0.05), true);
      pen.fill(rrect(a + m, m + 0.05, b - m, h * 0.44, 0.05), [R.red, R.ink, 0.28]).line(rrect(a + m, m + 0.05, b - m, h * 0.44, 0.05), true);
      engrave(pen, (a + b) / 2, h * 0.25, 0.1, 1);
      pen.radial(d * 0.075, h * 0.46, 0.045, R.lamp0, R.lit1);
    }
    // a wreath over the join
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      drawLock(pen, Math.cos(a) * 0.19, h * 0.73 + Math.sin(a) * 0.19, 0.16, a + 1.2, 1, i % 3 ? R.leaf2 : R.leaf3, { hairs: 0, curl: 0.7, fat: 0.5 });
    }
    for (const a of [0.4, 2.2, 3.8, 5.3]) pen.fill(circle(Math.cos(a) * 0.2, h * 0.73 + Math.sin(a) * 0.2, 0.03, 8), R.lit3);
  },
});

defKit({
  id: 'fanlight',
  group: 'house',
  w: 2,
  h: 1.1,
  sample: { w: 1.3, h: 0.5 },
  draw(pen, o) {
    const r = o.w / 2;
    pen.shape([r + 0.09, 0, ...arc(0, 0, r + 0.09, 0, Math.PI, 18, o.h + 0.09), -r - 0.09, 0], R.wall3);
    pen.grad(arc(0, 0, r, 0, Math.PI, 18, o.h), R.pane1, R.pane0, 0, 0, 0, o.h);
    for (let i = 1; i < 9; i++) {
      const a = (i / 9) * Math.PI;
      pen.line([Math.cos(a) * r * 0.25, Math.sin(a) * o.h * 0.25, Math.cos(a) * r, Math.sin(a) * o.h], false, 1.2);
    }
    pen.line(arc(0, 0, r * 0.62, 0, Math.PI, 14, o.h * 0.62), false, 1);
    pen.fill(arc(0, 0, r * 0.25, 0, Math.PI, 10, o.h * 0.25), R.ink);
    pen.line(arc(0, 0, r, 0, Math.PI, 18, o.h), false, 1.2);
  },
});

// ---------------------------------------------------------------- roof

/** Fish-scale slates in three tones that drift in patches. */
export function slates(pen: Pen, pts: [number, number, number, number, number, number, number, number], seed: number, tones: Tone[] = [R.wall0, R.wall1, R.wall2], line: Tone = WALL_INK, size = 0.27): void {
  const [ax, ay, bx, , cx, cy, dx] = pts;
  pen.fill(pts as unknown as number[], tones[1]);
  const rows = Math.round((cy - ay) / (size * 0.62));
  // each row hangs over the one below it, so the lowest goes down first
  for (let r = 0; r < rows; r++) {
    const t = (r + 1) / rows;
    const y = ay + (cy - ay) * t;
    const xa = ax + (dx - ax) * t;
    const xb = bx + (cx - bx) * t;
    const n = Math.round((xb - xa) / size);
    const w = (xb - xa) / n;
    for (let i = 0; i < n; i++) {
      const x = xa + (i + (r % 2 ? 0.5 : 0)) * w;
      if (x + w > xb + 0.02) continue;
      const v = Math.sin(x * 0.9 + seed) + Math.sin(y * 1.4 + seed * 2) + hash2(i, r, seed) * 1.1 - 0.2;
      const tone = tones[v > 1.35 ? 2 : v < -0.75 ? 0 : 1];
      const s = [x, y, x + w, y, ...arc(x + w / 2, y - size * 0.3, w / 2, 0, -Math.PI, 9, size * 0.5)];
      pen.fill(s, tone);
      pen.line(arc(x + w / 2, y - size * 0.3, w / 2, 0, -Math.PI, 9, size * 0.5), false, 0.9, line);
      pen.line([x, y, x, y - size * 0.3], false, 0.9, line);
    }
  }
  pen.line(pts as unknown as number[], true, 1);
}

defKit({ id: 'slates', group: 'house', w: 3, h: 2, draw: (pen) => slates(pen, [-1.3, 0.2, 1.3, 0.2, 1.0, 1.8, -1.0, 1.8], 3) });

/** The dormer: a small carved house on the roof. */
defKit({
  id: 'dormer',
  group: 'house',
  w: 2.6,
  h: 3,
  sample: { w: 1.15, h: 1.7, v: 'lit', gable: true },
  draw(pen, o) {
    const w = o.w;
    const h = o.h;
    for (const d of [-1, 1]) {
      // side volutes
      const p = smooth([d * (w / 2 + 0.14), 0, d * (w / 2 + 0.56), 0, d * (w / 2 + 0.5), 0.24, d * (w / 2 + 0.3), 0.42, d * (w / 2 + 0.26), 0.9, d * (w / 2 + 0.14), 1.15], false, 4);
      pen.shape(p, R.wall3);
      pen.line(move(spiral(0.13, 0.02, 1.3, d > 0 ? Math.PI : 0, -d), d * (w / 2 + 0.36), 0.17), false, 1);
    }
    pen.shape(rect(-w / 2 - 0.17, 0, w / 2 + 0.17, h + 0.14), R.wall3);
    pen.line(rect(-w / 2 - 0.11, 0.02, w / 2 + 0.11, h + 0.08), true, 0.8);
    pane(pen, -w / 2, 0.05, w / 2, h, { v: o.v, seed: 3 });
    grid(pen, -w / 2, 0.05, w / 2, h, 3, 4);
    pen.line(rect(-w / 2, 0.05, w / 2, h), true, 1.1);
    pen.shape(rect(-w / 2 - 0.27, h + 0.14, w / 2 + 0.27, h + 0.26), R.wall3);
    if (o.gable) {
      pen.shape([-w / 2 - 0.3, h + 0.26, w / 2 + 0.3, h + 0.26, 0, h + 0.86], R.wall3);
      pen.shape([-w / 2 - 0.02, h + 0.33, w / 2 + 0.02, h + 0.33, 0, h + 0.7], R.wall1);
      engrave(pen, 0, h + 0.44, 0.13);
    }
  },
});

/** A brick stack with a corbelled head. */
defKit({
  id: 'chimney',
  group: 'house',
  w: 1.6,
  h: 2.4,
  sample: { x0: -0.4, y0: 0, x1: 0.4, y1: 1.6 },
  draw(pen, o) {
    const w = o.x1 - o.x0;
    pen.fill(rect(o.x0, o.y0, o.x1, o.y1), R.warm0);
    pen.fill(rect(o.x0, o.y0, o.x0 + w * 0.3, o.y1), [R.warm0, R.warm1, 0.55]);
    const rows = Math.round((o.y1 - o.y0) / 0.13);
    for (let r = 1; r < rows; r++) {
      const y = o.y0 + (r / rows) * (o.y1 - o.y0);
      pen.line([o.x0, y, o.x1, y], false, 0.8, softInk(R.warm0, 0.5));
      for (let i = 0; i < 3; i++) {
        const x = o.x0 + ((i + (r % 2 ? 0.25 : 0.75)) / 3) * w;
        pen.line([x, y, x, y + (o.y1 - o.y0) / rows], false, 0.8, softInk(R.warm0, 0.5));
      }
    }
    pen.line(rect(o.x0, o.y0, o.x1, o.y1), true, 1.25);
    for (let i = 0; i < 3; i++) hold(pen, o.x0 - 0.03 - i * 0.03, o.y1 - 0.3 + i * 0.1, o.x1 + 0.03 + i * 0.03, o.y1 - 0.2 + i * 0.1, R.grip0, R.grip1, 0.04);
  },
});

/** One clay pot with a rolled rim. (x, y) is the middle of its foot. */
export function chimneyPot(pen: Pen, x: number, y: number, w: number, h: number): void {
  const p = smooth([x - w * 0.5, y, x - w * 0.42, y + h * 0.5, x - w * 0.36, y + h * 0.88, x + w * 0.36, y + h * 0.88, x + w * 0.42, y + h * 0.5, x + w * 0.5, y], false, 3);
  pen.shape(p, R.warm0, 1.2);
  pen.line([x - w * 0.42, y + h * 0.42, x + w * 0.42, y + h * 0.42]);
  pen.line([x - w * 0.41, y + h * 0.5, x + w * 0.41, y + h * 0.5]);
  pen.shape(rrect(x - w * 0.52, y + h * 0.86, x + w * 0.52, y + h, 0.02), R.grip1, 1.2);
}

defKit({ id: 'chimney-pot', group: 'house', w: 1, h: 1, draw: (pen) => chimneyPot(pen, 0, 0.1, 0.36, 0.75) });

/** Snow is light: a lineless gradient with a pillowed top and drips. */
export function snowCap(pen: Pen, x0: number, y0: number, x1: number, y1: number, seed = 1): void {
  const top: number[] = [];
  const n = Math.max(6, Math.round((x1 - x0) / 0.12));
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const e = Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, u))), 0.35);
    top.push(x0 - 0.04 + u * (x1 - x0 + 0.08), y0 + (y1 - y0) * (0.25 + 0.75 * e) + Math.sin(u * 9 + seed) * 0.022 * e);
  }
  const bot: number[] = [];
  for (let i = n; i >= 0; i--) {
    const u = i / n;
    bot.push(x0 - 0.04 + u * (x1 - x0 + 0.08), y0 - Math.max(0, Math.sin(u * (x1 - x0) * 5.3 + seed * 1.7)) * 0.09);
  }
  pen.grad([...top, ...bot], R.snow1, R.snow0, 0, y0 - 0.06, 0, y1);
}

defKit({ id: 'snow-cap', group: 'house', w: 3, h: 0.9, draw: (pen) => snowCap(pen, -1.2, 0.3, 1.2, 0.6) });

/** The rooftop water tower. */
defKit({
  id: 'water-tower',
  group: 'house',
  w: 2.4,
  h: 3.8,
  sample: { w: 1.5, h: 1.6, legs: 1.2 },
  draw(pen, o) {
    const w = o.w;
    pen.line([-w * 0.42, 0.05, w * 0.38, o.legs - 0.05], false, 1.2, SOFT_INK);
    pen.line([w * 0.42, 0.05, -w * 0.38, o.legs - 0.05], false, 1.2, SOFT_INK);
    for (const d of [-0.42, -0.14, 0.14, 0.42]) pen.shape(rect(d * w - 0.035, 0, d * w + 0.035, o.legs), R.wall2, 1, SOFT_INK);
    const y0 = o.legs;
    const y1 = o.legs + o.h;
    const n = 9;
    for (let i = 0; i < n; i++) pen.shape(rect(-w / 2 + (i / n) * w, y0, -w / 2 + ((i + 1) / n) * w, y1), i < 3 ? [R.warm0, R.warm1, 0.6] : i > 6 ? [R.warm0, R.lit2, 0.18] : R.warm0, 0.9);
    for (const f of [0.14, 0.42, 0.7, 0.9]) pen.fill(rect(-w / 2 - 0.025, y0 + o.h * f - 0.018, w / 2 + 0.025, y0 + o.h * f + 0.018), R.ink);
    pen.line(rect(-w / 2, y0, w / 2, y1), true, 1.25);
    const hat = [-w / 2 - 0.13, y1, w / 2 + 0.13, y1, 0, y1 + 0.66];
    pen.shape(hat, R.wall2, 1.1, SOFT_INK);
    for (const k of [-0.6, -0.2, 0.2, 0.6]) pen.line([k * (w / 2 + 0.1), y1, 0, y1 + 0.66], false, 0.8, SOFT_INK);
    pen.line([0, y1 + 0.66, 0, y1 + 0.86], false, 1.2, SOFT_INK);
    pen.fill(circle(0, y1 + 0.9, 0.04, 8), R.red);
  },
});

/** A window box: empty at first, spilling over at the end. */
defKit({
  id: 'window-box',
  group: 'house',
  w: 2.2,
  h: 1.4,
  sample: { x0: -0.7, y0: 0.4, x1: 0.7, y1: 0.68, full: 1 },
  draw(pen, o) {
    const w = o.x1 - o.x0;
    if (o.full > 0.01) {
      const f = Math.min(1, o.full);
      const cx = (o.x0 + o.x1) / 2;
      // the full bush, scaled up out of the soil: it has the same leaves at every size
      pen.push(cx, o.y1, 0, 0.35 + 0.65 * f, f);
      puff(pen, 0, 0.02, w * 0.54, 0.24, { seed: 4, lock: 0.2, sprigs: 0.8, sway: 0.4 });
      pen.pop();
      for (let i = 0; i < 7; i++) {
        const u = (i + 0.5) / 7;
        const r = (0.07 + (i % 3) * 0.022) * Math.max(0, Math.min(1, f * 1.8 - 0.5 - (i % 4) * 0.12));
        if (r > 0.005) rose(pen, o.x0 + u * w, o.y1 + 0.07 + ((i * 7) % 3) * 0.055, r, i % 3 === 1 ? R.bloom1 : R.bloom0, [i % 3 === 1 ? R.bloom1 : R.bloom0, R.snow0, 0.5], i, 0.9);
      }
    }
    for (const x of [o.x0 + 0.2, o.x1 - 0.2]) bracket(pen, x, o.y0, 0.14, 0.24, x < (o.x0 + o.x1) / 2 ? 1 : -1, R.grip0, 1);
    hold(pen, o.x0, o.y0, o.x1, o.y1, R.grip0, R.grip1, 0.05);
    engrave(pen, (o.x0 + o.x1) / 2, (o.y0 + o.y1) / 2 - 0.02, 0.08, 0.9);
    pen.fill(rect(o.x0 + 0.06, o.y1 - 0.005, o.x1 - 0.06, o.y1 + 0.035), R.warm1);
  },
});

/** Ice along an underside: a clear band and a row of icicles, lineless like everything slick. */
export function icicles(pen: Pen, x0: number, y0: number, x1: number, y1: number, seed = 1): void {
  const rnd = rng(seed * 131 + 7);
  const h = y1 - y0;
  // one dark body behind, so the row reads against a pale wall and a dark one
  const run = (drop: number, dx: number, from: number, to: number, k: number) => {
    const low: number[] = [];
    let x = x0;
    while (x < x1 - 0.02) {
      const w = Math.min(x1 - x, 0.1 + rnd() * 0.13);
      const d = drop * (0.35 + rnd() * rnd() * 1.25);
      low.push(x, y0 + h * 0.2, x + w * 0.3, y0 - d * 0.35, x + w * 0.5 + dx, y0 - d, x + w * 0.7, y0 - d * 0.35);
      x += w;
    }
    low.push(x1, y0 + h * 0.2);
    pen.grad([x0, y1, ...low, x1, y1], from, to, 0, y1, 0, y0 - drop * k);
  };
  run(0.4, 0, R.water1, R.metal0, 1);
  run(0.27, 0.01, R.snow1, R.water0, 0.8);
  pen.grad([x0, y1 + 0.02, x0, y1 - h * 0.42, x1, y1 - h * 0.42, x1, y1 + 0.02], R.snow0, R.snow1, 0, y1, 0, y0);
  // a few long lights
  for (let x = x0 + 0.3; x < x1 - 0.2; x += 0.55 + rnd() * 0.7) pen.alpha(0.85).fill([x, y1 - h * 0.5, x + 0.022, y1 - h * 0.5, x + 0.012, y0 - 0.12 - rnd() * 0.1], R.snow0).alpha(1);
}

defKit({ id: 'icicles', group: 'house', w: 3, h: 1, draw: (pen) => icicles(pen, -1.3, 0.6, 1.3, 0.78) });

/** A flower basket on an iron arm. The arm's bar holds; the basket only hangs there. */
export function basketArm(pen: Pen, x0: number, y0: number, x1: number, y1: number): void {
  const cx = (x0 + x1) / 2;
  // only the bar gets the full dark line: nothing else here holds
  const was = pen.ink;
  pen.ink = SOFT_INK;
  // the plate on the wall, and the scroll that carries the bar
  pen.shape(ellipse(cx, y1 + 0.42, 0.1, 0.17, 18), R.wall2, 1, SOFT_INK);
  pen.line(scroll(cx, y1 + 0.4, 0.2, 0.42, -1, 1.2), false, 3.4, SOFT_INK).line(scroll(cx, y1 + 0.4, 0.2, 0.42, -1, 1.2), false, 1.5, R.wall3);
  pen.line([cx, y1 + 0.34, cx, y1], false, 3.4, SOFT_INK).line([cx, y1 + 0.34, cx, y1], false, 1.5, R.wall3);
  for (const d of [-1, 1]) pen.line([cx + d * (x1 - x0) * 0.4, y0, cx + d * 0.2, y0 - 0.26], false, 1);
  const by = y0 - 0.26;
  const bowl = smooth([cx - 0.27, by, cx - 0.21, by - 0.2, cx, by - 0.29, cx + 0.21, by - 0.2, cx + 0.27, by], false, 4);
  pen.fill(bowl, R.warm0).line(bowl, true, 1.2);
  for (const d of [-0.12, 0, 0.12]) pen.line([cx + d * 1.4, by, cx + d * 0.9, by - 0.25 + Math.abs(d) * 0.5], false, 0.8);
  // it spills over
  for (const [dx, len, a] of [[-0.24, 0.42, -1.9], [-0.12, 0.3, -1.65], [0.2, 0.46, -1.2], [0.08, 0.26, -1.45]]) sprig(pen, cx + dx, by + 0.02, len, a, R.vivid0, 3, 2 + dx * 9);
  for (const [dx, dy, r] of [[-0.23, 0.03, 0.125], [0.22, 0.04, 0.13], [0, 0.1, 0.15], [-0.11, 0.0, 0.1], [0.11, -0.01, 0.1]]) bloom(pen, cx + dx, by + dy, r, { n: 5, tones: dx > 0.1 ? BUD : PETAL, rot: dx * 9 });
  pen.ink = was;
  hold(pen, x0, y0, x1, y1);
}

defKit({ id: 'basket-arm', group: 'house', w: 1.6, h: 1.8, draw: (pen) => basketArm(pen, -0.225, 1, 0.225, 1.12) });
