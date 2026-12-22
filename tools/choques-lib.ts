// The layer "choques_objetos" of the Tiled maps: one visible rectangle per collision of every object.
// Shared by tools/map-choques.ts (which makes the layer) and tools/map-import.ts (which reads it).
export type Rect = [number, number, number, number];
interface Prop { name: string; type?: string; value: unknown }
export interface ChoqueObject { id: number; gid?: number; name: string; x: number; y: number; width?: number; height?: number; polyline?: unknown; properties?: Prop[] }
const prop = (o: { properties?: Prop[] }, k: string) => o.properties?.find((p) => p.name === k)?.value;

/** Rounded as it is written in the map. */
export const round = (v: number) => Math.round(v * 100) / 100;

/** The layer's rectangles by the id of their object ("objeto"). */
export function groupChoques(list: ChoqueObject[]): Map<number, ChoqueObject[]> {
  const by = new Map<number, ChoqueObject[]>();
  for (const o of list) {
    const id = Number(prop(o, 'objeto'));
    if (!id || !o.width || !o.height) continue;
    by.set(id, [...(by.get(id) ?? []), o]);
  }
  return by;
}

/**
 * An object's rectangles, where the object (now at `at`) is, and whether someone changed them: "hecho" keeps how each
 * was made ("x,y,w,h/how many/object's x,y"); one without it, a different size or place, or a missing one = by hand.
 */
export function readChoques(list: ChoqueObject[], at: [number, number]): { edited: boolean; rects: Rect[] } {
  let edited = false;
  const rects = list.map((o): Rect => {
    const [r, n, p] = String(prop(o, 'hecho') ?? '').split('/').map((s) => s.split(',').map(Number));
    const now: Rect = [o.x, o.y, o.width!, o.height!];
    if (!p) { edited = true; return now; }
    if (n[0] !== list.length || r.some((v, i) => Math.abs(v - now[i]) > 0.02)) edited = true;
    const dx = at[0] - p[0], dy = at[1] - p[1];
    // moved with its object (both dragged together): it is already in its place
    const together = (dx || dy) && Math.abs(now[0] - r[0] - dx) < 0.02 && Math.abs(now[1] - r[1] - dy) < 0.02;
    return together ? now : [now[0] + dx, now[1] + dy, now[2], now[3]];
  });
  return { edited, rects };
}
/** The mark of a rectangle as it is made. */
export const made = (r: Rect, n: number, at: [number, number]) => `${r.map(round).join(',')}/${n}/${at.map(round).join(',')}`;
