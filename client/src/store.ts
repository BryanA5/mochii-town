import { createClient, type Session } from '@supabase/supabase-js';
import { DEFAULT_APPEARANCE, sanitizeAppearance, type Appearance } from '../../shared/src/character.ts';

export const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY);

export interface Character { id: string; name: string; appearance: Appearance }

/** Most characters a player may keep (the database refuses more, too). */
export const MAX_CHARACTERS = 50;

const LOCAL_KEY = 'ht.characters';
const SELECTED_KEY = 'ht.selected';

export let session: Session | null = null;
export async function initAuth(onChange: () => void) {
  session = (await supabase.auth.getSession()).data.session;
  supabase.auth.onAuthStateChange((_e, s) => {
    const changed = (s?.user.id ?? null) !== (session?.user.id ?? null);
    session = s;
    if (changed) onChange();
  });
}

const isLocalId = (id: string) => id.startsWith('local-');

function readLocal(): Character[] {
  try {
    const list = JSON.parse(localStorage.getItem(LOCAL_KEY) ?? '[]') as Character[];
    return list.map((c) => ({ id: c.id, name: String(c.name).slice(0, 24), appearance: sanitizeAppearance(c.appearance) }));
  } catch {
    return [];
  }
}
function writeLocal(list: Character[]) {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(list));
}

export async function loadCharacters(): Promise<Character[]> {
  if (!session) {
    const list = readLocal();
    return list.length ? list : [newCharacter('Humano')];
  }
  const { data, error } = await supabase.from('characters').select('id,name,appearance').order('created_at');
  if (error) throw error;
  let list = (data ?? []).map((c) => ({ id: c.id, name: c.name, appearance: sanitizeAppearance(c.appearance) }));
  // first login: upload the characters made as guest
  const local = readLocal();
  if (!list.length && local.length) {
    for (const c of local) list.push(await saveCharacter({ ...c, id: `local-${c.id}` }));
    writeLocal([]);
  }
  return list.length ? list : [newCharacter('Humano')];
}

export function newCharacter(name = 'Nuevo', appearance: Appearance = DEFAULT_APPEARANCE): Character {
  return { id: `local-${crypto.randomUUID()}`, name, appearance: structuredClone(appearance) };
}

export async function saveCharacter(c: Character): Promise<Character> {
  const name = c.name.trim().slice(0, 24) || 'Humano';
  if (!session) {
    const list = readLocal();
    const saved = { ...c, name };
    const i = list.findIndex((x) => x.id === c.id);
    if (i < 0 && list.length >= MAX_CHARACTERS) throw new Error(`ya tienes ${MAX_CHARACTERS} personajes (el máximo)`);
    if (i >= 0) list[i] = saved; else list.push(saved);
    writeLocal(list);
    return saved;
  }
  if (isLocalId(c.id)) {
    const { data, error } = await supabase
      .from('characters')
      .insert({ owner_id: session.user.id, name, appearance: c.appearance })
      .select('id,name,appearance')
      .single();
    if (error) throw error;
    return { id: data.id, name: data.name, appearance: sanitizeAppearance(data.appearance) };
  }
  const { error } = await supabase.from('characters').update({ name, appearance: c.appearance }).eq('id', c.id);
  if (error) throw error;
  return { ...c, name };
}

export async function deleteCharacter(id: string) {
  if (!session || isLocalId(id)) {
    writeLocal(readLocal().filter((c) => c.id !== id));
    return;
  }
  const { error } = await supabase.from('characters').delete().eq('id', id);
  if (error) throw error;
}

export const getSelectedId = () => localStorage.getItem(SELECTED_KEY);
export const setSelectedId = (id: string) => localStorage.setItem(SELECTED_KEY, id);
