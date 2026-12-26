// The simulation. Pure TypeScript: no DOM, no three.js, no clocks, no Math.random.
// One call to step() advances exactly 1/60 s. The same code runs in Node and the browser.

import type RAPIER from '@dimforge/rapier2d-compat';
import { DT, STEP_HZ, type VineConfig } from './config.ts';
import { DEG, HALF_PI, clamp, datan2, dcos, dsin, hyp, wrap } from './dmath.ts';
import { Insects } from './insects.ts';
import type { Beat, Input, Level, Piece, Shape, SimEvent, Surface, Water } from './types.ts';

type Rapier = typeof RAPIER;

const G_GRIP = 1;
const G_SLIP = 2;
const G_BOUNCE = 4;
const G_VINE = 8;
const G_SOLID = G_GRIP | G_SLIP | G_BOUNCE;
const groups = (member: number, filter: number): number => ((member << 16) | filter) >>> 0;
const TAG_BIT: Record<Surface, number> = { grip: G_GRIP, slip: G_SLIP, bounce: G_BOUNCE };

export interface Rootlet {
  /** Anchor on the segment's skin, in the segment's local frame. */
  lx: number;
  ly: number;
  /** Body the surface belongs to, or null when the surface is static. */
  body: RAPIER.RigidBody | null;
  /** Where the rootlet holds the anchor: world space, or local to `body`. */
  wx: number;
  wy: number;
  /** Surface normal, pointing out of the surface (same frame as wx, wy). */
  nx: number;
  ny: number;
  deep: boolean;
  /** How far the anchor has been pulled from its hold. */
  stretch: number;
  born: number;
  /** Current world positions: anchor on the segment, foot on the surface, and the normal. */
  ax: number;
  ay: number;
  qx: number;
  qy: number;
  wnx: number;
  wny: number;
}

export interface Seg {
  id: number;
  body: RAPIER.RigidBody;
  col: RAPIER.Collider;
  joint: RAPIER.RevoluteImpulseJoint | null;
  /** The joint pins this segment to the world (a sprout's deep root). */
  anchored: boolean;
  rest: number;
  born: number;
  old: boolean;
  root: Rootlet | null;
  touch: number;
  cool: number;
  /** Last velocity, and the smoothed force (in weights) the rest of the vine must give this segment. */
  vx: number;
  vy: number;
  hx: number;
  hy: number;
  /** Resting on something that carries it. */
  propped: boolean;
  x: number;
  y: number;
  a: number;
  px: number;
  py: number;
  pa: number;
}

export interface Dried {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  id: number;
  tick: number;
}

export interface PropBody {
  piece: Piece;
  body: RAPIER.RigidBody;
  /** Body origin at creation: art is drawn relative to it. */
  ox: number;
  oy: number;
  x: number;
  y: number;
  a: number;
  px: number;
  py: number;
  pa: number;
}

export interface RopeLink {
  body: RAPIER.RigidBody;
  half: number;
  x: number;
  y: number;
  a: number;
  px: number;
  py: number;
  pa: number;
}

export interface RopeBody {
  id: string;
  links: RopeLink[];
}

/** A stretch of rooted segments and the load it carries. */
export interface Run {
  /** First and last rooted segment. */
  from: number;
  to: number;
  /** Range of segments whose weight this run carries. */
  lo: number;
  hi: number;
  count: number;
  /** In segment weights. */
  load: number;
  cap: number;
  deep: boolean;
  /** Index of the most stretched rootlet, or -1. */
  worst: number;
}

interface ColInfo {
  tag: Surface;
  piece: number;
  pushable: boolean;
  body: RAPIER.RigidBody | null;
}

export interface SimOptions {
  /** Start at this beat with the right length (default: the seed, beat 0). */
  beat?: number;
  /** Do not sprout; the caller builds its own vine (tests, sandbox). */
  bare?: boolean;
}

export class Sim {
  readonly R: Rapier;
  readonly world: RAPIER.World;
  readonly level: Level;
  readonly cfg: VineConfig;

  tick = 0;
  segs: Seg[] = [];
  dried: Dried[] = [];
  props: PropBody[] = [];
  ropes: RopeBody[] = [];
  events: SimEvent[] = [];
  maxLen: number;
  drunk = new Set<string>();
  checkpoint: { x: number; y: number; dir: number; water: string };
  state: 'play' | 'resprout' | 'done' = 'play';
  beat = 0;
  beatStart = 0;
  /** The last stretch whose start has become the checkpoint. */
  private safe = 0;
  runStart = 0;
  lantern = { x: 0, y: 0, grow: false, wither: false };
  /** True while moths sit on the tip: growth is blocked. */
  nibbled = false;
  insects: Insects;
  /** Totals for the run log. */
  stats = { falls: 0, drinks: 0, snips: 0, nibbles: 0, grown: 0 };

  private anchor: RAPIER.RigidBody;
  private cols = new Map<number, ColInfo>();
  private nextId = 1;
  private growAcc = 0;
  private witherAcc = 0;
  private holdBoth = 0;
  private resproutTimer = 0;
  private popTimer = 0;
  /** Seconds the tip has been walled in while the player holds grow. */
  walled = 0;
  private backAcc = 0;
  /** Seconds the whole vine has lain below the last checkpoint. */
  private low = 0;
  private lastLoss = 'none';
  /** Lantern pull on the tip, in weights. */
  private pullX = 0;
  private pullY = 0;
  private readonly W: number;
  private readonly WL: number;
  private readonly h: number;
  private probe: RAPIER.Capsule;

  constructor(R: Rapier, level: Level, cfg: VineConfig, opts: SimOptions = {}) {
    this.R = R;
    this.level = level;
    this.cfg = cfg;
    this.world = new R.World({ x: 0, y: -cfg.gravity });
    this.world.timestep = DT / cfg.substeps;
    this.world.numSolverIterations = cfg.solverIters;
    this.W = cfg.gravity; // segment mass is 1
    this.WL = this.W * cfg.segLen;
    this.h = cfg.segLen / 2;
    this.probe = new R.Capsule(this.h * 0.7, cfg.segRadius * 0.55);
    this.anchor = this.world.createRigidBody(R.RigidBodyDesc.fixed());
    this.maxLen = cfg.startMax;
    this.checkpoint = { x: level.seed.x, y: level.seed.y, dir: level.seed.dir, water: '' };

    level.pieces.forEach((p, i) => this.addPiece(p, i));
    for (const r of level.ropes) this.addRope(r);
    this.insects = new Insects(this);
    // Scene queries only see colliders after a step, so prime them once.
    this.world.step();

    const b = opts.beat ?? 0;
    if (b > 0 && level.beats[b]) this.startAtBeat(level.beats[b]);
    if (!opts.bare) {
      const s = b > 0 && level.beats[b] ? level.beats[b].start : level.seed;
      this.sprout(s.x, s.y, s.dir, cfg.minLen);
    }
    this.events.push({ t: 'run_start' }, { t: 'beat_start', beat: this.beat });
  }

  // ---------------------------------------------------------------- world

  private colliderDesc(s: Shape, ox: number, oy: number): RAPIER.ColliderDesc {
    const R = this.R;
    switch (s.t) {
      case 'box':
        return R.ColliderDesc.cuboid(s.w / 2, s.h / 2)
          .setTranslation(s.x - ox, s.y - oy)
          .setRotation(s.rot ?? 0);
      case 'circle':
        return R.ColliderDesc.ball(s.r).setTranslation(s.x - ox, s.y - oy);
      case 'cap': {
        const dx = s.bx - s.ax;
        const dy = s.by - s.ay;
        return R.ColliderDesc.capsule(hyp(dx, dy) / 2, s.r)
          .setTranslation((s.ax + s.bx) / 2 - ox, (s.ay + s.by) / 2 - oy)
          .setRotation(datan2(dy, dx) - HALF_PI);
      }
      case 'poly': {
        const pts = new Float32Array(s.pts.length);
        for (let i = 0; i < s.pts.length; i += 2) {
          pts[i] = s.pts[i] - ox;
          pts[i + 1] = s.pts[i + 1] - oy;
        }
        const d = R.ColliderDesc.convexHull(pts);
        if (!d) throw new Error('bad polygon');
        return d;
      }
    }
  }

  private surface(d: RAPIER.ColliderDesc, tag: Surface): RAPIER.ColliderDesc {
    const R = this.R;
    const c = this.cfg;
    d.setCollisionGroups(groups(TAG_BIT[tag], G_VINE));
    if (tag === 'grip') d.setFriction(c.frictionGrip).setRestitution(0);
    else if (tag === 'slip')
      d.setFriction(c.frictionSlip).setFrictionCombineRule(R.CoefficientCombineRule.Min).setRestitution(0);
    else
      d.setFriction(0.15)
        .setFrictionCombineRule(R.CoefficientCombineRule.Min)
        .setRestitution(c.bounce)
        .setRestitutionCombineRule(R.CoefficientCombineRule.Max);
    return d;
  }

  private addPiece(p: Piece, index: number): void {
    const R = this.R;
    if (!p.mount) {
      for (const s of p.shapes) {
        const col = this.world.createCollider(this.surface(this.colliderDesc(s, 0, 0), p.tag));
        this.cols.set(col.handle, { tag: p.tag, piece: index, pushable: false, body: null });
      }
      return;
    }
    const m = p.mount;
    let ox: number;
    let oy: number;
    if (m.t === 'hinge') {
      ox = m.x;
      oy = m.y;
    } else {
      const c = shapeCentre(p.shapes[0]);
      ox = c.x;
      oy = c.y;
    }
    const body = this.world.createRigidBody(
      R.RigidBodyDesc.dynamic().setTranslation(ox, oy).setCanSleep(false).setLinearDamping(0.05).setAngularDamping(0.05),
    );
    const mass = (m.mass ?? 6) / p.shapes.length;
    for (const s of p.shapes) {
      const col = this.world.createCollider(this.surface(this.colliderDesc(s, ox, oy), p.tag).setMass(mass), body);
      this.cols.set(col.handle, { tag: p.tag, piece: index, pushable: !!p.pushable, body });
    }
    if (m.t === 'hinge') {
      const j = this.world.createImpulseJoint(
        R.JointData.revolute({ x: ox, y: oy }, { x: 0, y: 0 }),
        this.anchor,
        body,
        true,
      ) as RAPIER.RevoluteImpulseJoint;
      j.configureMotorModel(R.MotorModel.ForceBased);
      j.configureMotorVelocity(0, m.damping ?? 0.5);
    } else {
      const n = hyp(m.dx, m.dy);
      const jd = R.JointData.prismatic({ x: ox, y: oy }, { x: 0, y: 0 }, { x: m.dx / n, y: m.dy / n });
      jd.limitsEnabled = true;
      jd.limits = [m.min, m.max];
      const j = this.world.createImpulseJoint(jd, this.anchor, body, true) as RAPIER.PrismaticImpulseJoint;
      j.configureMotorModel(R.MotorModel.ForceBased);
      j.configureMotorVelocity(0, m.damping ?? 8);
    }
    this.props.push({ piece: p, body, ox, oy, x: ox, y: oy, a: 0, px: ox, py: oy, pa: 0 });
  }

  private addRope(r: Level['ropes'][number]): void {
    const R = this.R;
    const n = r.links;
    const dx = r.bx - r.ax;
    const dy = r.by - r.ay;
    const span = hyp(dx, dy);
    // A parabola whose arc length is about slack * span.
    const sag = span * Math.sqrt(Math.max(0, (3 * (r.slack - 1)) / 8));
    const nodes: number[] = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      nodes.push(r.ax + dx * u, r.ay + dy * u - 4 * sag * u * (1 - u));
    }
    const links: RopeLink[] = [];
    let prev: RAPIER.RigidBody | null = null;
    let prevHalf = 0;
    for (let i = 0; i < n; i++) {
      const x0 = nodes[i * 2];
      const y0 = nodes[i * 2 + 1];
      const x1 = nodes[i * 2 + 2];
      const y1 = nodes[i * 2 + 3];
      const half = hyp(x1 - x0, y1 - y0) / 2;
      const a = datan2(y1 - y0, x1 - x0);
      const cx = (x0 + x1) / 2;
      const cy = (y0 + y1) / 2;
      const body = this.world.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(cx, cy)
          .setRotation(a - HALF_PI)
          .setCanSleep(false)
          .setLinearDamping(0.25)
          .setAngularDamping(0.6),
      );
      const col = this.world.createCollider(
        this.surface(R.ColliderDesc.capsule(half, r.r), r.tag).setMass(0.9),
        body,
      );
      this.cols.set(col.handle, { tag: r.tag, piece: -1, pushable: false, body });
      if (prev) {
        this.world.createImpulseJoint(
          R.JointData.revolute({ x: 0, y: prevHalf }, { x: 0, y: -half }),
          prev,
          body,
          true,
        );
      } else {
        this.world.createImpulseJoint(
          R.JointData.revolute({ x: r.ax, y: r.ay }, { x: 0, y: -half }),
          this.anchor,
          body,
          true,
        );
      }
      if (i === n - 1) {
        this.world.createImpulseJoint(
          R.JointData.revolute({ x: r.bx, y: r.by }, { x: 0, y: half }),
          this.anchor,
          body,
          true,
        );
      }
      links.push({ body, half, x: cx, y: cy, a, px: cx, py: cy, pa: a });
      prev = body;
      prevHalf = half;
    }
    this.ropes.push({ id: r.id, links });
  }

  // ---------------------------------------------------------------- vine

  get tip(): Seg {
    return this.segs[this.segs.length - 1];
  }

  /** World position of the growing end. */
  tipPoint(): { x: number; y: number } {
    const t = this.tip;
    return { x: t.x + this.h * dcos(t.a), y: t.y + this.h * dsin(t.a) };
  }

  /** Segments that can still grow before the tail starts to wither. */
  get spare(): number {
    return Math.max(0, this.maxLen - this.segs.length);
  }

  rootCount(): number {
    let n = 0;
    for (const s of this.segs) if (s.root || s.anchored) n++;
    return n;
  }

  private makeSeg(cx: number, cy: number, a: number, vx: number, vy: number): Seg {
    const R = this.R;
    const c = this.cfg;
    const body = this.world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(cx, cy)
        .setRotation(a - HALF_PI)
        .setLinvel(vx, vy)
        .setLinearDamping(c.linDamp)
        .setAngularDamping(c.angDamp)
        .setCanSleep(false),
    );
    const col = this.world.createCollider(
      R.ColliderDesc.capsule(this.h, c.segRadius)
        .setMass(1)
        .setFriction(0.9)
        .setRestitution(0)
        .setCollisionGroups(groups(G_VINE, G_SOLID)),
      body,
    );
    return {
      id: this.nextId++,
      body,
      col,
      joint: null,
      anchored: false,
      rest: 0,
      born: this.tick,
      old: false,
      root: null,
      touch: 0,
      cool: 0,
      vx,
      vy,
      hx: 0,
      hy: 1,
      propped: false,
      x: cx,
      y: cy,
      a,
      px: cx,
      py: cy,
      pa: a,
    };
  }

  private motor(seg: Seg, young: boolean, strong = 1): void {
    const c = this.cfg;
    const j = seg.joint;
    if (!j) return;
    const lim = c.limitDeg * DEG;
    j.setLimits(seg.rest - lim, seg.rest + lim);
    j.configureMotorModel(this.R.MotorModel.ForceBased);
    j.configureMotorPosition(
      seg.rest,
      c.stiff * this.WL * (young ? c.youngStiff : 1) * strong,
      c.damp * this.WL * (young ? 0.7 : 1),
    );
    j.setMotorMaxForce(c.torqueCap * this.WL * (young ? c.youngCap : 1) * strong);
  }

  private link(prev: Seg, seg: Seg): void {
    seg.joint = this.world.createImpulseJoint(
      this.R.JointData.revolute({ x: 0, y: this.h }, { x: 0, y: -this.h }),
      prev.body,
      seg.body,
      true,
    ) as RAPIER.RevoluteImpulseJoint;
    seg.rest = wrap(seg.a - prev.a);
    this.motor(seg, true);
  }

  /**
   * Build a vine from (x, y) with one heading per segment.
   * With `anchored`, the first segment is pinned by a deep root that holds its heading.
   * `lean` rotates the whole vine about its base without changing the remembered shape.
   */
  buildVine(x: number, y: number, headings: number[], anchored: boolean, lean = 0, old = false): void {
    let px = x;
    let py = y;
    let prev: Seg | null = null;
    for (let i = 0; i < headings.length; i++) {
      const a = headings[i] + lean;
      const seg = this.makeSeg(px + this.h * dcos(a), py + this.h * dsin(a), a, 0, 0);
      if (prev) {
        this.link(prev, seg);
        seg.rest = wrap(headings[i] - headings[i - 1]);
        this.motor(seg, !old);
      } else if (anchored) {
        seg.joint = this.world.createImpulseJoint(
          this.R.JointData.revolute({ x, y }, { x: 0, y: -this.h }),
          this.anchor,
          seg.body,
          true,
        ) as RAPIER.RevoluteImpulseJoint;
        seg.anchored = true;
        seg.rest = wrap(headings[0] - HALF_PI);
        this.motor(seg, false, 4);
      }
      if (old) {
        seg.old = true;
        seg.born = this.tick - 100000;
      }
      this.segs.push(seg);
      prev = seg;
      px += this.cfg.segLen * dcos(a);
      py += this.cfg.segLen * dsin(a);
    }
  }

  sprout(x: number, y: number, dir: number, n: number): void {
    const headings: number[] = [];
    for (let i = 0; i < n; i++) headings.push(dir);
    this.buildVine(x, y, headings, true);
  }

  private dry(seg: Seg): void {
    const cx = this.h * dcos(seg.a);
    const cy = this.h * dsin(seg.a);
    this.dried.push({ ax: seg.x - cx, ay: seg.y - cy, bx: seg.x + cx, by: seg.y + cy, id: seg.id, tick: this.tick });
  }

  private removeSeg(index: number): void {
    const seg = this.segs[index];
    const next = this.segs[index + 1];
    if (next) next.joint = null; // Rapier drops the joint with the body
    this.world.removeRigidBody(seg.body);
    this.segs.splice(index, 1);
  }

  private blocked(cx: number, cy: number, a: number): boolean {
    const hit = this.world.intersectionWithShape(
      { x: cx, y: cy },
      a - HALF_PI,
      this.probe,
      undefined,
      groups(G_VINE, G_SOLID),
      undefined,
      undefined,
      (col) => !this.cols.get(col.handle)?.pushable,
    );
    return hit !== null;
  }

  /**
   * The heading of a segment that would grow from (tx, ty) towards the lantern: the gentle turn
   * if there is room, else the nearest open one. Null when walled in on every side.
   */
  private heading(tx: number, ty: number, from: number, lx: number, ly: number): { a: number; hard: boolean; bent: boolean } | null {
    const c = this.cfg;
    const want = datan2(ly - ty, lx - tx);
    const turn = clamp(wrap(want - from), -c.turnDeg * DEG, c.turnDeg * DEG);
    const first = turn >= 0 ? 1 : -1;
    for (let i = 0; i <= 11; i++) {
      for (let k = 0; k < (i === 0 ? 1 : 2); k++) {
        const dev = (k === 0 ? first : -first) * i * 7.5 * DEG;
        const rel = turn + dev;
        if (rel > 85 * DEG || rel < -85 * DEG) continue;
        const a = from + rel;
        if (!this.blocked(tx + this.h * dcos(a), ty + this.h * dsin(a), a)) return { a, hard: false, bent: i > 0 };
      }
    }
    // Facing a wall head on: every gentle turn is inside it. Look all the way round, and take
    // the open heading nearest the lantern that has room for a second segment behind it.
    let best = Infinity;
    let a = 0;
    for (let i = -22; i <= 22; i++) {
      const rel = i * 7.5 * DEG;
      const h = from + rel;
      const cost = Math.abs(wrap(want - h)) + Math.abs(rel) * 0.15;
      if (cost >= best) continue;
      const cx = tx + this.h * dcos(h);
      const cy = ty + this.h * dsin(h);
      if (this.blocked(cx, cy, h) || this.blocked(cx + c.segLen * dcos(h), cy + c.segLen * dsin(h), h)) continue;
      best = cost;
      a = h;
    }
    return best < Infinity ? { a, hard: true, bent: true } : null;
  }

  /** Add one segment at the tip, turned toward the lantern. Returns false when walled in. */
  private growOne(lx: number, ly: number): boolean {
    const tip = this.tip;
    const tx = tip.x + this.h * dcos(tip.a);
    const ty = tip.y + this.h * dsin(tip.a);
    const way = this.heading(tx, ty, tip.a, lx, ly);
    if (!way) return false;
    const { a, hard } = way;

    if (this.segs.length >= this.maxLen) this.witherTail();
    const v = tip.body.linvel();
    const seg = this.makeSeg(tx + this.h * dcos(a), ty + this.h * dsin(a), a, v.x, v.y);
    this.link(tip, seg);
    this.segs.push(seg);
    this.stats.grown++;
    // Growth has force: loose things near the new shoot are shoved aside.
    for (const p of this.props) {
      if (!p.piece.pushable) continue;
      const dx = p.x - seg.x;
      if (Math.abs(dx) < 0.7 && Math.abs(p.y - seg.y) < 0.55) {
        const m = p.body.mass();
        p.body.applyImpulse({ x: (dx >= 0 ? 1 : -1) * 1.4 * m, y: 0 }, true);
      }
    }
    this.events.push({ t: 'grow', x: seg.x, y: seg.y, id: seg.id, len: this.segs.length });
    if (hard) this.events.push({ t: 'turned', x: seg.x, y: seg.y });
    return true;
  }

  /** Walled in on every side: give up segments from the tip until there is room to turn. */
  private backOut(): void {
    const c = this.cfg;
    this.walled += DT;
    this.backAcc += DT;
    if (this.backAcc < c.backSec) return;
    this.backAcc = 0;
    if (this.segs.length > c.minLen) this.loseTip('blocked');
    else if (this.walled > 1.2) this.beginResprout('stuck');
  }

  /**
   * Where the next `n` segments would go if the player kept the light at (lx, ly), and what
   * they would meet. For drawing only: it reads the world and changes nothing.
   */
  aim(lx: number, ly: number, n: number): { pts: number[]; hit: Surface | 'wall' | null; nx: number; ny: number } {
    const c = this.cfg;
    const tip = this.tipPoint();
    const pts = [tip.x, tip.y];
    let { x, y } = tip;
    let a = this.tip.a;
    const reach = c.segRadius + c.rootReach;
    const filter = groups(G_VINE, G_SOLID);
    let clear = false;
    for (let i = 0; i < n; i++) {
      if (hyp(lx - x, ly - y) < c.hover) break;
      // the same choice the vine itself will make, so the line never promises what cannot grow
      const way = this.heading(x, y, a, lx, ly);
      if (!way) return { pts, hit: 'wall', nx: -dcos(a), ny: -dsin(a) };
      if (way.bent && clear) {
        const s = a + clamp(wrap(datan2(ly - y, lx - x) - a), -c.turnDeg * DEG, c.turnDeg * DEG);
        const hit = this.world.projectPoint({ x: x + this.h * dcos(s), y: y + this.h * dsin(s) }, false, undefined, filter);
        return { pts, hit: hit ? (this.cols.get(hit.collider.handle)?.tag ?? null) : null, nx: -dcos(s), ny: -dsin(s) };
      }
      a = way.a;
      x += c.segLen * dcos(a);
      y += c.segLen * dsin(a);
      pts.push(x, y);
      const near = this.world.projectPoint({ x, y }, true, undefined, filter);
      const d = near ? hyp(near.point.x - x, near.point.y - y) : 9;
      if (near && d < reach && clear) {
        const k = d > 1e-5 ? 1 / d : 0;
        return { pts, hit: this.cols.get(near.collider.handle)?.tag ?? null, nx: (x - near.point.x) * k, ny: (y - near.point.y) * k };
      }
      if (d > reach * 1.6) clear = true;
    }
    return { pts, hit: null, nx: 0, ny: 0 };
  }

  /** How far the player is through holding both buttons, 0..1. */
  get resproutHold(): number {
    return Math.min(1, this.holdBoth / (this.cfg.holdSec * STEP_HZ));
  }

  private witherTail(): void {
    const tail = this.segs[0];
    if (tail.root || tail.anchored) this.lastLoss = 'tail';
    this.dry(tail);
    this.events.push({ t: 'wither_tail', x: tail.x, y: tail.y });
    this.removeSeg(0);
  }

  /** Cut the vine at segment `index`: it and everything on the tail side wither at once. */
  cutAt(index: number, cause: string): number {
    let lost = 0;
    for (let i = index; i >= 0; i--) {
      this.dry(this.segs[i]);
      lost++;
    }
    for (let i = index; i >= 0; i--) this.removeSeg(i);
    this.lastLoss = cause;
    if (this.segs.length === 0) this.beginResprout(cause);
    return lost;
  }

  /** Remove one segment from the tip (moths, wither back). */
  loseTip(cause: string): boolean {
    if (this.segs.length <= 1) return false;
    const t = this.tip;
    if (t.root || t.anchored) this.lastLoss = cause;
    this.events.push({ t: 'wither_tip', x: t.x, y: t.y });
    this.removeSeg(this.segs.length - 1);
    return true;
  }

  // ---------------------------------------------------------------- rootlets
  //
  // A rootlet is a short stiff spring that holds a point on the segment's skin a hair off
  // the surface. What a run of rootlets must carry is worked out from Newton's law on the
  // segments that hang from it (their weight, their swing, the lantern's pull). A run lets
  // go, one pop at a time, when that load passes rootCap per rootlet.

  /** Root every segment that touches a grip surface right now (tests and sandbox set-ups). */
  rootNow(): void {
    this.touchRootlets(1);
  }

  private touchRootlets(needSteps = 0): void {
    const c = this.cfg;
    const need = needSteps || Math.ceil(c.rootDelay * STEP_HZ);
    const reach = c.segRadius + c.rootReach;
    const filter = groups(G_VINE, G_GRIP);
    for (const seg of this.segs) {
      if (seg.root) continue;
      if (seg.cool > 0) {
        seg.cool--;
        continue;
      }
      const ca = dcos(seg.a);
      const sa = dsin(seg.a);
      let best = Infinity;
      let bx = 0;
      let by = 0;
      let bsx = 0;
      let bsy = 0;
      let bcol: RAPIER.Collider | null = null;
      for (let k = 0; k < 3; k++) {
        const off = k === 0 ? 0 : k === 1 ? this.h : -this.h;
        const sx = seg.x + off * ca;
        const sy = seg.y + off * sa;
        const hit = this.world.projectPoint({ x: sx, y: sy }, false, undefined, filter);
        if (!hit) continue;
        const d = hyp(hit.point.x - sx, hit.point.y - sy) * (hit.isInside ? -1 : 1);
        if (d < best) {
          best = d;
          bx = hit.point.x;
          by = hit.point.y;
          bsx = sx;
          bsy = sy;
          bcol = hit.collider;
        }
      }
      if (!bcol || best > reach) {
        seg.touch = 0;
        continue;
      }
      seg.touch++;
      if (seg.touch < need) continue;
      // Normal out of the surface, toward the segment.
      let nx = bsx - bx;
      let ny = bsy - by;
      const d = hyp(nx, ny);
      if (d > 1e-6) {
        const sgn = best < 0 ? -1 : 1;
        nx = (nx / d) * sgn;
        ny = (ny / d) * sgn;
      } else {
        nx = -sa;
        ny = ca;
      }
      // Anchor on the capsule's skin nearest the surface; hold it a hair off the surface.
      const ax = bsx - nx * c.segRadius;
      const ay = bsy - ny * c.segRadius;
      this.attach(seg, ax, ay, bx, by, nx, ny, this.cols.get(bcol.handle)?.body ?? null, false);
    }
  }

  private attach(
    seg: Seg,
    ax: number,
    ay: number,
    qx: number,
    qy: number,
    nx: number,
    ny: number,
    body: RAPIER.RigidBody | null,
    deep: boolean,
  ): void {
    const phi = seg.a - HALF_PI;
    const cs = dcos(phi);
    const sn = dsin(phi);
    const dx = ax - seg.x;
    const dy = ay - seg.y;
    const off = deep && !body && nx === 0 && ny === 0 ? 0 : this.cfg.rootStandoff;
    let wx = qx + nx * off;
    let wy = qy + ny * off;
    let lnx = nx;
    let lny = ny;
    if (body) {
      const t = body.translation();
      const r = body.rotation();
      const c2 = dcos(r);
      const s2 = dsin(r);
      const ex = wx - t.x;
      const ey = wy - t.y;
      wx = ex * c2 + ey * s2;
      wy = -ex * s2 + ey * c2;
      lnx = nx * c2 + ny * s2;
      lny = -nx * s2 + ny * c2;
    }
    seg.root = {
      lx: dx * cs + dy * sn,
      ly: -dx * sn + dy * cs,
      body,
      wx,
      wy,
      nx: lnx,
      ny: lny,
      deep,
      stretch: 0,
      born: this.tick,
      ax,
      ay,
      qx,
      qy,
      wnx: nx,
      wny: ny,
    };
    seg.touch = 0;
    this.events.push({ t: 'rootlet', x: qx, y: qy, deep });
  }

  private snap(seg: Seg): void {
    const r = seg.root;
    if (!r) return;
    this.events.push({ t: 'snap', x: r.qx, y: r.qy });
    seg.root = null;
    seg.cool = Math.ceil(this.cfg.rootRegrow * STEP_HZ);
    seg.touch = 0;
    this.lastLoss = 'snap';
  }

  /** Spring forces of every rootlet, applied once per physics sub-step. */
  private rootForces(dt: number): void {
    const c = this.cfg;
    const k = c.rootK * this.W;
    const damp = c.rootDamp * 2 * Math.sqrt(k);
    for (const seg of this.segs) {
      const r = seg.root;
      if (!r) continue;
      const t = seg.body.translation();
      const phi = seg.body.rotation();
      const cs = dcos(phi);
      const sn = dsin(phi);
      const rx = r.lx * cs - r.ly * sn;
      const ry = r.lx * sn + r.ly * cs;
      const ax = t.x + rx;
      const ay = t.y + ry;
      let hx = r.wx;
      let hy = r.wy;
      let hvx = 0;
      let hvy = 0;
      let nx = r.nx;
      let ny = r.ny;
      if (r.body) {
        const bt = r.body.translation();
        const br = r.body.rotation();
        const c2 = dcos(br);
        const s2 = dsin(br);
        const ex = r.wx * c2 - r.wy * s2;
        const ey = r.wx * s2 + r.wy * c2;
        hx = bt.x + ex;
        hy = bt.y + ey;
        nx = r.nx * c2 - r.ny * s2;
        ny = r.nx * s2 + r.ny * c2;
        const bv = r.body.linvel();
        const bw = r.body.angvel();
        hvx = bv.x - bw * ey;
        hvy = bv.y + bw * ex;
      }
      r.ax = ax;
      r.ay = ay;
      r.wnx = nx;
      r.wny = ny;
      r.qx = hx - nx * c.rootStandoff;
      r.qy = hy - ny * c.rootStandoff;
      const dx = hx - ax;
      const dy = hy - ay;
      // Only being pulled off or dragged along counts as stretch; pressing in does not.
      const away = -(dx * nx + dy * ny);
      const tx = dx + away * nx;
      const ty = dy + away * ny;
      r.stretch = hyp(Math.max(0, away), hyp(tx, ty));
      const v = seg.body.linvel();
      const w = seg.body.angvel();
      const kk = r.deep ? k * 2 : k;
      let fx = kk * dx - damp * (v.x - w * ry - hvx);
      let fy = kk * dy - damp * (v.y + w * rx - hvy);
      const f = hyp(fx, fy);
      const fmax = kk * c.rootSnap * 2;
      if (f > fmax) {
        fx *= fmax / f;
        fy *= fmax / f;
      }
      seg.body.applyImpulseAtPoint({ x: fx * dt, y: fy * dt }, { x: ax, y: ay }, true);
      if (r.body) r.body.applyImpulseAtPoint({ x: -fx * dt, y: -fy * dt }, { x: hx, y: hy }, true);
    }
  }

  /**
   * Split the vine into runs of rootlets and work out what each must carry.
   * A run is a stretch of rooted segments with gaps of at most two. Free segments beyond
   * the ends hang from the nearest run; a span between two runs is shared.
   */
  runs(): Run[] {
    const out: Run[] = [];
    const n = this.segs.length;
    let i = 0;
    while (i < n) {
      if (!this.segs[i].root) {
        i++;
        continue;
      }
      let j = i;
      let gap = 0;
      let last = i;
      while (j < n && gap <= 2) {
        if (this.segs[j].root) {
          gap = 0;
          last = j;
        } else gap++;
        j++;
      }
      out.push({ from: i, to: last, lo: i, hi: last, count: 0, load: 0, cap: 0, deep: false, worst: -1 });
      i = last + 1;
    }
    for (let k = 0; k < out.length; k++) {
      const r = out[k];
      r.lo = k === 0 ? 0 : out[k - 1].hi + 1;
      r.hi = k === out.length - 1 ? n - 1 : r.to + Math.ceil((out[k + 1].from - r.to - 1) / 2);
      let lx = 0;
      let ly = 0;
      let nx = 0;
      let ny = 0;
      let worst = -1;
      for (let m = r.lo; m <= r.hi; m++) {
        const s = this.segs[m];
        const root = s.root;
        if (root) {
          r.count++;
          nx += root.wnx;
          ny += root.wny;
          if (root.deep) r.deep = true;
          else if (worst < 0 || root.stretch > (this.segs[worst].root as Rootlet).stretch) worst = m;
        }
        if (s.anchored) r.deep = true;
        if (root || !s.propped) {
          lx += s.hx;
          ly += s.hy;
        }
      }
      if (r.hi === n - 1) {
        lx -= this.pullX;
        ly -= this.pullY;
      }
      // Pressing into the surface is carried by the surface; the rest is the rootlets' job.
      const nn = hyp(nx, ny);
      if (nn > 0.3 * r.count) {
        nx /= nn;
        ny /= nn;
        const into = lx * nx + ly * ny;
        r.load = hyp(Math.max(0, -into), hyp(lx - into * nx, ly - into * ny));
      } else r.load = hyp(lx, ly);
      r.cap = r.count * this.cfg.rootCap;
      r.worst = worst;
    }
    return out;
  }

  /** Stretch snaps, and pops when a run of rootlets carries more than it can hold. */
  private rootLimits(): void {
    const c = this.cfg;
    for (const seg of this.segs) {
      const r = seg.root;
      if (r && !r.deep && r.stretch > c.rootSnap) this.snap(seg);
    }
    if (this.popTimer > 0) {
      this.popTimer--;
      return;
    }
    for (const r of this.runs()) {
      if (!r.deep && r.worst >= 0 && r.load > r.cap) {
        this.snap(this.segs[r.worst]);
        this.popTimer = Math.ceil(c.popGap * STEP_HZ);
        return;
      }
    }
  }

  /** After physics: what each segment needs from the rest of the vine, and whether it is propped. */
  private hangLoads(): void {
    const c = this.cfg;
    const ease = DT / c.rootEase;
    const filter = groups(G_VINE, G_SOLID);
    for (const s of this.segs) {
      const v = s.body.linvel();
      let rx = (v.x - s.vx) / DT / c.gravity;
      let ry = (v.y - s.vy) / DT / c.gravity + 1;
      if (s.born >= this.tick) {
        rx = 0;
        ry = 1;
      }
      s.vx = v.x;
      s.vy = v.y;
      s.hx += (rx - s.hx) * ease;
      s.hy += (ry - s.hy) * ease;
      s.propped = false;
      if (!s.root && hyp(v.x, v.y) < 0.6) {
        const hit = this.world.projectPoint({ x: s.x, y: s.y }, true, undefined, filter);
        if (hit && (hit.isInside || hyp(hit.point.x - s.x, hit.point.y - s.y) < c.segRadius + 0.03)) {
          s.propped = true;
        }
      }
    }
  }

  // ---------------------------------------------------------------- water, falls, beats

  private startAtBeat(b: Beat): void {
    this.beat = b.n;
    this.maxLen = b.maxAtStart;
    for (const w of this.level.waters) {
      this.drunk.add(w.id);
      if (w.id === b.checkpoint) {
        this.checkpoint = { x: w.sx, y: w.sy, dir: w.sdir, water: w.id };
        break;
      }
    }
    if (!b.checkpoint) this.drunk.clear();
    // A beat start is its own safe ledge while practising the beat.
    this.checkpoint = { x: b.start.x, y: b.start.y, dir: b.start.dir, water: b.checkpoint };
    this.safe = b.n;
  }

  private drink(w: Water): void {
    this.drunk.add(w.id);
    this.maxLen += this.cfg.waterGain;
    this.checkpoint = { x: w.sx, y: w.sy, dir: w.sdir, water: w.id };
    this.stats.drinks++;
    const tip = this.tip;
    if (tip.root) tip.root.deep = true;
    else this.attach(tip, tip.x, tip.y, tip.x, tip.y, 0, 0, null, true);
    this.events.push({ t: 'drink', id: w.id, x: w.x, y: w.y, max: this.maxLen });
  }

  /** Whether the shoot itself has hold: one of its last three segments is rooted. */
  private held(): boolean {
    for (let i = this.segs.length - 1; i >= 0 && i >= this.segs.length - 3; i--) if (this.segs[i].root) return true;
    return false;
  }

  /**
   * The stretch the tip has come to, if it is a later one. The next counts as soon as it is
   * touched. There is more than one way up a house, so any stretch beyond it counts too, once
   * the shoot holds on there.
   */
  private reached(x: number, y: number): Beat | null {
    const beats = this.level.beats;
    for (let i = beats.length - 1; i > this.beat; i--) if (this.inZone(beats[i].zone, x, y) && (i === this.beat + 1 || this.held())) return beats[i];
    return null;
  }

  private enter(b: Beat): void {
    this.events.push({ t: 'beat_complete', beat: this.beat, seconds: (this.tick - this.beatStart) / STEP_HZ });
    if (b.n > this.beat + 1 && b.checkpoint) {
      // Another way up went past some water. The house was built for the length it gives.
      for (const w of this.level.waters) {
        if (!this.drunk.has(w.id)) {
          this.drunk.add(w.id);
          this.maxLen += this.cfg.waterGain;
        }
        if (w.id === b.checkpoint) break;
      }
    }
    this.beat = b.n;
    this.beatStart = this.tick;
    this.events.push({ t: 'beat_start', beat: this.beat });
  }

  beginResprout(cause: string): void {
    if (this.state !== 'play') return;
    for (const s of this.segs) this.dry(s);
    for (let i = this.segs.length - 1; i >= 0; i--) this.removeSeg(i);
    this.state = 'resprout';
    this.walled = 0;
    this.low = 0;
    this.backAcc = 0;
    this.resproutTimer = Math.ceil(this.cfg.resproutSec * STEP_HZ);
    this.stats.falls++;
    this.holdBoth = 0;
    this.events.push({ t: 'fall', beat: this.beat, cause });
    this.insects.reset();
  }

  private inZone(z: { x0: number; y0: number; x1: number; y1: number }, x: number, y: number): boolean {
    return x >= z.x0 && x <= z.x1 && y >= z.y0 && y <= z.y1;
  }

  // ---------------------------------------------------------------- step

  step(input: Input): void {
    const c = this.cfg;
    this.events.length = 0;
    this.lantern.x = input.x;
    this.lantern.y = input.y;
    this.lantern.grow = false;
    this.lantern.wither = false;
    for (const s of this.segs) {
      s.px = s.x;
      s.py = s.y;
      s.pa = s.a;
    }
    for (const p of this.props) {
      p.px = p.x;
      p.py = p.y;
      p.pa = p.a;
    }
    for (const r of this.ropes)
      for (const l of r.links) {
        l.px = l.x;
        l.py = l.y;
        l.pa = l.a;
      }

    if (this.state === 'resprout') {
      if (--this.resproutTimer <= 0) {
        this.state = 'play';
        this.growAcc = 0;
        this.witherAcc = 0;
        this.sprout(this.checkpoint.x, this.checkpoint.y, this.checkpoint.dir, c.minLen);
        this.events.push({ t: 'resprout', x: this.checkpoint.x, y: this.checkpoint.y });
      }
    } else if (this.state === 'play' && this.segs.length > 0) {
      const both = input.grow && input.wither;
      if (both) {
        if (++this.holdBoth >= c.holdSec * STEP_HZ) this.beginResprout('manual');
      } else this.holdBoth = 0;

      if (this.state === 'play' && !both) {
        if (input.grow && !this.nibbled) {
          const tp = this.tipPoint();
          this.lantern.grow = true;
          if (hyp(input.x - tp.x, input.y - tp.y) >= c.hover) {
            // Whole-number accumulators: rate per second against 60 steps per second.
            this.growAcc += c.growRate;
            if (this.growAcc >= STEP_HZ) {
              this.growAcc -= STEP_HZ;
              if (this.growOne(input.x, input.y)) {
                this.walled = 0;
                this.backAcc = 0;
              } else {
                // keep trying every step from here on
                this.growAcc = STEP_HZ - c.growRate;
                if (this.walled === 0) this.events.push({ t: 'blocked', x: tp.x, y: tp.y });
                this.backOut();
              }
            }
          }
        } else if (input.wither) {
          this.lantern.wither = true;
          this.witherAcc += c.witherRate;
          while (this.witherAcc >= STEP_HZ) {
            this.witherAcc -= STEP_HZ;
            if (this.segs.length > c.minLen) this.loseTip('retract');
          }
        } else {
          this.growAcc = Math.min(this.growAcc, STEP_HZ / 2);
          this.witherAcc = 0;
        }
        if (!input.grow) {
          this.walled = 0;
          this.backAcc = 0;
        }
      }
      if (this.state === 'play') this.touchRootlets();
    }

    // Physics.
    const dt = DT / c.substeps;
    for (let s = 0; s < c.substeps; s++) {
      // the roots hold through the ending too: what has arrived stays where it is
      if (this.state !== 'resprout' && this.segs.length > 0) this.rootForces(dt);
      if (this.state === 'play' && this.segs.length > 0) {
        const tip = this.tip;
        const t = tip.body.translation();
        const a = tip.body.rotation() + HALF_PI;
        const tx = t.x + this.h * dcos(a);
        const ty = t.y + this.h * dsin(a);
        const dx = input.x - tx;
        const dy = input.y - ty;
        const d = hyp(dx, dy);
        this.pullX = 0;
        this.pullY = 0;
        if (d > 1e-4) {
          const p = c.pull * Math.min(1, d / c.pullRange);
          this.pullX = (dx / d) * p;
          this.pullY = (dy / d) * p;
          const f = p * this.W * dt;
          tip.body.applyImpulseAtPoint({ x: (dx / d) * f, y: (dy / d) * f }, { x: tx, y: ty }, true);
        }
      }
      this.world.step();
    }

    // Read back.
    for (const s of this.segs) {
      const t = s.body.translation();
      s.x = t.x;
      s.y = t.y;
      s.a = s.pa + wrap(s.body.rotation() + HALF_PI - s.pa);
      if (!s.old && this.tick - s.born >= c.youngSec * STEP_HZ) {
        s.old = true;
        if (s.joint && !s.anchored) this.motor(s, false);
      }
    }
    for (const p of this.props) {
      const t = p.body.translation();
      p.x = t.x;
      p.y = t.y;
      p.a = p.body.rotation();
    }
    for (const r of this.ropes)
      for (const l of r.links) {
        const t = l.body.translation();
        l.x = t.x;
        l.y = t.y;
        l.a = l.pa + wrap(l.body.rotation() + HALF_PI - l.pa);
      }

    if (this.state === 'play' && this.segs.length > 0) {
      this.hangLoads();
      this.rootLimits();
    }
    if (this.state !== 'done') this.insects.step(input);
    if (this.state === 'play' && this.segs.length > 0) {
      const tp = this.tipPoint();
      for (const w of this.level.waters) {
        if (!this.drunk.has(w.id) && hyp(tp.x - w.x, tp.y - w.y) <= w.r) this.drink(w);
      }
      const next = this.reached(tp.x, tp.y);
      if (next) this.enter(next);
      // the new stretch's start is where the vine comes up again, once it has held on there
      const here = this.level.beats[this.beat];
      if (here && this.safe < this.beat && this.held() && this.inZone(here.zone, tp.x, tp.y)) {
        this.safe = this.beat;
        this.checkpoint = { x: here.start.x, y: here.start.y, dir: here.start.dir, water: this.checkpoint.water };
      }
      if (this.inZone(this.level.goal, tp.x, tp.y)) {
        this.events.push({ t: 'beat_complete', beat: this.beat, seconds: (this.tick - this.beatStart) / STEP_HZ });
        this.events.push({ t: 'run_complete', seconds: (this.tick - this.runStart) / STEP_HZ });
        const tip = this.tip;
        if (tip.root) tip.root.deep = true;
        else this.attach(tip, tip.x, tip.y, tip.x, tip.y, 0, 0, null, true);
        this.state = 'done';
      } else {
        const b = this.level.bounds;
        const out = tp.y < b.y0 - 1 || tp.x < b.x0 - 3 || tp.x > b.x1 + 3;
        if (out || (this.rootCount() === 0 && tp.y < this.checkpoint.y - c.fallDepth)) {
          this.beginResprout(out ? 'out' : this.lastLoss);
        } else {
          // a storey below the last checkpoint: nobody has to climb the same stretch twice
          let top = -Infinity;
          for (const s of this.segs) if (s.y > top) top = s.y;
          this.low = top < this.checkpoint.y - c.lowDepth ? this.low + DT : 0;
          if (this.low > c.lowSec) this.beginResprout('low');
        }
      }
    }
    this.tick++;
  }

  /** Surface tag and owner of a collider, for the debug overlay. */
  colliderInfo(handle: number): ColInfo | undefined {
    return this.cols.get(handle);
  }

  free(): void {
    this.world.free();
  }
}

export function shapeCentre(s: Shape): { x: number; y: number } {
  switch (s.t) {
    case 'box':
    case 'circle':
      return { x: s.x, y: s.y };
    case 'cap':
      return { x: (s.ax + s.bx) / 2, y: (s.ay + s.by) / 2 };
    case 'poly': {
      let x = 0;
      let y = 0;
      const n = s.pts.length / 2;
      for (let i = 0; i < s.pts.length; i += 2) {
        x += s.pts[i];
        y += s.pts[i + 1];
      }
      return { x: x / n, y: y / n };
    }
  }
}
