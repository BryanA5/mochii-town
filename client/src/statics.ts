/**
 * The map's still things (trees, houses, fences, garland wires...) drawn once into a layer the size of
 * the world, so a frame draws them with one drawImage instead of one per thing: at zoom 1 on a phone
 * there are hundreds in view, and drawing them one by one each frame halved the frame rate.
 *
 * The order stays exactly the one of the old sorted list (by y, ties in the order they were listed):
 * the layer has every still thing in that order, and whatever moves or changes (characters, animated
 * objects, food, a tree turning see-through) is drawn over it in that order, each one followed by the
 * still things in front of it that overlap it, drawn again over its box. That gives the same picture
 * as drawing everything sorted, as long as the still things' pixels are either solid or empty
 * (checked per picture; one with soft edges is never put in the layer).
 *
 * - An animated object (lanterns, torches) is drawn with the still things in front of it already on
 *   top: one picture per animation frame, made the first time it shows.
 * - The garland bulbs twinkle, so they are drawn every frame, all together right after the layer,
 *   and then the still pixels in front of each bulb are filled again (a bulb hangs where two pieces
 *   of wire meet). A bulb with something that moves under it (a character behind it) is drawn
 *   instead in its place in the order, after that thing.
 */
import { bulbColor, bulbOn, garlandPieces, opaqueAt, WIRE, type GarlandPiece, type MapArt, type MapSprite } from './mapArt.ts';

/** A thing of the map in drawing order: (y, ord) as the old list sorted it; its box in world px. */
export interface Item { y: number; ord: number; x: number; top: number; w: number; h: number; sp?: MapSprite; piece?: GarlandPiece; still: boolean }
export type Box = [x: number, y: number, w: number, h: number];
/**
 * A garland bulb: drawn right after its piece of wire (ord + 0.5). occ: the still things in front of
 * it with a pixel in its box; refill: those pixels (world x, y, color of the topmost one).
 */
export interface Bulb { piece: GarlandPiece; y: number; ord: number; box: Box; occ: number[]; refill: [number, number, string][] }

/** Characters come after every map thing with the same y: ord past any map index. */
export const ORD_PEOPLE = 1e9;
const CELL = 64;

const PIXELS = new WeakMap<CanvasImageSource, Uint8ClampedArray>();
/** A picture's RGBA pixels, read once. */
function pixelsOf(im: HTMLImageElement | HTMLCanvasElement): Uint8ClampedArray {
  let d = PIXELS.get(im);
  if (!d) {
    const c = document.createElement('canvas');
    c.width = im.width; c.height = im.height;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(im, 0, 0);
    d = g.getImageData(0, 0, im.width, im.height).data;
    PIXELS.set(im, d);
  }
  return d;
}
/** Every pixel solid or empty (no soft edges): drawing it twice gives the same picture. */
function hardEdged(im: HTMLImageElement | HTMLCanvasElement): boolean {
  const d = pixelsOf(im);
  for (let i = 3; i < d.length; i += 4) if (d[i] !== 0 && d[i] !== 255) return false;
  return true;
}


/**
 * A canvas drawn every frame onto the screen's canvas makes the browser sync the two (most of a
 * millisecond each time on a computer, more on a phone); an ImageBitmap copy of it does not. While
 * the copy is being made (after the canvas changed), the canvas itself is drawn.
 */
export class Frozen {
  private bm: ImageBitmap | null = null;
  private v = 0;
  constructor(readonly canvas: HTMLCanvasElement) { this.refresh(); }
  /** The canvas changed: make a new copy. */
  refresh() {
    const v = ++this.v;
    this.bm?.close();
    this.bm = null;
    if (typeof createImageBitmap !== 'function' || !this.canvas.width || !this.canvas.height) return;
    createImageBitmap(this.canvas).then((bm) => { if (v === this.v) this.bm = bm; else bm.close(); }, () => {});
  }
  get image(): CanvasImageSource { return this.bm ?? this.canvas; }
}


/**
 * A layer the size of the world cut in tiles (each an image, see Frozen), drawn only where it shows:
 * a frame that draws pictures adding up to too many megabytes makes the browser stop and flush its
 * drawing queue (most of a millisecond), and three or four world-size layers were over that.
 */
export class Tiles {
  static readonly T = 512;
  private tiles: { x: number; y: number; w: number; h: number; c: HTMLCanvasElement; f: Frozen | null; empty: boolean }[] = [];
  /** paint(g): draws the layer in world px (g is already moved to the tile and clipped to it). */
  constructor(readonly w: number, readonly h: number, private paint: (g: CanvasRenderingContext2D, box: Box) => void) {
    for (let y = 0; y < h; y += Tiles.T)
      for (let x = 0; x < w; x += Tiles.T) {
        const c = document.createElement('canvas');
        c.width = Math.min(Tiles.T, w - x); c.height = Math.min(Tiles.T, h - y);
        this.tiles.push({ x, y, w: c.width, h: c.height, c, f: null, empty: true });
      }
    this.repaint([0, 0, w, h]);
    for (const t of this.tiles) t.c.addEventListener('contextrestored', () => this.repaint([t.x, t.y, t.w, t.h]));
  }
  /** Paints the box again (cleared first) in every tile it touches. */
  repaint(b: Box) {
    for (const t of this.tiles) {
      if (!overlaps(b, [t.x, t.y, t.w, t.h])) continue;
      const g = t.c.getContext('2d')!;
      g.save();
      g.imageSmoothingEnabled = false;
      g.translate(-t.x, -t.y);
      g.beginPath(); g.rect(b[0], b[1], b[2], b[3]); g.clip();
      g.clearRect(b[0], b[1], b[2], b[3]);
      this.paint(g, [Math.max(b[0], t.x), Math.max(b[1], t.y), Math.min(b[0] + b[2], t.x + t.w) - Math.max(b[0], t.x), Math.min(b[1] + b[3], t.y + t.h) - Math.max(b[1], t.y)]);
      g.restore();
      t.empty = isEmpty(t.c);
      if (t.f) t.f.refresh(); else t.f = new Frozen(t.c);
    }
  }
  /** The part in view (camera cam, vw × vh world px) at scale screen px per world px. */
  draw(ctx: CanvasRenderingContext2D, camX: number, camY: number, vw: number, vh: number, scale: number) {
    for (const t of this.tiles) {
      if (t.empty) continue;
      const x0 = Math.max(t.x, camX), y0 = Math.max(t.y, camY), x1 = Math.min(t.x + t.w, camX + vw), y1 = Math.min(t.y + t.h, camY + vh);
      if (x1 <= x0 || y1 <= y0) continue;
      ctx.drawImage(t.f!.image, x0 - t.x, y0 - t.y, x1 - x0, y1 - y0, (x0 - camX) * scale, (y0 - camY) * scale, (x1 - x0) * scale, (y1 - y0) * scale);
    }
  }
}
/** Nothing drawn on it (skipped when drawing). */
let probe: CanvasRenderingContext2D | null = null;
function isEmpty(c: HTMLCanvasElement): boolean {
  // Read through a scratch canvas: reading a canvas back makes the browser keep it off the graphics card.
  if (!probe) probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  if (probe.canvas.width !== c.width || probe.canvas.height !== c.height) { probe.canvas.width = c.width; probe.canvas.height = c.height; }
  else probe.clearRect(0, 0, c.width, c.height);
  probe.drawImage(c, 0, 0);
  const d = probe.getImageData(0, 0, c.width, c.height).data;
  for (let i = 3; i < d.length; i += 4) if (d[i]) return false;
  return true;
}
const TILED = new WeakMap<HTMLCanvasElement, Tiles>();
/** A world-size canvas that never changes again, as tiles. */
export function tiled(c: HTMLCanvasElement): Tiles {
  let t = TILED.get(c);
  if (!t) TILED.set(c, (t = new Tiles(c.width, c.height, (g) => g.drawImage(c, 0, 0))));
  return t;
}

const overlaps = (a: Box, b: Box) => a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];
/** Grid cells under a box. */
function* cells(b: Box) {
  for (let cy = Math.floor(b[1] / CELL); cy <= Math.floor((b[1] + b[3] - 1) / CELL); cy++)
    for (let cx = Math.floor(b[0] / CELL); cx <= Math.floor((b[0] + b[2] - 1) / CELL); cx++) yield cy * 4096 + cx;
}
const later = (a: { y: number; ord: number }, y: number, ord: number) => a.y > y || (a.y === y && a.ord > ord);

export class Statics {
  /** The still things, world size (1 px per world pixel), in tiles. */
  readonly layer: Tiles;
  /** Every map thing (still or not), sorted in drawing order. */
  readonly items: Item[] = [];
  /** Things that are never in the layer (animated, food, resized, soft-edged): drawn every frame. */
  readonly moving: number[] = [];
  /** Trees: in the layer unless see-through (then left out and drawn every frame). */
  readonly trees: number[] = [];
  /** Each garland piece's bulb (none on the first post). */
  readonly bulbOf = new Map<GarlandPiece, Bulb>();
  /** Taken out of the layer for now (a tree turning see-through). */
  private out = new Set<number>();
  private grid = new Map<number, number[]>();
  private bulbGrid = new Map<number, Bulb[]>();
  private fronts = new Map<number, number[]>();
  private overItem = new Map<number, Bulb[]>();
  private composed = new Map<string, Frozen>();
  /**
   * The still pixels in front of the bulbs, as a layer of their own (world px), drawn once over all
   * the bulbs; painted again where a tree in front of a bulb goes in or out.
   */
  private refill: Tiles | null;
  /** For each still thing in front of some bulb, those bulbs. */
  private coversBulb = new Set<number>();
  private bulbsBehind = new Map<number, Bulb[]>();
  /** All the wire pieces in one picture (each at wireAt): drawn again over a character, one small canvas each was slow. */
  private wires: Frozen | null = null;
  private wireAt = new Map<GarlandPiece, [number, number]>();

  constructor(art: MapArt, W: number, H: number, isTree: (sp: MapSprite) => boolean) {
    const list: Item[] = [];
    art.sprites.forEach((sp, k) => {
      const o = sp.o, im = sp.frames[0];
      const still = !sp.cycle && !o.food && sp.sx === 1 && sp.sy === 1 && hardEdged(im);
      list.push({ y: o.sortY ?? o.y, ord: k, x: o.x0, top: o.y0, w: Math.ceil(Math.max(...sp.frames.map((f) => f.width)) * sp.sx), h: Math.ceil(Math.max(...sp.frames.map((f) => f.height)) * sp.sy), sp, still });
    });
    let ord = art.sprites.length;
    for (const gl of art.garlands)
      for (const piece of garlandPieces(gl))
        list.push({ y: piece.y, ord: ord++, x: piece.mx, top: piece.my, w: piece.wire.width, h: piece.wire.height, piece, still: true });
    list.sort((a, b) => a.y - b.y || a.ord - b.ord);
    this.items.push(...list);
    this.items.forEach((it, i) => {
      if (!it.still) { this.moving.push(i); return; }
      if (it.sp && isTree(it.sp)) this.trees.push(i);
      for (const c of cells([it.x, it.top, it.w, it.h])) {
        let cell = this.grid.get(c);
        if (!cell) this.grid.set(c, (cell = []));
        cell.push(i);
      }
    });
    this.items.forEach((it) => {
      const piece = it.piece;
      if (!piece || piece.i === 0) return;
      // the bulb's square: (bx - ½, by) to (bx + 1½, by + 2) in world px, so 3 × 2 pixels touched,
      // and one more around: its soft edge can bleed a little into the next pixel
      const box: Box = [Math.round(piece.bx) - 2, Math.round(piece.by) - 1, 5, 4];
      const occ = this.query(box, this.after(it.y, it.ord + 0.5), true);
      const refill: [number, number, string][] = [];
      for (let y = box[1]; y < box[1] + box[3]; y++)
        for (let x = box[0]; x < box[0] + box[2]; x++)
          for (let k = occ.length - 1; k >= 0; k--) {
            const c = this.colorAt(this.items[occ[k]], x, y);
            if (c) { refill.push([x, y, c]); break; }
          }
      const b: Bulb = { piece, y: it.y, ord: it.ord + 0.5, box, occ, refill };
      this.bulbOf.set(piece, b);
      for (const c of cells(box)) {
        let cell = this.bulbGrid.get(c);
        if (!cell) this.bulbGrid.set(c, (cell = []));
        cell.push(b);
      }
    });
    let x1 = 0, y1 = 0;
    for (const b of this.bulbOf.values()) {
      for (const j of b.occ) {
        this.coversBulb.add(j);
        let l = this.bulbsBehind.get(j);
        if (!l) this.bulbsBehind.set(j, (l = []));
        l.push(b);
      }
      for (const [x, y] of b.refill) { x1 = Math.max(x1, x + 1); y1 = Math.max(y1, y + 1); }
    }
    const x0 = 0;
    // the wires' picture: rows of pieces, 1 px apart
    let ax = 0, ay = 0, rowH = 0;
    const AW = 1024;
    for (const it of this.items) {
      const p = it.piece;
      if (!p) continue;
      if (ax + p.wire.width > AW) { ax = 0; ay += rowH + 1; rowH = 0; }
      this.wireAt.set(p, [ax, ay]);
      ax += p.wire.width + 1; rowH = Math.max(rowH, p.wire.height);
    }
    if (this.wireAt.size) {
      const c = document.createElement('canvas');
      c.width = AW; c.height = ay + rowH;
      const g = c.getContext('2d')!;
      for (const [p, [x, y]] of this.wireAt) g.drawImage(p.wire, x, y);
      this.wires = new Frozen(c);
    }
    this.layer = new Tiles(W, H, (g, b) => {
      for (const i of this.query(b, 0)) if (!this.out.has(i)) this.stamp(g, this.items[i], this.items[i].x, this.items[i].top);
    });
    this.refill = x1 > x0 ? new Tiles(x1, y1, (g, b) => this.paintRefills(g, b)) : null;
  }

  /** Draws a still thing as it is at (x, y); the wires from their common picture (there are a thousand of them). */
  private stamp(g: CanvasRenderingContext2D, it: Item, x: number, y: number) {
    const at = it.piece && this.wires ? this.wireAt.get(it.piece) : undefined;
    if (at) g.drawImage(this.wires!.canvas, at[0], at[1], it.w, it.h, x, y, it.w, it.h);
    else g.drawImage(this.imageOf(it), x, y);
  }
  private imageOf(it: Item) { return it.piece ? it.piece.wire : it.sp!.frames[0]; }
  /** A still thing's color at world pixel (x, y), or null where it is empty. */
  private colorAt(it: Item, x: number, y: number): string | null {
    if (it.piece) {
      const px = it.piece.px;
      for (let k = 0; k < px.length; k += 2) if (px[k] === x && px[k + 1] === y) return WIRE;
      return null;
    }
    const im = it.sp!.frames[0], lx = x - it.x, ly = y - it.top;
    if (lx < 0 || ly < 0 || lx >= im.width || ly >= im.height) return null;
    const d = pixelsOf(im), i = (ly * im.width + lx) * 4;
    return d[i + 3] ? `rgb(${d[i]},${d[i + 1]},${d[i + 2]})` : null;
  }
  /**
   * Still things whose box overlaps b, in drawing order, from index `from` on. exact: only those with
   * a solid pixel inside b (a tree's box is mostly empty around it); for answers that are kept.
   */
  private query(b: Box, from: number, exact = false): number[] {
    const seen = new Set<number>(), found: number[] = [];
    for (const c of cells(b))
      for (const i of this.grid.get(c) ?? []) if (i >= from && !seen.has(i)) {
        seen.add(i);
        const it = this.items[i];
        if (overlaps(b, [it.x, it.top, it.w, it.h]) && (!exact || this.solidIn(it, b))) found.push(i);
      }
    return found.sort((a, b) => a - b);
  }
  /** Has the thing a solid pixel inside b? */
  private solidIn(it: Item, b: Box): boolean {
    const x0 = Math.max(b[0], it.x), x1 = Math.min(b[0] + b[2], it.x + it.w), y0 = Math.max(b[1], it.top), y1 = Math.min(b[1] + b[3], it.top + it.h);
    if (it.piece) {
      const px = it.piece.px;
      for (let k = 0; k < px.length; k += 2) if (px[k] >= x0 && px[k] < x1 && px[k + 1] >= y0 && px[k + 1] < y1) return true;
      return false;
    }
    const im = it.sp!.frames[0]; // still things: one frame, their own size
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (opaqueAt(im, x - it.x, y - it.top)) return true;
    return false;
  }
  /** The first index drawn after (y, ord). */
  private after(y: number, ord: number): number {
    let lo = 0, hi = this.items.length;
    while (lo < hi) {
      const m = (lo + hi) >> 1, it = this.items[m];
      if (it.y < y || (it.y === y && it.ord <= ord)) lo = m + 1; else hi = m;
    }
    return lo;
  }

  /** Puts a still thing out of the layer (true) or back in (false), repainting only its box. */
  setOut(i: number, out: boolean) {
    if (out === this.out.has(i)) return;
    if (out) this.out.add(i); else this.out.delete(i);
    const it = this.items[i];
    this.layer.repaint([it.x, it.top, it.w, it.h]);
    if (this.coversBulb.has(i)) for (const b of this.bulbsBehind.get(i) ?? []) this.refill?.repaint(b.box);
  }

  /** The still things drawn after (y, ord) that overlap the box (for a character: asked every frame). */
  front(b: Box, y: number, ord: number): number[] { return this.query(b, this.after(y, ord)); }
  /** The same for map thing i (kept: map things don't move). */
  frontOf(i: number): number[] {
    let f = this.fronts.get(i);
    if (!f) {
      const it = this.items[i];
      this.fronts.set(i, (f = this.query([it.x, it.top, it.w, it.h], this.after(it.y, it.ord), true)));
    }
    return f;
  }
  /** Bulbs drawn after (y, ord) inside the box: they go over what is drawn there, so after it. */
  bulbsOver(b: Box, y: number, ord: number): Bulb[] {
    const found = new Set<Bulb>();
    for (const c of cells(b)) for (const bl of this.bulbGrid.get(c) ?? []) if (later(bl, y, ord) && overlaps(b, bl.box)) found.add(bl);
    return [...found];
  }
  /** The same for map thing i (kept). */
  bulbsOverItem(i: number): Bulb[] {
    let f = this.overItem.get(i);
    if (!f) { const it = this.items[i]; this.overItem.set(i, (f = this.bulbsOver([it.x, it.top, it.w, it.h], it.y, it.ord))); }
    return f;
  }

  /**
   * Draws those still things again over the screen, clipped to the box (camera cam, scale px per
   * world px). Ones out of the layer are skipped: they are drawn by themselves, in their place.
   */
  redraw(ctx: CanvasRenderingContext2D, list: number[], b: Box, camX: number, camY: number, scale: number) {
    let started = false;
    for (const i of list) {
      if (this.out.has(i)) continue;
      if (!started) {
        started = true;
        ctx.save();
        ctx.beginPath(); ctx.rect((b[0] - camX) * scale, (b[1] - camY) * scale, b[2] * scale, b[3] * scale); ctx.clip();
      }
      const it = this.items[i], at = it.piece && this.wires ? this.wireAt.get(it.piece) : undefined;
      if (at) ctx.drawImage(this.wires!.image, at[0], at[1], it.w, it.h, (it.x - camX) * scale, (it.top - camY) * scale, it.w * scale, it.h * scale);
      else { const im = this.imageOf(it); ctx.drawImage(im, (it.x - camX) * scale, (it.top - camY) * scale, im.width * scale, im.height * scale); }
    }
    if (started) ctx.restore();
  }

  /**
   * Moving thing i (frame im, opacity a) and the still things in front of it. When it can, as one
   * picture made once per frame of its animation: the frame with those things already on top.
   */
  drawMoving(ctx: CanvasRenderingContext2D, i: number, im: HTMLImageElement, a: number, camX: number, camY: number, scale: number) {
    const it = this.items[i], sp = it.sp!, front = this.frontOf(i);
    const [sx, sy] = [(it.x - camX) * scale, (it.top - camY) * scale];
    if (a === 1 && sp.sx === 1 && sp.sy === 1 && !front.some((j) => this.out.has(j))) {
      const key = `${i}/${sp.frames.indexOf(im)}`;
      let pic = this.composed.get(key);
      if (!pic) {
        const c = document.createElement('canvas');
        c.width = it.w; c.height = it.h;
        const g = c.getContext('2d')!;
        g.imageSmoothingEnabled = false;
        g.drawImage(im, 0, 0);
        for (const j of front) { const f = this.items[j]; this.stamp(g, f, f.x - it.x, f.top - it.top); }
        this.composed.set(key, (pic = new Frozen(c)));
      }
      ctx.drawImage(pic.image, sx, sy, it.w * scale, it.h * scale);
      return;
    }
    if (a < 1) ctx.globalAlpha = a;
    ctx.drawImage(im, sx, sy, im.width * sp.sx * scale, im.height * sp.sy * scale);
    ctx.globalAlpha = 1;
    this.redraw(ctx, front, [it.x, it.top, it.w, it.h], camX, camY, scale);
  }

  /**
   * Bulbs (each at its own brightness and color), then the still pixels in front of them. all: the
   * bulbs not in the list, right after the layer: those pixels go for every bulb at once (a path per
   * color; for a bulb not drawn they are what the layer already shows there). A bulb with something
   * in front out of the layer: those things again, clipped to it.
   */
  drawBulbs(ctx: CanvasRenderingContext2D, bulbs: Bulb[], camX: number, camY: number, scale: number, now: number, view?: [number, number]) {
    const all = !!view, kept = all && this.keepBulbs > 0;
    let last = '';
    if (kept) this.drawKept(ctx, camX, camY, view[0], view[1], scale, now);
    else for (const b of bulbs) {
      const p = b.piece, c = bulbColor(p.i, now);
      if (c !== last) { ctx.fillStyle = c; last = c; }
      ctx.globalAlpha = bulbOn(p.i, now);
      ctx.fillRect((Math.round(p.bx) - camX) * scale - scale / 2, (Math.round(p.by) - camY) * scale, scale * 2, scale * 2);
    }
    ctx.globalAlpha = 1;
    if (view) this.refill?.draw(ctx, camX, camY, view[0], view[1], scale);
    for (const b of bulbs) {
      if (!b.occ.length) continue;
      if (b.occ.some((j) => this.out.has(j))) { this.redraw(ctx, b.occ, b.box, camX, camY, scale); continue; }
      if (all) continue;
      for (const [x, y, c] of b.refill) {
        if (c !== last) { ctx.fillStyle = c; last = c; }
        ctx.fillRect((x - camX) * scale, (y - camY) * scale, scale, scale);
      }
    }
  }
  /**
   * Phones: every bulb of the view in one picture, drawn again only every keepBulbs ms (they twinkle
   * slowly) and moved with the camera meanwhile; hundreds of tiny rectangles a frame are too many.
   */
  keepBulbs = 0;
  private kept = { c: null as HTMLCanvasElement | null, x: 0, y: 0, at: -1e9 };
  private drawKept(ctx: CanvasRenderingContext2D, camX: number, camY: number, vw: number, vh: number, scale: number, now: number) {
    const M = 48, K = this.kept, w = vw + 2 * M, h = vh + 2 * M, c = (K.c ??= document.createElement('canvas'));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; K.at = -1e9; }
    if (now - K.at >= this.keepBulbs || Math.abs(camX - M - K.x) > M || Math.abs(camY - M - K.y) > M) {
      K.x = camX - M; K.y = camY - M; K.at = now;
      const g = c.getContext('2d')!;
      g.globalAlpha = 1;
      g.clearRect(0, 0, w, h);
      for (const { piece: p } of this.bulbOf.values()) {
        const x = Math.round(p.bx) - K.x, y = Math.round(p.by) - K.y;
        if (x < -2 || y < -2 || x > w || y > h) continue;
        g.fillStyle = bulbColor(p.i, now);
        g.globalAlpha = bulbOn(p.i, now);
        g.fillRect(x, y, 2, 2);
      }
    }
    ctx.globalAlpha = 1;
    ctx.drawImage(c, (K.x - camX) * scale, (K.y - camY) * scale, w * scale, h * scale);
  }
  /** The refill layer inside box b: for each bulb with nothing in front out of the layer, those pixels. */
  private paintRefills(g: CanvasRenderingContext2D, b: Box) {
    let last = '';
    for (const bl of this.bulbOf.values()) {
      if (!overlaps(b, bl.box) || bl.occ.some((j) => this.out.has(j))) continue;
      for (const [x, y, c] of bl.refill) {
        if (c !== last) { g.fillStyle = c; last = c; }
        g.fillRect(x, y, 1, 1);
      }
    }
  }
}

const BUILT = new WeakMap<MapArt, Statics>();
/** The map's layer of still things, built the first time it is drawn. */
export function staticsOf(art: MapArt, W: number, H: number, isTree: (sp: MapSprite) => boolean): Statics {
  let s = BUILT.get(art);
  if (!s) BUILT.set(art, (s = new Statics(art, W, H, isTree)));
  return s;
}
