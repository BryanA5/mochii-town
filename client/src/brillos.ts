/**
 * The Christmas tree's lights on phones. Filling every light's pixels each frame (over two hundred
 * shapes) took a phone most of its time near the tree, so here they are one picture, drawn again a few
 * times a second (they twinkle slowly). It is drawn around whoever stands in front of the tree.
 */
import { bulbOn, type Glow } from './mapArt.ts';

const EVERY = 110;
type Cell = { gw: Glow; x: number; y: number; w: number; h: number; ax: number; ay: number };
interface Tree { oy: number; x0: number; y0: number; w: number; h: number; atlas: HTMLCanvasElement; cells: Cell[]; out: HTMLCanvasElement; at: number }
/** A person's box: x0, y0, x1, y1 (the last ones included) and their feet's y. */
export type Front = number[];

const BUILT = new WeakMap<Glow[], Tree[]>();
/** One per tree: each light drawn once into an atlas. */
function treesOf(glows: Glow[]): Tree[] {
  let trees = BUILT.get(glows);
  if (trees) return trees;
  const by = new Map<number, Glow[]>();
  for (const gw of glows) { const l = by.get(gw.oy); if (l) l.push(gw); else by.set(gw.oy, [gw]); }
  trees = [...by].map(([oy, list]) => {
    const AW = 256, cells: Cell[] = [];
    let ax = 0, ay = 0, row = 0;
    for (const gw of list) {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (let k = 0; k < gw.px.length; k += 2) { x0 = Math.min(x0, gw.px[k]); x1 = Math.max(x1, gw.px[k] + 1); y0 = Math.min(y0, gw.px[k + 1]); y1 = Math.max(y1, gw.px[k + 1] + 1); }
      if (x1 <= x0) continue;
      const w = x1 - x0, h = y1 - y0;
      if (ax + w > AW) { ax = 0; ay += row + 1; row = 0; }
      cells.push({ gw, x: x0, y: y0, w, h, ax, ay });
      ax += w + 1; row = Math.max(row, h);
    }
    const atlas = document.createElement('canvas'), g = atlas.getContext('2d')!;
    atlas.width = AW; atlas.height = ay + row + 1;
    for (const c of cells) { g.fillStyle = c.gw.fill; for (let k = 0; k < c.gw.px.length; k += 2) g.fillRect(c.gw.px[k] - c.x + c.ax, c.gw.px[k + 1] - c.y + c.ay, 1, 1); }
    const x0 = Math.min(...cells.map((c) => c.x)), y0 = Math.min(...cells.map((c) => c.y)), out = document.createElement('canvas');
    out.width = Math.max(...cells.map((c) => c.x + c.w)) - x0; out.height = Math.max(...cells.map((c) => c.y + c.h)) - y0;
    return { oy, x0, y0, w: out.width, h: out.height, atlas, cells, out, at: -1e9 };
  });
  BUILT.set(glows, trees);
  return trees;
}

/** The parts of [x0, y0, x1, y1] that none of the boxes cover, as rectangles. */
export function uncovered(x0: number, y0: number, x1: number, y1: number, boxes: readonly (readonly number[])[]): [number, number, number, number][] {
  const b = boxes.filter((q) => q[0] < x1 && q[2] > x0 && q[1] < y1 && q[3] > y0);
  if (!b.length) return [[x0, y0, x1, y1]];
  const ys = [...new Set([y0, y1, ...b.flatMap((q) => [q[1], q[3]])])].filter((y) => y >= y0 && y <= y1).sort((p, q) => p - q);
  const out: [number, number, number, number][] = [];
  for (let i = 0; i + 1 < ys.length; i++) {
    let x = x0;
    for (const q of b.filter((r) => r[1] < ys[i + 1] && r[3] > ys[i]).sort((p, r) => p[0] - r[0])) {
      if (q[0] > x) out.push([x, ys[i], q[0], ys[i + 1]]);
      x = Math.max(x, q[2]);
    }
    if (x < x1) out.push([x, ys[i], x1, ys[i + 1]]);
  }
  return out;
}

export function drawGlows(ctx: CanvasRenderingContext2D, glows: Glow[], front: Front[], camX: number, camY: number, vw: number, vh: number, scale: number, now: number, on: number) {
  for (const t of treesOf(glows)) {
    if (t.x0 > camX + vw || t.x0 + t.w < camX || t.y0 > camY + vh || t.y0 + t.h < camY) continue;
    if (now - t.at >= EVERY) {
      t.at = now;
      const g = t.out.getContext('2d')!;
      g.globalAlpha = 1;
      g.clearRect(0, 0, t.w, t.h);
      for (const c of t.cells) {
        g.globalAlpha = c.gw.star ? 1 : 0.35 + 0.65 * bulbOn(c.gw.i, now);
        g.drawImage(t.atlas, c.ax, c.ay, c.w, c.h, c.x - t.x0, c.y - t.y0, c.w, c.h);
      }
    }
    ctx.globalAlpha = on;
    // world pixels are whole: a box up to b included ends at b + 1
    const boxes = front.filter((f) => f[4] > t.oy).map(([a, b, c, d]) => [Math.ceil(a), Math.ceil(b), Math.floor(c) + 1, Math.floor(d) + 1]);
    for (const [x0, y0, x1, y1] of uncovered(t.x0, t.y0, t.x0 + t.w, t.y0 + t.h, boxes))
      ctx.drawImage(t.out, x0 - t.x0, y0 - t.y0, x1 - x0, y1 - y0, (x0 - camX) * scale, (y0 - camY) * scale, (x1 - x0) * scale, (y1 - y0) * scale);
  }
  ctx.globalAlpha = 1;
}
