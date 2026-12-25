// The one level: everything solid, wet, lit or alive, in one record. Physics and art are
// both generated from it, so what looks holdable is holdable.
//
// Coordinates: x to the right, y up, the pavement at y = 0. The house front spans x 2..10.
// The stage shows 12 by 15 units.

import { HALF_PI, PI } from '../sim/dmath.ts';
import type { ArtParams, Beat, Level, Piece, Rope, Shape, Surface } from '../sim/types.ts';

/** Named places the level, the dressing and the pilot all read. */
export const G = {
  houseL: 2,
  houseR: 10,
  // underground
  shaftL: 3.2,
  shaftR: 7.4,
  floor: -8.8,
  seed: { x: 5.0, y: -8.78 },
  seam: 4.2,
  baffle1: { y0: -7.0, y1: -6.6, x1: 5.9 },
  baffle2: { y0: -5.0, y1: -4.6, x0: 4.7 },
  baffle3: { y0: -3.0, y1: -2.6, x1: 5.6 },
  seep: { x: 7.8, y: -3.95 },
  // street
  puddle: { x: 2.3 },
  lampX: 1.15,
  stepX0: 5.2,
  stepRun: 0.35,
  stepRise: 0.3,
  steps: 6,
  landing: { x0: 6.95, x1: 9.6, y: 1.8 },
  post: { x0: 7.0, x1: 7.18, y1: 3.3 },
  doorX: 8.35,
  hood: { x0: 7.45, x1: 9.35, y0: 4.25, y1: 5.05 },
  glass: { x0: 8.3, x1: 9.6, y0: 5.05, y1: 5.7 },
  // window column on the left
  winX: 3.2,
  pHood: { x0: 2.45, x1: 4.7, y0: 4.7, y1: 5.0 },
  sill2: { x0: 2.5, x1: 3.95, y0: 6.72, y1: 6.9 },
  hood2: { x0: 2.5, x1: 3.75, y0: 9.5, y1: 9.8 },
  // the stone surround up the right side of that window: the way up to the balcony
  surround: { x0: 3.75, x1: 3.95, y0: 6.9, y1: 11.4 },
  // Everything from the balcony up sits one unit higher than first drawn, so the downpipe
  // stays out of reach of a tower grown at the front door.
  balcony: { x0: 2.7, x1: 5.7, y0: 11.4, y1: 11.58 },
  awning1: { x0: 2.45, x1: 5.95, y0: 12.95, y1: 13.45 },
  // An iron arm for a flower basket, half way to the downpipe: the easy way over, for those who do not swing.
  arm: { x0: 6.8, x1: 7.25, y0: 12.0, y1: 12.12 },
  // The downpipe jogs sideways at its foot: a ledge to swing to.
  jog: { x0: 6.6, x1: 8.2, y0: 9.6, y1: 9.8 },
  pipe: { x0: 8.0, x1: 8.2, y0: 9.8, y1: 13.6 },
  gutter: { x0: 7.4, x1: 8.8, y0: 13.6, y1: 13.76 },
  drip: { x: 8.1, y: 13.3 },
  sign: { hx: 6.3, hy: 15.2, x0: 5.9, x1: 6.7, y0: 14.0, y1: 14.7 },
  awning2: { x0: 5.6, x1: 9.4, y0: 15.3, y1: 15.72 },
  ladder: { x0: 4.62, x1: 4.98, y0: 14.9, y1: 16.9 },
  deckA: { x0: 2.6, x1: 4.4, y0: 16.0, y1: 16.12 },
  deckB: { x0: 5.2, x1: 9.8, y0: 16.0, y1: 16.12 },
  wire: { ax: 9.95, ay: 16.75, bx: 18.5, by: 17.05 },
  // pole and tree
  pole: { x: 19.2, armX0: 18.4, armX1: 20.0, armY0: 16.8, armY1: 16.95, top: 18.2 },
  insulator: { x: 18.78, y: 17.12 },
  trunk: { x0: 22.6, x1: 23.2, top: 21.6 },
  b1: { x0: 20.4, x1: 22.6, y0: 17.25, y1: 17.55 },
  b2: { x0: 19.4, x1: 22.6, y0: 18.9, y1: 19.2 },
  b3: { x0: 15.2, x1: 22.6, y0: 20.5, y1: 20.8 },
  treeLamp: { x: 20.9, y: 20.0, r: 0.85 },
  // twin lamp between tree and house
  twin: { x: 12.6, arm: 0.72, armY0: 20.3, armY1: 20.44, headY: 19.9 },
  // roof
  cornice: { x0: 1.8, x1: 10.2, y0: 20.6, y1: 21.4 },
  /** Ice under the cornice: the bare wall is no way up to the roof. */
  ice: { x0: 1.8, x1: 9.95, y0: 20.42, y1: 20.6 },
  snowC: { x0: 8.9, x1: 10.25, y0: 21.4, y1: 21.56 },
  hip: { bx: 9.8, by: 21.4, tx: 9.1, ty: 25.8 },
  deck: { x0: 2.9, x1: 9.1, y: 25.8 },
  tower: { x0: 7.7, x1: 9.0, legs: 1.2 },
  leak: { x: 8.35, y: 26.25 },
  chimney: { x0: 6.6, x1: 7.2, y1: 27.4 },
  box: { x0: 4.5, x1: 5.9, y0: 22.3, y1: 22.56 },
  gable: { x: 5.2, y: 25.15, half: 0.95, y0: 24.35 },
  string2: { ax: 6.9, ay: 27.98, bx: 5.2, by: 25.3 },
  /** How far the upper house was raised: pilot scripts written before the change add this. */
  up: 1,
};

const box = (id: string, kit: string, tag: Surface, x0: number, y0: number, x1: number, y1: number, art?: ArtParams): Piece => ({
  id,
  kit,
  tag,
  shapes: [{ t: 'box', x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 }],
  art,
});

const poly = (id: string, kit: string, tag: Surface, pts: number[], art?: ArtParams): Piece => ({
  id,
  kit,
  tag,
  shapes: [{ t: 'poly', pts }],
  art,
});

const cap = (id: string, kit: string, tag: Surface, ax: number, ay: number, bx: number, by: number, r: number, art?: ArtParams): Piece => ({
  id,
  kit,
  tag,
  shapes: [{ t: 'cap', ax, ay, bx, by, r }],
  art,
});

export function houseLevel(): Level {
  const pieces: Piece[] = [];
  const add = (p: Piece) => pieces.push(p);

  // ---------------------------------------------------------------- beat 0: under the pavement
  // Soil on every side of a shaft; three big roots cross it and make the burrow wind.
  add(box('soil-floor', 'soil', 'grip', 0.5, -10.5, 10, G.floor));
  add(box('soil-left', 'soil', 'grip', 0.5, G.floor, G.shaftL, -0.3));
  add(box('soil-right-a', 'soil', 'grip', G.shaftR, G.floor, 10, -4.5));
  add(box('soil-right-b', 'soil', 'grip', 8.3, -4.5, 10, -3.4));
  add(box('soil-right-c', 'soil', 'grip', G.shaftR, -3.4, 10, -0.3));
  add(box('root-1', 'root-beam', 'grip', G.shaftL, G.baffle1.y0, G.baffle1.x1, G.baffle1.y1, { dir: 1 }));
  add(box('root-2', 'root-beam', 'grip', G.baffle2.x0, G.baffle2.y0, G.shaftR, G.baffle2.y1, { dir: -1 }));
  add(box('root-3', 'root-beam', 'grip', G.shaftL, G.baffle3.y0, G.baffle3.x1, G.baffle3.y1, { dir: 1 }));
  // Pavement, with two loose flagstones over the shaft.
  add(box('pave-left', 'pavement', 'grip', -3, -0.3, 3.62, 0));
  add(box('pave-right', 'pavement', 'grip', 4.78, -0.3, 9.8, 0));
  // Beyond the stoop the wet street is slick, so the far posts cannot be climbed from the ground.
  add(box('street', 'street', 'slip', 9.8, -0.3, 30, 0));
  pieces.push({
    id: 'flag-left',
    kit: 'flagstone',
    tag: 'grip',
    shapes: [{ t: 'box', x: 3.87, y: -0.15, w: 0.5, h: 0.3 }],
    mount: { t: 'slide', dx: -1, dy: 0, min: 0, max: 0.2, damping: 14, mass: 3 },
    pushable: true,
  });
  pieces.push({
    id: 'flag-right',
    kit: 'flagstone',
    tag: 'grip',
    shapes: [{ t: 'box', x: 4.53, y: -0.15, w: 0.5, h: 0.3 }],
    mount: { t: 'slide', dx: 1, dy: 0, min: 0, max: 0.2, damping: 14, mass: 3 },
    pushable: true,
  });

  // ---------------------------------------------------------------- beats 1 and 2: stoop and door
  for (let i = 0; i < G.steps; i++) {
    add(box(`step-${i}`, 'step', 'grip', G.stepX0 + i * G.stepRun, i === 0 ? 0 : i * G.stepRise, i === G.steps - 1 ? G.landing.x1 : G.landing.x0 + 0.02, (i + 1) * G.stepRise, { i }));
  }
  add(cap('handrail', 'handrail', 'slip', 5.45, 1.5, 6.55, 2.45, 0.07));
  add(box('rail-post', 'railing-post', 'grip', G.post.x0, G.landing.y, G.post.x1, G.post.y1));
  add(box('door-hood', 'door-hood', 'grip', G.hood.x0, G.hood.y0, G.hood.x1, G.hood.y1));
  add(poly('glass-roof', 'bay-roof', 'slip', [G.glass.x0, G.glass.y0, G.glass.x1, G.glass.y0, G.glass.x1, G.glass.y1, G.glass.x0 + 0.5, G.glass.y1]));
  add(box('parlour-hood', 'hood', 'grip', G.pHood.x0, G.pHood.y0, G.pHood.x1, G.pHood.y1));
  add(box('parlour-sill', 'sill', 'grip', 2.55, 2.42, 3.85, 2.6));

  // ---------------------------------------------------------------- beat 3: balcony, downpipe, gutter
  add(box('sill-2', 'sill', 'grip', G.sill2.x0, G.sill2.y0, G.sill2.x1, G.sill2.y1));
  add(box('hood-2', 'hood', 'grip', G.hood2.x0, G.hood2.y0, G.hood2.x1, G.hood2.y1));
  add(box('surround', 'surround', 'grip', G.surround.x0, G.surround.y0, G.surround.x1, G.surround.y1));
  add(box('balcony', 'balcony', 'grip', G.balcony.x0, G.balcony.y0, G.balcony.x1, G.balcony.y1, { rail: 0.8 }));
  add(poly('awning-1', 'awning', 'bounce', [G.awning1.x0, G.awning1.y0, G.awning1.x1, G.awning1.y0, G.awning1.x1 - 0.25, G.awning1.y1, G.awning1.x0 + 0.25, G.awning1.y1]));
  add(box('basket-arm', 'basket-arm', 'grip', G.arm.x0, G.arm.y0, G.arm.x1, G.arm.y1));
  add(box('downpipe', 'downpipe', 'grip', G.pipe.x0, G.pipe.y0, G.pipe.x1, G.pipe.y1));
  add(box('pipe-jog', 'pipe-jog', 'grip', G.jog.x0, G.jog.y0, G.jog.x1, G.jog.y1));
  add(box('gutter', 'gutter', 'grip', G.gutter.x0, G.gutter.y0, G.gutter.x1, G.gutter.y1));

  // ---------------------------------------------------------------- beat 4: sign, ladder, fire escape
  pieces.push({
    id: 'shop-sign',
    kit: 'hanging-sign',
    tag: 'grip',
    shapes: [{ t: 'box', x: (G.sign.x0 + G.sign.x1) / 2, y: (G.sign.y0 + G.sign.y1) / 2, w: G.sign.x1 - G.sign.x0, h: G.sign.y1 - G.sign.y0 }],
    mount: { t: 'hinge', x: G.sign.hx, y: G.sign.hy, damping: 1.2, mass: 7 },
  });
  add(poly('awning-2', 'awning', 'bounce', [G.awning2.x0, G.awning2.y0, G.awning2.x1, G.awning2.y0, G.awning2.x1 - 0.2, G.awning2.y1, G.awning2.x0 + 0.2, G.awning2.y1]));
  pieces.push({
    id: 'ladder',
    kit: 'ladder',
    tag: 'grip',
    shapes: [
      { t: 'box', x: G.ladder.x0 + 0.03, y: (G.ladder.y0 + G.ladder.y1) / 2, w: 0.06, h: G.ladder.y1 - G.ladder.y0 },
      { t: 'box', x: G.ladder.x1 - 0.03, y: (G.ladder.y0 + G.ladder.y1) / 2, w: 0.06, h: G.ladder.y1 - G.ladder.y0 },
      { t: 'box', x: (G.ladder.x0 + G.ladder.x1) / 2, y: G.ladder.y0 + 0.04, w: G.ladder.x1 - G.ladder.x0, h: 0.08 },
    ],
  });
  add(box('deck-a', 'fire-escape', 'grip', G.deckA.x0, G.deckA.y0, G.deckA.x1, G.deckA.y1, { rail: 0.8 }));
  add(box('deck-b', 'fire-escape', 'grip', G.deckB.x0, G.deckB.y0, G.deckB.x1, G.deckB.y1, { rail: 0.8 }));

  // ---------------------------------------------------------------- beats 5 to 7: pole, tree, twin lamp
  // Posts and the trunk are solid only up in the canopy; lower down they stand behind the play layer.
  add(box('pole', 'pole', 'grip', G.pole.x - 0.09, 15.4, G.pole.x + 0.09, G.pole.armY0));
  add(box('pole-arm', 'pole-arm', 'grip', G.pole.armX0, G.pole.armY0, G.pole.armX1, G.pole.armY1));
  add(box('trunk', 'trunk', 'grip', G.trunk.x0, 16.2, G.trunk.x1, G.trunk.top));
  add(box('branch-1', 'branch', 'grip', G.b1.x0, G.b1.y0, G.b1.x1, G.b1.y1, { n: 1 }));
  add(box('branch-2', 'branch', 'grip', G.b2.x0, G.b2.y0, G.b2.x1, G.b2.y1, { n: 2 }));
  add(box('branch-3', 'branch', 'grip', G.b3.x0, G.b3.y0, G.b3.x1, G.b3.y1, { n: 3 }));
  add(box('twin-arm', 'lamp-arm', 'grip', G.twin.x - G.twin.arm, G.twin.armY0, G.twin.x + G.twin.arm, G.twin.armY1));

  // ---------------------------------------------------------------- beats 8 and 9: cornice and roof
  add(box('cornice', 'cornice', 'grip', G.cornice.x0, G.cornice.y0, G.cornice.x1, G.cornice.y1));
  add(box('cornice-ice', 'icicles', 'slip', G.ice.x0, G.ice.y0, G.ice.x1, G.ice.y1));
  add(box('snow-cornice', 'snow-cap', 'slip', G.snowC.x0, G.snowC.y0, G.snowC.x1, G.snowC.y1));
  add(box('snow-cornice-2', 'snow-cap', 'slip', 3.0, G.cornice.y1, 5.6, G.cornice.y1 + 0.16));
  // The hip: the roof's right edge, slated. A strip of slates you can cling to.
  add(poly('hip', 'slate-hip', 'grip', [G.hip.bx - 0.45, G.snowC.y1 + 0.25, G.hip.bx - 0.04, G.snowC.y1 + 0.25, G.hip.tx, G.hip.ty, G.hip.tx - 0.45, G.hip.ty]));
  add(box('roof-deck', 'roof-deck', 'grip', 6.4, G.deck.y - 0.2, G.deck.x1, G.deck.y));
  add(box('tower-tank', 'water-tower', 'grip', G.tower.x0 - 0.1, G.deck.y + G.tower.legs, G.tower.x1 + 0.1, G.deck.y + G.tower.legs + 1.6));
  add(box('chimney', 'chimney', 'grip', G.chimney.x0, G.deck.y, G.chimney.x1, G.chimney.y1));
  add(box('pot-l', 'chimney-pot', 'grip', G.chimney.x0 + 0.04, G.chimney.y1, G.chimney.x0 + 0.28, G.chimney.y1 + 0.6));
  add(box('pot-r', 'chimney-pot', 'grip', G.chimney.x1 - 0.28, G.chimney.y1, G.chimney.x1 - 0.04, G.chimney.y1 + 0.6));
  // The dormer's gable carries snow: slick on both slopes.
  add(poly('gable-snow', 'snow-gable', 'slip', [G.gable.x - G.gable.half, G.gable.y0, G.gable.x + G.gable.half, G.gable.y0, G.gable.x, G.gable.y]));
  add(box('window-box', 'window-box', 'grip', G.box.x0, G.box.y0, G.box.x1, G.box.y1));

  const ropes: Rope[] = [
    { id: 'wire', kit: 'wire', tag: 'grip', ax: G.wire.ax, ay: G.wire.ay, bx: G.wire.bx, by: G.wire.by, links: 26, slack: 1.012, r: 0.05 },
    { id: 'lights-1', kit: 'string-lights', tag: 'slip', ax: G.hip.tx + 0.1, ay: G.deck.y + 2.2, bx: G.tower.x0 + 0.6, by: G.deck.y + 3.5, links: 8, slack: 1.05, r: 0.035 },
    { id: 'lights-2', kit: 'string-lights', tag: 'grip', ax: G.string2.ax, ay: G.string2.ay, bx: G.string2.bx, by: G.string2.by, links: 12, slack: 1.03, r: 0.05 },
  ];

  const beats: Beat[] = [
    { n: 0, name: 'Under the pavement', key: 'plum', weather: 'none', start: { x: G.seed.x, y: G.seed.y, dir: HALF_PI }, zone: { x0: -9, y0: -99, x1: -8, y1: -98 }, maxAtStart: 10, checkpoint: '' },
    { n: 1, name: 'Pavement', key: 'teal', weather: 'rain', start: { x: 4.2, y: 0.02, dir: HALF_PI }, zone: { x0: 2.5, y0: 0.25, x1: 6, y1: 3 }, maxAtStart: 14, checkpoint: 'seep' },
    { n: 2, name: 'Stoop and front door', key: 'teal', weather: 'rain', start: { x: 7.34, y: 1.82, dir: HALF_PI }, zone: { x0: 6.6, y0: 1.85, x1: 9.6, y1: 4.2 }, maxAtStart: 18, checkpoint: 'puddle' },
    { n: 3, name: 'Iron balcony', key: 'orange', weather: 'slant', start: { x: 3.4, y: 5.02, dir: HALF_PI }, zone: { x0: 2.4, y0: 5.0, x1: 4.9, y1: 7.3 }, maxAtStart: 18, checkpoint: 'puddle' },
    { n: 4, name: 'Fire escape and shop sign', key: 'orange', weather: 'slant', start: { x: 8.0, y: 13.78, dir: HALF_PI }, zone: { x0: 6.8, y0: 13.80, x1: 9.4, y1: 14.60 }, maxAtStart: 22, checkpoint: 'gutter' },
    { n: 5, name: 'Telegraph wire', key: 'cyan', weather: 'wind', start: { x: 9.3, y: 16.14, dir: HALF_PI }, zone: { x0: 5.4, y0: 16.12, x1: 10.2, y1: 17.40 }, maxAtStart: 22, checkpoint: 'gutter' },
    { n: 6, name: 'Tree canopy', key: 'emerald', weather: 'fireflies', start: { x: 19.6, y: 16.97, dir: HALF_PI }, zone: { x0: 18.0, y0: 16.60, x1: 20.6, y1: 18.40 }, maxAtStart: 26, checkpoint: 'insulator' },
    { n: 7, name: 'Treetop beside a twin street lamp', key: 'emerald', weather: 'fireflies', start: { x: 15.45, y: 20.82, dir: HALF_PI }, zone: { x0: 14.6, y0: 19.80, x1: 16.4, y1: 21.80 }, maxAtStart: 26, checkpoint: 'insulator' },
    { n: 8, name: 'Cornice and mansard roof', key: 'periwinkle', weather: 'snow', start: { x: 10.23, y: 20.90, dir: 0 }, zone: { x0: 8.6, y0: 20.30, x1: 10.7, y1: 22.40 }, maxAtStart: 26, checkpoint: 'insulator' },
    { n: 9, name: 'Chimney to dormer', key: 'golden', weather: 'sun', start: { x: 8.35, y: 25.82, dir: HALF_PI }, zone: { x0: 6.5, y0: 25.80, x1: 7.6, y1: 28.60 }, maxAtStart: 30, checkpoint: 'leak' },
  ];

  return {
    name: 'house',
    bounds: { x0: -3, y0: -12, x1: 28, y1: 34 },
    seed: { x: G.seed.x, y: G.seed.y, dir: HALF_PI },
    goal: { x0: G.box.x0 + 0.1, y0: G.box.y1, x1: G.box.x1 - 0.1, y1: G.box.y1 + 0.4 },
    pieces,
    ropes,
    waters: [
      { id: 'seep', kit: 'seep', x: G.seep.x, y: G.seep.y, r: 0.42, sx: 7.2, sy: -4.58, sdir: HALF_PI },
      { id: 'puddle', kit: 'puddle', x: G.puddle.x, y: 0.1, r: 0.42, sx: G.puddle.x, sy: 0.02, sdir: HALF_PI },
      { id: 'gutter', kit: 'drip', x: G.drip.x, y: G.drip.y, r: 0.46, sx: 7.9, sy: G.gutter.y1 + 0.02, sdir: HALF_PI },
      { id: 'insulator', kit: 'insulator', x: G.insulator.x, y: G.insulator.y, r: 0.38, sx: G.pole.x + 0.35, sy: G.pole.armY1 + 0.02, sdir: HALF_PI },
      { id: 'leak', kit: 'leak', x: G.leak.x, y: G.leak.y, r: 0.45, sx: G.leak.x, sy: G.deck.y + 0.02, sdir: HALF_PI },
    ],
    lamps: [
      // (heights of the roof lamps follow G)
      { id: 'street-lamp', kit: 'lamp-single', x: G.lampX, y: 3.6, radius: 2.2 },
      { id: 'door-lamp', kit: 'porch', x: G.doorX, y: 4.4, radius: 1.4 },
      { id: 'pole-lamp', kit: 'pole-light', x: G.pole.x, y: G.pole.top + 0.15, radius: 2.1 },
      { id: 'tree-lamp', kit: 'lantern', x: G.treeLamp.x, y: G.treeLamp.y, radius: G.treeLamp.r },
      { id: 'twin-l', kit: 'lamp-twin', x: G.twin.x - G.twin.arm, y: G.twin.headY, radius: 2.8 },
      { id: 'twin-r', kit: 'lamp-twin', x: G.twin.x + G.twin.arm, y: G.twin.headY, radius: 2.8 },
      { id: 'lights-1', kit: 'string', x: G.tower.x0 + 1.2, y: G.deck.y + 2.6, radius: 1.2 },
      { id: 'lights-2', kit: 'string', x: 6.0, y: 26.4, radius: 1.0 },
    ],
    beetles: [
      { id: 'beetle-1', path: [G.b1.x0 + 0.1, G.b1.y1, G.b1.x1 - 0.1, G.b1.y1], loop: false, s0: 1.6 },
      { id: 'beetle-2', path: [G.b2.x0 + 0.1, G.b2.y1, G.b2.x1 - 0.1, G.b2.y1], loop: false, s0: 2.9 },
      { id: 'beetle-3', path: [G.b3.x0 + 0.1, G.b3.y1, G.b3.x1 - 0.1, G.b3.y1], loop: false, s0: 4 },
      { id: 'beetle-4', path: [5.7, G.cornice.y1, G.snowC.x0 - 0.1, G.cornice.y1], loop: false, s0: 0.4 },
    ],
    moths: [
      { id: 'moths-twin-l', lamp: 'twin-l', n: 2 },
      { id: 'moths-twin-r', lamp: 'twin-r', n: 2 },
      { id: 'moths-lights-1', lamp: 'lights-1', n: 3 },
      { id: 'moths-lights-2', lamp: 'lights-2', n: 4 },
    ],
    birds: [
      { id: 'bird-1', rope: 'wire', u: 0.36 },
      { id: 'bird-2', rope: 'wire', u: 0.42 },
      { id: 'bird-3', rope: 'wire', u: 0.7 },
    ],
    beats,
  };
}

export const HOUSE_PI = PI;
export type { Shape };
