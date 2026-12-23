// Drives the built game with real mouse events, to prove the input path end to end.
import { createRequire } from 'node:module';
import { serve } from './serve.ts';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const { url, server } = await serve('dist');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 864, height: 1080 } });
page.on('pageerror', (e: Error) => console.log('[pageerror]', String(e.stack ?? e).slice(0, 400)));
await page.goto(`${url}/?beat=1&mute=1`);
await page.waitForFunction('window.__ready === true');
const before = await page.evaluate('window.__game.sim.segs.length');
await page.mouse.move(600, 700);
await page.mouse.down({ button: 'left' });
// wait for simulated time, not wall time: a software renderer can be very slow
const ticks = (n: number) => page.waitForFunction(`window.__game.sim.tick >= ${n}`, undefined, { timeout: 60000 });
await ticks(75);
const mid = await page.evaluate('window.__game.sim.segs.length');
await page.mouse.up({ button: 'left' });
await page.mouse.down({ button: 'right' });
await ticks(130);
const after = await page.evaluate('window.__game.sim.segs.length');
await page.mouse.up({ button: 'right' });
console.log(`segments: start ${before}, after holding left ${mid}, after holding right ${after}`);
console.log(mid > before && after < mid ? 'INPUT OK' : 'INPUT FAILED');
// the sandbox page
await page.goto(`${url}/?sandbox=1&mute=1`);
await page.waitForFunction('window.__ready === true');
await page.mouse.move(380, 500);
await page.mouse.down({ button: 'left' });
await page.waitForTimeout(1800);
await page.mouse.up({ button: 'left' });
await page.screenshot({ path: 'shots/sandbox.png' });
// the hash form of the dev switches
await page.goto(`${url}/#debug-beat-6`);
await page.reload();
await page.waitForFunction('window.__ready === true');
console.log('hash route beat:', await page.evaluate('window.__game.stats().beat'));
await page.evaluate('window.__game.advance(30)');
await page.screenshot({ path: 'shots/debug-beat6.png' });
await browser.close();
server.close();
