// The ending in the real page, every frame a 60 Hz screen would show: does anything throw, does
// any frame take too long, does the vine stay on the wall? Every frame is built; one in twenty,
// and each of the first as the window box opens, is also painted, which is slow without a graphics card.
//   npm run build && node scripts/ending.ts [player] [folder for pictures]
// DIST=<folder> checks another build.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { houseLevel } from '../src/level/house.ts';
import { DEFAULT_CONFIG } from '../src/sim/config.ts';
import { loadPhysics } from '../src/sim/physics.ts';
import { Sim } from '../src/sim/sim.ts';
import { clumsyFinish } from '../tests/helpers.ts';
import { serve } from './serve.ts';

const { chromium } = createRequire(import.meta.url)('playwright');
const [player = '2', shots] = process.argv.slice(2);
const sim = new Sim(await loadPhysics(), houseLevel(), DEFAULT_CONFIG, { beat: 9 });
const inputs = clumsyFinish(sim, Number(player));
const { url, server } = await serve(process.env.DIST ?? 'dist');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 480, height: 600 } });
await page.goto(`${url}/#beat-9`);
await page.waitForFunction('window.__ready === true', undefined, { timeout: 60000 });
const run = (js: string) => page.evaluate(js) as Promise<{ error: string; worst: number; at: number; tris: number; low: number; png: string }>;
let bad = '';
try {
  await run(`(() => {
    const g = window.__game, inputs = ${JSON.stringify(inputs.map((i) => ({ ...i, x: +i.x, y: +i.y })))};
    g.advance(0); g.restart(9);
    for (const i of inputs.slice(0, -1)) g.sim.step(i);
    g.advance(1, inputs[inputs.length - 1]);
    if (g.phase() !== 'finale') throw new Error('the ending did not start');
  })()`);
  for (let s = 0; s < 18 && !bad; s++) {
    const r = await run(`(() => {
      const g = window.__game, paint = g.stage.render, out = { error: '', worst: 0, at: 0, tris: 0, low: 0, png: '' };
      try {
        for (let i = 1; i <= 60; i++) {
          const painted = i % 20 === 0 || (${s} === 3 && i > 16 && i < 24);
          g.stage.render = painted ? paint : () => {};
          const t = performance.now();
          g.advance(1);
          const ms = painted ? 0 : performance.now() - t;
          if (ms > out.worst) { out.worst = ms; out.at = ${s} + i / 60; }
          out.tris = Math.max(out.tris, g.stage.stats.triangles);
        }
        if (${JSON.stringify(!!shots)}) out.png = g.stage.canvas.toDataURL('image/png');
      } catch (e) { out.error = String(e); }
      g.stage.render = paint;
      out.low = Math.min(...g.sim.segs.map((q) => q.y));
      return out;
    })()`);
    if (shots && r.png) writeFileSync(`${shots}/ending-${player}-${String(s + 1).padStart(2, '0')}.png`, Buffer.from(r.png.split(',')[1], 'base64'));
    console.log(`${String(s + 1).padStart(2)} s  slowest frame to build ${r.worst.toFixed(0).padStart(4)} ms at ${r.at.toFixed(2)} s  ${(r.tris / 1000).toFixed(0)}k triangles  lowest part of the vine ${r.low.toFixed(1)}`);
    if (r.error) bad = r.error;
    else if (r.worst > 1000) bad = `a frame that took ${r.worst.toFixed(0)} ms to build`;
    else if (r.tris > 2_000_000) bad = `${r.tris} triangles in one frame`;
    else if (r.low < 14) bad = 'the vine fell off the wall';
  }
  // the curl on the credits invites a click, which plants a new seed
  if (!bad) {
    await page.mouse.click(240, 300);
    const again = await page.evaluate('({ phase: window.__game.phase(), beat: window.__game.sim.beat, state: window.__game.sim.state })');
    console.log('after a click:', JSON.stringify(again));
    if (again.phase !== 'play' || again.beat !== 0 || again.state !== 'play') bad = 'a click on the credits did not start again';
  }
} catch (e) {
  bad = String(e);
}
console.log(bad ? `FAIL: ${bad}` : 'OK');
await browser.close();
server.close();
process.exit(bad ? 1 : 0);
