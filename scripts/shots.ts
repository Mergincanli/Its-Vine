// Saves screenshots of the gallery, the opening, three moments of every beat and the finale
// to shots/, by playing the full-run replay in a real browser. It also proves the replay
// finishes in the built bundle, and checks for pure black or white pixels.
//   npm run build && node scripts/shots.ts [--quick]
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { serve } from './serve.ts';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const quick = process.argv.includes('--quick');
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7) ?? '';
const W = 864;
const H = 1080;
mkdirSync('shots', { recursive: true });
const { url, server } = await serve('dist');
const browser = await chromium.launch();
const report: Record<string, unknown> = {};

async function open(suffix: string) {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  page.on('pageerror', (e: Error) => console.log('[pageerror]', String(e.stack ?? e).slice(0, 500)));
  await page.goto(`${url}/${suffix}`);
  await page.waitForFunction('window.__ready === true', undefined, { timeout: 90000 });
  return page;
}

/** Count pixels that are exactly black or white in a PNG, decoded in the page. */
async function pureCount(page: { evaluate: (fn: string) => Promise<unknown> }, png: Buffer): Promise<{ black: number; white: number }> {
  return (await page.evaluate(`(async () => {
    const img = new Image();
    img.src = 'data:image/png;base64,${png.toString('base64')}';
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data;
    let black = 0, white = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i] === 0 && d[i + 1] === 0 && d[i + 2] === 0) black++;
      else if (d[i] === 255 && d[i + 1] === 255 && d[i + 2] === 255) white++;
    }
    return { black, white };
  })()`)) as { black: number; white: number };
}

if (!only || only === 'gallery') {
  const page = await open('?gallery=1');
  const info = (await page.evaluate('({ count: window.__gallery.count, pages: window.__gallery.pages, keys: window.__gallery.keys })')) as { count: number; pages: number; keys: string[] };
  report.galleryPieces = info.count;
  for (const key of quick ? ['teal'] : info.keys) {
    for (let pg = 0; pg < (quick ? 1 : info.pages); pg++) {
      await page.evaluate(`window.__gallery.show('${key}', ${pg})`);
      await page.waitForTimeout(80);
      await page.screenshot({ path: `shots/gallery-${key}-${pg}.png` });
    }
  }
  await page.close();
  console.log('gallery:', info.count, 'pieces');
}

if (!only || only === 'opening') {
  const page = await open('?mute=1');
  for (const t of [0.9, 2.6, 5.2, 7.9, 10.6]) {
    await page.evaluate(`window.__game.advance(${Math.round(t * 60)})`);
    await page.screenshot({ path: `shots/opening-${t.toFixed(1)}s.png` });
    await page.reload();
    await page.waitForFunction('window.__ready === true', undefined, { timeout: 90000 });
  }
  await page.close();
  console.log('opening done');
}

if (!only || only === 'beats') {
  // pass 1: find where each beat starts and ends
  let page = await open('?watch=1&mute=1');
  const starts: number[] = [0];
  let tick = 0;
  let done = false;
  while (!done && tick < 60 * 400) {
    const st = (await page.evaluate('(() => { window.__game.advance(20); return window.__game.stats(); })()')) as { beat: number; phase: string };
    tick += 20;
    while (starts.length <= st.beat) starts.push(tick);
    if (st.phase === 'finale') done = true;
  }
  report.replayFinishesInBrowser = done;
  report.replayTicks = tick;
  starts.push(tick);
  console.log('replay in browser:', done ? 'finished' : 'DID NOT FINISH', 'ticks', tick, 'beat starts', starts.join(' '));
  // the finale, continuing from the end of the run
  for (const t of [4, 9, 14, 19]) {
    await page.evaluate(`(() => { const g = window.__game; g.setPhaseTime(${t} - 1 / 60); g.advance(1); })()`);
    await page.evaluate(`(() => { const g = window.__game; for (let i = 0; i < 30; i++) g.advance(1); })()`);
    await page.screenshot({ path: `shots/finale-${t}s.png` });
  }
  await page.close();

  // pass 2: three screenshots per beat, with the pure black/white check on each
  page = await open('?watch=1&mute=1');
  const checkPage = await open('?watch=1&mute=1&check=1');
  const wants: { tick: number; name: string }[] = [];
  for (let b = 0; b < starts.length - 1; b++) {
    const a = starts[b];
    const z = starts[b + 1];
    for (const [i, f] of [0.2, 0.55, 0.9].entries()) wants.push({ tick: Math.round(a + (z - a) * f), name: `beat${b}-${i + 1}` });
  }
  let at = 0;
  const pure: Record<string, { black: number; white: number }> = {};
  let draws = 0;
  for (const want of quick ? wants.filter((_, i) => i % 3 === 1) : wants) {
    const n = want.tick - at;
    at = want.tick;
    const st = (await page.evaluate(`(() => { window.__game.advance(${n}); return window.__game.stats(); })()`)) as { calls: number; triangles: number; bodies: number };
    draws = Math.max(draws, st.calls);
    report.maxBodies = Math.max(Number(report.maxBodies ?? 0), st.bodies);
    await page.screenshot({ path: `shots/${want.name}.png` });
    await checkPage.evaluate(`window.__game.advance(${n})`);
    const png = (await checkPage.screenshot({ clip: { x: (W - (H * 4) / 5) / 2, y: 0, width: (H * 4) / 5, height: H } })) as Buffer;
    pure[want.name] = await pureCount(checkPage, png);
  }
  report.maxDrawCalls = draws;
  report.pureBlackWhite = pure;
  const bad = Object.entries(pure).filter(([, v]) => v.black + v.white > 0);
  console.log('max draw calls', draws, ' max bodies', report.maxBodies);
  console.log('pure black/white check:', bad.length === 0 ? 'none found' : `FOUND in ${bad.map(([k, v]) => `${k} (black ${v.black}, white ${v.white})`).join(', ')}`);
  await page.close();
  await checkPage.close();
}

writeFileSync('shots/report.json', JSON.stringify(report, null, 2));
await browser.close();
server.close();
