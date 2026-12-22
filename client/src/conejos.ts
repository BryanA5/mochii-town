import type { World } from '../../shared/src/world.ts';
import sheetUrl from '../../assets/sprites/conejos/conejo.png?url';

/**
 * The little snow rabbits. A few of them come out of the snow now and then, look around, wash their face, hop here and
 * there (never through anything: the same collisions as the players) and dig themselves in again. Nothing goes over the
 * network: each visit is made from its number (the server's clock) as seed, so everyone sees the same rabbits. If
 * somebody gets close, the rabbit runs away and digs in.
 */
const W = 28, H = 24, FOOT = 22, MID = 13;
/** Frames of conejo.png (tools/conejos/conejos.py). */
const SIT = 0, BLINK = 1, EAR = 2, UP = 3, WASH = 4, HOP = [5, 6, 7], OUT = [8, 9];
/** Rabbits a map can have at once: one per this many px² of snow, at most MAX. */
const AREA = 420_000, MAX = 6;
/** A rabbit's turn (ms), and how likely it is that it comes out in it. */
const TURN = 52_000, CHANCE = 0.62;
const HOP_MS = 270, HOP_PX = 26, HOP_UP = 6;
/** How close somebody may get (world px). */
const SHY = 44;

const sheet = new Image();
sheet.src = sheetUrl;

type Kind = 'out' | 'sit' | 'ear' | 'wash' | 'hop' | 'in';
interface Step { k: Kind; t0: number; t1: number; x0: number; y0: number; x1: number; y1: number; f: 1 | -1 }
interface Visit { n: number; steps: Step[]; fled: boolean }

/** Random numbers from a seed (mulberry32). */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (s: string) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

/** Can a rabbit be here? On the ground, off the ice, and where a player could stand. */
const free = (w: World, x: number, y: number) => !w.feetBlocked(x, y) && !w.isOnIce(x, y);
/** One hop from (x, y): where it lands, or null if something is in the way. */
function hop(w: World, x: number, y: number, a: number): [number, number] | null {
  const dx = Math.cos(a) * HOP_PX, dy = Math.sin(a) * HOP_PX * 0.7;
  // and a little further, so it never lands with its nose in a wall
  for (let k = 1; k <= 16; k++) if (!free(w, x + (dx * k) / 13, y + (dy * k) / 13)) return null;
  return [x + dx, y + dy];
}

function makeVisit(w: World, n: number, slot: number): Visit {
  const start = n * TURN + slot * (TURN / MAX);
  const r = rng(hash(`${w.name}/${slot}/${n}`)), steps: Step[] = [], visit = { n, steps, fled: false };
  if (r() > CHANCE) return visit;
  let x = 0, y = 0, ok = false;
  for (let k = 0; k < 40 && !ok; k++) { x = 30 + r() * (w.w - 60); y = 40 + r() * (w.h - 60); ok = w.onSnow(x, y) && free(w, x, y) && free(w, x, y - 8) && free(w, x - 12, y) && free(w, x + 12, y); }
  if (!ok) return visit;
  let t = start + r() * 8000, f: 1 | -1 = r() < 0.5 ? 1 : -1;
  const still = (k: Kind, ms: number) => { steps.push({ k, t0: t, t1: t + ms, x0: x, y0: y, x1: x, y1: y, f }); t += ms; };
  const run = (hops: number) => {
    let a = r() * Math.PI * 2;
    for (let k = 0; k < hops; k++) {
      let to = hop(w, x, y, a);
      // something in the way: turns
      for (let q = 0; q < 6 && !to; q++) { a += 0.9 + r() * 0.8; to = hop(w, x, y, a); }
      if (!to) return;
      if (Math.abs(to[0] - x) > 3) f = to[0] > x ? 1 : -1;
      steps.push({ k: 'hop', t0: t, t1: t + HOP_MS, x0: x, y0: y, x1: to[0], y1: to[1], f });
      [x, y] = to; t += HOP_MS;
      a += (r() - 0.5) * 0.6;
    }
  };
  still('out', 900);
  const end = start + TURN - 11500;
  while (t < end) {
    still('sit', 900 + r() * 2200);
    const what = r();
    if (what < 0.3) still('ear', 700 + r() * 500);
    else if (what < 0.6) still('wash', 1600 + r() * 1800);
    run(2 + Math.floor(r() * 6));
  }
  // it digs in on the snow, not on a path
  for (let k = 0; k < 6 && !w.onSnow(x, y); k++) run(2);
  still('sit', 700);
  still('in', 800);
  return visit;
}

export interface RabbitItem {
  y: number;
  box: [number, number, number, number];
  draw: (ctx: CanvasRenderingContext2D, toScreen: (x: number, y: number) => number[], scale: number) => void;
}

export class Conejos {
  private name = '';
  private count = 0;
  private visits: (Visit | null)[] = [];

  /** Those out now. clock: the server's time (ms); people: where the players are. */
  items(w: World, clock: number, people: [number, number][]): RabbitItem[] {
    if (w.name !== this.name) {
      this.name = w.name;
      let snow = 0;
      for (let y = 16; y < w.h; y += 32) for (let x = 16; x < w.w; x += 32) if (w.onSnow(x, y)) snow++;
      this.count = Math.min(MAX, Math.ceil((snow * 1024) / AREA));
      this.visits = Array.from({ length: this.count }, () => null);
    }
    const out: RabbitItem[] = [];
    for (let i = 0; i < this.count; i++) {
      const n = Math.floor((clock - i * (TURN / MAX)) / TURN);
      let v = this.visits[i];
      if (!v || v.n !== n) v = this.visits[i] = makeVisit(w, n, i);
      const s = v.steps.find((q) => clock >= q.t0 && clock < q.t1);
      if (!s) continue;
      const k = (clock - s.t0) / (s.t1 - s.t0), x = s.x0 + (s.x1 - s.x0) * k, y = s.y0 + (s.y1 - s.y0) * k;
      if (!v.fled && s.k !== 'in' && s.k !== 'out') {
        const near = people.find(([px, py]) => Math.hypot(px - x, (py - y) * 1.3) < SHY);
        if (near) this.flee(w, v, s, x, y, near, clock);
      }
      out.push(this.item(s, k, x, y));
    }
    return out;
  }

  /** Runs from `from` the way with most room, and digs in. */
  private flee(w: World, v: Visit, s: Step, x: number, y: number, from: [number, number], clock: number) {
    const away = Math.atan2(y - from[1], x - from[0]);
    let best: [number, number][] = [];
    for (const d of [0, 0.5, -0.5, 1, -1, 1.6, -1.6]) {
      const path: [number, number][] = [];
      let at: [number, number] | null = [x, y];
      for (let k = 0; k < 9 && (at = hop(w, at[0], at[1], away + d)); k++) path.push(at);
      if (path.length > best.length + 1 || !best.length) best = path;
    }
    v.fled = true;
    const steps: Step[] = [];
    let t = clock, f = s.f, px = x, py = y;
    for (const [nx, ny] of best) {
      if (Math.abs(nx - px) > 3) f = nx > px ? 1 : -1;
      steps.push({ k: 'hop', t0: t, t1: t + HOP_MS * 0.72, x0: px, y0: py, x1: nx, y1: ny, f });
      t += HOP_MS * 0.72; px = nx; py = ny;
    }
    steps.push({ k: 'in', t0: t, t1: t + 700, x0: px, y0: py, x1: px, y1: py, f });
    v.steps = steps;
  }

  private item(s: Step, k: number, x: number, y: number): RabbitItem {
    let frame = SIT, up = 0;
    const ms = k * (s.t1 - s.t0);
    if (s.k === 'sit') frame = (ms + s.x0 * 7) % 2300 < 130 ? BLINK : SIT;
    else if (s.k === 'ear') frame = Math.floor(ms / 170) % 2 ? EAR : SIT;
    else if (s.k === 'wash') frame = ms < 260 || s.t1 - s.t0 - ms < 260 || Math.floor(ms / 190) % 2 ? UP : WASH;
    else if (s.k === 'hop') { frame = HOP[k < 0.25 ? 0 : k < 0.7 ? 1 : 2]; up = Math.round(Math.sin(Math.PI * k) * HOP_UP); }
    else { const q = s.k === 'out' ? k : 1 - k; frame = q < 0.45 ? OUT[0] : q < 0.85 ? OUT[1] : SIT; }
    const buried = OUT.includes(frame), rx = Math.round(x), ry = Math.round(y);
    return {
      y: ry, box: [rx - 16, ry - 32, 32, 36],
      draw: (ctx, toScreen, scale) => {
        if (!sheet.complete || !sheet.naturalWidth) return;
        const [sx, sy] = toScreen(rx, ry);
        if (!buried) {
          // the soft shadow on the ground, smaller while it is in the air
          ctx.fillStyle = 'rgba(28,36,64,0.2)';
          const r = up > 3 ? 7 : 9;
          ctx.fillRect(sx - r * scale, sy - scale, (r * 2 + 1) * scale, scale);
          ctx.fillRect(sx - (r + 1) * scale, sy, (r * 2 + 3) * scale, scale);
          ctx.fillRect(sx - (r - 1) * scale, sy + scale, (r * 2 - 1) * scale, scale);
        }
        const top = sy - (FOOT - 1 + up) * scale;
        if (s.f === 1) { ctx.drawImage(sheet, frame * W, 0, W, H, sx - MID * scale, top, W * scale, H * scale); return; }
        ctx.save();
        ctx.translate(sx + (MID + 1) * scale, top);
        ctx.scale(-1, 1);
        ctx.drawImage(sheet, frame * W, 0, W, H, 0, 0, W * scale, H * scale);
        ctx.restore();
      },
    };
  }
}
