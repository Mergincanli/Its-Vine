// The pilot's solution for each beat. These are closed-loop scripts: they read the sim and
// steer the lantern. What they produce, a per-step input stream, is saved as the replay.

import type { Pilot, Script } from '../sim/pilot.ts';
import { G } from './house.ts';

/** 0. Under the pavement: wind up the burrow, drink at the seep, part the flagstones. */
function* beat0(p: Pilot): Script {
  yield* p.hold(30);
  yield* p.creep([6.65, -7.5, 6.65, -6.3, 5.4, -6.3, 4.0, -5.7, 3.95, -4.3, 5.4, -4.3, 6.9, -4.25], 0.3);
  yield* p.until(() => p.sim.drunk.has('seep'), 300, G.seep.x + 0.3, G.seep.y, true, 'seep');
  yield* p.hold(20);
  yield* p.creep([6.6, -3.3, 6.5, -2.3, 5.3, -2.25, 4.35, -1.7, 4.2, -0.7], 0.3);
  yield* p.until(() => p.sim.beat >= 1, 400, G.seam, 1.4, true, 'flagstones');
}

/** 1. Pavement: drink at the puddle, then up the striped steps (not the brass rail). */
function* beat1(p: Pilot): Script {
  yield* p.hold(20);
  yield* p.creep([3.3, 0.3], 0.3);
  yield* p.until(() => p.sim.drunk.has('puddle'), 400, G.puddle.x - 0.3, 0.05, true, 'puddle');
  yield* p.hold(20);
  yield* p.creep([3.3, 0.4, 4.6, 0.32, 5.05, 0.5, 5.5, 0.8, 5.85, 1.1, 6.2, 1.4, 6.55, 1.7, 6.85, 2.0], 0.28);
  yield* p.until(() => p.sim.beat >= 2, 300, 7.7, 2.05, true, 'landing');
}

/** 2. Stoop and door: up the railing post, a tower braced on the door hood, then topple across. */
function* beat2(p: Pilot): Script {
  yield* p.hold(15);
  // up whichever face of the post the vine is on, then free to the hood's side
  if (p.tip().x < 7.05) yield* p.creep([6.9, 2.3, 6.9, 3.3, 7.3, 4.3], 0.3, 600, 1.0);
  else yield* p.creep([7.28, 2.4, 7.28, 3.3, 7.33, 4.3], 0.3, 600, 1.0);
  // a tower up the hood's side and well above it
  for (let i = 0; i < 600; i++) {
    const t = p.tip();
    if (t.y > 8.55) break;
    p.approach(7.38, t.y + 1.2);
    yield p.frame(true);
  }
  yield* p.hold(25);
  // lean the lantern: the tower falls across the gap like a drawbridge
  yield* p.until(() => p.rootsIn(2.7, 4.6, 4.9, 7.2) >= 1, 500, 4.0, 5.3, false, 'topple');
  yield* p.hold(20);
  yield* p.until(() => p.sim.beat >= 3, 400, 4.0, 5.2, true, 'window ledge');
  yield* p.hold(20);
}

/** 3. Iron balcony: up the window column and onto the balcony, then by the basket arm to the pipe. */
function* beat3(p: Pilot): Script {
  yield* underBalcony(p);
  // round the end and up onto the balcony
  yield* p.creep([5.85, 11.3, 5.86, 11.75, 5.5, 11.85], 0.22, 500, 0.7);
  yield* p.until(() => p.rootsIn(4.6, 11.55, 5.75, 11.62) >= 1, 400, 5.2, 11.6, true, 'balcony');
  yield* p.hold(20);
  // reach over to the arm, and from the arm to the pipe
  yield* p.until(() => p.rootsIn(6.75, 11.95, 7.3, 12.17) >= 1, 700, 7.0, 12.35, true, 'basket arm');
  yield* p.hold(20);
  yield* p.until(() => p.rootsIn(7.95, 11.4, 8.25, 13.6) >= 1, 500, 8.3, 12.5, true, 'pipe');
  yield* p.creep([7.86, 12.9], 0.25, 500, 0.7);
  yield* p.until(() => p.sim.drunk.has('gutter'), 400, 7.9, 13.5, true, 'gutter drip');
  yield* p.hold(20);
  // round the gutter's near end and onto it
  yield* p.creep([7.4, 13.42, 7.22, 13.7, 7.4, 14.0], 0.22);
  yield* p.until(() => p.sim.beat >= 4, 300, 8.0, 13.8, true, 'gutter top');
  yield* p.hold(15);
}

/** Up the window column to the right end of the balcony's underside. */
function* underBalcony(p: Pilot): Script {
  yield* p.hold(15);
  // from the window ledge, a short tower to the sill's end, then straight up the stone surround
  const onSurround = () => p.rootsIn(3.9, 6.6, 4.0, 11.4);
  if (onSurround() === 0) {
    if (p.tip().y < 6.2) yield* p.creep([4.08, 5.6], 0.25, 600, 0.9);
    yield* p.until(() => onSurround() >= 2, 600, 4.0, 8.4, true, 'surround');
  }
  yield* p.creep([4.06, 9.0, 4.06, 10.2, 4.06, 10.9], 0.3, 900);
  // onto the balcony's underside and along it to its right end
  yield* p.until(() => p.rootsIn(2.7, 11.35, 5.7, 11.45) >= 1, 500, 4.4, 12.3, true, 'balcony underside');
  yield* p.creep([4.6, 11.33, 5.1, 11.33, 5.5, 11.33], 0.3, 700, 0.9);
  yield* p.rooted(3, 5, 240);
}

/** 3, the bold way: hang from the balcony and swing to the pipe's foot. */
export function* beat3swing(p: Pilot): Script {
  yield* underBalcony(p);
  // let the vine hang: the tail lets go of the wall below as the tip goes down
  yield* p.until(() => p.tip().y < 9.3, 700, 5.85, 8.2, true, 'dangle');
  yield* p.hold(40);
  // pump the swing; at the top of a strong swing, a short burst of growth curls the tip up
  // against the underside of the pipe's jog, where it roots
  const caught = () => p.rootsIn(6.5, 9.5, 8.3, 9.9) >= 1;
  for (let attempt = 0; attempt < 8 && !caught(); attempt++) {
    yield* p.pump(() => caught() || (p.tip().x > 6.2 && p.tip().y > 9.2 && p.tipVel().x > 0), 60 * 40, 1.4, -0.3);
    for (let i = 0; i < 10 && !caught(); i++) {
      p.approach(7.2, 10.9, 30);
      yield p.frame(true);
    }
    for (let i = 0; i < 30 && !caught(); i++) {
      p.approach(7.2, 10.5, 30);
      yield p.frame(false);
    }
  }
  yield* p.until(caught, 60, 7.2, 10.5, false, 'catch the jog');
  // along the underside, round the end, and up the pipe's far face to the leaking hopper
  yield* p.creep([7.6, 9.48, 8.1, 9.45, 8.42, 9.75], 0.25, 500, 0.8);
  yield* p.until(() => p.rootsIn(8.15, 9.9, 8.3, 13.6) >= 1, 400, 8.0, 10.9, true, 'pipe');
  yield* p.creep([8.3, 11.4, 8.3, 12.6], 0.3, 700);
  yield* p.until(() => p.sim.drunk.has('gutter'), 400, 8.3, 13.8, true, 'gutter drip');
  yield* p.hold(20);
  // round the gutter's end and onto it
  yield* p.creep([8.68, 13.42, 8.95, 13.7, 8.75, 14.0], 0.22);
  yield* p.until(() => p.sim.beat >= 4, 300, 7.6, 13.72, true, 'gutter top');
  yield* p.hold(15);
}

/** 4. Fire escape and shop sign: the swinging sign, the cut-off ladder, the platform. */
function* beat4(p: Pilot): Script {
  yield* p.hold(15);
  // reach for the sign and wait until it holds
  yield* p.creep([7.7, 13.98], 0.3);
  yield* p.until(() => p.signRoots() >= 1, 400, 6.4, 14.4, true, 'grab sign');
  yield* p.hold(30);
  // over the top of the board
  yield* p.creep([6.55, 14.95, 5.95, 14.95], 0.3);
  yield* p.hold(20);
  // across to the ladder
  yield* p.until(() => p.rootsIn(4.5, 14.8, 5.1, 17.0) >= 1, 400, 4.7, 15.1, true, 'ladder');
  yield* p.creep([5.09, 15.6, 5.09, 16.55], 0.28);
  yield* p.creep([5.7, 16.3], 0.28);
  yield* p.until(() => p.sim.beat >= 5, 300, 6.6, 16.28, true, 'platform');
  yield* p.creep([7.6, 16.26, 8.8, 16.26], 0.3);
  yield* p.rooted(2, 5, 240);
}

/** 5. Telegraph wire: along the sagging wire to the pole and its rain-filled insulator. */
function* beat5(p: Pilot): Script {
  yield* p.hold(15);
  yield* p.creep([9.95, 16.9], 0.25);
  yield* p.alongRope(0, 1, () => p.tip().x > 18.15, 60 * 40);
  yield* p.until(() => p.sim.drunk.has('insulator'), 500, G.insulator.x + 0.4, G.insulator.y, true, 'insulator');
  yield* p.until(() => p.sim.beat >= 6, 300, 19.6, 17.12, true, 'cross-arm');
  yield* p.hold(20);
}

/** 6. Tree canopy: past three beetles, under the branches where the jaws cannot reach. */
function* beat6(p: Pilot): Script {
  yield* p.hold(20);
  // onto the first branch where the pole's lamp keeps beetles away
  yield* p.creep([20.12, 17.3, 20.22, 17.95], 0.25);
  // straight up past its end to the second branch, and along that one's underside to the tip
  yield* p.until(() => p.rootsIn(19.4, 18.85, 22.6, 18.95) >= 1, 400, 20.25, 19.8, true, 'branch 2');
  yield* p.creep([20, 18.78, 19.5, 18.8, 19.2, 19, 19.22, 19.6], 0.25, 600, 0.9);
  // up to the long third branch: stay underneath
  yield* p.until(() => p.rootsIn(15.2, 20.45, 22.6, 20.55) >= 1, 400, 18.3, 20.9, true, 'branch 3');
  yield* p.creep([17.6, 20.4, 16.6, 20.4, 15.6, 20.4, 15.05, 20.55, 15.06, 21.05], 0.28, 900, 0.9);
  // the tip of the branch is in the lamp's light: beetles turn back before it
  yield* p.until(() => p.sim.beat >= 7, 300, 15.4, 21.0, true, 'treetop');
  yield* p.hold(20);
}

/** 7. Twin lamp: two reaches past the moths, with the lamp's scroll bracket between. */
function* beat7(p: Pilot): Script {
  yield* p.hold(30);
  // first reach: toward the lamp, the lantern held well ahead so the moths gather clear of the tip
  yield* p.growTo(13.4, 20.68, 0.25, 900, 1.2);
  yield* p.land(11.6, 20.36, 11.85, 20.4, 13.35, 20.5, 3, 700);
  yield* p.hold(30);
  // second reach: away from the lamp, to the end of the cornice
  yield* p.until(() => p.rootsIn(10.0, 20.5, 10.4, 21.5) >= 1, 900, 9.6, 20.98, true, 'cornice');
  yield* p.until(() => p.sim.beat >= 8, 200, 9.6, 20.98, false, 'beat 8');
  yield* p.hold(20);
}

/** 8. Cornice and roof: over the snow, up the slated hip, to the leak under the tower. */
function* beat8(p: Pilot): Script {
  yield* p.hold(20);
  yield* p.growBursts(10.42, 21.75, 0.25, () => false);
  yield* p.growBursts(9.95, 22.1, 0.25, () => false);
  yield* p.until(() => p.rootsIn(9.0, 21.7, 10.0, 23.6) >= 2, 600, 9.35, 22.75, true, 'hip');
  // up the hip's edge
  yield* p.creep([9.62, 23.3, 9.47, 24.2, 9.32, 25.1, 9.2, 25.85, 8.9, 26.05], 0.28, 700, 0.9);
  yield* p.until(() => p.sim.drunk.has('leak'), 60 * 30, G.leak.x - 0.3, G.leak.y - 0.1, true, 'leak');
  yield* p.hold(20);
  yield* p.until(() => p.sim.beat >= 9, 600, 7.0, 25.9, true, 'to the chimney');
}

/** 9. Chimney to dormer: the pot rims, the string of lights, and down to the window box. */
function* beat9(p: Pilot): Script {
  yield* p.hold(20);
  yield* p.creep([7.55, 26, 7.33, 26.5, 7.33, 27.5, 7.3, 28.2], 0.28, 700, 0.9);
  yield* p.creep([7.02, 28.18], 0.22, 500, 0.7);
  yield* p.rooted(2, 5, 300);
  // down the string of lights
  yield* p.alongRope(2, -1, () => p.tip().x < 5.75, 60 * 60, 0.14, 3);
  yield* p.hold(20);
  // past the snowy gable and into the window box
  yield* p.growBursts(6.35, 24.3, 0.3, () => false, 1500, 1.0);
  yield* p.growBursts(6.2, 23.2, 0.3, () => false, 1500, 1.0);
  yield* p.until(() => p.sim.state === 'done', 60 * 30, 5.3, 22.45, !p.sim.nibbled, 'window box');
}

export const BEAT_SCRIPTS: ((p: Pilot) => Script)[] = [beat0, beat1, beat2, beat3, beat4, beat5, beat6, beat7, beat8, beat9];
export { G };
