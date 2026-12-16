import { parseMode } from './mode.ts';

const mode = parseMode();
const root = document.getElementById('stage') as HTMLElement;

function say(text: string): void {
  const pre = document.createElement('pre');
  pre.style.cssText = 'position:fixed;left:16px;top:16px;right:16px;margin:0;color:#c7b2d1;font:14px/1.5 Georgia,serif;white-space:pre-wrap';
  pre.textContent = text;
  document.body.appendChild(pre);
}

async function boot(saved: { beat?: number } = {}): Promise<void> {
  const probe = document.createElement('canvas').getContext('webgl2');
  if (!probe) {
    say('Its Vine! needs WebGL 2 to draw, and this browser or viewer has it switched off.');
    return;
  }
  if (mode.gallery) (await import('./scenes/gallery.ts')).start(root, mode);
  else {
    // A host that reloads the page for a new version hands back the beat the player had reached.
    if (mode.beat < 0 && !mode.sandbox && !mode.watch && typeof saved.beat === 'number' && saved.beat > 0) {
      mode.beat = saved.beat;
    }
    await (await import('./scenes/play.ts')).start(root, mode);
  }
}

const hot = (window as unknown as { claude?: { hot?: { ready?: (f: (d: { beat?: number }) => void) => void; data?: { beat?: number } } } }).claude?.hot;
const run = (data: { beat?: number }) => {
  boot(data ?? {}).catch((e) => {
    console.error(e);
    say(String(e?.stack ?? e));
  });
};
if (hot?.ready) hot.ready(run);
else run(hot?.data ?? {});
