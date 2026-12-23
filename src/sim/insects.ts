// Beetles, moths and the birds on the wire. They shorten or cut the vine; they cannot end
// the run. All of it is part of the deterministic sim.

import { DT, STEP_HZ } from './config.ts';
import { Rng, datan2, dcos, dsin, hashStr, hyp } from './dmath.ts';
import type { Sim } from './sim.ts';
import type { BeetleRec, Input, Lamp } from './types.ts';

export const BEETLE_SPEED = 1.2;
export const JAWS_SEC = 0.7;
export const MOTH_RANGE = 5;
export const NIBBLE_SEC = 0.4;
/** Moths eat this many segments at a visit, then leave the vine alone for a while. */
export const NIBBLE_FILL = 4;
export const SATED_SEC = 5;
/** Brightness: a lamp, the lantern at rest, the lantern while growing. */
export const LIGHT_LAMP = 1.0;
export const LIGHT_REST = 0.6;
export const LIGHT_GROW = 1.4;

export interface Beetle {
  id: string;
  rec: BeetleRec;
  /** Path as points, cumulative lengths, total length. */
  pts: number[];
  cum: number[];
  len: number;
  s: number;
  dir: number;
  x: number;
  y: number;
  /** Unit direction of travel. */
  hx: number;
  hy: number;
  state: 'walk' | 'jaws' | 'rest';
  timer: number;
  px: number;
  py: number;
}

export interface Moth {
  id: string;
  lamp: Lamp;
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  spin: number;
  state: 'lamp' | 'lantern' | 'landed';
  px: number;
  py: number;
}

export interface Bird {
  id: string;
  rope: number;
  link: number;
  gone: boolean;
  /** Steps since take-off, for drawing. */
  t: number;
  x: number;
  y: number;
}

export class Insects {
  private sim: Sim;
  beetles: Beetle[] = [];
  moths: Moth[] = [];
  birds: Bird[] = [];
  private rng: Rng;
  private nibbleTimer = 0;
  private eaten = 0;
  /** Seconds the moths have left before they are hungry again. */
  sated = 0;

  constructor(sim: Sim) {
    this.sim = sim;
    this.rng = new Rng(hashStr(sim.level.name) ^ 0x5eed);
    const level = sim.level;
    for (const rec of level.beetles) {
      const pts = rec.path;
      const cum = [0];
      for (let i = 2; i < pts.length; i += 2) cum.push(cum[cum.length - 1] + hyp(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]));
      const b: Beetle = {
        id: rec.id,
        rec,
        pts,
        cum,
        len: cum[cum.length - 1],
        s: rec.s0 ?? 0,
        dir: 1,
        x: 0,
        y: 0,
        hx: 1,
        hy: 0,
        state: 'walk',
        timer: 0,
        px: 0,
        py: 0,
      };
      this.place(b);
      b.px = b.x;
      b.py = b.y;
      this.beetles.push(b);
    }
    for (const rec of level.moths) {
      const lamp = level.lamps.find((l) => l.id === rec.lamp);
      if (!lamp) continue;
      for (let i = 0; i < rec.n; i++) {
        const a = (i / rec.n) * 6.283;
        const m: Moth = {
          id: `${rec.id}-${i}`,
          lamp,
          x: lamp.x + dcos(a) * 0.4,
          y: lamp.y + dsin(a) * 0.3,
          vx: 0,
          vy: 0,
          phase: this.rng.next() * 6.283,
          spin: this.rng.sign() * (1.6 + this.rng.next() * 1.2),
          state: 'lamp',
          px: 0,
          py: 0,
        };
        m.px = m.x;
        m.py = m.y;
        this.moths.push(m);
      }
    }
    for (const rec of level.birds) {
      const ri = sim.ropes.findIndex((r) => r.id === rec.rope);
      if (ri < 0) continue;
      const links = sim.ropes[ri].links;
      const li = Math.min(links.length - 1, Math.max(0, Math.round(rec.u * (links.length - 1))));
      this.birds.push({ id: rec.id, rope: ri, link: li, gone: false, t: 0, x: links[li].x, y: links[li].y });
    }
  }

  /** After a fall the birds are back on the wire and the moths at their lamps. */
  reset(): void {
    for (const b of this.birds) {
      b.gone = false;
      b.t = 0;
    }
    for (const m of this.moths) if (m.state === 'landed') m.state = 'lamp';
    this.sim.nibbled = false;
    this.nibbleTimer = 0;
  }

  private place(b: Beetle): void {
    const { pts, cum } = b;
    let i = 0;
    while (i < cum.length - 2 && b.s > cum[i + 1]) i++;
    const seg = cum[i + 1] - cum[i] || 1;
    const t = (b.s - cum[i]) / seg;
    const x0 = pts[i * 2];
    const y0 = pts[i * 2 + 1];
    const x1 = pts[i * 2 + 2];
    const y1 = pts[i * 2 + 3];
    b.x = x0 + (x1 - x0) * t;
    b.y = y0 + (y1 - y0) * t;
    const d = hyp(x1 - x0, y1 - y0) || 1;
    b.hx = ((x1 - x0) / d) * b.dir;
    b.hy = ((y1 - y0) / d) * b.dir;
  }

  private lit(x: number, y: number): boolean {
    for (const l of this.sim.level.lamps) {
      if (hyp(x - l.x, y - l.y) < l.radius) return true;
    }
    return false;
  }

  /** Index of the vine segment a beetle's jaws can reach, or -1. */
  private reach(b: Beetle): number {
    const hx = b.x + b.hx * 0.22;
    const hy = b.y + b.hy * 0.22 + 0.08;
    let best = -1;
    let bd = 0.3;
    const segs = this.sim.segs;
    for (let i = 0; i < segs.length; i++) {
      const d = hyp(segs[i].x - hx, segs[i].y - hy);
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    return best;
  }

  step(input: Input): void {
    const sim = this.sim;

    // ---- birds on the wire
    if (sim.segs.length > 0) {
      const tp = sim.tipPoint();
      for (const bird of this.birds) {
        const link = sim.ropes[bird.rope].links[bird.link];
        if (bird.gone) {
          bird.t++;
          continue;
        }
        bird.x = link.x;
        bird.y = link.y;
        if (hyp(tp.x - link.x, tp.y - link.y) < 1.7) {
          bird.gone = true;
          bird.t = 0;
          // The push of taking off shakes the wire.
          link.body.applyImpulse({ x: 0.8, y: -5.5 }, true);
          sim.events.push({ t: 'bird', x: link.x, y: link.y, id: bird.id });
        }
      }
    }

    // ---- beetles
    for (const b of this.beetles) {
      b.px = b.x;
      b.py = b.y;
      if (b.state === 'jaws') {
        if (--b.timer <= 0) {
          const i = this.reach(b);
          if (i >= 0 && sim.state === 'play') {
            const s = sim.segs[i];
            const x = s.x;
            const y = s.y;
            const lost = sim.cutAt(i, 'snip');
            sim.stats.snips++;
            sim.events.push({ t: 'snip', x, y, id: b.id, lost });
          }
          b.state = 'rest';
          b.timer = Math.round(0.35 * STEP_HZ);
        }
        continue;
      }
      if (b.state === 'rest') {
        if (--b.timer <= 0) b.state = 'walk';
        continue;
      }
      if (sim.state === 'play' && this.reach(b) >= 0) {
        b.state = 'jaws';
        b.timer = Math.round(JAWS_SEC * STEP_HZ);
        sim.events.push({ t: 'jaws', x: b.x, y: b.y, id: b.id });
        continue;
      }
      const prevS = b.s;
      b.s += b.dir * (b.rec.speed ?? BEETLE_SPEED) * DT;
      let turn = false;
      if (b.rec.loop) {
        if (b.s > b.len) b.s -= b.len;
        if (b.s < 0) b.s += b.len;
      } else if (b.s > b.len || b.s < 0) turn = true;
      if (!turn) {
        this.place(b);
        // Never into a pool of light: turn round at its edge.
        // (Measured ahead of the jaws, so nothing in the light is ever within their reach.)
        if (this.lit(b.x + b.hx * 0.6, b.y + b.hy * 0.6) && !this.lit(b.px - b.hx * 0.05, b.py - b.hy * 0.05)) turn = true;
      }
      if (turn) {
        b.s = prevS;
        b.dir = -b.dir;
        this.place(b);
      }
    }

    // ---- moths
    if (sim.segs.length === 0 || sim.state !== 'play') {
      sim.nibbled = false;
      return;
    }
    const tp = sim.tipPoint();
    if (this.sated > 0) this.sated -= DT;
    const lanternLight = input.grow && !input.wither && this.sated <= 0 ? LIGHT_GROW : LIGHT_REST;
    let landed = 0;
    for (const m of this.moths) {
      m.px = m.x;
      m.py = m.y;
      m.phase += DT * m.spin;
      // The brightest light within range: its lamp, or the lantern.
      const dl = hyp(input.x - m.x, input.y - m.y);
      const wantLantern = dl <= MOTH_RANGE && lanternLight > LIGHT_LAMP && hyp(m.lamp.x - input.x, m.lamp.y - input.y) <= MOTH_RANGE * 1.4;
      if (m.state === 'landed') {
        if (!wantLantern) m.state = 'lamp';
        else {
          m.x = tp.x;
          m.y = tp.y + 0.06;
          landed++;
          continue;
        }
      }
      m.state = wantLantern ? 'lantern' : 'lamp';
      let tx: number;
      let ty: number;
      let speed: number;
      if (wantLantern) {
        tx = input.x + dcos(m.phase * 1.7) * 0.22;
        ty = input.y + dsin(m.phase * 2.3) * 0.18;
        speed = 3.4;
        if (hyp(tp.x - m.x, tp.y - m.y) < 0.3) {
          m.state = 'landed';
          landed++;
          continue;
        }
      } else {
        tx = m.lamp.x + dcos(m.phase) * 0.46;
        ty = m.lamp.y + dsin(m.phase * 1.31) * 0.34;
        speed = 4.2;
      }
      const dx = tx - m.x;
      const dy = ty - m.y;
      const d = hyp(dx, dy);
      const want = Math.min(speed, d * 6);
      const a = datan2(dy, dx) + dsin(m.phase * 3.1) * 0.5;
      m.vx += (dcos(a) * want - m.vx) * 0.18;
      m.vy += (dsin(a) * want - m.vy) * 0.18;
      m.x += m.vx * DT;
      m.y += m.vy * DT;
    }
    if (landed > 0) {
      sim.nibbled = true;
      this.nibbleTimer += DT;
      if (this.nibbleTimer >= NIBBLE_SEC) {
        this.nibbleTimer -= NIBBLE_SEC;
        if (sim.segs.length > sim.cfg.minLen) {
          const t = sim.tip;
          sim.events.push({ t: 'nibble', x: t.x, y: t.y });
          sim.loseTip('nibble');
          sim.stats.nibbles++;
        }
        // Enough: even a sprout of the least length gets its turn, so nobody is held for ever.
        if (++this.eaten >= NIBBLE_FILL || sim.segs.length <= sim.cfg.minLen) {
          this.eaten = 0;
          this.sated = SATED_SEC;
          sim.events.push({ t: 'sated', x: tp.x, y: tp.y });
        }
      }
    } else {
      sim.nibbled = false;
      this.nibbleTimer = 0;
    }
  }
}
