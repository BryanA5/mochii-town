/**
 * What is kept of the backpacks: the slots of each account (or guest) and the drawings themselves.
 *
 * With SUPABASE_SERVICE_ROLE_KEY everything goes to Supabase (supabase/mochila.sql: tables mochilas and
 * dibujos), because Render's disk is wiped on every restart. Without it (localhost), to server/data/.
 * A guest's backpack is only kept on the disk, and is forgotten after GUEST_DAYS without playing.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { isNotebook, notebookId } from '../../shared/src/escuela.ts';
import { BAG_SLOTS, VOTES, type Slot, type Tally, type Vote } from '../../shared/src/mochila.ts';

const DIR = fileURLToPath(new URL('../data/', import.meta.url)), FILE = join(DIR, 'mochilas.json'), PICS = join(DIR, 'dibujos');
const GUEST_DAYS = 7;
const url = process.env.VITE_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
let db = url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;
if (db) {
  const { error } = await db.from('mochilas').select('uid').limit(1);
  if (error) { console.error('mochila: faltan las tablas en Supabase (ejecuta supabase/mochila.sql); por ahora se guarda en el disco:', error.message); db = null; }
}
console.log(`mochila: ${db ? 'Supabase' : 'archivo local'}`);

/** A slot as it is kept: a drawing carries who voted for it (backpack key: vote) and, if it was a present, the backpack key of who drew it (ak). Only the counts leave the server. */
export type Kept = Exclude<Slot, { k: 'dibujo' }> | (Extract<Slot, { k: 'dibujo' }> & { votos?: Record<string, Vote>; ak?: string });
export const tally = (s: Kept): Tally => {
  const n: Tally = [0, 0, 0];
  if (s?.k === 'dibujo' && s.votos) for (const v of Object.values(s.votos)) n[VOTES.indexOf(v)]++;
  return n;
};
/** The slots as their owner sees them. */
export const shown = (slots: Kept[]): Slot[] => slots.map((s) => { if (s?.k !== 'dibujo') return s; const { votos: _, ak: _ak, ...rest } = s; return { ...rest, n: tally(s) }; });
const cleanVotes = (v: unknown) => Object.fromEntries(Object.entries(v && typeof v === 'object' ? v : {}).filter(([, k]) => VOTES.includes(k as Vote))) as Record<string, Vote>;
interface Saved { slots: Kept[]; visto: number }
/** The backpacks on the disk: every one without Supabase, only the guests' with it. */
const disk: Record<string, Saved> = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {};
/** A backpack in use. */
export interface Bag { key: string; slots: Kept[] }
const open = new Map<string, Promise<Bag>>();
const isGuest = (k: string) => k.startsWith('inv:');
/** The key of a guest's backpack, from the secret their browser keeps. */
export const guestKey = (secret: string) => 'inv:' + createHash('sha256').update('ht-bolsa:' + secret).digest('hex').slice(0, 32);

/** What the players get instead of a backpack's key. */
export const publicKey = (k: string) => createHash('sha256').update('ht-dibujante:' + k).digest('hex').slice(0, 16);

/** Whatever was saved, in BAG_SLOTS good slots. Easels don't survive a restart: their drawings are back in the backpack. */
function clean(list: unknown): Kept[] {
  const src = Array.isArray(list) ? list : [];
  return Array.from({ length: BAG_SLOTS }, (_, i): Kept => {
    const s = src[i] as Kept;
    if (!s) return null;
    if (s.k === 'cosa' && typeof s.n === 'string') return { k: 'cosa', n: s.n };
    if (s.k === 'dibujo' && typeof s.id === 'string') return { k: 'dibujo', id: s.id, t: String(s.t ?? ''), ...(typeof s.a === 'string' && { a: s.a }), ...(typeof s.ak === 'string' && { ak: s.ak }), ...(s.votos && { votos: cleanVotes(s.votos) }) };
    if (s.k === 'borrador' && typeof s.id === 'string') return { k: 'borrador', id: s.id, t: String(s.t ?? '') };
    return null;
  });
}
/** Someone's backpack (always the same object while the server runs, however many times they come in). */
export function openBag(k: string): Promise<Bag> {
  let b = open.get(k);
  if (!b) {
    b = load(k);
    open.set(k, b);
    b.catch(() => open.delete(k));
  }
  return b;
}
async function load(k: string): Promise<Bag> {
  if (db && !isGuest(k)) {
    const { data, error } = await db.from('mochilas').select('slots').eq('uid', k).maybeSingle();
    if (error) throw new Error('mochila: ' + error.message); // never an empty one over a real one
    return { key: k, slots: clean(data?.slots) };
  }
  return { key: k, slots: clean(disk[k]?.slots) };
}

const dirty = new Set<Bag>();
let timer: ReturnType<typeof setTimeout> | null = null;
/** Saves it a moment later (several changes, one write). */
export function saveBag(b: Bag) {
  dirty.add(b);
  timer ??= setTimeout(() => void flushBags(), 800);
}
export async function flushBags() {
  if (timer) { clearTimeout(timer); timer = null; }
  const list = [...dirty];
  dirty.clear();
  let toDisk = false;
  for (const b of list) {
    if (db && !isGuest(b.key)) {
      const { error } = await db.from('mochilas').upsert({ uid: b.key, slots: b.slots, visto: new Date().toISOString() });
      if (error) { console.error('mochila: no se pudo guardar:', error.message); dirty.add(b); }
    } else { disk[b.key] = { slots: b.slots, visto: Date.now() }; toDisk = true; }
  }
  if (toDisk) {
    mkdirSync(DIR, { recursive: true });
    writeFileSync(FILE + '.tmp', JSON.stringify(disk));
    renameSync(FILE + '.tmp', FILE);
  }
  if (dirty.size) timer ??= setTimeout(() => void flushBags(), 15_000);
}

// ---------------- the drawings
/** A finished drawing (one image) or a draft (its layers, only for its owner). */
export interface Pic { de: string; tipo: 'dibujo' | 'borrador'; datos: string }
const okId = (id: string) => /^[a-f0-9-]{8,40}$/.test(id);
/** The last ones asked for, ready in memory. */
const recent = new Map<string, Pic>();
function remember(id: string, p: Pic) {
  recent.delete(id);
  if (p.tipo === 'dibujo') recent.set(id, p);
  while (recent.size > 40) recent.delete(recent.keys().next().value!);
}
export async function putPic(id: string, p: Pic): Promise<boolean> {
  if (!okId(id)) return false;
  if (db && !isGuest(p.de)) {
    const { error } = await db.from('dibujos').upsert({ id, de: p.de, tipo: p.tipo, datos: p.datos });
    if (error) { console.error('dibujos: no se pudo guardar:', error.message); return false; }
  } else {
    mkdirSync(PICS, { recursive: true });
    await writeFile(join(PICS, id + '.json'), JSON.stringify(p));
  }
  remember(id, p);
  return true;
}
export async function getPic(id: string): Promise<Pic | null> {
  if (!okId(id)) return null;
  const hit = recent.get(id);
  if (hit) return hit;
  let p: Pic | null = null;
  if (db) {
    const { data } = await db.from('dibujos').select('de, tipo, datos').eq('id', id).maybeSingle();
    p = data as Pic | null;
  }
  p ??= await readFile(join(PICS, id + '.json'), 'utf8').then((t) => JSON.parse(t) as Pic, () => null);
  if (p) remember(id, p);
  return p;
}
/** Accounts' drawings and guests' ones may be kept in different places. */
export const samePlace = (a: string, b: string) => !db || isGuest(a) === isGuest(b);
export async function dropPic(id: string, de: string) {
  if (!okId(id)) return;
  recent.delete(id);
  if (db && !isGuest(de)) await db.from('dibujos').delete().eq('id', id);
  else await rm(join(PICS, id + '.json'), { force: true });
}

// guests who did not come back (down here: dropPic needs okId and recent ready)
for (const [k, s] of Object.entries(disk)) if (isGuest(k) && Date.now() - s.visto > GUEST_DAYS * 86_400_000) {
  for (const x of s.slots) if (x && x.k !== 'cosa') void dropPic(x.id, k); else if (x?.k === 'cosa' && isNotebook(x.n)) void dropPic(notebookId(x.n), k);
  delete disk[k];
}
