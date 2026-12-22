/**
 * The sled race (minigame at the top of the mountain): the track, the ride and the messages. Shared by the
 * client (draws it) and the server (starts it, relays the lane changes and decides the places).
 *
 * Everything is decided by the seed and each rider's lane changes: the same seed gives the same track, and the same
 * changes give the same ride on every screen, tick by tick. So the network only carries lane changes, never positions,
 * and nobody can finish faster than their own lane changes allow.
 *
 * Track axes: u = px down the track, lanes 0 (the lower one on screen) to 3 (the upper one).
 */
export const LANES = 4;
/** Ticks per second of the ride (independent of the frame rate). */
export const TICKS = 60;
/** From 'carreraInicio' to the start (3, 2, 1). */
export const COUNTDOWN_MS = 3600;
/** A race that lasts this long is over for whoever has not arrived. */
export const RACE_MAX_MS = 150_000;

/** px per second: the usual speed, on the ice's push, and through soft snow. */
export const SPEED = 215, SPEED_ICE = 345, SPEED_SNOW = 105;
/** Seconds: a fall (down, then up again), the ice's push, the soft snow, the jump over a trunk, a lane change. */
export const FALL_S = 2, ICE_S = 1.35, SNOW_S = 0.55, JUMP_S = 0.72, LANE_S = 0.17;
/** How far the finish line is, and how far one slides on after it. */
export const TRACK_LEN = 9600, RUNOUT = 330;
/** The sled's front, ahead of its middle: what touches the things. */
export const NOSE = 22;

export type PieceKind = 'roca' | 'tronco' | 'monticulo' | 'hielo';
/** lanes: where it is; a trunk crosses them all, and lanes are its snow ramps (where you can pass). */
export interface Piece { u: number; kind: PieceKind; lanes: number[]; v: number }

/** mulberry32: a small seeded generator (the same numbers everywhere). */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The track of a seed: rows of things, closer together towards the end; every row leaves a way through. */
export function buildTrack(seed: number): Piece[] {
  const rnd = seeded(seed), out: Piece[] = [];
  const int = (n: number) => Math.floor(rnd() * n);
  const some = (n: number, from = [0, 1, 2, 3]) => { const l = [...from], r: number[] = []; while (r.length < n && l.length) r.push(l.splice(int(l.length), 1)[0]); return r.sort(); };
  const put = (u: number, kind: PieceKind, lanes: number[]) => { if (lanes.length) out.push({ u: Math.round(u), kind, lanes, v: int(6) }); };
  let u = 620, last = '';
  while (u < TRACK_LEN - 420) {
    const hard = u / TRACK_LEN;                                  // 0 at the start, 1 at the end
    let r = rnd();
    if (last === 'tronco' && r < 0.3) r = 0.3 + rnd() * 0.7;     // never two trunks in a row
    if (r < 0.3) {
      // a trunk with one ramp (two at the beginning)
      put(u, 'tronco', some(rnd() < 0.55 - hard * 0.5 ? 2 : 1));
      last = 'tronco'; u += 60;
    } else if (r < 0.62) {
      // rocks: one or two lanes, three towards the end; sometimes ice in a free lane
      const n = 1 + (rnd() < 0.35 + hard * 0.45 ? 1 : 0) + (rnd() < hard * 0.38 ? 1 : 0), rocks = some(n);
      put(u, 'roca', rocks);
      const free = [0, 1, 2, 3].filter((l) => !rocks.includes(l));
      if (rnd() < 0.34) put(u + 40, 'hielo', some(1, free));
      last = 'roca';
    } else if (r < 0.8) {
      // soft snow in one to three lanes, often with a rock beside it
      const soft = some(1 + int(3)), free = [0, 1, 2, 3].filter((l) => !soft.includes(l));
      put(u, 'monticulo', soft);
      if (free.length > 1 && rnd() < 0.5) put(u + 6, 'roca', some(1, free));
      last = 'monticulo';
    } else {
      // ice, sometimes two in different lanes one after the other
      const a = some(1);
      put(u, 'hielo', a);
      if (rnd() < 0.4) { u += 150; put(u, 'hielo', some(1, [0, 1, 2, 3].filter((l) => Math.abs(l - a[0]) === 1))); }
      last = 'hielo';
    }
    u += 330 - 85 * hard + rnd() * 70;
  }
  return out.sort((a, b) => a.u - b.u);
}

export interface Rider {
  /** Ticks since the start. */
  k: number;
  u: number; speed: number;
  /** Lane asked for, and where the sled is between lanes (0..3). */
  lane: number; at: number;
  /** Seconds left of each thing (0 = not happening). */
  fall: number; ice: number; snow: number; jump: number;
  /** Next piece to meet. */
  next: number;
  /** Milliseconds it took to reach the finish line; null = still racing. */
  done: number | null;
  /** How many falls (for the end panel). */
  falls: number;
  /** The last thing that happened, for sounds and effects: its kind and tick. */
  ev: { kind: PieceKind | 'meta' | 'salto'; k: number } | null;
}
/** A rider at the start line. */
export const newRider = (lane: number): Rider => ({ k: 0, u: 0, speed: 0, lane, at: lane, fall: 0, ice: 0, snow: 0, jump: 0, next: 0, done: null, falls: 0, ev: null });

const DT = 1 / TICKS;
const less = (v: number) => Math.max(0, v - DT);

/** One tick of the ride. */
export function stepRider(r: Rider, track: readonly Piece[]): void {
  r.k++;
  if (r.fall > 0) {
    // tumbles past what it hit, then sits in the snow until the time is over
    const t = FALL_S - r.fall;
    r.speed = t < 0.6 ? 125 * (1 - t / 0.6) : 0;
    r.u += r.speed * DT;
    r.fall = less(r.fall);
    if (r.fall < 1e-9) { r.fall = 0; r.speed = 60; }
    while (r.next < track.length && track[r.next].u - NOSE <= r.u) r.next++;
    return;
  }
  // between lanes (not in the air)
  if (r.jump <= 0) {
    const d = r.lane - r.at, s = DT / LANE_S;
    r.at = Math.abs(d) <= s ? r.lane : r.at + Math.sign(d) * s;
  }
  const want = r.done !== null ? 0 : r.ice > 0 ? SPEED_ICE : r.snow > 0 ? SPEED_SNOW : SPEED;
  const acc = r.done !== null ? 175 : want > r.speed ? (r.ice > 0 ? 900 : 190) : r.snow > 0 ? 1400 : 240;
  r.speed = want > r.speed ? Math.min(want, r.speed + acc * DT) : Math.max(want, r.speed - acc * DT);
  const before = r.u;
  r.u += r.speed * DT;
  r.ice = less(r.ice); r.snow = less(r.snow); r.jump = less(r.jump);
  if (r.done === null && r.u >= TRACK_LEN) {
    r.done = Math.round(((r.k - 1 + (TRACK_LEN - before) / Math.max(1e-6, r.u - before)) * 1000) / TICKS);
    r.ev = { kind: 'meta', k: r.k };
    return;
  }
  const lane = Math.round(r.at);
  while (r.next < track.length && track[r.next].u - NOSE <= r.u) {
    const p = track[r.next++];
    if (r.done !== null) continue;
    const here = p.lanes.includes(lane);
    if (p.kind === 'tronco' && here) { r.jump = JUMP_S; r.speed = Math.max(r.speed, SPEED * 1.18); r.ev = { kind: 'salto', k: r.k }; continue; }
    if (p.kind === 'tronco' ? !here : p.kind === 'roca' && here) {
      r.fall = FALL_S; r.falls++; r.ice = r.snow = r.jump = 0; r.at = lane; r.lane = lane;
      r.ev = { kind: p.kind, k: r.k };
      return;
    }
    if (!here) continue;
    if (p.kind === 'monticulo') { r.snow = SNOW_S; r.ice = 0; }
    else r.ice = ICE_S;
    r.ev = { kind: p.kind, k: r.k };
  }
}

/** The lane where rider i of n starts: 1 and 2 riders in the middle, 3 in the first three, 4 in all. */
export const laneOf = (i: number, n: number) => (n <= 2 ? i + 1 : i);

/** A lane change: at tick k, towards lane c. */
export interface LaneChange { k: number; c: number }

/**
 * A rider with their lane changes: goTo(tick) brings the ride there. A change that arrives late (from the network)
 * rides again from the last saved point before it.
 */
export class Ride {
  r: Rider;
  readonly changes: LaneChange[] = [];
  private i = 0;
  private saved: { r: Rider; i: number }[] = [];
  readonly track: readonly Piece[];
  constructor(track: readonly Piece[], lane: number) { this.track = track; this.r = newRider(lane); this.saved.push({ r: { ...this.r }, i: 0 }); }

  /** A lane change at tick k (it counts from the next tick). */
  change(k: number, c: number): void {
    if (!Number.isInteger(k) || !Number.isInteger(c) || c < 0 || c >= LANES) return;
    const list = this.changes;
    let at = list.length;
    while (at && list[at - 1].k > k) at--;
    list.splice(at, 0, { k, c });
    if (k >= this.r.k) return;
    const now = this.r.k;
    while (this.saved.length > 1 && this.saved[this.saved.length - 1].r.k > k) this.saved.pop();
    const s = this.saved[this.saved.length - 1];
    this.r = { ...s.r }; this.i = s.i;
    this.goTo(now);
  }

  goTo(k: number): Rider {
    while (this.r.k < k) {
      // while falling, what is pressed is not kept: it is asked for again on getting up
      while (this.i < this.changes.length && this.changes[this.i].k <= this.r.k) { const c = this.changes[this.i++].c; if (this.r.fall <= 0 && this.r.done === null) this.r.lane = c; }
      stepRider(this.r, this.track);
      if (this.r.k % 60 === 0) this.saved.push({ r: { ...this.r }, i: this.i });
    }
    return this.r;
  }
}

/** Order of the riders: those who arrived by time, then the rest by how far they are. Ids, first to last. */
export function standings(riders: Iterable<readonly [id: string, r: Rider]>): string[] {
  return [...riders].sort(([, a], [, b]) =>
    a.done !== null && b.done !== null ? a.done - b.done : a.done !== null ? -1 : b.done !== null ? 1 : b.u - a.u).map(([id]) => id);
}

// ---------------- messages (added to ClientMsg / ServerMsg in protocol.ts)

/** The start places at the top of the mountain: one for each number of riders. */
export const SIZES = [1, 2, 3, 4] as const;
/** Who waits at each place, in order (the first gets lane 0…). A race already running is not here: nobody can join it. */
export type Queues = Record<number, string[]>;

export type RaceClientMsg =
  /** Joins the place for `n` riders (for 1, the race starts right away). */
  | { t: 'trineo'; op: 'unir'; n: number }
  /** Leaves the place, or the race. */
  | { t: 'trineo'; op: 'salir' }
  /** A lane change at tick k of the ride. */
  | { t: 'trineo'; op: 'carril'; k: number; c: number };

export type RaceServerMsg =
  /** Who waits at each place, and who is racing now (to everyone at the top of the mountain, whenever it changes and on arriving there). */
  | { t: 'trineoCola'; q: Queues; r: string[] }
  /** Your race starts in `ms`: the riders by lane (0…). */
  | { t: 'trineoInicio'; seed: number; ids: string[]; ms: number }
  | { t: 'trineoCarril'; id: string; k: number; c: number }
  /** A rider reached the finish line (by the server's ride): time and place. */
  | { t: 'trineoMeta'; id: string; ms: number; pos: number }
  /** A rider left the race. */
  | { t: 'trineoSale'; id: string }
  /** You are out of the race (it ended, or you left): back at the top of the mountain. */
  | { t: 'trineoFin' };

// ---------------- the chairlift
export type LiftClientMsg =
  /** Sits on the waiting chair (at its door): everyone on the map sees the ride; 'enter' comes when it ends. */
  { t: 'silla' };
export type LiftServerMsg =
  /** A player sat on the chair, or arrives on one (just after their 'map' / 'add'). */
  { t: 'silla'; id: string; llega?: 1 };
/** Is (x, y) at the station of this map's chairlift? (its door is the lift's, not a plain one) */
export const atLift = (m: { telesilla?: { pts: [number, number][]; altos: number[] } }, x: number, y: number) =>
  !!m.telesilla && Math.hypot(x - m.telesilla.pts[0][0], y - (m.telesilla.pts[0][1] + (m.telesilla.altos[0] ?? 0))) < 72;
