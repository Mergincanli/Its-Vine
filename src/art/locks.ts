// Foliage as scrollwork. The unit is a LOCK: a sweeping tapered tress whose tip curls over
// into a hook, with hairlines that follow its flow. Locks fan out of a PUFF like tiles, the
// outer ones first, so every puff keeps a curling silhouette. Puffs stack into a MASS that is
// light where the light falls and dark underneath.
//
// The same lock draws leaves, hedges, clouds, smoke, roots, hems and tails: one curl everywhere.

import { ROLE as R, type Tone } from './palette.ts';
import { edges, noise2, rng, type Pen, type Pts } from './pen.ts';

export interface LockShape {
  /** S-bend of the body, -1..1. */
  bend: number;
  /** Turns the tip makes, 0.4 (a wave crest) to 1.2 (a full scroll). */
  curl: number;
  /** Widest point as a fraction of the length. */
  fat: number;
}

interface LockGeo {
  left: Pts;
  right: Pts;
  hairs: Pts[];
  /** Where the hook sits, for things that hang on it. */
  tip: [number, number];
}

const cache = new Map<string, LockGeo>();
const Q = (v: number, k: number) => Math.round(v * k) / k;

/** Unit lock: base at the origin, body rising along +y to height 1, hook curling clockwise. */
export function lockGeo(s: LockShape, hairs: number, fine = 0): LockGeo {
  const bend = Q(s.bend, 5);
  const curl = Q(s.curl, 6);
  const fat = Q(s.fat, 16);
  const key = `${bend}|${curl}|${fat}|${hairs}|${fine}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const n = 15 + Math.round(curl * 9) + fine * 9;
  const u0 = 0.42;
  const c: number[] = [0, 0];
  let x = 0;
  let y = 0;
  for (let i = 1; i <= n; i++) {
    const u = (i - 0.5) / n;
    const v = Math.max(0, (u - u0) / (1 - u0));
    // an S: lean one way, then sweep over the other way into the hook
    const lean = bend * (0.95 - 1.5 * u);
    const h = Math.PI / 2 + lean - curl * Math.PI * 2 * Math.pow(v, 1.55);
    const ds = (1 / n) * (1 - 0.74 * Math.pow(v, 1.1));
    x += Math.cos(h) * ds;
    y += Math.sin(h) * ds;
    c.push(x, y);
  }
  let top = 0;
  for (let i = 1; i < c.length; i += 2) top = Math.max(top, c[i]);
  for (let i = 0; i < c.length; i++) c[i] /= top;
  const width = (u: number) => {
    const r = Math.min(1, u / 0.44);
    const rise = 0.06 + 0.94 * Math.pow(Math.sin((r * Math.PI) / 2), 1.25);
    return fat * rise * Math.pow(1 - u, 0.62) * 1.32;
  };
  const e = edges(c, width);
  const lines: Pts[] = [];
  for (let k = 0; k < hairs; k++) {
    const f = hairs === 1 ? 0.1 : -0.62 + (1.24 * k) / (hairs - 1);
    const g = edges(c, (u) => width(u) * Math.abs(f));
    const side = f < 0 ? g.right : g.left;
    // hairs start and stop at different places, so they read as drawn and not as offset
    const a = Math.round((0.06 + 0.1 * ((k * 0.618) % 1)) * n);
    const b = Math.round((0.74 + 0.2 * ((k * 0.382 + 0.3) % 1)) * n);
    const cut = side.slice(a * 2, (b + 1) * 2);
    // hairs are gentle curves until the hook: every other point is enough in the body
    const thin: number[] = [];
    for (let i = 0; i < cut.length / 2; i++) if (i % 2 === 0 || i > (cut.length / 2) * 0.62 || i === cut.length / 2 - 1) thin.push(cut[i * 2], cut[i * 2 + 1]);
    lines.push(thin);
  }
  const geo = { left: e.left, right: e.right, hairs: lines, tip: [c[c.length - 2], c[c.length - 1]] as [number, number] };
  cache.set(key, geo);
  return geo;
}

export interface LockOpts extends Partial<LockShape> {
  hairs?: number;
  lineless?: boolean;
  w?: number;
  /** Tone of the hairlines; default is the ink pulled halfway to the fill. */
  hair?: Tone;
}

const HAIR_MIX = 0.42;
/** A line that belongs to a fill: the ink pulled toward that fill's tone. */
export function softInk(tone: Tone, t = HAIR_MIX): Tone {
  return [R.ink, typeof tone === 'number' ? tone : tone[0], t];
}

/** Draw one lock from (x, y), pointing along `dir` (radians), curling clockwise when hand is 1. */
export function drawLock(pen: Pen, x: number, y: number, len: number, dir: number, hand: number, tone: Tone, o: LockOpts = {}): void {
  const g = lockGeo({ bend: o.bend ?? 0.4, curl: o.curl ?? 0.75, fat: o.fat ?? 0.42 }, o.lineless ? 0 : (o.hairs ?? 3), len * pen.scale() > 0.62 ? 1 : 0);
  pen.push(x, y, dir - Math.PI / 2, len * hand, len);
  pen.strip(g.left, g.right, tone);
  if (!o.lineless) {
    const hair = o.hair ?? softInk(tone);
    for (const h of g.hairs) pen.line(h, false, 0.8, hair);
    pen.line([...g.left, ...rev(g.right)], false, o.w ?? 1);
  }
  pen.pop();
}

function rev(p: Pts): Pts {
  const out: number[] = [];
  for (let i = p.length - 2; i >= 0; i -= 2) out.push(p[i], p[i + 1]);
  return out;
}

/** A slim leaf with a centre vein. Origin at its foot, pointing along `dir`. */
export function leaf(pen: Pen, x: number, y: number, len: number, dir: number, tone: Tone, fat = 0.36, w = 1, vein = true): void {
  const n = len * pen.scale() < 0.3 ? 5 : 7;
  const l: number[] = [];
  const r: number[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const wd = Math.sin(Math.PI * Math.pow(u, 0.78)) * fat * 0.5;
    const bow = Math.sin(u * Math.PI) * 0.06;
    l.push(-wd + bow, u);
    r.push(wd + bow, u);
  }
  pen.push(x, y, dir - Math.PI / 2, len);
  pen.strip(l, r, tone);
  if (vein) pen.line([0.01, 0.06, 0.05, 0.5, 0.02, 0.86], false, 0.8, softInk(tone, 0.3));
  pen.line([...l, ...rev(r)], false, w);
  pen.pop();
}

/** A twig carrying small leaves in pairs: the loose ends that break a silhouette. */
export function sprig(pen: Pen, x: number, y: number, len: number, dir: number, tone: Tone, pairs = 3, seed = 1, w = 1): void {
  const rnd = rng(seed * 7919 + 13);
  const bend = (rnd() - 0.5) * 0.9;
  const pts: number[] = [x, y];
  let a = dir;
  let px = x;
  let py = y;
  const steps = pairs * 2 + 1;
  for (let i = 0; i < steps; i++) {
    a += bend / steps;
    px += (Math.cos(a) * len) / steps;
    py += (Math.sin(a) * len) / steps;
    pts.push(px, py);
  }
  pen.line(pts, false, w);
  const ll = len * 0.34;
  for (let i = 0; i < pairs; i++) {
    const k = 2 + i * 2;
    const lx = pts[k * 2 - 2];
    const ly = pts[k * 2 - 1];
    const s = 1 - i * 0.12;
    leaf(pen, lx, ly, ll * s, dir + 0.75 + rnd() * 0.3, tone, 0.42, w, len > 0.5);
    leaf(pen, lx, ly, ll * s, dir - 0.75 - rnd() * 0.3, tone, 0.42, w, len > 0.5);
  }
  leaf(pen, px, py, ll, a, tone, 0.42, w, len > 0.5);
}

export interface PuffOpts {
  seed: number;
  /** Length of an outer lock. */
  lock?: number;
  /** Tones from dark (underneath) to light (toward the light). */
  tones?: Tone[];
  base?: Tone;
  /** Direction the light comes from, radians. */
  light?: number;
  sway?: number;
  lit?: boolean;
  part?: boolean;
  lineless?: boolean;
  hairs?: number;
  /** Shift every tone toward dark (negative) or light (positive), in tone steps. */
  shade?: number;
  /** Opening of the fan either side of `aim`, radians (PI = all round). */
  spread?: number;
  /** Direction the puff grows in. */
  aim?: number;
  /** Small loose leaves at the edge, 0..1. */
  sprigs?: number;
  curl?: number;
  fat?: number;
}

/** One billow of locks. */
export function puff(pen: Pen, cx: number, cy: number, rx: number, ry: number, o: PuffOpts): void {
  const rnd = rng(o.seed * 104729 + 7);
  const tones = o.tones ?? [R.leaf0, R.leaf1, R.leaf2, R.leaf3];
  const base = o.base ?? tones[0];
  const m = Math.min(rx, ry);
  const L = o.lock ?? m * 0.72;
  const light = o.light ?? 1.9;
  const aim = o.aim ?? Math.PI / 2;
  const spread = o.spread ?? Math.PI * 0.86;
  const lx = Math.cos(light);
  const ly = Math.sin(light);
  const sway = o.sway ?? 0;
  const wasLines = pen.lines;
  if (o.lineless) pen.lines = false;

  // the root the locks fan out of sits low in the puff
  const ox = cx - Math.cos(aim) * rx * 0.42;
  const oy = cy - Math.sin(aim) * ry * 0.42;

  // base: a lumpy dark body behind the locks
  const lumps = 9;
  for (let i = 0; i < lumps; i++) {
    const a = (i / lumps) * Math.PI * 2;
    const k = 0.42;
    const px = cx + Math.cos(a) * rx * (1 - k - 0.12);
    const py = cy + Math.sin(a) * ry * (1 - k - 0.12);
    const c: number[] = [];
    for (let j = 0; j < 12; j++) c.push(px + Math.cos((j / 12) * Math.PI * 2) * rx * k, py + Math.sin((j / 12) * Math.PI * 2) * ry * k);
    pen.fill(c, base);
  }
  pen.fill([cx - rx * 0.6, cy - ry * 0.5, cx + rx * 0.6, cy - ry * 0.5, cx + rx * 0.6, cy + ry * 0.5, cx - rx * 0.6, cy + ry * 0.5], base);

  // sprigs first, behind the locks
  const nSprig = Math.round((o.sprigs ?? 0.4) * 7);
  for (let i = 0; i < nSprig; i++) {
    const a = aim + (rnd() - 0.5) * 2 * spread;
    const ex = cx + Math.cos(a) * rx * 0.86;
    const ey = cy + Math.sin(a) * ry * 0.86;
    if (sway || o.lit) pen.anim(ex, ey, sway, rnd(), o.lit ? 1 : 0, 0);
    sprig(pen, ex, ey, L * (0.55 + rnd() * 0.35), a + (rnd() - 0.5) * 0.7, tones[1 + Math.floor(rnd() * (tones.length - 1))], 2, Math.floor(rnd() * 9999));
  }

  // Leaves are counted by how many fit, so a wide bush of tiny leaves would need millions of
  // them. The largest in the game has 32 a ring, 3 rings and 20 below: nothing passes twice that.
  const rings = Math.min(6, Math.max(2, Math.round(m / (L * 0.5))));
  for (let k = 0; k < rings; k++) {
    const rho = 1 - k / rings;
    const len = L * (0.8 + 0.36 * rho);
    const arcLen = spread * 2 * ((rx + ry) / 2) * Math.max(0.3, rho);
    const count = Math.min(64, Math.max(3, Math.round(arcLen / (len * 0.36))));
    const off = rnd() * 0.5;
    // draw from the far ends toward the middle, so the crown overlaps the sides
    const order: number[] = [];
    for (let i = 0; i < count; i++) order.push(i);
    order.sort((p, q) => Math.abs(q - (count - 1) / 2) - Math.abs(p - (count - 1) / 2));
    for (const i of order) {
      const f = (i + 0.5 + (off - 0.25) * 0.6) / count;
      const phi = aim + (0.5 - f) * 2 * spread + (rnd() - 0.5) * 0.16;
      // tip of the lock lies on this ring; its foot sits back toward the root
      const tx = cx + Math.cos(phi) * rx * rho * 1.04;
      const ty = cy + Math.sin(phi) * ry * rho * 1.04;
      const toRoot = Math.atan2(ty - oy, tx - ox);
      const side = Math.sin(aim - phi) >= 0 ? 1 : -1; // which side of the crown
      const hand = rnd() < 0.86 ? side : -side;
      const dir = toRoot + hand * (0.38 + rnd() * 0.34);
      // the foot never reaches past the root, or it would poke out underneath
      const l = Math.min(len * (0.84 + rnd() * 0.36), Math.hypot(tx - ox, ty - oy) + L * 0.3);
      const bx = tx - Math.cos(dir) * l * 0.9;
      const by = ty - Math.sin(dir) * l * 0.9;
      // light: facing the light and near the crown is pale, underneath is dark
      const nx = (tx - cx) / rx;
      const ny = (ty - cy) / ry;
      const lum = 0.5 + 0.42 * (nx * lx + ny * ly) + (noise2(tx * 1.7 + 11, ty * 1.7 + 5, o.seed) - 0.5) * 0.5;
      const ti = Math.max(0, Math.min(tones.length - 1, Math.floor(lum * tones.length + (o.shade ?? 0))));
      if (sway || o.lit || o.part) pen.anim(bx, by, sway, rnd(), o.lit ? 1 : 0, o.part ? 1 : 0);
      drawLock(pen, bx, by, l, dir, hand, tones[ti], {
        bend: 0.35 + rnd() * 0.6,
        curl: (o.curl ?? 0.85) + (rnd() - 0.45) * 0.5,
        fat: (o.fat ?? 0.34) * (0.8 + rnd() * 0.45),
        hairs: o.hairs ?? (l > 0.62 ? 4 : l > 0.36 ? 3 : 2),
        lineless: o.lineless,
      });
    }
  }
  // a skirt of dark locks hangs under the crown and hides every foot
  const back = aim + Math.PI;
  const ax = -Math.sin(aim);
  const ay = Math.cos(aim);
  const skirt = Math.min(40, Math.max(5, Math.round((rx * 1.3) / (L * 0.24))));
  for (let q = 0; q < skirt; q++) {
    const i = q % 2 ? skirt - 1 - (q >> 1) : q >> 1;
    const f = (i + (rnd() - 0.5) * 0.7) / (skirt - 1) - 0.5;
    const side = f < 0 ? -1 : 1;
    const dir = back + f * 1.5 + (rnd() - 0.5) * 0.7;
    const lift = ry * (0.16 + rnd() * 0.16 - Math.abs(f) * 0.12);
    const sx = ox + ax * -f * rx * 1.25 + Math.cos(aim) * lift;
    const sy = oy + ay * -f * rx * 1.25 + Math.sin(aim) * lift;
    const l = L * (0.5 + rnd() * 0.42);
    const ti = Math.max(0, Math.min(tones.length - 1, Math.floor(rnd() * 1.5 + 0.25 + (o.shade ?? 0) * 0.5)));
    if (sway || o.lit || o.part) pen.anim(sx, sy, sway, rnd(), o.lit ? 1 : 0, o.part ? 1 : 0);
    drawLock(pen, sx, sy, l, dir, rnd() < 0.8 ? side : -side, tones[ti], { bend: 0.3 + rnd() * 0.5, curl: 0.7 + rnd() * 0.5, fat: 0.36 + rnd() * 0.12, hairs: o.hairs ?? 2, lineless: o.lineless });
  }
  pen.still();
  pen.lines = wasLines;
}

export interface MassOpts extends PuffOpts {
  /** Radius of one puff. */
  size: number;
  /** Keep a puff only where this says so. */
  keep?: (x: number, y: number) => boolean;
  /** Vertical squash of the puffs. */
  flat?: number;
}

/** A crown of puffs filling an ellipse: far and high ones first, near and low ones last. */
export function mass(pen: Pen, cx: number, cy: number, w: number, h: number, o: MassOpts): void {
  const rnd = rng(o.seed * 31337 + 3);
  const pts: { x: number; y: number; r: number }[] = [];
  const s = o.size;
  const tries = Math.round(((w * h) / (s * s)) * 26) + 30;
  for (let i = 0; i < tries; i++) {
    const a = rnd() * Math.PI * 2;
    const q = Math.sqrt(rnd());
    const x = cx + Math.cos(a) * q * Math.max(0, w / 2 - s * 0.72);
    const y = cy + Math.sin(a) * q * Math.max(0, h / 2 - s * 0.6);
    const r = s * (0.78 + rnd() * 0.45);
    if (o.keep && !o.keep(x, y)) continue;
    let ok = true;
    for (const p of pts) {
      if (Math.hypot(p.x - x, (p.y - y) * 1.15) < (p.r + r) * 0.52) {
        ok = false;
        break;
      }
    }
    if (ok) pts.push({ x, y, r });
  }
  pts.sort((a, b) => b.y - a.y + (rnd() - 0.5) * s * 0.7);
  const top = cy + h / 2;
  pts.forEach((p, i) => {
    const v = (top - p.y) / h; // 0 at the crown, 1 underneath
    puff(pen, p.x, p.y, p.r, p.r * (o.flat ?? 0.82), { ...o, seed: o.seed * 71 + i, lock: o.lock ?? s * 0.74, shade: (o.shade ?? 0) + 0.55 - v * 1.5 });
  });
}

/** Ivy: small overlapping leaves and little locks along a path, thickest in the middle. */
export function ivy(pen: Pen, path: Pts, width: number, o: PuffOpts): void {
  const rnd = rng(o.seed * 613 + 1);
  const tones = o.tones ?? [R.leaf1, R.leaf2, R.leaf3];
  const n = path.length / 2;
  pen.line(path, false, 1.4);
  let total = 0;
  for (let i = 1; i < n; i++) total += Math.hypot(path[i * 2] - path[i * 2 - 2], path[i * 2 + 1] - path[i * 2 - 1]);
  const count = Math.round((total * width) / 0.022);
  for (let k = 0; k < count; k++) {
    const u = rnd() * (n - 1);
    const i = Math.min(n - 2, Math.floor(u));
    const f = u - i;
    const env = Math.sin(Math.PI * Math.min(1, Math.max(0.12, u / (n - 1)))) * 0.7 + 0.3;
    const x = path[i * 2] + (path[i * 2 + 2] - path[i * 2]) * f + (rnd() - 0.5) * width * env;
    const y = path[i * 2 + 1] + (path[i * 2 + 3] - path[i * 2 + 1]) * f + (rnd() - 0.5) * width * env;
    const tone = tones[Math.min(tones.length - 1, Math.floor(rnd() * tones.length))];
    if (o.sway || o.lit) pen.anim(x, y, o.sway ?? 0, rnd(), o.lit ? 1 : 0, o.part ? 1 : 0);
    if (rnd() < 0.2) drawLock(pen, x, y, 0.26 + rnd() * 0.12, rnd() * 6.28, rnd() < 0.5 ? 1 : -1, tone, { hairs: 1, curl: 0.8, fat: 0.5 });
    else leaf(pen, x, y, 0.17 + rnd() * 0.11, -Math.PI / 2 + (rnd() - 0.5) * 2.4, tone, 0.62, 1, false);
  }
  pen.still();
}
