// Quick look at chosen moments of the full run: node scripts/frames.ts <outdir> [w h] tick,tick,...
import { createRequire } from 'node:module';
import { serve } from './serve.ts';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [dir = '/tmp', ticks = '400', w = '864', h = '1080', extra = '', dpr = '1'] = process.argv.slice(2);
const { url, server } = await serve('dist');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: Number(w), height: Number(h) }, deviceScaleFactor: Number(dpr) });
page.on('pageerror', (e: Error) => console.log('[pageerror]', String(e.stack ?? e).slice(0, 500)));
await page.goto(`${url}/?watch=1&mute=1${extra}`);
await page.waitForFunction('window.__ready === true', undefined, { timeout: 60000 });
let at = 0;
for (const t of ticks.split(',').map(Number)) {
  // steps without drawing, then one drawn step
  const s = await page.evaluate(`(() => { window.__game.advance(${t - at}); return window.__game.stats(); })()`);
  at = t;
  await page.screenshot({ path: `${dir}/t${t}.png` });
  console.log(t, `beat ${s.beat} calls ${s.calls} tris ${(s.triangles / 1000).toFixed(0)}k cam ${s.cam.map((v: number) => v.toFixed(1))}`);
}
await browser.close();
server.close();
