import { WebSocketServer, type WebSocket } from 'ws';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { sanitizeAppearance, sanitizeExpression, GAZES, type Anim } from '../../shared/src/character.ts';
import { MAIN_MAP, isMap, worldOf } from '../../shared/src/world.ts';
import { atLift } from '../../shared/src/trineos.ts';
import { Sleds } from './trineos.ts';
import {
  CHAT_MAX, NAME_MAX, NET_ANIMS, RUN_SPEED, SKATE_MAX, STATUSES, TAKE_REACH, GIVE_REACH, GIFT_MS, SNOWBALL, NOTE_MAX, HIDE_MAX_MIN, GESTURES,
  isInstrument, isNote, NOTE_DIST, NOTE_MARGIN,
  type ClientMsg, type FriendInfo, type PlayerState, type Rank, type ServerMsg, type Status,
} from '../../shared/src/protocol.ts';
import { sendFile } from './archivos.ts';
import { cleanChat } from './filter.ts';
import * as social from './social.ts';
import { Bags } from './bolsa.ts';
import { flushBags } from './mochila.ts';
import { Kitchen } from './cocina.ts';
import { FIRE_SPEED, cookItem } from '../../shared/src/cocina.ts';
import { School } from './escuela.ts';
import { BALL, isNotebook, isSchool } from '../../shared/src/escuela.ts';
import { restartIn, watchRestart } from './reinicio.ts';

const PORT = Number(process.env.PORT ?? 2567);
const REQUIRE_AUTH = process.env.REQUIRE_AUTH === 'true';
const MAX_PLAYERS = Number(process.env.MAX_PLAYERS ?? 100);
const supaUrl = process.env.VITE_SUPABASE_URL;
const supaKey = process.env.VITE_SUPABASE_ANON_KEY;
const supabase = supaUrl && supaKey ? createClient(supaUrl, supaKey, { auth: { persistSession: false } }) : null;

interface Client {
  ws: WebSocket;
  p: PlayerState | null;
  userId: string | null;
  lastMoveAt: number;
  lastChatAt: number;
  lastLookAt: number;
  lastSocialAt: number;
  lastTypingAt: number;
  lastEatAt: number;
  lastGestureAt: number;
  /** Notes it may still play now (they come back with time): nobody can flood the others. */
  notes: number;
  lastNoteAt: number;
  typingCount: number;
  dirty: boolean;
  /** Who this one blocked or hid while connected, guests included: their key (keyOf) -> until when (ms). */
  shunned: Map<string, number>;
  /** It already asked to come in. */
  hello?: boolean;
  /** The browser's own secret (the one of a guest's backpack): the same person in another tab. */
  secret?: string;
  /** Last sign of life. */
  seenAt: number;
  /** Player ids taken off this one's screen (syncPair): it hears nothing about them. */
  cut: Set<string>;
}

const clients = new Set<Client>();

// The built game (npm run build -> client/dist) is served from here too, so one address (and one
// tunnel, to share it) gives the page and the game connection. /status: how many are playing.
const http = createServer(async (req, res) => {
  const path = decodeURIComponent((req.url ?? '/').split('?')[0]);
  if (path === '/status') {
    res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'no-store' });
    res.end(JSON.stringify({ ok: true, players: [...clients].filter((c) => c.p).length }));
    return;
  }
  if (await bags.onHttp(req, res, path)) return;
  if (await school.onHttp(req, res, path)) return;
  await sendFile(req, res, path);
});
const wss = new WebSocketServer({ server: http, maxPayload: 16 * 1024 });

function send(c: Client, msg: ServerMsg) {
  if (c.ws.readyState === c.ws.OPEN) c.ws.send(JSON.stringify(msg));
}
/** To everyone playing (on that map), except those who don't see the player it is about: on another map, or apart. */
function broadcast(msg: ServerMsg, except?: Client, mapa?: string) {
  const data = JSON.stringify(msg);
  const about = msg.t === 'add' ? msg.p.id : 'id' in msg ? msg.id : null;
  // (someone who disconnected is already out of the list: everyone hears about that)
  mapa ??= about ? byPlayer(about)?.p!.mapa : undefined;
  for (const c of clients) if (c !== except && c.p && (!mapa || c.p.mapa === mapa) && c.ws.readyState === c.ws.OPEN && !(about && c.cut.has(about))) c.ws.send(data);
}
const online = () => [...clients].filter((c) => c.p);
const byPlayer = (id: string) => online().find((c) => c.p!.id === id) ?? null;
const byUser = (uid: string) => online().find((c) => c.userId === uid) ?? null;
/** An account's key, or a guest's player id. */
const keyOf = (c: Client) => c.p!.fid ?? c.p!.id;
/** True when a and b must not see or reach each other (either one blocked or hid the other). */
function apart(a: Client, b: Client) {
  const now = Date.now();
  if ((a.shunned.get(keyOf(b)) ?? 0) > now || (b.shunned.get(keyOf(a)) ?? 0) > now) return true;
  return !!(a.userId && b.userId && a.userId !== b.userId && (social.blockedEither(a.userId, b.userId) || social.hiddenEither(a.userId, b.userId)));
}
/** Did c hide or block them (or they c, between accounts)? They may have left already. */
function shuns(c: Client, { key, uid }: { key?: string; uid?: string }) {
  if (uid && uid === c.userId) return false;
  if ((c.shunned.get(key ?? (uid ? social.fidOf(uid) : '')) ?? 0) > Date.now()) return true;
  return !!(uid && c.userId && (social.blockedEither(c.userId, uid) || social.hiddenEither(c.userId, uid)));
}
/** The backpacks, the drawings and the easels on the map. */
const bags = new Bags<Client>({ send, broadcast: (m, except) => broadcast(m, except), online, endOffer: (c) => endOffer(c, 'failed'), apart, shuns, keyOf, dropBall: (c) => school.dropBall(c), forget: (n) => void school.forget(n) });
/** The school: the blackboard, the notebooks and the basketball court. */
const school = new School<Client>({ send, broadcast: (m, except, mapa) => broadcast(m, except, mapa), online, endOffer: (c) => endOffer(c, 'failed'), shuns, keyOf, byKey: (k) => bags.byKey(k), bagOf: (c) => bags.bagOf(c) });
/** The restaurant's kitchen, and the plates on the tables. */
const kitchen = new Kitchen<Client>({ send, broadcast: (m, except, mapa) => broadcast(m, except, mapa), endOffer: (c) => endOffer(c, 'failed') });
const sameMap = (a: Client, b: Client) => a.p!.mapa === b.p!.mapa;
/** Takes a and b off each other's screen, or puts them back. by: the one who hid or blocked. */
function syncPair(a: Client, b: Client, by?: Client) {
  const now = apart(a, b);
  if (now === a.cut.has(b.p!.id)) return;
  for (const [me, other] of [[a, b], [b, a]]) {
    if (now) {
      if (offers.get(me)?.to === other) endOffer(me, 'failed');
      bags.dropPresents(me, other);
      me.cut.add(other.p!.id);
      send(me, { t: 'remove', id: other.p!.id, ...(me === by && { hid: 1 as const }) });
    } else {
      me.cut.delete(other.p!.id);
      if (sameMap(a, b)) send(me, { t: 'add', p: other.p! });
    }
    bags.sendEasels(me);
    school.tellBoards(me);
  }
  if (a.userId && b.userId) { sendSocial(a.userId); sendSocial(b.userId); }
}
function syncAll(by?: Client) {
  const list = online();
  list.forEach((a, i) => { for (const b of list.slice(i + 1)) syncPair(a, b, by); });
}

// ---------------- friends
/** How `viewer` sees an account: someone apart from them looks offline. */
function friendInfo(uid: string, viewer: string): FriendInfo {
  const p = social.profile(uid), mine = social.profile(viewer);
  const c = social.hiddenEither(uid, viewer) ? null : byUser(uid);
  return {
    rank: c?.p?.rank ?? p.rank, note: mine.notes?.[uid], pin: mine.pins?.includes(uid) || undefined,
    fid: p.fid, name: c?.p?.name ?? p.name, appearance: c?.p?.appearance ?? p.appearance, id: c?.p?.id ?? null, st: c?.p?.st ?? 'online', seen: c ? Date.now() : p.seen, mapa: c?.p?.mapa };
}
/** Sends an account its friends, requests, sent requests and blocks. */
function sendSocial(uid: string) {
  const c = byUser(uid);
  if (!c) return;
  const p = social.profile(uid);
  send(c, {
    t: 'social',
    friends: p.friends.map((f) => friendInfo(f, uid)),
    requests: p.incoming.map((f) => friendInfo(f, uid)),
    sent: social.sentBy(uid).map((u) => social.profile(u).fid),
    blocked: p.blocked.map((u) => social.profile(u).fid),
  });
}
/** Its friends (and those it asked) see the change: connected, away, a new name... */
function refreshAround(uid: string) {
  const p = social.profile(uid);
  for (const f of new Set([...p.friends, ...social.sentBy(uid)])) sendSocial(f);
}

/**
 * Ranks (the card's look), by account email. Kept out of the public repo: the Supabase table
 * public.rangos (correo, rango), read with the service role key (RLS on, no policies: no one else can
 * read it), checked again every 2 minutes so a new rank works at the next login without a deploy.
 * Also, for local tests: server/rangos.json { rangos: { correo: rango } } (gitignored) and the RANGOS
 * env var (the same object of correo: rango).
 */
let RANKS = new Map<string, Rank>();
const rankDb = supaUrl && process.env.SUPABASE_SERVICE_ROLE_KEY
  ? createClient(supaUrl, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }) : null;
const localRanks = await readFile(join(fileURLToPath(new URL('..', import.meta.url)), 'rangos.json'), 'utf8')
  .then((t) => JSON.parse(t).rangos as unknown, () => null);
const envRanks = (() => { try { return JSON.parse(process.env.RANGOS ?? 'null') as unknown; } catch { return null; } })();
async function loadRanks() {
  const next = new Map<string, Rank>();
  const add = (mail: unknown, r: unknown) => {
    if (typeof mail === 'string' && (r === 'supporter' || r === 'tiktoker')) next.set(mail.trim().toLowerCase(), r);
  };
  for (const src of [localRanks, envRanks]) if (src && typeof src === 'object') for (const [m, r] of Object.entries(src)) add(m, r);
  if (rankDb) {
    const { data, error } = await rankDb.from('rangos').select('correo, rango');
    if (error) { console.error('rangos: no se pudo leer Supabase:', error.message); return; } // keeps the last list
    for (const row of data ?? []) add(row.correo, row.rango);
  }
  RANKS = next;
}
await loadRanks();
console.log(`rangos: ${RANKS.size} (${rankDb ? 'Supabase' : 'solo local'})`);
if (rankDb) setInterval(() => void loadRanks(), 120_000).unref();

async function verifyToken(token: string | undefined): Promise<{ id: string; email: string } | null> {
  if (!token || !supabase) return null;
  const { data, error } = await supabase.auth.getUser(token);
  return error || !data.user ? null : { id: data.user.id, email: (data.user.email ?? '').toLowerCase() };
}

// ---------------- the mountain: the chairlift and the sled race
/** Maps with places for the race: those there hear who waits. */
const hasRaces = (mapa: string) => !!worldOf(mapa).map.carreras;
const sleds = new Sleds({
  here: (id) => { const p = byPlayer(id)?.p; return !!p && hasRaces(p.mapa); },
  // blocked or hidden from each other: they don't see each other, so they don't race together either
  together: (a, b) => { const ca = byPlayer(a), cb = byPlayer(b); return !!ca && !!cb && !ca.cut.has(b) && !cb.cut.has(a); },
  send: (ids, m) => { for (const id of ids) { const c = byPlayer(id); if (c) send(c, m); } },
  queues: (q, r) => { const data = JSON.stringify({ t: 'trineoCola', q, r } satisfies ServerMsg); for (const c of online()) if (hasRaces(c.p!.mapa) && c.ws.readyState === c.ws.OPEN) c.ws.send(data); },
});
setInterval(() => sleds.tick(), 100);
/** Those already there: who waits at the places. */
function sendQueues(c: Client) { if (hasRaces(c.p!.mapa)) send(c, { t: 'trineoCola', q: sleds.queues, r: sleds.racing }); }
/** Sits on the chairlift's chair: everyone there sees the ride (then they go through its door as usual). */
const lastChair = new WeakMap<Client, number>();
function onChair(c: Client) {
  const p = c.p, now = Date.now();
  if (!p || now - (lastChair.get(c) ?? 0) < 3000) return; // once in a while: everyone on the map hears it
  lastChair.set(c, now);
  if (atLift(worldOf(p.mapa).map, p.x, p.y)) broadcast({ t: 'silla', id: p.id });
}

/** Everyone c sees, itself included. */
const seenBy = (c: Client) => online().filter((x) => sameMap(c, x) && !c.cut.has(x.p!.id)).map((x) => x.p!);

async function onHello(c: Client, m: Extract<ClientMsg, { t: 'hello' }>) {
  if (c.p || c.hello) return;
  c.hello = true;
  const user = await verifyToken(m.token);
  if (!clients.has(c)) return; // left meanwhile: nobody would ever take that player away
  c.userId = user?.id ?? null;
  if (REQUIRE_AUTH && !c.userId) return send(c, { t: 'error', msg: 'Debes iniciar sesión para jugar.' });
  // only one of each: the one who comes in now stays; the other tab, or the player left behind by a lost connection, goes
  c.secret = typeof m.bolsa === 'string' && m.bolsa.length >= 20 ? m.bolsa : undefined;
  for (const o of [...clients]) if (o !== c && o.p && ((c.userId && o.userId === c.userId) || (c.secret && o.secret === c.secret))) {
    send(o, { t: 'otraVentana' });
    leaveGame(o);
    o.ws.close();
    setTimeout(() => o.ws.terminate(), 3000).unref(); // a dead connection never answers the closing
  }
  if ([...clients].filter((x) => x.p).length >= MAX_PLAYERS) return send(c, { t: 'error', msg: 'El servidor está lleno.' });
  const name = cleanChat(String(m.name ?? '').trim().slice(0, NAME_MAX)) || 'Invitado';
  // where they were last time (a free spot near it), or around the spawn point
  const back = Array.isArray(m.at) && m.at.length === 2 && m.at.every((v) => Number.isFinite(v)) ? m.at : null;
  const mapa = back && isMap(m.mapa) ? m.mapa : MAIN_MAP, world = worldOf(mapa), appearance = sanitizeAppearance(m.appearance);
  // who left flying comes back flying, over the same place; without the wings, on the ground near it
  const flew = m.vuela === true && world.canFly, fly = flew && !!appearance.wings.id;
  const at = back && flew ? world[fly ? 'skyNear' : 'landNear'](Math.max(0, Math.min(world.w, back[0])), Math.max(0, Math.min(world.h, back[1]))) : back
    ? world.freeSpotNear(Math.max(8, Math.min(world.w - 8, Math.round(back[0]))), Math.max(20, Math.min(world.h - 4, Math.round(back[1]))))
    : world.freeSpotNear(Math.round(world.spawn.x + (Math.random() - 0.5) * 64), Math.round(world.spawn.y + (Math.random() - 0.5) * 48));
  c.p = {
    id: randomUUID().slice(0, 8),
    mapa,
    name,
    appearance,
    x: at.x,
    y: at.y,
    ...(fly && { fly }),
    anim: 'idle',
    hf: false,
    g: 0,
    ex: null,
    st: 'online',
    fid: c.userId ? social.fidOf(c.userId) : null,
    rank: (user && RANKS.get(user.email)) || undefined,
  };
  c.lastMoveAt = Date.now();
  // those apart from this one (blocked, hidden) never appear
  for (const o of online()) if (o !== c && apart(c, o)) { c.cut.add(o.p!.id); o.cut.add(c.p.id); }
  send(c, { t: 'welcome', id: c.p.id, players: seenBy(c), time: Date.now(), gone: goneOn(mapa) });
  broadcast({ t: 'add', p: c.p }, c);
  sendQueues(c);
  void bags.join(c, m.bolsa);
  kitchen.arrive(c);
  school.arrive(c);
  if (restartIn()) send(c, { t: 'reinicio', ms: restartIn() });
  if (c.userId) {
    social.touch(c.userId, c.p.name, c.p.appearance);
    social.setRank(c.userId, c.p.rank);
    sendSocial(c.userId);
    refreshAround(c.userId);
  }
  console.log(`+ ${name} (${c.userId ? 'cuenta' : 'invitado'}) — ${[...clients].filter((x) => x.p).length} jugadores`);
}

function onMove(c: Client, m: Extract<ClientMsg, { t: 'move' }>) {
  const p = c.p;
  if (!p || !Number.isFinite(m.x) || !Number.isFinite(m.y)) return;
  const { isOnIce, feetBlocked, flyBlocked } = worldOf(p.mapa);
  const now = Date.now();
  const dt = Math.min(1, (now - c.lastMoveAt) / 1000);
  c.lastMoveAt = now;
  // anti-teleport: allow running distance plus some latency slack
  const maxDist = (isOnIce(p.x, p.y) || isOnIce(m.x, m.y) ? SKATE_MAX : (p.fuego ?? 0) > now ? RUN_SPEED * FIRE_SPEED : RUN_SPEED) * dt * 1.5 + 24;
  const dx = m.x - p.x, dy = m.y - p.y, dist = Math.hypot(dx, dy);
  const k = dist > maxDist ? maxDist / dist : 1;
  // same collisions as the client; the client checks unrounded positions, so a step that rounds
  // onto the edge of a blocked area is still accepted if a neighbouring pixel is free
  const nx = Math.round(p.x + dx * k), ny = Math.round(p.y + dy * k);
  const free = (x: number, y: number) => !(p.fly ? flyBlocked : feetBlocked)(x, y);
  if (free(nx, ny) || free(nx - 1, ny) || free(nx + 1, ny) || free(nx, ny - 1) || free(nx, ny + 1)) { p.x = nx; p.y = ny; }
  if (NET_ANIMS.includes(m.anim as Anim)) p.anim = m.anim;
  p.hf = m.hf === true;
  p.ex = sanitizeExpression(m.ex);
  p.g = Number.isInteger(m.g) && (m.g as number) >= 0 && (m.g as number) < GAZES ? (m.g as number) : 0;
  c.dirty = true;
}

/** Through a door: to the map it leads to. The answer is always where the player is now (also when it can't go). */
function onEnter(c: Client, m: Extract<ClientMsg, { t: 'enter' }>) {
  const p = c.p;
  if (!p) return;
  // a little room: the position here may be one update behind
  // (flying, you don't go in: first you come down)
  const door = p.fly ? null : worldOf(p.mapa).doorAt(p.x, p.y, 16);
  let lift = false;
  if (door && door.mapa === m.mapa) {
    sleds.leave(p.id);
    lift = atLift(worldOf(p.mapa).map, p.x, p.y);
    // offers of objects don't cross doors
    endOffer(c, 'failed');
    for (const [giver, o] of offers) if (o.to === c) endOffer(giver, 'failed');
    bags.dropPresents(c);
    broadcast({ t: 'remove', id: p.id, far: 1 }, c);
    const at = worldOf(door.mapa).freeSpotNear(door.x, door.y);
    p.mapa = door.mapa; p.x = at.x; p.y = at.y; p.pinta = 0;
    c.lastMoveAt = Date.now(); c.dirty = false;
    broadcast({ t: 'add', p }, c);
    // friends see where they are now
    if (c.userId) refreshAround(c.userId);
  }
  send(c, { t: 'map', mapa: p.mapa, x: p.x, y: p.y, players: seenBy(c), gone: goneOn(p.mapa) });
  bags.sendEasels(c);
  kitchen.arrive(c);
  school.arrive(c);
  sendQueues(c);
  // came on the chairlift: they arrive on a chair
  if (lift && worldOf(p.mapa).map.telesilla) broadcast({ t: 'silla', id: p.id, llega: 1 });
}

function onLook(c: Client, m: Extract<ClientMsg, { t: 'look' }>) {
  if (!c.p) return;
  const now = Date.now();
  if (now - c.lastLookAt < 1000) return;
  c.lastLookAt = now;
  c.p.name = cleanChat(String(m.name ?? '').trim().slice(0, NAME_MAX)) || c.p.name;
  c.p.appearance = sanitizeAppearance(m.appearance);
  broadcast({ t: 'look', id: c.p.id, name: c.p.name, appearance: c.p.appearance });
  if (c.p.fly && !c.p.appearance.wings.id) land(c); // the wings are gone
  if (c.userId) { social.touch(c.userId, c.p.name, c.p.appearance); refreshAround(c.userId); }
}

function onStatus(c: Client, m: Extract<ClientMsg, { t: 'status' }>) {
  if (!c.p || !STATUSES.includes(m.st)) return;
  c.p.st = m.st as Status;
  broadcast({ t: 'status', id: c.p.id, st: c.p.st });
  if (c.userId) refreshAround(c.userId);
}

function onUi(c: Client, m: Extract<ClientMsg, { t: 'ui' }>) {
  const on = m.on === 'cocina' || m.on === 'pizarra' || m.on === 'cuaderno' ? m.on : !!m.on;
  if (!c.p || on === (c.p.ui ?? false)) return;
  c.p.ui = on;
  broadcast({ t: 'ui', id: c.p.id, on: c.p.ui }, c);
}

function onSleep(c: Client, m: Extract<ClientMsg, { t: 'sleep' }>) {
  if (!c.p || !!m.on === !!c.p.sleep) return;
  c.p.sleep = !!m.on;
  broadcast({ t: 'sleep', id: c.p.id, on: c.p.sleep }, c);
}

/** Comes down: here, or at the nearest place where that can be done (then it is told where). */
function land(c: Client) {
  const p = c.p!, at = worldOf(p.mapa).landNear(p.x, p.y), moved = at.x !== p.x || at.y !== p.y;
  p.fly = false; p.x = at.x; p.y = at.y;
  if (moved) { c.dirty = true; c.lastMoveAt = Date.now(); }
  broadcast({ t: 'fly', id: p.id, on: false, ...(moved && at) }, moved ? undefined : c);
}
function onFly(c: Client, m: Extract<ClientMsg, { t: 'fly' }>) {
  const p = c.p;
  if (!p || !!m.on === !!p.fly) return;
  if (!m.on) return land(c);
  // only outside, with wings, and with nothing else going on (drawing, waiting on a sled)
  if (!worldOf(p.mapa).canFly || !p.appearance.wings.id || p.pinta || Object.values(sleds.queues).some((q) => q.includes(p.id))) return send(c, { t: 'fly', id: p.id, on: false, x: p.x, y: p.y });
  p.fly = true;
  broadcast({ t: 'fly', id: p.id, on: true }, c);
}

function onCry(c: Client, m: Extract<ClientMsg, { t: 'cry' }>) {
  if (!c.p || !!m.on === !!c.p.cry) return;
  c.p.cry = !!m.on;
  broadcast({ t: 'cry', id: c.p.id, on: c.p.cry }, c);
}
/** Waves, nods or shakes the head: everyone on the map plays it. */
function onGesture(c: Client, m: Extract<ClientMsg, { t: 'gesture' }>) {
  if (!c.p || !GESTURES.includes(m.g)) return;
  const now = Date.now();
  if (now - c.lastGestureAt < 400) return;
  c.lastGestureAt = now;
  broadcast({ t: 'gesture', id: c.p.id, g: m.g }, c);
}

// ---------------- food on the map: whoever asks first gets it; it comes back after its "reaparece" seconds
/** Food taken right now, by "map:index in its objects". */
const foodGone = new Set<string>();
const goneOn = (mapa: string) => [...foodGone].filter((k) => k.startsWith(mapa + ':')).map((k) => Number(k.slice(mapa.length + 1)));
function onTake(c: Client, m: Extract<ClientMsg, { t: 'take' }>) {
  const p = c.p;
  if (!p || !Number.isInteger(m.i)) return;
  const mapa = p.mapa, key = `${mapa}:${m.i}`, o = worldOf(mapa).objects[m.i];
  if (!o || (!o.food && !o.instrument) || foodGone.has(key)) return;
  // a little more than the client's reach (its position here may be one update behind)
  if (Math.hypot(p.x - o.x, p.y - o.y) > TAKE_REACH + 24) return;
  // an instrument: it stays there for the others too
  if (o.instrument) {
    if (!isInstrument(o.instrument) || isInstrument(p.food) || isSchool(p.food)) return; // one at a time: the one held is put away first
    p.food = o.instrument;
    endOffer(c, 'failed'); // what it offered is gone
    broadcast({ t: 'held', id: p.id, food: p.food });
    return;
  }
  if (isInstrument(p.food) || isSchool(p.food) || cookItem(p.food)) return; // it must be put away first
  const i = m.i;
  foodGone.add(key);
  setTimeout(() => { foodGone.delete(key); broadcast({ t: 'food', i, on: true }, undefined, mapa); }, (o.respawn ?? 20) * 1000);
  broadcast({ t: 'food', i, on: false }, undefined, mapa);
  p.food = o.food!;
  broadcast({ t: 'held', id: p.id, food: p.food });
}
/** A snowball in the hand: only on plain snow (a little room: the position here may be one update behind). */
function onSnowball(c: Client) {
  const p = c.p;
  if (!p || p.fly || p.food === SNOWBALL || isInstrument(p.food) || isSchool(p.food) || cookItem(p.food)) return;
  const { onSnow } = worldOf(p.mapa);
  if (![[0, 0], [8, 0], [-8, 0], [0, 8], [0, -8]].some(([dx, dy]) => onSnow(p.x + dx, p.y + dy))) return;
  p.food = SNOWBALL;
  endOffer(c, 'failed'); // what it offered is gone
  broadcast({ t: 'held', id: p.id, food: p.food });
}
function onThrow(c: Client, m: Extract<ClientMsg, { t: 'throw' }>) {
  const p = c.p;
  if (!p || p.food !== SNOWBALL || !Number.isFinite(m.x) || !Number.isFinite(m.y)) return;
  p.food = null;
  broadcast({ t: 'throw', id: p.id, x: Math.round(m.x), y: Math.round(m.y) }, c);
}
function onDrop(c: Client) {
  if (!c.p?.food) return;
  if (isNotebook(c.p.food)) void school.forget(c.p.food); // thrown away, with what was written
  if (c.p.food === BALL) school.dropBall(c);
  c.p.food = null;
  endOffer(c, 'failed'); // what it offered is gone
  broadcast({ t: 'held', id: c.p.id, food: null });
}
/** Notes in a row before the limit, and how many come back per second. */
const NOTE_BURST = 60, NOTE_RATE = 40; // pressing and letting go count each
function onNote(c: Client, m: Extract<ClientMsg, { t: 'note' }>) {
  const p = c.p;
  if (!p || !isInstrument(p.food) || !isNote(m.n)) return;
  const now = Date.now();
  c.notes = Math.min(NOTE_BURST, c.notes + ((now - c.lastNoteAt) / 1000) * NOTE_RATE);
  c.lastNoteAt = now;
  if (c.notes < 1) return;
  c.notes--;
  // only to those near enough to hear it (and who see this player)
  for (const o of clients)
    if (o !== c && o.p && o.p.mapa === p.mapa && !o.cut.has(p.id) && Math.hypot(o.p.x - p.x, o.p.y - p.y) < NOTE_DIST + NOTE_MARGIN) send(o, m.off ? { t: 'note', id: p.id, n: m.n, off: true } : { t: 'note', id: p.id, n: m.n });
}
/** Can what the hand holds be eaten or given? */
const isFoodHeld = (held: string | null | undefined) => !!held && held !== SNOWBALL && !isInstrument(held) && !isSchool(held);
/** Flour, a raw egg… can't be eaten. */
const canEat = (held: string | null | undefined) => isFoodHeld(held) && (!cookItem(held) || !!cookItem(held)!.edible);
function onEat(c: Client) {
  if (!c.p || !canEat(c.p.food)) return;
  const now = Date.now();
  if (now - c.lastEatAt < 1500) return;
  c.lastEatAt = now;
  broadcast({ t: 'eat', id: c.p.id }, c);
}
function onEaten(c: Client) {
  if (!c.p || !canEat(c.p.food)) return;
  c.p.food = null;
  endOffer(c, 'failed'); // what it offered is gone
  broadcast({ t: 'held', id: c.p.id, food: null }, c);
}

// ---------------- giving what you hold: one offer per giver; it lapses after GIFT_MS
interface Offer { to: Client; food: string; timer: ReturnType<typeof setTimeout> }
const offers = new Map<Client, Offer>();
const byId = (id: string) => [...clients].find((x) => x.p?.id === id);
/** Ends the offer of `giver` and tells both sides. */
function endOffer(giver: Client, result: 'accepted' | 'declined' | 'expired' | 'failed') {
  const o = offers.get(giver);
  if (!o) return;
  clearTimeout(o.timer);
  offers.delete(giver);
  if (o.to.p && giver.p) send(o.to, { t: 'giftGone', from: giver.p.id });
  if (giver.p) send(giver, { t: 'giftEnd', to: o.to.p?.id ?? '', name: o.to.p?.name ?? '', result });
}
function onGive(c: Client, m: Extract<ClientMsg, { t: 'give' }>) {
  const p = c.p, to = byId(String(m.to));
  if (!p?.food || p.food === SNOWBALL || p.food === BALL || offers.has(c) || !to?.p || to === c) return;
  if (apart(c, to) || !sameMap(c, to) || Math.hypot(p.x - to.p.x, p.y - to.p.y) > GIVE_REACH + 24) return send(c, { t: 'giftEnd', to: to.p.id, name: '', result: 'failed' });
  const offer: Offer = { to, food: p.food, timer: setTimeout(() => endOffer(c, 'expired'), GIFT_MS) };
  offers.set(c, offer);
  send(to, { t: 'gift', from: p.id, name: p.name, food: p.food, ms: GIFT_MS });
}
function onGiftAnswer(c: Client, m: Extract<ClientMsg, { t: 'giftAnswer' }>) {
  const giver = byId(String(m.from));
  const o = giver && offers.get(giver);
  if (!giver?.p || !o || o.to !== c || !c.p) return;
  if (!m.ok) return endOffer(giver, 'declined');
  // the giver must still hold it
  if (giver.p.food !== o.food) return endOffer(giver, 'failed');
  // their own notebook is not lost for it: to the backpack, or they make room and accept again
  if (c.p.food === BALL) school.dropBall(c);
  if (isNotebook(c.p.food) && !school.stow(c)) return send(c, { t: 'notice', msg: 'Tu mochila está llena: guarda o suelta tu cuaderno antes de aceptar.' });
  giver.p.food = null;
  c.p.food = o.food;
  endOffer(giver, 'accepted');
  broadcast({ t: 'held', id: giver.p.id, food: null });
  broadcast({ t: 'held', id: c.p.id, food: c.p.food });
}

function onWhisper(c: Client, m: Extract<ClientMsg, { t: 'whisper' }>) {
  if (!c.p) return;
  const now = Date.now();
  if (now - c.lastChatAt < 700) return;
  c.lastChatAt = now;
  const to = byPlayer(String(m.to));
  if (!to || to === c || apart(c, to)) return send(c, { t: 'notice', msg: 'Esa persona ya no está conectada.' });
  const text = cleanChat(String(m.text ?? '').replace(/\s+/g, ' ').trim().slice(0, CHAT_MAX));
  if (!text) return;
  const msg: ServerMsg = { t: 'whisper', from: c.p.id, fromName: c.p.name, to: to.p!.id, toName: to.p!.name, text };
  send(to, msg);
  send(c, msg);
}

function onFriend(c: Client, m: Extract<ClientMsg, { t: 'friend' }>) {
  if (!c.p) return;
  const now = Date.now();
  if (now - c.lastSocialAt < 300) return;
  c.lastSocialAt = now;
  const me = c.userId;
  if (!me) return send(c, { t: 'notice', msg: 'Inicia sesión para tener amigos.' });
  if (m.op === 'add') {
    const to = byPlayer(String(m.to));
    if (to && apart(c, to)) return send(c, { t: 'notice', msg: 'Esa persona ya no está conectada.' });
    if (!to?.userId) return send(c, { t: 'notice', msg: 'Esa persona juega como invitado: no puede tener amigos.' });
    const r = social.request(me, to.userId);
    const say: Record<typeof r, string> = {
      sent: `Solicitud de amistad enviada a ${to.p!.name}.`,
      friends: `${to.p!.name} y tú ahora son amigos.`,
      already: `${to.p!.name} ya es tu amigo.`,
      blocked: 'No puedes agregar a esa persona.',
      full: 'La lista de amigos está llena.',
    };
    send(c, { t: 'notice', msg: say[r] });
    sendSocial(me); sendSocial(to.userId);
    return;
  }
  const other = social.uidOfFid(String(m.to));
  if (!other) return;
  // the one who asked hears the answer (if connected)
  const asker = byUser(other), myName = c.p.name;
  if (m.op === 'accept') { if (social.accept(me, other) && asker) send(asker, { t: 'notice', msg: `${myName} aceptó tu solicitud de amistad.` }); }
  else if (m.op === 'decline') { social.decline(me, other); if (asker) send(asker, { t: 'notice', msg: `${myName} rechazó tu solicitud de amistad.` }); }
  else if (m.op === 'remove') social.unfriend(me, other);
  sendSocial(me); sendSocial(other);
}

function onBlock(c: Client, m: Extract<ClientMsg, { t: 'block' }>) {
  if (!c.p) return;
  const other = shun(c, String(m.to), Infinity);
  if (c.userId && other) {
    social.block(c.userId, other);
    sendSocial(c.userId); sendSocial(other);
  }
  syncAll(c);
  bags.sendEasels(c); // also those of someone who left
  school.tellBoards(c);
}
function onHide(c: Client, m: Extract<ClientMsg, { t: 'hide' }>) {
  if (!c.p || !Number.isFinite(m.min) || m.min <= 0) return;
  const until = Date.now() + Math.min(HIDE_MAX_MIN, m.min) * 60_000;
  const other = shun(c, String(m.to), until);
  if (c.userId && other) { social.hide(c.userId, other, until); social.touch(c.userId); }
  syncAll(c);
  bags.sendEasels(c);
  school.tellBoards(c);
}
/** Remembers on this connection who c blocked or hid (a player id or an account key). Returns their account, if any. */
function shun(c: Client, id: string, until: number): string | null {
  const to = byPlayer(id), other = to ? to.userId : social.uidOfFid(id);
  const key = to ? keyOf(to) : other && social.fidOf(other);
  if (!key || to === c || (other && other === c.userId)) return null;
  c.shunned.set(key, Math.max(until, c.shunned.get(key) ?? 0));
  return other;
}
function onFriendSet(c: Client, m: Extract<ClientMsg, { t: 'friendSet' }>) {
  const other = social.uidOfFid(String(m.to));
  if (!c.p || !c.userId || !other) return;
  if (typeof m.note === 'string') social.setNote(c.userId, other, m.note.trim().slice(0, NOTE_MAX));
  if (typeof m.pin === 'boolean') social.setPin(c.userId, other, m.pin);
  sendSocial(c.userId);
}

/** The dots over the head while writing: a whisper only to that person, else to everyone (not to blocks). */
function onTyping(c: Client, m: Extract<ClientMsg, { t: 'typing' }>) {
  if (!c.p) return;
  // at most 12 changes a second (the client only sends when it changes)
  const sec = Math.floor(Date.now() / 1000);
  if (sec !== c.lastTypingAt) { c.lastTypingAt = sec; c.typingCount = 0; }
  if (++c.typingCount > 12) return;
  if (m.on && m.to) {
    const to = byPlayer(String(m.to));
    if (to && to !== c && sameMap(c, to) && !apart(c, to)) send(to, { t: 'typing', id: c.p.id, on: true, w: 1 });
    return;
  }
  const data = JSON.stringify({ t: 'typing', id: c.p.id, on: !!m.on } satisfies ServerMsg);
  for (const o of online()) if (o !== c && sameMap(c, o) && o.ws.readyState === o.ws.OPEN && !apart(c, o)) o.ws.send(data);
}

function onChat(c: Client, m: Extract<ClientMsg, { t: 'chat' }>) {
  if (!c.p) return;
  const now = Date.now();
  if (now - c.lastChatAt < 700) return;
  c.lastChatAt = now;
  const text = cleanChat(String(m.text ?? '').replace(/\s+/g, ' ').trim().slice(0, CHAT_MAX));
  if (!text) return;
  // those apart from the speaker (blocked or hidden, either way) do not get the message
  const data = JSON.stringify({ t: 'chat', id: c.p.id, text } satisfies ServerMsg);
  for (const o of online()) if (o.ws.readyState === o.ws.OPEN && (o === c || (sameMap(c, o) && !apart(c, o)))) o.ws.send(data);
}

/** Out of the game: the others stop seeing it at once. */
function leaveGame(c: Client) {
  if (!clients.delete(c)) return;
  // their offer ends, and offers to them too
  endOffer(c, 'failed');
  for (const [giver, o] of offers) if (o.to === c) endOffer(giver, 'failed');
  if (!c.p) return;
  sleds.leave(c.p.id);
  school.leave(c);
  bags.leave(c);
  kitchen.leave(c);
  broadcast({ t: 'remove', id: c.p.id });
  for (const o of clients) o.cut.delete(c.p.id);
  console.log(`- ${c.p.name}`);
  // friends see them offline (unless the same account is still connected elsewhere)
  if (c.userId && !byUser(c.userId)) { social.touch(c.userId); refreshAround(c.userId); }
}

// a connection lost without a goodbye (wifi, a phone that turned off): browsers answer pings by themselves, also in a
// hidden tab, so whoever stays silent this long is gone
const PING_MS = 10_000, SILENT_MS = 35_000;
setInterval(() => {
  const now = Date.now();
  for (const c of [...clients]) if (now - c.seenAt > SILENT_MS) { leaveGame(c); c.ws.terminate(); } else c.ws.ping();
}, PING_MS).unref();

wss.on('connection', (ws) => {
  const c: Client = { ws, p: null, userId: null, lastMoveAt: Date.now(), lastChatAt: 0, lastLookAt: 0, lastSocialAt: 0, lastTypingAt: 0, lastEatAt: 0, lastGestureAt: 0, notes: NOTE_BURST, lastNoteAt: 0, typingCount: 0, dirty: false, shunned: new Map(), cut: new Set(), seenAt: Date.now() };
  clients.add(c);
  ws.on('pong', () => { c.seenAt = Date.now(); });
  ws.on('message', (raw) => {
    if (!clients.has(c)) return; // taken out: another tab is playing
    c.seenAt = Date.now();
    let m: ClientMsg;
    try { m = JSON.parse(String(raw)); } catch { return; }
    if (m.t === 'hello') void onHello(c, m);
    else if (m.t === 'bolsa' || m.t === 'pinta' || m.t === 'poner' || m.t === 'recoger' || m.t === 'regalar' || m.t === 'regaloCancelar' || m.t === 'regaloResp' || m.t === 'votar') bags.onMessage(c, m);
    else if (m.t === 'cocina' || m.t === 'servir' || m.t === 'levantar') kitchen.onMessage(c, m);
    else if (m.t === 'tomar' || m.t === 'firmar' || m.t === 'lanza' || m.t === 'agarra' || m.t === 'robar') school.onMessage(c, m);
    else if (m.t === 'getSocial') { if (c.userId) sendSocial(c.userId); }
    else if (m.t === 'snowball') onSnowball(c);
    else if (m.t === 'throw') onThrow(c, m);
    else if (m.t === 'move') onMove(c, m);
    else if (m.t === 'enter') onEnter(c, m);
    else if (m.t === 'chat') onChat(c, m);
    else if (m.t === 'look') onLook(c, m);
    else if (m.t === 'status') onStatus(c, m);
    else if (m.t === 'ui') onUi(c, m);
    else if (m.t === 'whisper') onWhisper(c, m);
    else if (m.t === 'typing') onTyping(c, m);
    else if (m.t === 'friend') onFriend(c, m);
    else if (m.t === 'block') onBlock(c, m);
    else if (m.t === 'hide') onHide(c, m);
    else if (m.t === 'friendSet') onFriendSet(c, m);
    else if (m.t === 'sleep') onSleep(c, m);
    else if (m.t === 'cry') onCry(c, m);
    else if (m.t === 'fly') onFly(c, m);
    else if (m.t === 'gesture') onGesture(c, m);
    else if (m.t === 'take') onTake(c, m);
    else if (m.t === 'drop') onDrop(c);
    else if (m.t === 'note') onNote(c, m);
    else if (m.t === 'eat') onEat(c);
    else if (m.t === 'eaten') onEaten(c);
    else if (m.t === 'give') onGive(c, m);
    else if (m.t === 'giftAnswer') onGiftAnswer(c, m);
    else if (m.t === 'silla') { if (!c.p?.fly) onChair(c); }
    else if (m.t === 'trineo') { if (c.p && !(c.p.fly && m.op === 'unir')) sleds.on(c.p.id, m); }
  });
  ws.on('close', () => leaveGame(c));
});

// hidden for a while: they see each other again when the time is up
setInterval(() => { if (online().some((c) => c.cut.size)) syncAll(); }, 5000);

// 10 Hz position broadcast
// day and night: everyone's clock follows the server's
setInterval(() => broadcast({ t: 'clock', time: Date.now() }), 60_000);

setInterval(() => {
  type Moves = Extract<ServerMsg, { t: 'moves' }>['list'];
  const byMap = new Map<string, Moves>();
  for (const c of clients)
    if (c.p && c.dirty) {
      c.dirty = false;
      let list = byMap.get(c.p.mapa);
      if (!list) byMap.set(c.p.mapa, (list = []));
      list.push([c.p.id, Math.round(c.p.x), Math.round(c.p.y), c.p.anim, c.p.hf ? 1 : 0, c.p.g, c.p.ex]);
    }
  const all = new Map([...byMap].map(([mapa, list]) => [mapa, JSON.stringify({ t: 'moves', list } satisfies ServerMsg)]));
  for (const c of online()) {
    const list = byMap.get(c.p!.mapa);
    if (!list || c.ws.readyState !== c.ws.OPEN) continue;
    if (!c.cut.size) c.ws.send(all.get(c.p!.mapa)!);
    else send(c, { t: 'moves', list: list.filter(([id]) => !c.cut.has(id)) });
  }
}, 100);

const beforeRestart = watchRestart((ms) => broadcast({ t: 'reinicio', ms }), () => online().length);
const save = () => Promise.allSettled([social.flush(), flushBags()]);
for (const sig of ['SIGINT', 'SIGTERM'] as const) process.once(sig, async () => {
  await save(); // at once, in case there is no time for more
  await beforeRestart();
  await save();
  process.exit(0);
});

// the port is taken: almost always another `npm run dev` still open (ws passes the http server's errors on)
wss.on('error', (e: NodeJS.ErrnoException) => {
  if (e.code !== 'EADDRINUSE') throw e;
  console.error(`\n✗ El juego ya está abierto en otra terminal (puerto ${PORT}). Usa ese, o ciérralo con Ctrl+C y vuelve a correr npm run dev.\n`);
  process.exit(1);
});
http.listen(PORT, () => console.log(`Mochii Town server en ws://localhost:${PORT}${REQUIRE_AUTH ? ' (requiere cuenta)' : ''}`));
