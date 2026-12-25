/**
 * On fire (a mistake in the kitchen): flames all around the character that follow it, the arms going up and down,
 * and two huge eyes over the flames. Only drawing: the server says who and for how long.
 */
import type { PoseName } from '../../shared/src/character.ts';

const C = { out: '#8a1c1c', red: '#e8432a', mid: '#ff8a1f', hot: '#ffc93c', core: '#fff3a8' };
/** A tongue of fire: squares of art px, w wide at its foot and hh tall, its tip swaying. */
function tongue(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, hh: number, sway: number, s: number) {
  const layer = (k: number, color: string, lift: number) => {
    const H = Math.round(hh * k), Wd = w * k;
    ctx.fillStyle = color;
    for (let j = 0; j < H; j++) {
      const t = j / H, half = (Wd / 2) * Math.pow(1 - t, 0.7) * (t < 0.18 ? 0.82 + t : 1), cx = sway * t * t;
      const a = Math.round(cx - half), b = Math.round(cx + half);
      if (b > a) ctx.fillRect(x + a * s, y - (j + 1 + lift) * s, (b - a) * s, s);
    }
  };
  layer(1.1, C.out, -1); layer(1, C.red, 0); layer(0.76, C.mid, 0); layer(0.5, C.hot, 1); layer(0.27, C.core, 1);
}
/** Where each tongue is born (world px from the feet), its width and height, and its beat. */
const BACK: [number, number, number, number, number][] = [[-17, -4, 13, 30, 0], [-10, -8, 15, 46, 1.3], [0, -10, 17, 58, 2.1], [10, -8, 15, 48, 3.4], [17, -4, 13, 32, 4.2], [-15, -28, 11, 34, 5.1], [15, -28, 11, 34, 0.7], [-6, -40, 13, 38, 2.8], [7, -40, 13, 40, 4.7]];
const FRONT: [number, number, number, number, number][] = [[-14, 3, 11, 19, 1.9], [-5, 4, 12, 24, 3.1], [5, 4, 12, 22, 0.4], [14, 3, 11, 18, 5.6]];
/** Each picture is drawn once (at one px per art px) and then only copied: hundreds of little squares a frame were too much for a phone. */
const drawn = new Map<string, HTMLCanvasElement>();
function picture(key: string, w: number, hh: number, paint: (g: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  let c = drawn.get(key);
  if (!c) {
    c = document.createElement('canvas');
    c.width = w; c.height = hh;
    paint(c.getContext('2d')!);
    drawn.set(key, c);
  }
  return c;
}
/** The flames repeat after this many shapes; the feet are at (FX, FY) of their picture. */
const SHAPES = 14, FW = 80, FH = 124, FX = 40, FY = 112, STEPS = 6;
function flames(layer: 'atras' | 'frente', f: number, step: number) {
  return picture(`${layer}/${f}/${step}`, FW, FH, (g) => {
    const k = step / STEPS;
    for (const [x, y, w, hh, b] of layer === 'atras' ? BACK : FRONT) {
      const beat = Math.sin(f * 1.7 + b * 2.3), tall = hh * (0.8 + 0.24 * beat) * k;
      if (tall >= 3) tongue(g, FX + Math.round(x + Math.sin(f * 0.9 + b) * 1.2), FY + y, w * (0.7 + 0.3 * k), tall, Math.sin(f * 1.1 + b * 3) * 5, 1);
    }
  });
}
/** k: 0 to 1, how alive the fire is (it goes out little by little). seed: so that two players don't burn in step. */
export function drawFire(ctx: CanvasRenderingContext2D, layer: 'atras' | 'frente', sx: number, sy: number, s: number, now: number, seed: number, k: number) {
  const step = Math.ceil(k * STEPS);
  if (step < 1) return;
  // it jumps from shape to shape, like the rest of the art
  ctx.drawImage(flames(layer, (Math.floor(now / 70) + seed * 3) % SHAPES, step), sx - FX * s, sy - FY * s, FW * s, FH * s);
  if (layer === 'frente') for (let i = 0; i < 7; i++) { // sparks
    const t = ((now / 900 + i * 0.37 + seed) % 1), x = Math.round(Math.sin(i * 12.9 + seed) * 22 + Math.sin(now / 200 + i) * 3);
    if (t < k) { ctx.fillStyle = i % 2 ? C.hot : C.mid; ctx.fillRect(sx + x * s, sy - Math.round(18 + t * 74) * s, s * (t < 0.5 ? 2 : 1), s * (t < 0.5 ? 2 : 1)); }
  }
}
/** The eyes, out of their place with the fright: over everything. (cx, cy): the middle of the head on the screen. */
export function drawFright(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, face: 1 | -1, now: number) {
  const f = Math.floor(now / 60), jx = [0, 1, 0, -1][f % 4], jy = [0, -1, 1, 0][(f >> 1) % 4], look = (f >> 2) % 4, EX = 20, EY = 14;
  const im = picture(`ojos/${face}/${look}`, EX * 2 + 1, EY * 2 + 1, (g) => {
    const eye = (dx: number, rx: number, ry: number) => {
      const disc = (a: number, b: number, color: string, x = 0, y = 0) => { g.fillStyle = color; for (let j = -b; j <= b; j++) { const w = Math.round(a * Math.sqrt(1 - (j / (b + 0.5)) ** 2)); g.fillRect(EX + dx * face + x - w, EY + y + j, w * 2 + 1, 1); } };
      disc(rx + 1, ry + 1, '#2a1226'); disc(rx, ry, '#ffffff'); disc(1, 1, '#2a1226', face, [0, 1, 0, -1][look]);
    };
    eye(-3, 5, 9); eye(9, 6, 10);
  });
  ctx.drawImage(im, cx + (jx - EX) * s, cy + (1 + jy - EY) * s, im.width * s, im.height * s);
}
/** The arms of the panic, up and down. */
export const panicArms = (now: number): PoseName => (['wave1', 'wave2', 'throw2', 'wave2'] as const)[Math.floor(now / 85) % 4];
