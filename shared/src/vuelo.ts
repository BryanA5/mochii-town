/**
 * Flying with wings: what can be flown over, how high, and how each pair of wings beats. Shared by the
 * client, the server and tools/map-import.ts (which marks the collisions that also stop whoever flies).
 */
import type { ArtStamp } from './poses.gen.ts';

/** How high (px) over the ground someone flying is drawn, and how long going up or down takes (ms). */
export const FLY_UP = 30, FLY_MS = 420;

/**
 * Low things, and the hill: they can be flown over. Everything else that blocks the way (trees, posts, signs, buildings)
 * stops whoever flies too, so something new and tall is never flown over by mistake.
 */
const LOW = /^(colina-|roca|piedr|arbusto|matorral|matita|planta-hojas|banca$|cerca|tocon|tronco-|canasta|regalo|sandia|plato$|fogata|trineo(-espejo)?$|muneco-nieve|farolito|farol-redondo-(?!colgado))/;
/**
 * Inside, the other way round: furniture is flown over, unless it is as tall as you (a bookcase, the lockers) or a post (a
 * lamp, a coat rack, the baskets, a door's frame). Some are only drawn tall because they are long, seen from above.
 */
const TALL_IN = 76, POST_IN = /lampara|perchero|busto|aro-|marco-|arco-|puerta|cortina|coc-cocina/, LONG_IN = /^rest-(barra|reservado|mesa-reservado)|^rest-piano/;
/** tall: how high (px) its picture is, only for things inside. */
export const canFlyOver = (name: string, tall?: number) => (tall === undefined ? LOW.test(name) : LONG_IN.test(name) || (tall < TALL_IN && !POST_IN.test(name)));

/** Frames of a beat. */
export const BEATS = 8;
/**
 * How wings beat. tip: px their tips go up and down; close: how much they close (1 = not at all: bird, bat; 0.5 = to half,
 * like a butterfly's); ms: a whole beat; up: px higher on the back than standing (so that they never touch the frame's floor).
 */
interface Beat { tip: number; close: number; ms: number; up: number }
const BIRD: Beat = { tip: 13, close: 0.88, ms: 680, up: 2 };
const BEAT_OF: Record<string, Beat> = {
  'alas de angel': BIRD,
  alitas: { tip: 9, close: 0.85, ms: 460, up: 1 },
  'alas de murcielago': { tip: 13, close: 0.8, ms: 600, up: 2 },
  'alas de hada': { tip: 4, close: 0.6, ms: 300, up: 4 },
  'alas de mariposa': { tip: 5, close: 0.62, ms: 640, up: 6 },
  'alas de dragon': { tip: 14, close: 0.84, ms: 860, up: 4 },
};
export const beatOf = (name: string): Beat => BEAT_OF[name] ?? BIRD;
/** The frame of the beat now (seed: nobody beats in step with the others), and how much the body goes up with it (px). */
export function beatNow(name: string, now: number, seed: number): { k: number; bob: number } {
  const { ms } = beatOf(name), t = now + seed * 137, slow = Math.max(ms, 1100);
  // slow wings lift the body at each beat; quick ones keep it floating
  const w = ms > 500 ? t / ms : t / slow;
  return { k: Math.floor((t / ms) * BEATS) % BEATS, bob: Math.round(2 * Math.sin(w * 2 * Math.PI)) };
}

/** Where the wings join the back (px from the middle). */
const ROOT = 4;
/** Rows of the body (from the neck) behind which the wings go on up to the back. */
const BACK = [1, 18];
/**
 * The drawings are empty in the middle, where the body standing straight hides it; leaning in the air, that hole would be
 * seen beside the arm. Here each wing goes on inwards up to the back, in its own color, closed with its outline.
 */
function rooted(st: ArtStamp, up: number, line: string): string[] {
  const rows = st.rows.map((r) => [...r]), mid = -st.ox, W = rows[0].length, y0 = Math.max(0, BACK[0] + up - st.oy), y1 = Math.min(rows.length - 1, BACK[1] + up - st.oy);
  const added: [number, number][] = [];
  for (const side of [-1, 1]) for (let y = y0; y <= y1; y++) {
    const row = rows[y], at = (d: number) => mid + d * side, inW = (d: number) => at(d) >= 0 && at(d) < W;
    let d = 0;
    while (inW(d) && row[at(d)] === '.') d++;
    if (!inW(d) || d > 16) continue;
    // its color next to the edge: past the outline
    let e = d;
    while (inW(e + 1) && e < d + 4 && row[at(e)] === line) e++;
    const fill = row[at(e)] === '.' ? line : row[at(e)];
    for (let i = 1; i < e; i++) { row[at(i)] = fill; added.push([at(i), y]); }
  }
  const empty = (x: number, y: number) => (rows[y]?.[x] ?? '.') === '.';
  const edge = added.filter(([x, y]) => empty(x, y - 1) || empty(x, y + 1) || (x !== mid - 1 && empty(x + 1, y)) || (x !== mid + 1 && empty(x - 1, y)));
  for (const [x, y] of edge) rows[y][x] = line;
  return rows.map((r) => r.join(''));
}
const made = new WeakMap<ArtStamp, ArtStamp[]>();
/**
 * A pair of wings at frame k of its beat, from its only drawing: each column of pixels moves up or down whole (more towards
 * the tip, which lags a little), and the wing narrows as it closes. Whole columns: its lines never break.
 * line: the palette's letter of its outline, put back where a closing wing loses it.
 */
export function beatStamp(st: ArtStamp, name: string, k: number, line: string): ArtStamp {
  let all = made.get(st);
  if (!all) made.set(st, (all = []));
  if (all[k]) return all[k];
  const { tip, close, up } = beatOf(name), ph = (k / BEATS) * 2 * Math.PI, W = st.rows[0].length, H = st.rows.length;
  const reach = Math.max(-st.ox, st.ox + W - 1) - ROOT;
  // half open at the middle of the beat, closed going up
  const shut = 1 - (1 - close) * (0.5 - 0.5 * Math.sin(ph - 0.5));
  const art = rooted(st, up, line), at = (x: number, y: number) => art[y]?.[x - st.ox] ?? '.';
  const room = tip + 4, h = H + room * 2, rows = Array.from({ length: h }, () => new Array<string>(W).fill('.'));
  for (let c = 0; c < W; c++) {
    const X = st.ox + c, side = X < 0 ? -1 : 1, d = Math.abs(X);
    const from = d <= ROOT ? d : Math.round(ROOT + (d - ROOT) / shut), x = from * side;
    if (x < st.ox || x >= st.ox + W) continue;
    const t = Math.max(0, d - ROOT) / (reach * shut), dy = Math.round(tip * (0.72 * t * (Math.sin(ph) - 0.15) + 0.4 * t * t * Math.sin(ph - 0.8)));
    for (let y = 0; y < H; y++) { const ch = at(x, y); if (ch !== '.') rows[y + room + dy][c] = ch; }
  }
  if (shut < 0.99) {
    // the outline lost between two columns
    const on = (x: number, y: number) => (rows[y]?.[x] ?? '.') !== '.', fix: [number, number][] = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < W; x++) if (on(x, y) && rows[y][x] !== line && (!on(x - 1, y) || !on(x + 1, y)) && Math.abs(st.ox + x) > ROOT + 2) fix.push([x, y]);
    for (const [x, y] of fix) rows[y][x] = line;
  }
  return (all[k] = { ...st, oy: st.oy - room - up, rows: rows.map((r) => r.join('')) });
}
