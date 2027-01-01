/**
 * The backpack: its button beside the expressions, the window with the 20 slots (drag to rearrange,
 * press for the options), and the sheets shown big. The server keeps what is inside (server/src/bolsa.ts).
 */
import bagUrl from '../../assets/pintar/mochila.png?url';
import paletteUrl from '../../assets/pintar/paleta.png?url';
import pictureUrl from '../../assets/pintar/dibujo.png?url';
import draftUrl from '../../assets/pintar/borrador.png?url';
import { ask, h, ownPresses, toast } from './dom.ts';
import { foodName, foodUrl } from './food.ts';
import { isNotebook, isSigned, notebookTitle } from '../../shared/src/escuela.ts';
import { voteBar } from './votos.ts';
import { BAG_SLOTS, type BagClientMsg, type BagServerMsg, type Slot, type Tally, type Vote } from '../../shared/src/mochila.ts';

export interface BagApi {
  send: (m: BagClientMsg) => void;
  /** Asked to draw (from the palette), or to go on with a draft. */
  paint: (draft?: { id: string; t: string }) => void;
  /** Asked to give a drawing to someone. */
  give: (d: { id: string; t: string }) => void;
  /** Asked to put a drawing on the map. */
  place: (d: { id: string; t: string }) => void;
  /** The address of a finished drawing. */
  picture: (id: string) => string;
  /** Can the hand take something out now? (false: it says why) */
  canUse: () => boolean;
  me: () => string;
}

/** "una guitarra" → "Guitarra". */
export const nameOf = (n: string) => { const t = foodName(n).replace(/^(una?|unos|unas|el) /, ''); return t[0].toUpperCase() + t.slice(1); };

/** A sheet shown big over the game: who made it and its name on top, its votes under it (onVote null: only the counts). onBlock: asked to stop seeing this person's drawings. */
export function showSheet(host: HTMLElement, url: string, title: string, owner: string, votes?: { n: Tally; mine?: Vote; onVote: ((v: Vote | null) => void) | null }, onBlock?: () => void) {
  const bar = votes && voteBar(votes.n, votes.mine, votes.onVote);
  const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  const close = () => {
    window.removeEventListener('keydown', esc, true);
    el.classList.add('fuera');
    setTimeout(() => el.remove(), 260);
  };
  const im = h('img', { src: url, alt: title, draggable: 'false' });
  const sheet = h('div.vhoja.cargando', {}, im);
  im.onload = () => sheet.classList.remove('cargando');
  im.onerror = () => { toast('No se pudo cargar el dibujo'); close(); };
  const el = h('div.vdib', { onclick: (e: Event) => { if (e.target === el) close(); } },
    h('div.vcab', {}, h('div', {}, h('b', {}, title), h('span', {}, `de ${owner}`)),
      h('button.vx', { title: 'Cerrar (Esc)', onclick: close }, '✕')),
    sheet, bar?.el ?? null);
  if (onBlock) (bar?.el ?? el).append(h('button.vbloq', { title: 'No ver los dibujos de esta persona por 5 horas', 'aria-label': 'Bloquear sus dibujos', onclick: onBlock }, '🚫', h('span', {}, 'Bloquear')));
  // on a phone, the tap that opened it also ends in a click over it: that one must not close it
  ownPresses(el);
  window.addEventListener('keydown', esc, true);
  host.append(el);
  /** votes: new counts, while it is open. */
  return { close, votes: (n: Tally, mine?: Vote) => bar?.set(n, mine) };
}

export function bagUI(api: BagApi) {
  let slots: Slot[] = Array.from({ length: BAG_SLOTS }, () => null);
  let guest = false, holding: string | null = null, ready = false;

  // ---------------- the button, and "Guardar" over it while the hand holds something
  const count = h('span.bcount', {});
  const storeBtn = h('button.bstore.hidden', { onclick: (e: Event) => { (e.currentTarget as HTMLElement).blur(); store(); } }, 'Guardar');
  const main = h('button.bmain', { title: 'Mochila (I)', onclick: (e: Event) => { (e.currentTarget as HTMLElement).blur(); toggle(); } }, h('img.pixel', { src: bagUrl, alt: 'Mochila', draggable: 'false' }), count);
  const button = h('div.bagbtn', {}, storeBtn, main);
  function store() {
    if (!holding) return;
    if (!slots.includes(null)) return full();
    api.send({ t: 'bolsa', op: 'guardar' });
  }
  const full = () => { toast('No hay espacio en el inventario: quita algo primero', 3500); toggle(true); };
  /** What the hand holds that can be put away (food or an instrument), or null. */
  function setHolding(f: string | null) {
    if (f === holding) return;
    holding = f;
    storeBtn.classList.toggle('hidden', !f);
    if (f) storeBtn.title = `Guardar ${foodName(f)} en la mochila`;
  }
  let blinkTimer: ReturnType<typeof setTimeout> | undefined;
  /** Something went in: the backpack hops and shines for a moment. */
  function blink() {
    main.classList.remove('brilla');
    void main.offsetWidth; // starts the animation again
    main.classList.add('brilla');
    clearTimeout(blinkTimer);
    blinkTimer = setTimeout(() => main.classList.remove('brilla'), 2600);
  }

  // ---------------- the window
  const grid = h('div.bgrid', {});
  const used = h('span.bused', {});
  const foot = h('div.bfoot', {});
  const special = h('button.bspecial', { title: 'Pintar', onclick: () => { closeMenu(); ask('¿Quieres pintar?', () => { toggle(false); api.paint(); }); } },
    h('img.pixel', { src: paletteUrl, alt: '', draggable: 'false' }), h('span', {}, h('b', {}, 'Pintar'), h('i', {}, 'Dibuja en una hoja')));
  const win = h('div.bagwin.hidden', {},
    h('div.bhead', {}, h('img.pixel', { src: bagUrl, alt: '' }), h('h2', {}, 'Mochila'), h('button.aclose', { title: 'Cerrar (Esc)', onclick: () => toggle(false) }, '✕')),
    h('div.brow', {}, special),
    h('div.bsub', {}, h('b', {}, 'Inventario'), used),
    grid, foot);
  /** The drawing being looked at: its counts follow the votes. */
  let seen: { id: string; sheet: ReturnType<typeof showSheet> } | null = null;
  let menu: HTMLElement | null = null, menuAt = -1;
  const closeMenu = () => { menu?.remove(); menu = null; if (menuAt >= 0) grid.children[menuAt]?.classList.remove('on'); menuAt = -1; };
  function toggle(on = win.classList.contains('hidden')) {
    win.classList.toggle('hidden', !on);
    main.classList.toggle('on', on);
    closeMenu();
    if (on) render();
  }
  const picOf = (s: Exclude<Slot, null>) => (s.k === 'cosa' ? foodUrl(s.n) : s.k === 'dibujo' ? pictureUrl : draftUrl);
  const titleOf = (s: Exclude<Slot, null>) => (s.k === 'cosa' ? nameOf(s.n) : s.k === 'dibujo' ? `Dibujo: ${s.t}` : (s.t && s.t !== 'Borrador' ? `Borrador: ${s.t}` : 'Borrador sin título'));
  function render() {
    const n = slots.filter(Boolean).length;
    count.textContent = n ? String(n) : '';
    if (win.classList.contains('hidden')) return;
    closeMenu();
    used.textContent = `${n} / ${BAG_SLOTS}`;
    used.classList.toggle('lleno', n >= BAG_SLOTS);
    foot.textContent = !ready ? 'Abriendo tu mochila…' : guest ? 'Juegas como invitado: tu mochila se guarda solo unos días en este navegador. Inicia sesión para no perderla.' : 'Presiona un objeto para ver sus opciones. Arrástralo para cambiarlo de lugar.';
    grid.replaceChildren(...slots.map((s, i) => {
      const el = h('div.bslot' + (s ? '.' + s.k : '') + (s?.k === 'dibujo' && s.puesto ? '.puesto' : ''), { title: s ? titleOf(s) : '', 'data-i': i },
        s ? h('img.pixel', { src: picOf(s), alt: '', draggable: 'false' }) : null,
        s && s.k !== 'cosa' ? h('span.btitle', {}, s.k === 'borrador' ? 'Borrador' : s.t) : null,
        s?.k === 'cosa' && isSigned(s.n) ? h('span.btitle', {}, notebookTitle(s.n)) : null,
        s?.k === 'dibujo' && s.puesto ? h('span.bmap', {}, 'En el mapa') : null);
      if (s) el.onpointerdown = (e) => grab(e, i, el);
      return el;
    }));
  }

  /** The options of a slot, under it. */
  function openMenu(i: number, el: HTMLElement) {
    const s = slots[i];
    closeMenu();
    if (!s) return;
    const opt = (label: string, fn: () => void, cls = '') => h('button' + cls, { onclick: () => { closeMenu(); fn(); } }, label);
    const remove = (what: string) => opt('Eliminar', () => ask(`¿Eliminar ${what}? No se puede recuperar.`, () => api.send({ t: 'bolsa', op: 'quitar', i, ...(s.k !== 'cosa' && { id: s.id }) })), '.bdel');
    const opts = s.k === 'cosa'
      ? [opt('Usar', () => { if (!api.canUse()) return; api.send({ t: 'bolsa', op: 'usar', i }); toggle(false); }), remove(isNotebook(s.n) ? `${foodName(s.n)} con todo lo escrito` : foodName(s.n))]
      : s.k === 'borrador'
        ? [opt('Continuar borrador', () => { toggle(false); api.paint({ id: s.id, t: s.t }); }), remove('este borrador')]
        : [opt('Ver', () => { seen = { id: s.id, sheet: showSheet(win.parentElement!, api.picture(s.id), s.t, s.a ?? api.me(), { n: s.n ?? [0, 0, 0], onVote: null }) }; }),
          ...(s.puesto ? [h('span.bnote', {}, 'Está puesto en el mapa: tócalo ahí para recogerlo.')] : [opt('Colocar', () => { toggle(false); api.place({ id: s.id, t: s.t }); }),
            opt('Regalar a alguien', () => { toggle(false); api.give({ id: s.id, t: s.t }); }), remove(`el dibujo «${s.t}»`)])];
    menu = h('div.bmenu', {}, h('b', {}, titleOf(s)), ...opts);
    menuAt = i;
    el.classList.add('on');
    win.append(menu);
    // under the slot, inside the window
    const top = el.offsetTop + el.offsetHeight + 4, left = el.offsetLeft + el.offsetWidth / 2 - menu.offsetWidth / 2;
    menu.style.left = `${Math.max(8, Math.min(win.clientWidth - menu.offsetWidth - 8, left))}px`;
    menu.style.top = `${top + menu.offsetHeight > win.scrollHeight - 4 ? Math.max(4, el.offsetTop - menu.offsetHeight - 4) : top}px`;
  }

  // ---------------- press: options; press and move: carries it to another slot
  function grab(e: PointerEvent, i: number, el: HTMLElement) {
    if (e.button) return;
    e.preventDefault();
    const s = slots[i]!, x0 = e.clientX, y0 = e.clientY, wasOpen = menuAt === i;
    let ghost: HTMLElement | null = null, over: Element | null = null;
    el.setPointerCapture(e.pointerId);
    const slotAt = (x: number, y: number) => document.elementsFromPoint(x, y).find((k) => k.classList.contains('bslot')) ?? null;
    el.onpointermove = (m) => {
      if (!ghost && Math.hypot(m.clientX - x0, m.clientY - y0) < 7) return;
      if (!ghost) {
        closeMenu();
        ghost = h('img.bghost.pixel', { src: picOf(s), alt: '' });
        document.body.append(ghost);
        el.classList.add('lejos');
      }
      ghost.style.left = `${m.clientX}px`; ghost.style.top = `${m.clientY}px`;
      const to = slotAt(m.clientX, m.clientY);
      if (to !== over) { over?.classList.remove('over'); over = to; if (to !== el) over?.classList.add('over'); }
    };
    const end = (u: PointerEvent) => {
      el.onpointermove = el.onpointerup = el.onpointercancel = null;
      ghost?.remove();
      el.classList.remove('lejos'); over?.classList.remove('over');
      if (u.type === 'pointercancel') return;
      if (!ghost) { if (wasOpen) closeMenu(); else openMenu(i, el); return; }
      const to = slotAt(u.clientX, u.clientY), b = to ? Number((to as HTMLElement).dataset.i) : i;
      if (b === i) return;
      [slots[i], slots[b]] = [slots[b], slots[i]]; // at once; the server answers with the same
      render();
      api.send({ t: 'bolsa', op: 'mover', a: i, b });
    };
    el.onpointerup = el.onpointercancel = end;
  }
  win.addEventListener('pointerdown', (e) => { if (menu && !(e.target as Element).closest('.bmenu, .bslot')) closeMenu(); });

  return {
    button, win, toggle, setHolding, blink, store,
    isOpen: () => !win.classList.contains('hidden'),
    /** Is a drawing of yours on the map (any map) now? */
    hasPlaced: () => slots.some((x) => x?.k === 'dibujo' && x.puesto),
    /** Whether n more things fit; if not, it says so and opens the inventory. */
    hasRoom: (n = 1) => slots.filter((x) => !x).length >= n || (full(), false),
    setGuest(on: boolean) { guest = on; ready = true; render(); },
    onBag(m: Extract<BagServerMsg, { t: 'bolsa' }>) {
      slots = m.slots; ready = true;
      for (const s of slots) if (s?.k === 'dibujo' && s.id === seen?.id && s.n) seen.sheet.votes(s.n);
      render();
      if (m.que === 'lleno') full();
      else if (m.que) blink();
    },
  };
}
