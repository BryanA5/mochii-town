/**
 * "Luces realistas" (on by default, off in Configuración → Pantalla): the same map lit by a sun, a moon, lanterns and
 * windows. Nothing of the map's pictures is changed on disk; when a map loads, this makes from them, once:
 *
 *   - its things lit from the upper right (relight): a bright edge on that side, cold shade on the other;
 *   - the shadow the sun makes of each one (sombras), stretched to the lower left;
 *   - the light of each lantern or flame with the shadows of what stands around it cut out of it (halos);
 *   - the shine of the ice and the lanterns' reflections on it; indoors, the light coming in through the windows.
 *
 * And every frame: the color of the hour (tone), patches of sun drifting over the snow, the bloom of the lights, and for
 * each character its shadow (away from the sun or from the nearest lantern), its lit edge and its reflection on the ice.
 */
import { PHASES } from '../../shared/src/clock.ts';
import { MAPS, type MapObject } from '../../shared/src/map.gen.ts';
import { ANCHOR_X, ANCHOR_Y, PAD_TOP, PAD_X } from '../../shared/src/character.ts';
import { BLOOM_END, BLOOM_STOPS, FLAT_Y, GLOW_STOPS, gradSprite, HALO_END, HALO_STOPS, Lighting, LM, MARGIN, noise, type View } from './lighting.ts';
import { rgb01, SURF_COVERED, SURF_STEP, type Light, type MapArt, type MapSprite, type Pic } from './mapArt.ts';
import { Frozen } from './statics.ts';

export const REAL_KEY = 'ht.luces';
/** Is it on? (On unless the player turned it off.) */
export const realOn = () => localStorage.getItem(REAL_KEY) !== 'off' && localStorage.getItem(REAL_KEY) !== '0';

type RGB = [number, number, number];
const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const smooth = (t: number) => { const x = clamp(t); return x * x * (3 - 2 * x); };
const css = (c: readonly number[], a = 1) => `rgba(${c.map((v) => Math.round(clamp(v) * 255)).join(',')},${a})`;
const sheet = (w: number, h: number, read = false) => {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  return [c, c.getContext('2d', read ? { willReadFrequently: true } : undefined)!] as const;
};

// ---------------- the hour
/**
 * mul: what the scene is multiplied by in the shade; sun: what the patches of light add to it; shadow: how strong the cast
 * shadows are; rim, rimA: color and strength of the characters' lit edge; glow, glowA: the haze from the sun's corner;
 * ice: the ice's shine; lamps: 0 off .. 1 on; beams, pane: indoors, the light through the windows and what they show.
 */
export interface Tone { mul: RGB; sun: RGB; shadow: number; rim: string; rimA: number; glow: RGB; glowA: number; ice: number; lamps: number; room: RGB; beams: number; pane: RGB; paneA: number }
const DAY: Tone = { mul: [0.9, 0.945, 1], sun: [0.13, 0.075, 0.01], shadow: 1, rim: '#fff8e4', rimA: 0.5, glow: [1, 0.93, 0.78], glowA: 0.1, ice: 0.75, lamps: 0, room: [1, 1, 1], beams: 1, pane: [0.6, 0.85, 1], paneA: 0 };
const GOLD: Tone = { mul: [0.84, 0.66, 0.68], sun: [0.26, 0.16, 0], shadow: 0.62, rim: '#ffb469', rimA: 1, glow: [1, 0.52, 0.16], glowA: 0.36, ice: 0.9, lamps: 0.45, room: [1, 0.88, 0.8], beams: 0.95, pane: [1, 0.62, 0.36], paneA: 0.62 };
const NIGHT: Tone = { mul: [0.4, 0.45, 0.76], sun: [0.07, 0.08, 0.09], shadow: 0.5, rim: '#b9c8ff', rimA: 0.28, glow: [0.35, 0.42, 1], glowA: 0.035, ice: 0.34, lamps: 1, room: [0.82, 0.8, 0.94], beams: 0.16, pane: [0.13, 0.16, 0.42], paneA: 0.86 };
const DAWN: Tone = { mul: [0.84, 0.76, 0.9], sun: [0.17, 0.15, 0.06], shadow: 0.7, rim: '#ffd3c4', rimA: 0.8, glow: [1, 0.68, 0.66], glowA: 0.2, ice: 0.8, lamps: 0.3, room: [0.98, 0.91, 0.92], beams: 0.75, pane: [1, 0.78, 0.74], paneA: 0.5 };
const mixTone = (a: Tone, b: Tone, t: number): Tone => {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const n = (x: number, y: number) => x + (y - x) * t, v = (x: RGB, y: RGB) => x.map((c, i) => n(c, y[i])) as RGB;
  return { mul: v(a.mul, b.mul), sun: v(a.sun, b.sun), shadow: n(a.shadow, b.shadow), rim: t < 0.5 ? a.rim : b.rim, rimA: n(a.rimA, b.rimA), glow: v(a.glow, b.glow), glowA: n(a.glowA, b.glowA),
    ice: n(a.ice, b.ice), lamps: n(a.lamps, b.lamps), room: v(a.room, b.room), beams: n(a.beams, b.beams), pane: v(a.pane, b.pane), paneA: n(a.paneA, b.paneA) };
};
/** How much of the day, before dusk, turns golden, and after dawn, rosy (part of the cycle: about 5 and 3 minutes). */
const GOLDEN = 0.1, ROSY = 0.06;
/** The light at a phase of the day (clock.ts). The sun goes down golden for a few minutes before the night starts. */
export function toneAt(p: number): Tone {
  if (p < PHASES.dusk - GOLDEN) return mixTone(DAWN, DAY, smooth(p / ROSY));
  if (p < PHASES.dusk) return mixTone(DAY, GOLD, smooth((p - PHASES.dusk + GOLDEN) / GOLDEN));
  if (p < PHASES.night) return mixTone(GOLD, NIGHT, smooth(((p - PHASES.dusk) / (PHASES.night - PHASES.dusk) - 0.5) * 2));
  if (p < PHASES.dawn) return NIGHT;
  return mixTone(NIGHT, DAWN, smooth((p - PHASES.dawn) / (1 - PHASES.dawn)));
}

// ---------------- what is made once per map
/** A layer as big as the world kept at half its size: it is soft anyway, and takes a quarter of the memory. */
class Soft {
  private f: Frozen;
  constructor(c: HTMLCanvasElement) { this.f = new Frozen(c); }
  draw(ctx: CanvasRenderingContext2D, v: View) {
    const x0 = Math.max(0, v.camX), y0 = Math.max(0, v.camY), x1 = Math.min(this.f.canvas.width * 2, v.camX + v.vw), y1 = Math.min(this.f.canvas.height * 2, v.camY + v.vh);
    if (x1 <= x0 || y1 <= y0) return;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.f.image, x0 / 2, y0 / 2, (x1 - x0) / 2, (y1 - y0) / 2, (x0 - v.camX) * v.scale, (y0 - v.camY) * v.scale, (x1 - x0) * v.scale, (y1 - y0) * v.scale);
    ctx.imageSmoothingEnabled = false;
  }
}
/** A window's panes as they look lit (or, indoors, one flat color to tint), at their place in the world; oy: what stands lower is in front. */
interface Panes { c: HTMLCanvasElement; x: number; y: number }
/** Light already drawn, half size, at its place in the world. */
interface Stamp { c: Frozen; x: number; y: number }
export interface Real { shadows: Soft; ice: Soft | null; mirror: Soft | null; beams: Soft | null; panes: Panes[]; halos: Map<Light, { c: Frozen; R: number }>; lights: Light[]; trees: Stamp[]; inside: boolean }

/** Towards the sun: up and to the right. */
const LX = 0.62, LY = -0.78;
/** How a thing h px tall throws its shadow: this much to the left and down per px (less the taller it is). */
const SHEAR_X = 0.8, SHEAR_Y = 0.3, TALL = 120;
/** Blurs a one-channel picture (box, r px to each side), twice. */
function blur(a: Float32Array, w: number, h: number, r: number): Float32Array {
  let src = a, n = 2 * r + 1;
  for (let pass = 0; pass < 2; pass++) {
    const t = new Float32Array(w * h), o = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      let s = 0;
      for (let x = -r; x <= r; x++) s += x >= 0 && x < w ? src[y * w + x] : 0;
      for (let x = 0; x < w; x++) { t[y * w + x] = s / n; s += (x + r + 1 < w ? src[y * w + x + r + 1] : 0) - (x - r >= 0 ? src[y * w + x - r] : 0); }
    }
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let y = -r; y <= r; y++) s += y >= 0 && y < h ? t[y * w + x] : 0;
      for (let y = 0; y < h; y++) { o[y * w + x] = s / n; s += (y + r + 1 < h ? t[(y + r + 1) * w + x] : 0) - (y - r >= 0 ? t[(y - r) * w + x] : 0); }
    }
    src = o;
  }
  return src;
}
/**
 * A thing's picture lit from the sun's side. Its roundness is read from its outline: where it faces the sun it takes
 * warm white, where it faces away it gets darker and colder; its colors, a little deeper. amount: 0 flat .. 1 round.
 */
function relight(im: Pic, amount: number): HTMLCanvasElement {
  const w = im.width, h = im.height, [c, g] = sheet(w, h, true);
  g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, w, h), o = d.data, N = w * h;
  const A = new Float32Array(N), L = new Float32Array(N);
  for (let i = 0; i < N; i++) if (o[i * 4 + 3]) { A[i] = 1; L[i] = (o[i * 4] * 0.3 + o[i * 4 + 1] * 0.59 + o[i * 4 + 2] * 0.11) / 255; }
  const R = Math.round(clamp(Math.min(w, h) * 0.11, 2, 11)), B = blur(A, w, h, R), M = blur(L, w, h, 2), k = (2 * R + 1) * 0.85;
  const at = (a: Float32Array, x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : a[y * w + x]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, j = i * 4;
    if (!o[j + 3]) continue;
    let s = -((at(B, x + 1, y) - at(B, x - 1, y)) * LX + (at(B, x, y + 1) - at(B, x, y - 1)) * LY) * k * amount;
    // the relief drawn inside it: a clump's bright side facing the sun gets a bit more
    s += ((at(M, x - 1, y + 1) - at(M, x + 1, y - 1)) * -1.1) * amount;
    s = clamp(s, -1, 1);
    const lum = L[i], blue = o[j + 2] > o[j] + 6 ? 1.3 : 1.16;
    for (let n = 0; n < 3; n++) {
      let v = lum + (o[j + n] / 255 - lum) * blue;
      v = (v - 0.5) * 1.07 + 0.51;
      if (s > 0) v += ([1, 0.985, 0.93][n] - v) * s * 0.55 * (0.25 + 0.75 * lum);
      else v *= 1 + s * [0.42, 0.3, 0.1][n];
      o[j + n] = clamp(v) * 255;
    }
  }
  g.putImageData(d, 0, 0);
  return c;
}

/** Things without a cast shadow of their own: painted backgrounds, cliffs, what hangs or lies flat. */
const NO_CAST = /^(cima-fondo|colina-|telesilla-plataforma|cojin|manta)|colgado/;
/** What blocks a lantern's light: whatever stands on the ground, but for pebbles and grass. */
const NO_BLOCK = /^(cima-fondo|colina-|telesilla-plataforma|cojin|manta|piedrita|matita|farolito|farol-redondo|plato|guitarra|violin|flauta|trompeta)|colgado/;
const SUN_SHADOW = 'rgba(40,104,226,0.5)', ROOM_SHADOW = 'rgba(38,30,78,0.34)';

/** The shadows of everything, in one color (two that overlap don't get darker), at half size: soft edges. */
function castShadows(art: MapArt, W: number, H: number, inside: boolean): HTMLCanvasElement {
  const [full, g] = sheet(W, H);
  for (const { o, frames: [im], sx, sy } of art.sprites) {
    if (o.food || NO_CAST.test(o.name) || (inside && !o.shadow)) continue;
    const h = im.height * sy, base = o.y - Math.min(7, h * 0.07), k = Math.min(1, TALL / h);
    // indoors the light comes from the windows, on the left
    const cx = inside ? -0.32 : SHEAR_X * k, cy = inside ? -0.14 : -SHEAR_Y * k;
    g.setTransform(1, 0, cx, cy, o.x0 - cx * (base - o.y0), base - cy * (base - o.y0));
    g.drawImage(im, 0, 0, im.width * sx, h);
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  // and the ones on the ground right under each thing, as they are in the map
  for (let i = 0; i < 6; i++) g.drawImage(art.shadows, 0, 0);
  const [c, q] = sheet(W / 2, H / 2);
  q.imageSmoothingEnabled = true; q.imageSmoothingQuality = 'high';
  q.drawImage(full, 0, 0, W / 2, H / 2);
  q.globalCompositeOperation = 'source-in';
  q.fillStyle = inside ? ROOM_SHADOW : SUN_SHADOW;
  q.fillRect(0, 0, c.width, c.height);
  return c;
}

/** Where a thing touches the ground: [x0, x1, y] in the world, from the lowest rows of its picture. */
function footOf(sp: MapSprite): [number, number, number] {
  const im = sp.frames[0], rows = Math.min(7, im.height), [, g] = sheet(im.width, rows, true);
  g.drawImage(im, 0, -(im.height - rows));
  const d = g.getImageData(0, 0, im.width, rows).data;
  let a = im.width, b = 0;
  for (let i = 0; i < im.width * rows; i++) if (d[i * 4 + 3] > 128) { a = Math.min(a, i % im.width); b = Math.max(b, i % im.width); }
  return [sp.o.x0 + a * sp.sx, sp.o.x0 + (b + 1) * sp.sx, sp.o.y - 3];
}
/** What is right under a lantern is multiplied by this: it takes its color (two lanterns together don't burn it white). */
const lampOn = (c: readonly number[]) => [c[0], c[1] * 0.97, Math.max(c[2], 0.7)].map((v) => Math.round(255 * Math.min(1, v ** 0.9 * 1.02))).join(',');
/** A light with the shadows of what stands around it. null: nothing does. */
function halo(l: Light, feet: { o: MapObject; f: [number, number, number] }[]): { c: Frozen; R: number } | null {
  const R = l.r * HALO_END, near = feet.filter(({ o, f }) => {
    const mid = (f[0] + f[1]) / 2, wide = (f[1] - f[0]) / 2;
    // not what holds it
    if (Math.abs(mid - l.x) < wide + 14 && f[2] > l.y - 12 && f[2] < l.y + 14) return false;
    return Math.abs(mid - l.x) - wide < R && Math.abs(f[2] - l.y) < R * FLAT_Y && o.y > l.y - R;
  });
  if (!near.length) return null;
  const S = LM, w = (R * 2) / S, h = (R * 2 * FLAT_Y) / S, [c, g] = sheet(w, h), col = lampOn(l.color);
  g.drawImage(gradSprite(HALO_STOPS, col, R), 0, 0, w, h);
  // the shadows, drawn small and stretched back: soft
  const Q = 2, [m, q] = sheet(w / Q, h / Q);
  q.setTransform(1 / (S * Q), 0, 0, 1 / (S * Q), (R - l.x) / (S * Q), (R * FLAT_Y - l.y) / (S * Q));
  q.fillStyle = '#000';
  for (const { f: [x0, x1, y] } of near) {
    const dy = y - l.y, far = 7, thick = Math.abs(dy) < 6 ? 5 : 2;
    q.beginPath();
    q.moveTo(x0, y - thick); q.lineTo(x1, y - thick); q.lineTo(x1, y);
    q.lineTo(l.x + (x1 - l.x) * far, l.y + dy * far); q.lineTo(l.x + (x0 - l.x) * far, l.y + (dy - thick) * far);
    q.lineTo(x0, y); q.closePath(); q.fill();
  }
  g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 0.62;
  g.imageSmoothingEnabled = true;
  g.drawImage(m, 0, 0, w, h);
  return { c: new Frozen(c), R };
}

/** The glass of each building's windows, by its colors. What is lit, from dark to light. */
const GLASS: [name: RegExp, colors: string[], lit: string[] | null][] = [
  [/^escuela$/, ['5c7da3', '86a9c6'], ['#ffbe55', '#ffe08a']],
  [/^(esc-ventana|esc-puerta|rest-ventana|rest-puerta-doble)$/, ['9fd4ea', 'd9f1fa', 'f6fbff', 'ffffff'], null],
];
const pixelsOf = (im: Pic) => { const [, g] = sheet(im.width, im.height, true); g.drawImage(im, 0, 0); return g.getImageData(0, 0, im.width, im.height).data; };
const hexAt = (d: Uint8ClampedArray, i: number) => (d[i + 3] < 200 ? '' : ((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]).toString(16).padStart(6, '0'));
function panesOf(art: MapArt, lights: Light[]): Panes[] {
  const out: Panes[] = [];
  for (const sp of art.sprites) {
    const kind = GLASS.find(([re]) => re.test(sp.o.name));
    if (!kind) continue;
    const im = sp.frames[0], d = pixelsOf(im), [c, g] = sheet(im.width, im.height);
    const later = art.sprites.filter((o) => o !== sp && (o.o.sortY ?? o.o.y) >= (sp.o.sortY ?? sp.o.y) && o.o.x0 < sp.o.x0 + im.width && o.o.x0 + o.frames[0].width > sp.o.x0 && o.o.y0 < sp.o.y).map((o) => ({ o, d: pixelsOf(o.frames[0]) }));
    const groups: { x: number; y: number; n: number }[] = [];
    for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) {
      const k = kind[1].indexOf(hexAt(d, (y * im.width + x) * 4));
      if (k < 0) continue;
      const wx = sp.o.x0 + x, wy = sp.o.y0 + y;
      if (later.some(({ o, d: q }) => { const a = Math.floor(wx - o.o.x0), b = Math.floor(wy - o.o.y0), iw = o.frames[0].width; return a >= 0 && b >= 0 && a < iw && b < o.frames[0].height && q[(b * iw + a) * 4 + 3] > 0; })) continue;
      g.fillStyle = kind[2]?.[k] ?? (k ? '#fff' : '#dfe6ff'); g.fillRect(x, y, 1, 1);
      if (!kind[2]) continue;
      const near = groups.find((q) => Math.abs(q.x / q.n - wx) < 26 && Math.abs(q.y / q.n - wy) < 26);
      if (near) { near.x += wx; near.y += wy; near.n++; } else groups.push({ x: wx, y: wy, n: 1 });
    }
    for (const q of groups) if (q.n > 20) lights.push({ x: q.x / q.n, y: q.y / q.n, r: 34, color: rgb01('#ffc468'), h: 0, kind: 'lamp', seed: q.x % 97 });
    out.push({ c, x: sp.o.x0, y: sp.o.y0 });
  }
  return out;
}

/** The Christmas tree's golden garland lights the snow around it: a soft spot every few pixels of it, all in one picture. */
function treesOf(art: MapArt): Stamp[] {
  return art.sprites.filter((sp) => /^pino-navidad/.test(sp.o.name)).map((sp) => {
    const im = sp.frames[0], d = pixelsOf(im), P = 30, [c, g] = sheet((im.width + P * 2) / LM, (im.height + P * 2) / LM), done = new Set<number>();
    g.scale(1 / LM, 1 / LM);
    g.globalAlpha = 0.5;
    for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) {
      if (hexAt(d, (y * im.width + x) * 4) !== 'f9c957') continue;
      const k = Math.floor(y / 9) * 1000 + Math.floor(x / 9);
      if (done.has(k)) continue;
      done.add(k);
      g.drawImage(gradSprite(HALO_STOPS, '255,226,164', 27), x + P - 27, y + P - 24, 54, 54);
    }
    return { c: new Frozen(c), x: sp.o.x0 - P, y: sp.o.y0 - P };
  });
}

/** The ice, bluer, in the map's ground; its shine and the lanterns' reflections apart (they change with the hour). */
function iceOf(art: MapArt, ground: HTMLCanvasElement, W: number, H: number, lights: Light[]): { ice: HTMLCanvasElement; mirror: HTMLCanvasElement } | null {
  const g = ground.getContext('2d', { willReadFrequently: true })!, d = g.getImageData(0, 0, W, H), o = d.data;
  const hw = W / 2, hh = H / 2, [ice, x] = sheet(hw, hh, true), shine = x.createImageData(hw, hh), s = shine.data;
  let some = 0;
  for (let p = 0, i = 0; p < W * H; p++, i += 4) {
    const snow = (art.surface[p] & SURF_STEP) !== 0, wet = !snow && o[i + 1] - o[i] >= 18 && o[i + 2] > 200;
    if (!wet) {
      // the snow: a little more contrast, its soft grays towards blue
      if (snow) { const v = (238 - o[i]) * 0.5; if (v > 0) { o[i] -= v; o[i + 1] -= v * 0.5; } }
      continue;
    }
    some++;
    o[i] = o[i] * 0.63; o[i + 1] = o[i + 1] * 0.88; o[i + 2] = Math.min(255, o[i + 2] * 1.03);
    const px = p % W, py = (p - px) / W;
    if (px & 1 || py & 1) continue;
    // wide slanted streaks, like the sky in a polished floor
    const u = px + py * 0.62, v = Math.sin(u / 41) * 0.5 + Math.sin(u / 23 + 1.7) * 0.28 + Math.sin(u / 97 + 0.6) * 0.5 + Math.sin((py - px * 0.3) / 120) * 0.25;
    const q = ((py >> 1) * hw + (px >> 1)) * 4;
    s[q] = s[q + 1] = s[q + 2] = 255; s[q + 3] = 12 + 150 * smooth((v - 0.25) / 0.75);
  }
  g.putImageData(d, 0, 0);
  if (!some) return null;
  x.putImageData(shine, 0, 0);
  const [mirror, m] = sheet(hw, hh);
  for (const l of lights) {
    if (l.r < 45) continue;
    const col = l.color.map((v) => Math.round(v * 255)).join(','), len = l.r * 1.25;
    m.globalAlpha = 0.85;
    m.drawImage(gradSprite(GLOW_STOPS, col, 30), (l.x - 11) / 2, l.y / 2, 11, len / 2);
    m.globalAlpha = 0.4;
    m.drawImage(gradSprite(GLOW_STOPS, col, 30), (l.x - 34) / 2, (l.y - 6) / 2, 34, (len * 0.8) / 2);
  }
  // only on the ice
  m.globalCompositeOperation = 'destination-in'; m.globalAlpha = 1;
  const [mask, k] = sheet(hw, hh), md = k.createImageData(hw, hh);
  for (let q = 3; q < s.length; q += 4) md.data[q] = s[q] ? 255 : 0;
  k.putImageData(md, 0, 0);
  m.drawImage(mask, 0, 0);
  return { ice, mirror };
}

/** Indoors: the light of the windows over the floor and the walls, in slanted bands; between them, a hint of cold shade. */
function beamsOf(ground: HTMLCanvasElement, W: number, H: number): HTMLCanvasElement {
  const o = ground.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, W, H).data;
  const hw = W >> 1, hh = H >> 1, [c, g] = sheet(hw, hh), img = g.createImageData(hw, hh), s = img.data;
  for (let y = 0; y < hh; y++) for (let x = 0; x < hw; x++) {
    const i = (y * 2 * W + x * 2) * 4, q = (y * hw + x) * 4;
    if (!o[i + 3] || o[i] + o[i + 1] + o[i + 2] < 90) continue;
    // across and along the bands (down to the right)
    const wx = x * 2, wy = y * 2, a = wy * 0.79 - wx * 0.61, b = wx * 0.79 + wy * 0.61;
    const v = Math.sin(a / 27 + Math.sin(b / 210) * 0.5) * 0.55 + Math.sin(a / 61 + 2.1) * 0.5 + Math.sin(a / 11.3 + b / 400) * 0.12 + Math.sin(b / 130 + a / 190) * 0.42;
    const t = smooth((v - 0.12) / 0.55);
    if (t > 0.02) { s[q] = 255; s[q + 1] = 246; s[q + 2] = 214; s[q + 3] = 118 * t; } else { const u = smooth((-v - 0.05) / 0.9); s[q] = 52; s[q + 1] = 72; s[q + 2] = 168; s[q + 3] = 34 * u; }
  }
  g.putImageData(img, 0, 0);
  return c;
}
/** Indoors the floors are polished: each thing leaves a faint reflection under it, in the ground itself. */
function polish(g: CanvasRenderingContext2D, sprites: MapSprite[]) {
  for (const { o, frames: [im], sx, sy } of sprites) {
    if (!o.shadow || o.food) continue;
    const h = Math.min(34, im.height * sy), [c, q] = sheet(im.width * sx, h);
    q.setTransform(1, 0, 0, -1, 0, 0);
    q.imageSmoothingEnabled = false;
    q.drawImage(im, 0, -im.height * sy, im.width * sx, im.height * sy);
    q.setTransform(1, 0, 0, 1, 0, 0);
    const fade = q.createLinearGradient(0, 0, 0, h);
    fade.addColorStop(0, 'rgba(0,0,0,0.24)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
    q.globalCompositeOperation = 'destination-in'; q.fillStyle = fade; q.fillRect(0, 0, c.width, h);
    g.drawImage(c, o.x0, o.y - 2);
  }
}

const ROUND = /^(arbol|arbusto|matorral|matita|pino|roca|piedra|piedrita|muneco|tronco|tocon|planta|regalo|cojin)/;
const BACKDROP = /^(cima-fondo|colina-|telesilla-plataforma)/;
const made = new Map<MapArt, Promise<MapArt>>();
/** Forgets what was made (the player turned it off). */
export const dropReal = () => made.clear();
/** The same map, lit. Made once, a little at a time so that nothing stops meanwhile. */
export function litMap(name: string, art: MapArt): Promise<MapArt> {
  let p = made.get(art);
  if (!p) { made.set(art, (p = build(name, art))); p.catch(() => made.delete(art)); }
  return p;
}
async function build(name: string, art: MapArt): Promise<MapArt> {
  const W = art.ground.width, H = art.ground.height, inside = !!MAPS[name].fondo;
  let t0 = performance.now();
  const rest = async () => { if (performance.now() - t0 > 12) { await new Promise((r) => setTimeout(r)); t0 = performance.now(); } };
  const pics = new Map<Pic, Pic>();
  for (const sp of art.sprites) for (const im of sp.frames) if (!pics.has(im)) {
    const n = sp.o.name;
    pics.set(im, relight(im, BACKDROP.test(n) ? 0 : inside ? 0.45 : ROUND.test(n) ? 1 : 0.6));
    await rest();
  }
  const sprites = art.sprites.map((sp) => ({ ...sp, frames: sp.frames.map((f) => pics.get(f)!) }));
  const [ground, g] = sheet(W, H, true);
  g.drawImage(art.ground, 0, 0);
  // the school's side windows light up warm, like the others
  const lights = art.lights.map((l) => (l.color[2] > 0.95 && l.r === 60 ? { ...l, color: rgb01('#ffc978') } : l));
  const windows: Light[] = [], panes = panesOf(art, windows);
  await rest();
  const shadows = new Soft(castShadows(art, W, H, inside));
  await rest();
  const ice = inside ? null : iceOf(art, ground, W, H, lights);
  await rest();
  let beams: Soft | null = null;
  if (inside) { beams = new Soft(beamsOf(ground, W, H)); polish(g, sprites); }
  await rest();
  const halos = new Map<Light, { c: Frozen; R: number }>();
  const feet = art.sprites.filter(({ o, frames: [im] }) => !o.food && !NO_BLOCK.test(o.name) && im.height > 18 && (!inside || o.shadow)).map((sp) => ({ o: sp.o, f: footOf(sp) }));
  for (const l of lights) { const q = halo(l, feet); if (q) halos.set(l, q); await rest(); }
  return { ...art, ground, sprites, lights, real: { shadows, ice: ice && new Soft(ice.ice), mirror: ice && new Soft(ice.mirror), beams, panes, halos, lights: windows, trees: treesOf(art), inside } };
}

// ---------------- the whole scene
/** Patches of sunlight, in slanted soft streaks that repeat: PATCH px of the lightmap (× LM in the world). */
const PATCH = 512;
let patches: HTMLCanvasElement | null = null;
function sunPatches(): HTMLCanvasElement {
  if (patches) return patches;
  const [c, g] = sheet(PATCH, PATCH), img = g.createImageData(PATCH, PATCH), k = (2 * Math.PI) / PATCH;
  // waves that fit whole times in the picture, across the direction of the shadows
  const waves: [number, number, number, number][] = [[2, 5, 0.3, 1], [1, 4, 2.1, 0.8], [3, 7, 4, 0.55], [-1, 2, 1.1, 0.7], [4, 11, 0.9, 0.3], [-2, 3, 5.2, 0.5], [5, 9, 3.3, 0.25]];
  for (let y = 0; y < PATCH; y++) for (let x = 0; x < PATCH; x++) {
    let v = 0;
    for (const [a, b, f, n] of waves) v += Math.sin((a * x + b * y) * k + f) * n;
    const i = (y * PATCH + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
    img.data[i + 3] = 255 * smooth((v + 1.15) / 1.5);
  }
  g.putImageData(img, 0, 0);
  return (patches = c);
}
/** The haze from the sun's corner, small and stretched over the screen. */
let corner: HTMLCanvasElement | null = null;
function sunCorner(): HTMLCanvasElement {
  if (corner) return corner;
  const [c, g] = sheet(96, 64), r = g.createRadialGradient(92, 0, 0, 92, 0, 100);
  for (const [t, a] of [[0, 1], [0.25, 0.72], [0.55, 0.34], [0.8, 0.1], [1, 0]]) r.addColorStop(t, `rgba(255,255,255,${a})`);
  g.fillStyle = r; g.fillRect(0, 0, 96, 64);
  return (corner = c);
}

/** The little light a character carries at night, so that it is seen (an angel's halo: warm, and more). Over the night's color, without a glow. */
export const ownLight = (x: number, y: number, air: number, angel: boolean): (Light & { a: number })[] => [
  { x, y, r: angel ? 68 : 56, color: angel ? [1, 0.9, 0.74] : [0.9, 0.88, 0.97], h: 34 + air, kind: 'lamp', seed: 3, a: angel ? 0.92 : 0.62, soft: true },
  ...(angel ? [{ x, y, r: 24, color: [1, 0.84, 0.5] as [number, number, number], h: 70 + air, kind: 'lamp' as const, seed: 5, a: 0.8 }] : []),
];

export class RealLight extends Lighting {
  tone: Tone = DAY;
  protected bulbSize = 0.52;
  private tinted = new Map<string, HTMLCanvasElement>();
  private fill: { pic: HTMLCanvasElement; p: CanvasPattern } | null = null;
  /** A white soft picture in one color. */
  private in(c: HTMLCanvasElement, name: string, col: RGB): HTMLCanvasElement {
    const key = name + col.map((v) => Math.round(clamp(v) * 50)).join();
    let o = this.tinted.get(key);
    if (!o) {
      const [k, g] = sheet(c.width, c.height);
      g.drawImage(c, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = css(col); g.fillRect(0, 0, c.width, c.height);
      if (this.tinted.size > 5) this.tinted.clear();
      this.tinted.set(key, (o = k));
    }
    return o;
  }
  /** The garland's bulbs: their own color, not paled. */
  protected tint(l: Light) { return l.color.map((v) => (v * 2 - 1) ** 1.2) as RGB; }

  /** Between the ground and the things on it: the ice's shine, the light of the windows, the shadows, the lit panes' place. */
  ground(ctx: CanvasRenderingContext2D, v: View, real: Real) {
    const t = this.tone;
    if (real.ice) { ctx.globalAlpha = t.ice; real.ice.draw(ctx, v); }
    if (real.beams) { ctx.globalAlpha = t.beams; real.beams.draw(ctx, v); }
    ctx.globalAlpha = real.inside ? 0.85 : t.shadow;
    real.shadows.draw(ctx, v);
    ctx.globalAlpha = 1;
  }
  /** Right after the still things: the windows, lit at night; from inside, the sky they show. */
  panes(ctx: CanvasRenderingContext2D, v: View, real: Real) {
    const t = this.tone, a = real.inside ? t.paneA : t.lamps;
    if (a < 0.01) return;
    for (const p of real.panes) {
      if (p.x > v.camX + v.vw || p.x + p.c.width < v.camX || p.y > v.camY + v.vh || p.y + p.c.height < v.camY) continue;
      ctx.globalAlpha = a;
      ctx.drawImage(real.inside ? this.in(p.c, `v${p.c.width}`, t.pane) : p.c, (p.x - v.camX) * v.scale, (p.y - v.camY) * v.scale, p.c.width * v.scale, p.c.height * v.scale);
    }
    ctx.globalAlpha = 1;
  }

  light(ctx: CanvasRenderingContext2D, v: View, real: Real, lights: Light[], now: number, strength: (l: Light) => number, bulbs: Light[]) {
    const t = this.tone, MG = this.every ? MARGIN : 0, K = this.kept;
    const w = v.vw + 2 + 2 * MG, h = v.vh + 2 + 2 * MG, cw = Math.ceil(w / LM), ch = Math.ceil(h / LM);
    let fresh = !this.every || now - K.at >= this.every || Math.abs(v.camX - MG - K.x) > MG || Math.abs(v.camY - MG - K.y) > MG;
    for (const c of [this.map, this.bloom]) if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; fresh = true; }
    if (fresh) { K.x = v.camX - MG; K.y = v.camY - MG; K.at = now; K.bloomed = this.lay({ ...v, camX: K.x, camY: K.y }, w, h, v, real, lights, now, strength, bulbs); }
    const dx = (K.x - v.camX) * v.scale, dy = (K.y - v.camY) * v.scale, dw = cw * LM * v.scale, dh = ch * LM * v.scale;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(this.map, dx, dy, dw, dh);
    ctx.globalCompositeOperation = 'screen';
    if (real.mirror && t.lamps > 0.02) { ctx.globalAlpha = 0.8 * t.lamps; real.mirror.draw(ctx, v); ctx.imageSmoothingEnabled = true; }
    if (!real.inside && t.glowA > 0.01) { ctx.globalAlpha = t.glowA; ctx.drawImage(this.in(sunCorner(), 'sol', t.glow), 0, 0, (v.vw + 2) * v.scale, (v.vh + 2) * v.scale); }
    if (K.bloomed) { ctx.globalAlpha = real.inside ? 0.34 : 0.72; ctx.drawImage(this.bloom, dx, dy, dw, dh); }
    ctx.restore();
  }

  /** The two layers: how much light reaches each place, and the glow around what shines. */
  private lay(v: View, w: number, h: number, view: View, real: Real, lights: Light[], now: number, strength: (l: Light) => number, bulbs: Light[]): boolean {
    const t = this.tone, m = this.map.getContext('2d')!, b = this.bloom.getContext('2d')!;
    for (const g of [m, b]) { g.setTransform(1 / LM, 0, 0, 1 / LM, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.imageSmoothingEnabled = true; }
    m.fillStyle = css(real.inside ? t.room : t.mul); m.fillRect(0, 0, w, h);
    b.fillStyle = '#000'; b.fillRect(0, 0, w, h);
    m.globalCompositeOperation = b.globalCompositeOperation = 'lighter';
    if (!real.inside) {
      // the sun between the clouds and the trees: patches that drift slowly
      const S = PATCH * LM, pic = this.in(sunPatches(), 'claros', t.sun.map((c) => c * 4) as RGB), ox = (((v.camX + now * 0.0035) % S) + S) % S, oy = (((v.camY - now * 0.0012) % S) + S) % S;
      if (this.fill?.pic !== pic) this.fill = { pic, p: m.createPattern(pic, 'repeat')! };
      m.save();
      m.globalAlpha = 0.25; m.fillStyle = this.fill.p;
      m.translate(-ox, -oy); m.scale(LM, LM);
      m.fillRect(ox / LM, oy / LM, w / LM, h / LM);
      m.restore();
    }
    let bloomed = false;
    const on = real.inside ? 0.3 + 0.7 * t.lamps : t.lamps;
    if (on > 0.02) {
      if (bulbs.length) {
        const M = this.bulbMargin, F = this.front;
        if (this.every && (!F.ok || Math.abs(view.camX - M - F.x) > M || Math.abs(view.camY - M - F.y) > M)) {
          F.ok = this.prev.ok = false; this.back.k = 0;
          for (let i = 0; i < 4 && !this.front.ok; i++) this.stepBulbs(view, bulbs, on, now, strength);
          this.prev.ok = false;
        } else this.stepBulbs(view, bulbs, on, now, strength);
        const mix = this.every && this.prev.ok ? Math.min(1, this.back.k / (this.back.list.length || 1) + 0.25) : 1;
        for (const [o, c, a] of [[this.prev, this.bulbPrev, 1 - mix], [this.front, this.bulbFront, mix]] as const)
          if (o.ok && a > 0.01) for (const [g, k] of [[m, 0.75], [b, 0.9]] as const) { g.globalAlpha = a * k; g.drawImage(c, o.x - v.camX, o.y - v.camY, c.width * LM, c.height * LM); }
        bloomed = true;
      }
      m.globalCompositeOperation = 'source-over';
      for (const s of real.trees) for (const [g, k] of [[m, 1], [b, 0.4]] as const) { g.globalAlpha = k * t.lamps; g.drawImage(s.c.image, s.x - v.camX, s.y - v.camY, s.c.canvas.width * LM, s.c.canvas.height * LM); }
      for (const l of [...lights, ...real.lights]) {
        let r = l.r, bright = on * strength(l);
        if (l.kind === 'flame') { r *= 1 + 0.05 * noise(now, l.seed); bright *= 1 + 0.09 * noise(now * 1.3, l.seed + 7); }
        else if (l.kind === 'lamp') { r *= 1 + 0.02 * noise(now * 0.4, l.seed); bright *= 1 + 0.02 * noise(now * 0.4, l.seed + 3); }
        if (bright <= 0.002) continue;
        const x = l.x - v.camX, y = l.y - v.camY, E = r * BLOOM_END;
        if (x + E < 0 || x - E > w || y + E < 0 || y - l.h - E > h) continue;
        const q = real.halos.get(l), R = r * HALO_END, col = lampOn(l.color), own = l.color.map((c) => Math.round(c ** 1.5 * 255)).join(',');
        // at dusk there is light enough: the lanterns hardly change what is around them
        const lay = Math.min(1, bright * (real.inside ? 1 : 0.3 + 0.7 * t.lamps) * (l.kind === 'bulb' ? 0.4 : 1));
        m.globalAlpha = lay;
        m.drawImage(q ? q.c.image : gradSprite(HALO_STOPS, col, l.r * HALO_END), x - R, y - R * FLAT_Y, R * 2, R * 2 * FLAT_Y);
        if (l.kind === 'bulb') continue;
        // what is around the lantern itself, up where it hangs, is lit too (of the Christmas tree, all of it)
        if (l.h > 20) { const q2 = l.r * (l.h >= 90 && l.r > 120 ? 0.95 : 0.62); m.globalAlpha = lay * 0.8; m.drawImage(gradSprite(HALO_STOPS, col, q2), x - q2, y - l.h - q2, q2 * 2, q2 * 2); }
        if (l.soft) continue;
        b.globalAlpha = Math.min(1, bright * 0.13);
        b.drawImage(gradSprite(BLOOM_STOPS, own, l.r * BLOOM_END), x - E, y - E * FLAT_Y, E * 2, E * 2 * FLAT_Y);
        const G = 20 + l.r * 0.13;
        b.globalAlpha = Math.min(1, bright);
        b.drawImage(gradSprite(GLOW_STOPS, own, G), x - G, y - l.h - G, G * 2, G * 2);
        bloomed = true;
      }
    }
    m.globalAlpha = 1; b.globalAlpha = 1;
    return bloomed;
  }
}

// ---------------- the characters
/** A frame as a shadow, at half its size (soft). */
const shades = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
function shadeOf(cv: HTMLCanvasElement): HTMLCanvasElement {
  let o = shades.get(cv);
  if (!o) {
    const [c, g] = sheet(cv.width / 2, cv.height / 2);
    g.imageSmoothingEnabled = true;
    g.drawImage(cv, 0, 0, cv.width / 2, cv.height / 2);
    g.globalCompositeOperation = 'source-in'; g.fillStyle = 'rgb(34,70,170)'; g.fillRect(0, 0, c.width, c.height);
    shades.set(cv, (o = c));
  }
  return o;
}
/** Where a light is for a character: the side of it (1 right, -1 left), its color and how strong. */
export interface Lit { side: 1 | -1; color: string; k: number }
const FX = ANCHOR_X + PAD_X, FY = ANCHOR_Y + PAD_TOP;
/** A character's shadow on the ground: dx, dy, where the top of it goes per px of its height. */
function shadow(ctx: CanvasRenderingContext2D, pics: HTMLCanvasElement[], x: number, y: number, scale: number, face: 1 | -1, dx: number, dy: number, a: number) {
  // straight to the side it would be a line
  if (Math.abs(dy) < 0.12) dy = dy < 0 ? -0.12 : 0.12;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.globalAlpha = a;
  ctx.transform(face * scale, 0, -dx * scale, -dy * scale, x, y);
  for (const cv of pics) ctx.drawImage(shadeOf(cv), -FX, -FY, cv.width, cv.height);
  ctx.restore();
}
/** Every shadow of someone at world (wx, wy), air px over the ground: of the sun (or the moon) and of the lanterns close by. */
export function castOf(ctx: CanvasRenderingContext2D, pics: HTMLCanvasElement[], wx: number, wy: number, sx: number, sy: number, scale: number, face: 1 | -1, air: number, t: Tone, real: Real, lights: Light[], now: number) {
  if (real.inside) { shadow(ctx, pics, sx + air * 0.32 * scale, sy, scale, face, 0.32, 0.14, 0.24); return; }
  shadow(ctx, pics, sx - air * SHEAR_X * scale, sy + air * SHEAR_Y * scale, scale, face, -SHEAR_X, SHEAR_Y, 0.5 * t.shadow);
  if (t.lamps < 0.1) return;
  const near = lights.map((l) => ({ l, dx: wx - l.x, dy: (wy - l.y) / FLAT_Y, d: 0 })).filter((q) => q.l.r >= 50 && q.l.kind !== 'bulb' && (q.d = Math.hypot(q.dx, q.dy)) < q.l.r * 1.15 && q.d > 8).sort((a, b) => a.d / a.l.r - b.d / b.l.r).slice(0, 2);
  for (const { l, dx, dy, d } of near) {
    const len = 0.45 + (0.75 * d) / l.r + (l.kind === 'flame' ? 0.05 * noise(now, l.seed) : 0);
    shadow(ctx, pics, sx + (dx / d) * air * scale, sy + (dy / d) * air * 0.5 * scale, scale, face, (dx / d) * len, (dy / d) * len * 0.55, 0.5 * t.lamps * (1 - d / (l.r * 1.15)));
  }
}
/** Which light someone at (wx, wy) gets most: the sun's, or at night the nearest lantern's. */
export function litBy(wx: number, wy: number, t: Tone, real: Real, lights: Light[]): Lit {
  let best: Lit = { side: real.inside ? -1 : 1, color: real.inside ? '#fff4d6' : t.rim, k: real.inside ? 0.3 * t.beams : t.rimA };
  if (t.lamps < 0.1) return best;
  if (t.lamps > 0.8) best.k *= 0.6;
  for (const l of lights) {
    if (l.r < 45 || l.kind === 'bulb') continue;
    const k = 1.1 * t.lamps * (1 - Math.hypot(wx - l.x, (wy - l.y) / FLAT_Y) / (l.r * 1.25));
    if (k > best.k) best = { side: l.x >= wx ? 1 : -1, color: css(l.color), k };
  }
  return best;
}
/** The lit edge (and the shaded one) of a frame: the picture of it, the light coming from its own right (side 1) or left. */
const rims = new WeakMap<HTMLCanvasElement, Map<string, HTMLCanvasElement>>();
const REACH = 9;
function rimOf(cv: HTMLCanvasElement, side: 1 | -1, color: string): HTMLCanvasElement {
  let all = rims.get(cv);
  if (!all) rims.set(cv, (all = new Map()));
  const key = side + color;
  let o = all.get(key);
  if (o) return o;
  const w = cv.width, h = cv.height, src = cv.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, w, h).data;
  const [c, g] = sheet(w, h, true), img = g.createImageData(w, h), d = img.data;
  g.fillStyle = color; g.fillRect(0, 0, 1, 1);
  const col = g.getImageData(0, 0, 1, 1).data;
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && src[(y * w + x) * 4 + 3] > 200;
  const out = (x: number, y: number, s: number) => { for (let k = 1; k <= REACH; k++) if (!solid(x + Math.round(k * 0.8 * s), y - Math.round(k * 0.6 * (s === side ? 1 : -1)))) return k; return 0; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!solid(x, y)) continue;
    const i = (y * w + x) * 4, lit = out(x, y, side);
    if (lit) { d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255 * [0, 0.5, 0.62, 0.46, 0.34, 0.25, 0.18, 0.12, 0.07, 0.03][lit]; continue; }
    const dark = out(x, y, -side);
    if (dark) { d[i] = 30; d[i + 1] = 40; d[i + 2] = 110; d[i + 3] = 255 * 0.26 * (1 - dark / (REACH + 1)); }
  }
  g.putImageData(img, 0, 0);
  if (all.size > 3) all.clear();
  all.set(key, (o = c));
  return o;
}
/** Over a character just drawn with those frames: the light on its edge. */
export function drawRim(ctx: CanvasRenderingContext2D, pics: HTMLCanvasElement[], x: number, y: number, scale: number, face: 1 | -1, lit: Lit) {
  if (lit.k < 0.04) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, lit.k);
  ctx.translate(Math.round(x), Math.round(y)); ctx.scale(face * scale, scale);
  for (const cv of pics) ctx.drawImage(rimOf(cv, (lit.side * face) as 1 | -1, lit.color), -FX - (face < 0 ? 1 : 0), -FY);
  ctx.restore();
}
/** Upside down under its feet, as far as the ice (or the polished floor) goes: room px. */
export function drawMirror(ctx: CanvasRenderingContext2D, pics: HTMLCanvasElement[], x: number, y: number, scale: number, face: 1 | -1, room: number, a: number) {
  if (room < 4) return;
  ctx.save();
  ctx.beginPath(); ctx.rect(x - 70 * scale, y, 140 * scale, room * scale); ctx.clip();
  ctx.globalAlpha = a;
  ctx.translate(Math.round(x), Math.round(y)); ctx.scale(face * scale, -scale * 0.92);
  for (const cv of pics) ctx.drawImage(cv, -FX - (face < 0 ? 1 : 0), -FY);
  ctx.restore();
}

/** Glints of the snow: a few crystals that catch the light for an instant, each always in the same place. */
export function drawGlints(ctx: CanvasRenderingContext2D, v: View, surface: Uint8Array, W: number, t: Tone, now: number) {
  const G = 56;
  ctx.fillStyle = t.lamps > 0.8 ? '#dfe8ff' : '#fff';
  for (let cy = Math.floor(v.camY / G); cy * G < v.camY + v.vh; cy++) for (let cx = Math.floor(v.camX / G); cx * G < v.camX + v.vw; cx++) {
    const n = Math.abs(Math.sin(cx * 127.1 + cy * 311.7) * 43758.5453), q = (now / 2600 + (n % 1) * 9) % 9;
    if (q > 1) continue;
    const x = cx * G + Math.floor((n * 7) % G), y = cy * G + Math.floor((n * 13) % G), p = y * W + x;
    if (x < 1 || y < 1 || x >= W || !(surface[p] & SURF_STEP) || surface[p] & SURF_COVERED) continue;
    const a = Math.sin(Math.PI * q), [sx, sy] = [(x - v.camX) * v.scale, (y - v.camY) * v.scale], s = v.scale;
    ctx.globalAlpha = a; ctx.fillRect(sx, sy, s, s);
    ctx.globalAlpha = a * 0.55; ctx.fillRect(sx - s, sy, s * 3, s); ctx.fillRect(sx, sy - s, s, s * 3);
  }
  ctx.globalAlpha = 1;
}
