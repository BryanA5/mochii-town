/**
 * The school: the blackboards everyone shares (each stroke keeps whose it is, so that someone blocked can be left out for
 * whoever blocked them), the notebooks (what is written travels by HTTP), and the basketball court.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { randomUUID } from 'node:crypto';
import { isMap, worldOf } from '../../shared/src/world.ts';
import { MAPS, type MapObject } from '../../shared/src/map.gen.ts';
import { SNOWBALL, isInstrument, type PlayerState, type ServerMsg } from '../../shared/src/protocol.ts';
import { cookItem } from '../../shared/src/cocina.ts';
import {
  BALL, BALL_BACK_MS, BOARD_H, BOARD_POST, BOARD_REACH, BOARD_W, BOOKS, CATCH_REACH, CHALKS, ERASER_SIZE, HOOP_IN, HOOP_MAX, HOOP_RIM, NOTEBOOK_TITLE, PICK_BALL, SCHOOL_REACH, STEAL_REACH, WAND, WIN_AT,
  baseOf, cleanPages, flightMs, floorSpot, isBlankNotebook, isNotebook, isSchool, isSigned, notebookId, reachOf, signedName, teamOf,
  type BoardData, type Loose, type Notebook, type SchoolClientMsg, type Stroke, type Team,
} from '../../shared/src/escuela.ts';
import { cleanChat } from './filter.ts';
import { dropPic, getPic, publicKey, putPic, saveBag, type Bag } from './mochila.ts';

interface Who { p: PlayerState | null; userId: string | null }
interface Host<C extends Who> {
  send(c: C, m: ServerMsg): void;
  broadcast(m: ServerMsg, except?: C, mapa?: string): void;
  online(): C[];
  /** What this one offered is gone. */
  endOffer(c: C): void;
  /** Did c hide or block them (or they c)? They may have left. */
  shuns(c: C, who: { key?: string; uid?: string }): boolean;
  keyOf(c: C): string;
  /** Who has this HTTP key, and someone's backpack. */
  byKey(llave: string): C | undefined;
  bagOf(c: C): Bag | undefined;
}
/** Who made a stroke: k is what others get (the same as their drawings'). */
interface Author { n: string; key: string; uid?: string; k: string }
interface Kept extends Stroke { a: Author }
interface Board { ver: number; trazos: Kept[] }
interface Court { loose: Map<string, Loose & { timer: ReturnType<typeof setTimeout>; main?: true }>; flying: number; r: number; a: number; emptySince: number; over: boolean }

/** Room for a position that is one update behind. */
const SLACK = 30;
/** Numbers of points kept in a board: past it, what was rubbed out goes first, then the oldest. */
const BOARD_ROOM = 160_000;
/** A ball nobody uses goes away after this on the floor; not the one waiting in the middle of the court (main). */
const BALL_MS = 60_000, BALLS_MAX = 8, BALL_BACK = 2500;
const MAX_BODY = 600_000;

export class School<C extends Who & object> {
  private boards = new Map<string, Board>();
  private courts = new Map<string, Court>();
  private postedAt = new WeakMap<object, number>();
  /** Since when each one has the ball: it can't be taken right away. */
  private ballAt = new WeakMap<object, number>();
  private host: Host<C>;
  constructor(host: Host<C>) {
    this.host = host;
    for (const [name, m] of Object.entries(MAPS)) if (m.balon) this.courts.set(name, { loose: new Map(), flying: 0, r: 0, a: 0, emptySince: 1, over: false });
    setInterval(() => this.tick(), 500).unref();
  }
  private free(c: C) { const f = c.p!.food; return !f || f === SNOWBALL; }
  /** Basketball is played on the floor: nobody flying takes the ball. */
  private canBall(c: C) { return this.free(c) && !c.p!.fly; }
  private hold(c: C, n: string | null) {
    c.p!.food = n;
    if (n === BALL) this.ballAt.set(c, Date.now());
    this.host.endOffer(c);
    this.host.broadcast({ t: 'held', id: c.p!.id, food: n });
  }

  /** Just came to a map. */
  arrive(c: C) {
    const mapa = c.p!.mapa, q = this.courts.get(mapa);
    this.host.send(c, { t: 'balones', list: this.looseOf(mapa) });
    if (q) this.host.send(c, { t: 'cancha', r: q.r, a: q.a });
    this.tellBoards(c);
  }
  /** Leaving the game: the ball stays there; a notebook goes to their backpack. */
  leave(c: C) {
    if (c.p?.food === BALL) this.dropBall(c);
    else this.stow(c);
  }
  /** Puts the notebook in the hand away (what is written in it is not lost). False: there was no room. */
  stow(c: C): boolean {
    const f = c.p?.food, bag = this.host.bagOf(c);
    if (!isNotebook(f)) return true;
    const i = bag?.slots.indexOf(null) ?? -1;
    if (!bag || i < 0) return false;
    bag.slots[i] = { k: 'cosa', n: f };
    c.p!.food = null;
    saveBag(bag);
    return true;
  }
  /** The ball of the hand, to the floor. */
  dropBall(c: C) {
    if (c.p?.food !== BALL) return;
    c.p.food = null;
    this.land(c.p.mapa, c.p.x, c.p.y + 6);
  }

  onMessage(c: C, m: SchoolClientMsg) {
    if (!c.p) return;
    if (m.t === 'tomar') this.take(c, m.i);
    else if (m.t === 'firmar') void this.sign(c, m.titulo);
    else if (m.t === 'lanza') this.shoot(c, m);
    else if (m.t === 'agarra') this.pickUp(c, String(m.id));
    else if (m.t === 'robar') this.steal(c);
  }
  /** Something of the map that is taken with a click. */
  private take(c: C, i: number) {
    const p = c.p!, o: MapObject | undefined = Number.isInteger(i) ? worldOf(p.mapa).objects[i] : undefined;
    if (!o || reachOf(o, p.x, p.y, (o.x - o.x0) * 2) > SCHOOL_REACH + SLACK) return;
    // changing one book for another is fine; the rest is put away first
    if (!this.free(c) && !(o.uso === 'librero' && BOOKS.includes(p.food!))) return;
    if (o.cosa === WAND) this.hold(c, WAND);
    else if (o.cosa && isNotebook(o.cosa)) this.hold(c, `${baseOf(o.cosa)}#${randomUUID()}`);
    else if (o.uso === 'librero') { const others = BOOKS.filter((b) => b !== p.food); this.hold(c, others[Math.floor(Math.random() * others.length)]); }
    else if (o.uso === 'cesta-balones' && !p.fly) this.hold(c, BALL);
  }

  // ---------------- the court
  private looseOf(mapa: string): Loose[] { return [...(this.courts.get(mapa)?.loose.values() ?? [])].map(({ id, x, y }) => ({ id, x, y })); }
  /** A map's balls (any map: someone may carry one outside). */
  private court(mapa: string): Court { let q = this.courts.get(mapa); if (!q) this.courts.set(mapa, (q = { loose: new Map(), flying: 0, r: 0, a: 0, emptySince: 0, over: false })); return q; }
  private tellLoose(mapa: string) { this.host.broadcast({ t: 'balones', list: this.looseOf(mapa) }, undefined, mapa); }
  private land(mapa: string, x: number, y: number) {
    const q = this.court(mapa), at = worldOf(mapa).freeSpotNear(Math.round(x), Math.round(y)), id = randomUUID().slice(0, 8);
    if (q.loose.size >= BALLS_MAX) { const old = [...q.loose.values()].find((b) => !b.main)!; clearTimeout(old.timer); q.loose.delete(old.id); }
    q.loose.set(id, { id, x: at.x, y: at.y, timer: setTimeout(() => { q.loose.delete(id); this.tellLoose(mapa); }, BALL_MS) });
    this.tellLoose(mapa);
  }
  /** With no ball around, one comes back to the middle of the court. */
  private tick() {
    const now = Date.now(), held = new Set(this.host.online().filter((c) => c.p!.food === BALL).map((c) => c.p!.mapa));
    for (const [mapa, q] of this.courts) {
      const spot = MAPS[mapa].balon;
      if (!spot) continue;
      if (q.loose.size || q.flying || held.has(mapa)) { q.emptySince = 0; continue; }
      q.emptySince ||= now;
      if (now - q.emptySince < BALL_BACK) continue;
      q.emptySince = 0;
      const id = randomUUID().slice(0, 8);
      // this one waits there for as long as it takes
      q.loose.set(id, { id, x: spot[0], y: spot[1], main: true, timer: setTimeout(() => {}, 0) });
      this.tellLoose(mapa);
    }
  }
  private pickUp(c: C, id: string) {
    const p = c.p!, q = this.court(p.mapa), b = q.loose.get(id);
    if (!b || !this.canBall(c) || Math.hypot(b.x - p.x, b.y - p.y) > PICK_BALL + SLACK) return;
    clearTimeout(b.timer);
    q.loose.delete(id);
    this.hold(c, BALL);
    this.tellLoose(p.mapa);
  }
  private steal(c: C) {
    const p = c.p!, now = Date.now();
    if (!this.canBall(c)) return;
    let best: C | null = null, d = STEAL_REACH + SLACK;
    for (const o of this.host.online()) {
      if (o === c || o.p!.mapa !== p.mapa || o.p!.food !== BALL || this.host.shuns(c, { key: this.host.keyOf(o), uid: o.userId ?? undefined })) continue;
      const k = Math.hypot(o.p!.x - p.x, o.p!.y - p.y);
      if (k < d) { d = k; best = o; }
    }
    if (!best || now - (this.ballAt.get(best) ?? 0) < 700) return;
    this.hold(best, null);
    this.hold(c, BALL);
    this.host.broadcast({ t: 'robada', id: best.p!.id, por: p.id });
  }
  private shoot(c: C, m: Extract<SchoolClientMsg, { t: 'lanza' }>) {
    const p = c.p!;
    if (p.food !== BALL || !Number.isFinite(m.x) || !Number.isFinite(m.y)) return;
    const w = worldOf(p.mapa), q = this.court(p.mapa), mapa = p.mapa;
    const hoop = Number.isInteger(m.aro) ? w.objects[m.aro!] : undefined, ring = hoop?.aro;
    p.food = null;
    this.host.endOffer(c);
    q.flying++;
    if (ring && Math.hypot(ring[2] - p.x, ring[3] - p.y) <= HOOP_MAX + SLACK) {
      const off = Math.hypot(m.x - ring[0], m.y - ring[1]), ok = off <= HOOP_IN;
      if (off <= HOOP_RIM) {
        const ms = flightMs(Math.hypot(ring[2] - p.x, ring[3] - p.y), true), team = teamOf(hoop!);
        this.host.broadcast({ t: 'tiro', id: p.id, x: Math.round(ok ? ring[0] : m.x), y: Math.round(ok ? ring[1] : m.y), ms, aro: m.aro, ...(ok && { ok: 1 as const }) });
        setTimeout(() => {
          q.flying--;
          if (ok) { this.score(mapa, q, team, p.name); this.land(mapa, ring[2] + (Math.random() - 0.5) * 20, ring[3] + 8); return; }
          // off the ring: back into the court, to the side it hit
          const a = Math.atan2((m.y - ring[1]) * 1.4 + (Math.random() - 0.5) * 20, (hoop!.x < ring[2] ? 1 : -1) * 34 + (Math.random() - 0.5) * 24), r = 50 + Math.random() * 45;
          this.land(mapa, ring[2] + Math.cos(a) * r, ring[3] + Math.sin(a) * r);
        }, BALL_BACK_MS + ms);
        return;
      }
    }
    // to a player: it goes to where they are when it gets there
    const to = m.a ? this.host.online().find((o) => o.p!.id === m.a && o !== c && o.p!.mapa === mapa) : undefined;
    const [x, y] = floorSpot(w, p.x, p.y, m.x, m.y), ms = flightMs(Math.hypot(x - p.x, y - p.y), false);
    this.host.broadcast({ t: 'tiro', id: p.id, x, y, ms });
    setTimeout(() => {
      q.flying--;
      let best: C | null = null, d = Infinity;
      for (const o of this.host.online()) {
        if (o === c || o.p!.mapa !== mapa || !this.canBall(o)) continue;
        const k = Math.hypot(o.p!.x - x, (o.p!.y - y) * 1.3);
        if (k <= (o === to ? CATCH_REACH * 3 : CATCH_REACH) && k < d) { d = k; best = o; }
      }
      if (best) this.hold(best, BALL); else this.land(mapa, x, y);
    }, BALL_BACK_MS + ms);
  }
  private score(mapa: string, q: Court, eq: Team, de: string) {
    if (q.over) return; // the game was just won: it is about to start again
    q[eq]++;
    const gana = q[eq] >= WIN_AT;
    this.host.broadcast({ t: 'cancha', r: q.r, a: q.a, eq, de, ...(gana && { gana: 1 as const }) }, undefined, mapa);
    if (!gana) return;
    q.over = true;
    setTimeout(() => { q.r = q.a = 0; q.over = false; this.host.broadcast({ t: 'cancha', r: 0, a: 0 }, undefined, mapa); }, 6000);
  }

  // ---------------- the blackboards
  private boardsOf(mapa: string) { return worldOf(mapa).objects.flatMap((o, i) => (o.pizarra ? [i] : [])); }
  private sees(c: C, a: Author) { return a.key === this.host.keyOf(c) || !this.host.shuns(c, { key: a.key, uid: a.uid }); }
  private versionFor(c: C, b: Board | undefined): string {
    if (!b) return '0';
    const hidden = [...new Set(b.trazos.map((t) => t.a.k))].filter((k) => !this.sees(c, b.trazos.find((t) => t.a.k === k)!.a));
    return b.ver + (hidden.length ? '.' + hidden.sort().join('.') : '');
  }
  /** The versions this one sees: another one, and they ask for it again (also after blocking or forgiving someone). */
  tellBoards(c: C) {
    if (!c.p) return;
    const mapa = c.p.mapa, list = this.boardsOf(mapa).map((i) => ({ i, v: this.versionFor(c, this.boards.get(`${mapa}:${i}`)) }));
    if (list.length) this.host.send(c, { t: 'pizarras', list });
  }
  private dataFor(c: C, b: Board | undefined): BoardData {
    const autores: BoardData['autores'] = [], at = new Map<string, number>(), trazos: BoardData['trazos'] = [];
    for (const { a, ...t } of b?.trazos ?? []) {
      if (!at.has(a.k)) at.set(a.k, this.sees(c, a) ? autores.push({ n: a.n, k: a.k, ...(a.key === this.host.keyOf(c) && { yo: 1 as const }) }) - 1 : -1);
      const k = at.get(a.k)!;
      if (k >= 0) trazos.push({ ...t, a: k });
    }
    return { v: this.versionFor(c, b), autores, trazos };
  }
  /** Good strokes out of whatever came in. */
  private cleanStrokes(v: unknown): Stroke[] | null {
    if (!Array.isArray(v) || !v.length || v.length > BOARD_POST.trazos) return null;
    let n = 0;
    const out: Stroke[] = [];
    for (const s of v) {
      if (!Array.isArray(s?.p) || s.p.length < 2 || s.p.length % 2 || !Number.isFinite(s.w)) return null;
      n += s.p.length;
      if (n > BOARD_POST.numeros || !s.p.every((q: unknown) => Number.isFinite(q))) return null;
      const p = s.p.map((q: number, i: number) => Math.round(Math.max(-60, Math.min((i % 2 ? BOARD_H : BOARD_W) + 60, q))));
      out.push(s.b ? { b: 1, c: 0, w: ERASER_SIZE, p } : { c: CHALKS[s.c] ? s.c : 0, w: Math.max(3, Math.min(28, Math.round(s.w))), p });
    }
    return out;
  }
  /** Too much on it: what was rubbed out whole goes, then the oldest. */
  private makeRoom(b: Board) {
    const size = () => b.trazos.reduce((t, s) => t + s.p.length, 0);
    if (size() <= BOARD_ROOM) return;
    const rubs = b.trazos.flatMap((s, i) => (s.b ? [{ i, p: s.p }] : []));
    const near = (x: number, y: number, p: number[]) => {
      for (let k = 0; k < p.length; k += 2) {
        const x0 = p[k], y0 = p[k + 1], x1 = p[k + 2] ?? x0, y1 = p[k + 3] ?? y0, dx = x1 - x0, dy = y1 - y0, l = dx * dx + dy * dy;
        const u = l ? Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / l)) : 0;
        if ((x - x0 - dx * u) ** 2 + (y - y0 - dy * u) ** 2 < (ERASER_SIZE / 2 - 6) ** 2) return true;
      }
      return false;
    };
    b.trazos = b.trazos.filter((s, i) => { if (s.b) return true; for (let k = 0; k < s.p.length; k += 2) if (!rubs.some((r) => r.i > i && near(s.p[k], s.p[k + 1], r.p))) return true; return false; });
    // an eraser with nothing under it says nothing
    while (b.trazos[0]?.b || size() > BOARD_ROOM * 0.8) b.trazos.shift();
  }

  // ---------------- HTTP: /pizarra/<map>/<i> and /cuaderno/<id>, with the key of whoever is playing
  async onHttp(req: IncomingMessage, res: ServerResponse, path: string): Promise<boolean> {
    const bd = /^\/pizarra\/([\w-]+)\/(\d+)$/.exec(path), nb = /^\/cuaderno\/([a-f0-9-]{36})$/.exec(path);
    if (!bd && !nb) return false;
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'x-llave, content-type', 'access-control-allow-methods': 'GET, POST', 'access-control-max-age': '86400' };
    const json = (code: number, body: unknown) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store', ...cors }); res.end(JSON.stringify(body)); return true; };
    if (req.method === 'OPTIONS') { res.writeHead(204, cors); res.end(); return true; }
    const c = this.host.byKey(String(req.headers['x-llave'] ?? ''));
    if (!c?.p) return json(403, { ok: false, error: 'Se perdió la conexión con el juego.' });
    try {
      const post = req.method === 'POST' ? await body(req) : null;
      if (!c.p) return json(403, { ok: false });
      return bd ? this.httpBoard(c, bd[1], Number(bd[2]), post, json) : await this.httpNotebook(c, nb![1], post, json);
    } catch (e) {
      const big = e instanceof RangeError;
      if (!big) console.error('escuela:', e);
      return json(big ? 413 : 500, { ok: false, error: big ? 'Es demasiado para guardarlo de una vez.' : 'No se pudo guardar. Prueba otra vez.' });
    }
  }
  private httpBoard(c: C, mapa: string, i: number, post: any, json: (code: number, b: unknown) => boolean): boolean {
    const p = c.p!, o = isMap(mapa) ? worldOf(mapa).objects[i] : undefined, key = `${mapa}:${i}`;
    if (!o?.pizarra || p.mapa !== mapa) return json(404, { ok: false, error: 'Esa pizarra no está aquí.' });
    if (!post) return json(200, this.dataFor(c, this.boards.get(key)));
    if (reachOf(o, p.x, p.y) > BOARD_REACH + SLACK + 20) return json(403, { ok: false, error: 'Acércate a la pizarra para escribir en ella.' });
    const now = Date.now();
    if (now - (this.postedAt.get(c) ?? 0) < 700) return json(429, { ok: false, error: 'Espera un momento y prueba otra vez.' });
    const strokes = this.cleanStrokes(post.trazos);
    if (!strokes) return json(400, { ok: false, error: 'Lo que escribiste llegó dañado. Prueba otra vez.' });
    this.postedAt.set(c, now);
    let b = this.boards.get(key);
    if (!b) this.boards.set(key, (b = { ver: 0, trazos: [] }));
    const quien = this.host.keyOf(c), bag = this.host.bagOf(c), a: Author = { n: p.name, key: quien, uid: c.userId ?? undefined, k: publicKey(bag?.key ?? quien) };
    b.trazos.push(...strokes.map((s) => ({ ...s, a })));
    b.ver++;
    this.makeRoom(b);
    for (const x of this.host.online()) if (x.p!.mapa === mapa) this.tellBoards(x);
    return json(200, { ok: true });
  }

  // ---------------- notebooks
  private has(c: C, id: string) { return notebookId(c.p!.food && isNotebook(c.p!.food) ? c.p!.food : '') === id || !!this.host.bagOf(c)?.slots.some((s) => s?.k === 'cosa' && isNotebook(s.n) && notebookId(s.n) === id); }
  private async read(id: string): Promise<{ de: string; doc: Notebook } | null> {
    const d = await getPic(id);
    if (!d) return null;
    try { const doc = JSON.parse(d.datos).cuaderno as Notebook, p = cleanPages(doc?.p); return p ? { de: d.de, doc: { ...doc, p } } : null; } catch { return null; }
  }
  /** Kept like a draft of a drawing: nobody else can ask for it. An account's place is better than a guest's: it stays there. */
  private write(id: string, key: string, was: string | undefined, doc: Notebook) {
    const guest = (k: string) => k.startsWith('inv:');
    return putPic(id, { de: was && !(guest(was) && !guest(key)) ? was : key, tipo: 'borrador', datos: JSON.stringify({ cuaderno: doc }) });
  }
  private async httpNotebook(c: C, id: string, post: any, json: (code: number, b: unknown) => boolean): Promise<boolean> {
    if (!this.has(c, id)) return json(403, { ok: false, error: 'Ya no tienes ese cuaderno.' });
    const old = await this.read(id);
    if (!post) return json(200, { ok: true, cuaderno: old?.doc ?? { p: [[]] } });
    if (old?.doc.f || isSigned(c.p?.food)) return json(409, { ok: false, error: 'Este cuaderno está firmado: ya no se puede cambiar.' });
    const p = cleanPages(post.p), key = this.host.bagOf(c)?.key;
    if (!p || !key) return json(400, { ok: false, error: 'Lo que escribiste llegó dañado. Prueba otra vez.' });
    for (const pg of p) for (const l of pg) for (const r of l.r) r[0] = cleanChat(r[0]);
    // it may have been given or signed meanwhile
    if (!c.p || !this.has(c, id) || (await this.read(id))?.doc.f) return json(403, { ok: false, error: 'Ya no tienes ese cuaderno.' });
    if (!(await this.write(id, key, old?.de, { p }))) throw new Error('sin guardar');
    return json(200, { ok: true });
  }
  private async sign(c: C, titulo: unknown) {
    const p = c.p!, n = p.food, no = (msg: string) => this.host.send(c, { t: 'firmado', ok: false, msg });
    if (!isNotebook(n) || isSigned(n)) return;
    const t = cleanChat(String(titulo ?? '').replace(/[#\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, NOTEBOOK_TITLE)), key = this.host.bagOf(c)?.key;
    if (!t) return no('Ponle un título al cuaderno.');
    if (!key) return no('Espera un momento y prueba otra vez.');
    const id = notebookId(n), old = await this.read(id);
    if (!old || isBlankNotebook(old.doc.p)) return no('El cuaderno está vacío: escribe algo antes de firmarlo.');
    if (c.p?.food !== n || !(await this.write(id, key, old.de, { p: old.doc.p, f: 1, t, a: p.name }))) return no('No se pudo firmar. Prueba otra vez.');
    if (c.p?.food !== n) return;
    this.hold(c, signedName(n, t));
    this.host.send(c, { t: 'firmado', ok: true });
  }
  /** Thrown away for good: what was written goes too. */
  async forget(n: string) { const d = await getPic(notebookId(n)); if (d) await dropPic(notebookId(n), d.de); }
}

/** Is what the hand holds something that must be put away before taking another thing? */
export const handsFull = (held: string | null | undefined) => isInstrument(held) || isSchool(held) || !!cookItem(held);

function body(req: IncomingMessage): Promise<any> {
  return new Promise((done, fail) => {
    const parts: Buffer[] = [];
    let n = 0;
    req.on('data', (d: Buffer) => { n += d.length; if (n <= MAX_BODY) parts.push(d); else parts.length = 0; });
    req.on('error', fail);
    req.on('end', () => { if (n > MAX_BODY) return fail(new RangeError()); try { done(JSON.parse(Buffer.concat(parts).toString('utf8')) ?? {}); } catch { done({}); } });
  });
}
