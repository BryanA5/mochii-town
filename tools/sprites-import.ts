// PNG sprites (assets/sprites) -> shared/src/poses.gen.ts.   npm run sprites:import
//
// cuerpo/parado.png      base model: its head (with eyes) is pasted on every pose, wherever the
//                        head is in that pose (the head ends where the neck starts)
// cuerpo/caminar-N.png   walk cycle frames, played in order (as many as there are)
// cuerpo/sentarse-1..3   sit sequence, cuerpo/acostarse-1..2 lie sequence
// peinados/N-nombre.png  hairstyles, aligned with parado.png (hair only, or drawn over the body)
// cejas/N-nombre.png, bocas/N-nombre.png   face layers, aligned with parado.png
// cuerpo/partes/<pose>.png  the artist's part map of each pose (not read as a pose)
// ropa/torso|piernas/N-nombre/<pose>.png, ropa/cabeza|cuello/N-nombre.png   clothes and accessories
//
// Body part tags (arm, leg, torso...) are computed: kept where the pixels did not change, otherwise
// grown from the previous version of the pose (or from parado for new walk frames), then set by
// the part map (applyParts). A pose without a map gets its arms measured instead (fixArms).
import { readdirSync, writeFileSync, existsSync, statSync, readFileSync } from 'node:fs';
import { BODY_DIR, PARTS_DIR, PART_COLORS, BOTTOM_ART_DIR, HEAD_ART_DIR, NECK_ART_DIR, HORN_ART_DIR, EAR_ART_DIR, SOCK_ART_DIR, SHOE_ART_DIR, FACE_ART_DIR, GLASSES_ART_DIR, PIGTAIL_DIRS, HAIR_PART_DIRS, TAIL_ART_DIR, PHONE_ART_DIR, HOOD_ART_DIR, CAPE_ART_DIR, WING_ART_DIR, INSTRUMENT_DIRS, HAIR_DIR, HAIR_BACK_DIR, TOP_ART_DIR, BROW_DIR, MOUTH_DIR, EYE_DIR, PUPIL_DIR, PUPIL_NAMES, GEN_FILE, FRAME, FIXED_POSES, FOREARM_COLORS, BODY_PAL, HAIR_PAL, FACE_CHARS, readGrid, readPixels, readWide, toPalette, walkFile } from './sprites-lib.ts';
import { POSE_BITMAPS } from '../shared/src/poses.gen.ts';
import { encodePng } from './png.ts';
import { autoGarment, anchor, looseness, type GarmentConfig, type Part, type Parts, type Pixels, type PoseBody } from './ropa-auto.ts';

type G = string[][];
const ANCHOR_Y = 73;
const grid = (rows: string[]): G => rows.map((r) => [...r]);
const warn: string[] = [];

function load(file: string, pal: Record<string, string>) {
  const url = new URL(file + '.png', BODY_DIR);
  if (!existsSync(url)) throw new Error(`falta assets/sprites/cuerpo/${file}.png`);
  const g = readGrid(url, pal);
  if (g.inexact) warn.push(`${file}.png: ${g.inexact} píxeles con colores fuera de la paleta (se usó el más parecido)`);
  const rows = grid(g.rows);
  // a pixel with nothing around it is a leftover of the drawing
  rows.forEach((r, y) => r.forEach((c, x) => {
    if (c === '.') return;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && (rows[y + dy]?.[x + dx] ?? '.') !== '.') return;
    r[x] = '.';
    warn.push(`${file}.png: píxel suelto en ${x},${y} (se ignora)`);
  }));
  return rows;
}

// ---------------------------------------------------------------- old data (tags to inherit)
interface Old { rows: G; tags: G }
const old: Record<string, Old> = {};
for (const [name, bm] of Object.entries(POSE_BITMAPS) as [string, { ox: number; oy: number; rows: string[]; tags: string[] }][]) {
  const rows: G = Array.from({ length: FRAME }, () => Array(FRAME).fill('.'));
  const tags: G = Array.from({ length: FRAME }, () => Array(FRAME).fill('.'));
  bm.rows.forEach((r, y) => [...r].forEach((ch, x) => { rows[bm.oy + y][bm.ox + x] = ch; tags[bm.oy + y][bm.ox + x] = bm.tags[y][x]; }));
  old[name] = { rows, tags };
}

// ---------------------------------------------------------------- stand: head template + eyes
const stand = load('parado', BODY_PAL);
const NB = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/**
 * The head of a figure: from its top row down to the neck, the first row (below the widest one)
 * where the figure narrows to 40% of the head's width. Widths count only the run of pixels under
 * the head's center, so arms or knees beside the head do not matter.
 */
function headBounds(g: G) {
  let top = -1;
  for (let y = 0; y < FRAME && top < 0; y++) if (g[y].some((c) => c !== '.')) top = y;
  if (top < 0) throw new Error('sprite vacío');
  const run = (y: number, cx: number) => {
    if (g[y][cx] === '.') return null;
    let a = cx, b = cx;
    while (a > 0 && g[y][a - 1] !== '.') a--;
    while (b < FRAME - 1 && g[y][b + 1] !== '.') b++;
    return [a, b];
  };
  const xs = g[top].map((c, x) => (c !== '.' ? x : -1)).filter((x) => x >= 0);
  let cx = Math.round((xs[0] + xs[xs.length - 1]) / 2);
  let maxW = 0, maxY = top;
  for (let y = top; y < FRAME; y++) {
    const r = run(y, cx);
    if (!r) break;
    const w = r[1] - r[0] + 1;
    if (w > maxW) { maxW = w; maxY = y; }
    else if (y > maxY && w <= 0.4 * maxW) return { top, neck: y, neckX: (r[0] + r[1]) / 2 };
    cx = Math.round((r[0] + r[1]) / 2);
  }
  throw new Error('no encuentro el cuello (donde termina la cabeza)');
}

const SB = headBounds(stand);
const HY = SB.top, HH = SB.neck - SB.top;
let left = FRAME, right = -1;
for (let y = HY; y < HY + HH; y++) stand[y].forEach((c, x) => { if (c !== '.') { left = Math.min(left, x); right = Math.max(right, x); } });
const HX = left, HW = right - left + 1;
/** Neck center relative to the head's left edge: places the head on poses drawn with another head. */
const NECK_X = SB.neckX - HX;
const rawHead = Array.from({ length: HH }, (_, ly) => stand[HY + ly].slice(HX, HX + HW));

const facePts: [number, number, string][] = [];
for (let y = HY; y < HY + HH; y++) for (let x = HX; x <= right; x++) if (FACE_CHARS.includes(stand[y][x])) facePts.push([x, y, stand[y][x]]);
const isEyeCh = (ch: string) => 'kwIJxg'.includes(ch);
const eyePts = facePts.filter((p) => isEyeCh(p[2]));
// parado's own eyes (if it has them) are taken off the base head: the eyes are layers (assets/sprites/ojos)
const eyeTop = eyePts.length ? Math.min(...eyePts.map((p) => p[1])) : HY + HH, eyeBottom = eyePts.length ? Math.max(...eyePts.map((p) => p[1])) : HY - 1;
const eyes: [number, number, string][] = [...eyePts];
const isEye = (x: number, y: number) => eyes.some((e) => e[0] === x && e[1] === y);
let nose: [number, number] | null = null;
for (const [x, y, ch] of facePts) {
  if (isEyeCh(ch)) continue;
  if (ch === 'c' && y >= eyeTop && y <= eyeBottom) eyes.push([x, y, ch]);
  else if (ch === 'm' && y > eyeBottom && !nose) nose = [x, y];
  else if (y < eyeTop) warn.push(`parado.png: cejas en el modelo base (${x},${y}): se quitan, van en assets/sprites/cejas`);
}
// the eyelid shading around the eyes belongs to the eyes (it changes with the eye style): shade
// touching an eye pixel, and shade connected to it in the eye rows (not the head's own edge shade)
{
  const touchesOutline = (x: number, y: number) => NB.some(([dx, dy]) => stand[y + dy]?.[x + dx] === 'o');
  let grew = true;
  while (grew) {
    grew = false;
    for (let y = eyeTop - 1; y <= eyeBottom; y++)
      for (let x = HX; x <= right; x++) {
        if (stand[y][x] !== 's' || isEye(x, y)) continue;
        const next = NB.some(([dx, dy]) => isEye(x + dx, y + dy));
        const direct = NB.some(([dx, dy]) => isEyeCh(stand[y + dy]?.[x + dx] ?? '.'));
        if (direct || (next && !touchesOutline(x, y))) { eyes.push([x, y, 's']); grew = true; }
      }
  }
}

const headRows: string[] = [];
for (let y = HY; y < HY + HH; y++) {
  let s = '';
  for (let x = HX; x <= right; x++) {
    let ch = stand[y][x];
    if (FACE_CHARS.includes(ch) || isEye(x, y)) {
      // a face pixel on the head's edge stands for the outline there
      const edge = NB.some(([dx, dy]) => (stand[y + dy]?.[x + dx] ?? '.') === '.');
      ch = edge ? 'o' : 'b';
    }
    s += ch;
  }
  headRows.push(s);
}
const box = (pts: [number, number, string][]) => {
  const x0 = Math.min(...pts.map((p) => p[0])), x1 = Math.max(...pts.map((p) => p[0]));
  const y0 = Math.min(...pts.map((p) => p[1])), y1 = Math.max(...pts.map((p) => p[1]));
  return { x0, x1, y0, y1 };
};
const stamp = (pts: [number, number, string][]) => {
  const { x0, x1, y0, y1 } = box(pts);
  const rows = Array.from({ length: y1 - y0 + 1 }, () => Array(x1 - x0 + 1).fill('.'));
  for (const [x, y, ch] of pts) rows[y - y0][x - x0] = ch;
  return { x: x0 - HX, y: y0 - HY, rows: rows.map((r) => r.join('')) };
};
const NOSE = nose ? [nose[0] - HX, nose[1] - HY] : null;
const midX = HX + HW / 2;

/**
 * Head position in a pose. First, where parado's head appears pixel for pixel (walk frames drawn
 * with the same head, moved by the bob). Otherwise (a pose drawn with another head), parado's head
 * goes on that pose's neck: its bottom just above the neck, centered on it.
 */
function findHead(g: G): { hx: number; hy: number; exact: boolean; neck: number } {
  let total = 0;
  rawHead.forEach((r) => r.forEach((c) => { if (c !== '.') total++; }));
  let best = { hx: HX, hy: HY, n: -1 };
  for (let hy = 0; hy <= FRAME - HH; hy++)
    for (let hx = 0; hx <= FRAME - HW; hx++) {
      let n = 0;
      for (let ly = 0; ly < HH && n + (HH - ly) * HW > best.n; ly++)
        for (let lx = 0; lx < HW; lx++) { const c = rawHead[ly][lx]; if (c !== '.' && g[hy + ly][hx + lx] === c) n++; }
      if (n > best.n) best = { hx, hy, n };
    }
  if (best.n >= total * 0.97) return { hx: best.hx, hy: best.hy, exact: true, neck: best.hy + HH };
  const b = headBounds(g);
  return { hx: Math.round(b.neckX - NECK_X), hy: b.neck - HH, exact: false, neck: b.neck };
}

// ---------------------------------------------------------------- tags
function label(rows: G, hx: number, hy: number, neck: number, prev: Old | undefined, isWalk: boolean, parts?: Parts, upright = isWalk, seed?: Old): G {
  /** The parts: from the artist's map (cuerpo/partes/) when there is one, else measured (fixArms). */
  const finish = (t: G) => {
    if (parts) applyParts(rows, t, parts); else fixArms(rows, t);
    if (isWalk) walkLegs(rows, t);
    return splitBody(rows, t, upright);
  };
  const tags: G = rows.map((r) => r.map(() => '.'));
  // the pose's own head (everything above its neck) gives way to parado's head
  // (a hand raised beside it stays: the part map says it is one)
  const raised = (y: number, x: number) => ['L', 'R', 'HL', 'HR'].includes(parts?.get(y + ',' + x) ?? '');
  for (let y = 0; y < neck; y++) for (let x = 0; x < FRAME; x++) if (!raised(y, x)) rows[y][x] = '.';
  // the head template replaces the head (faces are stamped by the game)
  for (let ly = 0; ly < HH; ly++)
    for (let lx = 0; lx < HW; lx++)
      if (headRows[ly][lx] !== '.') { rows[hy + ly][hx + lx] = headRows[ly][lx]; tags[hy + ly][hx + lx] = 'h'; }
  // face colors outside the head: white is the shorts, the rest is skin
  for (let y = 0; y < FRAME; y++) for (let x = 0; x < FRAME; x++) if (tags[y][x] !== 'h' && FACE_CHARS.includes(rows[y][x])) rows[y][x] = rows[y][x] === 'w' ? 'W' : 'b';
  // the pose's previous version is the reference if its shape (with the new head) barely changed
  const ref = prev && sameShape(rows, prev.rows) ? prev : undefined;
  const same = ref && rows.every((r, y) => r.every((c, x) => c === ref.rows[y][x]));
  if (ref && same) return finish(ref.tags.map((r) => [...r]));
  // seeds: pixels of each part in the reference that are still body here (from another pose,
  // only its inner pixels, so a part does not leak across an outline that moved)
  // a new pose drawn from another one (comer-1 from parado...) grows from that pose's tags
  const src = ref ?? seed ?? standRef ?? old.stand;
  const dist = rows.map((r) => r.map(() => Infinity));
  const heap: [number, number, number, string][] = [];
  for (let y = 0; y < FRAME; y++)
    for (let x = 0; x < FRAME; x++) {
      const t = src.tags[y][x];
      if (t === '.' || t === 'h' || rows[y][x] === '.' || tags[y][x] === 'h') continue;
      if (!ref && NB.some(([dx, dy]) => src.tags[y + dy]?.[x + dx] !== t)) continue;
      dist[y][x] = 0; heap.push([0, y, x, t]);
    }
  if (!heap.length) throw new Error('no pude reconocer las partes del cuerpo');
  // geodesic growth: crossing an outline is expensive, so parts stop at their own outlines
  heap.sort((a, b) => a[0] - b[0]);
  while (heap.length) {
    const [d, y, x, t] = heap.shift()!;
    if (tags[y][x] !== '.') continue;
    tags[y][x] = t;
    for (const [dx, dy] of NB) {
      const ny = y + dy, nx = x + dx;
      if (ny < 0 || nx < 0 || ny >= FRAME || nx >= FRAME || rows[ny][nx] === '.' || tags[ny][nx] !== '.') continue;
      const nd = d + (rows[ny][nx] === 'o' ? 6 : 1) + (rows[y][x] === 'o' ? 2 : 0);
      if (nd < dist[ny][nx]) {
        dist[ny][nx] = nd;
        let i = heap.length; while (i > 0 && heap[i - 1][0] > nd) i--;
        heap.splice(i, 0, [nd, ny, nx, t]);
      }
    }
  }
  // pixels cut off from everything: nearest part
  for (let y = 0; y < FRAME; y++)
    for (let x = 0; x < FRAME; x++) {
      if (rows[y][x] === '.' || tags[y][x] !== '.') continue;
      let bd = Infinity, bt = 't';
      for (let yy = 0; yy < FRAME; yy++) for (let xx = 0; xx < FRAME; xx++) {
        const t = tags[yy][xx], d = (yy - y) ** 2 + (xx - x) ** 2;
        if (t !== '.' && t !== 'h' && d < bd) { bd = d; bt = t; }
      }
      tags[y][x] = bt;
    }
  return finish(tags);
}

/**
 * The artist's part map decides which part each pixel is (torso and neck, each arm, each hand,
 * legs and hips). Hands are exactly the map's hands; the elbow is 4 rows above the hand (the
 * forearm), the rest of the arm is upper arm. Neck / torso and hips / legs keep the split computed
 * before (the map does not draw it), moved to the nearest pixel of the right part where needed.
 */
function applyParts(rows: G, tags: G, parts: Parts): void {
  const GROUP: Record<Part, string> = { T: 'nt', L: 'ab', R: 'AB', HL: 'c', HR: 'C', G: 'plkfLKF', X: '' };
  const part = (y: number, x: number) => parts.get(y + ',' + x);
  const body = (y: number, x: number) => y >= 0 && x >= 0 && y < FRAME && x < FRAME && rows[y][x] !== '.' && tags[y][x] !== 'h';
  // arms: hand from the map, forearm the 4 rows above it
  for (const [arm, hand, up, low, hd] of [['L', 'HL', 'a', 'b', 'c'], ['R', 'HR', 'A', 'B', 'C']] as const) {
    let handTop = Infinity, bottom = -1, top = Infinity;
    for (const [k, v] of parts) { const y = +k.split(',')[0]; if (v === hand) handTop = Math.min(handTop, y); if (v === arm) { bottom = Math.max(bottom, y); top = Math.min(top, y); } }
    // the elbow halfway between the shoulder and the hand (at least 4 rows of forearm)
    const end = handTop < Infinity ? handTop : bottom + 1;
    const elbow = Math.min(end - 4, Math.round((top + end) / 2));
    // a forearm painted in the map wins (a hand raised to the face has its elbow below it)
    const fa = FOREARMS.get(parts);
    const painted = !!fa && [...fa].some((k) => parts.get(k) === arm);
    for (let y = 0; y < FRAME; y++) for (let x = 0; x < FRAME; x++) {
      if (!body(y, x)) continue;
      const v = part(y, x);
      if (v === hand) tags[y][x] = hd;
      else if (v === arm) tags[y][x] = painted ? (fa!.has(y + ',' + x) ? low : up) : y >= elbow ? low : up;
    }
  }
  // the other parts keep their computed sub-part when it belongs to the part; else the nearest one
  const pending: [number, number][] = [];
  for (let y = 0; y < FRAME; y++) for (let x = 0; x < FRAME; x++) {
    if (!body(y, x)) continue;
    const v = part(y, x);
    if (!v || v === 'L' || v === 'R' || v === 'HL' || v === 'HR') continue;
    if (!GROUP[v].includes(tags[y][x])) { tags[y][x] = '?'; pending.push([y, x]); }
  }
  for (let grew = true; grew && pending.length;) {
    grew = false;
    for (const [y, x] of pending) {
      if (tags[y][x] !== '?') continue;
      const v = part(y, x)!;
      for (const [dx, dy] of NB) {
        const t = tags[y + dy]?.[x + dx];
        if (t && t !== '?' && part(y + dy, x + dx) === v && GROUP[v].includes(t)) { tags[y][x] = t; grew = true; break; }
      }
    }
  }
  for (const [y, x] of pending) if (tags[y][x] === '?') tags[y][x] = GROUP[part(y, x)!][part(y, x) === 'T' ? 1 : 0] ?? 't';
}

/**
 * Each arm, measured on the drawing instead of grown: its skin is what lies inside its own
 * outline, so the arm ends at the inner outline line between arm and torso (that line belongs to
 * the arm, which is drawn in front). Found row by row from the middle of the upper arm, going up
 * until the skin opens into the shoulder and down to the hand. Above that, the shoulder keeps
 * its old tag up to the line's top column. Hand = the arm's bottom 3 rows; upper arm / forearm
 * split where the old tags put the elbow. Pixels that stop being arm take the nearest other part.
 */
function fixArms(rows: G, tags: G): G {
  const body = (y: number, x: number) => y >= 0 && x >= 0 && y < FRAME && x < FRAME && rows[y][x] !== '.' && tags[y][x] !== 'h';
  const skin = (y: number, x: number) => body(y, x) && rows[y][x] !== 'o';
  const freed: [number, number][] = [];
  for (const grp of ['abc', 'ABC']) {
    const isArm = (t: string) => grp.includes(t);
    const outward = grp === 'abc' ? -1 : 1; // the arm's outer side: left arm to the left
    const upRows: number[] = [];
    tags.forEach((r, y) => { if (r.some((t) => t === grp[0])) upRows.push(y); });
    if (!upRows.length) continue;
    // seed: the skin just inside the outer outline, in a row of the old upper arm (nearest its
    // middle) where that skin ends at the inner line with more body behind it
    const seedIn = (y: number) => {
      const xs = tags[y].map((t, x) => (isArm(t) ? x : -1)).filter((x) => x >= 0);
      let x = outward < 0 ? Math.min(...xs) : Math.max(...xs);
      while (body(y, x + outward)) x += outward;
      while (body(y, x) && !skin(y, x)) x -= outward;
      if (!skin(y, x)) return -1;
      let e = x, n = 0;
      while (skin(y, e - outward)) { e -= outward; n++; }
      return n < 6 && rows[y][e - outward] === 'o' && body(y, e - 2 * outward) ? x : -1;
    };
    const mid = upRows[Math.floor(upRows.length / 2)];
    const cand = upRows.filter((y) => seedIn(y) >= 0).sort((p, q) => Math.abs(p - mid) - Math.abs(q - mid));
    if (!cand.length) continue; // no clear inner line: the old tags stay
    const sy = cand[0], sx = seedIn(sy);
    // the skin run of a row that touches the arm's skin in the row before
    const runsTouching = (y: number, prev: Set<number>, slant = false): Set<number> => {
      const out = new Set<number>();
      for (let x = 0; x < FRAME; x++) {
        if (!skin(y, x) || out.has(x) || !prev.has(slant ? x - outward : x)) continue;
        let a = x, b = x;
        while (skin(y, a - 1)) a--;
        while (skin(y, b + 1)) b++;
        for (let i = a; i <= b; i++) out.add(i);
      }
      // a thin arm drawn on a slant steps one pixel outward per row (never inward: that is the torso)
      return out.size || slant ? out : runsTouching(y, prev, true);
    };
    const arm = new Map<number, Set<number>>(); // skin columns by row
    let a = sx, b = sx;
    while (skin(sy, a - 1)) a--;
    while (skin(sy, b + 1)) b++;
    const seedRun = new Set<number>(); for (let i = a; i <= b; i++) seedRun.add(i);
    arm.set(sy, seedRun);
    let shoulderTop = sy;
    for (const dir of [-1, 1]) {
      let prev = seedRun;
      for (let y = sy + dir; y >= 0 && y < FRAME; y += dir) {
        const cur = runsTouching(y, prev);
        // the skin opens into the shoulder / torso (or meets another part): the arm stops here
        if (!cur.size || cur.size > prev.size + 2 || cur.size > 8) break;
        arm.set(y, cur); prev = cur;
        if (dir < 0) shoulderTop = y;
      }
    }
    // the arm = its skin + the outline around it (corners included)
    const mine = new Set<string>();
    for (const [y, cols] of arm) for (const x of cols) mine.add(y + ',' + x);
    const outline: [number, number][] = [];
    for (const [y, cols] of arm) for (const x of cols)
      for (const [dx, dy] of NB) { const ny = y + dy, nx = x + dx; if (body(ny, nx) && rows[ny][nx] === 'o' && !mine.has(ny + ',' + nx)) { mine.add(ny + ',' + nx); outline.push([ny, nx]); } }
    for (let y = 0; y < FRAME; y++) for (let x = 0; x < FRAME; x++) {
      if (!body(y, x) || rows[y][x] !== 'o' || mine.has(y + ',' + x)) continue;
      const n = NB.filter(([dx, dy]) => mine.has(y + dy + ',' + (x + dx))).length;
      const other = NB.some(([dx, dy]) => skin(y + dy, x + dx) && !mine.has(y + dy + ',' + (x + dx)));
      if (n >= 2 && !other) mine.add(y + ',' + x);
    }
    // bits of the arm's outline that only touch the arm (dangling corners) stay arm
    for (let grew = true; grew;) {
      grew = false;
      for (let y = 0; y < FRAME; y++) for (let x = 0; x < FRAME; x++) {
        if (!isArm(tags[y][x]) || rows[y][x] !== 'o' || mine.has(y + ',' + x)) continue;
        const nbs = NB.map(([dx, dy]) => [y + dy, x + dx]).filter(([ny, nx]) => body(ny, nx));
        if (nbs.some(([ny, nx]) => mine.has(ny + ',' + nx)) && nbs.every(([ny, nx]) => mine.has(ny + ',' + nx) || (isArm(tags[ny][nx]) && rows[ny][nx] === 'o'))) { mine.add(y + ',' + x); grew = true; }
      }
    }
    // the shoulder above the line: old arm pixels up to the line's top column
    const topCols = [...mine].map((k) => k.split(',').map(Number)).filter(([y]) => y === shoulderTop).map(([, x]) => x);
    const lineCol = outward < 0 ? Math.max(...topCols) : Math.min(...topCols);
    for (let y = 0; y < shoulderTop; y++) for (let x = 0; x < FRAME; x++)
      if (isArm(tags[y][x]) && body(y, x) && (x - lineCol) * outward >= 0) mine.add(y + ',' + x);
    // hand = bottom 3 rows; elbow where the old tags start the forearm
    const pts = [...mine].map((k) => k.split(',').map(Number) as [number, number]);
    const top = Math.min(...pts.map((p) => p[0])), bot = Math.max(...pts.map((p) => p[0]));
    // an arm hidden behind the legs (sitting, lying) has no hand: its old tags had none
    const hasHand = [...tags.entries()].some(([, r]) => r.includes(grp[2]));
    const handTop = hasHand ? bot - 2 : FRAME;
    let elbow = FRAME;
    for (const [y, x] of pts) if (tags[y][x] === grp[1] && y < handTop) elbow = Math.min(elbow, y);
    if (elbow === FRAME && hasHand) elbow = top + Math.round((handTop - top) * 0.6);
    for (let y = 0; y < FRAME; y++) for (let x = 0; x < FRAME; x++)
      if (isArm(tags[y][x]) && !mine.has(y + ',' + x)) { tags[y][x] = '.'; freed.push([y, x]); }
    for (const [y, x] of pts) tags[y][x] = y >= handTop ? grp[2] : y >= elbow ? grp[1] : grp[0];
  }
  // pixels that stopped being arm: the nearest other part (crossing outlines costs more)
  const dist = rows.map((r) => r.map(() => Infinity));
  const heap: [number, number, number, string][] = [];
  for (const [y, x] of freed) for (const [dx, dy] of NB) {
    const t = tags[y + dy]?.[x + dx];
    if (t && t !== '.' && t !== 'h' && !'abcABC'.includes(t)) { const d = rows[y][x] === 'o' ? 6 : 1; if (d < dist[y][x]) { dist[y][x] = d; heap.push([d, y, x, t]); } }
  }
  heap.sort((p, q) => p[0] - q[0]);
  while (heap.length) {
    const [d, y, x, t] = heap.shift()!;
    if (tags[y][x] !== '.') continue;
    tags[y][x] = t;
    for (const [dx, dy] of NB) {
      const ny = y + dy, nx = x + dx;
      if (!body(ny, nx) || tags[ny][nx] !== '.') continue;
      const nd = d + (rows[ny][nx] === 'o' ? 6 : 1);
      if (nd < dist[ny][nx]) { dist[ny][nx] = nd; let i = heap.length; while (i > 0 && heap[i - 1][0] > nd) i--; heap.splice(i, 0, [nd, ny, nx, t]); }
    }
  }
  for (const [y, x] of freed) if (tags[y][x] === '.') tags[y][x] = 't';
  return tags;
}

/** Walk frames: each leg is one side, then split into thigh / lower leg / foot by height. */
function walkLegs(rows: G, tags: G): G {
  // each leg (the skin inside its own outline) is one side: left or right, by majority
  const isLeg = (y: number, x: number) => 'lkfLKF'.includes(tags[y]?.[x] ?? '.');
  const seen = rows.map((r) => r.map(() => false));
  for (let y = 0; y < FRAME; y++)
    for (let x = 0; x < FRAME; x++) {
      if (seen[y][x] || !isLeg(y, x) || rows[y][x] === 'o') continue;
      const comp: [number, number][] = [[y, x]];
      seen[y][x] = true;
      for (let i = 0; i < comp.length; i++)
        for (const [dx, dy] of NB) {
          const ny = comp[i][0] + dy, nx = comp[i][1] + dx;
          if (isLeg(ny, nx) && !seen[ny][nx] && rows[ny][nx] !== 'o') { seen[ny][nx] = true; comp.push([ny, nx]); }
        }
      const left = comp.filter(([cy, cx]) => 'lkf'.includes(tags[cy][cx])).length * 2 >= comp.length;
      for (const [cy, cx] of comp) tags[cy][cx] = left ? 'l' : 'L';
    }
  // leg outlines follow the leg they touch (the inner side wins over a shared outline)
  for (let y = 0; y < FRAME; y++)
    for (let x = 0; x < FRAME; x++) {
      if (!isLeg(y, x) || rows[y][x] !== 'o') continue;
      let l = 0, r = 0;
      for (const [dx, dy] of NB) { const t = tags[y + dy]?.[x + dx]; if (rows[y + dy]?.[x + dx] !== 'o') { if (t && 'lkf'.includes(t)) l++; else if (t && 'LKF'.includes(t)) r++; } }
      if (l || r) tags[y][x] = l >= r ? 'l' : 'L';
    }
  // thigh = top 9 rows of each leg (like parado), foot = bottom 3 rows of a leg that reaches the
  // ground (a raised leg hides its foot), lower leg in between
  let ground = -1;
  tags.forEach((r, y) => r.forEach((t) => { if ('lkfLKF'.includes(t)) ground = Math.max(ground, y); }));
  for (const grp of ['lkf', 'LKF']) {
    let top = FRAME, bot = -1;
    tags.forEach((r, y) => r.forEach((t) => { if (grp.includes(t)) { top = Math.min(top, y); bot = Math.max(bot, y); } }));
    const onGround = bot >= ground - 1;
    tags.forEach((r, y) => r.forEach((t, x) => { if (grp.includes(t)) r[x] = onGround && y > bot - 3 ? grp[2] : y < top + 9 ? grp[0] : grp[1]; }));
  }
  return tags;
}

/**
 * Splits measured on each pose's own shape (never fixed distances, so a taller or shorter body
 * works the same):
 * - neck / torso: the neck is the narrow part under the head; the torso starts where it widens
 *   into the shoulders.
 * - upright poses (parado, caminar): hips / legs at the crotch (the first row where the legs are
 *   two), and each leg's knee halfway between the crotch and its foot.
 */
function splitBody(rows: G, tags: G, upright: boolean): G {
  // neck / torso
  const width: number[] = [];
  tags.forEach((r, y) => { const n = r.filter((t) => t === 'n' || t === 't').length; if (n) width[y] = n; });
  const tRows = Object.keys(width).map(Number);
  if (tRows.length) {
    const top = tRows[0];
    let shoulders = top + 2, min = Infinity;
    for (let y = top; y <= top + 6; y++) {
      const w = width[y] ?? 0;
      if (y > top && w > min + 2) { shoulders = y; break; }
      min = Math.min(min, w);
    }
    tags.forEach((r, y) => r.forEach((t, x) => { if (t === 'n' || t === 't') r[x] = y < shoulders ? 'n' : 't'; }));
  }
  if (!upright) return tags;
  // hips / legs: the crotch is the first row whose leg skin is in two pieces
  const isLow = (t: string) => 'plkfLKF'.includes(t);
  let crotch = -1, gapX = -1;
  for (let y = 0; y < FRAME && crotch < 0; y++) {
    const xs: number[] = [];
    for (let x = 0; x < FRAME; x++) if (isLow(tags[y][x]) && rows[y][x] !== 'o' && rows[y][x] !== '.') xs.push(x);
    for (let i = 1; i < xs.length; i++) if (xs[i] > xs[i - 1] + 1) { crotch = y; gapX = xs[i - 1] + 1; break; }
  }
  if (crotch < 0) return tags;
  for (let y = 0; y < FRAME; y++)
    for (let x = 0; x < FRAME; x++) {
      const t = tags[y][x];
      if (!isLow(t)) continue;
      if (y < crotch) tags[y][x] = 'p';
      else if (t === 'p') tags[y][x] = x < gapX ? 'l' : 'L';
    }
  // knee: halfway between the crotch and the top of the foot (a raised leg: its lowest row)
  for (const grp of ['lkf', 'LKF']) {
    let footTop = FRAME, bot = -1;
    tags.forEach((r, y) => r.forEach((t) => { if (grp.includes(t)) bot = Math.max(bot, y); if (t === grp[2]) footTop = Math.min(footTop, y); }));
    if (bot < 0) continue;
    const knee = Math.round((crotch + Math.min(footTop, bot + 1)) / 2);
    tags.forEach((r, y) => r.forEach((t, x) => { if (t === grp[0] || t === grp[1]) r[x] = y < knee ? grp[0] : grp[1]; }));
  }
  return tags;
}

// ---------------------------------------------------------------- poses
interface Out { name: string; file: string; rows: G; tags: G; hx: number; hy: number; raw: G; parts?: Parts }

/** Forearm pixels painted in a part map (FOREARM_COLORS), by map. */
const FOREARMS = new WeakMap<Parts, Set<string>>();
/** The artist's part map of a pose (cuerpo/partes/<pose>.png), if there is one. */
function readParts(file: string, raw: G): Parts | undefined {
  const url = new URL(file + '.png', PARTS_DIR);
  if (!existsSync(url)) { warn.push(`cuerpo/partes/${file}.png: no existe (las partes del cuerpo se calculan solas)`); return undefined; }
  const parts: Parts = new Map();
  const forearm = new Set<string>();
  FOREARMS.set(parts, forearm);
  let odd = 0, outside = 0;
  readPixels(url).forEach((r, y) => r.forEach((c, x) => {
    if (!c) return;
    const fa = FOREARM_COLORS[c];
    if (fa && raw[y][x] !== '.') { parts.set(y + ',' + x, fa); forearm.add(y + ',' + x); return; }
    const v = PART_COLORS[c];
    if (!v) { odd++; return; }
    if (raw[y][x] === '.') { outside++; return; }
    parts.set(y + ',' + x, v);
  }));
  if (odd) warn.push(`cuerpo/partes/${file}.png: ${odd} píxeles con colores que no son de partes (se ignoran)`);
  if (outside) warn.push(`cuerpo/partes/${file}.png: ${outside} píxeles fuera del cuerpo (se ignoran)`);
  return parts;
}
const poses: Out[] = [];
const headInfo: string[] = [];
/** parado's tags once computed: the reference for redrawn poses. */
let standRef: Old | undefined;
const add = (name: string, file: string, rows: G, isWalk = false, base?: string) => {
  const h = name === 'stand' ? { hx: HX, hy: HY, exact: true, neck: HY + HH } : findHead(rows);
  headInfo.push(`${file}: cabeza en fila ${h.hy}${h.exact ? '' : ' (puesta sobre el cuello: la cabeza del dibujo es distinta a la de parado)'}`);
  const raw = rows.map((r) => [...r]);
  const parts = readParts(file, raw);
  if (parts) {
    // every body pixel under the head should have a part
    let n = 0;
    for (let y = h.neck; y < FRAME; y++) for (let x = 0; x < FRAME; x++) if (raw[y][x] !== '.' && !parts.has(y + ',' + x)) n++;
    if (n) warn.push(`cuerpo/partes/${file}.png: ${n} píxeles del cuerpo sin parte (se calculan solos)`);
  }
  const seed = base ? poses.find((p) => p.name === base) : undefined;
  poses.push({ name, file, rows, tags: label(rows, h.hx, h.hy, h.neck, old[name], isWalk, parts, isWalk || name === 'stand' || base === 'stand', seed), hx: h.hx, hy: h.hy, raw, parts });
};
// a redrawn pose takes its tags from parado (a new pose), not from its old version
function sameShape(a: G, b: G) {
  let diff = 0;
  for (let y = 0; y < FRAME; y++) for (let x = 0; x < FRAME; x++) if ((a[y][x] === '.') !== (b[y][x] === '.')) diff++;
  return diff <= 6;
}
add('stand', 'parado', stand);
standRef = { rows: poses[0].rows.map((r) => [...r]), tags: poses[0].tags };
const walkCount = readdirSync(BODY_DIR).filter((f) => /^caminar-\d+\.png$/.test(f)).length;
if (!walkCount) throw new Error('falta assets/sprites/cuerpo/caminar-1.png');
for (let i = 0; i < walkCount; i++) add('walk' + i, walkFile(i), load(walkFile(i), BODY_PAL), true);
for (const [file, name, base] of FIXED_POSES.slice(1)) add(name, file, load(file, BODY_PAL), false, base);

// ---------------------------------------------------------------- hairstyles
const standOut = poses[0];
const hairFiles = existsSync(HAIR_DIR)
  ? readdirSync(HAIR_DIR).filter((f) => /^\d+-.+\.png$/i.test(f) && statSync(new URL(f, HAIR_DIR)).isFile()).sort((a, b) => parseInt(a) - parseInt(b)) : [];
const backFiles = new Set(existsSync(HAIR_BACK_DIR) ? readdirSync(HAIR_BACK_DIR).filter((f) => /\.png$/i.test(f)) : []);
for (const f of backFiles) if (!hairFiles.includes(f)) warn.push(`peinados/atras/${f}: no hay un peinados/${f} con el mismo nombre (se ignora)`);
const hairs = hairFiles.map((f) => {
  const pts = new Map<string, string>();
  for (const [k, ch] of toPalette(readWide(new URL(f, HAIR_DIR)), { ...BODY_PAL, ...HAIR_PAL })) if (ch in HAIR_PAL) pts.set(k, ch);
  if (!pts.size) throw new Error(`peinados/${f}: no tiene píxeles de pelo (usa los 3 colores de la paleta: #6f5900, #cca712, #ffd117)`);
  const front = new Map<string, string>(), back = new Map<string, string>();
  if (backFiles.has(f)) {
    // the artist's own split: peinados/atras/ is what goes behind the body, the rest goes in front
    let extra = 0;
    for (const [k, ch] of toPalette(readWide(new URL(f, HAIR_BACK_DIR)), { ...BODY_PAL, ...HAIR_PAL })) {
      if (!(ch in HAIR_PAL)) continue;
      if (!pts.has(k)) extra++;
      back.set(k, ch);
    }
    if (!back.size) warn.push(`peinados/atras/${f}: no tiene píxeles de pelo`);
    void extra; // the hair behind the body (what the body hides) is only in atras/: that is what it is for
    for (const [k, t] of pts) if (!back.has(k)) front.set(k, t);
  } else
    for (const [k, t] of pts) {
      const [y, x] = k.split(',').map(Number);
      ((standOut.rows[y]?.[x] ?? '.') !== '.' ? front : back).set(k, t);
    }
  // what the body hides is filled with the deep tone (seen when an arm swings out): '7', drawn
  // like tone 2 but not written back by sprites:export. A hairstyle with its own atras/ brings that part drawn
  if (!backFiles.has(f)) for (let y = 0; y < FRAME; y++) {
    const xs = [...pts.keys()].map((k) => k.split(',').map(Number)).filter(([yy]) => yy === y).map(([, x]) => x);
    if (!xs.length) continue;
    for (let x = Math.min(...xs); x <= Math.max(...xs); x++)
      if (!pts.has(y + ',' + x) && !back.has(y + ',' + x) && standOut.rows[y][x] !== '.' && 'hntpaAbBcC'.includes(standOut.tags[y][x])) back.set(y + ',' + x, '7');
  }
  const all = [...front.keys(), ...back.keys()].map((k) => k.split(',').map(Number));
  const y0 = Math.min(...all.map((p) => p[0])), y1 = Math.max(...all.map((p) => p[0]));
  const x0 = Math.min(...all.map((p) => p[1])), x1 = Math.max(...all.map((p) => p[1]));
  const mk = (m: Map<string, string>) => Array.from({ length: y1 - y0 + 1 }, (_, yy) =>
    Array.from({ length: x1 - x0 + 1 }, (_, xx) => m.get(y0 + yy + ',' + (x0 + xx)) ?? '.').join(''));
  const name = f.replace(/^\d+-/, '').replace(/\.png$/i, '').replace(/[_-]+/g, ' ');
  return { name, x: x0 - standOut.hx, y: y0 - standOut.hy, front: mk(front), back: mk(back) };
});

// ---------------------------------------------------------------- pigtails (coletas/izquierda, derecha, atras)
// In the hair palette (they take the hair color), aligned with parado; head-local like the hair, drawn
// behind everything. Only the hair tones are kept (a body drawn under them is ignored).
// The hair sections (peinados/secciones/) are read the same way. mascara/<same name>.png (optional): the pixels
// the author painted in other colors; each color is one of the "Diseño original" pattern's (color 2, 3...).
function pigtails(dir: URL, what: string) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => /^\d+-.+\.png$/i.test(f)).sort((a, b) => parseInt(a) - parseInt(b)).flatMap((f) => {
    const pts: [number, number, string][] = [];
    for (const [k, ch] of toPalette(readWide(new URL(f, dir)), { ...BODY_PAL, ...HAIR_PAL }))
      if (ch in HAIR_PAL) { const [y, x] = k.split(',').map(Number); pts.push([x, y, ch]); }
    if (!pts.length) { warn.push(`${what}/${f}: no tiene píxeles de pelo (usa los 3 colores de la paleta: #6f5900, #cca712, #ffd117)`); return []; }
    const st = stamp(pts);
    const mUrl = new URL('mascara/' + f, dir);
    let mask: { colors: string[]; mask: string[] } | undefined;
    if (existsSync(mUrl)) {
      const px = readWide(mUrl);
      const lum = (c: string) => parseInt(c.slice(1, 3), 16) * 0.3 + parseInt(c.slice(3, 5), 16) * 0.59 + parseInt(c.slice(5, 7), 16) * 0.11;
      const colors = [...new Set(px.values())].sort((a, b) => lum(b) - lum(a) || (a < b ? -1 : 1)); // the lightest first
      if (colors.length > 8) throw new Error(`${what}/mascara/${f}: demasiados colores (máx. 8)`);
      mask = { colors, mask: st.rows.map((r, y) => [...r].map((ch, x) => { const c = ch === '.' ? undefined : px.get(st.y + standOut.hy + y + ',' + (st.x + standOut.hx + x)); return c ? String(colors.indexOf(c) + 1) : '.'; }).join('')) };
    }
    return [{ name: f.replace(/^\d+-/, '').replace(/\.png$/i, '').replace(/[_-]+/g, ' '), x: st.x, y: st.y, rows: st.rows, ...mask }];
  });
}
const hairParts = Object.entries(HAIR_PART_DIRS).map(([k, dir]) => [`HAIR_${({ atras: 'BACKS', base: 'BASES', flequillo: 'BANGS', mechones: 'LOCKS' } as Record<string, string>)[k]}`, pigtails(dir, 'peinados/secciones/' + k)] as const);
const pigtailL = pigtails(PIGTAIL_DIRS.izquierda, 'coletas/izquierda');
const pigtailR = pigtails(PIGTAIL_DIRS.derecha, 'coletas/derecha');
const pigtailB = pigtails(PIGTAIL_DIRS.atras, 'coletas/atras');

// ---------------------------------------------------------------- face layers (brows, mouths)
// Colors: the base model's skin tones follow the player's skin, the brow tones follow the brow
// color, any other color is kept as drawn.
const SKIN_KEYS: Record<string, string> = { o: 'line', b: 'skin', s: 'shade', d: 'deep', m: 'brow', c: 'browLight' };
const KEY_OF = new Map(Object.entries(SKIN_KEYS).map(([ch, k]) => [BODY_PAL[ch], k]));
/** Eyes and pupils also follow the player's eye colors: lashes, eye white (and its shine), iris. */
const EYE_KEY_OF = new Map([...KEY_OF, ['#000000', 'lashes'], ['#ffffff', 'white'], ['#bfbbc3', 'shine'], ['#5e5468', 'iris']]);
const IDX = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
function faceLayers(dir: URL, what: string, keyOf = KEY_OF) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => /^\d+-.+\.png$/i.test(f)).sort((a, b) => parseInt(a) - parseInt(b)).map((f) => {
    const px = readPixels(new URL(f, dir));
    const pts: [number, number, string][] = [];
    px.forEach((r, y) => r.forEach((c, x) => { if (c) pts.push([x, y, c]); }));
    if (!pts.length) throw new Error(`${what}/${f}: está vacío`);
    const pal: string[] = [];
    const st = stamp(pts.map(([x, y, c]) => {
      const key = keyOf.get(c) ?? c;
      let i = pal.indexOf(key);
      if (i < 0) { i = pal.push(key) - 1; if (i >= IDX.length) throw new Error(`${what}/${f}: demasiados colores (máx. ${IDX.length})`); }
      return [x, y, IDX[i]];
    }));
    return { name: f.replace(/^\d+-/, '').replace(/\.png$/i, '').replace(/[_-]+/g, ' '), ...st, pal };
  });
}
const browLayers = faceLayers(BROW_DIR, 'cejas'), mouthLayers = faceLayers(MOUTH_DIR, 'bocas');
const eyeLayers = faceLayers(EYE_DIR, 'ojos', EYE_KEY_OF), pupilLayers = faceLayers(PUPIL_DIR, 'pupilas', EYE_KEY_OF);
if (!eyeLayers.length) throw new Error('falta assets/sprites/ojos/1-normales.png (los ojos por defecto)');
// the pupils go in the game's gaze order: each file is matched by its name, so the numbers are only a guide
const pupils = PUPIL_NAMES.map((n) => {
  const p = pupilLayers.find((l) => l.name === n.replace(/-/g, ' '));
  if (!p) warn.push(`pupilas: falta "${n}" (se usa la del centro)`);
  return p;
});
if (!pupils[0]) throw new Error('falta assets/sprites/pupilas/1-centro.png');
for (const l of pupilLayers) if (!PUPIL_NAMES.includes(l.name.replace(/ /g, '-'))) warn.push(`pupilas: "${l.name}" no es una dirección conocida (${PUPIL_NAMES.join(', ')})`);
for (const l of pupilLayers) if (l.pal.some((k) => k !== 'iris')) warn.push(`pupilas/${l.name}: usa solo #5e5468 (los otros colores se dibujan igual, pero no siguen el color de ojos)`);
// each eye's box (lashes and white of the default eyes): glasses and blush are placed from these
const defEye = eyeLayers[0];
const defEyePts: [number, number, string][] = [];
defEye.rows.forEach((r, y) => [...r].forEach((ch, x) => {
  const k = defEye.pal[parseInt(ch, 36)];
  if (ch !== '.' && (k === 'lashes' || k === 'white' || k === 'shine')) defEyePts.push([HX + defEye.x + x, HY + defEye.y + y, k]);
}));
const eyeBox = (side: 'L' | 'R') => {
  const b = box(defEyePts.filter((p) => (side === 'L' ? p[0] < midX : p[0] >= midX)));
  return { x: b.x0 - HX, y: b.y0 - HY, w: b.x1 - b.x0 + 1, h: b.y1 - b.y0 + 1 };
};
const EYE_L = eyeBox('L'), EYE_R = eyeBox('R');

// ---------------------------------------------------------------- clothes and accessories (ropa/)
// ropa/torso/N-nombre/ and ropa/piernas/N-nombre/: one PNG per pose with the body's file names, in
// frame coordinates. A missing pose is drawn from parado.png by the automatic clothes
// (ropa-auto.ts, the port of ropa_auto.py); `npm run sprites:import -- --escribir-ropa` also writes
// those PNGs so you can retouch them. ropa/cabeza/N-nombre.png and ropa/cuello/N-nombre.png: one
// PNG aligned with parado.png, anchored to the head (like the hair) or to the neck.
// All kept as drawn (gray: the game tints them by luminance with the player's color).
const WRITE_AUTO = process.argv.includes('--escribir-ropa');
const POSE_FILES: [file: string, pose: string][] = [...FIXED_POSES.map(([f, p]) => [f, p] as [string, string]), ...Array.from({ length: walkCount }, (_, i) => [walkFile(i), 'walk' + i] as [string, string])];
const SEATED = new Set(FIXED_POSES.filter(([f]) => /^(sentarse|acostarse)-/.test(f)).map(([, p]) => p));
const poseOf = (name: string) => poses.find((p) => p.name === name)!;
interface Stamp { ox: number; oy: number; rows: string[]; pal: string[] }
/** Pixels "y,x" -> color as a stamp (palette of colors); notes colors that are not gray. */
function toStamp(px: Pixels, what: string, tinted: Set<string>): Stamp | null {
  const pts = [...px].map(([k, c]) => [...k.split(',').map(Number), c] as [number, number, string]);
  if (!pts.length) return null;
  const pal: string[] = [];
  for (const [, , c] of pts) {
    if (!pal.includes(c)) pal.push(c);
    if (c.startsWith('!') || c.startsWith('~')) continue; // a fixed color, never tinted, or the second color's gray
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
    if (r !== g || g !== b) tinted.add(c);
  }
  if (pal.length > IDX.length) throw new Error(`${what}: demasiados colores (máx. ${IDX.length})`);
  const y0 = Math.min(...pts.map((p) => p[0])), y1 = Math.max(...pts.map((p) => p[0]));
  const x0 = Math.min(...pts.map((p) => p[1])), x1 = Math.max(...pts.map((p) => p[1]));
  const rows = Array.from({ length: y1 - y0 + 1 }, () => Array(x1 - x0 + 1).fill('.'));
  for (const [y, x, c] of pts) rows[y - y0][x - x0] = IDX[pal.indexOf(c)];
  return { ox: x0, oy: y0, rows: rows.map((r) => r.join('')), pal };
}
function readArt(url: URL): Pixels {
  const px: Pixels = new Map();
  readPixels(url).forEach((r, y) => r.forEach((c, x) => { if (c) px.set(y + ',' + x, c); }));
  return px;
}
function writeArt(url: URL, px: Pixels) {
  const data = new Uint8Array(FRAME * FRAME * 4);
  for (const [k, c] of px) {
    const [y, x] = k.split(',').map(Number);
    if (x < 0 || y < 0 || x >= FRAME || y >= FRAME) continue;
    data.set([...[1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), 255], (y * FRAME + x) * 4);
  }
  writeFileSync(url, encodePng({ width: FRAME, height: FRAME, data }));
}
/** Torso clothes follow the artist's part map. */
const torsoBody = (p: Out): PoseBody | null => p.parts ? { rows: p.raw.map((r) => r.map((c) => (c === '.' ? '.' : c === 'o' ? 'o' : 'b')).join('')), parts: p.parts, seated: SEATED.has(p.name) } : null;
/** Leg clothes: the core is the hips, the limbs are the legs (their ends, the feet); the rest of the body is never covered. */
const LEG_PART: Record<string, Part> = { p: 'T', l: 'L', k: 'L', L: 'R', K: 'R', f: 'HL', F: 'HR' };
const legsBody = (p: Out): PoseBody => {
  const parts: Parts = new Map();
  p.tags.forEach((r, y) => r.forEach((t, x) => { if (t !== '.' && t !== 'h') parts.set(y + ',' + x, LEG_PART[t] ?? 'X'); }));
  return { rows: p.raw.map((r) => r.map((c) => (c === '.' ? '.' : c === 'o' ? 'o' : 'b')).join('')), parts, seated: false };
};
/** Waving only moves an arm: from the waist down, a pose without its own PNG wears the base pose's. */
const LEGS_FROM: Record<string, string> = {
  'saludar-1': 'parado', 'saludar-2': 'parado', 'sentarse-saludar-1': 'sentarse-3', 'sentarse-saludar-2': 'sentarse-3',
  'acostarse-saludar-1': 'acostarse-2', 'acostarse-saludar-2': 'acostarse-2',
};
function garments(root: URL, what: string, bodyOf: (p: Out) => PoseBody | null, collar = true) {
  return (existsSync(root) ? readdirSync(root) : [])
    .filter((d) => /^\d+-/.test(d) && statSync(new URL(d + '/', root)).isDirectory())
    .sort((a, b) => parseInt(a) - parseInt(b))
    .map((d) => {
      const dir = new URL(d + '/', root);
      const files = readdirSync(dir).filter((f) => /\.png$/i.test(f));
      for (const f of files) if (!POSE_FILES.some(([pf]) => pf + '.png' === f)) warn.push(`${what}/${d}/${f}: no es una pose conocida (se ignora)`);
      if (!files.includes('parado.png')) throw new Error(`${what}/${d}: falta parado.png`);
      const base = readArt(new URL('parado.png', dir));
      const standBody = bodyOf(poseOf('stand'));
      // prenda.json (optional): {"tipo": "holgada" | "ajustada" | "falda", "holgura": n}
      let cfg: GarmentConfig = {};
      const cfgUrl = new URL('prenda.json', dir);
      if (existsSync(cfgUrl)) {
        try { cfg = JSON.parse(readFileSync(cfgUrl, 'utf8')); } catch { warn.push(`${what}/${d}/prenda.json: no es JSON válido (se ignora)`); }
      }
      const loose = standBody ? looseness(base, standBody.parts, cfg) : 0;
      const auto: string[] = [], shifted: string[] = [], tinted = new Set<string>();
      const stamps: Record<string, Stamp> = {};
      for (const [file, pose] of POSE_FILES) {
        let px: Pixels;
        if (files.includes(file + '.png')) px = readArt(new URL(file + '.png', dir));
        else if (!collar && files.includes(LEGS_FROM[file] + '.png')) px = readArt(new URL(LEGS_FROM[file] + '.png', dir));
        else {
          const pb = bodyOf(poseOf(pose));
          if (!standBody || !pb) { shifted.push(file); continue; }
          px = autoGarment(base, standBody, pb, collar, loose, cfg.tipo === 'falda');
          auto.push(pose);
          if (WRITE_AUTO) writeArt(new URL(file + '.png', dir), px);
        }
        // the second color: grays marked '~' in the palette
        if (cfg.color2) px = new Map([...px].map(([k, c]) => [k, cfg.color2![c] ? '~' + cfg.color2![c] : c]));
        const st = toStamp(px, `${what}/${d}/${file}.png`, tinted);
        if (st) stamps[pose] = st; else warn.push(`${what}/${d}/${file}.png: está vacío`);
      }
      if (shifted.length) warn.push(`${what}/${d}: faltan ${shifted.join(', ')} y no hay mapa de partes para dibujarlas (se usa parado, movido con la cabeza)`);
      if (tinted.size) warn.push(`${what}/${d}: colores que no son grises (${[...tinted].join(', ')}): al teñir cambian de tono`);
      // written PNGs are the artist's from now on
      return { name: d.replace(/^\d+-/, '').replace(/[_-]+/g, ' '), stamps, auto: WRITE_AUTO ? [] : auto };
    });
}
const topArt = garments(TOP_ART_DIR, 'ropa/torso', torsoBody);
const bottomArt = garments(BOTTOM_ART_DIR, 'ropa/piernas', legsBody, false);
// socks and shoes: drawn per pose by tools/ropa_pies.py (missing poses fall back to the automatic clothes)
const sockArt = garments(SOCK_ART_DIR, 'ropa/medias', legsBody, false);
const shoeArt = garments(SHOE_ART_DIR, 'ropa/calzado', legsBody, false);
/** Instruments (assets/sprites/guitarra/): one PNG per playing pose, in the body's frame. Fixed colors: never tinted. */
const instruments = Object.entries(INSTRUMENT_DIRS).map(([name, dir]) => {
  const stamps: Record<string, Stamp> = {};
  for (const [file, pose] of POSE_FILES) {
    const url = new URL(file + '.png', dir);
    if (!existsSync(url)) { if (file.includes(name === 'guitarra' ? 'tocar-' : name + '-')) warn.push(`${name}/${file}.png: falta`); continue; }
    const st = toStamp(new Map([...readArt(url)].map(([k, c]) => [k, c.startsWith('!') ? c : '!' + c])), `${name}/${file}.png`, new Set());
    if (st) stamps[pose] = st;
  }
  return { name, stamps };
});
/** Each pose's neck anchor (top row of the torso and the middle of its first 3 rows): neck accessories follow it. */
const neckOf = (p: Out): [number, number] => {
  if (p.parts) { const [y, x] = anchor(p.parts); return [x, y]; }
  const t: Parts = new Map();
  p.tags.forEach((r, y) => r.forEach((v, x) => { if (v === 'n' || v === 't') t.set(y + ',' + x, 'T'); }));
  const [y, x] = anchor(t);
  return [x, y];
};
const NECKS = Object.fromEntries(poses.map((p) => [p.name, neckOf(p)]));
/** Each pose's hip anchor: the middle of the lowest row of the torso (red in cuerpo/partes/). Tails follow it. */
const hipOf = (p: Out): [number, number] => {
  const t: [number, number][] = [];
  if (p.parts) for (const [k, v] of p.parts) { if (v === 'T') { const [y, x] = k.split(',').map(Number); t.push([y, x]); } }
  if (!t.length) p.tags.forEach((r, y) => r.forEach((v, x) => { if (v === 't') t.push([y, x]); }));
  if (!t.length) return NECKS[p.name];
  const y = Math.max(...t.map((q) => q[0])), xs = t.filter((q) => q[0] === y).map((q) => q[1]);
  return [Math.round((Math.min(...xs) + Math.max(...xs)) / 2), y];
};
// the arms cover part of the torso when they move (eating, throwing, playing): those poses have the hips of
// the pose they are drawn from (not the sled one: it sits higher in the frame). Walking, only the bob (up and down) moves them, never sideways.
const HIP_BASE = new Map(FIXED_POSES.filter(([, pose, base]) => base && pose !== 'lieSled').map(([, pose, base]) => [pose, base!]));
const HIPS = Object.fromEntries(poses.map((p) => [p.name, hipOf(poses.find((q) => q.name === HIP_BASE.get(p.name)) ?? p)]));
for (const n in HIPS) if (/^walk\d+$/.test(n)) HIPS[n][0] = HIPS.stand[0];
/** opciones.json of an accessory folder, by file name: color = the colors it starts with (two with color2/),
 *  suelto = it does not press the hair under it (tiaras, bows). */
type AccOptions = Record<string, { color?: string[]; suelto?: boolean }>;
/** One PNG per accessory, aligned with parado.png, as a stamp relative to (ax, ay).
 *  extra: a subfolder with the part of each one that goes on the other side of the body (same file names). */
function accessories(root: URL, what: string, ax: number, ay: number, aboveGround = false, extra?: string) {
  const optUrl = new URL('opciones.json', root);
  const opts: AccOptions = existsSync(optUrl) ? JSON.parse(readFileSync(optUrl, 'utf8')) : {};
  const names = (existsSync(root) ? readdirSync(root) : []).filter((f) => /^\d+-.+\.png$/i.test(f)).sort((a, b) => parseInt(a) - parseInt(b));
  for (const k of Object.keys(opts)) if (!names.includes(k + '.png')) warn.push(`${what}/opciones.json: "${k}" no es ningún PNG de la carpeta`);
  const others = new Map<string, Stamp>();
  if (extra) for (const f of names) {
    const dir = new URL(extra + '/', root);
    if (!existsSync(new URL(f, dir))) continue;
    const px: Pixels = readWide(new URL(f, dir));
    for (const [sub, mark] of [['fijo/', '!'], ['color2/', '~']]) {
      const u = new URL(sub + f, dir);
      if (existsSync(u)) for (const k of readWide(u).keys()) { const c = px.get(k); if (c && !c.startsWith('!')) px.set(k, mark + c); }
    }
    const st = toStamp(px, `${what}/${extra}/${f}`, new Set());
    if (st) others.set(f, { ...st, ox: st.ox - ax, oy: st.oy - ay });
  }
  return names
    .flatMap((f) => {
      const tinted = new Set<string>();
      const px: Pixels = readWide(new URL(f, root));
      // tails: whatever is below the ground row is a leftover (it would also lift the tail)
      if (aboveGround) {
        const below = [...px.keys()].filter((k) => +k.split(',')[0] > ANCHOR_Y + 1);
        for (const k of below) px.delete(k);
        if (below.length) warn.push(`${what}/${f}: ${below.length} píxeles debajo del suelo (fila ${ANCHOR_Y}) (se ignoran)`);
      }
      // fijo/<same name>.png: the pixels that keep their drawn color (marked '!' in the palette)
      const fixUrl = new URL('fijo/' + f, root);
      if (existsSync(fixUrl)) {
        let n = 0;
        for (const k of readWide(fixUrl).keys()) { const c = px.get(k); if (c) { px.set(k, '!' + c); n++; } }
        if (!n) warn.push(`${what}/fijo/${f}: no coincide con ningún píxel de la prenda (se ignora)`);
      }
      // color2/<same name>.png: the pixels of its second color (marked '~')
      const twoUrl = new URL('color2/' + f, root);
      if (existsSync(twoUrl)) for (const k of readWide(twoUrl).keys()) { const c = px.get(k); if (c && !c.startsWith('!')) px.set(k, '~' + c); }
      const st = toStamp(px, `${what}/${f}`, tinted);
      if (!st) { warn.push(`${what}/${f}: está vacío`); return []; }
      if (tinted.size) warn.push(`${what}/${f}: colores que no son grises (${[...tinted].join(', ')}): al teñir cambian de tono`);
      const opt = opts[f.replace(/\.png$/i, '')] ?? {};
      const bad = (opt.color ?? []).filter((c) => !/^#[0-9a-f]{6}$/i.test(c));
      if (bad.length) warn.push(`${what}/opciones.json: ${f}: colores que no se entienden (${bad.join(', ')})`);
      return [{ name: f.replace(/^\d+-/, '').replace(/\.png$/i, '').replace(/[_-]+/g, ' '), ...st, ox: st.ox - ax, oy: st.oy - ay,
        color: bad.length ? undefined : opt.color?.map((c) => c.toLowerCase()), loose: !!opt.suelto, other: extra ? others.get(f) : undefined }];
    });
}
const headArt = accessories(HEAD_ART_DIR, 'ropa/cabeza', HX, HY);
const neckArt = accessories(NECK_ART_DIR, 'ropa/cuello', ...NECKS.stand);
// ropa/cuernos: horns and animal ears, gray (tinted) like ropa/cabeza, head-local
const hornArt = accessories(HORN_ART_DIR, 'ropa/cuernos', HX, HY);
// ropa/cara (masks, marks) and ropa/lentes (glasses): gray, tinted, head-local
const faceArt = accessories(FACE_ART_DIR, 'ropa/cara', HX, HY);
const glassesArt = accessories(GLASSES_ART_DIR, 'ropa/lentes', HX, HY);
// ropa/colas: tails, gray, in frame coordinates (the game moves them with the hips); ropa/audifonos: head-local
const tailArt = accessories(TAIL_ART_DIR, 'ropa/colas', 0, 0, true);
const phoneArt = accessories(PHONE_ART_DIR, 'ropa/audifonos', HX, HY);
// ropa/capuchas: hoods, head-local, with their lining behind the head; ropa/capas and ropa/alas: on the back, they follow the neck
const hoodArt = accessories(HOOD_ART_DIR, 'ropa/capuchas', HX, HY, false, 'atras');
const capeArt = accessories(CAPE_ART_DIR, 'ropa/capas', ...NECKS.stand, false, 'frente');
const wingArt = accessories(WING_ART_DIR, 'ropa/alas', ...NECKS.stand);
// ropa/orejas: ears painted with the body's skin colors; the game recolors them with the player's
// skin like the body, so the palette keeps the names: skin, shade, deep, line
const EAR_KEYS: Record<string, string> = { [BODY_PAL.b]: 'skin', [BODY_PAL.s]: 'shade', [BODY_PAL.d]: 'deep', [BODY_PAL.o]: 'line' };
const earArt = (existsSync(EAR_ART_DIR) ? readdirSync(EAR_ART_DIR) : [])
  .filter((f) => /^\d+-.+\.png$/i.test(f))
  .sort((a, b) => parseInt(a) - parseInt(b))
  .flatMap((f) => {
    const px = readArt(new URL(f, EAR_ART_DIR));
    const odd = new Set<string>();
    for (const [k, c] of px) { const key = EAR_KEYS[c.toLowerCase()]; if (key) px.set(k, key); else odd.add(c); }
    if (odd.size) warn.push(`ropa/orejas/${f}: colores que no son de la piel (${[...odd].join(', ')}): se dibujan tal cual`);
    const st = toStamp(px, `ropa/orejas/${f}`, new Set());
    if (!st) { warn.push(`ropa/orejas/${f}: está vacío`); return []; }
    return [{ name: f.replace(/^\d+-/, '').replace(/\.png$/i, '').replace(/[_-]+/g, ' '), ...st, ox: st.ox - HX, oy: st.oy - HY }];
  });

// ---------------------------------------------------------------- write poses.gen.ts
const tsRows = (rows: string[], ind: string) => '[\n' + rows.map((r) => `${ind}  '${r}',\n`).join('') + ind + ']';
const trim = (p: Out) => {
  let y0 = FRAME, y1 = -1, x0 = FRAME, x1 = -1;
  p.rows.forEach((r, y) => r.forEach((c, x) => { if (c !== '.') { y0 = Math.min(y0, y); y1 = Math.max(y1, y); x0 = Math.min(x0, x); x1 = Math.max(x1, x); } }));
  return { ox: x0, oy: y0, rows: p.rows.slice(y0, y1 + 1).map((r) => r.slice(x0, x1 + 1).join('')), tags: p.tags.slice(y0, y1 + 1).map((r) => r.slice(x0, x1 + 1).join('')) };
};
for (const p of poses) {
  const bottom = Math.max(...p.rows.map((r, y) => (r.some((c) => c !== '.') ? y : -1)));
  if (bottom < ANCHOR_Y - 1 || bottom > ANCHOR_Y + 2) warn.push(`${p.name}: los pies terminan en la fila ${bottom} (el suelo está en la fila ${ANCHOR_Y})`);
}
const s: string[] = [
  '// GENERATED by `npm run sprites:import` from assets/sprites/*.png: edit the PNGs, not this file.',
  '// rows: o outline, b skin, s skin shade, d deep shade, R/r underwear (light/shade).',
  '// tags: h head, n neck, t torso, p hips, a/b/c left arm (upper/lower/hand), A/B/C right arm,',
  '//       l/k/f left leg (upper/lower/foot), L/K/F right leg.',
  '',
  '/** hx, hy: where the head goes. nk: the neck anchor (top row of the torso, middle of its first 3 rows).',
  ' *  hp: the hip anchor (middle of the lowest torso row): tails follow it. */',
  'export interface PoseBitmap { ox: number; oy: number; hx: number; hy: number; nk: [number, number]; hp: [number, number]; rows: string[]; tags: string[] }',
  'export interface FaceStamp { x: number; y: number; rows: string[] }',
  '',
  '/** Head without face (head-local coordinates). */',
  'export const HEAD_ROWS = ' + tsRows(headRows, '') + ';',
  '/** Box of each eye of the default eyes (ojos/1): places glasses and blush. */',
  'export interface EyeBox { x: number; y: number; w: number; h: number }',
  `export const EYE_L: EyeBox = ${JSON.stringify(EYE_L).replace(/"/g, '').replace(/:/g, ': ').replace(/,/g, ', ').replace(/^\{/, '{ ').replace(/\}$/, ' }')};`,
  `export const EYE_R: EyeBox = ${JSON.stringify(EYE_R).replace(/"/g, '').replace(/:/g, ': ').replace(/,/g, ', ').replace(/^\{/, '{ ').replace(/\}$/, ' }')};`,
  `export const NOSE: [number, number] | null = ${NOSE ? `[${NOSE[0]}, ${NOSE[1]}]` : 'null'};`,
  '/** Number of walk frames (walk0, walk1...). */',
  `export const WALK_FRAMES = ${walkCount};`,
  '',
  'export const POSE_BITMAPS = {',
];
for (const p of poses) {
  const t = trim(p);
  s.push(`  ${p.name}: {\n    ox: ${t.ox}, oy: ${t.oy}, hx: ${p.hx}, hy: ${p.hy}, nk: [${NECKS[p.name].join(', ')}], hp: [${HIPS[p.name].join(', ')}],\n    rows: ${tsRows(t.rows, '    ')},\n    tags: ${tsRows(t.tags, '    ')},\n  },`);
}
s.push('} satisfies Record<string, PoseBitmap>;', '',
  'export interface HairBitmap { name: string; x: number; y: number; front: string[]; back: string[] }',
  '/** Hairstyles: tones 1 outline, 3 shadow, 5 base; 7 hidden by the body (shadow).',
  ' *  front is drawn over the head, back behind the body (head-local coordinates). */',
  'export const HAIR_STYLES: HairBitmap[] = [');
for (const h of hairs)
  s.push(`  {\n    name: '${h.name.replace(/'/g, "\\'")}', x: ${h.x}, y: ${h.y},\n    front: ${tsRows(h.front, '    ')},\n    back: ${tsRows(h.back, '    ')},\n  },`);
s.push('];', '',
  '/** Pigtails (coletas/): hair tones like HAIR_STYLES, head-local; drawn behind everything in the hair color.',
  ' *  PIGTAIL_LEFT/RIGHT: image-left/right ones; PIGTAIL_BACK: loose ponytails (in the left slot).',
  ' *  HAIR_BACKS/BASES/BANGS/LOCKS (peinados/secciones/): hair in sections, the same way.',
  ' *  mask: the pixels its author painted in other colors (1..n: colors[n - 1]). */',
  'export interface PigtailBitmap { name: string; x: number; y: number; rows: string[]; colors?: string[]; mask?: string[] }');
for (const [nm, list] of [['PIGTAIL_LEFT', pigtailL], ['PIGTAIL_RIGHT', pigtailR], ['PIGTAIL_BACK', pigtailB], ...hairParts] as const) {
  s.push(`export const ${nm}: PigtailBitmap[] = [`);
  for (const p of list) s.push(`  {\n    name: '${p.name.replace(/'/g, "\\'")}', x: ${p.x}, y: ${p.y},\n    rows: ${tsRows(p.rows, '    ')},${p.mask ? `\n    colors: ${JSON.stringify(p.colors)}, mask: ${tsRows(p.mask, '    ')},` : ''}\n  },`);
  s.push('];');
}
s.push('',
  '/**',
  ' * Face layers (assets/sprites/cejas, bocas, ojos, pupilas), head-local. rows: index into pal (\'.\' = empty).',
  ' * pal: a color, or line/skin/shade/deep (follow the skin), brow/browLight (follow the brow color),',
  ' * lashes/white/shine/iris (follow the eye colors). They are not cut to the head (a tongue can hang below the chin).',
  ' */',
  'export interface FaceLayer { name: string; x: number; y: number; rows: string[]; pal: string[] }');
const pupilList = pupils.map((p) => p ?? pupils[0]!);
for (const [nm, list] of [['BROW_LAYERS', browLayers], ['MOUTH_LAYERS', mouthLayers], ['EYE_LAYERS', eyeLayers], ['PUPILS', pupilList]] as const) {
  if (nm === 'PUPILS') s.push('/** Pupils by gaze: center, up, up-right, right, down-right, down, down-left, left, up-left. */');
  s.push(`export const ${nm}: FaceLayer[] = [`);
  for (const l of list)
    s.push(`  {\n    name: '${l.name.replace(/'/g, "\\'")}', x: ${l.x}, y: ${l.y}, pal: ${JSON.stringify(l.pal).replace(/"/g, "'").replace(/,/g, ', ')},\n    rows: ${tsRows(l.rows, '    ')},\n  },`);
  s.push('];');
}
s.push('',
  '/** A piece of the artist\'s art in frame coordinates. rows: index into pal (colors). */',
  'export interface ArtStamp { ox: number; oy: number; rows: string[]; pal: string[] }',
  '/** Clothes drawn by the artist (assets/sprites/ropa/torso, piernas, medias, calzado): one stamp per pose.',
  ' *  auto: poses drawn by the automatic clothes from parado.png (not written as PNGs). */',
  'export interface GarmentArt { name: string; poses: Partial<Record<keyof typeof POSE_BITMAPS, ArtStamp>>; auto: string[] }',
  '/** An accessory drawn on parado.png (ropa/cabeza, cuernos, orejas, cara, lentes: head-local; ropa/cuello: relative to the neck anchor nk).',
  ' *  TAIL_ART: frame coordinates on parado (moved with the hips hp). EAR_ART palettes name the skin colors (skin, shade, deep, line): they take the player\'s skin. */',
  '/** color: the colors it starts with (default white). loose: it does not press the hair. other: its part on the other side of the body',
  ' *  (a hood\'s lining, behind the head; a cape\'s shoulders and clasp, in front). */',
  'export interface AccessoryArt { name: string; ox: number; oy: number; rows: string[]; pal: string[]; color?: string[]; loose?: boolean; other?: ArtStamp }');
const stampTs = (st: Stamp, ind: string) => `ox: ${st.ox}, oy: ${st.oy}, pal: ${JSON.stringify(st.pal).replace(/"/g, "'").replace(/,/g, ', ')},\n${ind}rows: ${tsRows(st.rows, ind)}`;
for (const [nm, list] of [['TOP_ART', topArt], ['BOTTOM_ART', bottomArt], ['SOCK_ART', sockArt], ['SHOE_ART', shoeArt]] as const) {
  s.push(`export const ${nm}: GarmentArt[] = [`);
  for (const t of list) {
    s.push(`  {\n    name: '${t.name.replace(/'/g, "\\'")}', auto: ${JSON.stringify(t.auto).replace(/"/g, "'").replace(/,/g, ', ')},\n    poses: {`);
    for (const [pose, st] of Object.entries(t.stamps)) s.push(`      ${pose}: { ${stampTs(st, '        ')} },`);
    s.push('    },\n  },');
  }
  s.push('];');
}
for (const [nm, list] of [['HEAD_ART', headArt], ['NECK_ART', neckArt], ['HORN_ART', hornArt], ['EAR_ART', earArt], ['FACE_ART', faceArt], ['GLASSES_ART', glassesArt], ['TAIL_ART', tailArt], ['PHONE_ART', phoneArt], ['HOOD_ART', hoodArt], ['CAPE_ART', capeArt], ['WING_ART', wingArt]] as const) {
  s.push(`export const ${nm}: AccessoryArt[] = [`);
  for (const a of list) {
    const more = a as Partial<ReturnType<typeof accessories>[number]>;
    const opt = (more.color ? `color: ['${more.color.join("', '")}'], ` : '') + (more.loose ? 'loose: true, ' : '') + (more.other ? `other: { ${stampTs(more.other, '      ')} },\n    ` : '');
    s.push(`  { name: '${a.name.replace(/'/g, "\\'")}', ${opt}${stampTs(a, '    ')} },`);
  }
  s.push('];');
}
s.push('/** Instruments held while playing, by name: a stamp per playing pose, drawn over the torso clothes (it leaves out where the arms go). */',
  'export const INSTRUMENT_ART: Record<string, Partial<Record<keyof typeof POSE_BITMAPS, ArtStamp>>> = {');
for (const t of instruments) {
  s.push(`  '${t.name}': {`);
  for (const [pose, st] of Object.entries(t.stamps)) s.push(`    ${pose}: { ${stampTs(st, '      ')} },`);
  s.push('  },');
}
s.push('};');
s.push('');
writeFileSync(GEN_FILE, s.join('\n'));
console.log(`poses.gen.ts: ${poses.length} poses (${walkCount} de caminar), ${hairs.length} peinados y ${hairParts.reduce((n, [, l]) => n + l.length, 0)} partes de pelo, ${browLayers.length} cejas, ${mouthLayers.length} bocas, ${eyeLayers.length} ojos, ${pupilLayers.length} pupilas, ${topArt.length} prendas de torso (${topArt.reduce((n, t) => n + t.auto.length, 0)} poses automáticas), ${bottomArt.length} de piernas, ${sockArt.length} medias, ${shoeArt.length} calzados, ${headArt.length} accesorios de cabeza, ${neckArt.length} de cuello, ${hornArt.length} cuernos u orejas de animal, ${earArt.length} orejas, ${faceArt.length} de cara, ${glassesArt.length} lentes, ${pigtailL.length + pigtailB.length}+${pigtailR.length} coletas, ${tailArt.length} colas, ${phoneArt.length} audífonos, ${hoodArt.length} capuchas, ${capeArt.length} capas, ${wingArt.length} alas`);
console.log(`  cabeza de parado: ${HH} filas (${HY} a ${HY + HH - 1}), ${HW} de ancho`);
for (const h of headInfo) console.log('  ' + h);
for (const w of warn) console.log('  aviso: ' + w);
