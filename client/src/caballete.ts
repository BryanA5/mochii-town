/**
 * The easel in the world: in front of whoever is drawing (with lines that draw themselves) and the ones
 * put on the map with a finished drawing. Art: assets/pintar/ (caballete.png, its base at BASE).
 */
import eImg from '../../assets/pintar/caballete.png?url';
import brushUrl from '../../assets/pintar/pincel-mano.png?url';
import { handPoint } from './winter.ts';
import type { PoseName } from '../../shared/src/character.ts';
import type { Box } from './statics.ts';

const load = (url: string) => { const im = new Image(); im.src = url; return im; };
const EASEL = load(eImg), BRUSH = load(brushUrl);
const ready = (im: HTMLImageElement) => im.complete && im.naturalWidth > 0;
/** The base's middle in the image, and the sheet (26×26, inside its frame). */
const BASE: [number, number] = [18, 56], SHEET: [number, number, number, number] = [6, 6, 26, 26], W = 38, H = 58;
/** From the painter's feet to their easel's base (towards the side they face). */
export const PAINT_DX = 38;

/** The world box of an easel standing at (x, y). */
export const easelBox = (x: number, y: number): Box => [Math.round(x) - 21, Math.round(y) - BASE[1] - 1, 42, H + 3];
/** Is the world point (wx, wy) on the easel at (x, y)? (a little room: it is small for a finger) */
export const onEasel = (wx: number, wy: number, x: number, y: number, pad = 0) => Math.abs(wx - x) <= 19 + pad && wy >= y - BASE[1] - 2 - pad && wy <= y + 4 + pad;

// ---------------- the drawings of the easels on the map, shrunk once
const small = new Map<string, HTMLCanvasElement | null>();
/** The drawing at `url`, made small in steps (so that its lines don't get lost); null until it loads. */
function thumb(url: string): HTMLCanvasElement | null {
  const hit = small.get(url);
  if (hit !== undefined) return hit;
  small.set(url, null);
  const im = new Image();
  im.crossOrigin = 'anonymous';
  im.onload = () => {
    let src: CanvasImageSource = im, n = im.naturalWidth;
    let cv = document.createElement('canvas');
    do {
      n = Math.max(104, Math.round(n / 2));
      const next = document.createElement('canvas');
      next.width = next.height = n;
      const c = next.getContext('2d')!;
      c.imageSmoothingQuality = 'high';
      c.drawImage(src, 0, 0, n, n);
      src = cv = next;
    } while (n > 104);
    small.set(url, cv);
  };
  im.onerror = () => { setTimeout(() => small.delete(url), 5000); };
  im.src = url;
  return null;
}

// ---------------- the lines that draw themselves on a painter's sheet
type P = [number, number];
const curve = (pts: P[]): P[] => {
  const out: P[] = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b, c, d] = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]];
    for (let k = 0; k < 8; k++) {
      const t = k / 8, q = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
      out.push([q(0), q(1)]);
    }
  }
  return out;
};
/** Three little sketches (26×26): a face, a landscape, a flower. */
const SKETCHES: [color: string, pts: P[]][][] = [
  [['#3b3550', curve([[13, 5], [7, 8], [6, 14], [9, 19], [14, 20], [19, 17], [20, 11], [17, 6], [13, 5]])], ['#a9683c', curve([[7, 9], [10, 11], [13, 7], [17, 11], [20, 10]])], ['#3b3550', curve([[10, 13], [10, 15]])], ['#3b3550', curve([[16, 13], [16, 15]])], ['#e5484d', curve([[11, 17], [13, 18], [15, 17]])]],
  [['#2f8f56', curve([[2, 17], [7, 9], [11, 14], [16, 7], [23, 17]])], ['#4aa8ee', curve([[2, 20], [7, 19], [12, 20], [18, 19], [23, 20]])], ['#ffb020', curve([[5, 4], [3, 6], [5, 8], [7, 6], [5, 4]])], ['#4aa8ee', curve([[4, 23], [10, 22], [16, 23], [21, 22]])]],
  [['#e05a9b', curve([[13, 5], [9, 7], [10, 11], [13, 12], [17, 11], [17, 7], [13, 5]])], ['#e05a9b', curve([[8, 11], [6, 14], [10, 15], [13, 12]])], ['#e05a9b', curve([[18, 11], [20, 14], [16, 15], [13, 12]])], ['#2f8f56', curve([[13, 13], [12, 18], [13, 23]])], ['#2f8f56', curve([[13, 20], [17, 18], [19, 19]])]],
];
const PT_MS = 55, HOLD_MS = 2600;
/** Draws a sketch as far as it is now (dot by dot), then holds it, then starts another. */
function scribble(ctx: CanvasRenderingContext2D, ox: number, oy: number, scale: number, seed: number, now: number) {
  const lens = SKETCHES.map((s) => s.reduce((t, [, p]) => t + p.length, 0) * PT_MS + HOLD_MS), all = lens.reduce((a, b) => a + b, 0);
  let t = (now + seed * 997) % all, i = 0;
  while (t >= lens[i]) t -= lens[i++];
  let n = Math.floor(t / PT_MS);
  for (const [color, pts] of SKETCHES[i]) {
    ctx.fillStyle = color;
    for (const [x, y] of pts) { if (n-- <= 0) return; ctx.fillRect(ox + Math.round(x) * scale, oy + Math.round(y) * scale, scale, scale); }
  }
}

/** What is on an easel's sheet: a finished drawing, lines drawing themselves, or nothing. */
export type Sheet = { url: string } | { seed: number } | null;
/** An easel with its base at the screen point (sx, sy). flip: mirrored (the drawing never is). */
export function drawEasel(ctx: CanvasRenderingContext2D, sx: number, sy: number, scale: number, flip: boolean, sheet: Sheet, now: number) {
  if (!ready(EASEL)) return;
  // shadow
  ctx.fillStyle = 'rgba(40,44,80,0.22)';
  ctx.fillRect(sx - 15 * scale, sy - scale, 32 * scale, 2 * scale);
  ctx.fillRect(sx - 11 * scale, sy + scale, 24 * scale, scale);
  const x = flip ? sx - (W - 1 - BASE[0]) * scale : sx - BASE[0] * scale, y = sy - BASE[1] * scale;
  if (flip) { ctx.save(); ctx.translate(x + W * scale, y); ctx.scale(-1, 1); ctx.drawImage(EASEL, 0, 0, W * scale, H * scale); ctx.restore(); }
  else ctx.drawImage(EASEL, x, y, W * scale, H * scale);
  if (!sheet) return;
  const px = x + (flip ? W - SHEET[0] - SHEET[2] : SHEET[0]) * scale, py = y + SHEET[1] * scale;
  if ('seed' in sheet) return scribble(ctx, px, py, scale, sheet.seed, now);
  const im = thumb(sheet.url);
  if (!im) return;
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(im, px, py, SHEET[2] * scale, SHEET[3] * scale);
  ctx.imageSmoothingEnabled = false;
}

let tintCv: HTMLCanvasElement | null = null;
/** The easel you are about to put: see-through, green where it can stand and red where it can't. */
export function drawGhost(ctx: CanvasRenderingContext2D, sx: number, sy: number, scale: number, flip: boolean, sheet: Sheet, ok: boolean, now: number) {
  const w = 44 * scale, h = 64 * scale;
  tintCv ??= document.createElement('canvas');
  if (tintCv.width !== w || tintCv.height !== h) { tintCv.width = w; tintCv.height = h; }
  const c = tintCv.getContext('2d')!;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  c.clearRect(0, 0, w, h);
  c.imageSmoothingEnabled = false;
  drawEasel(c, 22 * scale, 59 * scale, scale, flip, sheet, now);
  c.globalCompositeOperation = 'source-atop'; c.globalAlpha = 0.55;
  c.fillStyle = ok ? '#2fd45c' : '#ff3340';
  c.fillRect(0, 0, w, h);
  ctx.globalAlpha = 0.72 + 0.1 * Math.sin(now / 260);
  ctx.drawImage(tintCv, sx - 22 * scale, sy - 59 * scale);
  ctx.globalAlpha = 1;
}

/** The painter's arm: strokes up and down, and a rest to look at the sheet now and then. */
const STROKES: [PoseName, number][] = [['throw2', 320], ['throw1', 260], ['throw2', 240], ['throw1', 300], ['throw2', 200], ['throw1', 200], ['throw2', 900]];
const CYCLE = STROKES.reduce((t, s) => t + s[1], 0);
export function paintPose(seed: number, now: number): PoseName {
  let t = (now + seed * 313) % CYCLE;
  for (const [pose, ms] of STROKES) { if (t < ms) return pose; t -= ms; }
  return 'throw2';
}
/** The brush in the hand of the painting poses (its handle's end is at the image's (2, 10)). */
export function drawBrush(ctx: CanvasRenderingContext2D, pose: PoseName, x: number, y: number, scale: number, face: 1 | -1) {
  if (!ready(BRUSH)) return;
  const [dx, dy] = handPoint(pose, 1);
  ctx.save();
  if (face === 1) ctx.translate(x, y); else { ctx.translate(x + scale, y); ctx.scale(-1, 1); }
  ctx.drawImage(BRUSH, Math.round(dx - 2) * scale, Math.round(dy - 10) * scale, BRUSH.width * scale, BRUSH.height * scale);
  ctx.restore();
}
/** A number from a player's id: each one draws at their own pace. */
export const seedOf = (id: string) => [...id].reduce((t, c) => (t * 31 + c.charCodeAt(0)) % 1009, 7);
