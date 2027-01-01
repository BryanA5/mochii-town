/**
 * The worlds: the Tiled maps in assets/mapa/ (imported into map.gen.ts by npm run map:import): "mapa"
 * (outside) and the interiors. Shared by the client (drawing, collisions) and the server (spawn, collisions).
 */
import { MAP_TILE as TILE, MAPS, type MapObject } from './map.gen.ts';

/** The map everyone starts on. */
export const MAIN_MAP = 'mapa';
export const isMap = (name: unknown): name is string => typeof name === 'string' && Object.hasOwn(MAPS, name);

/**
 * How close the feet may get to the edges of the map (left/right, top, bottom), so the character
 * never steps off it.
 */
const EDGE = { side: 6, top: 18, bottom: 2 };

/** Half the room a character takes to each side of its x: the body's, so it does not cover what is beside it. */
export const FEET_HALF = 8;
const FEET = [-FEET_HALF, -FEET_HALF / 2, 0, FEET_HALF / 2, FEET_HALF];

type Rect = [x: number, y: number, w: number, h: number];
/** A way to another map: stepping on rect puts you on `mapa` at (x, y), looking up or down. */
export interface Door { rect: Rect; mapa: string; x: number; y: number; look: 'up' | 'down' }

function build(name: string) {
  const m = MAPS[name];
  const w = m.cols * TILE, h = m.rows * TILE;
  /** One byte per world pixel: 1 = inside one of the rectangles. */
  const maskOf = (rects: Rect[]) => {
    const mask = new Uint8Array(w * h);
    for (const [x, y, rw, rh] of rects) {
      const x0 = Math.max(0, Math.floor(x)), x1 = Math.min(w, Math.ceil(x + rw));
      const y0 = Math.max(0, Math.floor(y)), y1 = Math.min(h, Math.ceil(y + rh));
      if (x1 > x0) for (let yy = y0; yy < y1; yy++) mask.fill(1, yy * w + x0, yy * w + x1);
    }
    return mask;
  };
  const blocked = maskOf(m.blocks), ice = maskOf(m.ice);
  const isBlocked = (px: number, py: number): boolean => {
    if (px < EDGE.side || py < EDGE.top || px >= w - EDGE.side || py >= h - EDGE.bottom) return true;
    return blocked[Math.floor(py) * w + Math.floor(px)] === 1;
  };
  /** Can a character NOT stand here? Its feet (x - FEET_HALF … x + FEET_HALF, at y) must all be free. */
  const feetBlocked = (px: number, py: number) => FEET.some((d) => isBlocked(px + d, py));
  /** Are the feet (x, y) on ice? */
  const isOnIce = (px: number, py: number): boolean => {
    const x = Math.floor(px), y = Math.floor(py);
    return x >= 0 && y >= 0 && x < w && y < h && ice[y * w + x] === 1;
  };
  /** What the ground is at a world point ("nieve", "camino", "hielo", "nieve+camino", "madera"…), for footsteps. */
  const groundAt = (px: number, py: number): string => {
    const tx = Math.floor(px / TILE), ty = Math.floor(py / TILE);
    if (tx < 0 || ty < 0 || tx >= m.cols || ty >= m.rows) return '';
    return m.kinds[m.ground[ty * m.cols + tx]] ?? '';
  };
  /** Plain snow under the feet (not a path, not ice): where you can make a snowball. */
  const onSnow = (px: number, py: number) => groundAt(px, py) === 'nieve';
  /** The stool (tile property "asiento") you would sit on from here, if any. */
  const seatsOf = (o: MapObject): [x: number, y: number, up: number][] => o.asientos ?? (o.asiento ? [[o.x, o.y, o.asiento]] : []);
  const seatNear = (px: number, py: number): { x: number; y: number } | null => {
    let best: { x: number; y: number } | null = null, d = 1e9;
    for (const o of m.objects) {
      // a bench has several places, each at its own height
      for (const [x, y] of seatsOf(o)) {
        if (Math.abs(x - px) > 24 || py < y - 22 || py > y + 18 || feetBlocked(Math.round(x), Math.round(y))) continue;
        const k = Math.hypot(x - px, y - py);
        if (k < d) { d = k; best = { x, y }; }
      }
    }
    return best;
  };
  /** How high (px) someone sitting exactly here is: on a stool, its seat; else 0. */
  const seatLift = (px: number, py: number): number => {
    for (const o of m.objects) for (const [x, y, up] of seatsOf(o)) if (Math.abs(Math.round(x) - px) <= 1 && Math.abs(Math.round(y) - py) <= 1) return up;
    return 0;
  };
  /** A free spot near (x, y): itself if free, else the nearest free one on a spiral. */
  const freeSpotNear = (x: number, y: number): { x: number; y: number } => {
    if (!feetBlocked(x, y)) return { x, y };
    for (let r = 4; r < 400; r += 4)
      for (let a = 0; a < 16; a++) {
        const nx = Math.round(x + Math.cos((a / 16) * Math.PI * 2) * r), ny = Math.round(y + Math.sin((a / 16) * Math.PI * 2) * r);
        if (!feetBlocked(nx, ny)) return { x: nx, y: ny };
      }
    return { x, y };
  };

  // its doors: objects with one (to that map's spawn) and exits (to the front of that map's door)
  const doors: Door[] = [];
  for (const o of m.objects) {
    const to = o.door && o.destino && isMap(o.destino) ? MAPS[o.destino] : null;
    // looking into the room: down, where its way out is behind you (a door in the back wall)
    if (to) doors.push({ rect: o.door!, mapa: o.destino!, x: to.spawn[0], y: to.spawn[1], look: to.exits.some((e) => e.rect[1] + e.rect[3] < to.spawn[1]) ? 'down' : 'up' });
  }
  for (const e of m.exits) {
    const o: MapObject | undefined = isMap(e.destino) ? MAPS[e.destino].objects.find((k) => k.door && k.name === e.puerta) : undefined;
    if (o) doors.push({ rect: e.rect, mapa: e.destino, x: Math.round(o.door![0] + o.door![2] / 2), y: o.y + 14, look: 'down' });
  }
  /** The door under the feet (margin: px around it). */
  const doorAt = (px: number, py: number, margin = 0) => doors.find(({ rect: [x, y, rw, rh] }) =>
    px >= x - margin && px <= x + rw + margin && py >= y - margin && py <= y + rh + margin) ?? null;

  return { name, map: m, w, h, spawn: { x: m.spawn[0], y: m.spawn[1] }, objects: m.objects, feetBlocked, isOnIce, groundAt, onSnow, seatNear, seatLift, freeSpotNear, doors, doorAt };
}
export type World = ReturnType<typeof build>;

const worlds = new Map<string, World>();
/** A map's size, collisions and doors (built on first use). */
export function worldOf(name: string): World {
  let w = worlds.get(name);
  if (!w) { w = build(name); worlds.set(name, w); }
  return w;
}
/** The outside map's, for the map tools. */
export const { feetBlocked, groundAt } = worldOf(MAIN_MAP);
