/**
 * Friends, friend requests and blocks of each account, kept in server/data/social.json.
 * Only accounts take part (a guest has no lasting identity). Other players never see the account's
 * user id: they see its fid, an opaque key derived from it.
 */
import { readFileSync, writeFileSync, mkdirSync, renameSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { DEFAULT_APPEARANCE, type Appearance } from '../../shared/src/character.ts';

export interface Profile {
  fid: string;
  name: string;
  appearance: Appearance;
  /** Last time connected (ms). */
  seen: number;
  friends: string[];
  /** User ids asking this account to be friends. */
  incoming: string[];
  blocked: string[];
}

const DIR = new URL('../data/', import.meta.url);
const FILE = new URL('social.json', DIR);
/** Friends per account at most (the list stays light). */
export const MAX_FRIENDS = 200;

/**
 * With SUPABASE_SERVICE_ROLE_KEY (server only, never the client) everything is also kept in Supabase
 * (table social_state, one row): Render's disk is wiped on every restart and deploy.
 */
const dbUrl = process.env.VITE_SUPABASE_URL, dbKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const db = dbUrl && dbKey ? createClient(dbUrl, dbKey, { auth: { persistSession: false } }) : null;
async function loadUsers(): Promise<Record<string, Profile>> {
  if (db) {
    const { data, error } = await db.from('social_state').select('data').eq('id', 1).maybeSingle();
    if (error) console.error('social: no se pudo leer Supabase:', error.message);
    else if (data?.data) return data.data as Record<string, Profile>;
  }
  return existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {};
}
const users: Record<string, Profile> = await loadUsers();
console.log(`social: ${Object.keys(users).length} cuentas (${db ? 'Supabase' : 'archivo local'})`);
function saveDb(): Promise<void> {
  if (!db) return Promise.resolve();
  return Promise.resolve(db.from('social_state').upsert({ id: 1, data: users, updated_at: new Date().toISOString() })
    .then(({ error }) => { if (error) console.error('social: no se pudo guardar en Supabase:', error.message); }));
}
const byFid = new Map<string, string>();
for (const [uid, p] of Object.entries(users)) byFid.set(p.fid, uid);

let saveTimer: ReturnType<typeof setTimeout> | null = null;
/** Saves a moment later (several changes, one write), through a temporary file. */
function save() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    mkdirSync(DIR, { recursive: true });
    const tmp = new URL('social.json.tmp', DIR);
    writeFileSync(tmp, JSON.stringify(users));
    renameSync(tmp, FILE);
    void saveDb();
  }, 500);
}
export function flush(): Promise<void> {
  if (!saveTimer) return Promise.resolve();
  clearTimeout(saveTimer); saveTimer = null;
  mkdirSync(DIR, { recursive: true });
  writeFileSync(FILE, JSON.stringify(users));
  return saveDb();
}

export const fidOf = (uid: string) => createHash('sha256').update('ht-friend:' + uid).digest('hex').slice(0, 16);
export const uidOfFid = (fid: string) => byFid.get(fid) ?? null;

/** The account's profile, created on first use; name and look are those of the character played. */
export function profile(uid: string): Profile {
  let p = users[uid];
  if (!p) {
    p = users[uid] = { fid: fidOf(uid), name: 'Jugador', appearance: DEFAULT_APPEARANCE, seen: Date.now(), friends: [], incoming: [], blocked: [] };
    byFid.set(p.fid, uid);
    save();
  }
  return p;
}
export const known = (uid: string) => !!users[uid];

export function touch(uid: string, name?: string, appearance?: Appearance) {
  const p = profile(uid);
  if (name) p.name = name;
  if (appearance) p.appearance = appearance;
  p.seen = Date.now();
  save();
}

const drop = (list: string[], v: string) => { const i = list.indexOf(v); if (i >= 0) list.splice(i, 1); };
export const areFriends = (a: string, b: string) => profile(a).friends.includes(b);
/** True if either one blocked the other. */
export const blockedEither = (a: string, b: string) => profile(a).blocked.includes(b) || profile(b).blocked.includes(a);

/** a asks b. Returns what happened (a request both ways makes them friends). */
export function request(a: string, b: string): 'sent' | 'friends' | 'already' | 'blocked' | 'full' {
  if (a === b) return 'already';
  const pa = profile(a), pb = profile(b);
  if (pa.friends.includes(b)) return 'already';
  if (blockedEither(a, b)) return 'blocked';
  if (pa.friends.length >= MAX_FRIENDS || pb.friends.length >= MAX_FRIENDS) return 'full';
  if (pa.incoming.includes(b)) { accept(a, b); return 'friends'; }
  if (!pb.incoming.includes(a)) pb.incoming.push(a);
  save();
  return 'sent';
}
/** a accepts b's request. */
export function accept(a: string, b: string): boolean {
  const pa = profile(a), pb = profile(b);
  if (!pa.incoming.includes(b)) return false;
  drop(pa.incoming, b); drop(pb.incoming, a);
  if (!pa.friends.includes(b)) pa.friends.push(b);
  if (!pb.friends.includes(a)) pb.friends.push(a);
  save();
  return true;
}
export function decline(a: string, b: string) { drop(profile(a).incoming, b); save(); }
export function unfriend(a: string, b: string) { drop(profile(a).friends, b); drop(profile(b).friends, a); save(); }
/** a blocks b: no friendship or requests left between them. */
export function block(a: string, b: string) {
  const pa = profile(a), pb = profile(b);
  if (!pa.blocked.includes(b)) pa.blocked.push(b);
  drop(pa.friends, b); drop(pb.friends, a); drop(pa.incoming, b); drop(pb.incoming, a);
  save();
}
/** User ids that a asked and have not answered yet. */
export const sentBy = (a: string) => Object.entries(users).filter(([, p]) => p.incoming.includes(a)).map(([uid]) => uid);
