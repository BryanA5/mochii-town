/**
 * The sled race's rooms: the four places at the top of the mountain (1 to 4 riders) and the races running.
 * It knows nothing about sockets: `send` delivers a message to some players and `queues` says the places changed.
 *
 *   const sleds = new Sleds({ send: (ids, m) => …, queues: (q, racing) => …, here: (id) => … });
 *   on 'trineo': sleds.on(playerId, m)          on closing, changing map or being blocked out: sleds.leave(playerId)
 *   every 100 ms or so: sleds.tick()
 */
import { buildTrack, laneOf, Ride, LANES, SIZES, TICKS, COUNTDOWN_MS, RACE_MAX_MS, type Queues, type RaceClientMsg, type RaceServerMsg } from '../../shared/src/trineos.ts';

interface Race { ids: string[]; rides: Map<string, Ride>; start: number; arrived: string[]; gone: Set<string> }
export interface SledHooks {
  send: (ids: string[], m: RaceServerMsg) => void;
  /** The places changed: tell everyone at the top of the mountain. */
  queues: (q: Queues, racing: string[]) => void;
  /** Can this player join (connected, at the top of the mountain)? */
  here: (id: string) => boolean;
  /** Can these two race together (not blocked or hidden from each other)? Unset: always. */
  together?: (a: string, b: string) => boolean;
  now?: () => number;
  seed?: () => number;
}
/** A change may come this late (its sender's connection is slow) or this early (its clock runs ahead), in ticks. */
const LATE = TICKS * 1.5, EARLY = TICKS * 0.5;

export class Sleds {
  private places = new Map<number, string[]>(SIZES.map((n) => [n, []]));
  private races = new Set<Race>();
  private raceOf = new Map<string, Race>();
  private readonly hooks: SledHooks;
  constructor(hooks: SledHooks) { this.hooks = hooks; }
  private now() { return this.hooks.now?.() ?? Date.now(); }

  /** Who waits at each place. */
  get queues(): Queues { return Object.fromEntries([...this.places].map(([n, l]) => [n, [...l]])); }
  /** Everyone racing now. */
  get racing(): string[] { return [...this.raceOf.keys()]; }
  private tell() { this.hooks.queues(this.queues, this.racing); }
  isRacing(id: string) { return this.raceOf.has(id); }
  isWaiting(id: string) { return [...this.places.values()].some((l) => l.includes(id)); }

  on(id: string, m: RaceClientMsg): void {
    if (m.op === 'unir') this.join(id, m.n);
    else if (m.op === 'salir') this.leave(id);
    else if (m.op === 'carril') this.lane(id, m.k, m.c);
  }

  private join(id: string, n: number): void {
    const place = this.places.get(n);
    if (!place || this.raceOf.has(id) || place.includes(id) || !this.hooks.here(id)) return;
    this.unqueue(id);
    place.push(id);
    // the first n in line who can all race together (someone blocked waits for the next group)
    const ok = this.hooks.together ?? (() => true), group: string[] = [];
    for (const w of place) if (group.length < n && group.every((g) => ok(g, w))) group.push(w);
    if (group.length === n) { for (const g of group) place.splice(place.indexOf(g), 1); this.begin(group); }
    this.tell();
  }

  private unqueue(id: string): boolean {
    for (const l of this.places.values()) { const i = l.indexOf(id); if (i >= 0) { l.splice(i, 1); return true; } }
    return false;
  }

  private begin(ids: string[]): void {
    const seed = this.hooks.seed?.() ?? Math.floor(Math.random() * 2 ** 31), track = buildTrack(seed);
    const race: Race = { ids, rides: new Map(ids.map((id, i) => [id, new Ride(track, laneOf(i, ids.length))])), start: this.now() + COUNTDOWN_MS, arrived: [], gone: new Set() };
    this.races.add(race);
    for (const id of ids) this.raceOf.set(id, race);
    this.hooks.send(ids, { t: 'trineoInicio', seed, ids, ms: COUNTDOWN_MS });
  }

  private lane(id: string, k: number, c: number): void {
    const race = this.raceOf.get(id), ride = race?.rides.get(id);
    if (!race || !ride || !Number.isInteger(k) || !Number.isInteger(c) || c < 0 || c >= LANES) return;
    const tick = ((this.now() - race.start) * TICKS) / 1000;
    if (k < 0 || k > tick + EARLY || race.arrived.includes(id)) return;
    // too late: it counts from where the race is now, on every screen (the sender's too: it gets the same message)
    const at = Math.max(k, Math.floor(tick - LATE), ride.changes.at(-1)?.k ?? 0);
    ride.change(at, c);
    this.hooks.send(race.ids.filter((o) => !race.gone.has(o) && (o !== id || at !== k)), { t: 'trineoCarril', id, k: at, c });
  }

  /** Out of the place or the race (left, disconnected, went to another map). */
  leave(id: string): void {
    if (this.unqueue(id)) this.tell();
    const race = this.raceOf.get(id);
    if (!race) return;
    this.raceOf.delete(id); race.gone.add(id);
    this.hooks.send([id], { t: 'trineoFin' });
    this.hooks.send(race.ids.filter((o) => !race.gone.has(o)), { t: 'trineoSale', id });
    if (race.gone.size === race.ids.length) this.races.delete(race);
    this.tell();
  }

  /** Brings the races up to now and announces who arrives. A bit behind, so late lane changes still count. */
  tick(): void {
    const now = this.now();
    for (const race of this.races) {
      const over = now - race.start > RACE_MAX_MS, tick = Math.floor(((now - race.start) * TICKS) / 1000 - LATE / 3);
      if (tick > 0) {
        const fresh: string[] = [];
        for (const [id, ride] of race.rides) if (!race.gone.has(id) && !race.arrived.includes(id) && ride.goTo(tick).done !== null) fresh.push(id);
        fresh.sort((a, b) => race.rides.get(a)!.r.done! - race.rides.get(b)!.r.done!);
        for (const id of fresh) {
          race.arrived.push(id);
          this.hooks.send(race.ids.filter((o) => !race.gone.has(o)), { t: 'trineoMeta', id, ms: race.rides.get(id)!.r.done!, pos: race.arrived.length });
        }
      }
      if (over) for (const id of race.ids) if (!race.gone.has(id)) this.leave(id);
    }
  }
}

