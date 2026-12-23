// ?gallery=1 : every kit piece on a plain board, in each colour key.
// Left click steps to the next key. The wheel, or the pointer near the top or bottom
// edge, scrolls the board.

import { KEY_NAMES, ROLE, type KeyName } from '../art/palette.ts';
import { Pen, rect } from '../art/pen.ts';
import { KIT } from '../art/kit/index.ts';
import '../art/kit/all.ts';
import type { Mode } from '../mode.ts';
import { STAGE_H, STAGE_W, Stage } from '../render/stage.ts';

const COLS = 4;
const CELL_W = STAGE_W / COLS;
const CELL_H = 3.4;

export function start(root: HTMLElement, mode: Mode): void {
  const stage = new Stage(root, [
    { name: 'board', parallax: 1 },
    { name: 'pieces', parallax: 1 },
  ]);
  let key = (KEY_NAMES.includes(mode.key as KeyName) ? mode.key : 'teal') as KeyName;
  stage.setKey(key);

  // ?gallery=flora shows one group; anything else shows them all
  const only = new URLSearchParams(location.search).get('gallery') ?? '';
  const some = Object.keys(KIT).filter((id) => KIT[id].group === only);
  const ids = some.length ? some : Object.keys(KIT);
  const rows = Math.ceil(ids.length / COLS);
  const boardH = rows * CELL_H + 1;

  const board = new Pen();
  board.fill(rect(-2, -boardH - 2, STAGE_W + 2, 4), ROLE.wall1);
  for (let r = 0; r <= rows; r++) board.line([0.2, -r * CELL_H, STAGE_W - 0.2, -r * CELL_H], false, 1, ROLE.wall2);
  stage.addStatic('board', board.ops);

  const pen = new Pen();
  const labels: { el: HTMLElement; x: number; y: number }[] = [];
  const holder = document.createElement('div');
  holder.style.cssText = 'position:fixed;inset:0;pointer-events:none;font:11px/1.2 Georgia,serif;letter-spacing:.04em';
  root.appendChild(holder);
  ids.forEach((id, i) => {
    const p = KIT[id];
    const col = i % COLS;
    const row = Math.floor(i / COLS);
    const cx = (col + 0.5) * CELL_W;
    const by = -(row + 1) * CELL_H + 0.42;
    const s = Math.min(1, (CELL_W - 0.3) / p.w, (CELL_H - 0.7) / p.h);
    pen.push(cx, by, 0, s);
    p.draw(pen, { ...(p.sample ?? {}) });
    pen.pop();
    const el = document.createElement('div');
    el.textContent = id;
    el.style.cssText = 'position:absolute;transform:translate(-50%,0);white-space:nowrap';
    holder.appendChild(el);
    labels.push({ el, x: cx, y: by - 0.12 });
  });
  stage.addStatic('pieces', pen.ops);
  stage.addTexts('pieces', pen.texts);

  const chip = document.createElement('div');
  chip.style.cssText = 'position:fixed;left:50%;top:8px;transform:translateX(-50%);font:13px/1 Georgia,serif;letter-spacing:.12em;pointer-events:none';
  root.appendChild(chip);

  const top = -STAGE_H / 2 + 0.2;
  const bottom = Math.min(top, -boardH + STAGE_H / 2);
  stage.view.x = STAGE_W / 2;
  stage.view.y = top;
  let pointerV = 0.5;
  let last = performance.now();

  window.addEventListener('wheel', (e) => {
    stage.view.y = Math.max(bottom, Math.min(top, stage.view.y - e.deltaY * 0.01));
  });
  window.addEventListener('pointermove', (e) => {
    const r = stage.canvas.getBoundingClientRect();
    pointerV = (e.clientY - r.top) / r.height;
  });
  window.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    key = KEY_NAMES[(KEY_NAMES.indexOf(key) + 1) % KEY_NAMES.length];
    stage.setKey(key);
  });
  window.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('resize', () => stage.resize());

  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (pointerV < 0.06) stage.view.y = Math.min(top, stage.view.y + dt * 9);
    if (pointerV > 0.94) stage.view.y = Math.max(bottom, stage.view.y - dt * 9);
    draw(dt);
    requestAnimationFrame(frame);
  };
  const draw = (dt: number) => {
    stage.setLights([{ x: stage.view.x - 3 + Math.sin(stage.time * 0.5) * 2, y: stage.view.y, r: 1.6, s: 1 }]);
    stage.render(dt);
    const r = stage.canvas.getBoundingClientRect();
    const ink = stage.pal[ROLE.wall3 * 3] + stage.pal[ROLE.wall3 * 3 + 1] + stage.pal[ROLE.wall3 * 3 + 2] > 1.2 ? '#fff' : '#ddd';
    holder.style.color = ink;
    chip.style.color = ink;
    chip.textContent = `${key.toUpperCase()}  ·  ${ids.length} PIECES  ·  CLICK FOR NEXT KEY`;
    for (const l of labels) {
      const u = (l.x - stage.view.x) / STAGE_W + 0.5;
      const v = 0.5 - (l.y - stage.view.y) / STAGE_H;
      l.el.style.left = `${r.left + u * r.width}px`;
      l.el.style.top = `${r.top + v * r.height}px`;
      l.el.style.display = v > 0.02 && v < 0.99 ? 'block' : 'none';
    }
  };
  requestAnimationFrame(frame);

  // Hooks for the screenshot script.
  (window as unknown as Record<string, unknown>).__gallery = {
    count: ids.length,
    pages: Math.max(1, Math.ceil((top - bottom) / (STAGE_H - CELL_H)) + 1),
    keys: KEY_NAMES,
    show(k: KeyName, page: number) {
      key = k;
      stage.setKey(k);
      stage.view.y = Math.max(bottom, top - page * (STAGE_H - CELL_H));
      pointerV = 0.5;
      draw(0);
    },
    stats: () => stage.stats,
  };
  (window as unknown as Record<string, unknown>).__ready = true;
}
