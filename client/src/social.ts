import { ask, h } from './dom.ts';
import { tr } from './idioma.ts';
import { faceIcon, profileFace } from './charbar.ts';
import { foodName, foodUrl } from './food.ts';
import TIKTOK_CARD from '../../assets/perfil/tiktok.png';
import TIKTOK_OWN from '../../assets/perfil/tiktok-propio.png';
import type { Appearance } from '../../shared/src/character.ts';
import { GIVE_REACH, NOTE_MAX, isInstrument, type ClientMsg, type FriendInfo, type PlayerState, type Rank, type ServerMsg, type Status } from '../../shared/src/protocol.ts';

/**
 * Friends and the people around you: the card of the player you click (top left) with its options
 * menu, the friends panel (pinned friends, private notes), friend requests in the notifications,
 * whispers, and hiding or blocking someone. The server takes hidden and blocked people off both
 * screens, so here they are simply gone.
 */

const ICONS: Record<string, string> = {
  music: '<path d="M12 3v10.6A4 4 0 1 0 14 17V7h4V3z"/>',
  whisper: '<path d="M12 3C6.5 3 2 6.6 2 11c0 2.4 1.3 4.5 3.4 6L4 21l4.6-2.3c1.1.3 2.2.4 3.4.4 5.5 0 10-3.6 10-8s-4.5-8-10-8z"/>',
  addFriend: '<circle cx="9" cy="8" r="4"/><path d="M1 21c0-4.4 3.6-7 8-7s8 2.6 8 7z"/><path d="M19 7h2v3h3v2h-3v3h-2v-3h-3v-2h3z"/>',
  unfriend: '<circle cx="9" cy="8" r="4"/><path d="M1 21c0-4.4 3.6-7 8-7s8 2.6 8 7z"/><path d="M16 10h8v2h-8z"/>',
  pending: '<circle cx="9" cy="8" r="4"/><path d="M1 21c0-4.4 3.6-7 8-7s8 2.6 8 7z"/><path d="M20 6a4 4 0 1 1 0 8 4 4 0 0 1 0-8zm-.6 1.5v3l2.3 1.4.6-1-1.7-1V7.5z"/>',
  hide: '<path d="M2.8 2.2 1.4 3.6l3.3 3.3C2.9 8.3 1.6 10 1 12c1.7 4.4 6 7.5 11 7.5 1.6 0 3.2-.3 4.6-.9l3.8 3.8 1.4-1.4zM12 17a5 5 0 0 1-5-5c0-.8.2-1.5.5-2.2l1.6 1.6A3 3 0 0 0 12 15c.3 0 .6 0 .8-.1l1.6 1.6c-.7.3-1.5.5-2.4.5zm0-12.5c-1.4 0-2.7.2-4 .7l2.2 2.2A5 5 0 0 1 17 12c0 .6-.1 1.2-.3 1.8l3.2 3.2c1.4-1.3 2.5-3 3.1-5-1.7-4.4-6-7.5-11-7.5z"/>',
  block: '<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 2.5c1.7 0 3.3.6 4.6 1.6L6.1 16.6A7.5 7.5 0 0 1 12 4.5zm0 15c-1.7 0-3.3-.6-4.6-1.6L17.9 7.4A7.5 7.5 0 0 1 12 19.5z"/>',
  cog: '<path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.49.49 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.48.48 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96a.48.48 0 0 0-.59.22L2.74 8.87a.47.47 0 0 0 .12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32a.47.47 0 0 0-.12-.61zM12 15.6A3.6 3.6 0 1 1 12 8.4a3.6 3.6 0 0 1 0 7.2z"/>',
  userCog: '<circle cx="8" cy="7" r="4"/><path d="M0 20c0-4.2 3.3-6.5 8-6.5 1.3 0 2.5.2 3.6.5A6.5 6.5 0 0 0 11 20z"/><path d="M19.6 15.8a3.5 3.5 0 0 0 0-1.1l1.1-.9-1-1.8-1.3.5a3.6 3.6 0 0 0-1-.5L17.2 11h-2l-.2 1.4a3.6 3.6 0 0 0-1 .5l-1.3-.5-1 1.8 1.1.9a3.5 3.5 0 0 0 0 1.1l-1.1.9 1 1.8 1.3-.5c.3.2.6.4 1 .5l.2 1.4h2l.2-1.4c.4-.1.7-.3 1-.5l1.3.5 1-1.8zm-3.4.9a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z"/>',
  moon: '<path d="M14.5 2.5A9.5 9.5 0 1 0 21.5 17 8 8 0 0 1 14.5 2.5z"/>',
  search: '<path d="M10 3a7 7 0 0 1 5.6 11.2l5.6 5.6-1.4 1.4-5.6-5.6A7 7 0 1 1 10 3zm0 2a5 5 0 1 0 0 10 5 5 0 0 0 0-10z"/>',
  gift: '<path d="M20 7h-2.2A3 3 0 0 0 12 3.8 3 3 0 0 0 6.2 7H4a1 1 0 0 0-1 1v3a1 1 0 0 0 1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0 1-1V8a1 1 0 0 0-1-1zM15 5a1 1 0 1 1 0 2h-2a2 2 0 0 1 2-2zM9 5a2 2 0 0 1 2 2H9a1 1 0 1 1 0-2zm2 15H6v-8h5zm0-9H5V9h6zm7 9h-5v-8h5zm1-9h-6V9h6z"/>',
  plug: '<path d="M7 1.5h2.6V7H7zM14.4 1.5H17V7h-2.6zM4.5 8h15v2.6H18V13a6 6 0 0 1-4.7 5.8v3.7h-2.6v-3.7A6 6 0 0 1 6 13v-2.4H4.5z"/>',
  note: '<path d="M5 2h14a2 2 0 0 1 2 2v11l-6 7H5a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm1.5 4v2h2V6zm4 0v2h7V6zm-4 4.5v2h2v-2zm4 0v2h7v-2zm-4 4.5v2h2v-2zM14 20l4.8-5.6H14z"/>',
  pin: '<path d="M7 2h10v2.2h-1.5V10c2 .9 3.3 2.5 3.5 4.8h-5.9V20L12 22.5 10.9 20v-5.200H5c.2-2.300 1.500-3.900 3.500-4.800V4.200H7z"/>',
  profile: '<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 3.500a3.600 3.600 0 1 1 0 7.200 3.600 3.600 0 0 1 0-7.200zM12 20a8 8 0 0 1-6-2.700c.8-1.900 2.700-3.200 6-3.200s5.200 1.300 6 3.200A8 8 0 0 1 12 20z"/>',
  friend: '<circle cx="9" cy="8" r="4"/><path d="M1 21c0-4.4 3.6-7 8-7s8 2.6 8 7z"/><path d="m21.700 6.500 1.500 1.500-5.700 5.700-3.200-3.200 1.500-1.500 1.700 1.700z"/>',
  close: '<path d="M5.6 4.2 12 10.6l6.4-6.4 1.4 1.4-6.4 6.4 6.4 6.4-1.4 1.4-6.4-6.4-6.4 6.4-1.4-1.4 6.4-6.4-6.4-6.4z"/>',
};
export const icon = (name: string) => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('class', 'ico');
  s.innerHTML = ICONS[name];
  return s;
};

/** The status mark: nothing when online, a moon when away, a red circle when busy. */
export function statusMark(st: Status) {
  if (st === 'away') return h('span.stmark.away', { title: 'Away' }, icon('moon'));
  if (st === 'busy') return h('span.stmark.busy', { title: 'Busy' });
  return null;
}
const ST_TEXT: Record<Status, string> = { online: 'Online', away: 'Away', busy: 'Busy' };
/** Where a friend is, in the list (over their status). */
const PLACE: Record<string, string> = { mapa: 'Mapa principal', cafeteria: 'Cafetería', restaurante: 'Restaurante', escuela: 'Escuela', cima: 'Montaña' };

/** A face in a circle (the friends list, requests, the player card). */
const faceCircle = (app: Appearance, cls = '') => h('span.fface' + cls, {}, faceIcon(app));

/** "hace un momento", "hace 1 minuto", "hace 3 horas", "hace 2 días". */
function ago(ms: number, now: number) {
  const s = Math.max(0, (now - ms) / 1000);
  const n = (v: number, one: string) => `hace ${Math.floor(v)} ${one}${v >= 2 ? 's' : ''}`;
  if (s < 60) return 'hace un momento';
  if (s < 3600) return n(s / 60, 'minuto');
  if (s < 86400) return n(s / 3600, 'hora');
  return n(s / 86400, 'día');
}

/** Whose card is shown: a player on the map, a friend who may be offline (id null), or you. */
interface Shown { id: string | null; fid: string | null; name: string; appearance: Appearance; st: Status; rank?: Rank; me?: boolean }

const HIDE_KEY = 'ht.hidden';

export interface SocialApi {
  send: (m: ClientMsg) => void;
  player: (id: string) => PlayerState | undefined;
  /** Your own character (your card). */
  me: () => Omit<Shown, 'me'>;
  /** Logged in (only accounts have friends). */
  hasAccount: boolean;
  /** Starts whispering to a player (the chat turns pink). */
  whisper: (id: string, name: string) => void;
  /** A friend on the map was chosen in the list: show their card. */
  log: (text: string) => void;
  /** What your hand holds that can be given (food, an instrument), or null. */
  held: () => string | null;
  /** How far a player is from you (world px), or null if not on your map. */
  dist: (id: string) => number | null;
  /** The server's clock (ms since 1970): this computer's may be wrong. */
  now: () => number;
  /** Your volume for a player's instrument (0..1), and setting it. */
  noteVol: (p: PlayerState) => number;
  setNoteVol: (p: PlayerState, v: number) => void;
  /** The address of a drawing, and seeing it big. */
  picture: (id: string) => string;
  seePicture: (id: string, titulo: string) => void;
}

export function socialUI(api: SocialApi) {
  let data: Extract<ServerMsg, { t: 'social' }> = { t: 'social', friends: [], requests: [], sent: [], blocked: [] };
  /**
   * Accounts a guest hid (fid -> until when), to tell the server again after reloading. For an
   * account the server remembers them.
   */
  const hidden: Record<string, number> = JSON.parse(localStorage.getItem(HIDE_KEY) ?? '{}');
  function onWelcome() {
    for (const [fid, t] of Object.entries(hidden)) {
      if (t > Date.now()) api.send({ t: 'hide', to: fid, min: (t - Date.now()) / 60_000 });
      if (api.hasAccount || t <= Date.now()) delete hidden[fid];
    }
    localStorage.setItem(HIDE_KEY, JSON.stringify(hidden));
  }
  const friendOf = (fid: string | null) => (fid ? data.friends.find((f) => f.fid === fid) : undefined);
  /** Connected (maybe on another map). */
  const isOn = (f: FriendInfo) => !!f.id;

  // ---------------- things you do to someone (from their card or the friends list), always asked first
  type Who = Pick<Shown, 'id' | 'fid' | 'name'>;
  const target = (p: Who) => p.id ?? p.fid!;
  const askRemove = (p: Who) => ask(`¿Quitar a ${p.name} de tus amigos?`, () => api.send({ t: 'friend', op: 'remove', to: p.fid! }));
  const askHide = (p: Who, min: number) => {
    const time = min === 15 ? '15 minutos' : '24 horas';
    ask(`¿Ocultar a ${p.name} por ${time}? Durante ese tiempo no se verán ni podrán hablarse.`, () => {
      api.send({ t: 'hide', to: target(p), min });
      if (!api.hasAccount && p.fid) { hidden[p.fid] = Date.now() + min * 60_000; localStorage.setItem(HIDE_KEY, JSON.stringify(hidden)); }
      api.log(`${p.name} quedó oculto por ${time}.`);
      select(null);
    });
  };
  const askBlock = (p: Who) => ask(`¿Bloquear a ${p.name}? No se verán ni podrán hablarse${friendOf(p.fid) ? ', y dejarán de ser amigos' : ''}.`, () => {
    api.send({ t: 'block', to: target(p) });
    api.log(`Bloqueaste a ${p.name}.`);
    select(null);
  });

  // ---------------- the clicked player's card (top left)
  /** A player id, 'me', or 'f:' + the key of a friend chosen in the list (offline, or once they leave). */
  let selected: string | null = null;
  /** The id of the player whose card is shown (they get an outline on the map). */
  let shownId: string | null = null;
  const card = h('div.pcard.hidden', {});
  const menu = h('div.pmenu.hidden', {});
  const closeMenu = () => menu.classList.add('hidden');

  function shown(): Shown | null {
    if (selected === 'me') return { ...api.me(), me: true };
    if (!selected?.startsWith('f:')) return (selected && api.player(selected)) || null;
    const f = friendOf(selected.slice(2));
    return f ? (f.id && api.player(f.id)) || f : null;
  }

  function renderCard() {
    const p = shown();
    shownId = p && !p.me ? p.id : null;
    if (!p) { selected = null; card.classList.add('hidden'); closeMenu(); return; }
    const opts = p.me ? null : h('button.popts', { title: 'Opciones', onclick: (e: Event) => { e.stopPropagation(); menu.classList.toggle('hidden'); if (!menu.classList.contains('hidden')) renderMenu(p); } }, icon('cog'), h('span.caret', {}, '▾'));
    const friend = !p.me && !!friendOf(p.fid);
    // the look by rank (server/rangos.json): basic, supporter (a badge under the name) or tiktoker (a picture)
    card.className = `pcard rank-${p.rank ?? 'basic'}${friend ? ' friend' : ''}`;
    card.style.setProperty('--tk', p.rank === 'tiktoker' ? `url(${p.me ? TIKTOK_OWN : TIKTOK_CARD})` : 'none');
    card.replaceChildren(
      ...(friend ? [h('div.pfriend', {}, icon('friend'), 'AMIGO')] : []),
      h('div.pcircle', {}, profileFace(p.appearance)),
      h('div.pbox', {}, h('span.pname', {}, p.name), !p.me && !p.id ? plug() : statusMark(p.st)),
      h('div.pfoot', {}, p.rank === 'supporter' ? h('span.pbadge', {}, 'Supporter') : null, opts),
      menu,
    );
    if (p.me) closeMenu();
    if (!menu.classList.contains('hidden')) renderMenu(p);
  }
  const plug = () => h('span.stmark.plug', { title: 'Desconectado' }, icon('plug'));

  const item = (close: () => void, ic: string, label: string, fn: (() => void) | null, cls = '', title = '') =>
    h('button.pitem' + cls, { disabled: !fn, title, onclick: () => { close(); fn?.(); } }, h('span.picon', {}, icon(ic)), label);

  function renderMenu(p: Shown) {
    const it = item.bind(null, closeMenu);
    const id = p.id, off = 'Está desconectado';
    let friendItem: HTMLElement;
    if (!api.hasAccount) friendItem = it('addFriend', 'Agregar a amigos', null, '.green', 'Inicia sesión para tener amigos');
    else if (!p.fid) friendItem = it('addFriend', 'Agregar a amigos', null, '.green', 'Juega como invitado: no puede tener amigos');
    else if (friendOf(p.fid)) friendItem = it('unfriend', 'Quitar de amigos', () => askRemove(p), '.red');
    else if (data.sent.includes(p.fid)) friendItem = it('pending', 'Solicitud enviada', null, '.green');
    else friendItem = it('addFriend', 'Agregar a amigos', id ? () => api.send({ t: 'friend', op: 'add', to: id }) : null, '.green');
    // give what the hand holds: one offer at a time, waiting for the answer (up to 15 s)
    const food = api.held(), d = id ? api.dist(id) : null, near = d !== null && d <= GIVE_REACH;
    const giveItem = !id ? it('gift', 'Dar objeto', null, '.green', off)
      : !api.player(id) ? it('gift', 'Dar objeto', null, '.green', 'Está en otro lugar')
      : offerTo ? it('gift', 'Esperando respuesta…', null, '.green', 'Ya ofreciste algo: espera la respuesta')
      : !food ? it('gift', 'Dar objeto', null, '.green', 'Necesitas tener algo en la mano (recoge comida del mapa)')
      : !near ? it('gift', `Dar ${foodName(food)}`, null, '.green', 'Acércate más para dárselo')
      : it('gift', `Dar ${foodName(food)}`, () => { offerTo = id; api.send({ t: 'give', to: id }); }, '.green');
    // your own volume for their instrument (only while they hold one)
    const pl = id ? api.player(id) : undefined, playing = !!pl && isInstrument(pl.food);
    const range = h('input.vol', { type: 'range', min: 0, max: 100, step: 1, disabled: !playing, value: Math.round((pl ? api.noteVol(pl) : 1) * 100) }) as HTMLInputElement;
    const paint = () => range.style.setProperty('--p', `${range.value}%`);
    paint();
    range.oninput = () => { paint(); if (pl) api.setNoteVol(pl, Number(range.value) / 100); };
    const instItem = h('div.pinst' + (playing ? '' : '.off'), { title: playing ? '' : 'No tiene un instrumento en la mano' }, h('span.picon', {}, icon('music')), h('span', {}, 'Instrumento'), range);
    menu.replaceChildren(
      it('whisper', 'Enviar susurro', id ? () => api.whisper(id, p.name) : null, '', id ? '' : off),
      giveItem,
      instItem,
      h('div.psep', {}),
      friendItem,
      h('div.psep', {}),
      it('hide', 'Ocultar por 15 minutos', () => askHide(p, 15)),
      it('hide', 'Ocultar por 24 horas', () => askHide(p, 24 * 60)),
      it('block', 'Bloquear…', () => askBlock(p)),
    );
  }

  function select(id: string | null) {
    if (selected !== id) closeMenu();
    selected = id;
    renderCard();
  }
  /** A player left (or went to another map): a friend's card stays; any other closes. hid: you hid or blocked them. */
  function onGone(p: PlayerState | undefined, hid: boolean) {
    if (!p || shownId !== p.id) return;
    select(!hid && friendOf(p.fid) ? 'f:' + p.fid : null);
  }

  // ---------------- the bubble with a friend's note: over the note icon (mouse) or touching it
  const tip = h('div.ftip.hidden', {});
  document.body.append(tip);
  const hideTip = () => tip.classList.add('hidden');
  function noteIcon(note: string) {
    const el = h('span.fnote', {
      onpointerenter: () => {
        tip.textContent = note;
        tip.classList.remove('hidden');
        const r = el.getBoundingClientRect();
        tip.style.left = `${Math.max(6, Math.min(innerWidth - tip.offsetWidth - 6, r.left + r.width / 2 - tip.offsetWidth / 2))}px`;
        tip.style.top = `${r.top - tip.offsetHeight - 8 > 4 ? r.top - tip.offsetHeight - 8 : r.bottom + 8}px`;
      },
      // a finger leaves as soon as it lifts: there the note stays until the next touch
      onpointerleave: (e: PointerEvent) => { if (e.pointerType === 'mouse') hideTip(); },
      onclick: (e: Event) => e.stopPropagation(),
    }, icon('note'));
    return el;
  }

  // ---------------- friends panel (right)
  const search = h('input.fsearch', { type: 'search', spellcheck: false }) as HTMLInputElement;
  const flist = h('div.flist', {});
  /** The options of the friend clicked in the list, floating under their row. */
  const fmenu = h('div.fmenu.hidden', {});
  const fpanel = h('div.fwrap.hidden', {}, h('div.fpanel', {}, h('div.fsearchrow', {}, icon('search'), search), flist), fmenu);
  let menuFid: string | null = null;
  /** Writing the note of the friend whose options are open. */
  let editingNote = false;
  /** Groups folded in the list. */
  const folded = new Set<string>();
  const rowOf = new Map<string, HTMLElement>();
  search.oninput = () => { closeFriendMenu(); renderFriends(); };
  flist.onscroll = () => { hideTip(); placeMenu(); };

  function renderFriends() {
    hideTip();
    rowOf.clear();
    if (!api.hasAccount) {
      search.placeholder = 'Buscar amigos';
      flist.replaceChildren(h('div.fempty', {}, 'Inicia sesión para agregar amigos y verlos aquí.'));
      return;
    }
    const q = search.value.trim().toLowerCase();
    // connected first (by name); then the offline, the last to leave on top
    const all = [...data.friends].sort((a, b) => (isOn(a) ? 0 : 1) - (isOn(b) ? 0 : 1) || (isOn(a) ? a.name.localeCompare(b.name) : b.seen - a.seen));
    const found = q ? all.filter((f) => f.name.toLowerCase().includes(q)) : all;
    search.placeholder = `Buscar (${found.length} / ${all.length} amigos)`;
    const pinned = found.filter((f) => f.pin), rest = found.filter((f) => !f.pin);
    const group = (name: string, list: FriendInfo[]) => !list.length ? [] : [
      h('button.fgroup' + (folded.has(name) ? '.folded' : ''), { onclick: () => { if (!folded.delete(name)) folded.add(name); closeFriendMenu(); renderFriends(); } }, h('span', {}, '▾'), name),
      ...(folded.has(name) ? [] : list.map(friendRow)),
    ];
    // without pinned friends there is only one group: no titles
    flist.replaceChildren(...(pinned.length ? [...group('Fijados', pinned), ...group('General', rest)] : rest.map(friendRow)));
    if (!all.length) flist.append(h('div.fempty', {}, 'Aún no tienes amigos. Haz clic en alguien y elige «Agregar a amigos».'));
    else if (!found.length) flist.append(h('div.fempty', {}, 'Ningún amigo con ese nombre.'));
    if (menuFid && !rowOf.has(menuFid)) closeFriendMenu();
    else if (menuFid && !editingNote) renderFriendMenu();
    placeMenu();
  }
  function friendRow(f: FriendInfo) {
    const on = isOn(f);
    const row = h('div.frow' + (on ? '' : '.off') + (menuFid === f.fid ? '.sel' : ''), {
      onclick: () => {
        const same = menuFid === f.fid;
        closeFriendMenu();
        if (!same) { menuFid = f.fid; row.classList.add('sel'); renderFriendMenu(); }
      },
    },
      faceCircle(f.appearance),
      h('div.fmid', {},
        h('div.fline', {}, h('span.fname', {}, f.name), f.note ? noteIcon(f.note) : null),
        h('span.fsub', {}, on ? '' : `Desde ${ago(f.seen, api.now())}`)),
      h('div.fright', {},
        on && f.mapa ? h('span.fwhere', {}, PLACE[f.mapa] ?? f.mapa) : null,
        h('span.fst.' + (on ? f.st : 'offline'), {}, on ? ST_TEXT[f.st] : 'Offline')),
    );
    rowOf.set(f.fid, row);
    return row;
  }

  function closeFriendMenu() {
    if (menuFid) rowOf.get(menuFid)?.classList.remove('sel');
    menuFid = null; editingNote = false;
    fmenu.classList.add('hidden');
    hideTip();
  }
  function renderFriendMenu() {
    const f = friendOf(menuFid);
    if (!f) return closeFriendMenu();
    const on = isOn(f), who: Who = { id: on ? f.id : null, fid: f.fid, name: f.name };
    const it = item.bind(null, closeFriendMenu);
    let note: HTMLElement = item(() => {}, 'note', 'Editar nota', () => { editingNote = true; renderFriendMenu(); });
    let area: HTMLTextAreaElement | null = null;
    if (editingNote) {
      const back = () => { editingNote = false; renderFriendMenu(); };
      area = h('textarea.fnotetext', { maxlength: NOTE_MAX, rows: 4, placeholder: 'Escribe una nota (solo tú la ves)', value: f.note ?? '',
        onkeydown: (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); back(); } } }) as HTMLTextAreaElement;
      note = h('div.fnoteedit', {}, area, h('div.fnotebtns', {},
        h('button.fno', { onclick: back }, 'Cancelar'),
        h('button.fyes', { onclick: () => { api.send({ t: 'friendSet', to: f.fid, note: area!.value }); back(); } }, 'Guardar nota')));
    }
    fmenu.replaceChildren(
      h('div.fmhead', {}, h('b', {}, f.name), f.note ? noteIcon(f.note) : null,
        h('span.ftag', { title: 'Amigo' }, icon('friend')), on ? null : plug()),
      h('div.psep', {}),
      it('profile', 'Ver perfil', () => { toggleFriends(false); select('f:' + f.fid); }),
      h('div.psep', {}),
      note,
      it('pin', f.pin ? 'Quitar de fijados' : 'Fijar en la lista', () => api.send({ t: 'friendSet', to: f.fid, pin: !f.pin })),
      it('unfriend', 'Quitar de amigos', () => askRemove(who), '.red'),
      h('div.psep', {}),
      it('block', 'Bloquear…', () => askBlock(who)),
    );
    fmenu.classList.remove('hidden');
    placeMenu();
    area?.focus();
  }
  /** Under the friend's row, or higher when it would leave the screen. */
  function placeMenu() {
    const row = menuFid && rowOf.get(menuFid);
    if (!row) return;
    const zoom = fmenu.getBoundingClientRect().height / fmenu.offsetHeight || 1;
    const room = (innerHeight - fpanel.getBoundingClientRect().top) / zoom - fmenu.offsetHeight - 8;
    const y = flist.offsetTop + row.offsetTop + row.offsetHeight - flist.scrollTop - 4;
    fmenu.style.top = `${Math.max(0, Math.min(room, y))}px`;
  }
  function toggleFriends(show = fpanel.classList.contains('hidden')) {
    fpanel.classList.toggle('hidden', !show);
    closeFriendMenu();
    if (show) { search.value = ''; renderFriends(); if (api.hasAccount) api.send({ t: 'getSocial' }); }
  }
  // "hace 1 minuto" moves on while the list is open
  const agoTimer = setInterval(() => { if (!fpanel.classList.contains('hidden')) renderFriends(); }, 30_000);

  /** A click anywhere else closes the open menus and the friends list (its button opens and closes it by itself). */
  const onOutside = (e: PointerEvent) => {
    const el = e.target as Element;
    if (!el.closest('.fnote')) hideTip();
    if (!card.contains(el)) closeMenu();
    if (el.closest('.friendsbtn, .modal-bg')) return;
    if (!fpanel.contains(el)) toggleFriends(false);
    else if (!fmenu.contains(el) && !flist.contains(el)) closeFriendMenu();
  };
  document.addEventListener('pointerdown', onOutside, true);

  // ---------------- giving objects: the offer you made (one at a time) and the ones made to you
  /** The player you offered something to, until they answer or it lapses. */
  let offerTo: string | null = null;
  /** Offers to you (by giver id), until answered or gone. */
  const gifts = new Map<string, { name: string; food: string; until: number }>();
  /** Messages for you (an offer declined), until you close them. */
  const notes: { id: number; text: string }[] = [];
  let noteId = 0;
  const giftTimers = new Map<string, ReturnType<typeof setTimeout>>();

  // ---------------- notifications: friend requests, offers of objects, notes
  // A new one shows first as a toast outside the bell; after FRESH_MS it moves into the bell's list.
  const FRESH_MS = 15000;
  const fresh = new Set<string>();
  function markFresh(key: string) {
    fresh.add(key);
    setTimeout(() => { fresh.delete(key); changed(); }, FRESH_MS);
  }
  /** The countdown of an update: always on top, until it restarts. */
  let pinned: HTMLElement | null = null;
  const badge = h('span.badge.hidden', {});
  const toasts = h('div.toasts', {});
  function giftRow(from: string, g: { name: string; food: string }) {
    const p = api.player(from);
    return h('div.nrow.ngift', {},
      p ? faceCircle(p.appearance) : h('span.fface', {}),
      h('div.nmid', {}, h('b', {}, g.name), h('span', {}, `te quiere dar ${foodName(g.food)}`)),
      h('img.nfood.pixel', { src: foodUrl(g.food), alt: '' }),
      h('div.nbtns', {},
        h('button.nyes', { onclick: () => { api.send({ t: 'giftAnswer', from, ok: true }); dropGift(from); } }, 'Aceptar'),
        h('button.nno', { onclick: () => { api.send({ t: 'giftAnswer', from, ok: false }); dropGift(from); } }, 'Rechazar')),
    );
  }
  /** Drawings offered to you, until answered or gone (the server says so). */
  const presents = new Map<string, Extract<ServerMsg, { t: 'regaloPide' }>>();
  function presentRow(g: Extract<ServerMsg, { t: 'regaloPide' }>) {
    const p = api.player(g.from), reply = (ok: boolean) => () => api.send({ t: 'regaloResp', id: g.id, ok });
    return h('div.nrow.ngift', {},
      p ? faceCircle(p.appearance) : h('span.fface', {}),
      h('div.nmid', {}, h('b', {}, g.name), h('span', {}, `te quiere regalar el dibujo «${g.titulo}»`)),
      h('img.npic', { src: api.picture(g.id), alt: 'Ver el dibujo', title: 'Verlo en grande', onclick: () => api.seePicture(g.id, g.titulo) }),
      h('div.nbtns', {}, h('button.nyes', { onclick: reply(true) }, 'Aceptar'), h('button.nno', { onclick: reply(false) }, 'Rechazar')));
  }
  function onPresent(m: Extract<ServerMsg, { t: 'regaloPide' | 'regaloFin' }>) {
    if (m.t === 'regaloPide') { presents.set(m.id, m); markFresh('p:' + m.id); api.log(`${m.name} te quiere regalar el dibujo «${m.titulo}».`); }
    else presents.delete(m.id);
    changed();
  }
  function noteRow(n: { id: number; text: string }) {
    return h('div.nrow.nnote', {},
      h('div.nmid', {}, h('span', {}, n.text)),
      h('button.nclose', { title: 'Quitar', onclick: () => { notes.splice(notes.findIndex((x) => x.id === n.id), 1); changed(); } }, icon('close')));
  }
  function reqRow(r: (typeof data.requests)[number]) {
    return h('div.nrow', {},
      faceCircle(r.appearance),
      h('div.nmid', {}, h('b', {}, r.name), h('span', {}, 'quiere ser tu amigo')),
      h('button.nyes', { onclick: () => api.send({ t: 'friend', op: 'accept', to: r.fid }) }, 'Aceptar'),
      h('button.nno', { onclick: () => api.send({ t: 'friend', op: 'decline', to: r.fid }) }, 'Rechazar'));
  }
  /** Rows for the bell (wantFresh false) or for the toasts (true). */
  function rowsOf(wantFresh: boolean): HTMLElement[] {
    const rows: HTMLElement[] = [];
    for (const [from, g] of gifts) if (fresh.has('g:' + from) === wantFresh) rows.push(giftRow(from, g));
    for (const [id, g] of presents) if (fresh.has('p:' + id) === wantFresh) rows.push(presentRow(g));
    for (const n of notes) if (fresh.has('n:' + n.id) === wantFresh) rows.push(noteRow(n));
    for (const r of data.requests) if (fresh.has('r:' + r.fid) === wantFresh) rows.push(reqRow(r));
    return rows;
  }
  function renderRequests(): HTMLElement[] {
    const rows = rowsOf(false);
    return rows.length ? rows : [h('div.muted', {}, 'No tienes notificaciones.')];
  }
  /** The badge, the toasts and an open notifications popup follow every change. */
  function changed() {
    const n = rowsOf(false).length;
    badge.textContent = String(n);
    badge.classList.toggle('hidden', !n);
    toasts.replaceChildren(...(pinned ? [pinned] : []), ...rowsOf(true));
    onRequests?.();
  }
  function dropGift(from: string) {
    gifts.delete(from);
    clearTimeout(giftTimers.get(from));
    giftTimers.delete(from);
    changed();
  }
  /** The server's messages about giving. */
  function onGift(m: ServerMsg) {
    if (m.t === 'gift') {
      gifts.set(m.from, { name: m.name, food: m.food, until: Date.now() + m.ms });
      clearTimeout(giftTimers.get(m.from));
      markFresh('g:' + m.from);
      // the offer goes away by itself when its time is up; a note stays in the bell
      giftTimers.set(m.from, setTimeout(() => {
        dropGift(m.from);
        notes.push({ id: ++noteId, text: `${m.name} quiso darte ${foodName(m.food)}.` });
        changed();
      }, m.ms));
      api.log(`${m.name} te quiere dar ${foodName(m.food)}.`);
      changed();
    } else if (m.t === 'giftGone') {
      dropGift(m.from);
    } else if (m.t === 'giftEnd') {
      offerTo = null;
      const who = m.name || tr('El jugador');
      const text = m.result === 'declined' ? `${who} rechazó tu objeto.` : m.result === 'accepted' ? `${who} aceptó tu objeto.` : m.result === 'expired' ? `${who} no respondió a tu objeto.` : '';
      if (text) {
        notes.push({ id: ++noteId, text });
        markFresh('n:' + noteId);
        api.log(text);
        changed();
      }
      renderCard();
    }
  }
  /** A message for you from the game, in the bell. Returns how to take it away. */
  function notify(text: string) {
    const id = ++noteId;
    notes.push({ id, text });
    changed();
    return () => { const i = notes.findIndex((n) => n.id === id); if (i >= 0) { notes.splice(i, 1); changed(); } };
  }
  /** A notice that stays over the game (null: takes it away). */
  function pin(el: HTMLElement | null) { pinned = el; changed(); }
  /** Called on every 'social' message: friends, requests, blocks. */
  let onRequests: (() => void) | null = null;
  function setData(d: Extract<ServerMsg, { t: 'social' }>) {
    const before = new Set(data.requests.map((r) => r.fid));
    data = d;
    for (const r of d.requests) if (!before.has(r.fid)) { markFresh('r:' + r.fid); api.log(`${r.name} quiere ser tu amigo.`); }
    renderFriends();
    renderCard();
    changed();
  }
  renderFriends();

  return {
    card, fpanel, badge, toasts,
    select, renderCard, renderRequests, setData, onGift, onGone, onWelcome, toggleFriends, notify, pin, onPresent,
    /** The player whose card is shown. */
    get selected() { return shownId; },
    stop() { document.removeEventListener('pointerdown', onOutside, true); clearInterval(agoTimer); tip.remove(); },
    set onRequests(fn: (() => void) | null) { onRequests = fn; },
  };
}
