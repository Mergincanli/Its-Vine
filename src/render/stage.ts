// The stage: a 4:5 portrait frame showing 12 by 15 world units through an orthographic
// camera, with parallax layers, unlit palette-driven materials and the finish chain.

import {
  AdditiveBlending,
  BufferAttribute,
  CanvasTexture,
  LinearFilter,
  PlaneGeometry,
  BufferGeometry,
  Color,
  ColorManagement,
  CustomBlending,
  DynamicDrawUsage,
  Group,
  LinearSRGBColorSpace,
  Mesh,
  NoToneMapping,
  OneFactor,
  OneMinusSrcAlphaFactor,
  OrthographicCamera,
  Scene,
  ShaderMaterial,
  Sphere,
  UnsignedByteType,
  Vector2,
  Vector3,
  WebGLRenderTarget,
  WebGLRenderer,
} from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { KEYS, ROLE, ROLE_COUNT, blendPalette, roleColor, toHex, type KeyName, type Palette, type RGB } from '../art/palette.ts';
import { Pen, type Op, type TextOp } from '../art/pen.ts';
import { MeshBuilder, buildStatic } from './build.ts';

export const STAGE_W = 12;
export const STAGE_H = 15;
/** The one line: 0.2 % of the stage width. */
export const LINE_FRAC = 0.002;
export const MAX_LIGHTS = 8;

ColorManagement.enabled = false;

const VERT = /* glsl */ `
uniform vec3 uPal[${ROLE_COUNT}];
uniform float uLine;
uniform float uPx;
uniform float uTime;
uniform float uLineFade;
uniform float uHaze;
uniform vec3 uHazeCol;
uniform vec2 uTip;
uniform vec4 uLights[${MAX_LIGHTS}];
attribute vec2 aN;
attribute vec4 aRole;
attribute vec2 aPivot;
attribute vec4 aAnim;
varying vec3 vCol;
varying float vSide;
varying float vHalf;
varying float vAlpha;
void main() {
  vec2 p = position.xy;
  vec2 n = aN;
  vec3 col = mix(uPal[int(aRole.x + 0.5)], uPal[int(aRole.y + 0.5)], aRole.z / 255.0);
  float flags = aAnim.z;
  float sway = aAnim.x / 255.0;
  if (sway > 0.0 || flags > 0.5) {
    vec2 pv = aPivot;
    vec2 rel = p - pv;
    float ph = aAnim.y / 255.0;
    float ang = sway * 0.2 * sin(uTime * (0.9 + ph * 0.8) + ph * 6.2831)
              + sway * 0.07 * sin(uTime * 2.3 + ph * 40.0);
    float c = cos(ang);
    float s = sin(ang);
    mat2 R = mat2(c, s, -s, c);
    rel = R * rel;
    n = R * n;
    vec2 wp = (modelMatrix * vec4(pv, 0.0, 1.0)).xy;
    if (mod(flags, 2.0) > 0.5) {
      float L = 0.0;
      for (int i = 0; i < ${MAX_LIGHTS}; i++) {
        vec4 l = uLights[i];
        L = max(L, step(distance(wp, l.xy), l.z) * l.w);
      }
      col = mix(col, uPal[${ROLE.lit}], L);
    }
    if (flags > 1.5) {
      vec2 d = wp - uTip;
      float dl = length(d) + 0.0001;
      pv += d / dl * 0.55 * (1.0 - smoothstep(0.15, 1.25, dl));
    }
    p = pv + rel;
  }
  float code = aRole.w;
  if (code > 0.5) {
    float side = code > 127.5 ? -1.0 : 1.0;
    float hw = uLine * mod(code, 128.0) / 64.0;
    p += n * (hw + uPx);
    vSide = side * (hw + uPx);
    vHalf = hw;
    col = mix(col, uHazeCol, uLineFade);
  } else {
    vSide = 0.0;
    vHalf = 1000.0;
  }
  vCol = mix(col, uHazeCol, uHaze);
  vAlpha = aAnim.w / 255.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 0.0, 1.0);
}`;

const FRAG = /* glsl */ `
uniform float uPx;
uniform float uFade;
varying vec3 vCol;
varying float vSide;
varying float vHalf;
varying float vAlpha;
void main() {
  float a = clamp((vHalf - abs(vSide)) / uPx + 0.5, 0.0, 1.0) * vAlpha * uFade;
  gl_FragColor = vec4(vCol * a, a);
}`;

const SKY_FRAG = /* glsl */ `
uniform vec3 uPal[${ROLE_COUNT}];
varying vec2 vUv;
void main() {
  float y = vUv.y;
  vec3 c = y > 0.5
    ? mix(uPal[${ROLE.sky1}], uPal[${ROLE.sky0}], smoothstep(0.5, 1.0, y))
    : mix(uPal[${ROLE.sky2}], uPal[${ROLE.sky1}], smoothstep(0.0, 0.5, y));
  gl_FragColor = vec4(c, 1.0);
}`;

const HALO_VERT = /* glsl */ `
attribute vec2 aUv;
attribute vec4 aCol;
varying vec2 vUv;
varying vec4 vCol;
void main() {
  vUv = aUv;
  vCol = aCol;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, 0.0, 1.0);
}`;

const HALO_FRAG = /* glsl */ `
varying vec2 vUv;
varying vec4 vCol;
void main() {
  float d = length(vUv);
  float f = clamp(1.0 - d, 0.0, 1.0);
  // vCol.a > 1 selects a horizontal glare streak instead of a round halo.
  float a = vCol.a > 1.5 ? pow(clamp(1.0 - abs(vUv.x), 0.0, 1.0), 2.0) * pow(clamp(1.0 - abs(vUv.y), 0.0, 1.0), 6.0) * (vCol.a - 2.0)
                         : f * f * (0.55 + 0.45 * f) * vCol.a;
  gl_FragColor = vec4(vCol.rgb * a, 1.0);
}`;

const TEXT_FRAG = /* glsl */ `
uniform vec3 uPal[${ROLE_COUNT}];
uniform sampler2D map;
uniform vec3 uTone;
uniform float uFade;
varying vec2 vUv;
void main() {
  float a = texture2D(map, vUv).a * uFade;
  vec3 c = mix(uPal[int(uTone.x + 0.5)], uPal[int(uTone.y + 0.5)], uTone.z);
  gl_FragColor = vec4(c * a, a);
}`;

/** Lettering is drawn with a system serif. */
export const SERIF = 'Georgia, "Times New Roman", "Liberation Serif", "DejaVu Serif", serif';

const FINISH = {
  uniforms: {
    tDiffuse: { value: null },
    uRes: { value: new Vector2(1, 1) },
    uFringe: { value: 1.25 },
    uGrain: { value: 4 / 255 },
    uSeed: { value: 0 },
    uFade: { value: 0 },
    uFadeCol: { value: new Color(0, 0, 0) },
  },
  vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
uniform sampler2D tDiffuse;
uniform vec2 uRes;
uniform float uFringe;
uniform float uGrain;
uniform float uSeed;
uniform float uFade;
uniform vec3 uFadeCol;
varying vec2 vUv;
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
void main() {
  vec2 px = vec2(uFringe, 0.0) / uRes;
  // Red and cyan fringes: the red channel one way, green and blue the other.
  float r = texture2D(tDiffuse, vUv + px).r;
  vec2 gb = texture2D(tDiffuse, vUv - px).gb;
  vec3 c = vec3(r, gb);
  float g = hash(floor(gl_FragCoord.xy) + uSeed * 61.7) - 0.5;
  // Luminance grain, kept off the extremes so darks never hit pure black.
  c += g * 2.0 * uGrain * smoothstep(0.0, 0.08, dot(c, vec3(0.299, 0.587, 0.114)) + 0.03);
  c = mix(c, uFadeCol, uFade);
  // Light may bloom, but nothing clips: no pure white and no pure black leaves the frame.
  c = clamp(c, vec3(2.0 / 255.0), vec3(252.0 / 255.0));
  gl_FragColor = vec4(c, 1.0);
}`,
};

export interface Layer {
  name: string;
  group: Group;
  parallax: number;
  order: number;
  material: ShaderMaterial;
}

export interface LayerSpec {
  name: string;
  parallax: number;
  /** 0..1: how far the line fades toward the haze colour. */
  lineFade?: number;
  /** 0..1: how far every colour is pulled toward the haze colour. */
  haze?: number;
}

export const DEFAULT_LAYERS: LayerSpec[] = [
  { name: 'moon', parallax: 0.02, haze: 0 },
  { name: 'skyline', parallax: 0.08, haze: 0 },
  { name: 'far', parallax: 0.2, haze: 0, lineFade: 0.8 },
  { name: 'neighbours', parallax: 0.5, haze: 0.12, lineFade: 0.55 },
  { name: 'facade', parallax: 1, lineFade: 0.15 },
  { name: 'back', parallax: 1 },
  { name: 'play', parallax: 1 },
  { name: 'vine', parallax: 1 },
  { name: 'near', parallax: 1.05 },
  { name: 'front', parallax: 1 },
];

export class DynMesh {
  readonly mesh: Mesh;
  readonly pen = new Pen();
  private builder = new MeshBuilder(true);

  constructor(material: ShaderMaterial, order: number) {
    this.mesh = new Mesh(this.builder.build(), material);
    this.mesh.renderOrder = order;
    this.mesh.frustumCulled = false;
  }

  begin(): Pen {
    this.pen.ops.length = 0;
    return this.pen;
  }

  end(): void {
    this.mesh.geometry = this.builder.reset().add(this.pen.ops).build();
  }
}

interface Halo {
  x: number;
  y: number;
  rx: number;
  ry: number;
  c: RGB;
  a: number;
}

export class Stage {
  readonly renderer: WebGLRenderer;
  readonly canvas: HTMLCanvasElement;
  readonly scene = new Scene();
  readonly overlay = new Scene();
  readonly camera = new OrthographicCamera(-6, 6, 7.5, -7.5, -10, 10);
  readonly overlayCam = new OrthographicCamera(-6, 6, 7.5, -7.5, -10, 10);
  readonly composer: EffectComposer;
  readonly bloom: UnrealBloomPass;
  readonly finish: ShaderPass;
  /** The blended palette every material reads. */
  readonly pal: Palette = new Float32Array(ROLE_COUNT * 3);
  readonly view = { x: 6, y: 6, zoom: 1 };
  readonly layers = new Map<string, Layer>();
  readonly shared = {
    uPal: { value: this.pal },
    uLine: { value: 0.012 },
    uPx: { value: 0.01 },
    uTime: { value: 0 },
    uTip: { value: new Vector2(1e4, 1e4) },
    uLights: { value: new Float32Array(MAX_LIGHTS * 4) },
  };
  time = 0;
  width = 0;
  height = 0;
  pixelRatio = 1;
  private sky: Mesh;
  private haloMesh: Mesh;
  private halos: Halo[] = [];
  private haloPos = new Float32Array(256 * 4 * 3);
  private haloUv = new Float32Array(256 * 4 * 2);
  private haloCol = new Float32Array(256 * 4 * 4);
  private grainClock = 0;
  private overlayMat: ShaderMaterial;
  /** Counted over the whole frame, every pass. */
  stats = { calls: 0, triangles: 0 };

  constructor(parent: HTMLElement, layers: LayerSpec[] = DEFAULT_LAYERS) {
    this.renderer = new WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = LinearSRGBColorSpace;
    this.renderer.toneMapping = NoToneMapping;
    this.renderer.info.autoReset = false;
    this.canvas = this.renderer.domElement;
    this.canvas.style.display = 'block';
    this.canvas.style.touchAction = 'none';
    parent.appendChild(this.canvas);

    blendPalette(KEYS.teal, KEYS.teal, 0, this.pal);

    // Sky: glued to the camera.
    const skyGeo = new BufferGeometry();
    skyGeo.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    skyGeo.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
    skyGeo.setIndex([0, 1, 2, 0, 2, 3]);
    this.sky = new Mesh(
      skyGeo,
      new ShaderMaterial({
        uniforms: { uPal: this.shared.uPal },
        vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
        fragmentShader: SKY_FRAG,
        depthTest: false,
        depthWrite: false,
      }),
    );
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -1000;
    this.scene.add(this.sky);

    layers.forEach((spec, i) => {
      const group = new Group();
      this.scene.add(group);
      this.layers.set(spec.name, {
        name: spec.name,
        group,
        parallax: spec.parallax,
        order: (i + 1) * 100,
        material: this.makeMaterial(spec.lineFade ?? 0, spec.haze ?? 0),
      });
    });

    // Additive halos sit above the play layers.
    const hg = new BufferGeometry();
    const mk = (arr: Float32Array, size: number) => {
      const a = new BufferAttribute(arr, size);
      a.setUsage(DynamicDrawUsage);
      return a;
    };
    hg.setAttribute('position', mk(this.haloPos, 3));
    hg.setAttribute('aUv', mk(this.haloUv, 2));
    hg.setAttribute('aCol', mk(this.haloCol, 4));
    const hi = new Uint16Array(256 * 6);
    for (let i = 0; i < 256; i++) hi.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    hg.setIndex(new BufferAttribute(hi, 1));
    hg.boundingSphere = new Sphere(new Vector3(), 1e6);
    this.haloMesh = new Mesh(
      hg,
      new ShaderMaterial({
        vertexShader: HALO_VERT,
        fragmentShader: HALO_FRAG,
        blending: AdditiveBlending,
        depthTest: false,
        depthWrite: false,
        transparent: true,
      }),
    );
    this.haloMesh.frustumCulled = false;
    this.haloMesh.renderOrder = 5000;
    this.scene.add(this.haloMesh);

    this.overlayMat = this.makeMaterial(0, 0);

    const target = new WebGLRenderTarget(4, 4, { samples: 4, type: UnsignedByteType, depthBuffer: false });
    this.composer = new EffectComposer(this.renderer, target);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    // High threshold, low strength: only lamp cores, panes and the lantern glow.
    this.bloom = new UnrealBloomPass(new Vector2(256, 256), 0.26, 0.55, 0.82);
    this.composer.addPass(this.bloom);
    const over = new RenderPass(this.overlay, this.overlayCam);
    over.clear = false;
    over.clearDepth = false;
    this.composer.addPass(over);
    this.finish = new ShaderPass(FINISH);
    this.composer.addPass(this.finish);

    this.resize();
  }

  makeMaterial(lineFade: number, haze: number): ShaderMaterial {
    return new ShaderMaterial({
      uniforms: {
        ...this.shared,
        uLineFade: { value: lineFade },
        uHaze: { value: haze },
        uHazeCol: { value: new Color(0, 0, 0) },
        uFade: { value: 1 },
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
      blendSrcAlpha: OneFactor,
      blendDstAlpha: OneMinusSrcAlphaFactor,
    });
  }

  layer(name: string): Layer {
    const l = this.layers.get(name);
    if (!l) throw new Error(`no layer ${name}`);
    return l;
  }

  /** Add a finished display list to a layer. `sub` orders meshes within the layer. */
  addStatic(layerName: string, ops: Op[], sub = 0): Mesh {
    const l = this.layer(layerName);
    const mesh = new Mesh(buildStatic(ops), l.material);
    mesh.renderOrder = l.order + sub;
    l.group.add(mesh);
    return mesh;
  }

  /** Lettering on objects in the scene: each string becomes a small canvas texture. */
  addTexts(layerName: string, texts: TextOp[], sub = 1): Mesh[] {
    const l = this.layer(layerName);
    const out: Mesh[] = [];
    for (const t of texts) {
      const capPx = 72;
      const fontPx = capPx / 0.69;
      const cv = document.createElement('canvas');
      const cx = cv.getContext('2d') as CanvasRenderingContext2D;
      const font = `${t.italic ? 'italic ' : ''}600 ${fontPx}px ${SERIF}`;
      cx.font = font;
      const track = t.track * fontPx;
      let w = 0;
      for (const ch of t.str) w += cx.measureText(ch).width + track;
      w -= track;
      cv.width = Math.ceil(w + fontPx * 0.4);
      cv.height = Math.ceil(fontPx * 1.5);
      cx.font = font;
      cx.textBaseline = 'alphabetic';
      cx.fillStyle = '#fff';
      let x = fontPx * 0.2;
      const base = cv.height / 2 + capPx / 2;
      for (const ch of t.str) {
        cx.fillText(ch, x, base);
        x += cx.measureText(ch).width + track;
      }
      const tex = new CanvasTexture(cv);
      tex.minFilter = LinearFilter;
      tex.generateMipmaps = false;
      const tone = typeof t.tone === 'number' ? [t.tone, t.tone, 0] : t.tone;
      const mat = new ShaderMaterial({
        uniforms: { uPal: this.shared.uPal, map: { value: tex }, uTone: { value: new Vector3(tone[0], tone[1], tone[2]) }, uFade: { value: 1 } },
        vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: TEXT_FRAG,
        depthTest: false,
        depthWrite: false,
        transparent: true,
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
        blendSrcAlpha: OneFactor,
        blendDstAlpha: OneMinusSrcAlphaFactor,
      });
      const unit = t.size / capPx;
      const mesh = new Mesh(new PlaneGeometry(cv.width * unit, cv.height * unit), mat);
      mesh.position.set(t.x, t.y, 0);
      mesh.rotation.z = t.rot;
      mesh.renderOrder = l.order + sub;
      l.group.add(mesh);
      out.push(mesh);
    }
    return out;
  }

  addDynamic(layerName: string, sub = 50): DynMesh {
    const l = this.layer(layerName);
    const d = new DynMesh(l.material, l.order + sub);
    l.group.add(d.mesh);
    return d;
  }

  /** A dynamic mesh in screen space, drawn after bloom (weather, the lantern ring, cards). */
  addOverlay(order = 0): DynMesh {
    const d = new DynMesh(this.overlayMat, order);
    this.overlay.add(d.mesh);
    return d;
  }

  setKey(a: KeyName, b: KeyName = a, t = 0): void {
    blendPalette(KEYS[a], KEYS[b], t, this.pal);
  }

  setPalette(p: Palette): void {
    this.pal.set(p);
  }

  /** A soft additive halo for this frame, in play-layer world space. */
  halo(x: number, y: number, r: number, role: number, alpha: number, ry = r): void {
    if (this.halos.length < 256) this.halos.push({ x, y, rx: r, ry, c: roleColor(this.pal, role), a: alpha });
  }

  /** A horizontal glare streak through a light. */
  glare(x: number, y: number, w: number, h: number, role: number, alpha: number): void {
    if (this.halos.length < 256) this.halos.push({ x, y, rx: w, ry: h, c: roleColor(this.pal, role), a: 2 + alpha });
  }

  setLights(lights: { x: number; y: number; r: number; s: number }[]): void {
    const u = this.shared.uLights.value;
    u.fill(0);
    for (let i = 0; i < Math.min(MAX_LIGHTS, lights.length); i++) {
      u[i * 4] = lights[i].x;
      u[i * 4 + 1] = lights[i].y;
      u[i * 4 + 2] = lights[i].r;
      u[i * 4 + 3] = lights[i].s;
    }
  }

  resize(w = window.innerWidth, h = window.innerHeight, pixelRatio = Math.min(window.devicePixelRatio || 1, 2)): void {
    // The largest 4:5 frame that fits, as tall as the window when it can be.
    let sh = h;
    let sw = Math.round((sh * STAGE_W) / STAGE_H);
    if (sw > w) {
      sw = w;
      sh = Math.round((sw * STAGE_H) / STAGE_W);
    }
    this.width = sw;
    this.height = sh;
    this.pixelRatio = pixelRatio;
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(sw, sh);
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(sw, sh);
    (this.finish.uniforms.uRes.value as Vector2).set(sw * pixelRatio, sh * pixelRatio);
    this.canvas.style.position = 'absolute';
    this.canvas.style.left = `${Math.round((w - sw) / 2)}px`;
    this.canvas.style.top = `${Math.round((h - sh) / 2)}px`;
  }

  /** Stage point (0..1, 0..1 from the top-left of the frame) to play-layer world space. */
  toWorld(u: number, v: number): { x: number; y: number } {
    const z = this.view.zoom;
    return { x: this.view.x + (u - 0.5) * STAGE_W * z, y: this.view.y + (0.5 - v) * STAGE_H * z };
  }

  /** Client (mouse) coordinates to play-layer world space, clamped to the stage. */
  clientToWorld(cx: number, cy: number): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    const u = Math.min(1, Math.max(0, (cx - r.left) / r.width));
    const v = Math.min(1, Math.max(0, (cy - r.top) / r.height));
    return this.toWorld(u, v);
  }

  render(dt: number): void {
    this.time += dt;
    const { x, y, zoom } = this.view;
    const cam = this.camera;
    cam.left = (-STAGE_W / 2) * zoom;
    cam.right = (STAGE_W / 2) * zoom;
    cam.top = (STAGE_H / 2) * zoom;
    cam.bottom = (-STAGE_H / 2) * zoom;
    cam.position.set(x, y, 5);
    cam.updateProjectionMatrix();
    const px = (STAGE_W * zoom) / (this.width * this.pixelRatio);
    this.shared.uPx.value = px;
    this.shared.uLine.value = Math.max((STAGE_W * zoom * LINE_FRAC) / 2, px * 0.6);
    this.shared.uTime.value = this.time;
    const haze = roleColor(this.pal, ROLE.sky1);
    for (const l of this.layers.values()) {
      l.group.position.set(x * (1 - l.parallax), y * (1 - l.parallax), 0);
      (l.material.uniforms.uHazeCol.value as Color).setRGB(haze[0], haze[1], haze[2]);
    }

    // Halos.
    const n = this.halos.length;
    for (let i = 0; i < n; i++) {
      const h = this.halos[i];
      const o = i * 12;
      const corners = [-1, -1, 1, -1, 1, 1, -1, 1];
      for (let k = 0; k < 4; k++) {
        this.haloPos[o + k * 3] = h.x + corners[k * 2] * h.rx;
        this.haloPos[o + k * 3 + 1] = h.y + corners[k * 2 + 1] * h.ry;
        this.haloPos[o + k * 3 + 2] = 0;
        this.haloUv[i * 8 + k * 2] = corners[k * 2];
        this.haloUv[i * 8 + k * 2 + 1] = corners[k * 2 + 1];
        this.haloCol[i * 16 + k * 4] = h.c[0];
        this.haloCol[i * 16 + k * 4 + 1] = h.c[1];
        this.haloCol[i * 16 + k * 4 + 2] = h.c[2];
        this.haloCol[i * 16 + k * 4 + 3] = h.a;
      }
    }
    const hg = this.haloMesh.geometry;
    for (const name of ['position', 'aUv', 'aCol']) (hg.getAttribute(name) as BufferAttribute).needsUpdate = true;
    hg.setDrawRange(0, n * 6);
    this.haloMesh.visible = n > 0;
    this.halos.length = 0;

    // Grain steps at 12 frames per second.
    this.grainClock += dt;
    if (this.grainClock >= 1 / 12) {
      this.grainClock %= 1 / 12;
      this.finish.uniforms.uSeed.value = (this.finish.uniforms.uSeed.value + 1) % 997;
    }
    const dark = roleColor(this.pal, ROLE.dark);
    this.renderer.setClearColor(new Color(dark[0], dark[1], dark[2]), 1);
    (this.finish.uniforms.uFadeCol.value as Color).setRGB(dark[0], dark[1], dark[2]);
    document.body.style.background = toHex(dark);

    this.renderer.info.reset();
    this.composer.render(dt);
    this.stats.calls = this.renderer.info.render.calls;
    this.stats.triangles = this.renderer.info.render.triangles;
  }

  /** Fade the whole frame to the key's darkest tone (0 = clear, 1 = dark). */
  setFade(f: number): void {
    this.finish.uniforms.uFade.value = f;
  }

  dispose(): void {
    this.renderer.dispose();
    this.canvas.remove();
  }
}
