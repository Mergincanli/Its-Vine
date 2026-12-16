// The camera decides what the player can reach, because the lantern is clamped to the frame.
import { describe, expect, it } from 'vitest';
import { CameraRig, VIEW_H, VIEW_W } from '../src/sim/camera.ts';
import { DEFAULT_CONFIG } from '../src/sim/config.ts';
import { Sim } from '../src/sim/sim.ts';
import { houseLevel } from '../src/level/house.ts';
import { R, idle } from './helpers.ts';

describe('camera', () => {
  it('shows 12 by 15 units', () => {
    expect(VIEW_W).toBe(12);
    expect(VIEW_H).toBe(15);
  });

  it('keeps a fresh shoot well inside the frame at the seed and at every water, whatever the beat', () => {
    const level = houseLevel();
    const spots = [{ id: 'seed', sx: level.seed.x, sy: level.seed.y, sdir: level.seed.dir }, ...level.waters];
    // late beats included: a fall can send the vine back to an earlier part of the level
    for (const beat of [0, 4, 8, 9]) {
      for (const w of spots) {
        const sim = new Sim(R, level, DEFAULT_CONFIG, { beat });
        sim.checkpoint = { x: w.sx, y: w.sy, dir: w.sdir, water: w.id };
        sim.beginResprout('test');
        for (let i = 0; i < 120 && sim.state !== 'play'; i++) sim.step(idle);
        expect(sim.state).toBe('play');
        const rig = new CameraRig();
        const t = sim.tipPoint();
        rig.snap(sim, t.x, t.y + 1);
        // room to move the lantern at least a unit and a half every way round the tip
        expect(rig.inView(t.x, t.y, -1.5)).toBe(true);
        sim.free();
      }
    }
  });

  it('follows the vine with lag, and never jumps', () => {
    const level = houseLevel();
    const sim = new Sim(R, level, DEFAULT_CONFIG, { beat: 1 });
    const rig = new CameraRig();
    rig.snap(sim, 4, 2);
    let worst = 0;
    for (let i = 0; i < 300; i++) {
      const t = sim.tipPoint();
      const inp = { x: rig.clampX(t.x + 1.2), y: rig.clampY(t.y + 0.6), grow: true, wither: false };
      sim.step(inp);
      const px = rig.x;
      const py = rig.y;
      rig.step(sim, inp.x, inp.y);
      worst = Math.max(worst, Math.hypot(rig.x - px, rig.y - py));
      expect(rig.inView(sim.tipPoint().x, sim.tipPoint().y)).toBe(true);
    }
    expect(worst).toBeLessThan(0.25);
    sim.free();
  });
});
