import { h } from './dom.ts';
import { faceIcon } from './charbar.ts';
import { foodName, foodUrl } from './food.ts';
import TIKTOK_CARD from '../../assets/perfil/tiktok.png';
import type { Appearance } from '../../shared/src/character.ts';
import type { ClientMsg, FriendInfo, PlayerState, ServerMsg, Status } from '../../shared/src/protocol.ts';

/**
 * Friends and the people around you: the card of the player you click (top left) with its options
 * menu, the friends panel, friend requests in the notifications, whispers, and hiding or blocking
 * someone. Hiding is only on this screen; blocking is kept by the server for accounts.
 */

const ICONS: Record<string, string> = {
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

/** A face in a circle (the friends list, requests, the player card). */
const faceCircle = (app: Appearance, cls = '') => h('span.fface' + cls, {}, faceIcon(app));

/** "hace 5 min", "hace 3 h", "hace 2 d". */
function ago(ms: number) {
  const s = Math.max(0, (Date.now() - ms) / 1000);
  if (s < 60) return 'hace un momento';
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  return `hace ${Math.floor(s / 86400)} d`;
}

const HIDE_KEY = 'ht.hidden';

export interface SocialApi {
  send: (m: ClientMsg) => void;
  player: (id: string) => PlayerState | undefined;
  /** Logged in (only accounts have friends). */
  hasAccount: boolean;
  /** Starts whispering to a player (the chat turns pink). */
  whisper: (id: string, name: string) => void;
  /** A friend on the map was chosen in the list: show their card. */
  log: (text: string) => void;
  /** What your hand holds (food), or null: only then can you give it. */
  held: () => string | null;
}

export function socialUI(api: SocialApi) {
  let data: Extract<ServerMsg, { t: 'social' }> = { t: 'social', friends: [], requests: [], sent: [], blocked: [] };
  /** Hidden players until a time: by account key (fid) or, for guests, by player id. */
  const hidden = new Map<string, number>(Object.entries(JSON.parse(localStorage.getItem(HIDE_KEY) ?? '{}') as Record<string, number>));
  /** Guests you blocked (only this session: they have no account to remember). */
  const blockedIds = new Set<string>();
  const keyOf = (p: PlayerState) => p.fid ?? 'p:' + p.id;
  const saveHidden = () => {
    const now = Date.now();
    for (const [k, t] of hidden) if (t <= now) hidden.delete(k);
    localStorage.setItem(HIDE_KEY, JSON.stringify(Object.fromEntries([...hidden].filter(([k]) => !k.startsWith('p:')))));
  };

  /** Not drawn and not heard: hidden for a while, or blocked. */
  function isHidden(p: PlayerState) {
    if (blockedIds.has(p.id) || (p.fid && data.blocked.includes(p.fid))) return true;
    const t = hidden.get(keyOf(p));
    return t !== undefined && t > Date.now();
  }
  const isFriend = (p: PlayerState) => !!p.fid && data.friends.some((f) => f.fid === p.fid);

  // ---------------- the clicked player's card (top left)
  let selected: string | null = null;
  const card = h('div.pcard.hidden', {});
  const menu = h('div.pmenu.hidden', {});
  const closeMenu = () => menu.classList.add('hidden');

  function renderCard() {
    const p = selected ? api.player(selected) : undefined;
    if (!p || isHidden(p)) { selected = null; card.classList.add('hidden'); closeMenu(); return; }
    const opts = h('button.popts', { title: 'Opciones', onclick: (e: Event) => { e.stopPropagation(); menu.classList.toggle('hidden'); if (!menu.classList.contains('hidden')) renderMenu(p); } }, icon('cog'), h('span.caret', {}, '▾'));
    // the look by rank (server/rangos.json): basic, supporter (a badge under the name) or tiktoker (a picture)
    card.className = `pcard rank-${p.rank ?? 'basic'}`;
    card.style.setProperty('--tk', p.rank === 'tiktoker' ? `url(${TIKTOK_CARD})` : 'none');
    card.replaceChildren(
      h('div.pcircle', {}, faceIcon(p.appearance)),
      h('div.pbox', {}, h('span.pname', {}, p.name), statusMark(p.st)),
      h('div.pfoot', {}, p.rank === 'supporter' ? h('span.pbadge', {}, 'Supporter') : null, opts),
      menu,
    );
    card.classList.remove('hidden');
    if (!menu.classList.contains('hidden')) renderMenu(p);
  }

  function renderMenu(p: PlayerState) {
    const item = (ic: string, label: string, fn: (() => void) | null, cls = '', title = '') =>
      h('button.pitem' + cls, { disabled: !fn, title, onclick: () => { closeMenu(); fn?.(); } }, h('span.picon', {}, icon(ic)), label);
    let friendItem: HTMLElement;
    if (!api.hasAccount) friendItem = item('addFriend', 'Agregar a amigos', null, '.green', 'Inicia sesión para tener amigos');
    else if (!p.fid) friendItem = item('addFriend', 'Agregar a amigos', null, '.green', 'Juega como invitado: no puede tener amigos');
    else if (isFriend(p)) friendItem = item('unfriend', 'Quitar de amigos', () => { if (confirm(`¿Quitar a ${p.name} de tus amigos?`)) api.send({ t: 'friend', op: 'remove', to: p.fid! }); }, '.red');
    else if (data.sent.includes(p.fid)) friendItem = item('pending', 'Solicitud enviada', null, '.green');
    else friendItem = item('addFriend', 'Agregar a amigos', () => api.send({ t: 'friend', op: 'add', to: p.id }), '.green');
    const hide = (min: number) => () => {
      hidden.set(keyOf(p), Date.now() + min * 60_000);
      saveHidden();
      api.log(`${p.name} quedó oculto ${min === 15 ? '15 minutos' : '24 horas'}.`);
      renderCard();
    };
    // give what the hand holds: one offer at a time, waiting for the answer (up to 15 s)
    const food = api.held();
    const giveItem = offerTo ? item('gift', 'Esperando respuesta…', null, '.green', 'Ya ofreciste algo: espera la respuesta')
      : food ? item('gift', `Dar ${foodName(food)}`, () => { offerTo = p.id; api.send({ t: 'give', to: p.id }); }, '.green')
      : item('gift', 'Dar objeto', null, '.green', 'Necesitas tener algo en la mano (recoge comida del mapa)');
    menu.replaceChildren(
      item('whisper', 'Enviar susurro', () => api.whisper(p.id, p.name)),
      giveItem,
      h('div.psep', {}),
      friendItem,
      h('div.psep', {}),
      item('hide', 'Ocultar por 15 minutos', hide(15)),
      item('hide', 'Ocultar por 24 horas', hide(24 * 60)),
      item('block', 'Bloquear…', () => {
        if (!confirm(`¿Bloquear a ${p.name}? No verás a esa persona ni sus mensajes, y no podrá escribirte.`)) return;
        blockedIds.add(p.id);
        api.send({ t: 'block', to: p.id });
        api.log(`Bloqueaste a ${p.name}.`);
        renderCard();
      }),
    );
  }

  function select(id: string | null) {
    if (selected !== id) closeMenu();
    selected = id;
    renderCard();
  }
  document.addEventListener('pointerdown', (e) => { if (!card.contains(e.target as Node)) closeMenu(); });

  // ---------------- friends panel (right)
  const search = h('input.fsearch', { type: 'search', spellcheck: false }) as HTMLInputElement;
  const flist = h('div.flist', {});
  const fpanel = h('div.fpanel.hidden', {}, h('div.fsearchrow', {}, icon('search'), search), flist);
  search.oninput = () => renderFriends();
  function renderFriends() {
    if (!api.hasAccount) {
      search.placeholder = 'Buscar amigos';
      flist.replaceChildren(h('div.fempty', {}, 'Inicia sesión para agregar amigos y verlos aquí.'));
      return;
    }
    const q = search.value.trim().toLowerCase();
    const all = [...data.friends].sort((a, b) => (a.id ? 0 : 1) - (b.id ? 0 : 1) || a.name.localeCompare(b.name));
    const shown = q ? all.filter((f) => f.name.toLowerCase().includes(q)) : all;
    search.placeholder = `Buscar (${shown.length} / ${all.length} amigos)`;
    flist.replaceChildren(...shown.map((f) => friendRow(f)));
    if (!all.length) flist.append(h('div.fempty', {}, 'Aún no tienes amigos. Haz clic en alguien y elige «Agregar a amigos».'));
    else if (!shown.length) flist.append(h('div.fempty', {}, 'Ningún amigo con ese nombre.'));
  }
  function friendRow(f: FriendInfo) {
    const on = !!f.id;
    const remove = h('button.fdel', { title: 'Quitar de amigos', onclick: (e: Event) => {
      e.stopPropagation();
      if (confirm(`¿Quitar a ${f.name} de tus amigos?`)) api.send({ t: 'friend', op: 'remove', to: f.fid });
    } }, icon('close'));
    return h('div.frow' + (on ? '' : '.off'), {
      title: on ? 'Ver su tarjeta' : `Desconectado · visto ${ago(f.seen)}`,
      onclick: () => { if (f.id && api.player(f.id)) select(f.id); },
    },
      faceCircle(f.appearance),
      h('div.fmid', {}, h('span.fname', {}, f.name), h('span.fsub', {}, on ? '' : `Visto ${ago(f.seen)}`)),
      h('span.fst.' + (on ? f.st : 'offline'), {}, on ? ST_TEXT[f.st] : 'Offline'),
      remove,
    );
  }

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
    toasts.replaceChildren(...rowsOf(true));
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
      const who = m.name || 'El jugador';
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
    select, renderCard, renderFriends, renderRequests, setData, isHidden, onGift,
    get selected() { return selected; },
    set onRequests(fn: (() => void) | null) { onRequests = fn; },
    toggleFriends(show?: boolean) {
      const on = show ?? fpanel.classList.contains('hidden');
      fpanel.classList.toggle('hidden', !on);
      if (on) { search.value = ''; renderFriends(); if (api.hasAccount) api.send({ t: 'getSocial' }); }
      return on;
    },
  };
}
