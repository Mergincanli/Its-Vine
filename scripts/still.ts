// One still from the opening or the finale: node scripts/still.ts out.png opening|finale seconds [w h]
import { createRequire } from 'node:module';
import { serve } from './serve.ts';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [out = '/tmp/s.png', what = 'opening', secs = '1.5', w = '864', h = '1080'] = process.argv.slice(2);
const { url, server } = await serve('dist');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: Number(w), height: Number(h) } });
page.on('pageerror', (e: Error) => console.log('[pageerror]', String(e.stack ?? e).slice(0, 500)));
await page.goto(`${url}/?mute=1${what === 'finale' ? '&watch=1' : ''}`);
await page.waitForFunction('window.__ready === true', undefined, { timeout: 60000 });
if (what === 'finale') {
  await page.evaluate('(() => { for (let i = 0; i < 40 && window.__game.phase() !== "finale"; i++) window.__game.advance(200); })()');
  await page.evaluate(`(() => { window.__game.setPhaseTime(${secs} - 2); window.__game.advance(120); })()`);
} else await page.evaluate(`window.__game.advance(${Math.round(Number(secs) * 60)})`);
await page.screenshot({ path: out });
console.log(await page.evaluate('window.__game.stats()'));
await browser.close();
server.close();
