// Dev pages are switched by URL: ?gallery=1 style query strings, or a plain #hash made of
// the same words joined by hyphens (#gallery, #beat-3, #debug-beat-3), for hosts that only
// pass a hash through.

export interface Mode {
  gallery: boolean;
  sandbox: boolean;
  debug: boolean;
  watch: boolean;
  /** Start beat, or -1 for the full game. */
  beat: number;
  /** Colour key for the gallery. */
  key: string;
  /** Hide weather, sparkles, lamp cores and grain (for the pure black/white check). */
  check: boolean;
  /** Skip the opening. */
  skip: boolean;
  /** Mute audio. */
  mute: boolean;
}

export function parseMode(search = location.search, hash = location.hash): Mode {
  const q = new URLSearchParams(search);
  const words = hash.replace(/^#/, '').toLowerCase().split('-').filter(Boolean);
  const has = (w: string) => (q.has(w) && q.get(w) !== '0') || words.includes(w);
  let beat = -1;
  if (q.has('beat')) beat = Number(q.get('beat'));
  const bi = words.indexOf('beat');
  if (bi >= 0 && bi + 1 < words.length) beat = Number(words[bi + 1]);
  if (!Number.isFinite(beat)) beat = -1;
  let key = q.get('key') ?? '';
  const ki = words.indexOf('key');
  if (ki >= 0 && ki + 1 < words.length) key = words[ki + 1];
  return {
    gallery: has('gallery'),
    sandbox: has('sandbox'),
    debug: has('debug'),
    watch: has('watch'),
    beat,
    key,
    check: has('check'),
    skip: has('skip'),
    mute: has('mute'),
  };
}
