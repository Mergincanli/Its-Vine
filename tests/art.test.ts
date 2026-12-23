// What looks holdable is holdable: the art is checked against the colliders it stands for.
import { describe, expect, it } from 'vitest';
import { KEYS, ROLE, ROLE_COUNT } from '../src/art/palette.ts';
import { OP_GRAD, OP_LINE, OP_RADIAL, Pen } from '../src/art/pen.ts';
import { KIT } from '../src/art/kit/index.ts';
import { drawPiece } from '../src/level/dress.ts';
import { houseLevel } from '../src/level/house.ts';
import type { Piece } from '../src/sim/types.ts';

function box(p: Piece) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  const add = (x: number, y: number) => {
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  };
  for (const s of p.shapes) {
    if (s.t === 'box') {
      add(s.x - s.w / 2, s.y - s.h / 2);
      add(s.x + s.w / 2, s.y + s.h / 2);
    } else if (s.t === 'poly') for (let i = 0; i < s.pts.length; i += 2) add(s.pts[i], s.pts[i + 1]);
    else if (s.t === 'cap') {
      add(Math.min(s.ax, s.bx), Math.min(s.ay, s.by));
      add(Math.max(s.ax, s.bx), Math.max(s.ay, s.by));
    }
  }
  return { x0, y0, x1, y1 };
}

const DRAWN_ELSEWHERE = new Set(['soil', 'pavement', 'street', 'flagstone', 'hanging-sign', 'window-box']);
const pieces = houseLevel().pieces.filter((p) => !p.mount && !DRAWN_ELSEWHERE.has(p.kit));

describe('solids', () => {
  for (const p of pieces) {
    it(`${p.id}: the drawing covers its collider`, () => {
      const pen = new Pen();
      drawPiece(pen, p);
      const c = box(p);
      let x0 = Infinity;
      let y0 = Infinity;
      let x1 = -Infinity;
      let y1 = -Infinity;
      for (const o of pen.ops) {
        if (o.k === OP_LINE) continue;
        for (let i = 0; i < o.pts.length; i += 2) {
          x0 = Math.min(x0, o.pts[i]);
          x1 = Math.max(x1, o.pts[i]);
          y0 = Math.min(y0, o.pts[i + 1]);
          y1 = Math.max(y1, o.pts[i + 1]);
        }
      }
      const slack = 0.07;
      expect(x0).toBeLessThanOrEqual(c.x0 + slack);
      expect(x1).toBeGreaterThanOrEqual(c.x1 - slack);
      expect(y0).toBeLessThanOrEqual(c.y0 + slack);
      expect(y1).toBeGreaterThanOrEqual(c.y1 - slack);
    });
  }

  it('line means grip, gradient means slip', () => {
    for (const p of pieces) {
      const pen = new Pen();
      drawPiece(pen, p);
      const lines = pen.ops.filter((o) => o.k === OP_LINE).length;
      const light = pen.ops.filter((o) => o.k === OP_GRAD || o.k === OP_RADIAL).length;
      if (p.tag === 'slip') {
        expect(lines, `${p.id} is slick, so it has no line`).toBe(0);
        expect(light, `${p.id} is slick, so it is a gradient`).toBeGreaterThan(0);
      } else expect(lines, `${p.id} holds, so it has a line`).toBeGreaterThan(0);
    }
  });
});

// Every holding shape in the level, so a branch may run on into the trunk that carries it.
const solid = houseLevel()
  .pieces.filter((p) => p.tag === 'grip')
  .flatMap((p) => p.shapes.map((s) => box({ ...p, shapes: [s] })));

describe('nothing else pretends to hold', () => {
  for (const p of pieces.filter((q) => q.tag === 'grip')) {
    it(`${p.id}: the full dark line stays close to the collider`, () => {
      const pen = new Pen();
      drawPiece(pen, p);
      // room for a bracket or a moulding, but not for a railing; the twin lamp's lanterns hang lower
      const reach = p.kit === 'lamp-arm' ? 1.7 : 0.36;
      for (const o of pen.ops) {
        if (o.k !== OP_LINE || o.a !== ROLE.ink || o.t > 0.05) continue;
        for (let i = 0; i < o.pts.length; i += 2) {
          const [x, y] = [o.pts[i], o.pts[i + 1]];
          const gap = Math.min(...solid.map((c) => Math.hypot(Math.max(c.x0 - x, x - c.x1, 0), Math.max(c.y0 - y, y - c.y1, 0))));
          expect(gap, `line at ${x.toFixed(2)}, ${y.toFixed(2)}`).toBeLessThan(reach);
        }
      }
    });
  }
});

describe('palette', () => {
  it('has no pure black, and pure white only for weather and sparkles', () => {
    for (const [name, p] of Object.entries(KEYS))
      for (let r = 0; r < ROLE_COUNT; r++) {
        const sum = p[r * 3] + p[r * 3 + 1] + p[r * 3 + 2];
        expect(sum, `${name} role ${r}`).toBeGreaterThan(0.05);
        if (r !== ROLE.white) expect(sum, `${name} role ${r}`).toBeLessThan(2.98);
      }
  });

  it('moss is the same fresh green in every key, so it always means the same', () => {
    for (const [name, p] of Object.entries(KEYS))
      for (const role of [ROLE.moss0, ROLE.moss1]) {
        const [r, g, b] = [p[role * 3], p[role * 3 + 1], p[role * 3 + 2]];
        const mx = Math.max(r, g, b);
        const mn = Math.min(r, g, b);
        const hue = mx === g ? 120 + (60 * (b - r)) / (mx - mn) : (60 * (g - b)) / (mx - mn);
        expect(hue, name).toBeGreaterThan(55);
        expect(hue, name).toBeLessThan(125);
        expect((mx - mn) / mx, name).toBeGreaterThan(0.38);
      }
  });

  it('keeps the value structure in every key: dark house, pale horizon', () => {
    const lum = (p: Float32Array, r: number) => 0.299 * p[r * 3] + 0.587 * p[r * 3 + 1] + 0.114 * p[r * 3 + 2];
    for (const [name, p] of Object.entries(KEYS)) {
      if (name === 'plum') continue; // underground: no sky
      expect(lum(p, ROLE.sky2) - lum(p, ROLE.wall1), name).toBeGreaterThan(0.35);
      expect(lum(p, ROLE.wall1) - lum(p, ROLE.ink), name).toBeGreaterThan(0.04);
    }
  });
});

describe('kit', () => {
  it('has at least 40 pieces, each with a stable id', () => {
    expect(Object.keys(KIT).length).toBeGreaterThanOrEqual(40);
    for (const [id, k] of Object.entries(KIT)) expect(k.id).toBe(id);
  });
});
