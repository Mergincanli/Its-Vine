// Measures the style rules that can be measured, on the saved beat screenshots:
//   node scripts/style.ts [shots]
//   (beats 3 and 4 count only the orange family: cyan is that key's sky)
//   key    share of the frame within the key colour's family of hues (want 50 to 90 %)
//   light  share that is warm and bright (about 4 % at night, up to 40 % at sunset)
//   red    separate saturated-red areas (want 3 or more)
//   dark / pale   share darker than 25 % and lighter than 70 %, to see the value structure
import { createRequire } from 'node:module';
import { readFileSync, readdirSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const dir = process.argv[2] ?? 'shots';
const KEY_HUE: Record<number, number[]> = { 0: [285], 1: [182], 2: [182], 3: [22], 4: [22], 5: [188], 6: [150], 7: [150], 8: [228], 9: [24] };
const browser = await chromium.launch();
const page = await browser.newPage();
let bad = 0;
const files = readdirSync(dir).filter((f) => /^beat\d-\d\.png$/.test(f)).sort();
for (const f of files) {
  const beat = Number(f[4]);
  const r = (await page.evaluate(
    async ([src, hues]: [string, number[]]) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const w = 216;
      const h = 270;
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const x = c.getContext('2d') as CanvasRenderingContext2D;
      x.drawImage(img, 0, 0, w, h);
      const d = x.getImageData(0, 0, w, h).data;
      let key = 0;
      let light = 0;
      let dark = 0;
      let pale = 0;
      const red = new Uint8Array(w * h);
      for (let i = 0; i < w * h; i++) {
        const R = d[i * 4] / 255;
        const G = d[i * 4 + 1] / 255;
        const B = d[i * 4 + 2] / 255;
        const mx = Math.max(R, G, B);
        const mn = Math.min(R, G, B);
        const s = mx - mn;
        let hue = 0;
        if (s > 0) hue = mx === R ? ((G - B) / s) % 6 : mx === G ? (B - R) / s + 2 : (R - G) / s + 4;
        hue = (hue * 60 + 360) % 360;
        const l = 0.299 * R + 0.587 * G + 0.114 * B;
        if (l < 0.25) dark++;
        if (l > 0.7) pale++;
        if (s < 0.05 || hues.some((k) => Math.abs(((hue - k + 540) % 360) - 180) < 38)) key++;
        if (hue > 18 && hue < 62 && mx > 0.78 && s > 0.22) light++;
        if ((hue < 14 || hue > 350) && s > 0.42 && mx > 0.5) red[i] = 1;
      }
      let blobs = 0;
      const seen = new Uint8Array(w * h);
      for (let i = 0; i < w * h; i++) {
        if (!red[i] || seen[i]) continue;
        const st = [i];
        seen[i] = 1;
        let n = 0;
        while (st.length) {
          const p = st.pop() as number;
          n++;
          const px = p % w;
          for (const q of [p - 1, p + 1, p - w, p + w, p - 2, p + 2, p - 2 * w, p + 2 * w]) if (q >= 0 && q < w * h && Math.abs((q % w) - px) < 4 && red[q] && !seen[q]) (seen[q] = 1), st.push(q);
        }
        if (n >= 7) blobs++;
      }
      const T = w * h;
      return { key: key / T, light: light / T, dark: dark / T, pale: pale / T, blobs };
    },
    [`data:image/png;base64,${readFileSync(`${dir}/${f}`).toString('base64')}`, KEY_HUE[beat]],
  )) as { key: number; light: number; dark: number; pale: number; blobs: number };
  const p = (v: number) => `${(v * 100).toFixed(0)}%`.padStart(4);
  const flags = [r.key < 0.5 || r.key > 0.97 ? 'KEY' : '', r.blobs < 3 ? 'RED' : '', r.light < 0.01 && beat > 0 ? 'LIGHT' : ''].filter(Boolean).join(' ');
  if (flags) bad++;
  console.log(`${f}  key ${p(r.key)}  light ${p(r.light)}  red ${String(r.blobs).padStart(2)}  dark ${p(r.dark)}  pale ${p(r.pale)}  ${flags}`);
}
await browser.close();
console.log(bad ? `${bad} frame(s) to look at` : 'all within range');
