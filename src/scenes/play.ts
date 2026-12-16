// The game: one continuous level, mouse only. Also hosts the sandbox, debug and watch pages.

import { CanvasTexture, CustomBlending, LinearFilter, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, Vector3, type Group } from 'three';
import { Synth } from '../audio/synth.ts';
import { drawCurl } from '../art/curl.ts';
import { KEYS, ROLE as R, ROLE_COUNT, blendPalette, hex, type KeyName, type Palette } from '../art/palette.ts';
import { OP_LINE, Pen, bez, circle, ellipse, rect, type Op } from '../art/pen.ts';
import { kit } from '../art/kit/index.ts';
import { sparkle } from '../art/kit/light.ts';
import { seed as drawSeed } from '../art/kit/under.ts';
import { dressHouse, drawFrame, drawPiece } from '../level/dress.ts';
import { G, houseLevel } from '../level/house.ts';
import { configFor } from '../level/index.ts';
import { sandboxLevel } from '../level/sandbox.ts';
import { log } from '../log.ts';
import type { Mode } from '../mode.ts';
import { drawInsects, drawLadybird, drawLantern, drawProps, drawTrail, drawVine, drawWeather, type WeatherKind } from '../render/actors.ts';
import { STAGE_H, STAGE_W, Stage, type DynMesh, type LayerSpec } from '../render/stage.ts';
import { CameraRig } from '../sim/camera.ts';
import { CREDIT, DEFAULT_CONFIG, DT, type VineConfig } from '../sim/config.ts';
import { loadPhysics } from '../sim/physics.ts';
import { quant, unpackInputs, type Replay } from '../sim/replay.ts';
import { Sim, type Seg } from '../sim/sim.ts';
import type { Input, Level } from '../sim/types.ts';

const LAYERS: LayerSpec[] = [
  { name: 'moon', parallax: 0.02 },
  { name: 'skyline', parallax: 0.08 },
  { name: 'far', parallax: 0.2 },
  { name: 'neighbours', parallax: 0.5, haze: 0.1, lineFade: 0.5 },
  { name: 'facade', parallax: 1, lineFade: 0.12 },
  { name: 'back', parallax: 1 },
  { name: 'play', parallax: 1 },
  { name: 'vine', parallax: 1 },
  { name: 'near', parallax: 1.05 },
  { name: 'front', parallax: 0 },
  { name: 'card', parallax: 0 },
];

const BEAT_KEYS: KeyName[] = ['plum', 'teal', 'teal', 'orange', 'orange', 'cyan', 'emerald', 'emerald', 'periwinkle', 'golden'];

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const mixn = (a: number, b: number, t: number) => a + (b - a) * t;

/** A grey key for the sandbox's test room. */
function greyPalette(): Palette {
  const p = new Float32Array(ROLE_COUNT * 3);
  blendPalette(KEYS.teal, KEYS.teal, 0, p);
  const set = (role: number, h: string) => {
    const c = hex(h);
    p.set(c, role * 3);
  };
  for (const [role, h] of [
    [R.dark, '#1b1c1e'], [R.ink, '#141517'], [R.wall0, '#2a2c2f'], [R.wall1, '#3a3d41'], [R.wall2, '#4d5156'], [R.wall3, '#6a6f75'],
    [R.trim0, '#7d838a'], [R.trim1, '#a2a8af'], [R.sky0, '#232527'], [R.sky1, '#2b2d30'], [R.sky2, '#34373b'], [R.glow, '#565b61'],
    [R.metal0, '#7fb6c9'], [R.metal1, '#cfe7ef'], [R.dried, '#5b6066'], [R.ground0, '#1b1c1e'], [R.ground1, '#2a2c2f'], [R.fig0, '#a9cf7a'],
    [R.fig1, '#e3f3b8'], [R.stem0, '#7b9a5c'], [R.stem1, '#566b48'], [R.third, '#e8b06a'], [R.red, '#c8483c'], [R.lit, '#e8b06a'],
  ] as [number, string][]) set(role, h);
  return p;
}

/** Draw a display list to a 2D canvas as a soft white mask: the pre-blurred foreground. */
function blurredMask(ops: Op[], w: number, h: number, pxPerUnit: number, blur: number): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = Math.round(w * pxPerUnit);
  cv.height = Math.round(h * pxPerUnit);
  const c = cv.getContext('2d') as CanvasRenderingContext2D;
  // Shapes are drawn far off-canvas and only their blurred shadows land on it (works in every browser).
  const far = cv.width * 3;
  c.shadowColor = '#fff';
  c.shadowBlur = blur;
  c.shadowOffsetX = far;
  c.fillStyle = '#fff';
  for (const o of ops) {
    if (o.k === OP_LINE) continue;
    c.beginPath();
    for (let i = 0; i < o.pts.length; i += 2) {
      const x = (o.pts[i] + w / 2) * pxPerUnit - far;
      const y = (h / 2 - o.pts[i + 1]) * pxPerUnit;
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.closePath();
    c.fill();
  }
  return cv;
}

interface Sliders {
  el: HTMLElement;
}

export async function start(root: HTMLElement, mode: Mode): Promise<void> {
  const Rp = await loadPhysics();
  const sandbox = mode.sandbox;
  const level: Level = sandbox ? sandboxLevel() : houseLevel();
  let cfg: VineConfig = { ...DEFAULT_CONFIG, ...configFor(level.name) };
  const stage = new Stage(root, LAYERS);
  stage.canvas.style.cursor = 'none';
  const synth = new Synth();
  synth.muted = mode.mute;
  const grey = sandbox ? greyPalette() : null;

  // ---------------------------------------------------------------- static art
  const parallax: Record<string, number> = {};
  for (const l of LAYERS) parallax[l.name] = l.parallax;
  let titleMeshes: Mesh[] = [];
  if (!sandbox) {
    const d = dressHouse(level, parallax);
    for (const name of Object.keys(d.layers)) {
      const pen = d.layers[name];
      if (pen.ops.length) stage.addStatic(name, pen.ops);
      if (pen.texts.length) {
        const meshes = stage.addTexts(name, pen.texts, 2);
        if (name === 'back') titleMeshes = meshes;
      }
    }
  } else {
    const pen = new Pen();
    for (const p of level.pieces) drawPiece(pen, p);
    stage.addStatic('play', pen.ops);
  }

  // The foreground frame: glued to the camera. Dark blurred leaves below, a canopy above.
  const front = stage.layer('front');
  const frontGroup: Group = front.group;
  const canopyMat = stage.makeMaterial(0, 0);
  const rootsMat = stage.makeMaterial(0, 0);
  let blurMat: ShaderMaterial | null = null;
  if (!sandbox) {
    const top = stage.addStatic('front', drawFrame('top').ops, 2);
    top.material = canopyMat;
    const rootsMesh = stage.addStatic('front', drawFrame('roots').ops, 1);
    rootsMesh.material = rootsMat;
    const mask = blurredMask(drawFrame('bottom').ops, 14, 8, 96, 10);
    const tex = new CanvasTexture(mask);
    tex.minFilter = LinearFilter;
    tex.generateMipmaps = false;
    blurMat = new ShaderMaterial({
      uniforms: { uPal: stage.shared.uPal, map: { value: tex }, uTone: { value: new Vector3(R.fg, R.fg, 0) }, uFade: { value: 1 } },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform vec3 uPal[${ROLE_COUNT}]; uniform sampler2D map; uniform vec3 uTone; uniform float uFade; varying vec2 vUv;
        void main() { float a = texture2D(map, vUv).a * uFade; gl_FragColor = vec4(uPal[int(uTone.x + 0.5)] * a, a); }`,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
      blendSrcAlpha: OneFactor,
      blendDstAlpha: OneMinusSrcAlphaFactor,
    });
    const quad = new Mesh(new PlaneGeometry(14, 8), blurMat);
    quad.position.set(0, -3.9, 0);
    quad.renderOrder = front.order + 5;
    frontGroup.add(quad);
  }

  // ---------------------------------------------------------------- dynamic meshes
  const dBack = stage.addDynamic('back', 90);
  const dStrip = stage.addDynamic('play', 80);
  const dTrail = stage.addDynamic('vine', 10);
  const dProps = stage.addDynamic('vine', 20);
  const dVine = stage.addDynamic('vine', 30);
  const dBugs = stage.addDynamic('vine', 40);
  const dLantern = stage.addDynamic('vine', 60);
  const dActors = stage.addDynamic('facade', 50);
  const dCard = stage.addDynamic('card', 10);
  const dWeather: DynMesh = stage.addOverlay(0);
  const cardGroup = stage.layer('card').group;
  const creditMeshes = sandbox ? [] : stage.addTexts('card', [{ str: CREDIT, x: 0, y: -6.55, size: 0.15, rot: 0, tone: R.pane0, track: 0.06, italic: true }], 20);
  for (const m of creditMeshes) ((m.material as ShaderMaterial).uniforms.uFade.value = 0);

  // ---------------------------------------------------------------- state
  let sim = new Sim(Rp, level, cfg, { beat: mode.beat >= 0 ? mode.beat : undefined });
  const born = new Map<number, number>();
  let simTime = 0;
  const ageOf = (s: Seg) => simTime - (born.get(s.id) ?? -10);
  let phase: 'opening' | 'play' | 'finale' = sandbox || mode.beat >= 0 || mode.skip || mode.watch ? 'play' : 'opening';
  let phaseT = 0;
  let keyPos = sim.beat;
  let weatherKind: WeatherKind = 'none';
  let weatherAmt = 0;
  let drinkAt = -100;
  const waterFade = new Map<string, number>();
  let trailCount = -1;
  let acc = 0;
  let paused = false;
  let last = performance.now();
  let frames = 0;
  let fps = 0;
  let fpsT = 0;
  const pointer = { u: 0.5, v: 0.4, left: false, right: false };
  const cam = { x: 6, y: sim.checkpoint.y + 2, vx: 0, vy: 0, zoom: 1 };
  // The camera steps with the sim, so the frame (and what the lantern can reach) is deterministic.
  const rig = new CameraRig(sandbox);
  let replay: Input[] | null = null;
  let replayAt = 0;
  let offscreen = 0;
  let lantern = { x: sim.checkpoint.x, y: sim.checkpoint.y + 2 };
  let bright = 0;
  const fx: { t: number; x: number; y: number; k: string }[] = [];

  if (phase === 'opening') {
    cam.x = 6;
    cam.y = 21.9;
  } else snapCamera();
  if (mode.watch && !sandbox) {
    const data = (await import('../../replays/full.json')).default as unknown as Replay;
    replay = unpackInputs(data.data);
  }

  function restart(beat?: number): void {
    sim.free();
    sim = new Sim(Rp, level, cfg, { beat });
    born.clear();
    simTime = 0;
    drinkAt = -100;
    waterFade.clear();
    trailCount = -1;
    replayAt = 0;
    keyPos = sim.beat;
    phase = 'play';
    phaseT = 0;
    for (const m of creditMeshes) ((m.material as ShaderMaterial).uniforms.uFade.value = 0);
    snapCamera();
  }

  // ---------------------------------------------------------------- input: pointer events only
  const setPointer = (e: PointerEvent) => {
    const r = stage.canvas.getBoundingClientRect();
    pointer.u = clamp((e.clientX - r.left) / r.width, 0, 1);
    pointer.v = clamp((e.clientY - r.top) / r.height, 0, 1);
    // bit 0: left button or pen tip; bit 1: right button or the pen's barrel button
    pointer.left = (e.buttons & 1) !== 0;
    pointer.right = (e.buttons & 2) !== 0;
  };
  window.addEventListener('pointermove', setPointer);
  window.addEventListener('pointerdown', (e) => {
    synth.start();
    setPointer(e);
    if (phase === 'opening' && phaseT > 0.6) endOpening();
    else if (phase === 'finale' && phaseT > 17) restart();
    if ((e.target as HTMLElement)?.tagName !== 'INPUT') e.preventDefault();
  });
  window.addEventListener('pointerup', setPointer);
  window.addEventListener('pointercancel', () => {
    pointer.left = false;
    pointer.right = false;
  });
  window.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('resize', () => stage.resize());
  const setPaused = (p: boolean) => {
    paused = p;
    if (p) {
      pointer.left = false;
      pointer.right = false;
      synth.suspend();
    } else {
      last = performance.now();
      synth.resume();
    }
  };
  window.addEventListener('blur', () => setPaused(true));
  window.addEventListener('focus', () => setPaused(false));
  document.addEventListener('visibilitychange', () => setPaused(document.hidden));

  // ---------------------------------------------------------------- camera
  function snapCamera(): void {
    const first = replay ? replay[Math.min(replayAt, replay.length - 1)] : null;
    rig.snap(sim, first ? first.x : lantern.x, first ? first.y : lantern.y);
    cam.x = rig.x;
    cam.y = rig.y;
    cam.vx = 0;
    cam.vy = 0;
    cam.zoom = 1;
  }

  // ---------------------------------------------------------------- opening: the seed's fall
  const SEED_PATH: [number, number, number][] = [
    [0, 5.3, G.box.y1 + 0.14],
    [1.3, 5.3, G.box.y1 + 0.14],
    [2.2, 6.6, G.box.y1 + 1.1],
    [3.6, 7.4, 17.5],
    [5.0, 3.4, 12.0],
    [6.4, 6.2, 6.5],
    [7.6, 3.6, 2.6],
    [8.6, G.seam, 0.2],
    [9.0, G.seam, -2.45],
    [9.5, 6.3, -2.5],
    [9.9, 6.4, -4.45],
    [10.4, 3.9, -4.5],
    [10.8, 3.9, -6.45],
    [11.3, 6.6, -6.5],
    [11.7, 6.6, -8.68],
    [12.0, G.seed.x, G.seed.y + 0.1],
  ];
  function seedAt(t: number): { x: number; y: number; rot: number } {
    let i = 0;
    while (i < SEED_PATH.length - 2 && t > SEED_PATH[i + 1][0]) i++;
    const a = SEED_PATH[i];
    const b = SEED_PATH[i + 1];
    const u = smooth(a[0], b[0], t);
    return { x: mixn(a[1], b[1], u), y: mixn(a[2], b[2], u), rot: t * 5 };
  }
  function endOpening(): void {
    phase = 'play';
    phaseT = 0;
    keyPos = 0;
    snapCamera();
    stage.setFade(0);
  }

  // ---------------------------------------------------------------- sim stepping and events
  function currentInput(): Input {
    if (replay) {
      const inp = replay[Math.min(replayAt, replay.length - 1)];
      if (replayAt < replay.length) {
        replayAt++;
        if (!rig.inView(inp.x, inp.y, 0.03)) offscreen++;
      }
      return inp;
    }
    // the pointer's place in the frame, through the camera as the sim last left it
    const wx = rig.x + (pointer.u - 0.5) * STAGE_W;
    const wy = rig.y + (0.5 - pointer.v) * STAGE_H;
    return { x: quant(wx), y: quant(wy), grow: pointer.left, wither: pointer.right };
  }

  function stepSim(input: Input): void {
    sim.step(input);
    rig.step(sim, input.x, input.y);
    simTime += DT;
    lantern = { x: input.x, y: input.y };
    for (const e of sim.events) {
      switch (e.t) {
        case 'grow':
          born.set(e.id, simTime);
          synth.pluck(e.y);
          break;
        case 'rootlet':
          synth.tick();
          break;
        case 'snap':
          synth.pop();
          fx.push({ t: simTime, x: e.x, y: e.y, k: 'snap' });
          break;
        case 'blocked':
          synth.blocked();
          break;
        case 'drink':
          drinkAt = simTime;
          synth.drink();
          log('drink', { water: e.id, max: e.max });
          break;
        case 'fall':
          synth.fall();
          log('fall', { beat: e.beat, cause: e.cause });
          break;
        case 'resprout':
          synth.sprout();
          for (const s of sim.segs) born.set(s.id, simTime - 0.1 * (sim.segs.length - sim.segs.indexOf(s)));
          break;
        case 'jaws':
          synth.jaws();
          break;
        case 'snip':
          synth.snip();
          fx.push({ t: simTime, x: e.x, y: e.y, k: 'snap' });
          log('snip', { beetle: e.id, lost: e.lost });
          break;
        case 'nibble':
          synth.nibble();
          log('nibble', {});
          break;
        case 'bird':
          synth.bird();
          break;
        case 'run_start':
          log('run_start', { level: level.name });
          break;
        case 'beat_start':
          log('beat_start', { beat: e.beat, name: level.beats[e.beat]?.name ?? '' });
          break;
        case 'beat_complete':
          log('beat_complete', { beat: e.beat, seconds: e.seconds });
          break;
        case 'run_complete':
          log('run_complete', { seconds: e.seconds });
          phase = 'finale';
          phaseT = 0;
          synth.bloom();
          break;
        default:
          break;
      }
    }
  }
  // events from the constructor (run_start, first beat)
  for (const e of sim.events) {
    if (e.t === 'run_start') log('run_start', { level: level.name });
    if (e.t === 'beat_start') log('beat_start', { beat: e.beat, name: level.beats[e.beat]?.name ?? '' });
  }

  // ---------------------------------------------------------------- frame
  function update(dt: number): void {
    phaseT += dt;
    if (phase === 'opening') {
      const s = seedAt(phaseT);
      const ty = phaseT < 8.9 ? clamp(s.y + 0.4, 6, 21.9) : clamp(s.y, -9.3, -6.9);
      const tx = phaseT < 8.9 ? 6 : 5.6;
      cam.x += (tx - cam.x) * (1 - Math.exp(-dt * 3));
      cam.y += (ty - cam.y) * (1 - Math.exp(-dt * (phaseT < 8.9 ? 4 : 3)));
      stage.setFade(1 - smooth(0, 1.3, phaseT));
      if (phaseT >= 12) endOpening();
    } else {
      if (phase === 'play' || phase === 'finale') {
        acc += dt;
        let steps = 0;
        while (acc >= DT && steps < 6) {
          acc -= DT;
          steps++;
          stepSim(phase === 'finale' ? { x: lantern.x, y: lantern.y, grow: false, wither: false } : currentInput());
        }
        if (steps === 6) acc = 0;
      }
      if (phase === 'finale') {
        // pull back until the whole house fits the frame
        const u = smooth(0.5, 5, phaseT);
        const tz = mixn(1, 1.95, u);
        cam.zoom = tz;
        cam.x += (mixn(cam.x, 6, u) - cam.x) * 0.2;
        cam.y += (mixn(cam.y, 13.3, u) - cam.y) * 0.2;
      } else {
        const a = clamp(acc / DT, 0, 1);
        const px = cam.x;
        const py = cam.y;
        cam.x = mixn(rig.px, rig.x, a);
        cam.y = mixn(rig.py, rig.y, a);
        cam.vx = (cam.x - px) / Math.max(dt, 1e-3);
        cam.vy = (cam.y - py) / Math.max(dt, 1e-3);
      }
    }
    // the colour key follows the journey, blending as beats change
    const targetKey = phase === 'opening' ? smooth(-5.5, 3.5, cam.y) : phase === 'finale' ? 9 : sim.beat;
    if (phase === 'opening') keyPos = targetKey;
    else keyPos += clamp(targetKey - keyPos, -dt * 0.5, dt * 0.5);
    // weather
    const wantKind: WeatherKind = phase === 'opening' ? (cam.y > 0 ? 'rain' : 'none') : phase === 'finale' ? 'sun' : ((level.beats[sim.beat]?.weather ?? 'none') as WeatherKind);
    if (wantKind !== weatherKind) {
      weatherAmt -= dt * 0.9;
      if (weatherAmt <= 0) {
        weatherKind = wantKind;
        weatherAmt = 0;
      }
    } else weatherAmt = Math.min(1, weatherAmt + dt * 0.6);
    const wet = weatherKind === 'rain' || weatherKind === 'slant' ? weatherAmt : 0;
    synth.setWeather(wet * (cam.y > 0 ? 1 : 0.25), weatherKind === 'wind' ? weatherAmt : weatherKind === 'snow' ? weatherAmt * 0.4 : 0.08, stage.time);
    const want = sim.lantern.grow && !sim.nibbled ? 1 : 0;
    bright += (want - bright) * (1 - Math.exp(-dt * 10));
  }

  function draw(dt: number): void {
    const alpha = phase === 'opening' ? 1 : clamp(acc / DT, 0, 1);
    const time = stage.time;
    stage.view.x = cam.x;
    stage.view.y = cam.y;
    stage.view.zoom = cam.zoom;

    // palette
    if (mode.check) stage.finish.uniforms.uGrain.value = 0;
    if (grey) stage.setPalette(grey);
    else {
      const k0 = clamp(Math.floor(keyPos), 0, 9);
      const k1 = clamp(k0 + 1, 0, 9);
      if (phase === 'opening') blendPalette(KEYS.plum, KEYS.teal, keyPos, stage.pal);
      else blendPalette(KEYS[BEAT_KEYS[k0]], KEYS[BEAT_KEYS[k1]], smooth(0, 1, keyPos - k0), stage.pal);
    }

    if (mode.check) {
      // The pure black and white check: weather, sparkles and lamp cores may be pure white,
      // so mark their roles with a colour the check can skip.
      for (const role of [R.white, R.lamp0]) stage.pal.set([1, 0, 1], role * 3);
    }

    const lx = phase === 'opening' ? cam.x : replay || phase === 'finale' ? lantern.x : cam.x + (pointer.u - 0.5) * STAGE_W;
    const ly = phase === 'opening' ? cam.y + 30 : replay || phase === 'finale' ? lantern.y : cam.y + (0.5 - pointer.v) * STAGE_H;
    const showLantern = phase === 'play';

    // lights: the lantern first, then the nearest lamps
    const lights: { x: number; y: number; r: number; s: number }[] = [];
    if (showLantern) lights.push({ x: lx, y: ly, r: 1.1 + 0.6 * bright, s: 1 });
    const lamps = level.lamps
      .map((l) => ({ l, d: Math.hypot(l.x - cam.x, l.y - cam.y) }))
      .filter((q) => q.d < 12 * cam.zoom)
      .sort((a, b) => a.d - b.d)
      .slice(0, 7);
    for (const { l } of lamps) {
      lights.push({ x: l.x, y: l.y, r: l.radius * 0.8, s: 1 });
      stage.halo(l.x, l.y, l.radius * 0.6, R.halo, 0.3);
      if (l.kit === 'pole-light') stage.glare(l.x, l.y, 2.6, 0.22, R.halo, 0.55);
    }
    stage.setLights(lights);
    if (showLantern) stage.halo(lx, ly, 0.9 + 0.7 * bright, R.halo, 0.42 + 0.3 * bright);

    // the lantern's flat disc on the wall behind it
    const pb = dBack.begin();
    if (showLantern) pb.alpha(0.5).fill(circle(lx, ly, 0.8 + 0.35 * bright, 30), R.glow).alpha(1);
    dBack.end();

    // the wet street: a dark strip holding blurred, mirrored light, crossed by thin lines
    const ps = dStrip.begin();
    if (!sandbox) {
      const a = smooth(0.5, 4.5, cam.y) * (phase === 'opening' ? smooth(9.1, 8.6, phaseT) : 1);
      if (a > 0.01) {
        ps.alpha(a).fill(rect(-9, -2.6, 36, -0.3), R.ground0);
        const refl: [number, number, number][] = [
          [G.winX, 1.05, R.pane1],
          [5.85, 1.05, R.pane1],
          [G.doorX, 1.2, R.red],
          [G.lampX, 0.5, R.lamp1],
          [4.4, 0.55, R.pane1],
          [G.twin.x, 0.8, R.lamp1],
          [16.4, 0.5, R.lamp1],
        ];
        for (const [x, w, role] of refl) {
          for (let k = 0; k < 6; k++) {
            const y0 = -0.34 - k * 0.2;
            const wob = Math.sin(time * 1.1 + k * 1.7 + x) * 0.05 * (1 + k * 0.3);
            ps.alpha(a * 0.5 * (1 - k / 6.5)).fill(rect(x - w / 2 - k * 0.05 + wob, y0 - 0.17, x + w / 2 + k * 0.05 + wob, y0), role);
          }
        }
        for (let k = 0; k < 9; k++) ps.alpha(a * 0.7).fill(rect(-9, -0.42 - k * 0.15, 36, -0.42 - k * 0.15 + 0.014), R.ground1);
        ps.alpha(1);
      }
    }
    dStrip.end();

    // trail (rebuilt when it changes, and every frame while it blooms)
    const blooming = phase === 'finale' && phaseT > 3;
    if (sim.dried.length !== trailCount || blooming) {
      trailCount = sim.dried.length;
      const pt = dTrail.begin();
      drawTrail(pt, sim, { time, bloomY: blooming ? mixn(29, -10, smooth(3, 13, phaseT)) : null, bloomAge: phaseT });
      dTrail.end();
    }

    const pp = dProps.begin();
    drawProps(pp, sim, alpha, time, (id) => {
      const target = sim.drunk.has(id) ? 0.25 : 1;
      const v = waterFade.get(id) ?? target;
      const nv = v + (target - v) * 0.02;
      waterFade.set(id, nv);
      return nv;
    });
    for (const w of level.waters) if (!sim.drunk.has(w.id)) stage.halo(w.x, w.y, w.r * 2.2, R.water1, 0.35);
    dProps.end();

    const pv = dVine.begin();
    if (phase !== 'opening') {
      drawVine(pv, sim, { alpha, time, lx, ly, lights, drinkAge: simTime - drinkAt < 1.2 ? simTime - drinkAt : -1, age: ageOf });
      drawLadybird(pv, sim, alpha);
      // crescent leaves dropped by a snapped rootlet
      for (let i = fx.length - 1; i >= 0; i--) {
        const f = fx[i];
        const t = simTime - f.t;
        if (t > 0.9) {
          fx.splice(i, 1);
          continue;
        }
        for (const d of [-1, 1]) {
          const x = f.x + d * t * 0.5;
          const y = f.y - t * t * 2.2 + t * 0.4;
          pv.alpha(1 - t / 0.9).fill([x - 0.07, y, x, y + 0.04, x + 0.07, y, x, y + 0.015], R.fig0).alpha(1);
        }
      }
    }
    dVine.end();

    const pi = dBugs.begin();
    if (phase !== 'opening') drawInsects(pi, sim, alpha, time);
    if (mode.debug) drawDebug(pi);
    dBugs.end();

    const pl = dLantern.begin();
    if (showLantern) drawLantern(pl, lx, ly, bright, sim.spare, sim.maxLen, time);
    if (phase === 'opening') {
      const s = seedAt(phaseT);
      drawSeed(pl, s.x, s.y, 0.09, s.rot);
    }
    dLantern.end();

    // actors on the house: the cat, the old woman, the window box coming into flower
    const pa = dActors.begin();
    if (!sandbox) {
      const tp = sim.segs.length ? sim.tipPoint() : { x: 6, y: 0 };
      const cx = G.box.x0 + 0.02;
      const look = phase === 'opening' ? clamp((seedAt(phaseT).x - cx) * 0.6, -1, 1) : clamp((tp.x - cx) / 4, -1, 1);
      // the cat sits in the dormer window beside the box
      pa.push(G.gable.x - 0.3, G.box.y1 + 0.22, 0, 0.52);
      kit(pa, 'cat', 0, 0, { look });
      pa.pop();
      if (phase === 'finale') {
        const open = smooth(9.5, 11, phaseT);
        if (open > 0) {
          pa.push(G.gable.x + 0.28, G.box.y1 + 0.18, 0, 0.5 * open, 0.5);
          kit(pa, 'old-woman', 0, 0, { can: true, pour: smooth(11.5, 12.5, phaseT) });
          pa.pop();
          if (phaseT > 12) {
            for (let k = 0; k < 4; k++) {
              const t = (phaseT * 1.3 + k / 4) % 1;
              pa.alpha(1 - t).fill(circle(G.gable.x + 0.62, G.box.y1 + 0.5 - t * 0.5, 0.018, 6), R.water0).alpha(1);
            }
          }
        }
        const fl = smooth(12.5, 16, phaseT);
        if (fl > 0) {
          pa.push((G.box.x0 + G.box.x1) / 2, G.box.y1 - 0.62, 0, 1, fl);
          kit(pa, 'flower-box-spill', 0, 0.2, { w: G.box.x1 - G.box.x0 - 0.1, seed: 4, blooms: true, empty: false });
          pa.pop();
        }
      }
    }
    dActors.end();

    // frame, fades and the card
    const zoom = cam.zoom;
    frontGroup.scale.set(zoom, zoom, 1);
    frontGroup.position.x += clamp(-cam.vx * 0.05, -0.4, 0.4) + Math.sin(time * 0.4) * 0.05;
    cardGroup.scale.set(zoom, zoom, 1);
    const above = smooth(0.5, 5, cam.y);
    canopyMat.uniforms.uFade.value = above * (phase === 'finale' ? 1 - smooth(1, 4, phaseT) : 1);
    rootsMat.uniforms.uFade.value = 1 - above;
    if (blurMat) blurMat.uniforms.uFade.value = phase === 'finale' ? 1 - smooth(1, 4, phaseT) : 0.96;
    const pc = dCard.begin();
    if (phase === 'finale') {
      const a = smooth(15, 17, phaseT);
      for (const m of creditMeshes) ((m.material as ShaderMaterial).uniforms.uFade.value = a);
      if (a > 0) {
        pc.alpha(a * 0.55).fill(rect(-6, -7.5, 6, -5.9), R.dark).alpha(1);
        // a small curl invites the click that plays again
        if (phaseT > 17.5) {
          pc.alpha(0.6 + 0.4 * Math.sin(time * 3));
          drawCurl(pc, 0, -6.95, 0.13, time * 0.6, 1, R.pane0, { inner: 1, lineless: true });
          pc.alpha(1);
        }
      }
    }
    dCard.end();
    if (titleMeshes.length) {
      // the title comes up on the street-name blade as the camera passes the lamp post
      const a = phase === 'opening' ? smooth(6.6, 7.8, phaseT) : 1;
      for (const m of titleMeshes) ((m.material as ShaderMaterial).uniforms.uFade.value = a);
    }

    // weather, in screen space over everything
    const pw = dWeather.begin();
    drawWeather(pw, weatherKind, weatherAmt * (cam.y < 0 ? 0 : 1), time);
    if (phase === 'opening' && phaseT > 1 && phaseT < 3.2) {
      // the gust that lifts the seed
      const g = smooth(1, 1.6, phaseT) * (1 - smooth(2.4, 3.2, phaseT));
      for (let k = 0; k < 7; k++) {
        const y = 1.5 + k * 0.5 + Math.sin(k * 3.1) * 0.3;
        const x0 = -7 + ((phaseT - 1) * 9 + k * 1.3) % 14;
        pw.alpha(g * 0.5).fill(bez(x0, y, x0 + 0.8, y + 0.15, x0 + 1.6, y - 0.15, x0 + 2.4, y, 8).concat([x0 + 2.4, y - 0.02, x0, y - 0.02]), R.white);
      }
      pw.alpha(1);
    }
    if (phase === 'finale') {
      const s = smooth(2, 6, phaseT);
      for (let k = 0; k < 5; k++) pw.alpha(0.12 * s).fill(circle(4.2 - k * 1.9, 5.6 - k * 2.5, 0.25 + (k % 3) * 0.18, 20), [R.red, R.lit, R.fig1, R.water1, R.third][k]);
      pw.alpha(1);
      sparkle(pw, 4.9, 6.4, 0.5 * s, R.white, 0.06);
    }
    dWeather.end();

    stage.render(dt);
  }

  function drawDebug(pen: Pen): void {
    const tone = { grip: R.lit, slip: R.water0, bounce: R.red } as const;
    for (const p of level.pieces) {
      if (p.mount) continue;
      for (const s of p.shapes) {
        if (s.t === 'box') pen.line(rect(s.x - s.w / 2, s.y - s.h / 2, s.x + s.w / 2, s.y + s.h / 2), true, 0.8, tone[p.tag]);
        else if (s.t === 'poly') pen.line(s.pts, true, 0.8, tone[p.tag]);
        else if (s.t === 'cap') pen.line([s.ax, s.ay, s.bx, s.by], false, 0.8, tone[p.tag]);
      }
    }
    for (const s of sim.segs) if (s.root) pen.fill(circle(s.root.qx, s.root.qy, 0.05, 8), s.root.deep ? R.white : R.red);
    for (const w of level.waters) pen.line(ellipse(w.x, w.y, w.r, w.r, 20), true, 0.8, R.water0);
    for (const b of level.beats) pen.line(rect(b.zone.x0, b.zone.y0, b.zone.x1, b.zone.y1), true, 0.6, R.third);
    for (const l of level.lamps) pen.line(ellipse(l.x, l.y, l.radius, l.radius, 30), true, 0.5, R.lamp1);
    pen.line(rect(level.goal.x0, level.goal.y0, level.goal.x1, level.goal.y1), true, 1, R.white);
  }

  // ---------------------------------------------------------------- dev panels
  let debugEl: HTMLElement | null = null;
  if (mode.debug || sandbox) {
    debugEl = document.createElement('pre');
    debugEl.style.cssText = 'position:fixed;left:8px;top:8px;margin:0;color:#e8e8e8;font:11px/1.35 ui-monospace,Menlo,monospace;pointer-events:none;text-shadow:0 0 3px #000';
    root.appendChild(debugEl);
  }
  if (sandbox) buildSliders();

  function buildSliders(): Sliders {
    const el = document.createElement('div');
    el.style.cssText = 'position:fixed;right:8px;top:8px;bottom:8px;width:232px;overflow:auto;padding:8px;background:rgba(20,21,23,.86);color:#ddd;font:11px/1.3 ui-monospace,Menlo,monospace;cursor:default';
    const ranges: Record<string, [number, number, number]> = {
      substeps: [1, 8, 1], solverIters: [2, 16, 1], gravity: [5, 45, 0.5], stiff: [100, 3000, 20], damp: [0, 40, 0.5], torqueCap: [5, 100, 1],
      limitDeg: [10, 80, 1], youngSec: [0, 4, 0.1], youngStiff: [0.1, 1, 0.05], youngCap: [0.1, 1, 0.05], linDamp: [0, 0.5, 0.01], angDamp: [0, 2, 0.05],
      growRate: [1, 14, 0.5], turnDeg: [5, 60, 1], hover: [0.1, 1, 0.05], witherRate: [2, 30, 1], minLen: [1, 6, 1], startMax: [6, 40, 1],
      waterGain: [0, 10, 1], pull: [0, 6, 0.1], pullRange: [0.3, 3, 0.1], rootDelay: [0, 0.5, 0.01], rootReach: [0.01, 0.15, 0.005],
      rootStandoff: [0, 0.08, 0.005], rootSnap: [0.03, 0.4, 0.01], rootK: [100, 1500, 20], rootDamp: [0, 1, 0.05], rootCap: [1, 20, 0.5],
      rootEase: [0.02, 1, 0.02], rootRegrow: [0, 2, 0.05], popGap: [0.01, 0.5, 0.01], fallDepth: [1, 12, 0.5], holdSec: [0.2, 3, 0.1],
      resproutSec: [0.1, 2, 0.1], frictionGrip: [0, 2, 0.05], frictionSlip: [0, 0.5, 0.01], bounce: [0, 1, 0.02], segLen: [0.25, 0.25, 0.01], segRadius: [0.09, 0.09, 0.01],
    };
    const head = document.createElement('div');
    head.textContent = 'vine values (changing one restarts the room)';
    head.style.cssText = 'margin-bottom:6px;color:#fff';
    el.appendChild(head);
    for (const key of Object.keys(DEFAULT_CONFIG) as (keyof VineConfig)[]) {
      const r = ranges[key];
      if (!r || r[0] === r[1]) continue;
      const row = document.createElement('label');
      row.style.cssText = 'display:block;margin:3px 0';
      const val = document.createElement('span');
      val.textContent = ` ${cfg[key]}`;
      const input = document.createElement('input');
      input.type = 'range';
      input.min = String(r[0]);
      input.max = String(r[1]);
      input.step = String(r[2]);
      input.value = String(cfg[key]);
      input.style.cssText = 'width:100%;margin:0';
      input.addEventListener('input', () => {
        cfg = { ...cfg, [key]: Number(input.value) };
        val.textContent = ` ${input.value}`;
        restart();
      });
      row.append(key, val, input);
      el.appendChild(row);
    }
    for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'wheel']) el.addEventListener(ev, (e) => e.stopPropagation());
    root.appendChild(el);
    return { el };
  }

  function frame(now: number): void {
    const dt = paused ? 0 : Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!paused) {
      update(dt);
      draw(dt);
      frames++;
      fpsT += dt;
      if (fpsT >= 0.5) {
        fps = frames / fpsT;
        frames = 0;
        fpsT = 0;
      }
      if (debugEl) {
        debugEl.textContent =
          `${fps.toFixed(0)} fps  ${stage.stats.calls} draw calls  ${(stage.stats.triangles / 1000).toFixed(0)}k tris\n` +
          `bodies ${sim.world.bodies.len()}  beat ${sim.beat}  length ${sim.segs.length}/${sim.maxLen}  rootlets ${sim.segs.length ? sim.rootCount() : 0}\n` +
          `falls ${sim.stats.falls}  snips ${sim.stats.snips}  nibbles ${sim.stats.nibbles}  t ${simTime.toFixed(1)} s` +
          (sandbox ? '\nleft: grow   right: wither back   both for 1 s: re-sprout' : '');
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // A host that reloads the page for a new version can hand back where the player was.
  const hot = (window as unknown as { claude?: { hot?: { snapshot?: (f: () => unknown) => void; data?: { beat?: number } } } }).claude?.hot;
  hot?.snapshot?.(() => ({ beat: sim.beat }));

  // Hooks for the screenshot and browser replay scripts: time is stepped by hand there.
  const w = window as unknown as Record<string, unknown>;
  w.__game = {
    get sim() {
      return sim;
    },
    stage,
    phase: () => phase,
    /** Advance the opening or finale clock, or `n` sim steps with the given input, then draw once. */
    advance(n: number, input?: Input): void {
      paused = true;
      for (let i = 0; i < n; i++) {
        if (phase === 'opening') update(DT);
        else {
          acc = 0;
          if (input) {
            const lw = input;
            pointer.left = lw.grow;
            pointer.right = lw.wither;
            const zx = (lw.x - rig.x) / STAGE_W + 0.5;
            const zy = 0.5 - (lw.y - rig.y) / STAGE_H;
            pointer.u = clamp(zx, 0, 1);
            pointer.v = clamp(zy, 0, 1);
          }
          update(DT);
        }
      }
      acc = 0;
      draw(DT);
    },
    restart,
    skipOpening: endOpening,
    setPhaseTime(t: number) {
      phaseT = t;
    },
    stats: () => ({ ...stage.stats, bodies: sim.world.bodies.len(), beat: sim.beat, segs: sim.segs.length, phase, offscreen, cam: [rig.x, rig.y], tip: sim.segs.length ? sim.tipPoint() : null }),
  };
  w.__ready = true;
}
