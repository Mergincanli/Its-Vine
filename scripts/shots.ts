// Saves screenshots to shots/ from the built game: the gallery, the opening, three moments of
// every beat and the finale. It plays the full-run replay in a real browser, so it also proves
// the replay finishes in the built bundle, and it looks for pure black or white pixels.
//   npm run build && node scripts/shots.ts [part ...]
// Parts: gallery opening beats check finale (default: all). They run side by side.
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { DEFAULT_CONFIG } from '../src/sim/config.ts';
import { loadPhysics } from '../src/sim/physics.ts';
import { unpackInputs, type Replay } from '../src/sim/replay.ts';
import { Sim } from '../src/sim/sim.ts';
import { houseLevel } from '../src/level/house.ts';
import { serve } from './serve.ts';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ALL = ['gallery', 'opening', 'beats', 'check', 'finale'];
const parts = process.argv.slice(2).filter((a) => ALL.includes(a));
const want = parts.length ? parts : ALL;
const W = 864;
const H = 1080;
mkdirSync('shots', { recursive: true });

// Where each beat starts, from the headless sim: the browser then only has to be told where to stop.
const replay = JSON.parse(readFileSync('replays/full.json', 'utf8')) as Replay;
const sim = new Sim(await loadPhysics(), houseLevel(), DEFAULT_CONFIG);
const starts = [0];
let end = 0;
for (const inp of unpackInputs(replay.data)) {
  sim.step(inp);
  while (starts.length <= sim.beat) starts.push(sim.tick);
  if (sim.state === 'done' && !end) end = sim.tick;
}
starts.push(end);
const stops = starts.slice(0, -1).flatMap((a, b) => [0.2, 0.55, 0.9].map((f, i) => ({ tick: Math.round(a + (starts[b + 1] - a) * f), name: `beat${b}-${i + 1}` })));

const { url, server } = await serve('dist');
const report: Record<string, unknown> = {};
type Page = { evaluate: (js: string) => Promise<unknown>; screenshot: (o: object) => Promise<Buffer>; close: () => Promise<void>; reload: () => Promise<void> };

async function open(suffix: string): Promise<{ page: Page; done: () => Promise<void> }> {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  page.on('pageerror', (e: Error) => console.log('[pageerror]', String(e.stack ?? e).slice(0, 500)));
  await page.goto(`${url}/${suffix}`);
  await page.waitForFunction('window.__ready === true', undefined, { timeout: 90000 });
  return { page, done: () => browser.close() };
}

/** Pixels that are exactly black or exactly white. */
const pure = async (page: Page, png: Buffer) =>
  (await page.evaluate(`(async () => {
    const img = new Image(); img.src = 'data:image/png;base64,${png.toString('base64')}'; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data; let black = 0, white = 0; const at = [];
    for (let i = 0; i < d.length; i += 4) { const s = d[i] + d[i + 1] + d[i + 2]; if (s !== 0 && s !== 765) continue; if (s) white++; else black++; if (at.length < 8) at.push([(i / 4) % c.width, Math.floor(i / 4 / c.width)]); }
    return { black, white, at };
  })()`)) as { black: number; white: number; at: number[][] };

const jobs: Record<string, () => Promise<void>> = {
  async gallery() {
    const { page, done } = await open('?gallery=1');
    const info = (await page.evaluate('({ count: window.__gallery.count, pages: window.__gallery.pages, keys: window.__gallery.keys })')) as { count: number; pages: number; keys: string[] };
    report.galleryPieces = info.count;
    // every piece in one key, then one page in each of the others
    for (let pg = 0; pg < info.pages; pg++) {
      await page.evaluate(`window.__gallery.show('teal', ${pg})`);
      await page.screenshot({ path: `shots/gallery-teal-${pg}.png` });
    }
    for (const k of info.keys.filter((q) => q !== 'teal')) {
      await page.evaluate(`window.__gallery.show('${k}', 1)`);
      await page.screenshot({ path: `shots/gallery-${k}-1.png` });
    }
    await done();
  },
  async opening() {
    const { page, done } = await open('?mute=1');
    let at = 0;
    for (const t of [1.7, 2.9, 5.2, 7.9, 10.6]) {
      await page.evaluate(`window.__game.advance(${Math.round((t - at) * 60)})`);
      at = t;
      await page.screenshot({ path: `shots/opening-${t.toFixed(1)}s.png` });
    }
    await done();
  },
  async beats() {
    const { page, done } = await open('?watch=1&mute=1');
    let at = 0;
    const max = { calls: 0, triangles: 0, bodies: 0 };
    let sharp = 1;
    for (const s of stops) {
      const st = (await page.evaluate(`(() => { window.__game.advance(${s.tick - at}); return window.__game.stats(); })()`)) as typeof max & { quality: number };
      sharp = Math.min(sharp, st.quality);
      at = s.tick;
      for (const k of Object.keys(max) as (keyof typeof max)[]) max[k] = Math.max(max[k], st[k]);
      await page.screenshot({ path: `shots/${s.name}.png` });
    }
    if (sharp < 1) throw new Error(`frames were drawn at ${sharp} sharpness: the pictures are not to be trusted`);
    report.max = max;
    await done();
  },
  // The same moments with weather, sparkles and lamp cores marked, so any pure pixel left is a fault.
  async check() {
    const { page, done } = await open('?watch=1&mute=1&check=1');
    let at = 0;
    const found: Record<string, { black: number; white: number; at: number[][] }> = {};
    for (const s of stops.filter((_, i) => i % 3 !== 0)) {
      await page.evaluate(`window.__game.advance(${s.tick - at})`);
      at = s.tick;
      const r = await pure(page, await page.screenshot({}));
      if (r.black + r.white > 0) found[s.name] = r;
    }
    report.pureBlackOrWhite = found;
    await done();
  },
  async finale() {
    const { page, done } = await open('?watch=1&mute=1');
    const phase = await page.evaluate(`(() => { const g = window.__game; g.advance(${end + 30}); return g.phase(); })()`);
    report.replayFinishesInBrowser = phase === 'finale';
    for (const t of [4, 9, 13, 19]) {
      await page.evaluate(`(() => { const g = window.__game; g.setPhaseTime(${t} - 2); g.advance(120); })()`);
      await page.screenshot({ path: `shots/finale-${t}s.png` });
    }
    await done();
  },
};

await Promise.all(want.map((p) => jobs[p]()));
server.close();
// Parts can be run separately: keep what the other parts measured, and nothing from older versions.
const FIELDS = ['galleryPieces', 'replayFinishesInBrowser', 'max', 'pureBlackOrWhite'];
let old: Record<string, unknown> = {};
try {
  old = JSON.parse(readFileSync('shots/report.json', 'utf8'));
} catch {
  /* first run */
}
const merged = Object.fromEntries(FIELDS.map((f) => [f, report[f] ?? old[f]]));
writeFileSync('shots/report.json', JSON.stringify(merged, null, 2) + '\n');
console.log(JSON.stringify(report));
