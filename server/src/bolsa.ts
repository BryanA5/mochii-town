/**
 * The backpack in the game: what goes in and out, the drawings sent by HTTP, who is drawing, and the
 * easels on the map (each for EASEL_MS, unless its owner takes it back before).
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { randomUUID } from 'node:crypto';
import { worldOf } from '../../shared/src/world.ts';
import { SNOWBALL, type PlayerState, type ServerMsg } from '../../shared/src/protocol.ts';
import { BAG_SLOTS, EASEL_MS, PRESENT_MS, VOTES, TITLE_MAX, easelProblem, type BagClientMsg, type Easel } from '../../shared/src/mochila.ts';
import { BALL, isNotebook } from '../../shared/src/escuela.ts';
import { cleanChat } from './filter.ts';
import { dropPic, getPic, guestKey, openBag, publicKey, putPic, samePlace, saveBag, shown, tally, type Bag, type Kept } from './mochila.ts';

/** A connection, as this module sees it. */
export interface Who { p: PlayerState | null; userId: string | null; cut: Set<string> }
export interface Host<C extends Who> {
  send(c: C, m: ServerMsg): void;
  /** To everyone on the map who sees the player it is about. */
  broadcast(m: ServerMsg, except?: C): void;
  /** Everyone playing. */
  online(): C[];
  /** What this one offered is gone. */
  endOffer(c: C): void;
  /** Do a and b not see each other (blocked or hidden)? */
  apart(a: C, b: C): boolean;
  /** The same, with someone who may have left: their key while they played (keyOf) or their account. */
  shuns(c: C, who: { key?: string; uid?: string }): boolean;
  keyOf(c: C): string;
  /** The ball in the hand goes to the floor (it is never put away). */
  dropBall(c: C): void;
  /** A notebook was thrown away: what was written in it goes too. */
  forget(n: string): void;
}
interface Present<C> { id: string; t: string; from: C; to: C; bag: Bag; theirs: Bag; timer: ReturnType<typeof setTimeout> }
interface Placed extends Omit<Easel, 'n' | 'yo'> { /** Who put it (Host.keyOf), and the backpack key of who drew it. */ quien: string; autor: string; mapa: string; bag: Bag; timer: ReturnType<typeof setTimeout> }

/** A finished drawing (one image) and a draft (its layers) at most, in characters of the request. */
const MAX_PIC = 1_400_000, MAX_DRAFT = 7_000_000, MAX_LAYERS = 8;
const IMG = /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/;
/** The first bytes of each kind, so that only real images are kept. */
const isImage = (b: Buffer) => b.toString('latin1', 0, 4) === 'RIFF' || (b[0] === 0xff && b[1] === 0xd8) || (b[0] === 0x89 && b[1] === 0x50);

export class Bags<C extends Who> {
  private bags = new WeakMap<object, Bag>();
  private keys = new Map<string, C>();
  private keyOf = new WeakMap<object, string>();
  private busy = new WeakSet<object>();
  private placed = new Map<string, Placed>();
  /** Drawings on their way to someone else: nothing else can be done with them meanwhile. */
  private giving = new Set<string>();
  /** The offers waiting for an answer, by drawing. */
  private presents = new Map<string, Present<C>>();
  private votedAt = new WeakMap<object, number>();
  private host: Host<C>;
  constructor(host: Host<C>) { this.host = host; }

  /** Just came in: their backpack and their key. secret: a guest's. */
  async join(c: C, secret: unknown) {
    const guest = !c.userId;
    const s = typeof secret === 'string' && /^[A-Za-z0-9-]{20,64}$/.test(secret) ? secret : randomUUID();
    const llave = randomUUID();
    this.keys.set(llave, c); this.keyOf.set(c, llave);
    this.sendEasels(c);
    try {
      const bag = await openBag(c.userId ?? guestKey(s));
      if (this.keyOf.get(c) !== llave) return; // left meanwhile
      this.bags.set(c, bag);
      this.host.send(c, { t: 'llave', llave, guest });
      this.host.send(c, { t: 'bolsa', slots: shown(bag.slots) });
    } catch (e) {
      console.error(e);
      this.host.send(c, { t: 'notice', msg: 'No se pudo abrir tu mochila. Vuelve a entrar en un momento.' });
    }
  }
  /** Who has this HTTP key now, and someone's backpack. */
  byKey(k: string) { return this.keys.get(k); }
  bagOf(c: C) { return this.bags.get(c); }
  leave(c: C) {
    this.dropPresents(c);
    const k = this.keyOf.get(c);
    if (k) this.keys.delete(k);
    this.keyOf.delete(c);
  }

  /** Its owner (on every screen where they are) sees the change; and it is saved. */
  private changed(bag: Bag, more: { que?: 'guardado' | 'lleno' | 'vuelve' | 'regalo'; titulo?: string; de?: string } = {}) {
    saveBag(bag);
    for (const c of this.host.online()) if (this.bags.get(c) === bag) this.host.send(c, { t: 'bolsa', slots: shown(bag.slots), ...more });
  }
  private hold(c: C, food: string | null) {
    c.p!.food = food;
    this.host.endOffer(c);
    this.host.broadcast({ t: 'held', id: c.p!.id, food });
  }

  onMessage(c: C, m: BagClientMsg) {
    const p = c.p, bag = this.bags.get(c);
    if (!p) return;
    if (m.t === 'pinta') return this.onPaint(c, m);
    if (!bag) return;
    if (m.t === 'poner') return this.put(c, bag, m);
    if (m.t === 'regalar') return this.offer(c, bag, m);
    if (m.t === 'regaloResp') return this.answer(c, m);
    if (m.t === 'regaloCancelar') { for (const pr of this.presents.values()) if (pr.from === c) return this.endPresent(pr, 'Envío cancelado. El dibujo sigue en tu mochila.'); return; }
    if (m.t === 'votar') return this.vote(c, bag, m);
    if (m.t === 'recoger') {
      const e = this.placed.get(String(m.id));
      if (e && e.bag === bag) this.takeBack(e, 'guardado');
      return;
    }
    const at = (i: unknown): i is number => Number.isInteger(i) && (i as number) >= 0 && (i as number) < BAG_SLOTS;
    if (m.op === 'guardar') {
      if (!p.food || p.food === SNOWBALL || p.food === BALL) return;
      const i = bag.slots.indexOf(null);
      if (i < 0) return this.host.send(c, { t: 'bolsa', slots: shown(bag.slots), que: 'lleno' });
      bag.slots[i] = { k: 'cosa', n: p.food };
      this.hold(c, null);
      this.changed(bag, { que: 'guardado' });
    } else if (m.op === 'usar') {
      const s = at(m.i) ? bag.slots[m.i] : null;
      if (s?.k !== 'cosa' || p.pinta) return;
      if (p.food === BALL) this.host.dropBall(c);
      const had = p.food;
      bag.slots[m.i] = had && had !== SNOWBALL ? { k: 'cosa', n: had } : null;
      this.hold(c, s.n);
      this.changed(bag);
    } else if (m.op === 'quitar') {
      const s = at(m.i) ? bag.slots[m.i] : null;
      if (!s || (s.k === 'dibujo' && s.puesto) || (s.k !== 'cosa' && (s.id !== m.id || this.giving.has(s.id)))) return;
      bag.slots[m.i] = null;
      if (s.k !== 'cosa') void dropPic(s.id, bag.key);
      else if (isNotebook(s.n)) this.host.forget(s.n);
      this.changed(bag);
    } else if (m.op === 'mover') {
      if (!at(m.a) || !at(m.b) || m.a === m.b) return;
      [bag.slots[m.a], bag.slots[m.b]] = [bag.slots[m.b], bag.slots[m.a]];
      this.changed(bag);
    }
  }

  private onPaint(c: C, m: Extract<BagClientMsg, { t: 'pinta' }>) {
    const p = c.p!, on = m.on === 1 || m.on === 2 ? m.on : 0;
    if (!on && !p.pinta) return;
    p.pinta = on; p.cara = m.cara === -1 ? -1 : 1; p.hoja = !!m.hoja;
    this.host.broadcast({ t: 'pinta', id: p.id, on, cara: p.cara, hoja: p.hoja }, c);
  }

  // ---------------- easels
  private put(c: C, bag: Bag, m: Extract<BagClientMsg, { t: 'poner' }>) {
    const p = c.p!, no = (msg: string) => this.host.send(c, { t: 'puesto', ok: false, msg });
    const s = bag.slots.find((x) => x?.k === 'dibujo' && x.id === m.id);
    if (s?.k !== 'dibujo' || s.puesto || this.giving.has(s.id) || !Number.isFinite(m.x) || !Number.isFinite(m.y)) return no('Ese dibujo ya no está en tu mochila.');
    // one at a time: the one already there goes back to the backpack (it doesn't take room either)
    const mine = [...this.placed.values()].filter((e) => e.bag === bag);
    if (mine.length && m.cambiar !== true) return no('Ya tienes un dibujo en el mundo: recógelo primero.');
    const x = Math.round(m.x), y = Math.round(m.y);
    // a little room: the position here may be one update behind
    const why = easelProblem(worldOf(p.mapa), p.x, p.y, x, y, this.on(p.mapa).filter((e) => e.bag !== bag), 24);
    if (why) return no(why === 'lejos' ? 'Está muy lejos de ti.' : 'Ahí no se puede colocar.');
    for (const old of mine) this.takeBack(old, 'guardado');
    const e: Placed = {
      id: randomUUID().slice(0, 8), dib: s.id, t: s.t, due: s.a ?? p.name, de: p.id, quien: this.host.keyOf(c), autor: s.ak ?? bag.key, llaves: [...new Set([bag.key, s.ak ?? bag.key])].map(publicKey), x, y, ...(m.giro && { giro: 1 as const }),
      mapa: p.mapa, bag, timer: setTimeout(() => this.takeBack(e, 'vuelve'), EASEL_MS),
    };
    this.placed.set(e.id, e);
    s.puesto = 1;
    this.host.send(c, { t: 'puesto', ok: true });
    this.changed(bag);
    this.tellMap(e.mapa);
  }
  private takeBack(e: Placed, que: 'guardado' | 'vuelve') {
    clearTimeout(e.timer);
    this.placed.delete(e.id);
    const s = e.bag.slots.find((x) => x?.k === 'dibujo' && x.id === e.dib);
    if (s?.k === 'dibujo') delete s.puesto;
    this.changed(e.bag, { que, titulo: e.t });
    this.tellMap(e.mapa);
  }
  // ---------------- presents: a drawing offered to someone, who says yes or no
  /** Offers it. Meanwhile nothing else can be done with the drawing. */
  private offer(c: C, bag: Bag, m: Extract<BagClientMsg, { t: 'regalar' }>) {
    const p = c.p!, no = (msg: string) => this.host.send(c, { t: 'regalado', ok: false, msg });
    if ([...this.presents.values()].some((x) => x.from === c)) return no('Ya estás regalando un dibujo: espera la respuesta.');
    const s = bag.slots.find((x) => x?.k === 'dibujo' && x.id === m.id);
    if (s?.k !== 'dibujo' || this.giving.has(s.id)) return no('Ese dibujo ya no está en tu mochila.');
    if (s.puesto) return no('Ese dibujo está en el mundo: recógelo primero.');
    const to = this.host.online().find((x) => x.p!.id === m.to), theirs = to && this.bags.get(to);
    if (!to || !theirs || theirs === bag || to.p!.mapa !== p.mapa || this.host.apart(c, to)) return no('Ese jugador ya no está aquí.');
    const pr: Present<C> = { id: s.id, t: s.t, from: c, to, bag, theirs, timer: setTimeout(() => this.endPresent(pr, `${to.p!.name} no respondió. El dibujo sigue en tu mochila.`), PRESENT_MS) };
    this.giving.add(s.id);
    this.presents.set(s.id, pr);
    this.host.send(to, { t: 'regaloPide', id: s.id, from: p.id, name: p.name, titulo: s.t, ms: PRESENT_MS });
  }
  /** It is not going to happen: msg says why to who offered it. */
  private endPresent(pr: Present<C>, msg: string) {
    clearTimeout(pr.timer);
    this.presents.delete(pr.id); this.giving.delete(pr.id);
    this.host.send(pr.from, { t: 'regalado', ok: false, msg });
    this.host.send(pr.to, { t: 'regaloFin', id: pr.id });
  }
  /** c left, or went to another map (or c and d don't see each other any more): their offers are over. */
  dropPresents(c: C, d?: C) {
    for (const pr of [...this.presents.values()])
      if (d ? (pr.from === c && pr.to === d) || (pr.from === d && pr.to === c) : pr.from === c || pr.to === c) this.endPresent(pr, 'Ese jugador ya no está aquí. El dibujo sigue en tu mochila.');
  }
  private answer(c: C, m: Extract<BagClientMsg, { t: 'regaloResp' }>) {
    const pr = this.presents.get(String(m.id));
    if (!pr || pr.to !== c) return;
    if (m.ok !== true) return this.endPresent(pr, `${c.p!.name} rechazó tu dibujo.`);
    // no room: they can make some and accept again
    if (!pr.theirs.slots.includes(null)) return this.host.send(c, { t: 'bolsa', slots: shown(pr.theirs.slots), que: 'lleno' });
    clearTimeout(pr.timer);
    this.presents.delete(pr.id);
    this.host.send(c, { t: 'regaloFin', id: pr.id });
    void this.handOver(pr);
  }
  /** The drawing goes to the other backpack, with the name of who drew it and its votes. */
  private async handOver({ id, from, to, bag, theirs }: Present<C>) {
    const name = to.p!.name, me = from.p!.name;
    const no = (msg: string) => { this.host.send(from, { t: 'regalado', ok: false, msg }); this.host.send(to, { t: 'notice', msg: 'No se pudo recibir el dibujo.' }); };
    try {
      const pic = await getPic(id);
      if (!pic || !(await putPic(id, { ...pic, de: theirs.key }))) return no('No se pudo regalar el dibujo. Prueba otra vez.');
      // both backpacks may have changed meanwhile
      const i = bag.slots.findIndex((x) => x?.k === 'dibujo' && x.id === id), j = theirs.slots.indexOf(null), apartKept = !samePlace(bag.key, theirs.key);
      const s = bag.slots[i];
      if (s?.k !== 'dibujo' || j < 0) {
        if (apartKept) await dropPic(id, theirs.key); else await putPic(id, pic);
        return no(`${name} no tiene espacio en su mochila.`);
      }
      theirs.slots[j] = { ...s, a: s.a ?? me, ...((s.ak || !s.a) && { ak: s.ak ?? bag.key }) };
      bag.slots[i] = null;
      this.changed(bag);
      this.changed(theirs, { que: 'regalo', titulo: s.t, de: me });
      this.host.send(from, { t: 'regalado', ok: true, msg: `${name} aceptó tu dibujo «${s.t}».` });
      if (apartKept) await dropPic(id, bag.key);
    } catch (e) {
      console.error('mochila:', e);
      no('No se pudo regalar el dibujo. Prueba otra vez.');
    } finally { this.giving.delete(id); }
  }

  // ---------------- votes: of those who see the drawing on the map, one each
  private vote(c: C, bag: Bag, m: Extract<BagClientMsg, { t: 'votar' }>) {
    const e = this.placed.get(String(m.id)), v = VOTES.find((k) => k === m.v) ?? null, now = Date.now();
    if (!e || e.bag === bag || e.mapa !== c.p!.mapa || this.hidden(c, e) || now - (this.votedAt.get(c) ?? 0) < 300) return;
    const s = e.bag.slots.find((x) => x?.k === 'dibujo' && x.id === e.dib);
    if (s?.k !== 'dibujo' || (s.votos?.[bag.key] ?? null) === v) return;
    this.votedAt.set(c, now);
    s.votos ??= {};
    if (v) s.votos[bag.key] = v; else delete s.votos[bag.key];
    this.changed(e.bag);
    this.tellMap(e.mapa);
    if (v) for (const o of this.host.online())
      if (o.p!.mapa === e.mapa && !this.hidden(o, e) && !o.cut.has(c.p!.id)) this.host.send(o, { t: 'voto', id: e.id, v, ...(o === c && { yo: 1 as const }) });
  }
  private on(mapa: string) { return [...this.placed.values()].filter((e) => e.mapa === mapa); }
  private votesFor(e: Placed, viewer: Bag | undefined): Pick<Easel, 'n' | 'yo'> {
    const s = e.bag.slots.find((x) => x?.k === 'dibujo' && x.id === e.dib) ?? null, yo = viewer && s?.k === 'dibujo' ? s.votos?.[viewer.key] : undefined;
    return { n: tally(s), ...(yo && { yo }) };
  }
  /** Is the easel of someone c hid or blocked (or who did it to c)? Also when they left, or when they only drew it. */
  private hidden(c: C, e: Placed) {
    if (this.bags.get(c) === e.bag) return false;
    const uid = (k: string) => (k.startsWith('inv:') ? undefined : k);
    return c.cut.has(e.de) || this.host.shuns(c, { key: e.quien, uid: uid(e.bag.key) }) || (e.autor !== e.bag.key && this.host.shuns(c, { uid: uid(e.autor) }));
  }
  /** The easels of c's map, except those of someone hidden from them. */
  sendEasels(c: C) {
    const bag = this.bags.get(c);
    const list = this.on(c.p!.mapa).filter((e) => !this.hidden(c, e)).map((e): Easel => ({
      id: e.id, dib: e.dib, t: e.t, due: e.due, de: e.de, llaves: e.llaves, x: e.x, y: e.y, ...(e.giro && { giro: 1 as const }), ...(e.bag === bag && { mio: 1 as const }), ...this.votesFor(e, bag),
    }));
    this.host.send(c, { t: 'caballetes', list });
  }
  private tellMap(mapa: string) { for (const c of this.host.online()) if (c.p!.mapa === mapa) this.sendEasels(c); }

  // ---------------- HTTP: the drawings are too big for the game's messages
  /** Answers /dibujo/<id> (anyone), and /mochila/... (with the key). Returns false when it is another page. */
  async onHttp(req: IncomingMessage, res: ServerResponse, path: string): Promise<boolean> {
    const pic = /^\/dibujo\/([a-f0-9-]+)$/.exec(path), draft = /^\/mochila\/borrador\/([a-f0-9-]+)$/.exec(path), save = path === '/mochila/dibujo';
    if (!pic && !draft && !save) return false;
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'x-llave, content-type', 'access-control-max-age': '86400' };
    const json = (code: number, body: unknown) => { res.writeHead(code, { 'content-type': 'application/json', ...cors }); res.end(JSON.stringify(body)); return true; };
    if (req.method === 'OPTIONS') { res.writeHead(204, cors); res.end(); return true; }
    try {
      if (pic) {
        const d = await getPic(pic[1]), i = d?.tipo === 'dibujo' ? d.datos.indexOf(',') : -1;
        if (!d || i < 0) return json(404, { ok: false });
        res.writeHead(200, { 'content-type': d.datos.slice(5, d.datos.indexOf(';')), 'cache-control': 'public, max-age=86400', 'x-content-type-options': 'nosniff', ...cors });
        res.end(Buffer.from(d.datos.slice(i + 1), 'base64'));
        return true;
      }
      const c = this.keys.get(String(req.headers['x-llave'] ?? '')), bag = c && this.bags.get(c);
      if (!c?.p || !bag) return json(403, { ok: false, error: 'Se perdió la conexión con el juego.' });
      if (draft) {
        const mine = bag.slots.some((s) => s?.k === 'borrador' && s.id === draft[1]);
        const d = mine ? await getPic(draft[1]) : null;
        if (d?.tipo !== 'borrador') return json(404, { ok: false, error: 'Ese borrador ya no está.' });
        res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store', ...cors });
        res.end(d.datos);
        return true;
      }
      if (req.method !== 'POST') return json(405, { ok: false });
      if (this.busy.has(c)) return json(429, { ok: false, error: 'Espera un momento: todavía se está guardando.' });
      this.busy.add(c);
      try { return await this.save(bag, await body(req), json); } finally { this.busy.delete(c); }
    } catch (e) {
      const big = e instanceof RangeError;
      if (!big) console.error('mochila:', e);
      return json(big ? 413 : 500, { ok: false, error: big ? 'El dibujo pesa demasiado. Une algunas capas y prueba otra vez.' : 'No se pudo guardar el dibujo. Prueba otra vez.' });
    }
  }
  /** A drawing or a draft into a slot: the one of the draft it comes from (de), or the first free one. */
  private async save(bag: Bag, m: { borrador?: unknown; titulo?: unknown; de?: unknown; img?: unknown; capas?: unknown }, json: (code: number, b: unknown) => boolean): Promise<boolean> {
    const isDraft = m.borrador === true, bad = () => json(400, { ok: false, error: 'El dibujo llegó dañado. Prueba otra vez.' });
    let datos: string;
    const okImg = (v: unknown): v is string => typeof v === 'string' && IMG.test(v) && isImage(Buffer.from(v.slice(v.indexOf(',') + 1, v.indexOf(',') + 25), 'base64'));
    if (isDraft) {
      if (!Array.isArray(m.capas) || !m.capas.length || m.capas.length > MAX_LAYERS) return bad();
      const capas = m.capas.map((c: any) => ({ n: String(c?.n ?? '').slice(0, 24), ve: c?.ve !== false, img: c?.img ?? null }));
      if (capas.some((c) => c.img !== null && !okImg(c.img))) return bad();
      datos = JSON.stringify({ capas });
    } else {
      if (!okImg(m.img)) return bad();
      if (m.img.length > MAX_PIC) throw new RangeError();
      datos = m.img;
    }
    const from = bag.slots.findIndex((s) => s?.k === 'borrador' && s.id === m.de);
    const free = () => (from >= 0 && bag.slots[from]?.k === 'borrador' ? from : bag.slots.indexOf(null));
    if (free() < 0) return json(409, { ok: false, lleno: true, error: 'No hay espacio en tu mochila: quita algo primero.' });
    const id = randomUUID();
    if (!(await putPic(id, { de: bag.key, tipo: isDraft ? 'borrador' : 'dibujo', datos }))) throw new Error('sin guardar');
    // the backpack may have changed while it was being saved
    const now = bag.slots.findIndex((s) => s?.k === 'borrador' && s.id === m.de), i = now >= 0 ? now : bag.slots.indexOf(null);
    if (i < 0) { void dropPic(id, bag.key); return json(409, { ok: false, lleno: true, error: 'No hay espacio en tu mochila: quita algo primero.' }); }
    const old = bag.slots[i];
    const t = cleanChat(String(m.titulo ?? '').replace(/\s+/g, ' ').trim().slice(0, TITLE_MAX)) || (isDraft ? 'Borrador' : 'Sin título');
    bag.slots[i] = { k: isDraft ? 'borrador' : 'dibujo', id, t } satisfies Kept;
    if (old && old.k !== 'cosa') void dropPic(old.id, bag.key);
    this.changed(bag, { que: 'guardado' });
    return json(200, { ok: true, id });
  }
}

/** The request's JSON (RangeError when it is too big). */
function body(req: IncomingMessage): Promise<any> {
  return new Promise((done, fail) => {
    const parts: Buffer[] = [];
    let n = 0;
    req.on('data', (d: Buffer) => { n += d.length; if (n <= MAX_DRAFT) parts.push(d); else parts.length = 0; });
    req.on('error', fail);
    req.on('end', () => { if (n > MAX_DRAFT) return fail(new RangeError()); try { done(JSON.parse(Buffer.concat(parts).toString('utf8'))); } catch { done({}); } });
  });
}
