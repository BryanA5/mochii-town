// Automatic clothes: a garment drawn only on parado.png, redrawn on any other pose.
// TypeScript port of tools/ropa_auto.py (same steps, same results), used by sprites-import.ts for
// every pose whose PNG is missing in ropa/torso/N-nombre/ (and ropa/piernas/N-nombre/).
//
// In each pose:
//   1. The garment's core (torso; hips for leg clothes) is copied whole, moved like the anchor
//      (the neck; the top of the hips for leg clothes): it is not deformed.
//   2. Each limb piece (sleeve; trouser leg) is carried along the skeleton of the pose's limb
//      (class Skeleton, as tools/esqueleto.py): every pixel keeps its distance from the shoulder
//      (in proportion to the limb's length) and from the limb's centre line (in pixels), so the
//      sleeve bends and tilts with the arm, keeps its width and its cuff, without saw-tooth edges.
//   3. Loose pixels sticking out of the body (spikes) are removed and 1-px holes are filled.
//   4. Where the body has an outline on the garment's edge, the garment puts its outline color.
//   5. Hands (feet) are never covered. Sitting or lying, the legs stay in front of torso clothes.
//
// Loose clothes (prenda.json in the garment's folder, optional: {"tipo": "holgada", "holgura": 4}):
// "holgada" (default) keeps what the artist drew OUTSIDE the body on parado (wide sleeves, hood,
// flared hem) in every pose, up to `holgura` pixels from the body (default: measured on parado, max
// 6): sleeves keep their width around the arm and the hood moves whole with the neck.
// "ajustada" clips everything to the body silhouette (loose = 0).
// "falda" (skirts, dresses): rigid = the whole garment is core, moved with the anchor without
// following each leg (and it does not grow down the legs).

/** Part labels: T core, L/R left/right limb, HL/HR their ends (hands, feet), G legs and hips
 *  (in front of torso clothes when sitting), X any other part (never covered). */
export type Part = 'T' | 'L' | 'R' | 'HL' | 'HR' | 'G' | 'X';
export type Parts = Map<string, Part>;
/** Garment pixels: "y,x" -> color '#rrggbb'. Insertion order = rows top to bottom, left to right. */
export type Pixels = Map<string, string>;

const NB4 = [[0, 1], [0, -1], [1, 0], [-1, 0]];
const K = (y: number, x: number) => y + ',' + x;
const P = (k: string) => k.split(',').map(Number) as [number, number];
/** Python's round(): halves go to the even number. */
const pyRound = (v: number) => { const f = Math.floor(v), d = v - f; return d > 0.5 || (d === 0.5 && f % 2 !== 0) ? f + 1 : f; };
// The most frequent color. A tie is broken as Python's max(set(colors), key=colors.count) does:
// the first one in the set's iteration order. That order is emulated (CPython 3.10: the hash of an
// (r, g, b) tuple and the set's open-addressing table), so the results match ropa_auto.py exactly.
const M64 = (1n << 64n) - 1n;
const XP1 = 11400714785074694791n, XP2 = 14029467366897019727n, XP5 = 2870177450012600261n;
function tupleHash(hex: string): bigint {
  let acc = XP5;
  for (const i of [1, 3, 5]) {
    acc = (acc + BigInt(parseInt(hex.slice(i, i + 2), 16)) * XP2) & M64;
    acc = ((acc << 31n) | (acc >> 33n)) & M64;
    acc = (acc * XP1) & M64;
  }
  acc = (acc + (3n ^ (XP5 ^ 3527539n))) & M64;
  return acc === M64 ? 1546275796n : acc;
}
/** Iteration order of set(vals) in CPython 3.10. */
function pySetOrder(vals: string[]): string[] {
  let size = 8, table: ({ k: string; h: bigint } | null)[] = Array(size).fill(null), fill = 0;
  const insert = (t: typeof table, k: string, h: bigint, clean: boolean) => {
    const mask = BigInt(t.length - 1);
    let perturb = h, i = h & mask;
    for (;;) {
      const lin = i + 9n <= mask ? 9 : 0;
      for (let j = 0; j <= lin; j++) {
        const e = t[Number(i) + j];
        if (!e) { t[Number(i) + j] = { k, h }; return true; }
        if (!clean && e.k === k) return false;
      }
      perturb >>= 5n;
      i = (i * 5n + 1n + perturb) & mask;
    }
  };
  for (const v of vals) {
    if (!insert(table, v, tupleHash(v), false)) continue;
    fill++;
    if (fill * 5 >= (size - 1) * 3) {
      let ns = 8;
      while (ns <= fill * 4) ns <<= 1;
      const nt: typeof table = Array(ns).fill(null);
      for (const e of table) if (e) insert(nt, e.k, e.h, true);
      table = nt; size = ns;
    }
  }
  return table.filter((e) => e).map((e) => e!.k);
}
function mode(vals: string[]): string {
  const n = new Map<string, number>();
  for (const v of vals) n.set(v, (n.get(v) ?? 0) + 1);
  let best = vals[0], bn = 0;
  for (const v of pySetOrder(vals)) if (n.get(v)! > bn) { best = v; bn = n.get(v)!; }
  return best;
}

/** Anchor of the core: its top row and the center of its first 3 rows. */
export function anchor(parts: Parts): [number, number] {
  let ty = Infinity;
  for (const [k, v] of parts) if (v === 'T') ty = Math.min(ty, P(k)[0]);
  const xs: number[] = [];
  for (const [k, v] of parts) { const [y, x] = P(k); if (v === 'T' && y <= ty + 2) xs.push(x); }
  return [ty, pyRound(xs.reduce((a, b) => a + b, 0) / xs.length)];
}

function outlineColour(G: Pixels) {
  const edge: string[] = [];
  for (const [k, c] of G) { const [y, x] = P(k); if (NB4.some(([a, b]) => !G.has(K(y + a, x + b)))) edge.push(c); }
  return mode(edge);
}

type Lab = Map<string, 'T' | 'L' | 'R'>;
/** Which part of the body each garment pixel is on, in parado (the collar rows are core). */
function split(G: Pixels, parts: Parts): Lab {
  const body = [...parts];
  const [ty] = anchor(parts);
  let armTop = Infinity;
  for (const [k, v] of parts) if (v === 'L' || v === 'R') armTop = Math.min(armTop, P(k)[0]);
  const lab: Lab = new Map();
  for (const k of G.keys()) {
    const [y, x] = P(k);
    if (y <= ty + 4) { lab.set(k, 'T'); continue; }
    let v = parts.get(k);
    if (v === undefined) {
      let bd = Infinity;
      for (const [bk, bv] of body) { const [by, bx] = P(bk); const d = (by - y) ** 2 + (bx - x) ** 2; if (d < bd) { bd = d; v = bv; } }
      // a hood / collar falling on the shoulder moves with the neck
      if ((v === 'L' || v === 'R') && y <= armTop + 2) v = 'T';
    }
    const s = v![0] === 'H' ? v!.slice(-1) : v!;
    lab.set(k, s === 'L' || s === 'R' ? s : 'T');
  }
  return lab;
}

/** Chebyshev distance (up to maxd) from a set of pixels ("y,x" keys). */
function distTo(pts: Iterable<string>, maxd: number): Map<string, number> {
  const d = new Map<string, number>();
  let front: string[] = [];
  for (const p of pts) { d.set(p, 0); front.push(p); }
  for (let k = 1; k <= maxd; k++) {
    const next: string[] = [];
    for (const p of front) {
      const [y, x] = P(p);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        const q = K(y + a, x + b);
        if (!d.has(q)) { d.set(q, k); next.push(q); }
      }
    }
    front = next;
  }
  return d;
}

/** The garment's prenda.json (optional). */
/** color2: the colors of the garment's second color -> the gray each one is (they are drawn in other tones to tell them apart). */
export interface GarmentConfig { tipo?: 'holgada' | 'ajustada' | 'falda'; holgura?: number; color2?: Record<string, string> }
/** How far the garment may stick out of the body in other poses (0 = tight). */
export function looseness(G: Pixels, standParts: Parts, cfg: GarmentConfig = {}): number {
  if (cfg.tipo === 'ajustada') return 0;
  if (cfg.holgura !== undefined) return Math.max(0, Math.floor(cfg.holgura));
  const d = distTo(standParts.keys(), 6);
  let m = 0;
  for (const k of G.keys()) m = Math.max(m, d.get(k) ?? 6);
  return m;
}

// ---------------------------------------------------------------------------------------------
// Skeleton of an arm (leg): its centre line, measured from the shoulder (hip). Same as
// tools/esqueleto.py. A pixel is described by t (how far along, 1 = the wrist) and u (how many
// pixels to one side of the centre line), so a sleeve keeps its width and details while the arm
// bends, tilts or changes length, without saw-tooth edges.
const NB8 = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];

class Skeleton {
  region: Set<string>; d = new Map<string, number>(); C: [number, number][] = []; n = 0; L = 1;
  constructor(region: Iterable<string>, seeds: string[], end: Iterable<string> = []) {
    this.region = new Set(region);
    let q: string[] = [];
    for (const s of seeds) if (this.region.has(s) && !this.d.has(s)) { this.d.set(s, 0); q.push(s); }
    for (let h = 0; h < q.length; h++) {
      const p = q[h], [y, x] = P(p), dp = this.d.get(p)!;
      for (const [a, b] of NB8) {
        const nk = K(y + a, x + b);
        if (this.region.has(nk) && !this.d.has(nk)) { this.d.set(nk, dp + 1); q.push(nk); }
      }
    }
    if (!this.d.size) throw new Error('empty skeleton');
    let n = 0;
    for (const v of this.d.values()) n = Math.max(n, v + 1);
    const acc = Array.from({ length: n }, () => [0, 0, 0]);
    for (const [k, v] of this.d) { const [y, x] = P(k); acc[v][0] += y; acc[v][1] += x; acc[v][2] += 1; }
    const C: ([number, number] | null)[] = acc.map(([a, b, c]) => (c ? [a / c, b / c] : null));
    for (let k = 0; k < n; k++) if (!C[k]) C[k] = C[k - 1];
    for (let k = 0; k < n; k++) {
      const lo = Math.max(0, k - 1), hi = Math.min(n, k + 2);
      let sy = 0, sx = 0;
      for (let j = lo; j < hi; j++) { sy += C[j]![0]; sx += C[j]![1]; }
      this.C.push([sy / (hi - lo), sx / (hi - lo)]);
    }
    this.n = n;
    let L = Infinity;
    for (const e of end) { const v = this.d.get(e); if (v !== undefined) L = Math.min(L, v); }
    this.L = Math.max(L === Infinity ? n - 1 : L, 1);
  }
  frame(k: number): [[number, number], [number, number]] {
    k = Math.max(0, Math.min(this.n - 1, k));
    const a = Math.max(0, Math.trunc(k) - 2), b = Math.min(this.n - 1, Math.trunc(k) + 2);
    let dy = 1, dx = 0;
    if (a !== b) {
      dy = this.C[b][0] - this.C[a][0]; dx = this.C[b][1] - this.C[a][1];
      const m = Math.hypot(dy, dx) || 1;
      dy /= m; dx /= m;
    }
    return [[dy, dx], [dx, -dy]];
  }
  centre(k: number): [number, number] {
    k = Math.max(0, Math.min(this.n - 1, k));
    const i = Math.trunc(k), f = k - i, j = Math.min(this.n - 1, i + 1);
    return [this.C[i][0] * (1 - f) + this.C[j][0] * f, this.C[i][1] * (1 - f) + this.C[j][1] * f];
  }
  local(p: string, k: number): [number, number, number] {
    const c = this.centre(k), [[ay, ax], [ny, nx]] = this.frame(k), [y, x] = P(p);
    const vy = y - c[0], vx = x - c[1];
    return [k / this.L, vy * ny + vx * nx, vy * ay + vx * ax];
  }
  point(t: number, u: number, a: number): string {
    const k = t * this.L, c = this.centre(k), [[ay, ax], [ny, nx]] = this.frame(k);
    return K(Math.floor(c[0] + u * ny + a * ay + 0.5), Math.floor(c[1] + u * nx + a * ax + 0.5));
  }
}

/** Level of each pixel of pts (inside the region or up to maxd away from it). */
function nearestLevel(sk: Skeleton, pts: Iterable<string>, maxd: number): Map<string, number> {
  const lev = new Map(sk.d);
  let front = [...sk.d.keys()];
  for (let i = 0; i < maxd; i++) {
    const next = new Map<string, number>();
    for (const p of front) {
      const [y, x] = P(p), lp = lev.get(p)!;
      for (const [a, b] of NB8) {
        const nk = K(y + a, x + b);
        if (!lev.has(nk)) next.set(nk, Math.min(next.get(nk) ?? Infinity, lp));
      }
    }
    for (const [k, v] of next) lev.set(k, v);
    front = [...next.keys()];
  }
  const out = new Map<string, number>();
  for (const p of pts) { const v = lev.get(p); if (v !== undefined) out.set(p, v); }
  return out;
}

function limbSkeleton(parts: Parts, k: 'L' | 'R'): Skeleton | null {
  const region: string[] = [], hands: string[] = [];
  for (const [p, v] of parts) if (v === k || v === 'H' + k) { region.push(p); if (v === 'H' + k) hands.push(p); }
  if (!region.length) return null;
  let top = Infinity;
  for (const p of region) top = Math.min(top, P(p)[0]);
  try { return new Skeleton(region, region.filter((p) => P(p)[0] <= top + 1), hands); } catch { return null; }
}

/** A sleeve (or trouser leg) carried along the skeleton of this pose's arm (leg). */
function mapSleeve(px: Pixels, ssk: Skeleton, tmax: number, sparts: Parts, parts: Parts, k: 'L' | 'R', loose: number): Pixels {
  const res: Pixels = new Map();
  const sk = limbSkeleton(parts, k);
  if (!sk) return res;
  let n = 0, n0 = 0;
  for (const v of parts.values()) if (v === k) n++;
  for (const v of sparts.values()) if (v === k) n0++;
  if (n < 0.3 * n0) return res;      // the arm is hardly visible in this pose (behind): no sleeve
  const reach = loose + 1;
  const area = [...distTo(sk.region, reach).keys()];
  const lev = nearestLevel(sk, area, reach);
  for (const p of area) {
    const lv = lev.get(p);
    if (lv === undefined) continue;
    const [t, u, a] = sk.local(p, lv);
    if (t > tmax + 0.01) continue;
    const c = px.get(ssk.point(t, u, a));
    if (c !== undefined) res.set(p, c);
  }
  return res;
}

/** What makes a pose: its body ('o' outline, 'b' other, '.' empty) and its part map. */
export interface PoseBody { rows: string[]; parts: Parts; seated: boolean }

/**
 * A garment drawn on the stand pose (G, with stand's parts) redrawn on another pose.
 * Returns the garment's pixels in that pose. collar: the garment's first rows may stick out of the
 * body (a collar or hood); leg clothes have none.
 */
export function autoGarment(G: Pixels, stand: PoseBody, pose: PoseBody, collar = true, loose = 0, rigid = false): Pixels {
  const sparts = stand.parts, { parts, rows: body, seated } = pose;
  const lab = split(G, sparts);
  if (rigid) for (const k of lab.keys()) lab.set(k, 'T');
  const OL = outlineColour(G);
  const [sty, stx] = anchor(sparts), [ty, tx] = anchor(parts);
  const dy = ty - sty, dx = tx - stx;
  // 1 + 2: candidate pixels: the sleeves along the arms, then the torso moved like the neck
  const cand: Pixels = new Map();
  for (const k of ['L', 'R'] as const) {
    const px: Pixels = new Map();
    for (const [p, v] of lab) if (v === k) px.set(p, G.get(p)!);
    const ssk = limbSkeleton(sparts, k);
    if (!px.size || !ssk) continue;
    let tmax = 1;
    for (const [p, lv] of nearestLevel(ssk, px.keys(), 8)) tmax = Math.max(tmax, lv / ssk.L);
    for (const [p, c] of mapSleeve(px, ssk, tmax, sparts, parts, k, loose)) cand.set(p, c);
  }
  const sleeve = new Set(cand.keys());
  // an arm that is hardly visible (behind the body): covered with the cloth next to it
  const hidden = new Set<string>();
  for (const k of ['L', 'R'] as const) {
    let has = false, any = false;
    for (const [p, v] of lab) if (v === k) { any = true; break; }
    if (!any) continue;
    for (const p of sleeve) if (parts.get(p) === k) { has = true; break; }
    if (!has) for (const [p, v] of parts) if (v === k) hidden.add(p);
  }
  for (const [key, v] of lab) {
    if (v !== 'T') continue;
    const [y, x] = P(key), q = K(y + dy, x + dx), pq = parts.get(q);
    if ((pq === 'L' || pq === 'R' || pq === 'HL' || pq === 'HR') && (cand.has(q) || (!rigid && !sparts.has(key)))) continue;
    cand.set(q, G.get(key)!);
  }
  // 3: allowed area = the body of this pose
  let hem = -Infinity;
  for (const [key, v] of lab) if (v === 'T') hem = Math.max(hem, P(key)[0]);
  hem += dy;
  const hood = collar ? ty + 4 : ty - 1;
  const allowed = new Set<string>();
  for (const [p, v] of parts) {
    const y = P(p)[0];
    if (y <= hood) continue;
    if ((v === 'T' && y <= hem) || (v === 'G' && !seated && y <= hem)) allowed.add(p);
  }
  for (const p of sleeve) if (loose || parts.has(p)) allowed.add(p);
  for (const p of hidden) allowed.add(p);
  for (const p of cand.keys()) {
    const [y, x] = P(p);
    if (y > hood) continue;
    let near = false;
    for (let a = -2; a <= 2 && !near; a++) for (let b = -2; b <= 2 && !near; b++) if (parts.has(K(y + a, x + b))) near = true;
    if (near) allowed.add(p);
  }
  if (loose) {
    // loose clothes: what sticks out of the body on parado sticks out here too (up to `loose` px)
    const near = distTo(parts.keys(), loose);
    for (const p of cand.keys()) if (!parts.has(p) && near.has(p) && P(p)[0] > hood) allowed.add(p);
    for (const p of [...allowed]) {
      const v = parts.get(p);
      if (((v === 'HL' || v === 'HR') && !sleeve.has(p)) || (seated && v === 'G')) allowed.delete(p);
    }
  }
  if (rigid) {
    // a skirt: only its own pixels (moved), never grown down the legs
    const near = distTo(parts.keys(), Math.max(loose, 1));
    allowed.clear();
    for (const p of cand.keys()) {
      const v = parts.get(p);
      if (v === 'HL' || v === 'HR' || v === 'X' || !near.has(p)) continue;
      allowed.add(p);
    }
  }
  const g: Pixels = new Map();
  for (const p of allowed) if (cand.has(p)) g.set(p, cand.get(p)!);
  // holes inside a sleeve (an arm pixel surrounded by sleeve)
  for (const [p, v] of parts) {
    if ((v !== 'L' && v !== 'R') || g.has(p)) continue;
    const [y, x] = P(p);
    if (NB4.filter(([a, b]) => g.has(K(y + a, x + b))).length >= 3) allowed.add(p);
  }
  for (let it = 0; it < (rigid ? 0 : 12); it++) {
    const add: Pixels = new Map();
    for (const p of allowed) {
      if (g.has(p)) continue;
      const [y, x] = P(p);
      const nb = NB4.map(([a, b]) => g.get(K(y + a, x + b))).filter((c): c is string => !!c);
      const nb1 = nb.filter((c) => c !== OL);
      if (nb1.length) add.set(p, mode(nb1));
      else if (nb.length) add.set(p, nb[0]);
    }
    if (!add.size) break;
    for (const [p, c] of add) g.set(p, c);
  }
  // one-pixel holes (surrounded by garment)
  for (let it = 0; it < 2; it++) {
    const add: Pixels = new Map();
    let y0 = Infinity, y1 = -Infinity;
    for (const p of g.keys()) { const y = P(p)[0]; y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    for (let y = y0 - 1; y <= y1 + 1; y++) for (let x = 0; x < body[0].length; x++) {
      const p = K(y, x), v = parts.get(p);
      if (g.has(p) || ((v === 'HL' || v === 'HR') && !sleeve.has(p))) continue;
      const nb = NB4.map(([a, b]) => g.get(K(y + a, x + b))).filter((c): c is string => !!c);
      if (nb.length >= 3) { const nb1 = nb.filter((c) => c !== OL); add.set(p, mode(nb1.length ? nb1 : nb)); }
    }
    if (!add.size) break;
    for (const [p, c] of add) g.set(p, c);
  }
  // spikes: pixels outside the body that hardly touch the garment
  for (let it = 0; it < 2; it++) {
    const drop = [...g.keys()].filter((p) => { if (parts.has(p)) return false; const [y, x] = P(p); return NB4.filter(([a, b]) => g.has(K(y + a, x + b))).length <= 1; });
    for (const p of drop) g.delete(p);
  }
  // 4: outline on the garment's edge where the body has outline
  const H = body.length, W = body[0].length;
  const tail = (v: Part | undefined) => (v ?? '').slice(-1);
  const res: Pixels = new Map(g);
  for (const p of g.keys()) {
    if (!parts.has(p)) continue;
    const [y, x] = P(p);
    let edge = false;
    for (const [a, b] of NB4) {
      const qy = y + a, qx = x + b, q = K(qy, qx);
      if (g.has(q)) {
        if (body[y][x] === 'o' && 'LR'.includes(tail(parts.get(q))) && tail(parts.get(p)) === 'T' && body[qy][qx] !== 'o') edge = true;
        continue;
      }
      const pq = parts.get(q);
      if (!(qy >= 0 && qy < H && qx >= 0 && qx < W) || body[qy][qx] === '.' || pq === 'HL' || pq === 'HR' || pq === 'G' || pq === 'X') edge = true;
    }
    const below = K(y + 1, x);
    if (edge && (body[y][x] === 'o' || NB4.some(([a, b]) => { const v = parts.get(K(y + a, x + b)); return v === 'HL' || v === 'HR'; })
      || (parts.has(below) && !g.has(below) && parts.get(below) === 'G')))
      res.set(p, OL);
  }
  // the edges of what sticks out of the body (loose clothes): outline where the garment ends
  for (const p of g.keys()) {
    if (parts.has(p)) continue;
    const [y, x] = P(p);
    for (const [a, b] of NB4) {
      const qy = y + a, qx = x + b, q = K(qy, qx), pq = parts.get(q);
      if (!g.has(q) && (!(qy >= 0 && qy < H && qx >= 0 && qx < W) || body[qy][qx] === '.' || pq === 'HL' || pq === 'HR')) { res.set(p, OL); break; }
    }
  }
  return res;
}
