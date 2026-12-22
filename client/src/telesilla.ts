/**
 * The chairlift (layer "telesilla" of a map: a polyline of the wheel's middle, the posts' heads and where the cable
 * leaves the map; "altos" = how high each point is over the ground). Two cables, the big wheel and the chairs hanging
 * from them. It stands still with a chair waiting in front of the station; whoever sits makes it move one chair
 * forward, so the next one arrives as they go. It is the same on every screen: only "who sat down" is sent.
 */
import { drawCharacter, getFrame } from './sprites.ts';
import type { Appearance } from '../../shared/src/character.ts';

const PNG = import.meta.glob('../../assets/trineos/{silla-atras,silla-frente,rueda-1,rueda-2,rueda-3,rueda-4}.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const img = (n: string) => { const im = new Image(); im.src = PNG[`../../assets/trineos/${n}.png`] ?? ''; return im; };
const BACK = img('silla-atras'), FRONT = img('silla-frente'), WHEEL = [1, 2, 3, 4].map((k) => img(`rueda-${k}`));

/** The wheel's half width and height, how far each cable hangs from a post's middle, and the chair picture's marks. */
const RX = 30, RY = 11, SIDE = 24, CABLE = '#33324e', CABLE_LIGHT = '#6f7596';
const CHAIR_X = 36, CHAIR_Y = 4, FEET = 93;
/** Between chairs along the cable (px): also how far each ride goes. */
export const CHAIR_GAP = 236;
/** A ride's time (ms): the chair leaves with you, or brings you. */
export const RIDE_MS = 4300;
/** Someone who sits while it is moving waits for the next chair this long after it stops. */
const PAUSE_MS = 250;

export interface LiftRoute { pts: [number, number][]; altos: number[] }
type P = [x: number, y: number, ground: number];
/** Something to draw, sorted by y (the ground under it) with the characters; box: where it draws (world px). */
export interface LiftItem { y: number; box: [number, number, number, number]; draw: (ctx: CanvasRenderingContext2D, toScreen: (x: number, y: number) => number[], scale: number) => void }
interface RideOn { id: string; t0: number; arriving: boolean }

/** Slow, steady, slow. */
const ease = (t: number) => { const a = 0.22; return t <= 0 ? 0 : t >= 1 ? 1 : t < a ? (t * t) / (2 * a * (1 - a)) : t > 1 - a ? 1 - ((1 - t) * (1 - t)) / (2 * a * (1 - a)) : (t - a / 2) / (1 - a); };

export class Lift {
  /** Where the feet are when you sit on the waiting chair (world px). */
  readonly seat: { x: number; y: number };
  private readonly out: P[]; private readonly back: P[];
  private readonly outS: number[]; private readonly backS: number[];
  private readonly wires: { pts: P[] }[];
  private readonly wheel: [number, number]; private readonly base: number;
  private rides: RideOn[] = [];
  /** Rides done before those in the list: how far the chairs are. */
  private turned = 0;

  constructor(route: LiftRoute) {
    const [cx, cy] = route.pts[0], alto = route.altos[0] ?? 100;
    this.wheel = [cx, cy]; this.base = cy + alto;
    // where the cables leave the wheel: its points with the cable's direction
    const dx = route.pts[1][0] - cx, dy = route.pts[1][1] - cy, t = Math.atan2(-RY * dx, RX * dy);
    const rim = (a: number): P => [cx + RX * Math.cos(a), cy + RY * Math.sin(a) + 3, this.base + RY * Math.sin(a)];
    const side = [t, t + Math.PI].map((a) => ({ a, x: Math.cos(a) }));
    // the chairs go round from the front towards the side the cable goes to
    const goRight = dx > 0, out = side.reduce((a, b) => ((goRight ? b.x > a.x : b.x < a.x) ? b : a)), back = side.find((s) => s !== out)!;
    const line = (from: { a: number; x: number }): P[] => {
      const s = Math.sign(from.x) || 1, p: P[] = [rim(from.a)];
      for (let i = 1; i < route.pts.length; i++) {
        const [x, y] = route.pts[i], a = route.altos[i] ?? alto, q: P = [x + s * SIDE, y, y + a], o = p[p.length - 1], n = Math.max(2, Math.ceil(Math.hypot(q[0] - o[0], q[1] - o[1]) / 16)), sag = Math.min(9, n * 0.7);
        for (let k = 1; k <= n; k++) { const f = k / n; p.push([o[0] + (q[0] - o[0]) * f, o[1] + (q[1] - o[1]) * f + sag * 4 * f * (1 - f), o[2] + (q[2] - o[2]) * f]); }
      }
      return p;
    };
    const wOut = line(out), wBack = line(back);
    const arc = (to: number): P[] => { let d = to - Math.PI / 2; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return Array.from({ length: 13 }, (_, k) => rim(Math.PI / 2 + (d * k) / 12)); };
    this.out = [...arc(out.a), ...wOut.slice(1)]; this.back = [...arc(back.a), ...wBack.slice(1)];
    const lens = (p: P[]) => { const s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return s; };
    this.outS = lens(this.out); this.backS = lens(this.back);
    this.wires = [{ pts: wOut }, { pts: wBack }];
    const f = this.at(0)!;
    this.seat = { x: Math.round(f[0]), y: Math.round(f[1] - CHAIR_Y + FEET + 4) };
  }

  /** The cable's point at s px from the waiting chair (> 0: going away, < 0: still coming); null = out of the map. */
  private at(s: number): P | null {
    const p = s >= 0 ? this.out : this.back, l = s >= 0 ? this.outS : this.backS, d = Math.abs(s);
    if (d > l[l.length - 1]) return null;
    let i = 1; while (i < l.length - 1 && l[i] < d) i++;
    const f = (d - l[i - 1]) / Math.max(1e-6, l[i] - l[i - 1]), a = p[i - 1], b = p[i];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  }

  /** Someone sits on the waiting chair and goes (or arrives on the next one). Their ride starts now, or when the one before ends. */
  ride(id: string, now: number, arriving = false) {
    this.tidy(now);
    if (this.rides.some((r) => r.id === id)) return;
    const last = this.rides[this.rides.length - 1];
    this.rides.push({ id, arriving, t0: Math.max(now, last ? last.t0 + RIDE_MS + PAUSE_MS : 0) });
  }
  /** They left the game or the map. */
  drop(id: string) { for (const r of this.rides) if (r.id === id) r.id = ''; }
  /** Their ride: waiting for the chair, on it (0..1), or null when they have none (or it ended). */
  progress(id: string, now: number): number | null {
    const r = this.rides.find((k) => k.id === id);
    if (!r) return null;
    const t = (now - r.t0) / RIDE_MS;
    return t >= 1 ? null : Math.max(0, t);
  }
  /** When their ride ends (0 = none). */
  endOf(id: string) { const r = this.rides.find((k) => k.id === id); return r ? r.t0 + RIDE_MS : 0; }
  /** Where a rider's feet are now (for the camera and their name); null = not riding. */
  riderAt(id: string, now: number): { x: number; y: number } | null {
    const r = this.rides.find((k) => k.id === id), t = r ? (now - r.t0) / RIDE_MS : 2;
    if (!r || t >= 1 || t < 0) return null;
    const p = this.at((ease(t) - (r.arriving ? 1 : 0)) * CHAIR_GAP);
    return p ? { x: p[0], y: p[1] - CHAIR_Y + FEET + 4 } : null;
  }
  /** Not standing where they are: on a chair, or about to appear on one. */
  hides(id: string, now: number) { const r = this.rides.find((k) => k.id === id); return !!r && (r.arriving || now >= r.t0) && now < r.t0 + RIDE_MS; }
  /** Is it moving? (its sound) */
  moving(now: number) { return this.rides.some((r) => now >= r.t0 && now < r.t0 + RIDE_MS); }
  private tidy(now: number) { while (this.rides.length && now >= this.rides[0].t0 + RIDE_MS) { this.rides.shift(); this.turned++; } }

  /** What to draw now. app: a rider's looks by id (null: not here any more). */
  items(now: number, app: (id: string) => Appearance | null): LiftItem[] {
    this.tidy(now);
    const cur = this.rides[0], t = cur ? ease((now - cur.t0) / RIDE_MS) : 0, off = t * CHAIR_GAP, out: LiftItem[] = [];
    // the cables, in short stretches (each one sorted by the ground under it)
    for (const w of this.wires) for (let i = 1; i < w.pts.length; i++) {
      const a = w.pts[i - 1], b = w.pts[i], x0 = Math.min(a[0], b[0]) - 1, y0 = Math.min(a[1], b[1]) - 1;
      out.push({ y: Math.min(a[2], b[2]), box: [Math.floor(x0), Math.floor(y0), Math.ceil(Math.abs(a[0] - b[0])) + 3, Math.ceil(Math.abs(a[1] - b[1])) + 4], draw: (ctx, to, s) => {
        const n = Math.max(1, Math.round(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]))));
        for (let k = 0; k < n; k++) { const [x, y] = to(Math.round(a[0] + ((b[0] - a[0]) * k) / n), Math.round(a[1] + ((b[1] - a[1]) * k) / n)); ctx.fillStyle = CABLE_LIGHT; ctx.fillRect(x, y - s, s, s); ctx.fillStyle = CABLE; ctx.fillRect(x, y, s, s); }
      } });
    }
    // the wheel turns over the station's own (still) one
    const w = WHEEL[Math.floor((this.turned * CHAIR_GAP + off) / 4) % 4], [cx, cy] = this.wheel;
    out.push({ y: this.base + 0.25, box: [cx - 35, cy - 16, 70, 40], draw: (ctx, to, s) => { const [x, y] = to(cx - 35, cy - 16); if (w.complete && w.width) ctx.drawImage(w, x, y, w.width * s, w.height * s); } });
    // the chairs; the rider goes on the one that was waiting, or comes on the one before
    const n0 = Math.ceil((-this.backS[this.backS.length - 1] - off) / CHAIR_GAP), n1 = Math.floor((this.outS[this.outS.length - 1] - off) / CHAIR_GAP);
    for (let n = n0; n <= n1; n++) {
      const p = this.at(n * CHAIR_GAP + off);
      if (!p) continue;
      const who = cur && now >= cur.t0 && n === (cur.arriving ? -1 : 0) ? app(cur.id) : null;
      // the still chairs sway a little in the wind; the waiting one does not
      const sway = n === 0 && !cur ? 0 : Math.round(Math.sin(now / 900 + n * 1.9) * 0.8), x0 = Math.round(p[0]) - CHAIR_X + sway, y0 = Math.round(p[1]) - CHAIR_Y;
      out.push({ y: p[2] + 1, box: [x0 - 30, y0 - 20, 132, 130], draw: (ctx, to, s) => {
        const [x, y] = to(x0, y0);
        if (!BACK.complete || !BACK.width) return;
        ctx.drawImage(BACK, x, y, BACK.width * s, BACK.height * s);
        if (who) drawCharacter(ctx, who, 'sit', x + (CHAIR_X + 2) * s, y + (FEET + 1) * s, s, 1, false, 0, { noShadow: true });
        ctx.drawImage(FRONT, x, y, FRONT.width * s, FRONT.height * s);
      } });
    }
    return out;
  }
}
/** Ready before the first ride (its frame is made once). */
export const warmRider = (app: Appearance) => void getFrame(app, 'sit', false, 0, { noShadow: true }, true);
