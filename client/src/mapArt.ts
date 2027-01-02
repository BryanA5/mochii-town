/**
 * Draws a Tiled map (outside or an interior, assets/mapa/, imported into shared/src/map.gen.ts) the way
 * tools/mapa/tiled_render.py does: ground tiles -> shadows (one color, one opacity) -> flat ground
 * decorations, baked into one canvas; then the objects, sorted by y together with the characters.
 * The objects' lights come from the map (tile property "luces"); the light garlands between the
 * candy-cane posts are drawn in code, and their bulbs light up at night too (see lighting.ts).
 */
import { RELIEVE } from '../../shared/src/relieve.ts';
import { MAPS, MAP_TILE as T, type MapObject } from '../../shared/src/map.gen.ts';
import type { Real } from './luces.ts';

// only the game's images (not the vista_previa ones)
const URLS = import.meta.glob(['../../assets/mapa/suelo/*.png', '../../assets/mapa/objetos/*.png', '../../assets/mapa/interiores/*.png', '!../../assets/mapa/interiores/vista_previa*.png'], { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const PREFIX = '../../assets/mapa/';

function loadImage(file: string): Promise<HTMLImageElement> {
  const url = URLS[PREFIX + file];
  if (!url) return Promise.reject(new Error(`Falta la imagen del mapa ${file}`));
  return new Promise((ok, fail) => {
    const im = new Image();
    im.onload = () => ok(im);
    im.onerror = () => fail(new Error(`No se pudo cargar ${file}`));
    im.src = url;
  });
}

/** A picture of the map: as it was loaded, or made from it (luces.ts). */
export type Pic = HTMLImageElement | HTMLCanvasElement;
export interface MapSprite {
  o: MapObject;
  frames: Pic[];
  /** Total animation time (0 = still). */
  cycle: number;
  /** Size scale from Tiled (1, 1 = the image's own size). */
  sx: number; sy: number;
  /**
   * Food you can pick up: its shadow is not in the shadows layer (it goes away with the food), but here,
   * already in the shadow color, with its world top-left corner.
   */
  foodShadow?: [HTMLCanvasElement, number, number];
}
/** An object's image scale (resized in Tiled). */
export const scaleOf = (o: MapObject): [number, number] => o.scale ?? [1, 1];
/**
 * A light in the world: (x, y) the center of its halo on the ground, radius, color (0..1 each), and
 * h: how far above that point the lantern or flame is (its small glow goes there). kind: 'flame'
 * (torches, campfire: flickers), 'lamp' (lanterns: almost steady), 'bulb' (garland and tree bulbs: twinkle).
 */
export interface Light { x: number; y: number; r: number; color: [number, number, number]; h: number; kind: 'flame' | 'lamp' | 'bulb'; seed: number; /** Lights what is around, but nothing shines there. */ soft?: boolean }
/** oy: the tree's base y (whoever stands lower is in front and hides the glow). px: x, y pairs, world. */
export interface Glow { i: number; oy: number; px: number[]; fill: string; star: boolean }
export interface Garland { ax: number; ay: number; bx: number; by: number; ya: number; yb: number; sag: number }
export interface MapArt {
  /** Ground tiles and flat decorations, world size, 1 px per world pixel. */
  ground: HTMLCanvasElement;
  /** The objects' shadows (one color, one opacity), drawn over the ground; they fade at night. */
  shadows: HTMLCanvasElement;
  /** One byte per world pixel: SURF_STEP (footprints can go there), SURF_COVERED (an object is drawn there). */
  surface: Uint8Array;
  /** Standing objects, in map order (sort by o.y, stable). */
  sprites: MapSprite[];
  lights: Light[];
  garlands: Garland[];
  /** The garlands' bulbs as lights (their index i matches garlandPieces, for the twinkle) and the Christmas tree's. */
  bulbs: (Light & { i: number })[];
  /** The Christmas tree's baubles and star: their pixels shine on their own at night (drawn over the darkness). */
  glows: Glow[];
  /** With the realistic lights on: what they add to this map (luces.ts). */
  real?: Real;
}

export const rgb01 = (hex: string): [number, number, number] => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16) / 255) as [number, number, number];
/** Objects with a live flame (their light flickers). */
const FLAMES = /^(antorcha|fogata|farolito|candelabro|horno|cocina)/;

export const SURF_STEP = 1, SURF_COVERED = 2;

/** A food's shadow in the shadow color (not over flat decorations, like the shadows layer). */
function foodShadow(im: HTMLImageElement, o: MapObject, flats: Uint8ClampedArray, W: number, rgb: number[], a: number): [HTMLCanvasElement, number, number] {
  const [sx, sy] = scaleOf(o);
  const w = Math.max(1, o.shadow![3] ?? Math.round(im.width * sx)), hh = Math.max(1, o.shadow![4] ?? Math.round(im.height * sy));
  const c = document.createElement('canvas');
  c.width = w; c.height = hh;
  const x = c.getContext('2d')!;
  x.imageSmoothingEnabled = false;
  x.drawImage(im, 0, 0, w, hh);
  const d = x.getImageData(0, 0, w, hh);
  const x0 = Math.round(o.shadow![1]), y0 = Math.round(o.shadow![2]);
  for (let py = 0; py < hh; py++)
    for (let px = 0; px < w; px++) {
      const i = (py * w + px) * 4, wx = x0 + px, wy = y0 + py;
      const onFlat = wx >= 0 && wy >= 0 && wx < W && flats[(wy * W + wx) * 4 + 3] > 0;
      const on = d.data[i + 3] && !onFlat;
      d.data[i] = rgb[0]; d.data[i + 1] = rgb[1]; d.data[i + 2] = rgb[2]; d.data[i + 3] = on ? a : 0;
    }
  x.putImageData(d, 0, 0);
  return [c, x0, y0];
}

/** Snow outdoors, per channel: this much -> this much, and the contrast kept around it. */
const SNOW = [[230, 232, 0.47], [237, 239, 0.47], [248, 254, 0.4]];
/**
 * The ground's tiles, quieter, so the characters stand out on them: the snow outdoors is lighter and cleaner (not the
 * ice); indoors the lines and spots are softer (between planks, on the tiles). The pictures are not touched.
 */
function calmSheet(im: HTMLImageElement, outdoors: boolean): HTMLCanvasElement | HTMLImageElement {
  if (!RELIEVE.on) return im;
  const c = document.createElement('canvas');
  c.width = im.width; c.height = im.height;
  const x = c.getContext('2d', { willReadFrequently: true })!;
  x.drawImage(im, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height), o = d.data;
  if (outdoors) {
    // the path and the snow closer to each other and lighter: no spot darker than a shadow
    for (let i = 0; i < o.length; i += 4) {
      const ice = o[i + 1] - o[i] >= 18, t = ice || o[i + 2] < o[i] ? 0 : Math.max(0, Math.min(1, (o[i] - 110) / 60));
      if (t) SNOW.forEach(([from, to, k], n) => { o[i + n] += (to - (from - o[i + n]) * k - o[i + n]) * t; });
    }
  } else {
    // by color, never by place (or the tiles' edges would show): each color gets closer to the one most seen with it
    const tiles: Map<number, number>[] = [], rgb = (k: number) => [k >> 16, (k >> 8) & 255, k & 255];
    const keyAt = (i: number) => (o[i] << 16) | (o[i + 1] << 8) | o[i + 2];
    for (let ty = 0; ty < c.height; ty += T) for (let tx = 0; tx < c.width; tx += T) {
      const count = new Map<number, number>();
      for (let y = ty; y < Math.min(c.height, ty + T); y++) for (let px = tx; px < Math.min(c.width, tx + T); px++) {
        const i = (y * c.width + px) * 4;
        if (o[i + 3] === 255) count.set(keyAt(i), (count.get(keyAt(i)) ?? 0) + 1);
      }
      tiles.push(count);
    }
    const to = new Map<number, number[]>();
    for (const k of new Set(tiles.flatMap((t) => [...t.keys()]))) {
      const sum = new Map<number, number>(), [r, g, b] = rgb(k);
      for (const t of tiles) if (t.has(k)) for (const [q, n] of t) {
        const [qr, qg, qb] = rgb(q);
        if (Math.max(Math.abs(qr - r), Math.abs(qg - g), Math.abs(qb - b)) <= 45) sum.set(q, (sum.get(q) ?? 0) + n);
      }
      let main = k, best = 0;
      for (const [q, n] of sum) if (n > best) { best = n; main = q; }
      to.set(k, rgb(main).map((v, n) => rgb(k)[n] + (v - rgb(k)[n]) * 0.42));
    }
    for (let i = 0; i < o.length; i += 4) if (o[i + 3] === 255) { const t = to.get(keyAt(i))!; o[i] = t[0]; o[i + 1] = t[1]; o[i + 2] = t[2]; }
  }
  x.putImageData(d, 0, 0);
  return c;
}

const cached = new Map<string, Promise<MapArt>>();
/** A map's art, built once (tried again if it failed). */
export function loadMap(name: string): Promise<MapArt> {
  let p = cached.get(name);
  if (!p) {
    p = build(name);
    cached.set(name, p);
    p.catch(() => cached.delete(name));
  }
  return p;
}

async function build(name: string): Promise<MapArt> {
  const {
    objects: MAP_OBJECTS, garlands: GARLANDS, ground: GROUND, groundImage: GROUND_IMAGE, groundColumns: GROUND_COLUMNS, shadow: SHADOW, shadows: LOOSE_SHADOWS, cols: MAP_COLS, rows: MAP_ROWS,
  } = MAPS[name];
  const files = new Set<string>([GROUND_IMAGE]);
  for (const o of MAP_OBJECTS) { o.frames.forEach((f) => files.add(f)); if (o.shadow) files.add(o.shadow[0]); }
  for (const [file] of LOOSE_SHADOWS) files.add(file);
  const img = new Map<string, HTMLImageElement>();
  await Promise.all([...files].map(async (f) => img.set(f, await loadImage(f))));

  const W = MAP_COLS * T, H = MAP_ROWS * T;
  const canvas = () => {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const x = c.getContext('2d', { willReadFrequently: true })!;
    x.imageSmoothingEnabled = false;
    return [c, x] as const;
  };
  const [ground, g] = canvas();

  // 1. ground tiles
  const sheet = calmSheet(img.get(GROUND_IMAGE)!, !MAPS[name].fondo);
  GROUND.forEach((id, i) => {
    if (id < 0) return;
    const c = id % GROUND_COLUMNS, r = Math.floor(id / GROUND_COLUMNS);
    g.drawImage(sheet, c * T, r * T, T, T, (i % MAP_COLS) * T, Math.floor(i / MAP_COLS) * T, T, T);
  });
  const tiles = g.getImageData(0, 0, W, H).data;

  // 2. flat decorations (picnic blanket…), by y; they go over the shadows (as in tiled_render.py)
  const flat = MAP_OBJECTS.filter((o) => o.flat).sort((a, b) => a.y - b.y);
  const [, f] = canvas();
  for (const o of flat) {
    const im = img.get(o.frames[0])!, [sx, sy] = scaleOf(o);
    g.drawImage(im, o.x0, o.y0, im.width * sx, im.height * sy);
    f.drawImage(im, o.x0, o.y0, im.width * sx, im.height * sy);
  }
  const flats = f.getImageData(0, 0, W, H).data;

  // 3. shadows: their union, in one color at one opacity (overlaps don't get darker), as their own
  // layer: footprints and fallen snow go between the ground and the shadows, and at night the
  // shadows fade (hardly any sun). Not over the flat decorations.
  const [shadows, s] = canvas();
  for (const o of MAP_OBJECTS) {
    if (!o.shadow || o.food) continue;
    const im = img.get(o.shadow[0])!, [sx, sy] = scaleOf(o);
    s.drawImage(im, o.shadow[1], o.shadow[2], im.width * sx, im.height * sy);
  }
  for (const [file, x, y, w, h] of LOOSE_SHADOWS) s.drawImage(img.get(file)!, x, y, w, h);
  const sd = s.getImageData(0, 0, W, H);
  const src = [1, 3, 5].map((k) => parseInt(SHADOW.color.slice(k, k + 2), 16));
  const sa = Math.floor(SHADOW.opacity * 255);
  for (let i = 0; i < sd.data.length; i += 4) {
    const on = sd.data[i + 3] && !flats[i + 3];
    sd.data[i] = src[0]; sd.data[i + 1] = src[1]; sd.data[i + 2] = src[2]; sd.data[i + 3] = on ? sa : 0;
  }
  s.putImageData(sd, 0, 0);

  // 4. what each world pixel is, for the snow effects: footprints only on snow and path (not on ice,
  // which is bluer: green well above red, nor on flat decorations); fallen flakes not on objects
  const [, c] = canvas();
  for (const o of MAP_OBJECTS) if (!o.flat) {
    const im = img.get(o.frames[0])!, [sx, sy] = scaleOf(o);
    c.drawImage(im, o.x0, o.y0, im.width * sx, im.height * sy);
  }
  const cover = c.getImageData(0, 0, W, H).data;
  const surface = new Uint8Array(W * H);
  for (let p = 0, i = 0; p < surface.length; p++, i += 4) {
    const ice = tiles[i + 1] - tiles[i] >= 18;
    surface[p] = (!ice && !flats[i + 3] ? SURF_STEP : 0) | (cover[i + 3] > 128 ? SURF_COVERED : 0);
  }

  const sprites: MapSprite[] = MAP_OBJECTS.filter((o) => !o.flat).map((o) => ({
    o, frames: o.frames.map((f) => img.get(f)!), cycle: o.ms.length > 1 ? o.ms.reduce((a, b) => a + b, 0) : 0,
    sx: scaleOf(o)[0], sy: scaleOf(o)[1],
    foodShadow: o.food && o.shadow ? foodShadow(img.get(o.shadow[0])!, o, flats, W, src, sa) : undefined,
  }));

  const lights: Light[] = [];
  for (const o of MAP_OBJECTS)
    for (const [x, y, r, c, h] of o.lights ?? [])
      lights.push({ x, y, r, color: rgb01(c), h, kind: FLAMES.test(o.name) ? 'flame' : 'lamp', seed: (x * 12.9898 + y * 78.233) % 100 });

  // the Christmas tree: every bauble glows in its own color, and so does the star on top
  const tree: (Light & { i: number })[] = [], glows: Glow[] = [];
  for (const o of MAP_OBJECTS) if (XMAS_TREE.test(o.name)) treeLights(o, img.get(o.frames[0])!, tree, glows);

  // the garlands: polylines drawn in Tiled, one stretch of wire between each two points
  const garlands: Garland[] = [];
  for (const g of GARLANDS)
    for (let k = 0; k + 1 < g.pts.length; k++) {
      const [ax, ay] = g.pts[k], [bx, by] = g.pts[k + 1];
      const len = Math.hypot(bx - ax, by - ay);
      garlands.push({ ax, ay, bx, by, ya: g.orden ?? ay + g.alto, yb: g.orden ?? by + g.alto, sag: g.curva ?? Math.min(34, 4 + len * 0.06) });
    }

  const bulbs = [...garlands.flatMap((gl) => garlandBulbs(gl)), ...tree];
  return { ground, shadows, surface, sprites, lights, garlands, bulbs, glows };
}

/** Trees and pines (the ones that turn see-through when you walk behind them). */
export const isTree = (o: MapObject) => /^(arbol|pino)/.test(o.name);

const ALPHA = new WeakMap<Pic, Uint8Array>();
/** Is the image's pixel (x, y) solid? Read once per image. */
export function opaqueAt(im: Pic, x: number, y: number): boolean {
  let a = ALPHA.get(im);
  if (!a) {
    const c = document.createElement('canvas');
    c.width = im.width; c.height = im.height;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, im.width, im.height).data;
    a = new Uint8Array(im.width * im.height);
    for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3] > 0 ? 1 : 0;
    ALPHA.set(im, a);
  }
  return x >= 0 && y >= 0 && x < im.width && y < im.height && a[y * im.width + x] === 1;
}

/** The frame an object shows at `now` (ms). */
export function spriteFrame(s: MapSprite, now: number): Pic {
  if (!s.cycle) return s.frames[0];
  let t = now % s.cycle;
  for (let i = 0; i < s.frames.length; i++) {
    if (t < s.o.ms[i]) return s.frames[i];
    t -= s.o.ms[i];
  }
  return s.frames[0];
}

const BULBS = ['#ff4b4b', '#ffd43b', '#51cf66', '#4dabf7', '#f783ac'];
/**
 * Christmas tree lights, read from its picture: each patch of a bauble color (or of the star, in the
 * top rows) becomes a small light of that color at its center. A new tree drawn with the same
 * colors lights up by itself. i0: where their twinkle index starts (so trees don't blink together).
 */
const XMAS_TREE = /^pino-navidad/;
const BAUBLES: Record<string, string> = { c14240: '#ff5a4a', f9c957: '#ffd75a', c9b27a: '#ffe3a0', '69a88c': '#7dffb0' };
const STAR = { colors: ['fff6d8', 'f9c957'], rows: 14, color: '#fff0b0', r: 26 };
function treeLights(o: MapObject, im: HTMLImageElement, out: (Light & { i: number })[], glows: Glow[]) {
  const c = document.createElement('canvas');
  c.width = im.width; c.height = im.height;
  const x = c.getContext('2d', { willReadFrequently: true })!;
  x.drawImage(im, 0, 0);
  const d = x.getImageData(0, 0, im.width, im.height).data;
  const hex = (p: number) => d[p * 4 + 3] < 200 ? '' : [0, 1, 2].map((k) => d[p * 4 + k].toString(16).padStart(2, '0')).join('');
  const star = (p: number) => Math.floor(p / im.width) < STAR.rows && STAR.colors.includes(hex(p));
  const seen = new Uint8Array(im.width * im.height);
  const [scx, scy] = scaleOf(o);
  for (let p = 0; p < seen.length; p++) {
    const k = hex(p);
    const isStar = star(p);
    if (seen[p] || (!isStar && !(k in BAUBLES))) continue;
    // the patch: touching pixels of the same color; the star is one patch with all its pixels
    // (its loose sparkles too), so it gives one light
    const same = (q: number) => isStar ? star(q) : hex(q) === k;
    const stack = [p]; seen[p] = 1;
    if (isStar) for (let q = p + 1; q < STAR.rows * im.width; q++) if (!seen[q] && star(q)) { seen[q] = 1; stack.push(q); }
    let sx = 0, sy = 0, n = 0;
    const px: number[] = [];
    while (stack.length) {
      const q = stack.pop()!, qx = q % im.width, qy = Math.floor(q / im.width);
      sx += qx; sy += qy; n++; px.push(Math.round(o.x0 + qx * scx), Math.round(o.y0 + qy * scy));
      for (const [nx, ny] of [[qx + 1, qy], [qx - 1, qy], [qx, qy + 1], [qx, qy - 1]])
        if (nx >= 0 && ny >= 0 && nx < im.width && ny < im.height && !seen[ny * im.width + nx] && same(ny * im.width + nx)) {
          seen[ny * im.width + nx] = 1; stack.push(ny * im.width + nx);
        }
    }
    const i = out.length, fill = isStar ? STAR.color : BAUBLES[k];
    // the halo: the color halfway to white (like the garland bulbs), so it reads on the dark tree
    out.push({
      x: o.x0 + (sx / n + 0.5) * scx, y: o.y0 + (sy / n + 0.5) * scy, h: 0, i, seed: i,
      r: isStar ? STAR.r : 14, color: rgb01(fill).map((c) => (c + 1) / 2) as [number, number, number],
      kind: isStar ? 'lamp' : 'bulb',
    });
    glows.push({ i, oy: o.y, px, fill, star: isStar });
  }
}

/** Bulb spacing along a garland, in world pixels. */
const BULB_STEP = 9;

/**
 * Pieces of a garland, each with the ground y it hangs over (to sort it with the characters).
 * draw(ctx, toScreen, scale, now) paints the wire to the next bulb and the bulb.
 */
function garlandShape(gl: Garland) {
  const len = Math.hypot(gl.bx - gl.ax, gl.by - gl.ay);
  const n = Math.max(2, Math.round(len / BULB_STEP));
  const at = (t: number): [number, number] => [gl.ax + (gl.bx - gl.ax) * t, gl.ay + (gl.by - gl.ay) * t + gl.sag * 4 * t * (1 - t)];
  return { n, at };
}
/** Each garland bulb changes color every this many ms (to the next one in BULBS). */
const BULB_CHANGE_MS = 750;
/** Bulb i's color now: the colors run along the wire. */
export const bulbColor = (i: number, now: number) => BULBS[(i + Math.floor(now / BULB_CHANGE_MS)) % BULBS.length];
const pastel = (hex: string) => rgb01(hex).map((c) => (c + 1) / 2) as [number, number, number];
/** The garland bulbs' lights follow their color (call once per frame). */
const PASTELS = BULBS.map(pastel);
let lastStep = -1;
export function cycleBulbs(bulbs: (Light & { i: number; g?: boolean })[], now: number) {
  const step = Math.floor(now / BULB_CHANGE_MS);
  if (step === lastStep) return; // the colors only change every BULB_CHANGE_MS
  lastStep = step;
  for (const b of bulbs) if (b.g) b.color = PASTELS[(b.i + step) % BULBS.length];
}
/** How bright bulb i of a garland is now (they twinkle one after another), 0.1..1. */
export const bulbOn = (i: number, now: number) => 0.55 + 0.45 * Math.sin(now / 380 + i * 1.7);
/** The bulbs as small colored lights (none on the first post). */
function garlandBulbs(gl: Garland): (Light & { i: number })[] {
  const { n, at } = garlandShape(gl);
  return Array.from({ length: n - 1 }, (_, k) => {
    const i = k + 1, [x, y] = at(i / n);
    // pastel: the bulb's color, halfway to white (it changes with the bulb: cycleBulbs)
    return { x: x + 0.5, y: y + 2, r: 16, color: pastel(BULBS[i % BULBS.length]), h: 0, kind: 'bulb' as const, seed: i, i, g: true };
  });
}
/**
 * Each garland's pieces, made once: the wire of a piece drawn once into a small picture (wire, its
 * world top-left mx, my), and its bulb (none on the first post: i = 0) at bx, by. The pieces sort
 * with everything else by y.
 */
export interface GarlandPiece { y: number; i: number; wire: HTMLCanvasElement; mx: number; my: number; bx: number; by: number; px: number[] }
/** The wire's color. */
export const WIRE = '#2b2a3a';
const PIECES = new WeakMap<Garland, GarlandPiece[]>();
export function garlandPieces(gl: Garland): GarlandPiece[] {
  let p = PIECES.get(gl);
  if (!p) { p = makePieces(gl); PIECES.set(gl, p); }
  return p;
}
function makePieces(gl: Garland): GarlandPiece[] {
  const { n, at } = garlandShape(gl);
  return Array.from({ length: n }, (_, i) => {
    const t0 = i / n, t1 = (i + 1) / n;
    const [x0, y0] = at(t0), [x1, y1] = at(t1);
    // the wire, pixel by pixel (the same pixels as before), into a picture at world size
    const steps = Math.max(Math.abs(Math.round(x1) - Math.round(x0)), Math.abs(Math.round(y1) - Math.round(y0)), 1);
    const px: number[] = [];
    for (let k = 0; k < steps; k++) px.push(Math.round(x0 + ((x1 - x0) * k) / steps), Math.round(y0 + ((y1 - y0) * k) / steps));
    let mx = Infinity, my = Infinity, Mx = -Infinity, My = -Infinity;
    for (let k = 0; k < px.length; k += 2) { mx = Math.min(mx, px[k]); Mx = Math.max(Mx, px[k]); my = Math.min(my, px[k + 1]); My = Math.max(My, px[k + 1]); }
    const wire = document.createElement('canvas');
    wire.width = Mx - mx + 1; wire.height = My - my + 1;
    const g = wire.getContext('2d', { willReadFrequently: true })!;
    g.fillStyle = WIRE;
    for (let k = 0; k < px.length; k += 2) g.fillRect(px[k] - mx, px[k + 1] - my, 1, 1);
    return { y: gl.ya + (gl.yb - gl.ya) * t0, i, wire, mx, my, bx: x0, by: y0 + 1, px };
  });
}
