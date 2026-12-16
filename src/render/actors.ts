// Everything that moves, drawn fresh each frame into dynamic meshes: the vine, its dried
// trail, loose and swinging things, ropes, insects, the lantern, and the weather.

import { drawCurl, drawRose, spiral } from '../art/curl.ts';
import { drawLance } from '../art/foliage.ts';
import { ROLE as R, type Tone } from '../art/palette.ts';
import { circle, ellipse, move, rect, ribbon, rrect, type Pen } from '../art/pen.ts';
import { ladybird, moth as drawMoth, stagBeetle } from '../art/kit/life.ts';
import { sparkle } from '../art/kit/light.ts';
import { bulb } from '../art/kit/street.ts';
import { flagstone } from '../art/kit/under.ts';
import { G } from '../level/house.ts';
import type { Sim, Seg } from '../sim/sim.ts';

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const TAU = Math.PI * 2;

function lerpAngle(a: number, b: number, t: number): number {
  let d = b - a;
  d -= TAU * Math.round(d / TAU);
  return a + d * t;
}

export interface VineLook {
  /** 0..1 interpolation between the previous and current physics step. */
  alpha: number;
  time: number;
  /** World position of the lantern. */
  lx: number;
  ly: number;
  /** Lights that brighten leaves: x, y, radius. */
  lights: { x: number; y: number; r: number }[];
  /** Time of the last drink, for the pulse of light from tip to tail (seconds ago, or -1). */
  drinkAge: number;
  /** Seconds since each segment id was born: for the pop and the unfurl. */
  age: (seg: Seg) => number;
}

/** The vine: stem, leaves, bud and rootlets. Drawn with a line 1.5 times the normal width. */
export function drawVine(pen: Pen, sim: Sim, look: VineLook): void {
  const segs = sim.segs;
  const n = segs.length;
  if (n === 0) return;
  const h = sim.cfg.segLen / 2;
  const a = look.alpha;
  const xs: number[] = [];
  const ys: number[] = [];
  const as: number[] = [];
  for (const s of segs) {
    xs.push(lerp(s.px, s.x, a));
    ys.push(lerp(s.py, s.y, a));
    as.push(lerpAngle(s.pa, s.a, a));
  }
  // The newest segment pops in with a small overshoot.
  const tipAge = look.age(segs[n - 1]);
  const pop = tipAge < 0.22 ? 1 + 0.35 * Math.sin((tipAge / 0.22) * Math.PI) * (1 - tipAge / 0.22) - (1 - Math.min(1, tipAge / 0.1)) : 1;

  // Rootlets first: small curls reaching to the surface.
  for (let i = 0; i < n; i++) {
    const r = segs[i].root;
    if (!r) continue;
    const d = Math.atan2(r.qy - ys[i], r.qx - xs[i]);
    const grown = Math.min(1, (sim.tick - r.born) / 9);
    pen.line([xs[i], ys[i], lerp(xs[i], r.qx, grown), lerp(ys[i], r.qy, grown)], false, 1.2, r.deep ? R.fig1 : R.stem1);
    if (grown >= 1) pen.line(move(spiral(0.07, 0.015, 0.85, d + Math.PI, i % 2 ? 1 : -1, 8), r.qx - Math.cos(d + Math.PI) * 0.07, r.qy - Math.sin(d + Math.PI) * 0.07), false, 1.2, r.deep ? R.fig1 : R.stem1);
  }

  // The three segments next to wither turn to autumn rust: the only warning.
  const warn = sim.spare === 0 && sim.lantern.grow ? 3 : 0;

  // Leaves: a curl and a lance leaf alternate on every second segment.
  for (let i = 0; i < n; i++) {
    const s = segs[i];
    if (s.id % 2 !== 0) continue;
    const age = look.age(s);
    if (age < 0.3) continue;
    const u = Math.min(1, (age - 0.3) / 0.25);
    const open = u < 1 ? u * (1 + 0.4 * Math.sin(u * Math.PI)) : 1;
    let tone: Tone = R.fig0;
    let near = 0;
    for (const l of look.lights) if (Math.hypot(xs[i] - l.x, ys[i] - l.y) < l.r) near = 1;
    if (near) tone = R.fig1;
    if (i < warn) tone = R.red;
    // the pulse of light after a drink runs from tip to tail
    if (look.drinkAge >= 0) {
      const front = n - 1 - look.drinkAge * 40;
      if (Math.abs(i - front) < 2.5) tone = R.lamp0;
    }
    const side = (s.id >> 1) % 2 ? 1 : -1;
    const nx = -Math.sin(as[i]) * side;
    const ny = Math.cos(as[i]) * side;
    const bx = xs[i] + nx * 0.07;
    const by = ys[i] + ny * 0.07;
    pen.anim(bx, by, 0.55, (s.id * 0.137) % 1);
    if ((s.id >> 2) % 2) drawCurl(pen, bx + nx * 0.15 * open, by + ny * 0.15 * open, 0.17 * open, as[i] + side * 0.5 - Math.PI / 2, side, tone, { inner: 1, w: 1.5, turns: 0.9 });
    else drawLance(pen, bx, by, 0.34 * open, as[i] - Math.PI / 2 + side * 1.1, tone, 0.12 * open, 1.5);
  }
  pen.still();

  // The stem: a flat fill with the line on both sides, thicker and darker with age.
  const pts: number[] = [xs[0] - Math.cos(as[0]) * h, ys[0] - Math.sin(as[0]) * h];
  for (let i = 0; i < n; i++) {
    const k = i === n - 1 ? h * (2 * Math.max(0.05, pop) - 1) : h;
    pts.push(xs[i] + Math.cos(as[i]) * k, ys[i] + Math.sin(as[i]) * k);
  }
  const wid = (u: number) => {
    const i = Math.min(n - 1, Math.floor(u * n));
    const old = Math.min(1, look.age(segs[i]) / 2.5);
    return 0.085 + 0.055 * old;
  };
  const rib = ribbon(pts, wid);
  // old wood toward the tail, young green toward the tip: two flat tones, split where the wood ends
  let split = 0;
  for (let i = 0; i < n; i++) if (look.age(segs[i]) > 1.5) split = i + 1;
  if (split > 0 && split < n) {
    const m = pts.length / 2;
    const left = rib.slice(0, m * 2);
    const right = rib.slice(m * 2);
    const k = split + 1;
    const oldPoly = [...left.slice(0, k * 2), ...right.slice((m - k) * 2)];
    const newPoly = [...left.slice((k - 1) * 2), ...right.slice(0, (m - k + 1) * 2)];
    pen.fill(oldPoly, R.stem1);
    pen.fill(newPoly, R.stem0);
  } else pen.fill(rib, split >= n ? R.stem1 : R.stem0);
  const m = pts.length / 2;
  pen.line(rib.slice(0, m * 2), false, 1.5);
  pen.line(rib.slice(m * 2), false, 1.5);

  // The tip: a bud drawn as a tight spiral that leans toward the lantern.
  const tx = pts[pts.length - 2];
  const ty = pts[pts.length - 1];
  const lean = Math.atan2(look.ly - ty, look.lx - tx);
  const ta = lerpAngle(as[n - 1], lean, 0.45);
  const bs = 0.12 * Math.max(0.3, pop) * (sim.nibbled ? 0.7 : 1);
  drawCurl(pen, tx + Math.cos(ta) * bs * 0.8, ty + Math.sin(ta) * bs * 0.8, bs, ta - Math.PI / 2 + 0.6, 1, look.drinkAge >= 0 && look.drinkAge < 0.25 ? R.lamp0 : R.fig1, { inner: 1, turns: 1.2, head: 0.66, w: 1.5 });
}

export interface TrailLook {
  time: number;
  /** Finale bloom front: y above which the trail has bloomed, or null. */
  bloomY: number | null;
  bloomAge: number;
}

/** Withered segments stay on the wall as a dried stem, tone on tone. In the finale they bloom. */
export function drawTrail(pen: Pen, sim: Sim, look: TrailLook): void {
  const d = sim.dried;
  for (let i = 0; i < d.length; i++) {
    const s = d[i];
    const fresh = Math.min(1, (sim.tick - s.tick) / 30);
    pen.line([s.ax, s.ay, s.bx, s.by], false, 1.6 - 0.4 * fresh, R.dried);
    const cx = (s.ax + s.bx) / 2;
    const cy = (s.ay + s.by) / 2;
    const ang = Math.atan2(s.by - s.ay, s.bx - s.ax);
    const side = (s.id >> 1) % 2 ? 1 : -1;
    const bloomed = look.bloomY !== null && cy >= look.bloomY;
    if (bloomed) {
      // curled leaves first, then spiral roses and small blue flowers
      const t = Math.min(1, Math.max(0, (cy - (look.bloomY as number)) / 2.2));
      if (s.id % 2 === 0) {
        pen.anim(cx, cy, 0.5, (s.id * 0.31) % 1);
        drawCurl(pen, cx - Math.sin(ang) * side * 0.2, cy + Math.cos(ang) * side * 0.2, 0.2 * Math.min(1, t * 3), ang + side * 0.5 - Math.PI / 2, side, R.fig0, { inner: 1 });
      }
      if (t > 0.35 && s.id % 3 === 0) drawRose(pen, cx + Math.sin(ang) * side * 0.2, cy - Math.cos(ang) * side * 0.2, 0.19 * Math.min(1, (t - 0.35) * 3), R.bloom0, R.third, s.id);
      if (t > 0.5 && s.id % 7 === 3) {
        const fx = cx + Math.sin(ang) * side * 0.26;
        const fy = cy - Math.cos(ang) * side * 0.26;
        const fs = 0.06 * Math.min(1, (t - 0.5) * 3);
        for (let k = 0; k < 5; k++) pen.fill(circle(fx + Math.cos((k / 5) * TAU) * fs, fy + Math.sin((k / 5) * TAU) * fs, fs * 0.7, 6), R.bloom1);
        pen.fill(circle(fx, fy, fs * 0.5, 6), R.lit);
      }
    } else if (s.id % 4 === 0) {
      // a dry leaf, drawn in the wall's own tones
      const nx = -Math.sin(ang) * side;
      const ny = Math.cos(ang) * side;
      pen.line([cx, cy, cx + nx * 0.16 + Math.cos(ang) * 0.08, cy + ny * 0.16 + Math.sin(ang) * 0.08, cx + nx * 0.22, cy + ny * 0.22], false, 1, R.dried);
    }
  }
  pen.still();
}

/** Loose and swinging pieces, ropes, and water. */
export function drawProps(pen: Pen, sim: Sim, alpha: number, time: number, waterGlow: (id: string) => number): void {
  for (const p of sim.props) {
    const x = lerp(p.px, p.x, alpha);
    const y = lerp(p.py, p.y, alpha);
    const a = lerpAngle(p.pa, p.a, alpha);
    pen.push(x, y, a);
    if (p.piece.kit === 'flagstone') flagstone(pen, -0.25, -0.15, 0.25, 0.15, p.piece.id.length, R.wall3);
    else if (p.piece.kit === 'hanging-sign') {
      // origin is the pin: two links, then the board with its emblem
      const w = G.sign.x1 - G.sign.x0;
      const top = G.sign.y1 - G.sign.hy;
      const bot = G.sign.y0 - G.sign.hy;
      for (const d of [-1, 1]) pen.line([d * w * 0.3, 0, d * w * 0.3, top]);
      pen.shape(rrect(-w / 2, bot, w / 2, top, 0.08), R.warm1);
      pen.line(rrect(-w / 2 + 0.06, bot + 0.06, w / 2 - 0.06, top - 0.06, 0.05), true, 1, R.lit);
      const cy = (top + bot) / 2;
      pen.shape([-0.16, cy + 0.1, 0.16, cy + 0.1, 0.11, cy - 0.08, -0.11, cy - 0.08], R.lit);
      pen.line([-0.2, cy - 0.13, 0.2, cy - 0.13], false, 1, R.lit);
    }
    pen.pop();
  }
  // the sign's bracket on the wall
  pen.line([G.sign.hx - 0.5, G.sign.hy, G.sign.hx + 0.42, G.sign.hy], false, 1.5);
  pen.fill(circle(G.sign.hx, G.sign.hy, 0.04, 8), R.ink);

  // ropes: the red wire, and strings of lights
  for (const rope of sim.ropes) {
    const pts: number[] = [];
    const links = rope.links;
    for (let i = 0; i < links.length; i++) {
      const l = links[i];
      const x = lerp(l.px, l.x, alpha);
      const y = lerp(l.py, l.y, alpha);
      const a = lerpAngle(l.pa, l.a, alpha);
      if (i === 0) pts.push(x - Math.cos(a) * l.half, y - Math.sin(a) * l.half);
      pts.push(x + Math.cos(a) * l.half, y + Math.sin(a) * l.half);
    }
    if (rope.id === 'wire') pen.line(pts, false, 2.4, R.red);
    else {
      pen.line(pts, false, 1.3);
      for (let i = 4; i < pts.length - 2; i += 4) bulb(pen, pts[i], pts[i + 1], 1.1);
    }
  }

  // water: a lineless glow that fades once drunk
  for (const w of sim.level.waters) {
    const g = waterGlow(w.id);
    const pulse = 1 + 0.08 * Math.sin(time * 2.2 + w.x);
    if (w.kit === 'puddle') {
      pen.fill(ellipse(w.x, 0.03, 0.62, 0.07, 18), [R.water1, R.ground1, 1 - 0.75 * g]);
      pen.alpha(0.6 * g).fill(ellipse(w.x - 0.1, 0.035, 0.36, 0.035, 12), R.water0).alpha(1);
      pen.fill(ellipse(w.x + 0.12, 0.045, 0.22 * g, 0.018, 8), R.white);
    } else {
      pen.alpha(0.2 + 0.8 * g);
      pen.radial(w.x, w.y, w.r * 0.62 * pulse, R.water0, R.water1, w.r * 0.5 * pulse);
      pen.alpha(1);
    }
    if (w.kit === 'drip' || w.kit === 'leak') {
      // drops falling from the source
      for (let k = 0; k < 3; k++) {
        const t = (time * 0.9 + k / 3) % 1;
        const dy = w.y - 0.15 - t * t * 1.3;
        pen.alpha(g * (1 - t)).fill([w.x, dy + 0.07, w.x + 0.03, dy, w.x, dy - 0.035, w.x - 0.03, dy], R.water0).alpha(1);
      }
    }
  }
}

/** Beetles, moths, and the birds on the wire. */
export function drawInsects(pen: Pen, sim: Sim, alpha: number, time: number): void {
  const ins = sim.insects;
  for (const b of ins.beetles) {
    const x = lerp(b.px, b.x, alpha);
    const y = lerp(b.py, b.y, alpha);
    const jaws = b.state === 'jaws' ? 1 - b.timer / 42 : 0;
    pen.push(x, y + 0.02, 0, b.hx >= 0 ? 1 : -1, 1);
    stagBeetle(pen, 0.62, jaws, b.state === 'jaws' ? 1 : 0, b.state === 'walk' ? time * 2.2 : 0);
    pen.pop();
  }
  for (const m of ins.moths) {
    const x = lerp(m.px, m.x, alpha);
    const y = lerp(m.py, m.y, alpha);
    const flap = m.state === 'landed' ? 0.85 : 0.5 + 0.5 * Math.sin(time * 26 + m.phase);
    pen.push(x, y, Math.atan2(m.vy, m.vx) * 0.25);
    drawMoth(pen, 0.34, flap);
    pen.pop();
  }
  for (const b of ins.birds) {
    let x = b.x;
    let y = b.y + 0.06;
    let wing = 0;
    if (b.gone) {
      const t = b.t / 60;
      if (t > 4) continue;
      x += t * 2.2 * (b.link % 2 ? 1 : -1);
      y += t * 2.6 + Math.sin(t * 9) * 0.1;
      wing = Math.sin(t * 24);
    }
    pen.shape([x - 0.16, y + 0.02, x - 0.02, y + 0.14, x + 0.1, y + 0.13, x + 0.13, y + 0.05, x + 0.02, y, x - 0.08, y], R.far2);
    pen.shape(circle(x + 0.11, y + 0.17, 0.05, 8), R.far2);
    pen.fill([x + 0.15, y + 0.18, x + 0.23, y + 0.16, x + 0.15, y + 0.14], R.lit);
    if (b.gone) pen.shape([x - 0.04, y + 0.1, x - 0.2, y + 0.1 + wing * 0.22, x + 0.06, y + 0.12], R.third);
  }
}

/** The lantern: a radial core with a four-point sparkle and a ring of leaf ticks. */
export function drawLantern(pen: Pen, x: number, y: number, bright: number, spare: number, max: number, time: number): void {
  const r = 0.11 + 0.05 * bright;
  pen.radial(x, y, r * 2.1, R.lamp1, R.lamp1, r * 2.1, 14);
  pen.radial(x, y, r, R.lamp0, R.lamp1);
  sparkle(pen, x, y, 0.3 + 0.16 * bright + 0.03 * Math.sin(time * 5), R.lamp0, 0.09);
  // one small leaf tick for each segment that can still grow before the tail starts to wither
  const ring = 0.46;
  for (let i = 0; i < spare; i++) {
    const a = Math.PI / 2 - (i / Math.max(12, max)) * TAU;
    const cx = x + Math.cos(a) * ring;
    const cy = y + Math.sin(a) * ring;
    const g = 0.052;
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    pen.fill([cx - ux * g, cy - uy * g, cx - uy * g * 0.5, cy + ux * g * 0.5, cx + ux * g * 1.3, cy + uy * g * 1.3, cx + uy * g * 0.5, cy - ux * g * 0.5], R.fig1);
  }
}

/** A ladybird riding a leaf of the vine. */
export function drawLadybird(pen: Pen, sim: Sim, alpha: number): void {
  const n = sim.segs.length;
  if (n < 8) return;
  const s = sim.segs[Math.max(0, n - 7)];
  const x = lerp(s.px, s.x, alpha);
  const y = lerp(s.py, s.y, alpha);
  pen.push(x - Math.sin(s.a) * 0.1, y + Math.cos(s.a) * 0.1, s.a);
  ladybird(pen, 0, 0, 0.055);
  pen.pop();
}

export type WeatherKind = 'none' | 'rain' | 'slant' | 'wind' | 'fireflies' | 'snow' | 'sun';

/** Weather, drawn over everything in stage space (origin at the centre of the 12 by 15 frame). */
export function drawWeather(pen: Pen, kind: WeatherKind, amount: number, time: number): void {
  if (amount <= 0.01 || kind === 'none') return;
  const hash = (i: number, k: number) => {
    const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  if (kind === 'rain' || kind === 'slant') {
    // still rain: long broken vertical streaks; wind-driven rain: short dashes at about 70 degrees
    const slant = kind === 'slant';
    const count = Math.round((slant ? 150 : 110) * amount);
    for (let i = 0; i < count; i++) {
      const size = i % 3;
      const speed = (slant ? 15 : 12) + size * 4 + hash(i, 1) * 3;
      const len = slant ? 0.22 + size * 0.1 : 0.7 + size * 0.5 + hash(i, 2) * 0.5;
      const span = 17;
      const fall = (time * speed + hash(i, 3) * span) % span;
      const y = 8.5 - fall;
      let x = (hash(i, 4) - 0.5) * 13.5;
      const dx = slant ? -len * 0.36 : 0;
      if (slant) x += fall * 0.36 - 3;
      const w = 0.008 + size * 0.004;
      pen.alpha(0.35 + size * 0.2);
      pen.fill([x, y, x + w, y, x + w + dx, y - len, x + dx, y - len], R.white);
      if (!slant && size === 2) pen.fill([x, y - len - 0.12, x + w, y - len - 0.12, x + w, y - len - 0.4, x, y - len - 0.4], R.white);
    }
    pen.alpha(1);
  } else if (kind === 'snow') {
    const count = Math.round(70 * amount);
    for (let i = 0; i < count; i++) {
      const size = i % 3;
      const span = 17;
      const fall = (time * (0.9 + size * 0.5) + hash(i, 3) * span) % span;
      const y = 8.5 - fall;
      const x = (hash(i, 4) - 0.5) * 13 + Math.sin(time * 0.8 + i) * 0.35;
      const r = 0.022 + size * 0.014;
      pen.alpha(0.22).fill(circle(x, y, r * 2.6, 10), R.white);
      pen.alpha(0.95).fill(circle(x, y, r, 8), R.white);
    }
    pen.alpha(1);
  } else if (kind === 'wind') {
    // crescent leaves drifting on a slant, and thin wavy ribbons of mist
    const count = Math.round(26 * amount);
    for (let i = 0; i < count; i++) {
      const span = 16;
      const t = (time * (2.2 + hash(i, 1) * 1.6) + hash(i, 2) * span) % span;
      const x = -8 + t;
      const y = (hash(i, 3) - 0.5) * 15 - t * 0.18 + Math.sin(time * 2 + i) * 0.25;
      const a = time * (1.5 + hash(i, 5)) + i;
      const s = 0.09 + hash(i, 6) * 0.06;
      const cx = Math.cos(a);
      const sy = Math.sin(a);
      pen.fill([x - cx * s, y - sy * s, x - sy * s * 0.5, y + cx * s * 0.5, x + cx * s, y + sy * s, x - sy * s * 0.15, y + cx * s * 0.15], i % 4 === 0 ? R.red : R.fig0);
    }
    for (let k = 0; k < 4; k++) {
      const y0 = -5.5 + k * 3.4 + Math.sin(time * 0.3 + k) * 0.5;
      const top: number[] = [];
      const bot: number[] = [];
      for (let i = 0; i <= 26; i++) {
        const x = -6.6 + i * 0.52;
        const y = y0 + Math.sin(i * 0.55 + time * 0.7 + k * 2) * 0.16;
        const th = 0.05 + 0.05 * Math.sin((i / 26) * Math.PI);
        top.push(x, y + th);
        bot.unshift(y - th);
        bot.unshift(x);
      }
      pen.alpha(0.16 * amount).fill([...top, ...bot], R.cloud);
    }
    pen.alpha(1);
  } else if (kind === 'fireflies') {
    const count = Math.round(22 * amount);
    for (let i = 0; i < count; i++) {
      const x = (hash(i, 1) - 0.5) * 12 + Math.sin(time * (0.3 + hash(i, 2) * 0.3) + i) * 0.8;
      const y = (hash(i, 3) - 0.5) * 14 + Math.cos(time * (0.25 + hash(i, 4) * 0.3) + i * 2) * 0.7;
      const glow = 0.5 + 0.5 * Math.sin(time * (1.2 + hash(i, 5)) + i * 3);
      pen.alpha(0.25 * glow).fill(circle(x, y, 0.11, 10), R.lit);
      pen.alpha(glow).fill(circle(x, y, 0.035, 8), R.lamp0);
    }
    pen.alpha(1);
  } else if (kind === 'sun') {
    // diagonal orange shafts from the upper right, and a few sparkles
    for (let i = 0; i < 6; i++) {
      const x = -4 + i * 2.3 + Math.sin(time * 0.15 + i) * 0.2;
      const w = 0.5 + (i % 3) * 0.3;
      pen.alpha(0.1 * amount).fill([x + 7, 7.6, x + 7 + w, 7.6, x + w - 3.4, -7.6, x - 3.4, -7.6], R.halo);
    }
    for (let i = 0; i < 10; i++) {
      const tw = 0.5 + 0.5 * Math.sin(time * 1.7 + i * 2.1);
      pen.alpha(amount * tw);
      sparkle(pen, (hash(i, 1) - 0.5) * 11, (hash(i, 2) - 0.5) * 14, 0.08 + hash(i, 3) * 0.1, R.white);
    }
    pen.alpha(1);
  }
}

export { rect };
