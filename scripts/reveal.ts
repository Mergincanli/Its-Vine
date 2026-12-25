// Pictures of what happens at a checkpoint: plays the recorded climb in a browser to the moment a
// bud opens, then lets the camera go. Files: shots/reveal-<beat>-<seconds>.png
//   npm run build && node scripts/reveal.ts [beat ...] [--at=0.3,1.2,2.2] [--dir=shots]
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { DEFAULT_CONFIG } from '../src/sim/config.ts';
import { loadPhysics } from '../src/sim/physics.ts';
import { unpackInputs, type Replay } from '../src/sim/replay.ts';
import { Sim } from '../src/sim/sim.ts';
import { houseLevel } from '../src/level/house.ts';
import { serve } from './serve.ts';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const args = process.argv.slice(2);
const opt = (k: string, d: string) => args.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d;
const beats = args.filter((a) => /^\d$/.test(a)).map(Number);
const want = beats.length ? beats : [1, 2, 3, 4, 5, 6, 7, 8, 9];
const at = opt('at', '0.3,1.2,2.2').split(',').map(Number);
const dir = opt('dir', 'shots');
mkdirSync(dir, { recursive: true });
const sim = new Sim(await loadPhysics(), houseLevel(), DEFAULT_CONFIG);
const starts: number[] = [0];
for (const inp of unpackInputs((JSON.parse(readFileSync('replays/full.json', 'utf8')) as Replay).data)) {
  sim.step(inp);
  while (starts.length <= sim.beat) starts.push(sim.tick);
}
const { url, server } = await serve('dist');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 864, height: 1080 } });
page.on('pageerror', (e: Error) => console.log('[pageerror]', String(e.stack ?? e).slice(0, 500)));
await page.goto(`${url}/?watch=1&mute=1`);
await page.waitForFunction('window.__ready === true', undefined, { timeout: 90000 });
for (const b of want) {
  await page.evaluate(`(() => { const g = window.__game; g.glide(false); g.advance(${starts[b] - 1} - g.sim.tick); g.glide(true); })()`);
  let t = 0;
  for (const s of at) {
    const st = (await page.evaluate(`(() => { window.__game.advance(${Math.round((s - t) * 60)}); return window.__game.stats(); })()`)) as Record<string, unknown>;
    t = s;
    await page.screenshot({ path: `${dir}/reveal-${b}-${s}.png` });
    console.log(b, s, 'beat', st.beat, 'bud', st.bud, 'gliding', st.gliding, 'calls', st.calls);
  }
}
await browser.close();
server.close();
