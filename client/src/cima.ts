/**
 * The mountain in the game: riding the chairlift (both maps), and the sled race's places at the top: the question, the
 * wait on the sled, the race. game.ts only tells it what happens and asks it what to draw.
 */
import { Lift, warmRider, type LiftItem } from './telesilla.ts';
import { drawSled, loadSleds, LoopSound, SledPrompt, SledRace, SledWaiting } from './trineos.ts';
import { atLift, type LiftServerMsg, type Queues, type RaceServerMsg } from '../../shared/src/trineos.ts';
import type { Appearance } from '../../shared/src/character.ts';
import type { World } from '../../shared/src/world.ts';
import type { ClientMsg } from '../../shared/src/protocol.ts';

interface Who { id: string; name: string; appearance: Appearance }
export interface MountainHost {
  /** Where the questions and lists go (the game's root). */
  root: HTMLElement;
  send: (m: ClientMsg) => void;
  /** air: flying over there (nothing asks or takes you until you come down). */
  me: () => Who & { x: number; y: number; air: boolean };
  player: (id: string) => Who | undefined;
  /** Goes through the door under you (the fade, 'enter', the other map). */
  goThrough: () => void;
  /** The light now, 0..1 each color (day: 1, 1, 1). */
  ambient: () => [number, number, number];
}
/** The fade starts this long before the chair stops. */
const FADE_BEFORE = 900;

export class Mountain {
  private readonly o: MountainHost;
  private world: World | null = null;
  private lift: Lift | null = null;
  private readonly motor = new LoopSound('telesilla');
  private readonly prompt: SledPrompt;
  private readonly waiting: SledWaiting;
  private race: SledRace | null = null;
  private q: Queues = {};
  private racers = new Set<string>();
  /** You: on the chair until this time (going: then through the door). */
  private ride: { until: number; going: boolean } | null = null;
  /** Those who just left on a chair: not seen standing at the station until they are gone. */
  private readonly left = new Map<string, number>();
  /** The place you said no to (it asks again when you come back). */
  private declined = 0;

  constructor(o: MountainHost) {
    this.o = o;
    this.prompt = new SledPrompt(o.root);
    this.waiting = new SledWaiting(o.root, () => o.send({ t: 'trineo', op: 'salir' }));
  }

  /** You are on this map now (call it as soon as the world changes). */
  setMap(w: World) {
    this.world = w;
    this.lift = w.map.telesilla ? new Lift(w.map.telesilla) : null;
    this.q = {}; this.racers.clear(); this.left.clear(); this.ride = null; this.declined = 0;
    this.prompt.close(); this.waiting.close(); this.motor.stop();
    if (w.map.telesilla || w.map.carreras) void loadSleds().catch(() => {});
  }
  stop() { this.race?.close(); this.race = null; this.prompt.close(); this.waiting.close(); this.motor.stop(); }

  /** You can't walk: on the chair, waiting on a sled or racing. */
  get busy() { return !!this.ride || this.myPlace() > 0 || !!this.race; }
  /** The race covers the screen: the world does not need drawing. */
  get racing() { return !!this.race; }
  /** The question "join the race?" is on screen. */
  get asking() { return this.prompt.n > 0; }
  private myPlace() { const id = this.o.me().id; return Number(Object.keys(this.q).find((n) => this.q[Number(n)].includes(id)) ?? 0); }

  /** A door under your feet: true if it is the lift's (you sit on the chair first; goThrough comes later). */
  door(now: number): boolean {
    const me = this.o.me();
    if (!this.lift || !this.world || !atLift(this.world.map, me.x, me.y)) return false;
    if (!this.ride) { warmRider(me.appearance); this.o.send({ t: 'silla' }); this.ride = { until: now + 8000, going: true }; }
    return true;
  }

  /** true: the message was for the mountain. */
  onMessage(m: { t: string }): boolean {
    const now = performance.now(), me = this.o.me();
    if (m.t === 'silla') {
      const { id, llega } = m as LiftServerMsg;
      if (!this.lift) return true;
      this.lift.ride(id, now + (llega ? 350 : 0), !!llega);
      if (id === me.id) this.ride = { until: this.lift.endOf(id), going: !llega };
      else if (!llega) this.left.set(id, this.lift.endOf(id) + 4000);
      return true;
    }
    if (!m.t.startsWith('trineo')) return false;
    const r = m as RaceServerMsg;
    if (r.t === 'trineoCola') { this.q = r.q; this.racers = new Set(r.r); this.showWaiting(); }
    else if (r.t === 'trineoInicio') {
      this.race?.close(); this.prompt.close(); this.waiting.close();
      const who = (id: string): Who => (id === me.id ? me : this.o.player(id)) ?? { id, name: '…', appearance: me.appearance };
      this.race = new SledRace({
        root: this.o.root, me: me.id, seed: r.seed, ms: r.ms, players: r.ids.map((id) => { const p = who(id); return { id, name: p.name, app: p.appearance }; }),
        onLane: (k, c) => this.o.send({ t: 'trineo', op: 'carril', k, c }),
        onExit: () => { this.o.send({ t: 'trineo', op: 'salir' }); this.endRace(); },
        ambient: this.o.ambient,
      });
    } else if (r.t === 'trineoCarril') this.race?.change(r.id, r.k, r.c);
    else if (r.t === 'trineoMeta') this.race?.arrive(r.id, r.ms, r.pos);
    else if (r.t === 'trineoSale') this.race?.leave(r.id);
    else if (r.t === 'trineoFin') this.endRace();
    return true;
  }
  private endRace() { this.race?.close(); this.race = null; this.declined = this.placeHere(); }
  private showWaiting() {
    const n = this.myPlace(), me = this.o.me();
    if (!n) { this.waiting.close(); return; }
    this.prompt.close();
    this.waiting.update(n, this.q[n].map((id) => { const p = id === me.id ? me : this.o.player(id); return { name: p?.name ?? '…', app: p?.appearance ?? me.appearance }; }));
  }

  /** The place whose rectangle you are in (0 = none). */
  private placeHere(): number {
    const { x, y, air } = this.o.me();
    return air ? 0 : this.world?.map.carreras?.find(({ rect: [rx, ry, w, hh] }) => x >= rx && x <= rx + w && y >= ry && y <= ry + hh)?.cupo ?? 0;
  }

  /** Every frame, before drawing. */
  update(now: number) {
    if (this.lift) this.motor.set(this.race ? 0 : this.lift.moving(now) ? 0.5 * this.near() : 0);
    if (this.ride) {
      if (this.ride.going && now > this.ride.until - FADE_BEFORE) { this.ride.going = false; this.ride.until = now + 6000; this.o.goThrough(); }
      else if (now > this.ride.until) this.ride = null;
    }
    if (!this.world?.map.carreras || this.busy) return;
    const n = this.placeHere();
    if (!n) { this.declined = 0; if (this.prompt.n) this.prompt.close(); return; }
    const waiting = this.q[n]?.length ?? 0;
    if (n !== this.declined && (this.prompt.n !== n || this.prompt.waiting !== waiting))
      this.prompt.show(n, waiting, () => { this.declined = n; this.o.send({ t: 'trineo', op: 'unir', n }); }, () => { this.declined = n; });
  }
  /** How loud the lift is from where you are, 0..1. */
  private near() { const { x, y } = this.o.me(), s = this.lift!.seat; return Math.max(0, 1 - Math.hypot(x - s.x, y - s.y) / 420); }

  /** Is this player drawn by the mountain (on a chair or a sled, or away racing) and not standing where they are? */
  hides(id: string, now = performance.now()): boolean {
    if (this.lift?.hides(id, now) || this.racers.has(id)) return true;
    if ((this.left.get(id) ?? 0) > now && !this.lift?.riderAt(id, now) && this.lift?.progress(id, now) === null) return true;
    if (id === this.o.me().id && this.ride && !this.ride.going && this.lift?.progress(id, now) === null && this.ride.until > now) return true;
    // on a sled (more may wait than there are sleds: those blocked from each other wait for the next group, standing)
    return (this.world?.map.carreras ?? []).some((c) => { const i = this.q[c.cupo]?.indexOf(id) ?? -1; return i >= 0 && i < c.lugares.length; });
  }
  /** Where the feet of someone it draws are (for the camera, the name and the bubbles); null = where they always are. */
  placeOf(id: string, now = performance.now()): { x: number; y: number } | null {
    const r = this.lift?.riderAt(id, now);
    if (r) return r;
    for (const c of this.world?.map.carreras ?? []) { const i = this.q[c.cupo]?.indexOf(id) ?? -1; if (i >= 0 && i < c.lugares.length) return { x: c.lugares[i][0] - 14, y: c.lugares[i][1] + 2 }; }
    return null;
  }

  /** What it draws, to sort by y with the characters. */
  items(now: number): LiftItem[] {
    const me = this.o.me(), app = (id: string) => (id === me.id ? me.appearance : this.o.player(id)?.appearance ?? null);
    const out = this.lift?.items(now, app) ?? [];
    // the places' sleds: with whoever waits, or empty
    for (const c of this.world?.map.carreras ?? []) c.lugares.forEach(([x, y], i) => {
      const id = this.q[c.cupo]?.[i], a = id ? app(id) : null;
      out.push({ y, box: [x - 80, y - 104, 170, 136], draw: (ctx, to, s) => { const [sx, sy] = to(x, y); drawSled(ctx, i, a, sx, sy, s); } });
    });
    return out;
  }
}
