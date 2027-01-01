/**
 * The restaurant's kitchen: what each player takes, makes and has in their own oven (nobody else sees or
 * touches it), who is on fire, and the plates and food put on the tables or the floor for anyone to take.
 */
import { randomUUID } from 'node:crypto';
import { worldOf } from '../../shared/src/world.ts';
import { isNotebook, isSchool } from '../../shared/src/escuela.ts';
import { SNOWBALL, isInstrument, type PlayerState, type ServerMsg } from '../../shared/src/protocol.ts';
import {
  COOK_MS, FIRE_MS, FLOOR_MS, MAKES, OVEN_SLOTS, PICK_REACH, SERVE_EACH, SERVE_MAX, SERVE_MS, STORES, isBurnt, isDish, isIngredient, nearUse, recipeOf, servingSpot, type CookClientMsg, type Served,
} from '../../shared/src/cocina.ts';

interface Who { p: PlayerState | null }
interface Host<C extends Who> {
  send(c: C, m: ServerMsg): void;
  /** To everyone on the map who sees the player it is about. */
  broadcast(m: ServerMsg, except?: C, mapa?: string): void;
  /** What this one offered is gone. */
  endOffer(c: C): void;
}
interface Oven { dentro: string[]; done?: number; timer?: ReturnType<typeof setTimeout>; plato?: string }
interface Kept extends Served { mapa: string; of: object; timer: ReturnType<typeof setTimeout> }
/** Room for a position that is one update behind. */
const SLACK = 28;

export class Kitchen<C extends Who & object> {
  private ovens = new WeakMap<object, Oven>();
  private served: Kept[] = [];
  private host: Host<C>;
  constructor(host: Host<C>) { this.host = host; }

  private oven(c: C) { let o = this.ovens.get(c); if (!o) this.ovens.set(c, (o = { dentro: [] })); return o; }
  private tellOven(c: C, mal?: 1) { const o = this.oven(c); this.host.send(c, { t: 'horno', dentro: o.dentro, ...(o.done && { ms: Math.max(0, o.done - Date.now()) }), ...(o.plato && { plato: o.plato }), ...(mal && { mal }) }); }
  private hold(c: C, n: string | null) { c.p!.food = n; this.host.endOffer(c); this.host.broadcast({ t: 'held', id: c.p!.id, food: n }); }
  private burn(c: C) { c.p!.fuego = Date.now() + FIRE_MS; this.host.broadcast({ t: 'fuego', id: c.p!.id, ms: FIRE_MS }); }
  private listOf(mapa: string): Served[] { return this.served.filter((s) => s.mapa === mapa).map(({ id, n, x, y, up }) => ({ id, n, x, y, up })); }
  private tellServed(mapa: string) { this.host.broadcast({ t: 'servidos', list: this.listOf(mapa) }, undefined, mapa); }
  /** What is on the tables of the map this one is on now. */
  arrive(c: C) { if (c.p) this.host.send(c, { t: 'servidos', list: this.listOf(c.p.mapa) }); }
  /** Disconnected: nothing is left cooking. */
  leave(c: C) { clearTimeout(this.ovens.get(c)?.timer); this.ovens.delete(c); }

  onMessage(c: C, m: CookClientMsg) {
    const p = c.p;
    if (!p) return;
    if (m.t === 'servir') return this.serve(c, m.x, m.y);
    if (m.t === 'levantar') return this.pick(c, String(m.id));
    const w = worldOf(p.mapa), near = (u: string) => nearUse(w, p.x, p.y, u, SLACK), free = !p.food || p.food === SNOWBALL;
    if (m.op === 'tomar') {
      const de = String(m.de), n = String(m.n);
      if (free && Object.hasOwn(STORES, de) && STORES[de].shelves.some((s) => s.includes(n)) && near(de)) this.hold(c, n);
      return;
    }
    if (m.op === 'hecho') {
      const con = String(m.con), made = p.food && Object.hasOwn(MAKES, con) ? MAKES[con][p.food] : undefined;
      if (!made || !near(con)) return;
      if (m.n === null) { if (con === 'sarten') { this.hold(c, null); this.burn(c); } return; } // it fell out of the pan
      const n = String(m.n);
      if (!made.includes(n)) return;
      this.hold(c, n);
      if (isBurnt(n)) this.burn(c);
      return;
    }
    if (m.op === 'botar') { if (p.food && !isDish(p.food) && !isNotebook(p.food) && near('basurero')) this.hold(c, null); return; }
    // the oven: only its owner's
    const o = this.oven(c);
    if (!near('horno') || o.done) return this.tellOven(c);
    if (m.op === 'meter') { if (!o.plato && isIngredient(p.food) && o.dentro.length < OVEN_SLOTS) { o.dentro.push(p.food); this.hold(c, null); } }
    else if (m.op === 'sacar') {
      const i = Number(m.i);
      // back to the hand if it is free, else back to its shelf
      if (Number.isInteger(i) && i >= 0 && i < o.dentro.length) { const [n] = o.dentro.splice(i, 1); if (free) this.hold(c, n); }
    } else if (m.op === 'recoger') { if (o.plato && free) { const n = o.plato; o.plato = undefined; this.hold(c, n); } }
    else if (m.op === 'cocinar' && o.dentro.length && !o.plato) {
      const dish = recipeOf(o.dentro);
      o.dentro = [];
      if (!dish) { this.burn(c); return this.tellOven(c, 1); }
      o.done = Date.now() + COOK_MS;
      o.timer = setTimeout(() => {
        o.done = undefined;
        if (!c.p) return;
        const mano = !c.p.food || c.p.food === SNOWBALL;
        if (mano) this.hold(c, dish); else o.plato = dish;
        this.host.send(c, { t: 'plato', n: dish, mano });
        this.tellOven(c);
      }, COOK_MS);
    }
    this.tellOven(c);
  }

  private serve(c: C, x: number, y: number) {
    const p = c.p!, n = p.food;
    if (!n || n === SNOWBALL || isInstrument(n) || isSchool(n) || !Number.isFinite(x) || !Number.isFinite(y)) return;
    const at = servingSpot(worldOf(p.mapa), p.x, p.y, x, y, this.listOf(p.mapa), SLACK);
    if (typeof at === 'string') return;
    const mine = this.served.filter((s) => s.of === c), here = this.served.filter((s) => s.mapa === p.mapa);
    if (mine.length >= SERVE_EACH) this.remove(mine[0].id);
    else if (here.length >= SERVE_MAX) this.remove(here[0].id);
    const id = randomUUID().slice(0, 8);
    this.served.push({ id, n, ...at, mapa: p.mapa, of: c, timer: setTimeout(() => this.remove(id), at.up ? SERVE_MS : FLOOR_MS) });
    this.hold(c, null);
    this.tellServed(p.mapa);
  }
  private remove(id: string) {
    const i = this.served.findIndex((s) => s.id === id);
    if (i < 0) return null;
    const [s] = this.served.splice(i, 1);
    clearTimeout(s.timer);
    this.tellServed(s.mapa);
    return s;
  }
  private pick(c: C, id: string) {
    const p = c.p!, s = this.served.find((k) => k.id === id);
    if (!s || s.mapa !== p.mapa || (p.food && p.food !== SNOWBALL) || Math.hypot(s.x - p.x, s.y - p.y) > PICK_REACH + SLACK) return;
    this.remove(id);
    this.hold(c, s.n);
  }
}
