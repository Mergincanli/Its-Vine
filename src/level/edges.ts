// The faces a vine can hold: every side of a fixed solid that is open to the air, cut where
// another solid covers it. The moss grows along these, and the lantern picks them out.

import type { Sim } from '../sim/sim.ts';
import type { Level, Shape } from '../sim/types.ts';

export interface Edge {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  /** Outward normal. */
  nx: number;
  ny: number;
  id: string;
  kit: string;
}

type Side = [number, number, number, number];

function sides(s: Shape): Side[] {
  if (s.t === 'box') {
    const l = s.x - s.w / 2;
    const r = s.x + s.w / 2;
    const b = s.y - s.h / 2;
    const t = s.y + s.h / 2;
    return [
      [l, b, r, b],
      [r, b, r, t],
      [r, t, l, t],
      [l, t, l, b],
    ];
  }
  if (s.t !== 'poly') return [];
  const n = s.pts.length / 2;
  const out: Side[] = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    out.push([s.pts[i * 2], s.pts[i * 2 + 1], s.pts[j * 2], s.pts[j * 2 + 1]]);
  }
  return out;
}

function inside(s: Shape, x: number, y: number): boolean {
  if (s.t === 'box') return Math.abs(x - s.x) < s.w / 2 && Math.abs(y - s.y) < s.h / 2;
  if (s.t !== 'poly') return false;
  let sign = 0;
  const n = s.pts.length / 2;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const c = (s.pts[j * 2] - s.pts[i * 2]) * (y - s.pts[i * 2 + 1]) - (s.pts[j * 2 + 1] - s.pts[i * 2 + 1]) * (x - s.pts[i * 2]);
    if (c === 0) continue;
    if (sign === 0) sign = Math.sign(c);
    else if (Math.sign(c) !== sign) return false;
  }
  return true;
}

export function holdEdges(level: Level): Edge[] {
  const solids = level.pieces.filter((p) => !p.mount).flatMap((p) => p.shapes);
  const out: Edge[] = [];
  for (const p of level.pieces) {
    if (p.tag !== 'grip' || p.mount) continue;
    const soil = p.kit === 'soil';
    for (const s of p.shapes) {
      const all = sides(s);
      const cx = all.reduce((v, q) => v + q[0], 0) / Math.max(1, all.length);
      const cy = all.reduce((v, q) => v + q[1], 0) / Math.max(1, all.length);
      for (const [ax, ay, bx, by] of all) {
        const len = Math.hypot(bx - ax, by - ay);
        if (len < 0.05) continue;
        // the outsides of the earth face nothing
        if (soil && ((ax === bx && (ax < 1 || ax > 9.5)) || (ay === by && ay < -10))) continue;
        let nx = (by - ay) / len;
        let ny = -(bx - ax) / len;
        if (nx * ((ax + bx) / 2 - cx) + ny * ((ay + by) / 2 - cy) < 0) {
          nx = -nx;
          ny = -ny;
        }
        const n = Math.max(1, Math.round(len / 0.08));
        let from = -1;
        for (let i = 0; i <= n; i++) {
          const u = (i + 0.5) / n;
          const x = ax + (bx - ax) * u + nx * 0.03;
          const y = ay + (by - ay) * u + ny * 0.03;
          const open = i < n && !solids.some((q) => q !== s && inside(q, x, y));
          if (open && from < 0) from = i;
          if (!open && from >= 0) {
            const a = from / n;
            const b = i / n;
            if ((b - a) * len > 0.05) out.push({ ax: ax + (bx - ax) * a, ay: ay + (by - ay) * a, bx: ax + (bx - ax) * b, by: ay + (by - ay) * b, nx, ny, id: p.id, kit: p.kit });
            from = -1;
          }
        }
      }
    }
  }
  return out;
}

/** The faces of whatever holds and moves: the wire, the swinging sign, loose stones. Where they are right now. */
export function movingEdges(sim: Sim): Edge[] {
  const out: Edge[] = [];
  const tagOf = new Map(sim.level.ropes.map((r) => [r.id, r]));
  for (const rope of sim.ropes) {
    const rec = tagOf.get(rope.id);
    if (rec?.tag !== 'grip') continue;
    for (const l of rope.links) {
      const c = Math.cos(l.a);
      const s = Math.sin(l.a);
      const up = c >= 0 ? 1 : -1;
      const nx = -s * up;
      const ny = c * up;
      out.push({ ax: l.x - c * l.half + nx * rec.r, ay: l.y - s * l.half + ny * rec.r, bx: l.x + c * l.half + nx * rec.r, by: l.y + s * l.half + ny * rec.r, nx, ny, id: rope.id, kit: rec.kit });
    }
  }
  for (const p of sim.props) {
    if (p.piece.tag !== 'grip') continue;
    const c = Math.cos(p.a);
    const s = Math.sin(p.a);
    for (const shape of p.piece.shapes)
      for (const [ax, ay, bx, by] of sides(shape)) {
        // the shape is given where the level puts it; the body turns about its own origin
        const at = (x: number, y: number): [number, number] => [p.x + (x - p.ox) * c - (y - p.oy) * s, p.y + (x - p.ox) * s + (y - p.oy) * c];
        const a = at(ax, ay);
        const b = at(bx, by);
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        out.push({ ax: a[0], ay: a[1], bx: b[0], by: b[1], nx: (b[1] - a[1]) / l, ny: -(b[0] - a[0]) / l, id: p.piece.id, kit: p.piece.kit });
      }
  }
  return out;
}
