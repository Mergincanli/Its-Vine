// Draw a level and a strobe of vine frames to an SVG, then rasterise it to a PNG to look at.
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Frame } from '../src/sim/pilot.ts';
import type { Level, Shape } from '../src/sim/types.ts';

const TAG_FILL: Record<string, string> = { grip: '#8d8d8d', slip: '#9fd6e8', bounce: '#e8b06a' };

function shapeSvg(s: Shape, fill: string): string {
  switch (s.t) {
    case 'box':
      return `<rect x="${s.x - s.w / 2}" y="${-s.y - s.h / 2}" width="${s.w}" height="${s.h}" fill="${fill}" stroke="#333" stroke-width="0.02" transform="rotate(${(-(s.rot ?? 0) * 180) / Math.PI} ${s.x} ${-s.y})"/>`;
    case 'circle':
      return `<circle cx="${s.x}" cy="${-s.y}" r="${s.r}" fill="${fill}" stroke="#333" stroke-width="0.02"/>`;
    case 'cap':
      return `<line x1="${s.ax}" y1="${-s.ay}" x2="${s.bx}" y2="${-s.by}" stroke="${fill}" stroke-width="${s.r * 2}" stroke-linecap="round"/>`;
    case 'poly': {
      const p: string[] = [];
      for (let i = 0; i < s.pts.length; i += 2) p.push(`${s.pts[i]},${-s.pts[i + 1]}`);
      return `<polygon points="${p.join(' ')}" fill="${fill}" stroke="#333" stroke-width="0.02"/>`;
    }
  }
}

export interface VizOpts {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  scale?: number;
  extra?: string;
}

export function strobeSvg(level: Level, frames: Frame[], o: VizOpts): string {
  const sc = o.scale ?? 60;
  const w = (o.x1 - o.x0) * sc;
  const h = (o.y1 - o.y0) * sc;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${o.x0} ${-o.y1} ${o.x1 - o.x0} ${o.y1 - o.y0}">`;
  s += `<rect x="${o.x0}" y="${-o.y1}" width="${o.x1 - o.x0}" height="${o.y1 - o.y0}" fill="#f4f1ea"/>`;
  for (let x = Math.ceil(o.x0); x <= o.x1; x++)
    s += `<line x1="${x}" y1="${-o.y1}" x2="${x}" y2="${-o.y0}" stroke="#ddd" stroke-width="${x % 5 === 0 ? 0.03 : 0.012}"/><text x="${x + 0.04}" y="${-o.y0 - 0.06}" font-size="0.22" fill="#999">${x}</text>`;
  for (let y = Math.ceil(o.y0); y <= o.y1; y++)
    s += `<line x1="${o.x0}" y1="${-y}" x2="${o.x1}" y2="${-y}" stroke="#ddd" stroke-width="${y % 5 === 0 ? 0.03 : 0.012}"/><text x="${o.x0 + 0.04}" y="${-y - 0.04}" font-size="0.22" fill="#999">${y}</text>`;
  for (const p of level.pieces) for (const sh of p.shapes) s += shapeSvg(sh, TAG_FILL[p.tag]);
  for (const r of level.ropes)
    s += `<line x1="${r.ax}" y1="${-r.ay}" x2="${r.bx}" y2="${-r.by}" stroke="#c33" stroke-width="0.04" stroke-dasharray="0.1 0.1"/>`;
  for (const wt of level.waters) s += `<circle cx="${wt.x}" cy="${-wt.y}" r="${wt.r}" fill="#3aa0ff" opacity="0.5"/>`;
  for (const b of level.beats)
    s += `<rect x="${b.zone.x0}" y="${-b.zone.y1}" width="${b.zone.x1 - b.zone.x0}" height="${b.zone.y1 - b.zone.y0}" fill="none" stroke="#e0a" stroke-width="0.03" stroke-dasharray="0.1 0.1"/><text x="${b.zone.x0}" y="${-b.zone.y1 - 0.05}" font-size="0.25" fill="#e0a">${b.n}</text>`;
  s += `<rect x="${level.goal.x0}" y="${-level.goal.y1}" width="${level.goal.x1 - level.goal.x0}" height="${level.goal.y1 - level.goal.y0}" fill="#fc0" opacity="0.4"/>`;
  frames.forEach((f, i) => {
    const t = frames.length > 1 ? i / (frames.length - 1) : 1;
    const col = `hsl(${Math.round(260 - 220 * t)} 80% ${Math.round(38 + 10 * t)}%)`;
    const p: string[] = [];
    for (let k = 0; k < f.pts.length; k += 2) p.push(`${f.pts[k].toFixed(3)},${(-f.pts[k + 1]).toFixed(3)}`);
    s += `<polyline points="${p.join(' ')}" fill="none" stroke="${col}" stroke-width="${i === frames.length - 1 ? 0.09 : 0.045}" stroke-linecap="round" stroke-linejoin="round" opacity="${i === frames.length - 1 ? 1 : 0.55}"/>`;
    for (let k = 0; k < f.roots.length; k += 2)
      s += `<circle cx="${f.roots[k]}" cy="${-f.roots[k + 1]}" r="0.04" fill="#111"/>`;
    s += `<circle cx="${f.lx}" cy="${-f.ly}" r="0.07" fill="${f.grow ? '#f80' : 'none'}" stroke="#f80" stroke-width="0.02"/>`;
  });
  if (o.extra) s += o.extra;
  return s + '</svg>';
}

export async function svgToPng(svg: string, out: string): Promise<void> {
  const require = createRequire(import.meta.url);
  const { chromium } = require('playwright');
  const m = /width="([\d.]+)" height="([\d.]+)"/.exec(svg);
  const w = Math.ceil(Number(m?.[1] ?? 800));
  const h = Math.ceil(Number(m?.[2] ?? 600));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.setContent(`<body style="margin:0">${svg}</body>`);
  await page.screenshot({ path: out });
  await browser.close();
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out.replace(/\.png$/, '.svg'), svg);
}
