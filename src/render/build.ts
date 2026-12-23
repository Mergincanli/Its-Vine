// Turns a Pen's display list into one indexed mesh. Triangles keep the list's order, so
// painter's order inside a mesh is the order things were drawn.

import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Sphere, Vector3 } from 'three';
import { Earcut } from 'three/src/extras/Earcut.js';
import { OP_GRAD, OP_LINE, OP_RADIAL, OP_STRIP, type Op } from '../art/pen.ts';

export class MeshBuilder {
  private pos = new Float32Array(4096 * 3);
  private nrm = new Float32Array(4096 * 2);
  private role = new Uint8Array(4096 * 4);
  private piv = new Float32Array(4096 * 2);
  private anim = new Uint8Array(4096 * 4);
  private idx = new Uint32Array(8192 * 3);
  private nv = 0;
  private ni = 0;
  private cap = 4096;
  private icap = 8192 * 3;
  geometry: BufferGeometry | null = null;
  private dynamic: boolean;
  private builtCap = 0;
  private builtIcap = 0;

  constructor(dynamic = false) {
    this.dynamic = dynamic;
  }

  get verts(): number {
    return this.nv;
  }

  get tris(): number {
    return this.ni / 3;
  }

  reset(): this {
    this.nv = 0;
    this.ni = 0;
    return this;
  }

  private growV(need: number): void {
    if (this.nv + need <= this.cap) return;
    let c = this.cap;
    while (this.nv + need > c) c *= 2;
    const g = <T extends Float32Array | Uint8Array>(old: T, size: number): T => {
      const n = new (old.constructor as new (n: number) => T)(c * size);
      n.set(old.subarray(0, this.nv * size));
      return n;
    };
    this.pos = g(this.pos, 3);
    this.nrm = g(this.nrm, 2);
    this.role = g(this.role, 4);
    this.piv = g(this.piv, 2);
    this.anim = g(this.anim, 4);
    this.cap = c;
  }

  private growI(need: number): void {
    if (this.ni + need <= this.icap) return;
    let c = this.icap;
    while (this.ni + need > c) c *= 2;
    const n = new Uint32Array(c);
    n.set(this.idx.subarray(0, this.ni));
    this.idx = n;
    this.icap = c;
  }

  private vert(x: number, y: number, nx: number, ny: number, a: number, b: number, t: number, w: number, o: Op, alpha = o.alpha): number {
    const i = this.nv++;
    this.pos[i * 3] = x;
    this.pos[i * 3 + 1] = y;
    this.pos[i * 3 + 2] = 0;
    this.nrm[i * 2] = nx;
    this.nrm[i * 2 + 1] = ny;
    this.role[i * 4] = a;
    this.role[i * 4 + 1] = b;
    this.role[i * 4 + 2] = t;
    this.role[i * 4 + 3] = w;
    this.piv[i * 2] = o.px;
    this.piv[i * 2 + 1] = o.py;
    this.anim[i * 4] = Math.round(Math.min(1, o.sway) * 255);
    this.anim[i * 4 + 1] = Math.round(o.phase * 255) & 255;
    this.anim[i * 4 + 2] = (o.lit ? 1 : 0) + 2 * o.part;
    this.anim[i * 4 + 3] = Math.round(alpha * 255);
    return i;
  }

  add(ops: Op[]): this {
    for (const op of ops) {
      const o = this.dynamic ? op : slim(op);
      if (o.k === OP_LINE) this.line(o);
      else if (o.k === OP_RADIAL) this.radial(o);
      else if (o.k === OP_STRIP) this.strip(o);
      else this.fill(o);
    }
    return this;
  }

  private fill(o: Op): void {
    const p = o.pts;
    const n = p.length / 2;
    if (n < 3) return;
    this.growV(n);
    const base = this.nv;
    const t0 = Math.round(o.t * 255);
    if (o.k === OP_GRAD && o.g) {
      const [ax, ay, bx, by] = o.g;
      const dx = bx - ax;
      const dy = by - ay;
      const dd = dx * dx + dy * dy || 1;
      for (let i = 0; i < n; i++) {
        const x = p[i * 2];
        const y = p[i * 2 + 1];
        const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / dd));
        this.vert(x, y, 0, 0, o.a, o.b, Math.round(t * 255), 0, o, o.alpha + (o.alpha2 - o.alpha) * t);
      }
    } else {
      for (let i = 0; i < n; i++) this.vert(p[i * 2], p[i * 2 + 1], 0, 0, o.a, o.b, t0, 0, o);
    }
    if (n === 3) {
      this.growI(3);
      this.idx[this.ni++] = base;
      this.idx[this.ni++] = base + 1;
      this.idx[this.ni++] = base + 2;
      return;
    }
    const tri = Earcut.triangulate(p, undefined, 2);
    this.growI(tri.length);
    for (let i = 0; i < tri.length; i++) this.idx[this.ni++] = base + tri[i];
  }

  /** A ribbon as quads between its two edges. */
  private strip(o: Op): void {
    const p = o.pts;
    const n = p.length / 4;
    this.growV(n * 2);
    this.growI((n - 1) * 6);
    const base = this.nv;
    const t0 = Math.round(o.t * 255);
    for (let i = 0; i < n * 2; i++) this.vert(p[i * 2], p[i * 2 + 1], 0, 0, o.a, o.b, t0, 0, o);
    for (let i = 0; i < n - 1; i++) {
      const l = base + i;
      const r = base + n + i;
      this.idx[this.ni++] = l;
      this.idx[this.ni++] = r;
      this.idx[this.ni++] = l + 1;
      this.idx[this.ni++] = r;
      this.idx[this.ni++] = r + 1;
      this.idx[this.ni++] = l + 1;
    }
  }

  /** A fan from a centre vertex (role a) to the rim (role b). */
  private radial(o: Op): void {
    const p = o.pts;
    const n = p.length / 2 - 1;
    if (n < 3) return;
    this.growV(n + 1);
    this.growI(n * 3);
    const base = this.nv;
    this.vert(p[0], p[1], 0, 0, o.a, o.b, 0, 0, o);
    for (let i = 1; i <= n; i++) this.vert(p[i * 2], p[i * 2 + 1], 0, 0, o.a, o.b, 255, 0, o, o.alpha2);
    for (let i = 0; i < n; i++) {
      this.idx[this.ni++] = base;
      this.idx[this.ni++] = base + 1 + i;
      this.idx[this.ni++] = base + 1 + ((i + 1) % n);
    }
  }

  private line(o: Op): void {
    // Drop repeated points.
    const src = o.pts;
    const p: number[] = [];
    for (let i = 0; i < src.length; i += 2) {
      const m = p.length;
      if (m >= 2 && Math.abs(src[i] - p[m - 2]) < 1e-5 && Math.abs(src[i + 1] - p[m - 1]) < 1e-5) continue;
      p.push(src[i], src[i + 1]);
    }
    let n = p.length / 2;
    let closed = o.closed;
    if (closed && n > 2 && Math.abs(p[0] - p[n * 2 - 2]) < 1e-5 && Math.abs(p[1] - p[n * 2 - 1]) < 1e-5) {
      p.length -= 2;
      n--;
    }
    if (n < 2) return;
    if (n === 2) closed = false;
    this.growV(n * 2);
    const code = Math.max(1, Math.min(127, Math.round(o.w * 64)));
    const t0 = Math.round(o.t * 255);
    const base = this.nv;
    for (let i = 0; i < n; i++) {
      const ip = closed ? (i + n - 1) % n : Math.max(0, i - 1);
      const inx = closed ? (i + 1) % n : Math.min(n - 1, i + 1);
      const x = p[i * 2];
      const y = p[i * 2 + 1];
      let ax = x - p[ip * 2];
      let ay = y - p[ip * 2 + 1];
      let bx = p[inx * 2] - x;
      let by = p[inx * 2 + 1] - y;
      let al = Math.hypot(ax, ay);
      let bl = Math.hypot(bx, by);
      if (al < 1e-9) {
        ax = bx;
        ay = by;
        al = bl;
      }
      if (bl < 1e-9) {
        bx = ax;
        by = ay;
        bl = al;
      }
      ax /= al;
      ay /= al;
      bx /= bl;
      by /= bl;
      // Miter normal, limited so sharp corners do not spike.
      let mx = -(ay + by);
      let my = ax + bx;
      const ml = Math.hypot(mx, my);
      if (ml < 1e-6) {
        mx = -ay;
        my = ax;
      } else {
        mx /= ml;
        my /= ml;
      }
      const cosHalf = Math.max(0.42, mx * -ay + my * ax);
      mx /= cosHalf;
      my /= cosHalf;
      this.vert(x, y, mx, my, o.a, o.b, t0, code, o);
      this.vert(x, y, -mx, -my, o.a, o.b, t0, code + 128, o);
    }
    const segs = closed ? n : n - 1;
    this.growI(segs * 6);
    for (let i = 0; i < segs; i++) {
      const a = base + i * 2;
      const b = base + ((i + 1) % n) * 2;
      this.idx[this.ni++] = a;
      this.idx[this.ni++] = a + 1;
      this.idx[this.ni++] = b;
      this.idx[this.ni++] = a + 1;
      this.idx[this.ni++] = b + 1;
      this.idx[this.ni++] = b;
    }
  }

  /** Make (or refresh) the geometry. Static builders call this once; dynamic ones every frame. */
  build(): BufferGeometry {
    if (!this.dynamic) {
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(this.pos.slice(0, this.nv * 3), 3));
      g.setAttribute('aN', new BufferAttribute(this.nrm.slice(0, this.nv * 2), 2));
      g.setAttribute('aRole', new BufferAttribute(this.role.slice(0, this.nv * 4), 4));
      g.setAttribute('aPivot', new BufferAttribute(this.piv.slice(0, this.nv * 2), 2));
      g.setAttribute('aAnim', new BufferAttribute(this.anim.slice(0, this.nv * 4), 4));
      g.setIndex(new BufferAttribute(this.idx.slice(0, this.ni), 1));
      g.computeBoundingSphere();
      this.geometry = g;
      return g;
    }
    let g = this.geometry;
    if (!g || this.builtCap !== this.cap || this.builtIcap !== this.icap) {
      g?.dispose();
      g = new BufferGeometry();
      const mk = (arr: Float32Array | Uint8Array, size: number) => {
        const a = new BufferAttribute(arr, size);
        a.setUsage(DynamicDrawUsage);
        return a;
      };
      g.setAttribute('position', mk(this.pos, 3));
      g.setAttribute('aN', mk(this.nrm, 2));
      g.setAttribute('aRole', mk(this.role, 4));
      g.setAttribute('aPivot', mk(this.piv, 2));
      g.setAttribute('aAnim', mk(this.anim, 4));
      const ia = new BufferAttribute(this.idx, 1);
      ia.setUsage(DynamicDrawUsage);
      g.setIndex(ia);
      // Dynamic things are always near the camera: never cull them.
      g.boundingSphere = new Sphere(new Vector3(0, 0, 0), 1e6);
      this.geometry = g;
      this.builtCap = this.cap;
      this.builtIcap = this.icap;
    }
    for (const name of ['position', 'aN', 'aRole', 'aPivot', 'aAnim']) {
      const a = g.getAttribute(name) as BufferAttribute;
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.nv * a.itemSize);
      a.needsUpdate = true;
    }
    const ia = g.getIndex() as BufferAttribute;
    ia.clearUpdateRanges();
    ia.addUpdateRange(0, this.ni);
    ia.needsUpdate = true;
    g.setDrawRange(0, this.ni);
    return g;
  }
}

/** Furthest a point may be from the line that replaces it, in units: a fifth of a pixel at 1080p. */
const SLACK = 0.0028;

/** Which points of one or two parallel paths are needed to stay within the slack. */
function needed(paths: number[][], n: number): number[] {
  const keep = [0];
  let from = 0;
  for (let i = 2; i < n; i++) {
    let ok = i - from < 9;
    for (const p of paths) {
      if (!ok) break;
      const ax = p[from * 2];
      const ay = p[from * 2 + 1];
      const dx = p[i * 2] - ax;
      const dy = p[i * 2 + 1] - ay;
      const len = Math.hypot(dx, dy);
      for (let k = from + 1; k < i && ok; k++) {
        const qx = p[k * 2] - ax;
        const qy = p[k * 2 + 1] - ay;
        const along = len > 1e-9 ? (qx * dx + qy * dy) / len : 0;
        ok = along >= 0 && along <= len && Math.abs(qx * dy - qy * dx) <= SLACK * len;
      }
    }
    if (!ok) {
      keep.push(i - 1);
      from = i - 1;
    }
  }
  keep.push(n - 1);
  return keep;
}

/** The same shape with the points nobody could see taken out. */
function slim(o: Op): Op {
  const half = o.k === OP_STRIP;
  const n = o.pts.length / (half ? 4 : 2);
  if (n < 5 || o.k === OP_RADIAL) return o;
  const paths = half ? [o.pts.slice(0, n * 2), o.pts.slice(n * 2)] : [o.pts];
  const keep = needed(paths, n);
  if (keep.length === n || (!half && o.k !== OP_LINE && keep.length < 3)) return o;
  return { ...o, pts: paths.flatMap((p) => keep.flatMap((i) => [p[i * 2], p[i * 2 + 1]])) };
}

/** Build a static geometry from a display list. */
export function buildStatic(ops: Op[]): BufferGeometry {
  return new MeshBuilder(false).add(ops).build();
}
