/**
 * The world: the Tiled map in assets/mapa/ (imported into map.gen.ts by npm run map:import).
 * Shared by the client (drawing, collisions) and the server (spawn, collisions).
 */
import { MAP_TILE, MAP_COLS, MAP_ROWS, GROUND, GROUND_KINDS, BLOCKS, ICE, SPAWN } from './map.gen.ts';

export const TILE = MAP_TILE;
export const MAP_W = MAP_COLS;
export const MAP_H = MAP_ROWS;
/** World size in pixels. */
export const WORLD_W = MAP_W * TILE;
export const WORLD_H = MAP_H * TILE;
export const SPAWN_POINT = { x: SPAWN[0], y: SPAWN[1] };

/**
 * How close the feet may get to the edges of the map (left/right, top, bottom), so the character
 * never steps off it.
 */
const EDGE = { side: 6, top: 18, bottom: 2 };

/** One byte per world pixel: 1 = the feet cannot stand there. Built once from BLOCKS. */
const mask = new Uint8Array(WORLD_W * WORLD_H);
for (const [x, y, w, h] of BLOCKS) {
  const x0 = Math.max(0, Math.floor(x)), x1 = Math.min(WORLD_W, Math.ceil(x + w));
  const y0 = Math.max(0, Math.floor(y)), y1 = Math.min(WORLD_H, Math.ceil(y + h));
  for (let yy = y0; yy < y1; yy++) mask.fill(1, yy * WORLD_W + x0, yy * WORLD_W + x1);
}

/** One byte per world pixel: 1 = ice (built once from ICE). */
const iceMask = new Uint8Array(WORLD_W * WORLD_H);
for (const [x, y, w, h] of ICE) {
  const x0 = Math.max(0, Math.floor(x)), x1 = Math.min(WORLD_W, Math.ceil(x + w));
  const y0 = Math.max(0, Math.floor(y)), y1 = Math.min(WORLD_H, Math.ceil(y + h));
  for (let yy = y0; yy < y1; yy++) iceMask.fill(1, yy * WORLD_W + x0, yy * WORLD_W + x1);
}
/** Are the feet (x, y) on ice? */
export function isOnIce(px: number, py: number): boolean {
  const x = Math.floor(px), y = Math.floor(py);
  return x >= 0 && y >= 0 && x < WORLD_W && y < WORLD_H && iceMask[y * WORLD_W + x] === 1;
}
/** Plain snow under the feet (not a path, not ice): where you can make a snowball. */
export const onSnow = (px: number, py: number) => groundAt(px, py) === 'nieve';

/** Collision test for the feet, in world pixels: map edges, objects' "choque" and blocked ice. */
export function isBlocked(px: number, py: number): boolean {
  if (px < EDGE.side || py < EDGE.top || px >= WORLD_W - EDGE.side || py >= WORLD_H - EDGE.bottom) return true;
  return mask[Math.floor(py) * WORLD_W + Math.floor(px)] === 1;
}

/** Half the width of the feet: a character takes this much room to each side of its x. */
export const FEET_HALF = 3;
/** Can a character stand here? Its feet (x - FEET_HALF … x + FEET_HALF, at y) must all be free. */
export function feetBlocked(px: number, py: number): boolean {
  return isBlocked(px, py) || isBlocked(px - FEET_HALF, py) || isBlocked(px + FEET_HALF, py);
}

/** What the ground is at a world point ("nieve", "camino", "hielo", "nieve+camino"…), for footsteps. */
export function groundAt(px: number, py: number): string {
  const tx = Math.floor(px / TILE), ty = Math.floor(py / TILE);
  if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return '';
  return GROUND_KINDS[GROUND[ty * MAP_W + tx]] ?? '';
}

/** A free spot near (x, y): itself if free, else the nearest free one on a spiral. */
export function freeSpotNear(x: number, y: number): { x: number; y: number } {
  if (!feetBlocked(x, y)) return { x, y };
  for (let r = 4; r < 400; r += 4)
    for (let a = 0; a < 16; a++) {
      const nx = Math.round(x + Math.cos((a / 16) * Math.PI * 2) * r), ny = Math.round(y + Math.sin((a / 16) * Math.PI * 2) * r);
      if (!feetBlocked(nx, ny)) return { x: nx, y: ny };
    }
  return { x, y };
}
