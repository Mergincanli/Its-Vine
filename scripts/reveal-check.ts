// The camera trip to the next bud, in real time with a real mouse: the game waits while the view
// is away, comes back to the same place, goes on growing for a button still held, and a click
// calls the view back early.   npm run build && node scripts/reveal-check.ts
import { createRequire } from 'node:module';
import { serve } from './serve.ts';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const { url, server } = await serve('dist');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 480, height: 600 } });
const errors: string[] = [];
page.on('pageerror', (e: Error) => errors.push(String(e)));
await page.goto(`${url}/?beat=4&mute=1`);
await page.waitForFunction('window.__ready === true', undefined, { timeout: 60000 });
const stats = () => page.evaluate('window.__game.stats()') as Promise<{ gliding: boolean; segs: number; beat: number; cam: number[] }>;
const tick = () => page.evaluate('window.__game.sim.tick') as Promise<number>;
const trip = async (click: boolean) => {
  // stand the vine at the fire escape's bud: the next step opens it
  await page.evaluate('(() => { const g = window.__game; g.restart(4); const s = g.sim; const b = s.level.beats[5].start; s.checkpoint = { x: b.x - 3, y: b.y, dir: b.dir, water: "" }; s.beginResprout("test"); })()');
  await page.mouse.move(300, 150);
  await page.mouse.down();
  await page.waitForFunction('window.__game.stats().gliding', undefined, { timeout: 30000 });
  const [t0, a] = [await tick(), await stats()];
  const from = Date.now();
  if (click) {
    await page.waitForTimeout(700);
    await page.mouse.up();
    await page.mouse.down();
  }
  await page.waitForTimeout(150);
  const t1 = await tick();
  await page.waitForFunction('!window.__game.stats().gliding', undefined, { timeout: 60000 });
  const secs = (Date.now() - from) / 1000;
  const b = await stats();
  await page.waitForFunction(`window.__game.sim.tick > ${t1 + 60}`, undefined, { timeout: 60000 });
  const c = await stats();
  await page.mouse.up();
  const ok = t1 - t0 <= 1 && Math.hypot(b.cam[0] - a.cam[0], b.cam[1] - a.cam[1]) < 0.6 && c.segs > a.segs;
  console.log(`${click ? 'click' : 'whole'} trip: ${ok ? 'OK' : 'FAILED'}  away ${secs.toFixed(1)} s, steps meanwhile ${t1 - t0}, segments ${a.segs} then ${c.segs}, beat ${c.beat}`);
  return ok;
};
const ok = (await trip(false)) && (await trip(true)) && !errors.length;
console.log(errors.length ? errors : 'no errors on the page');
await browser.close();
server.close();
process.exit(ok ? 0 : 1);
