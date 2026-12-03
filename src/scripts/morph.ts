import { smoothToward } from '../data/beats';
import { STORY_MODE } from '../data/story-mode';
import { DUST, flowPhase, gridMask, mulberry32, sampleMask, scatter, stickyTop, storyPhase } from '../data/morph';

const SKIN = { GLOW: 'glow', PIXEL: 'pixel' } as const;
const CSS_VALUE = { NORMAL: 'normal', CENTER: 'center', RIGHT: 'right', END: 'end' } as const;

const SKINS = {
  [SKIN.GLOW]: { count: 7000, size: 2.6, pixel: 0 },
  [SKIN.PIXEL]: { count: 5000, size: 5, pixel: 1 },
} as const;
type Skin = keyof typeof SKINS;

const FOLLOW_RATE = 8;
const SCROLL_SNAP = 0.5;
const MAX_FRAME_SECONDS = 0.1;
const DUST_ALPHA = 0.3;
const MAX_DPR = 1.5;
const MOUSE_RATE = 6;
const SEED = 20261202;

const VERTEX = `
attribute vec2 aFrom;
attribute vec2 aTo;
attribute float aSeed;
uniform vec2 uRes;
uniform vec2 uOffFrom;
uniform vec2 uOffTo;
uniform vec2 uAlpha;
uniform vec2 uDust;
uniform vec3 uMouse;
uniform float uT;
uniform float uTime;
uniform float uSize;
uniform float uDpr;
uniform float uPixel;
varying float vAlpha;
varying float vMix;
varying float vRound;
void main() {
  float d = clamp((uT - aSeed * 0.35) / 0.65, 0.0, 1.0);
  float e = d * d * (3.0 - 2.0 * d);
  vec2 p = mix(aFrom + uOffFrom, aTo + uOffTo, e);
  float arc = sin(3.14159 * e);
  float a = aSeed * 251.0 + uTime * 0.6;
  p += vec2(cos(a), sin(a)) * arc * (40.0 + 260.0 * fract(aSeed * 7.13));
  float drift = 0.7 * (1.0 - uPixel) + 22.0 * mix(uDust.x, uDust.y, e);
  p += vec2(sin(uTime * 0.9 + aSeed * 91.0), cos(uTime * 0.7 + aSeed * 67.0)) * drift;
  vec2 dm = p - uMouse.xy;
  float dl = length(dm);
  p += dm / max(dl, 1.0) * uMouse.z * 70.0 * exp(-dl * dl / 16000.0);
  if (uPixel > 0.5) p = (floor(p / uSize) + 0.5) * uSize;
  vec2 clip = p / uRes * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
  gl_PointSize = uSize * uDpr * (1.0 + arc * 1.2 * (1.0 - uPixel));
  vAlpha = mix(uAlpha.x, uAlpha.y, e) * mix(0.65 + 0.35 * fract(aSeed * 31.7), 1.0, uPixel);
  vMix = mix(clamp(p.x / uRes.x * 1.3 - 0.15 + (fract(aSeed * 13.37) - 0.5) * 0.25, 0.0, 1.0), arc, uPixel);
  vRound = 1.0 - uPixel;
}`;

const FRAGMENT = `
precision mediump float;
uniform vec3 uColA;
uniform vec3 uColB;
varying float vAlpha;
varying float vMix;
varying float vRound;
void main() {
  float a = vAlpha;
  if (vRound > 0.5) a *= smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5));
  gl_FragColor = vec4(mix(uColA, uColB, vMix) * a, a);
}`;

interface Track {
  readonly root: HTMLElement;
  readonly anchor: HTMLElement;
  readonly story: boolean;
  readonly targets: readonly (HTMLElement | null)[];
  shapes: (Float32Array | null)[];
  top: number;
  height: number;
  left: number;
}

const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });

function rgb(color: string): [number, number, number] {
  if (!probe) return [1, 1, 1];
  probe.clearRect(0, 0, 1, 1);
  probe.fillStyle = color;
  probe.fillRect(0, 0, 1, 1);
  const [r, g, b] = probe.getImageData(0, 0, 1, 1).data;
  return [r! / 255, g! / 255, b! / 255];
}

const luminance = ([r, g, b]: readonly number[]) => 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;

function offsetWithin(el: HTMLElement, anchor: HTMLElement): { x: number; y: number } {
  let x = 0;
  let y = 0;
  let node: HTMLElement | null = el;
  while (node && node !== anchor) {
    x += node.offsetLeft;
    y += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  if (node === anchor) return { x, y };
  const a = anchor.getBoundingClientRect();
  const b = el.getBoundingClientRect();
  return { x: b.left - a.left, y: b.top - a.top };
}

function textShape(el: HTMLElement, anchor: HTMLElement, count: number, cell: number, rand: () => number): Float32Array | null {
  const box = el.offsetWidth;
  const height = Math.ceil(el.offsetHeight);
  const named = el.dataset.morphTarget;
  const text = (named || el.textContent || '').trim().replace(/\s+/g, ' ');
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!box || !height || !text || !ctx) return null;
  const cs = getComputedStyle(el);
  const range = document.createRange();
  range.selectNodeContents(el);
  const shown = range.getBoundingClientRect().width * (box / (el.getBoundingClientRect().width || 1));
  const setup = () => {
    ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    if (cs.letterSpacing !== CSS_VALUE.NORMAL) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = cs.letterSpacing;
    return ctx.measureText(text);
  };
  const raw = setup();
  const squeeze = !named && shown > 0 && raw.width > 0 ? Math.min(1, shown / raw.width) : 1;
  const textWidth = raw.width * squeeze;
  const centered = cs.textAlign === CSS_VALUE.CENTER;
  const right = cs.textAlign === CSS_VALUE.RIGHT || cs.textAlign === CSS_VALUE.END;
  const start = centered ? (box - textWidth) / 2 : right ? box - textWidth : 0;
  const pad = Math.ceil(parseFloat(cs.fontSize) * 0.2);
  const width = Math.ceil(textWidth) + pad * 2;
  canvas.width = width;
  canvas.height = height;
  const m = setup();
  ctx.translate(pad, 0);
  ctx.scale(squeeze, 1);
  ctx.fillText(text, 0, height / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  const data = ctx.getImageData(0, 0, width, height).data;
  const alpha = new Uint8Array(width * height);
  for (let i = 0; i < alpha.length; i++) alpha[i] = data[i * 4 + 3]!;
  const points = cell ? gridMask(alpha, width, cell, count, rand) : sampleMask(alpha, width, count, rand);
  const at = offsetWithin(el, anchor);
  for (let i = 0; i < count; i++) {
    points[i * 2] += at.x + start - pad;
    points[i * 2 + 1] += at.y;
  }
  return points;
}

function track(root: HTMLElement): Track {
  const story = root.hasAttribute('data-story');
  const anchor = (story && root.querySelector<HTMLElement>('.story-stage')) || root;
  const scenes = story ? [...root.querySelectorAll<HTMLElement>('[data-story-scene]')] : [root];
  const targets = scenes.map((scene) => scene.querySelector<HTMLElement>('[data-morph-target]'));
  return { root, anchor, story, targets, shapes: [], top: 0, height: 0, left: 0 };
}

function compile(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
}

export function initMorph(): () => void {
  const html = document.documentElement;
  const roots = [...document.querySelectorAll<HTMLElement>('[data-morph]')];
  if (!roots.length) return () => {};
  const skin: Skin = roots[0]!.dataset.morph === SKIN.PIXEL ? SKIN.PIXEL : SKIN.GLOW;
  const { count, size, pixel } = SKINS[skin];

  const canvas = document.createElement('canvas');
  canvas.className = 'morph-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: true });
  const vs = gl && compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fs = gl && compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl && vs && fs ? gl.createProgram() : null;
  if (!gl || !vs || !fs || !program) return () => {};
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return () => {};
  gl.useProgram(program);
  document.body.append(canvas);

  const u = (name: string) => gl.getUniformLocation(program, name);
  const uniforms = {
    res: u('uRes'), offFrom: u('uOffFrom'), offTo: u('uOffTo'), alpha: u('uAlpha'), dust: u('uDust'),
    mouse: u('uMouse'), t: u('uT'), time: u('uTime'), size: u('uSize'), dpr: u('uDpr'), pixel: u('uPixel'),
    colA: u('uColA'), colB: u('uColB'),
  };
  const buffer = (name: string, itemSize: number, data: Float32Array) => {
    const buf = gl.createBuffer();
    const loc = gl.getAttribLocation(program, name);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, itemSize, gl.FLOAT, false, 0, 0);
    return buf;
  };
  const rand = mulberry32(SEED);
  const seeds = Float32Array.from({ length: count }, () => rand());
  buffer('aSeed', 1, seeds);
  const fromBuf = buffer('aFrom', 2, new Float32Array(count * 2));
  const toBuf = buffer('aTo', 2, new Float32Array(count * 2));
  gl.uniform1f(uniforms.size, size);
  gl.uniform1f(uniforms.pixel, pixel);

  const tracks = roots.map(track);
  let dust: Float32Array = new Float32Array(count * 2);
  let width = 0;
  let height = 0;
  let uploaded = '';
  let frame = 0;
  let last = 0;
  let time = 0;
  let y = scrollY;
  const mouse = { x: -1e4, y: -1e4, on: 0, strength: 0 };

  const resolve = (prop: string) => {
    const swatch = document.createElement('i');
    swatch.style.color = `var(${prop})`;
    roots[0]!.append(swatch);
    const color = getComputedStyle(swatch).color;
    swatch.remove();
    return rgb(color);
  };

  const paint = () => {
    const a = resolve('--morph-a');
    const b = resolve('--morph-b');
    gl.uniform3fv(uniforms.colA, a);
    gl.uniform3fv(uniforms.colB, b);
    const lightPage = luminance(rgb(getComputedStyle(document.body).backgroundColor)) > 0.5;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, skin === SKIN.GLOW && !lightPage ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
  };

  const measure = () => {
    if (html.dataset.storyMode !== STORY_MODE.SCRUB) {
      delete html.dataset.morphReady;
      cancelAnimationFrame(frame);
      frame = 0;
      gl.clear(gl.COLOR_BUFFER_BIT);
      return;
    }
    width = innerWidth;
    height = innerHeight;
    const dpr = Math.min(MAX_DPR, devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uniforms.res, width, height);
    gl.uniform1f(uniforms.dpr, dpr);
    const shapeRand = mulberry32(SEED);
    dust = scatter(count, width, height, shapeRand);
    for (const t of tracks) {
      const rect = t.root.getBoundingClientRect();
      t.top = rect.top + scrollY;
      t.height = rect.height;
      t.left = t.anchor.getBoundingClientRect().left + scrollX;
      t.shapes = t.targets.map((el) => (el ? textShape(el, t.anchor, count, pixel ? size : 0, shapeRand) : null));
    }
    uploaded = '';
    paint();
    html.dataset.morphReady = '';
    wake();
  };

  const upload = (buf: WebGLBuffer | null, data: Float32Array) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
  };

  const tick = (now: number) => {
    const dt = Math.min(MAX_FRAME_SECONDS, (now - last) / 1000);
    last = now;
    time += dt;
    y = smoothToward(y, scrollY, dt, FOLLOW_RATE, SCROLL_SNAP);
    mouse.strength = smoothToward(mouse.strength, mouse.on, dt, MOUSE_RATE, 0.001);
    const active = tracks.find((t) => t.top - y < height && t.top - y + t.height > 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (!active) {
      frame = y === scrollY ? 0 : requestAnimationFrame(tick);
      return;
    }
    const top = active.top - y;
    const phase = active.story ? storyPhase(top, active.height, height, active.shapes.length) : flowPhase(top, height);
    const shapeAt = (i: number) => (i === DUST ? null : active.shapes[i] ?? null);
    const from = shapeAt(phase.from);
    const to = shapeAt(phase.to);
    const key = `${tracks.indexOf(active)}:${phase.from}:${phase.to}`;
    if (key !== uploaded) {
      upload(fromBuf, from ?? dust);
      upload(toBuf, to ?? dust);
      uploaded = key;
    }
    const liveTop = active.top - scrollY;
    const anchorTop = active.story ? stickyTop(liveTop, active.height, height) : liveTop;
    const anchorLeft = active.left - scrollX;
    gl.uniform2f(uniforms.offFrom, from ? anchorLeft : 0, from ? anchorTop : 0);
    gl.uniform2f(uniforms.offTo, to ? anchorLeft : 0, to ? anchorTop : 0);
    gl.uniform2f(uniforms.alpha, from ? 1 : DUST_ALPHA * phase.t, to ? 1 : DUST_ALPHA * (1 - phase.t));
    gl.uniform2f(uniforms.dust, from ? 0 : 1, to ? 0 : 1);
    gl.uniform3f(uniforms.mouse, mouse.x, mouse.y, mouse.strength);
    gl.uniform1f(uniforms.t, phase.t);
    gl.uniform1f(uniforms.time, time);
    gl.drawArrays(gl.POINTS, 0, count);
    frame = requestAnimationFrame(tick);
  };

  function wake(): void {
    if (frame || !('morphReady' in html.dataset)) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  const onPointer = (e: PointerEvent) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.on = 1;
  };
  const onLeave = () => {
    mouse.on = 0;
  };
  let pending = 0;
  const remeasure = () => {
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(measure);
  };
  const layout = new ResizeObserver(remeasure);
  const theme = new MutationObserver(paint);

  layout.observe(document.body);
  theme.observe(html, { attributes: true, attributeFilter: ['data-theme'] });
  addEventListener('scroll', wake, { passive: true });
  addEventListener('resize', remeasure, { passive: true });
  addEventListener('pointermove', onPointer, { passive: true });
  document.addEventListener('pointerleave', onLeave);
  document.fonts.ready.then(remeasure);
  measure();

  return () => {
    cancelAnimationFrame(frame);
    cancelAnimationFrame(pending);
    layout.disconnect();
    theme.disconnect();
    removeEventListener('scroll', wake);
    removeEventListener('resize', remeasure);
    removeEventListener('pointermove', onPointer);
    document.removeEventListener('pointerleave', onLeave);
    delete html.dataset.morphReady;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    canvas.remove();
  };
}
