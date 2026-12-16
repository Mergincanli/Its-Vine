// House kit pieces. Solid things carry the line and at most two flat tones; glass and
// light are lineless gradients.
import { scroll, spiral } from '../curl.ts';
import { ROLE as R, type Tone } from '../palette.ts';
import { arc, archRect, circle, move, rect, ribbon, rng, rrect, type Pen } from '../pen.ts';
import { defKit, kit } from './index.ts';

// ---------------------------------------------------------------- light kit: panes

/**
 * A window pane. Lit panes are a vertical cream to orange to red gradient with the pale end
 * at the top or the bottom; variants add curtains, blinds or party guests.
 */
export function pane(pen: Pen, x0: number, y0: number, x1: number, y1: number, o: { v?: string; flip?: boolean; seed?: number } = {}): void {
  const v = o.v ?? 'lit';
  if (v === 'unlit') {
    pen.fill(rect(x0, y0, x1, y1), R.unlit);
    // a faint sky reflection: a lineless gradient
    pen.grad([x0, y1, x1, y1, x1, y1 - (y1 - y0) * 0.45, x0, y1 - (y1 - y0) * 0.2], R.sky1, R.unlit, 0, y1, 0, y1 - (y1 - y0) * 0.45);
    return;
  }
  const ym = (y0 + y1) / 2;
  const top = o.flip ? R.pane2 : R.pane0;
  const bot = o.flip ? R.pane0 : R.pane2;
  pen.grad(rect(x0, ym, x1, y1), R.pane1, top, 0, ym, 0, y1);
  pen.grad(rect(x0, y0, x1, ym), bot, R.pane1, 0, y0, 0, ym);
  const w = x1 - x0;
  const h = y1 - y0;
  const cx = (x0 + x1) / 2;
  if (v === 'curtain') {
    // a pale curtain diamond between two dark curtain triangles
    pen.fill([x0, y1, cx - w * 0.08, y1, x0, y0 + h * 0.25], R.room0);
    pen.fill([x1, y1, cx + w * 0.08, y1, x1, y0 + h * 0.25], R.room0);
    pen.fill([cx, y1 - h * 0.05, cx + w * 0.3, y1 - h * 0.45, cx, y0 + h * 0.12, cx - w * 0.3, y1 - h * 0.45], R.pale);
  } else if (v === 'blinds') {
    const n = Math.max(3, Math.round(h / 0.16));
    for (let i = 0; i < n; i++) {
      const y = y1 - ((i + 0.3) / n) * h * 0.72;
      pen.fill(rect(x0, y - 0.03, x1, y + 0.025), R.room1);
    }
  } else if (v === 'party') {
    const rnd = rng((o.seed ?? 1) * 97 + 5);
    const guests = Math.max(1, Math.round(w / 0.42));
    for (let i = 0; i < guests; i++) {
      const gx = x0 + ((i + 0.5 + (rnd() - 0.5) * 0.4) / guests) * w;
      const gh = h * (0.42 + rnd() * 0.16);
      const gw = Math.min(w / guests, 0.36) * 0.5;
      pen.fill([gx - gw, y0, gx + gw, y0, gx + gw * 0.8, y0 + gh * 0.7, gx - gw * 0.8, y0 + gh * 0.7], R.room0);
      pen.fill(circle(gx, y0 + gh * 0.86, gw * 0.55, 12), R.room0);
      if (rnd() > 0.5) pen.fill(rect(gx + gw * 0.7, y0 + gh * 0.5, gx + gw * 1.5, y0 + gh * 0.56), R.room0);
    }
  } else if (v === 'room') {
    pen.fill(rect(x0, y0, x1, y0 + h * 0.5), R.room0);
    pen.fill(rect(x0 + w * 0.15, y0 + h * 0.56, x0 + w * 0.5, y0 + h * 0.8), R.frame);
    pen.fill(rect(x0 + w * 0.2, y0 + h * 0.6, x0 + w * 0.45, y0 + h * 0.76), R.pale);
  }
}

// ---------------------------------------------------------------- facade

defKit({
  id: 'facade',
  group: 'house',
  w: 3,
  h: 3,
  sample: { w: 2.6, h: 2.8 },
  draw(pen, o) {
    pen.shape(rect(-o.w / 2, 0, o.w / 2, o.h), R.wall1);
    // form from lines: sparse brick courses in the second tone
    const rnd = rng(o.seed ?? 7);
    const rows = Math.round(o.h / 0.26);
    for (let r = 1; r < rows; r++) {
      const y = (r / rows) * o.h;
      let x = -o.w / 2 + rnd() * 0.6;
      while (x < o.w / 2 - 0.3) {
        const len = 0.25 + rnd() * 0.5;
        if (rnd() > 0.55) pen.line([x, y, Math.min(o.w / 2 - 0.05, x + len), y], false, 1, R.wall0);
        x += len + 0.2 + rnd() * 0.8;
      }
    }
  },
});

/** A tall window with thick dark mullions. Origin at the bottom centre of the glass. */
export function windowAt(pen: Pen, w: number, h: number, o: { v?: string; flip?: boolean; seed?: number; arch?: number; bars?: number } = {}): void {
  const x0 = -w / 2;
  const x1 = w / 2;
  const fr = 0.07;
  const archH = o.arch ?? 0;
  const outer = archH > 0 ? archRect(x0 - fr, -fr, x1 + fr, h + fr, archH + fr) : rect(x0 - fr, -fr, x1 + fr, h + fr);
  pen.shape(outer, R.ink);
  if (archH > 0) {
    // glass under an arch: rectangle plus arch segment
    pane(pen, x0, 0, x1, h - archH, o);
    pen.grad(archRect(x0, h - archH, x1, h, archH), o.flip ? R.pane2 : R.pane0, o.flip ? R.pane2 : R.pane0, 0, 0, 0, 1);
    if (o.v === 'unlit') pen.fill(archRect(x0, h - archH, x1, h, archH), R.unlit);
  } else pane(pen, x0, 0, x1, h, o);
  // mullions: one upright, one or two cross bars
  const mw = 0.045;
  pen.fill(rect(-mw, 0, mw, h), R.ink);
  const bars = o.bars ?? 2;
  for (let i = 1; i <= bars; i++) {
    const y = (i / (bars + 1)) * (h - archH);
    pen.fill(rect(x0, y - mw, x1, y + mw), R.ink);
  }
}

defKit({
  id: 'window',
  group: 'house',
  w: 4,
  h: 3,
  draw(pen) {
    const vs = ['lit', 'curtain', 'blinds', 'party', 'unlit'];
    vs.forEach((v, i) => {
      pen.push((i - 2) * 0.78, 0.15);
      windowAt(pen, 0.6, 1.5 + (i % 2) * 0.3, { v, flip: i === 2, seed: i, arch: i === 3 ? 0.3 : 0 });
      pen.pop();
    });
  },
});

defKit({
  id: 'hood-step',
  group: 'house',
  w: 2,
  h: 0.8,
  sample: { w: 1.5 },
  draw(pen, o) {
    const w = o.w;
    pen.shape([-w / 2, 0, w / 2, 0, w / 2 + 0.06, 0.12, -w / 2 - 0.06, 0.12], R.trim0);
    pen.shape([-w / 2 + 0.1, 0.12, w / 2 - 0.1, 0.12, w / 2 - 0.22, 0.3, -w / 2 + 0.22, 0.3], R.trim1);
    pen.shape([-w / 2 + 0.3, 0.3, w / 2 - 0.3, 0.3, w / 2 - 0.42, 0.42, -w / 2 + 0.42, 0.42], R.trim0);
  },
});

defKit({
  id: 'hood-arch',
  group: 'house',
  w: 2,
  h: 1,
  sample: { w: 1.5 },
  draw(pen, o) {
    const w = o.w;
    const outer = arc(0, 0, w / 2 + 0.1, 0, Math.PI, 14, w * 0.36);
    const inner = arc(0, 0, w / 2 - 0.08, Math.PI, 0, 14, w * 0.24);
    pen.shape([...outer, ...inner], R.trim0);
    pen.line(arc(0, 0, w / 2 + 0.01, 0.08, Math.PI - 0.08, 14, w * 0.3));
    pen.shape([-0.09, w * 0.22, 0.09, w * 0.22, 0.12, w * 0.4, -0.12, w * 0.4], R.trim1);
  },
});

defKit({
  id: 'hood-fan',
  group: 'house',
  w: 2,
  h: 1,
  sample: { w: 1.5 },
  draw(pen, o) {
    const w = o.w;
    pen.shape([-w / 2 - 0.06, 0, w / 2 + 0.06, 0, w / 2 + 0.06, 0.1, -w / 2 - 0.06, 0.1], R.trim0);
    pen.shape([-w / 2, 0.1, ...arc(0, 0.1, w / 2, Math.PI, 0, 12, w * 0.32)], R.trim1);
    // a fan of parallel lines
    for (let i = 1; i < 9; i++) {
      const a = (i / 9) * Math.PI;
      pen.line([Math.cos(a) * w * 0.12, 0.1 + Math.sin(a) * w * 0.08, Math.cos(a) * w * 0.47, 0.1 + Math.sin(a) * w * 0.3]);
    }
  },
});

defKit({
  id: 'sill',
  group: 'house',
  w: 2,
  h: 0.6,
  sample: { x0: -0.8, y0: 0.15, x1: 0.8, y1: 0.33 },
  draw(pen, o) {
    pen.shape(rect(o.x0, o.y0, o.x1, o.y1), R.trim1);
    pen.line([o.x0 + 0.04, (o.y0 + o.y1) / 2, o.x1 - 0.04, (o.y0 + o.y1) / 2]);
    // two small corbels under the bar
    for (const x of [o.x0 + 0.14, o.x1 - 0.14]) pen.shape([x - 0.06, o.y0, x + 0.06, o.y0, x + 0.03, o.y0 - 0.1, x - 0.03, o.y0 - 0.1], R.trim0);
  },
});

defKit({
  id: 'cornice',
  group: 'house',
  w: 3.4,
  h: 1.2,
  sample: { x0: -1.5, y0: 0.2, x1: 1.5, y1: 0.9 },
  draw(pen, o) {
    const h = o.y1 - o.y0;
    // a bundle of lines: stacked bands stepping out toward the top
    const bands = 4;
    for (let i = 0; i < bands; i++) {
      const y = o.y0 + (i / bands) * h;
      const out = (i / (bands - 1)) * 0.16;
      pen.shape(rect(o.x0 - out, y, o.x1 + out, y + h / bands), i % 2 ? R.trim1 : R.trim0);
    }
    for (let i = 1; i < 3; i++) pen.line([o.x0, o.y0 + h * (0.12 * i), o.x1, o.y0 + h * (0.12 * i)]);
    // dentils
    const n = Math.round((o.x1 - o.x0) / 0.22);
    for (let i = 0; i < n; i++) {
      const x = o.x0 + ((i + 0.5) / n) * (o.x1 - o.x0);
      pen.shape(rect(x - 0.045, o.y0 + h * 0.52, x + 0.045, o.y0 + h * 0.72), R.trim0);
    }
  },
});

defKit({
  id: 'pilaster',
  group: 'house',
  w: 1,
  h: 3,
  sample: { w: 0.36, h: 2.7 },
  draw(pen, o) {
    const w = o.w;
    pen.shape(rect(-w / 2, 0, w / 2, o.h), R.trim0);
    for (const dx of [-w * 0.2, 0, w * 0.2]) pen.line([dx, 0.2, dx, o.h - 0.2]);
    pen.shape(rect(-w / 2 - 0.05, 0, w / 2 + 0.05, 0.14), R.trim1);
    pen.shape(rect(-w / 2 - 0.05, o.h - 0.14, w / 2 + 0.05, o.h), R.trim1);
  },
});

/** A console bracket with one scroll. Origin at the wall, top corner; `dir` is 1 or -1. */
export function consoleBracket(pen: Pen, w: number, h: number, dir = 1, tone: Tone = R.trim0): void {
  pen.push(0, 0, 0, dir, 1);
  pen.shape([0, 0, w, 0, w, -h * 0.16, w * 0.5, -h * 0.5, w * 0.25, -h, 0, -h], tone);
  const sp = spiral(h * 0.2, h * 0.04, 1.1, Math.PI / 2, -1);
  pen.line(move(sp, w * 0.55, -h * 0.28));
  pen.line([w * 0.05, -h * 0.2, w * 0.05, -h * 0.9]);
  pen.pop();
}

defKit({
  id: 'console',
  group: 'house',
  w: 1.6,
  h: 1.2,
  draw(pen) {
    pen.push(-0.5, 1);
    consoleBracket(pen, 0.5, 0.8, 1);
    pen.pop();
    pen.push(0.5, 1);
    consoleBracket(pen, 0.5, 0.8, -1, R.trim1);
    pen.pop();
  },
});

defKit({
  id: 'stoop',
  group: 'house',
  w: 3.4,
  h: 2.6,
  sample: { steps: 6, w: 2.2, rise: 0.3, run: 0.34 },
  draw(pen, o) {
    // steps rise to the right; each tread is a striped slab
    for (let i = 0; i < o.steps; i++) {
      const x0 = -o.w / 2 + i * o.run;
      const y0 = i * o.rise;
      pen.shape(rect(x0, 0, o.w / 2, y0 + o.rise), i % 2 ? R.wall2 : R.wall1);
      pen.shape(rect(x0 - 0.05, y0 + o.rise - 0.07, o.w / 2, y0 + o.rise), R.trim1);
      pen.line([x0, y0 + o.rise * 0.45, o.w / 2, y0 + o.rise * 0.45]);
    }
  },
});

defKit({
  id: 'door',
  group: 'house',
  w: 2,
  h: 3,
  sample: { w: 1.1, h: 2.3 },
  draw(pen, o) {
    const w = o.w;
    const h = o.h;
    // frame, then the saturated red leaf with panels
    pen.shape(rect(-w / 2 - 0.1, 0, w / 2 + 0.1, h + 0.1), R.trim0);
    pen.shape(rect(-w / 2, 0, w / 2, h), R.red);
    const pw = w * 0.32;
    for (const cx of [-w * 0.22, w * 0.22]) {
      pen.line(rect(cx - pw / 2, h * 0.56, cx + pw / 2, h * 0.9), true);
      pen.line(rect(cx - pw / 2, h * 0.12, cx + pw / 2, h * 0.46), true);
    }
    pen.line([0, 0, 0, h]);
    pen.shape(circle(w * 0.07, h * 0.5, 0.035, 10), R.lit);
  },
});

defKit({
  id: 'fanlight',
  group: 'house',
  w: 2,
  h: 1.1,
  sample: { w: 1.3 },
  draw(pen, o) {
    const r = o.w / 2;
    pen.shape([...arc(0, 0, r + 0.08, 0, Math.PI, 16), -r - 0.08, 0], R.trim0);
    // sunburst: lineless gradient glass with dark ribs
    pen.grad([...arc(0, 0, r, 0, Math.PI, 16)], R.pane1, R.pane0, 0, 0, 0, r);
    for (let i = 1; i < 7; i++) {
      const a = (i / 7) * Math.PI;
      pen.fill(ribbon([Math.cos(a) * r * 0.26, Math.sin(a) * r * 0.26, Math.cos(a) * r, Math.sin(a) * r], 0.035), R.ink);
    }
    pen.fill([...arc(0, 0, r * 0.28, 0, Math.PI, 10)], R.ink);
  },
});

defKit({
  id: 'transom',
  group: 'house',
  w: 2.2,
  h: 0.9,
  sample: { w: 1.6, h: 0.5 },
  draw(pen, o) {
    const w = o.w;
    const h = o.h;
    pen.shape(rect(-w / 2, 0, w / 2, h), R.ink);
    pen.grad(rect(-w / 2 + 0.05, 0.05, w / 2 - 0.05, h - 0.05), R.pane1, R.pane0, 0, 0.05, 0, h - 0.05);
    // scroll iron: mirrored scrolls
    for (const d of [1, -1]) {
      pen.line(scroll(d * 0.04, h * 0.5, d * w * 0.28, h * 0.5, h * 0.26, d, 1.1), false, 1.2);
      pen.line(scroll(d * w * 0.46, h * 0.5, d * w * 0.34, h * 0.5, h * 0.16, -d, 0.9), false, 1.2);
    }
  },
});

// ---------------------------------------------------------------- ironwork

/** Scrolled iron panel between (x0, y0) and (x1, y1): uprights with C-scrolls. */
export function ironPanel(pen: Pen, x0: number, y0: number, x1: number, y1: number, tone: Tone = R.trim0): void {
  const h = y1 - y0;
  const n = Math.max(2, Math.round((x1 - x0) / (h * 0.7)));
  const cw = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const cx = x0 + (i + 0.5) * cw;
    for (const d of [1, -1]) {
      pen.line(scroll(cx, y0 + h * 0.08, cx + d * cw * 0.2, y0 + h * 0.66, h * 0.2, d, 1.05), false, 1.3, tone);
    }
    pen.line([x0 + i * cw, y0, x0 + i * cw, y1], false, 1.3, tone);
  }
  pen.line([x1, y0, x1, y1], false, 1.3, tone);
}

defKit({
  id: 'balcony',
  group: 'house',
  w: 3.4,
  h: 1.6,
  sample: { x0: -1.4, y0: 0.5, x1: 1.4, y1: 0.68, rail: 0.7 },
  draw(pen, o) {
    // the slab is the collider; the railing and the scrolled underside dress it
    const tone = R.trim0;
    pen.shape(rect(o.x0, o.y0, o.x1, o.y1), tone);
    pen.line([o.x0 + 0.03, (o.y0 + o.y1) / 2, o.x1 - 0.03, (o.y0 + o.y1) / 2]);
    ironPanel(pen, o.x0 + 0.06, o.y1, o.x1 - 0.06, o.y1 + o.rail, R.ink);
    pen.shape(rect(o.x0, o.y1 + o.rail, o.x1, o.y1 + o.rail + 0.07), tone);
    // brackets under the slab: scrollwork
    const n = Math.max(2, Math.round((o.x1 - o.x0) / 0.9));
    for (let i = 0; i <= n; i++) {
      const x = o.x0 + 0.1 + (i / n) * (o.x1 - o.x0 - 0.2);
      const d = i < n / 2 ? 1 : -1;
      pen.line(scroll(x, o.y0, x + d * 0.16, o.y0 - 0.24, 0.1, d, 1.1), false, 1.3, R.ink);
    }
  },
});

defKit({
  id: 'fire-escape',
  group: 'house',
  w: 3,
  h: 4.2,
  sample: { x0: -1.1, y0: 0.4, x1: 1.1, y1: 0.52, rail: 0.75, ladder: 2.2, ladderX: 0.6, gap: 0 },
  draw(pen, o) {
    // platform slab (collider), slatted floor lines, plain rail, and a ladder hanging below
    pen.shape(rect(o.x0, o.y0, o.x1, o.y1), R.trim0);
    const n = Math.round((o.x1 - o.x0) / 0.16);
    for (let i = 1; i < n; i++) {
      const x = o.x0 + (i / n) * (o.x1 - o.x0);
      pen.line([x, o.y1, x, o.y1 + o.rail], false, 1, R.ink);
    }
    pen.shape(rect(o.x0, o.y1 + o.rail, o.x1, o.y1 + o.rail + 0.06), R.trim0);
    pen.line([o.x0, o.y1 + o.rail * 0.5, o.x1, o.y1 + o.rail * 0.5], false, 1, R.ink);
    if (o.ladder > 0) ladder(pen, o.ladderX, o.y0 - o.ladder, o.y0, 0.36);
  },
});

/** A ladder between y0 and y1, centred on x. */
export function ladder(pen: Pen, x: number, y0: number, y1: number, w: number): void {
  for (const d of [-1, 1]) pen.fill(rect(x + (d * w) / 2 - 0.025, y0, x + (d * w) / 2 + 0.025, y1), R.ink);
  const n = Math.max(2, Math.round((y1 - y0) / 0.28));
  for (let i = 0; i < n; i++) {
    const y = y0 + ((i + 0.5) / n) * (y1 - y0);
    pen.fill(rect(x - w / 2, y - 0.02, x + w / 2, y + 0.02), R.ink);
  }
}

defKit({
  id: 'awning',
  group: 'house',
  w: 3.2,
  h: 1.4,
  sample: { x0: -1.3, y0: 0.5, x1: 1.3, y1: 0.95, drop: 0.3 },
  draw(pen, o) {
    // a striped canopy sloping toward the street, with a scalloped valance
    const n = Math.max(4, Math.round((o.x1 - o.x0) / 0.3));
    for (let i = 0; i < n; i++) {
      const xa = o.x0 + (i / n) * (o.x1 - o.x0);
      const xb = o.x0 + ((i + 1) / n) * (o.x1 - o.x0);
      const ta = o.x0 + 0.12 + (i / n) * (o.x1 - o.x0 - 0.24);
      const tb = o.x0 + 0.12 + ((i + 1) / n) * (o.x1 - o.x0 - 0.24);
      // the pale stripe is kept below the bloom threshold: only lamps, panes and the lantern glow
      const pale: [number, number, number] = [R.third, R.wall1, 0.38];
      pen.fill([xa, o.y0, xb, o.y0, tb, o.y1, ta, o.y1], i % 2 ? R.red : pale);
      pen.fill([xa, o.y0, xb, o.y0, ...arc((xa + xb) / 2, o.y0, (xb - xa) / 2, 0, -Math.PI, 6, o.drop)], i % 2 ? R.red : pale);
    }
    pen.line([o.x0, o.y0, o.x0 + 0.12, o.y1, o.x1 - 0.12, o.y1, o.x1, o.y0], false);
    const hem: number[] = [];
    for (let i = 0; i < n; i++) {
      const xa = o.x0 + (i / n) * (o.x1 - o.x0);
      const xb = o.x0 + ((i + 1) / n) * (o.x1 - o.x0);
      hem.push(...arc((xa + xb) / 2, o.y0, (xb - xa) / 2, Math.PI, Math.PI * 2, 6, o.drop));
    }
    pen.line(hem, false);
  },
});

defKit({
  id: 'shopfront',
  group: 'house',
  w: 3.4,
  h: 2.6,
  sample: { w: 3, h: 2.2 },
  draw(pen, o) {
    const w = o.w;
    const h = o.h;
    pen.shape(rect(-w / 2, 0, w / 2, h), R.ink);
    pen.shape(rect(-w / 2, 0, w / 2, 0.3), R.trim0);
    // a mullion grid of lit glass
    const cols = 5;
    const rows = 3;
    const gx0 = -w / 2 + 0.1;
    const gy0 = 0.38;
    const cw = (w - 0.2) / cols;
    const ch = (h - 0.5) / rows;
    for (let c = 0; c < cols; c++)
      for (let r = 0; r < rows; r++) {
        pane(pen, gx0 + c * cw + 0.03, gy0 + r * ch + 0.03, gx0 + (c + 1) * cw - 0.03, gy0 + (r + 1) * ch - 0.03, {
          v: r === 0 && c % 2 === 0 ? 'room' : 'lit',
          flip: r === 2,
        });
      }
  },
});

defKit({
  id: 'hanging-sign',
  group: 'house',
  w: 2,
  h: 2,
  sample: { w: 0.9, h: 0.7, arm: 0.9 },
  draw(pen, o) {
    // origin: the pin on the bracket arm. The board hangs below on two links.
    pen.line([-o.arm * 0.5, 0, o.arm * 0.55, 0], false, 1.4);
    pen.line(scroll(-o.arm * 0.5, 0, -o.arm * 0.2, -0.22, 0.12, -1, 1), false, 1.2);
    for (const d of [-1, 1]) pen.line([d * o.w * 0.32, 0, d * o.w * 0.32, -0.2]);
    pen.shape(rrect(-o.w / 2, -0.2 - o.h, o.w / 2, -0.2, 0.08), R.warm1);
    pen.line(rrect(-o.w / 2 + 0.06, -0.14 - o.h, o.w / 2 - 0.06, -0.26, 0.05), true, 1, R.lit);
    // one emblem: a teacup
    const cy = -0.2 - o.h / 2;
    pen.shape([-0.16, cy + 0.08, 0.16, cy + 0.08, 0.11, cy - 0.1, -0.11, cy - 0.1], R.lit);
    pen.line(arc(0.2, cy, 0.07, -1.2, 1.2, 8), false, 1, R.lit);
    pen.line([-0.2, cy - 0.14, 0.2, cy - 0.14], false, 1, R.lit);
  },
});

// ---------------------------------------------------------------- roof

defKit({
  id: 'slates',
  group: 'house',
  w: 3,
  h: 2,
  sample: { x0: -1.3, y0: 0.2, x1: 1.3, y1: 1.7, slope: 0.2 },
  draw(pen, o) {
    // fish-scale slates: rows of half rounds, offset row to row
    const h = o.y1 - o.y0;
    const slope = o.slope ?? 0;
    pen.shape([o.x0, o.y0, o.x1, o.y0, o.x1 - slope, o.y1, o.x0 + slope, o.y1], R.wall1);
    const rows = Math.max(2, Math.round(h / 0.24));
    const rh = h / rows;
    for (let r = 0; r < rows; r++) {
      const y = o.y1 - r * rh;
      const inset = slope * (1 - (r + 0.5) / rows);
      const xa = o.x0 + inset;
      const xb = o.x1 - inset;
      const n = Math.max(2, Math.round((xb - xa) / 0.26));
      const sw = (xb - xa) / n;
      const pts: number[] = [];
      for (let i = 0; i < n; i++) {
        const cx = xa + (i + (r % 2 ? 0.5 : 0)) * sw + sw / 2;
        if (cx + sw / 2 > xb + 0.01) continue;
        if (r % 3 === 1 && i % 2 === 0) pen.fill([cx - sw / 2, y, ...arc(cx, y, sw / 2, Math.PI, Math.PI * 2, 6, rh * 0.95)], R.wall2);
        pts.push(...arc(cx, y, sw / 2, Math.PI, Math.PI * 2, 6, rh * 0.95));
      }
      pen.line(pts, false);
    }
  },
});

defKit({
  id: 'mansard',
  group: 'house',
  w: 4,
  h: 3,
  sample: { w: 3.4, h: 2, dormer: true },
  draw(pen, o) {
    kit(pen, 'slates', 0, 0, { x0: -o.w / 2, y0: 0, x1: o.w / 2, y1: o.h, slope: 0.35 });
    pen.shape(rect(-o.w / 2 + 0.3, o.h, o.w / 2 - 0.3, o.h + 0.12), R.trim0);
    if (o.dormer) kit(pen, 'dormer', 0, 0.25, { w: 0.9, h: 1.3 });
  },
});

defKit({
  id: 'dormer',
  group: 'house',
  w: 2,
  h: 2.4,
  sample: { w: 0.9, h: 1.3, v: 'lit' },
  draw(pen, o) {
    const w = o.w;
    const h = o.h;
    pen.shape(rect(-w / 2 - 0.16, 0, w / 2 + 0.16, h + 0.12), R.trim0);
    pen.shape([-w / 2 - 0.26, h + 0.12, w / 2 + 0.26, h + 0.12, 0, h + 0.62], R.trim1);
    pen.line([-w / 2 - 0.1, h + 0.2, 0, h + 0.5, w / 2 + 0.1, h + 0.2]);
    pen.push(0, 0.1);
    windowAt(pen, w, h - 0.1, { v: o.v, bars: 1 });
    pen.pop();
  },
});

defKit({
  id: 'chimney',
  group: 'house',
  w: 2,
  h: 3,
  sample: { x0: -0.45, y0: 0, x1: 0.45, y1: 1.6, pots: 2 },
  draw(pen, o) {
    const w = o.x1 - o.x0;
    pen.shape(rect(o.x0, o.y0, o.x1, o.y1), R.warm0);
    // brick courses
    const rows = Math.round((o.y1 - o.y0) / 0.2);
    for (let r = 1; r < rows; r++) {
      const y = o.y0 + (r / rows) * (o.y1 - o.y0);
      pen.line([o.x0 + (r % 2 ? 0.05 : w * 0.3), y, o.x1 - (r % 2 ? w * 0.3 : 0.05), y], false, 1, R.warm1);
    }
    pen.shape(rect(o.x0 - 0.07, o.y1, o.x1 + 0.07, o.y1 + 0.14), R.trim1);
    for (let i = 0; i < o.pots; i++) {
      const cx = o.x0 + ((i + 0.5) / o.pots) * w;
      chimneyPot(pen, cx, o.y1 + 0.14, 0.2, 0.46);
    }
  },
});

/** One chimney pot with a rim. Origin at its foot. */
export function chimneyPot(pen: Pen, x: number, y: number, w: number, h: number): void {
  pen.shape([x - w / 2, y, x + w / 2, y, x + w * 0.38, y + h, x - w * 0.38, y + h], R.warm0);
  pen.line([x - w * 0.44, y + h * 0.4, x + w * 0.44, y + h * 0.4]);
  pen.shape(rect(x - w * 0.52, y + h, x + w * 0.52, y + h + 0.07), R.warm1);
}

defKit({
  id: 'chimney-pot',
  group: 'house',
  w: 1,
  h: 1,
  draw(pen) {
    chimneyPot(pen, 0, 0.1, 0.34, 0.6);
  },
});

defKit({
  id: 'snow-cap',
  group: 'house',
  w: 3,
  h: 0.9,
  sample: { x0: -1.2, y0: 0.2, x1: 1.2, y1: 0.42 },
  draw(pen, o) {
    // snow is light: a lineless gradient with a lumpy top and drips
    const n = 18;
    const top: number[] = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      const x = o.x0 + u * (o.x1 - o.x0);
      top.push(x, o.y1 + Math.sin(u * Math.PI) * 0.06 + Math.sin(u * 23) * 0.015);
    }
    const bottom: number[] = [];
    for (let i = n; i >= 0; i--) {
      const u = i / n;
      const x = o.x0 + u * (o.x1 - o.x0);
      bottom.push(x, o.y0 - Math.max(0, Math.sin(u * 17 + 1)) * 0.05);
    }
    pen.grad([...top, ...bottom], R.snow1, R.snow0, 0, o.y0 - 0.05, 0, o.y1 + 0.05);
  },
});

defKit({
  id: 'water-tower',
  group: 'house',
  w: 2.4,
  h: 3.4,
  sample: { w: 1.5, h: 1.5, legs: 1.1 },
  draw(pen, o) {
    const w = o.w;
    // legs with a cross brace
    for (const d of [-1, 1]) pen.shape(rect(d * w * 0.36 - 0.035, 0, d * w * 0.36 + 0.035, o.legs), R.trim0);
    pen.line([-w * 0.36, 0.1, w * 0.36, o.legs - 0.1]);
    pen.line([w * 0.36, 0.1, -w * 0.36, o.legs - 0.1]);
    pen.shape(rect(-w / 2 - 0.05, o.legs, w / 2 + 0.05, o.legs + 0.1), R.trim1);
    // the tank: staves and hoops
    const y0 = o.legs + 0.1;
    pen.shape(rect(-w / 2, y0, w / 2, y0 + o.h), R.warm0);
    for (let i = 1; i < 9; i++) pen.line([-w / 2 + (i / 9) * w, y0, -w / 2 + (i / 9) * w, y0 + o.h], false, 1, R.warm1);
    for (const f of [0.2, 0.55, 0.85]) pen.fill(rect(-w / 2 - 0.02, y0 + o.h * f - 0.02, w / 2 + 0.02, y0 + o.h * f + 0.02), R.ink);
    pen.shape([-w / 2 - 0.1, y0 + o.h, w / 2 + 0.1, y0 + o.h, 0, y0 + o.h + 0.55], R.trim0);
    pen.line([0, y0 + o.h + 0.55, 0, y0 + o.h + 0.7]);
  },
});

defKit({
  id: 'downpipe',
  group: 'house',
  w: 1,
  h: 3,
  sample: { x0: -0.09, y0: 0, x1: 0.09, y1: 2.8 },
  draw(pen, o) {
    pen.shape(rect(o.x0, o.y0, o.x1, o.y1), R.trim0);
    const n = Math.max(1, Math.round((o.y1 - o.y0) / 1.1));
    for (let i = 0; i <= n; i++) {
      const y = o.y0 + (i / n) * (o.y1 - o.y0 - 0.1) + 0.02;
      pen.shape(rect(o.x0 - 0.035, y, o.x1 + 0.035, y + 0.07), R.trim1);
    }
  },
});

defKit({
  id: 'gutter',
  group: 'house',
  w: 3,
  h: 0.8,
  sample: { x0: -1.3, y0: 0.3, x1: 1.3, y1: 0.46 },
  draw(pen, o) {
    pen.shape([o.x0, o.y1, o.x1, o.y1, o.x1 - 0.05, o.y0, o.x0 + 0.05, o.y0], R.trim0);
    pen.line([o.x0, o.y1 - 0.045, o.x1, o.y1 - 0.045]);
  },
});

defKit({
  id: 'handrail',
  group: 'house',
  w: 3,
  h: 1.6,
  sample: { ax: -1.2, ay: 0.3, bx: 1.2, by: 1.2, r: 0.07 },
  draw(pen, o) {
    // brass is slick: a lineless gradient bar
    const dx = o.bx - o.ax;
    const dy = o.by - o.ay;
    const d = Math.hypot(dx, dy) || 1;
    const nx = (-dy / d) * o.r;
    const ny = (dx / d) * o.r;
    pen.grad([o.ax - nx, o.ay - ny, o.bx - nx, o.by - ny, o.bx + nx, o.by + ny, o.ax + nx, o.ay + ny], R.metal0, R.metal1, o.ax - nx, o.ay - ny, o.ax + nx, o.ay + ny);
    pen.grad(circle(o.ax, o.ay, o.r * 1.25, 12), R.metal0, R.metal1, o.ax, o.ay - o.r, o.ax, o.ay + o.r);
    pen.grad(circle(o.bx, o.by, o.r * 1.25, 12), R.metal0, R.metal1, o.bx, o.by - o.r, o.bx, o.by + o.r);
  },
});

defKit({
  id: 'bay-roof',
  group: 'house',
  w: 3,
  h: 1.4,
  sample: { pts: [-1.2, 0.2, 1.2, 0.2, 0.8, 0.9, -0.8, 0.9] },
  draw(pen, o) {
    // a glass roof: lineless gradient panes; thin pale glazing bars, also lineless
    const p = o.pts as number[];
    pen.grad(p, R.metal0, R.metal1, 0, p[1], 0, p[5]);
    const n = 5;
    for (let i = 1; i < n; i++) {
      const u = i / n;
      const bx = p[0] + (p[2] - p[0]) * u;
      const tx = p[6] + (p[4] - p[6]) * u;
      pen.fill(ribbon([bx, p[1], tx, p[5]], 0.03), R.metal1);
    }
  },
});

defKit({
  id: 'railing-post',
  group: 'house',
  w: 1,
  h: 2,
  sample: { x0: -0.1, y0: 0, x1: 0.1, y1: 1.5 },
  draw(pen, o) {
    const cx = (o.x0 + o.x1) / 2;
    pen.shape(rect(o.x0, o.y0, o.x1, o.y1), R.trim0);
    pen.line([cx, o.y0 + 0.08, cx, o.y1 - 0.08]);
    pen.shape(rect(o.x0 - 0.05, o.y0, o.x1 + 0.05, o.y0 + 0.1), R.trim1);
    pen.shape(circle(cx, o.y1 + 0.1, 0.12, 14), R.trim1);
    pen.line(move(spiral(0.08, 0.02, 0.9, 0), cx, o.y1 + 0.1));
  },
});

defKit({
  id: 'window-box',
  group: 'house',
  w: 2.2,
  h: 1.2,
  sample: { x0: -0.7, y0: 0.3, x1: 0.7, y1: 0.58 },
  draw(pen, o) {
    // an empty box: dark soil, nothing growing. The finale fills it.
    pen.shape([o.x0, o.y1, o.x1, o.y1, o.x1 - 0.06, o.y0, o.x0 + 0.06, o.y0], R.trim0);
    pen.line([o.x0 + 0.03, (o.y0 + o.y1) / 2, o.x1 - 0.03, (o.y0 + o.y1) / 2]);
    pen.fill([o.x0 + 0.05, o.y1, o.x1 - 0.05, o.y1, o.x1 - 0.12, o.y1 + 0.05, o.x0 + 0.12, o.y1 + 0.05], R.soil0);
    for (const x of [o.x0 + 0.16, o.x1 - 0.16]) pen.shape([x - 0.05, o.y0, x + 0.05, o.y0, x, o.y0 - 0.14], R.trim1);
  },
});

/** Flat, hard-edged lighter shapes on the wall around a light: an arch or a circle. */
export function facadeGlow(pen: Pen, x: number, y: number, w: number, h: number, shape: 'arch' | 'circle' = 'arch'): void {
  if (shape === 'circle') pen.fill(circle(x, y, w / 2, 28), R.glow);
  else pen.fill(archRect(x - w / 2, y, x + w / 2, y + h, w / 2, 14), R.glow);
}

defKit({
  id: 'facade-glow',
  group: 'light',
  w: 2.4,
  h: 2.4,
  draw(pen) {
    pen.fill(rect(-1.1, 0, 1.1, 2.2), R.wall1);
    facadeGlow(pen, -0.45, 0.2, 0.9, 1.7);
    facadeGlow(pen, 0.6, 1.3, 0.8, 0, 'circle');
    pen.push(-0.45, 0.45);
    windowAt(pen, 0.45, 1, { v: 'lit' });
    pen.pop();
  },
});
