// Quick look: build must exist. node scripts/look.ts "<url suffix>" out.png [width height] [js to eval]
import { createRequire } from 'node:module';
import { serve } from './serve.ts';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [suffix = '', out = '/tmp/look.png', w = '864', h = '1080', js = '', clip = '', dpr = '1'] = process.argv.slice(2);
const { url, server } = await serve('dist');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: Number(w), height: Number(h) }, deviceScaleFactor: Number(dpr) });
page.on('console', (m: { type(): string; text(): string }) => {
  if (m.type() === 'error' || m.type() === 'warning') console.log(`[${m.type()}]`, m.text().slice(0, 400));
});
page.on('pageerror', (e: Error) => console.log('[pageerror]', String(e.stack ?? e).slice(0, 600)));
await page.goto(url + '/' + suffix);
await page.waitForFunction('window.__ready === true', undefined, { timeout: 60000 }).catch(() => console.log('not ready after 60 s'));
if (js) console.log('eval ->', JSON.stringify(await page.evaluate(js)));
await page.waitForTimeout(400);
if (clip) {
  const [x, y, cw, ch] = clip.split(',').map(Number);
  await page.screenshot({ path: out, clip: { x, y, width: cw, height: ch } });
} else await page.screenshot({ path: out });
await browser.close();
server.close();
console.log('saved', out);
