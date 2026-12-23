// Colour keys stored as named roles. Every material reads a role, never a hex value, so
// the whole frame can blend from one key to the next.
//
// Value structure, the same in every key: the sky and the mist are pale, the house and the
// trees are dark masses against it, and the light is small and warm.

export const ROLE_NAMES = [
  'ink', // the one line: a tinted dark
  'dark', // darkest tone; fills the window around the stage
  'wall0', // facade: shadow side
  'wall1', // facade: base
  'wall2', // facade: lighter flat tone (moonlit side)
  'wall3', // facade: brightest detail
  'trim0', // things that hold: base
  'trim1', // things that hold: their lit top face
  'leaf0', // foliage, dark to light
  'leaf1',
  'leaf2',
  'leaf3',
  'lit0', // the same four tones when a light reaches them
  'lit1',
  'lit2',
  'lit3',
  'sky0', // sky, top to horizon
  'sky1',
  'sky2',
  'far0', // distance slabs, nearest to farthest
  'far1',
  'far2',
  'cloud',
  'glow', // stepped light on walls
  'pane0', // lit window: pale, middle, deep
  'pane1',
  'pane2',
  'unlit', // dark window
  'lamp0', // lamp core: centre, rim
  'lamp1',
  'warm0', // warm solids (brick): light, dark
  'warm1',
  'red', // the red thread
  'fig0', // the vine's leaves: base, light, dark
  'fig1',
  'fig2',
  'stem0', // vine stem: young, old
  'stem1',
  'dried', // dried trail, tone on tone
  'third', // the third voice
  'room0', // rooms seen through windows
  'room1',
  'frame',
  'pale',
  'ground0', // the dark street strip, the pavement
  'ground1',
  'metal0', // slick things: two gradient stops
  'metal1',
  'snow0',
  'snow1',
  'water0',
  'water1',
  'white', // weather, sparkles
  'nb0', // the neighbouring brick house: lit face, shade
  'nb1',
  'fg', // foreground silhouettes
  'bloom0', // finale blooms
  'bloom1',
  'soil0', // underground: open burrow, soil, stones
  'soil1',
  'soil2',
  'skin',
  'coat',
  'halo', // additive light colour
  'grip0', // solids that hold: body, lit lip, shaded side
  'grip1',
  'grip2',
  'moss0', // the moss that grows wherever the vine can hold, the same green in every key
  'moss1',
  'petal0', // the flower of the stretch: base, light, deep
  'petal1',
  'petal2',
  'bud0', // its companion flower: base, light
  'bud1',
  'vivid0', // the fresh leaf that lifts a planting: middle, light
  'vivid1',
] as const;

export type RoleName = (typeof ROLE_NAMES)[number];
export const ROLE_COUNT = ROLE_NAMES.length;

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

export type KeyName = 'plum' | 'teal' | 'orange' | 'cyan' | 'emerald' | 'periwinkle' | 'golden';
export const KEY_NAMES: KeyName[] = ['plum', 'teal', 'orange', 'cyan', 'emerald', 'periwinkle', 'golden'];

export type Palette = Float32Array;

type Spec = Record<RoleName, string>;

/** "a b c" fills consecutive roles, so a key can be read as a table. */
function build(rows: Record<string, string>): Palette {
  const spec: Partial<Spec> = {};
  for (const [names, values] of Object.entries(rows)) {
    const n = names.split(' ');
    const v = values.split(' ');
    if (n.length !== v.length) throw new Error(`palette row ${names} has ${v.length} values`);
    n.forEach((name, i) => {
      if (!(name in ROLE)) throw new Error(`no role ${name}`);
      spec[name as RoleName] = v[i];
    });
  }
  const p = new Float32Array(ROLE_COUNT * 3);
  for (let i = 0; i < ROLE_NAMES.length; i++) {
    const v = spec[ROLE_NAMES[i]];
    if (v === undefined) throw new Error(`palette is missing ${ROLE_NAMES[i]}`);
    p.set(hex(v), i * 3);
  }
  return p;
}

// Shared by every key (section 7): the neighbouring house and the rooms.
const SHARED = {
  'room0 room1 frame pale': '#154e6b #4f5977 #ad1c0c #b8afcd',
  white: '#ffffff',
  'bloom0 bloom1': '#bd436a #189fbd',
};

export const KEYS: Record<KeyName, Palette> = {
  // Beat 0. Under the pavement: a lavender burrow in plum soil.
  plum: build({
    ...SHARED,
    'ink dark': '#130d16 #171317',
    'wall0 wall1 wall2 wall3': '#1d1623 #282541 #3a2f55 #503b5c',
    'trim0 trim1': '#6a4c78 #a583b0',
    'leaf0 leaf1 leaf2 leaf3': '#241a33 #3f2f5c #5f477c #9674ab',
    'lit0 lit1 lit2 lit3': '#4a1f3a #8c2f55 #bd436a #e88aa6',
    'sky0 sky1 sky2': '#221a26 #2f2440 #503b5c',
    'far0 far1 far2 cloud glow': '#282541 #33294c #45365c #84658d #7d4a72',
    'pane0 pane1 pane2 unlit': '#fbe3d2 #ee8f7a #a10813 #1d161f',
    'lamp0 lamp1': '#fff3f6 #ff9dba',
    'warm0 warm1 red': '#6e3142 #3b1c28 #c01624',
    'fig0 fig1 fig2': '#9dbe7c #d4e8a8 #5f8152',
    'stem0 stem1 dried': '#7f9f64 #4f6b4a #6a5178',
    third: '#c7b2d1',
    'ground0 ground1': '#171317 #2a2036',
    'metal0 metal1': '#84658d #d9c8e2',
    'snow0 snow1 water0 water1': '#c7b2d1 #84658d #f4d9e4 #ff7fa6',
    'nb0 nb1 fg': '#902614 #4a261e #0f0a12',
    'soil0 soil1 soil2': '#5a4269 #1e1626 #30263e',
    'skin coat halo': '#e2c2c8 #503b5c #ff7fa6',
    'grip0 grip1 grip2': '#8d6aa3 #e2c4ee #5f4676',
    'moss0 moss1': '#5f8a4a #c8ea8a',
    'petal0 petal1 petal2': '#f07fb0 #ffd0e2 #a83c74',
    'bud0 bud1': '#6fd0c4 #d8fbee',
    'vivid0 vivid1': '#4f8f6a #9fdc9a',
  }),

  // Beats 1 and 2. Night rain: a dark teal house against pale wet mist.
  teal: build({
    ...SHARED,
    'ink dark': '#071213 #0c1a1b',
    'wall0 wall1 wall2 wall3': '#0f2a2b #163a3b #1f5152 #2f6f70',
    'trim0 trim1': '#2b6a6b #67b4b3',
    'leaf0 leaf1 leaf2 leaf3': '#0d2a2c #17524d #2c8a7a #62c4ac',
    'lit0 lit1 lit2 lit3': '#4a2a12 #8a5520 #c98c3f #f2c878',
    'sky0 sky1 sky2': '#1f5c60 #48a0a1 #a9d8da',
    'far0 far1 far2 cloud glow': '#2c7478 #4d989b #74b7ba #c5e6e6 #3d7d74',
    'pane0 pane1 pane2 unlit': '#fbe9b8 #f0a83f #b8541a #143638',
    'lamp0 lamp1': '#fff6dc #f5b04a',
    'warm0 warm1 red': '#8a331c #461f15 #c92a16',
    'fig0 fig1 fig2': '#e0a04c #fbdc94 #a8662a',
    'stem0 stem1 dried': '#c98c3f #7c5526 #3c8583',
    third: '#cfeaec',
    'ground0 ground1': '#0c1f20 #1d4748',
    'metal0 metal1': '#5fb3b5 #dff4f3',
    'snow0 snow1 water0 water1': '#dff4f3 #92c9d1 #d6eeec #7fd0d2',
    'nb0 nb1 fg': '#8a2c1a #46211c #071011',
    'soil0 soil1 soil2': '#1c4d4d #101f20 #17302f',
    'skin coat halo': '#e8c7a6 #461f15 #f0a040',
    'grip0 grip1 grip2': '#6fb0a8 #d3efda #3f7f7c',
    'moss0 moss1': '#5f9a4a #c4e87a',
    'petal0 petal1 petal2': '#e0567e #ffb3c4 #9a2450',
    'bud0 bud1': '#6f8fe0 #c9dcff',
    'vivid0 vivid1': '#2f9a6c #8be0a0',
  }),

  // Beats 3 and 4. The facade burns orange against a cyan evening.
  orange: build({
    ...SHARED,
    'ink dark': '#1c0f0c #1a211e',
    'wall0 wall1 wall2 wall3': '#4a2418 #7c3a1c #a95127 #d9692c',
    'trim0 trim1': '#c25a26 #f6a457',
    'leaf0 leaf1 leaf2 leaf3': '#0f3038 #146070 #1f95a0 #5fd0cf',
    'lit0 lit1 lit2 lit3': '#7a3210 #c8641c #f29a3a #ffd98a',
    'sky0 sky1 sky2': '#137f9c #31b9d2 #b8f0ee',
    'far0 far1 far2 cloud glow': '#1a7f97 #37a6bb #6cc9d6 #c9eeea #d97a35',
    'pane0 pane1 pane2 unlit': '#f4e6c0 #f6ad3c #d2471a #3c2420',
    'lamp0 lamp1': '#fff7df #ffb347',
    'warm0 warm1 red': '#a95127 #44261a #d9120b',
    'fig0 fig1 fig2': '#4fd6e4 #c8f8f6 #1f93a6',
    'stem0 stem1 dried': '#38bccc #18707f #d0793d',
    third: '#f8f3e6',
    'ground0 ground1': '#1a211e #3a241a',
    'metal0 metal1': '#45b9cb #d0ecea',
    'snow0 snow1 water0 water1': '#ece8dc #9cdce2 #d8eff0 #57e1ee',
    'nb0 nb1 fg': '#8a2514 #45201a #120f0d',
    'soil0 soil1 soil2': '#44261a #1a1512 #2c1c15',
    'skin coat halo': '#f3cda4 #155767 #ff9a35',
    'grip0 grip1 grip2': '#f0b878 #fff2cf #b8703a',
    'moss0 moss1': '#7aa02e #e0f07a',
    'petal0 petal1 petal2': '#f03a6e #ffc0c8 #a3123f',
    'bud0 bud1': '#ecdfbe #f4ead4',
    'vivid0 vivid1': '#2aa58a #a6ecc0',
  }),

  // Beat 5. Electric cyan: wind, mist, a red wire.
  cyan: build({
    ...SHARED,
    'ink dark': '#03141a #051317',
    'wall0 wall1 wall2 wall3': '#073136 #0a464c #0c5f66 #0f8089',
    'trim0 trim1': '#0f7480 #4cc3cf',
    'leaf0 leaf1 leaf2 leaf3': '#06302f #0c5f52 #1a9676 #62cca0',
    'lit0 lit1 lit2 lit3': '#35521d #6a8f3f #9dbe7c #e0efb0',
    'sky0 sky1 sky2': '#067a95 #1bb7d3 #a5eef6',
    'far0 far1 far2 cloud glow': '#0a7f94 #22a3b8 #57c8d8 #c2eef3 #2c9a94',
    'pane0 pane1 pane2 unlit': '#f4e5c1 #f6a63a #c8481a #073c44',
    'lamp0 lamp1': '#fff5dc #ffac40',
    'warm0 warm1 red': '#8a331c #3a1d17 #d8200c',
    'fig0 fig1 fig2': '#ee8a52 #ffd2a6 #b04f2c',
    'stem0 stem1 dried': '#d67a4e #83432b #1f97a0',
    third: '#d3f0b8',
    'ground0 ground1': '#051317 #0a3a40',
    'metal0 metal1': '#3fc0d2 #defafc',
    'snow0 snow1 water0 water1': '#d6f1f5 #7fd6e6 #d6eef2 #4be0f2',
    'nb0 nb1 fg': '#8a2514 #45201c #030d10',
    'soil0 soil1 soil2': '#073136 #051317 #0a262b',
    'skin coat halo': '#f1cfae #3a1d17 #ff9a35',
    'grip0 grip1 grip2': '#4fb9bf #d6faf0 #1f7f88',
    'moss0 moss1': '#5fa84a #d2f286',
    'petal0 petal1 petal2': '#7a5cf0 #d0c4ff #4227a0',
    'bud0 bud1': '#ff8a5c #ffd9b8',
    'vivid0 vivid1': '#3fae5a #c6f08a',
  }),

  // Beats 6 and 7. Emerald canopy cut out of a pale sky, amber lamps.
  emerald: build({
    ...SHARED,
    'ink dark': '#06170f #0c2117',
    'wall0 wall1 wall2 wall3': '#221d14 #33291b #4a3823 #68502f',
    'trim0 trim1': '#6a4726 #b98a4a',
    'leaf0 leaf1 leaf2 leaf3': '#0a2c1b #13663c #249a54 #74cf72',
    'lit0 lit1 lit2 lit3': '#6b3f14 #a8712a #dda244 #f7dc92',
    'sky0 sky1 sky2': '#4d8a78 #8fbaa9 #d8e4d2',
    'far0 far1 far2 cloud glow': '#3d7d66 #69a38c #98c0ac #e2ebda #8a6a3a',
    'pane0 pane1 pane2 unlit': '#f4e6b8 #ebae52 #a85e24 #1c2a1c',
    'lamp0 lamp1': '#fff6d8 #ffc25a',
    'warm0 warm1 red': '#7a4a28 #33251a #d6262a',
    'fig0 fig1 fig2': '#d92f2f #ff9a72 #8e1b22',
    'stem0 stem1 dried': '#b53a34 #6b231f #7c6138',
    third: '#f6e6c0',
    'ground0 ground1': '#0c2117 #1c3a28',
    'metal0 metal1': '#8fb8a8 #e0e8dd',
    'snow0 snow1 water0 water1': '#e6eee2 #b3c7c5 #dfecda #a9e0cc',
    'nb0 nb1 fg': '#85291a #43241c #06140d',
    'soil0 soil1 soil2': '#174630 #0c2117 #12301f',
    'skin coat halo': '#f1cfa4 #2a241a #ffb648',
    'grip0 grip1 grip2': '#a8743c #f7d694 #6a4726',
    'moss0 moss1': '#6fae3a #dcf486',
    'petal0 petal1 petal2': '#f48fb0 #ffe3ea #c9446e',
    'bud0 bud1': '#ffcf5a #fff2b8',
    'vivid0 vivid1': '#5cc04a #cdf27c',
  }),

  // Beat 8. Periwinkle twilight, pink clouds, first snow.
  periwinkle: build({
    ...SHARED,
    'ink dark': '#0a1428 #0b1923',
    'wall0 wall1 wall2 wall3': '#1a2c52 #24407a #36569a #516fb8',
    'trim0 trim1': '#4263ab #9db1ee',
    'leaf0 leaf1 leaf2 leaf3': '#13244a #234583 #3f6ab0 #8aa8ea',
    'lit0 lit1 lit2 lit3': '#7a3a2a #c06a42 #e39664 #ffd9ae',
    'sky0 sky1 sky2': '#6f8ddb #a9aeea #f2cfdc',
    'far0 far1 far2 cloud glow': '#5f78c2 #8596d6 #aab2e4 #f6d6e2 #5f74b4',
    'pane0 pane1 pane2 unlit': '#f5e6c6 #f3ac6c #b5502e #1b2f58',
    'lamp0 lamp1': '#fff6e6 #ffb877',
    'warm0 warm1 red': '#8b241e #45192a #c0261f',
    'fig0 fig1 fig2': '#e2502a #ffc09a #9c2a1a',
    'stem0 stem1 dried': '#c24522 #6d2320 #7f93d6',
    third: '#f3cbd6',
    'ground0 ground1': '#0b1923 #1f3b63',
    'metal0 metal1': '#9aaef0 #e2dff1',
    'snow0 snow1 water0 water1': '#dfdcee #b9c3f0 #dde1f5 #b4c4fb',
    'nb0 nb1 fg': '#86261f #431c26 #081222',
    'soil0 soil1 soil2': '#1f3b63 #0b1923 #142a45',
    'skin coat halo': '#f2c8b8 #45192a #ffa566',
    'grip0 grip1 grip2': '#8fa4ec #e0def3 #5a74bf',
    'moss0 moss1': '#5fa24a #cdf07e',
    'petal0 petal1 petal2': '#d8345a #ffc2d4 #8c1840',
    'bud0 bud1': '#d9d4ee #e9e6f6',
    'vivid0 vivid1': '#3f8f94 #a9e6dc',
  }),

  // Beat 9 and the finale. Golden hour: sunlit brick, teal shade.
  golden: build({
    ...SHARED,
    'ink dark': '#260e0c #241516',
    'wall0 wall1 wall2 wall3': '#7c2a16 #a8431f #cf6f35 #eba35c',
    'trim0 trim1': '#c9703a #ffd79a',
    'leaf0 leaf1 leaf2 leaf3': '#0c3a38 #1a6b5a #45a07c #a4d69c',
    'lit0 lit1 lit2 lit3': '#a8571f #dc8c36 #f6bd62 #ffecb8',
    'sky0 sky1 sky2': '#e08e50 #f0b874 #f8e2b6',
    'far0 far1 far2 cloud glow': '#c57d4e #dea070 #edc295 #fae7bf #f0a660',
    'pane0 pane1 pane2 unlit': '#f4e6be #f8dc98 #e8a856 #5a2418',
    'lamp0 lamp1': '#fff9e6 #ffd27a',
    'warm0 warm1 red': '#8c220b #4a1a12 #b81c10',
    'fig0 fig1 fig2': '#14635a #6fb59f #0b3f3c',
    'stem0 stem1 dried': '#17685c #0c423e #8a3417',
    third: '#5f9088',
    'ground0 ground1': '#241516 #5a2418',
    'metal0 metal1': '#8fb8ac #efe8d0',
    'snow0 snow1 water0 water1': '#f8ebcd #ebcb98 #efe8cc #9fd0c0',
    'nb0 nb1 fg': '#8e2612 #4b2018 #1c0c0c',
    'soil0 soil1 soil2': '#4a1a12 #241516 #35201a',
    'skin coat halo': '#f6d2a4 #11524a #ffc871',
    'grip0 grip1 grip2': '#f4c07a #fff2cc #b8683a',
    'moss0 moss1': '#7f9a35 #e2e87a',
    'petal0 petal1 petal2': '#ffc22e #ffe98a #c8641a',
    'bud0 bud1': '#e5537a #ffc4b6',
    'vivid0 vivid1': '#5f9a4a #c8dc78',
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
