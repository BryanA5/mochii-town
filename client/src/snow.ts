/**
 * Snow effects, only on this screen (the server knows nothing of them):
 * - falling snow (assets/efectos/copo-1..3.png): flakes in the world that land and, some of them, leave a
 *   small heap on the ground (copo-suelo.png) for a few seconds; 1 in 6 is in a far layer (parallax);
 * - footprints (huella.png, tip up, turned to the walking direction), left foot and right foot in turn,
 *   by every visible character, on snow and path (not on ice nor on flat decorations).
 * The game draws the ground effects between the ground and the shadows, and the falling snow over the
 * world but before the night's lightmap, so at night it is dark except near a light.
 */
import copo1 from '../../assets/efectos/copo-1.png?url';
import copo2 from '../../assets/efectos/copo-2.png?url';
import copo3 from '../../assets/efectos/copo-3.png?url';
import copoSuelo from '../../assets/efectos/copo-suelo.png?url';
import huella from '../../assets/efectos/huella.png?url';
import { SURF_COVERED, SURF_STEP } from './mapArt.ts';

// ---------------- tuning
/** Flakes visible at once on a 1920×1080 screen (scaled by the screen's area). */
const FLAKES_1080P = 90;
/** Share of 1, 2 and 3 px flakes. */
const SIZES = [0.55, 0.35, 0.1];
const FALL = [18, 40], SWAY_F = [0.6, 1.4], SWAY_AMP = [4, 12], ALPHA = [0.6, 0.9];
/** Steady wind to one side, px/s. */
const WIND = 7;
/** How high a flake starts above the point where it lands, px. */
const HEIGHT = [30, 260];
/** 1 in PARALLAX flakes is far away: it moves at 50 % with the camera and never lands. */
const PARALLAX = 6, PARALLAX_K = 0.5;
/** A new flake fades in over this many ms. */
const FADE_IN = 600;
const LAND_CHANCE = [0.3, 0.4], HEAP_LIFE = [3000, 6000], HEAP_FADE = 1000, HEAPS_MAX = 150;
/** Footprints: one every STEP px walked, SIDE px to each side of the feet's center. */
const STEP = 11, SIDE = 3.5, PRINT_LIFE = 14000, PRINT_FADE = 5000, PRINT_ALPHA = 0.85, PRINTS_MAX = 400;

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
function load(url: string) { const im = new Image(); im.src = url; return im; }

interface Flake { born: number; x: number; y: number; z: number; vy: number; f: number; ph: number; amp: number; size: number; a: number; far: boolean }
interface Heap { x: number; y: number; t0: number; life: number }
interface Print { x: number; y: number; dir: number; t0: number }
interface Walker { x: number; y: number; dist: number; left: boolean; seen: number }

export interface View { camX: number; camY: number; vw: number; vh: number; scale: number }

export class Snow {
  /** Falling snow on or off (settings; footprints stay). */
  falling = localStorage.getItem('ht.nieve') !== 'off';
  private flakes: Flake[] = [];
  private heaps: Heap[] = [];
  private prints: Print[] = [];
  private walkers = new Map<string, Walker>();
  private img = [load(copo1), load(copo2), load(copo3)];
  private heapImg = load(copoSuelo);
  /** The footprint turned to 8 directions (0 = up, then clockwise every 45°), built once loaded. */
  private printImg: HTMLCanvasElement[] = [];

  /** surface: one byte per world pixel (MapArt.surface); w, h: the world's size. */
  constructor(private surface: Uint8Array, private w: number, private h: number) {
    const im = load(huella);
    im.onload = () => { const wide = widened(im); this.printImg = Array.from({ length: 8 }, (_, d) => turned(wide, (d * Math.PI) / 4)); };
  }

  setFalling(on: boolean) {
    this.falling = on;
    localStorage.setItem('ht.nieve', on ? 'on' : 'off');
    if (!on) { this.flakes = []; this.heaps = []; }
  }

  private at(x: number, y: number) {
    x = Math.floor(x); y = Math.floor(y);
    return x < 0 || y < 0 || x >= this.w || y >= this.h ? SURF_COVERED : this.surface[y * this.w + x];
  }

  /** A new flake somewhere in view (it fades in, so it doesn't pop up). */
  private spawn(v: View, now: number): Flake {
    const far = Math.random() < 1 / PARALLAX;
    const r = Math.random(), size = r < SIZES[0] ? 1 : r < SIZES[0] + SIZES[1] ? 2 : 3;
    const z = rnd(HEIGHT[0], HEIGHT[1]);
    // drawn at (x, y - z), somewhere in the view
    const sy = rnd(-10, v.vh);
    return {
      born: now, far, size: far ? Math.min(size, 2) : size, z,
      x: (far ? v.camX * PARALLAX_K : v.camX) + rnd(-20, v.vw + 20),
      y: (far ? v.camY * PARALLAX_K : v.camY) + sy + z,
      vy: rnd(FALL[0], FALL[1]) * (far ? 0.7 : 1), f: rnd(SWAY_F[0], SWAY_F[1]), ph: rnd(0, Math.PI * 2),
      amp: rnd(SWAY_AMP[0], SWAY_AMP[1]), a: rnd(ALPHA[0], ALPHA[1]) * (far ? 0.75 : 1),
    };
  }
  /** Where a flake is drawn, in world px (the far ones: in their own layer, which follows the camera at 50 %). */
  private pos(fl: Flake, v: View, t: number): [number, number] {
    const x = fl.x + Math.sin(t * fl.f + fl.ph) * fl.amp, y = fl.y - fl.z;
    return fl.far ? [x - v.camX * PARALLAX_K + v.camX, y - v.camY * PARALLAX_K + v.camY] : [x, y];
  }

  /**
   * Moves everything. dt in s, now in ms; screenPx: the canvas' size in device px (for how many flakes);
   * walkers: every character in view (their feet).
   */
  update(dt: number, now: number, v: View, screenPx: number, walkers: { id: string; x: number; y: number }[]) {
    dt = Math.min(dt, 0.1);
    const t = now / 1000;
    if (this.falling) {
      const want = Math.max(20, Math.min(220, Math.round((FLAKES_1080P * screenPx) / (1920 * 1080))));
      while (this.flakes.length < want) this.flakes.push(this.spawn(v, now));
      if (this.flakes.length > want) this.flakes.length = want;
      for (let i = 0; i < this.flakes.length; i++) {
        const fl = this.flakes[i];
        fl.z -= fl.vy * dt;
        fl.x += WIND * dt;
        const [x, y] = this.pos(fl, v, t);
        if (fl.z <= 0) {
          // landed: some leave a small heap, only on the ground (not on an object)
          if (!fl.far && Math.random() < rnd(LAND_CHANCE[0], LAND_CHANCE[1]) && !(this.at(x, y) & SURF_COVERED)) {
            this.heaps.push({ x: Math.round(x), y: Math.round(y), t0: now, life: rnd(HEAP_LIFE[0], HEAP_LIFE[1]) });
            if (this.heaps.length > HEAPS_MAX) this.heaps.shift();
          }
          this.flakes[i] = this.spawn(v, now);
        } else if (x < v.camX - 40 || x > v.camX + v.vw + 40 || y > v.camY + v.vh + 10 || y < v.camY - HEIGHT[1] - 40) {
          // left the view (the camera moved): back in somewhere else
          this.flakes[i] = this.spawn(v, now);
        }
      }
      this.heaps = this.heaps.filter((h) => now - h.t0 < h.life);
    }

    // footprints: every STEP px walked, a foot to the side of the direction of travel, left and right in turn
    for (const w of walkers) {
      const prev = this.walkers.get(w.id);
      if (!prev) { this.walkers.set(w.id, { x: w.x, y: w.y, dist: 0, left: false, seen: now }); continue; }
      prev.seen = now;
      const dx = w.x - prev.x, dy = w.y - prev.y, d = Math.hypot(dx, dy);
      if (d > 40) { prev.x = w.x; prev.y = w.y; prev.dist = 0; continue; } // a jump (spawn, teleport)
      if (d < 0.01) continue;
      prev.dist += d; prev.x = w.x; prev.y = w.y;
      if (prev.dist < STEP) continue;
      prev.dist -= STEP;
      prev.left = !prev.left;
      const ux = dx / d, uy = dy / d, side = prev.left ? -1 : 1;
      // the side: perpendicular to the way it goes (to its left or right)
      const px = w.x - uy * SIDE * side, py = w.y + ux * SIDE * side;
      if (!(this.at(px, py) & SURF_STEP)) continue;
      const dir = ((Math.round(Math.atan2(ux, -uy) / (Math.PI / 4)) % 8) + 8) % 8;
      this.prints.push({ x: px, y: py, dir, t0: now });
      if (this.prints.length > PRINTS_MAX) this.prints.shift();
    }
    for (const [id, w] of this.walkers) if (now - w.seen > 5000) this.walkers.delete(id);
    if (this.prints.length && now - this.prints[0].t0 > PRINT_LIFE) this.prints = this.prints.filter((p) => now - p.t0 < PRINT_LIFE);
  }

  /** Footprints and fallen flakes: on the ground, under the shadows and everything standing. */
  drawGround(ctx: CanvasRenderingContext2D, v: View, now: number) {
    const { camX, camY, vw, vh, scale } = v;
    const inView = (x: number, y: number) => x > camX - 6 && x < camX + vw + 6 && y > camY - 6 && y < camY + vh + 6;
    if (this.printImg.length) for (const p of this.prints) {
      if (!inView(p.x, p.y)) continue;
      const left = PRINT_LIFE - (now - p.t0);
      ctx.globalAlpha = PRINT_ALPHA * Math.min(1, left / PRINT_FADE);
      const im = this.printImg[p.dir];
      ctx.drawImage(im, (Math.round(p.x - im.width / 2) - camX) * scale, (Math.round(p.y - im.height / 2) - camY) * scale, im.width * scale, im.height * scale);
    }
    const hi = this.heapImg;
    if (hi.complete) for (const h of this.heaps) {
      if (!inView(h.x, h.y)) continue;
      const left = h.life - (now - h.t0);
      ctx.globalAlpha = Math.min(1, left / HEAP_FADE);
      ctx.drawImage(hi, (h.x - Math.floor(hi.width / 2) - camX) * scale, (h.y - hi.height + 1 - camY) * scale, hi.width * scale, hi.height * scale);
    }
    ctx.globalAlpha = 1;
  }

  /** The falling flakes, over the world. */
  drawAir(ctx: CanvasRenderingContext2D, v: View, now: number) {
    if (!this.falling) return;
    const t = now / 1000;
    // one size after another: pieces of the same picture go to the screen together
    for (let size = 1; size <= 3; size++) for (const fl of this.flakes) {
      const im = this.img[size - 1];
      if (fl.size !== size || !im.complete) continue;
      const [x, y] = this.pos(fl, v, t);
      ctx.globalAlpha = fl.a * Math.min(1, (now - fl.born) / FADE_IN);
      ctx.drawImage(im, (Math.round(x) - v.camX) * v.scale, (Math.round(y) - v.camY) * v.scale, fl.size * v.scale, fl.size * v.scale);
    }
    ctx.globalAlpha = 1;
  }
}

/** The footprint one pixel wider (its middle column twice), so it reads better on the snow. */
function widened(im: HTMLImageElement): HTMLCanvasElement {
  const w = im.width, h = im.height, mid = Math.floor(w / 2);
  const c = document.createElement('canvas');
  c.width = w + 1; c.height = h;
  const x = c.getContext('2d')!;
  x.drawImage(im, 0, 0, mid + 1, h, 0, 0, mid + 1, h);
  x.drawImage(im, mid, 0, w - mid, h, mid + 1, 0, w - mid, h);
  return c;
}

/** The image turned by angle a (clockwise), pixel by pixel (nearest), on a canvas that fits it. */
function turned(im: HTMLCanvasElement, a: number): HTMLCanvasElement {
  const w = im.width, h = im.height;
  const src = document.createElement('canvas');
  src.width = w; src.height = h;
  const sc = src.getContext('2d')!;
  sc.drawImage(im, 0, 0);
  const sd = sc.getImageData(0, 0, w, h).data;
  const n = Math.ceil(Math.hypot(w, h));
  const out = document.createElement('canvas');
  out.width = n; out.height = n;
  const oc = out.getContext('2d')!;
  const od = oc.createImageData(n, n);
  const cos = Math.cos(a), sin = Math.sin(a);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    // back from the output pixel's center to the source (turn by -a)
    const dx = x + 0.5 - n / 2, dy = y + 0.5 - n / 2;
    const sx = Math.floor(cos * dx + sin * dy + w / 2), sy = Math.floor(-sin * dx + cos * dy + h / 2);
    if (sx < 0 || sy < 0 || sx >= w || sy >= h) continue;
    const i = (sy * w + sx) * 4, o = (y * n + x) * 4;
    for (let k = 0; k < 4; k++) od.data[o + k] = sd[i + k];
  }
  oc.putImageData(od, 0, 0);
  return out;
}
