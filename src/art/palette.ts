// Colour keys stored as named roles. Every material reads a role, never a hex value, so
// the whole frame can blend from one key to the next.

export const ROLE_NAMES = [
  'ink', // the one line: a tinted dark
  'dark', // darkest tone; fills the window around the stage
  'wall0', // facade: shadow
  'wall1', // facade: base
  'wall2', // facade: lighter second tone
  'wall3', // facade: highlight details
  'trim0', // sills, hoods, cornices, ironwork: base
  'trim1', // their second tone
  'leaf0', // foliage, dark to light
  'leaf1',
  'leaf2',
  'leaf3',
  'lit', // foliage within reach of a light
  'sky0', // sky, top to horizon
  'sky1',
  'sky2',
  'far0', // distance slabs, nearest to farthest
  'far1',
  'far2',
  'cloud',
  'glow', // flat lighter shapes on the wall around lights
  'pane0', // lit window: pale, middle, deep
  'pane1',
  'pane2',
  'unlit', // dark window
  'lamp0', // lamp core: centre, rim
  'lamp1',
  'warm0', // warm solids (brick): light, dark
  'warm1',
  'red', // the red thread
  'fig0', // the vine's leaves, and their lighter tone near a light
  'fig1',
  'stem0', // vine stem: young, old
  'stem1',
  'dried', // dried trail, tone on tone
  'third', // the third voice
  'room0', // rooms seen through windows
  'room1',
  'frame',
  'pale',
  'ground0', // pavement and the dark street strip
  'ground1',
  'metal0', // slick things: two gradient stops
  'metal1',
  'snow0',
  'snow1',
  'water0',
  'water1',
  'white', // weather, sparkles
  'nb0', // the neighbouring brick house
  'nb1',
  'fg', // foreground silhouettes
  'bloom0', // finale blooms
  'bloom1',
  'soil0', // underground
  'soil1',
  'soil2',
  'skin',
  'coat',
  'halo', // additive light colour
] as const;

export type RoleName = (typeof ROLE_NAMES)[number];
export const ROLE_COUNT = 64;

/** Role name to index. */
export const ROLE = Object.fromEntries(ROLE_NAMES.map((n, i) => [n, i])) as Record<RoleName, number>;

export type RGB = [number, number, number];

export function hex(h: string): RGB {
  const v = parseInt(h.slice(1), 16);
  return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
}

export function toHex(c: RGB): string {
  const f = (v: number) =>
    Math.round(Math.min(1, Math.max(0, v)) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${f(c[0])}${f(c[1])}${f(c[2])}`;
}

export function mix(a: RGB, b: RGB, t: number): RGB {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

const m = (a: string, b: string, t: number): RGB => mix(hex(a), hex(b), t);

export type KeyName = 'plum' | 'teal' | 'orange' | 'cyan' | 'emerald' | 'periwinkle' | 'golden';
export const KEY_NAMES: KeyName[] = ['plum', 'teal', 'orange', 'cyan', 'emerald', 'periwinkle', 'golden'];

export type Palette = Float32Array;

type Spec = Partial<Record<RoleName, string | RGB>>;

function build(spec: Spec): Palette {
  const p = new Float32Array(ROLE_COUNT * 3);
  for (let i = 0; i < ROLE_NAMES.length; i++) {
    const v = spec[ROLE_NAMES[i]];
    if (v === undefined) throw new Error(`palette is missing ${ROLE_NAMES[i]}`);
    const c = typeof v === 'string' ? hex(v) : v;
    p[i * 3] = c[0];
    p[i * 3 + 1] = c[1];
    p[i * 3 + 2] = c[2];
  }
  return p;
}

// Shared by every key (section 7): the neighbouring house and the rooms.
const ROOMS: Spec = { room0: '#154e6b', room1: '#4f5977', frame: '#ad1c0c', pale: '#b8afcd' };

export const KEYS: Record<KeyName, Palette> = {
  // Beat 0. Under the pavement.
  plum: build({
    ...ROOMS,
    ink: '#120e13',
    dark: '#171317',
    wall0: '#1d161f',
    wall1: '#221a26',
    wall2: '#282541',
    wall3: '#503b5c',
    trim0: '#3a2c47',
    trim1: '#503b5c',
    leaf0: '#221a26',
    leaf1: '#35284a',
    leaf2: '#503b5c',
    leaf3: '#84658d',
    lit: '#bd436a',
    sky0: '#171317',
    sky1: '#1c1620',
    sky2: '#221a26',
    far0: '#1d161f',
    far1: '#20182a',
    far2: '#221a26',
    cloud: '#282541',
    glow: '#503b5c',
    pane0: '#c7b2d1',
    pane1: '#bd436a',
    pane2: '#a10813',
    unlit: '#1d161f',
    lamp0: '#fdf6fa',
    lamp1: '#bd436a',
    warm0: '#6e3142',
    warm1: '#3b1c28',
    red: '#a10813',
    fig0: '#9dbe7c',
    fig1: '#cfe3a6',
    stem0: '#6f8a5c',
    stem1: '#4c5c48',
    dried: '#4a3956',
    third: '#c7b2d1',
    ground0: '#171317',
    ground1: '#221a26',
    metal0: '#84658d',
    metal1: '#c7b2d1',
    snow0: '#c7b2d1',
    snow1: '#84658d',
    water0: '#e3d2ea',
    water1: '#bd436a',
    white: '#ffffff',
    nb0: '#902614',
    nb1: '#4a261e',
    fg: '#100c11',
    bloom0: '#bd436a',
    bloom1: '#189fbd',
    soil0: '#171317',
    soil1: '#221a26',
    soil2: '#282541',
    skin: '#c7b2d1',
    coat: '#503b5c',
    halo: '#bd436a',
  }),

  // Beats 1 and 2. Night rain on the street.
  teal: build({
    ...ROOMS,
    ink: '#0c1010',
    dark: '#101414',
    wall0: '#112b29',
    wall1: '#17403f',
    wall2: '#1c4d4d',
    wall3: '#2f7071',
    trim0: '#245c5c',
    trim1: '#48a0a1',
    leaf0: '#112b29',
    leaf1: '#1c4d4d',
    leaf2: '#2f7475',
    leaf3: '#48a0a1',
    lit: '#c98c3f',
    sky0: '#101414',
    sky1: '#112b29',
    sky2: '#1c4d4d',
    far0: '#143432',
    far1: '#184140',
    far2: '#1c4d4d',
    cloud: '#1c4d4d',
    glow: '#2c6c6b',
    pane0: '#f3e4c2',
    pane1: '#c98c3f',
    pane2: '#b22513',
    unlit: '#0f2221',
    lamp0: '#ffffff',
    lamp1: '#e0a04a',
    warm0: '#8a331c',
    warm1: '#461f15',
    red: '#b22513',
    fig0: '#d49b53',
    fig1: '#f0cf8e',
    stem0: '#9a7a48',
    stem1: '#5f5637',
    dried: '#2a6160',
    third: '#92c9d1',
    ground0: '#101414',
    ground1: '#112b29',
    metal0: '#48a0a1',
    metal1: '#92c9d1',
    snow0: '#92c9d1',
    snow1: '#48a0a1',
    water0: '#d6eef0',
    water1: '#48a0a1',
    white: '#ffffff',
    nb0: '#902614',
    nb1: '#4a261e',
    fg: '#0a0f0f',
    bloom0: '#bd436a',
    bloom1: '#189fbd',
    soil0: '#101414',
    soil1: '#112b29',
    soil2: '#1c4d4d',
    skin: '#92c9d1',
    coat: '#461f15',
    halo: '#c98c3f',
  }),

  // Beats 3 and 4. Orange facade against a cyan sky.
  orange: build({
    ...ROOMS,
    ink: '#1a1512',
    dark: '#1a211e',
    wall0: '#44261a',
    wall1: '#753a1e',
    wall2: '#a95127',
    wall3: '#e56525',
    trim0: '#8f4522',
    trim1: '#c85c27',
    leaf0: '#2a2019',
    leaf1: '#44261a',
    leaf2: '#753a1e',
    leaf3: '#a95127',
    lit: '#f0a04a',
    sky0: '#155767',
    sky1: '#189fbd',
    sky2: '#57e1ee',
    far0: '#114653',
    far1: '#156a7e',
    far2: '#1a8aa4',
    cloud: '#7deaf3',
    glow: '#c75f29',
    pane0: '#f8f3e6',
    pane1: '#ee9226',
    pane2: '#d9120b',
    unlit: '#2c1d17',
    lamp0: '#ffffff',
    lamp1: '#ee9226',
    warm0: '#a95127',
    warm1: '#44261a',
    red: '#d9120b',
    fig0: '#57e1ee',
    fig1: '#c2f6f9',
    stem0: '#2aa3b4',
    stem1: '#1b6f7c',
    dried: '#5a2f1c',
    third: '#f8f3e6',
    ground0: '#1a211e',
    ground1: '#2c241d',
    metal0: '#189fbd',
    metal1: '#bdf3f8',
    snow0: '#f8f3e6',
    snow1: '#57e1ee',
    water0: '#eafcff',
    water1: '#57e1ee',
    white: '#ffffff',
    nb0: '#902614',
    nb1: '#4a261e',
    fg: '#141310',
    bloom0: '#bd436a',
    bloom1: '#189fbd',
    soil0: '#1a211e',
    soil1: '#2c241d',
    soil2: '#44261a',
    skin: '#f0c9a0',
    coat: '#155767',
    halo: '#ee9226',
  }),

  // Beat 5. Electric cyan and emerald, wind and mist.
  cyan: build({
    ...ROOMS,
    ink: '#040e11',
    dark: '#051317',
    wall0: '#073136',
    wall1: '#0a4246',
    wall2: '#0c5355',
    wall3: '#0b7b86',
    trim0: '#0a6268',
    trim1: '#0b9aa7',
    leaf0: '#073136',
    leaf1: '#0c5355',
    leaf2: '#0e6f63',
    leaf3: '#16907a',
    lit: '#9dbe7c',
    sky0: '#066881',
    sky1: '#0b9aa7',
    sky2: '#14ccf2',
    far0: '#075564',
    far1: '#087a8c',
    far2: '#0ca2bd',
    cloud: '#62dcf5',
    glow: '#0e8792',
    pane0: '#f8f3e6',
    pane1: '#ee9226',
    pane2: '#c61b08',
    unlit: '#062328',
    lamp0: '#ffffff',
    lamp1: '#ee9226',
    warm0: '#8a331c',
    warm1: '#3a1d17',
    red: '#c61b08',
    fig0: '#d67a4e',
    fig1: '#f3b58c',
    stem0: '#a0623f',
    stem1: '#63412f',
    dried: '#0a6064',
    third: '#9dbe7c',
    ground0: '#051317',
    ground1: '#073136',
    metal0: '#0b9aa7',
    metal1: '#a8ecf9',
    snow0: '#d4f5fb',
    snow1: '#14ccf2',
    water0: '#e8fbff',
    water1: '#14ccf2',
    white: '#ffffff',
    nb0: '#902614',
    nb1: '#4a261e',
    fg: '#030c0f',
    bloom0: '#bd436a',
    bloom1: '#189fbd',
    soil0: '#051317',
    soil1: '#073136',
    soil2: '#0c5355',
    skin: '#a8ecf9',
    coat: '#3a1d17',
    halo: '#ee9226',
  }),

  // Beats 6 and 7. Emerald forest with amber lamp light.
  emerald: build({
    ...ROOMS,
    ink: '#08160f',
    dark: '#0c2117',
    wall0: '#1b1a13',
    wall1: '#2a241a',
    wall2: '#40301f',
    wall3: '#5a3a22',
    trim0: '#4c3520',
    trim1: '#77502c',
    leaf0: '#0c2117',
    leaf1: '#12392a',
    leaf2: '#174630',
    leaf3: '#145839',
    lit: '#cf9447',
    sky0: '#16402f',
    sky1: '#5f8f7c',
    sky2: '#b3c7c5',
    far0: '#0f2e22',
    far1: '#1c4d3a',
    far2: '#3f7260',
    cloud: '#c9d8d6',
    glow: '#77502c',
    pane0: '#ebc695',
    pane1: '#cf9447',
    pane2: '#99582c',
    unlit: '#14180f',
    lamp0: '#ffffff',
    lamp1: '#ebc695',
    warm0: '#5a3a22',
    warm1: '#2a241a',
    red: '#c3232a',
    fig0: '#c3232a',
    fig1: '#ec6a4c',
    stem0: '#8d2a26',
    stem1: '#5a2a22',
    dried: '#3a3320',
    third: '#b3c7c5',
    ground0: '#0c2117',
    ground1: '#12392a',
    metal0: '#5f8f7c',
    metal1: '#b3c7c5',
    snow0: '#dfe9e7',
    snow1: '#b3c7c5',
    water0: '#f2f8f6',
    water1: '#b3c7c5',
    white: '#ffffff',
    nb0: '#902614',
    nb1: '#4a261e',
    fg: '#06130d',
    bloom0: '#bd436a',
    bloom1: '#189fbd',
    soil0: '#0c2117',
    soil1: '#12392a',
    soil2: '#174630',
    skin: '#ebc695',
    coat: '#2a241a',
    halo: '#cf9447',
  }),

  // Beat 8. Periwinkle twilight, pink clouds, first snow.
  periwinkle: build({
    ...ROOMS,
    ink: '#08121a',
    dark: '#0b1923',
    wall0: '#152a45',
    wall1: '#1f3b63',
    wall2: '#38507d',
    wall3: '#516496',
    trim0: '#2c4670',
    trim1: '#6f8ddb',
    leaf0: '#0f2233',
    leaf1: '#1f3b63',
    leaf2: '#38507d',
    leaf3: '#516496',
    lit: '#e39664',
    sky0: '#516496',
    sky1: '#6f8ddb',
    sky2: '#9aa7ed',
    far0: '#2b4370',
    far1: '#445a8e',
    far2: '#6078b8',
    cloud: '#ceb1e5',
    glow: '#516496',
    pane0: '#f8f3e6',
    pane1: '#e39664',
    pane2: '#8b241e',
    unlit: '#101f33',
    lamp0: '#ffffff',
    lamp1: '#e39664',
    warm0: '#8b241e',
    warm1: '#3d1d22',
    red: '#8b241e',
    fig0: '#b22e08',
    fig1: '#e8743a',
    stem0: '#84300f',
    stem1: '#532616',
    dried: '#2c4670',
    third: '#d0a5b1',
    ground0: '#0b1923',
    ground1: '#152a45',
    metal0: '#6f8ddb',
    metal1: '#c9d2f6',
    snow0: '#f1f1fb',
    snow1: '#9aa7ed',
    water0: '#f1f1fb',
    water1: '#9aa7ed',
    white: '#ffffff',
    nb0: '#902614',
    nb1: '#4a261e',
    fg: '#070f17',
    bloom0: '#bd436a',
    bloom1: '#189fbd',
    soil0: '#0b1923',
    soil1: '#152a45',
    soil2: '#1f3b63',
    skin: '#d0a5b1',
    coat: '#3d1d22',
    halo: '#e39664',
  }),

  // Beat 9 and the finale. Golden hour: sunlit warm, shade teal.
  golden: build({
    ...ROOMS,
    ink: '#1c1012',
    dark: '#241516',
    wall0: '#8c220b',
    wall1: '#b4532a',
    wall2: '#cf8448',
    wall3: '#ebc695',
    trim0: '#c06b38',
    trim1: '#e2ab72',
    leaf0: '#092628',
    leaf1: '#11524a',
    leaf2: '#2f7368',
    leaf3: '#5f9088',
    lit: '#ebc695',
    sky0: '#cf8448',
    sky1: '#e3a468',
    sky2: '#f3dcb4',
    far0: '#8a4a2c',
    far1: '#b06a3c',
    far2: '#d09357',
    cloud: '#f6e6c6',
    glow: '#e9b784',
    pane0: '#f8f3e6',
    pane1: '#f0d9a8',
    pane2: '#cf8448',
    unlit: '#3a1b15',
    lamp0: '#ffffff',
    lamp1: '#ebc695',
    warm0: '#8c220b',
    warm1: '#4a1a12',
    red: '#8c220b',
    fig0: '#11524a',
    fig1: '#5f9088',
    stem0: '#0e4039',
    stem1: '#092628',
    dried: '#a55a30',
    third: '#5f9088',
    ground0: '#241516',
    ground1: '#4a1a12',
    metal0: '#5f9088',
    metal1: '#d6e6df',
    snow0: '#fbf4e4',
    snow1: '#ebc695',
    water0: '#fbf4e4',
    water1: '#5f9088',
    white: '#ffffff',
    nb0: '#902614',
    nb1: '#4a261e',
    fg: '#1a0f10',
    bloom0: '#bd436a',
    bloom1: '#189fbd',
    soil0: '#241516',
    soil1: '#4a1a12',
    soil2: '#8c220b',
    skin: '#ebc695',
    coat: '#11524a',
    halo: '#f0c070',
  }),
};

/** Blend two palettes role by role into `out`. */
export function blendPalette(a: Palette, b: Palette, t: number, out: Palette): Palette {
  for (let i = 0; i < out.length; i++) out[i] = a[i] + (b[i] - a[i]) * t;
  return out;
}

export function roleColor(p: Palette, role: number): RGB {
  return [p[role * 3], p[role * 3 + 1], p[role * 3 + 2]];
}

export function roleHex(p: Palette, role: number): string {
  return toHex(roleColor(p, role));
}

/** A colour: one role, or a fixed blend of two. */
export type Tone = number | [number, number, number];

export function toneMix(a: number, b: number, t: number): Tone {
  return [a, b, t];
}

export function toneRGB(p: Palette, t: Tone): RGB {
  if (typeof t === 'number') return roleColor(p, t);
  return mix(roleColor(p, t[0]), roleColor(p, t[1]), t[2]);
}

export { m as mixHex };
