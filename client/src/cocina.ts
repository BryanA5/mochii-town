/**
 * The restaurant's kitchen on the screen: the recipe book, the shelves and the fridge seen from the front, your
 * oven from the inside, and the dome that shows the finished dish. Your oven is only yours (server/src/cocina.ts);
 * the hand work is in cocina-juegos.ts, the things of the map and the plates in game.ts.
 */
import './cocina.css';
import { h, modal, toast } from './dom.ts';
import { bigUrl, foodName } from './food.ts';
import { nameOf } from './mochila.ts';
import { cookArt, cutGame, mixGame, ownPresses, panGame, rollGame, type Done, type Work } from './cocina-juegos.ts';
import { loopCook, playCook } from './cocina-sonidos.ts';
import { COOK_MS, MAKES, OVEN_SLOTS, RECIPES, STORES, isDish, isIngredient, type CookClientMsg, type CookServerMsg } from '../../shared/src/cocina.ts';

export interface KitchenApi {
  host: () => HTMLElement;
  send: (m: CookClientMsg) => void;
  /** What the hand holds now (food, ingredients; not a snowball). */
  held: () => string | null;
}
const img = (n: string, cls = '') => h('img.pixel' + cls, { src: bigUrl(n), alt: '', draggable: 'false' });

/** Where to get each thing of a recipe: its shelf, and the tool it goes through before. */
function whereIs(n: string): string {
  const shelf = Object.values(STORES).find((s) => s.shelves.some((r) => r.includes(n)));
  if (shelf) return shelf.name;
  for (const [tool, t] of Object.entries(MAKES)) for (const [from, to] of Object.entries(t)) if (to.includes(n)) {
    const how = tool === 'sarten' ? 'sartén' : tool === 'batidora' ? 'batidora' : n === 'masa-estirada' ? 'rodillo' : 'tabla';
    return `${whereIs(from)} + ${how}`;
  }
  return '';
}

export function kitchenUI(api: KitchenApi) {
  let el: HTMLElement | null = null, work: Work | null = null, onClose: (() => void) | null = null;
  let oven: { dentro: string[]; done: number; plato?: string } = { dentro: [], done: 0 };
  /** The oven's window, to follow what the server says. */
  let paintOven: (() => void) | null = null;
  let cooking: { stop: () => void } | null = null, cookTimer: ReturnType<typeof setTimeout> | undefined;

  const key = (e: KeyboardEvent) => {
    if (document.querySelector('.modal-bg')) return;
    if (e.key === 'Escape') { e.stopPropagation(); close(); }
    if (el?.classList.contains('clibro') && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.stopPropagation(); e.preventDefault(); turn(e.key === 'ArrowRight' ? 1 : -1); }
  };
  function close() {
    work?.close(); work = null;
    if (!el) return;
    window.removeEventListener('keydown', key, true);
    el.remove(); el = null; paintOven = null;
    const f = onClose; onClose = null; f?.();
  }
  function open(cls: string, ...kids: (HTMLElement | null)[]) {
    close();
    const box = h('div.ccaja', {}, ...kids);
    const root: HTMLElement = h('div.cocina.' + cls, { onclick: (e: Event) => { if (e.target === root) close(); } }, box);
    el = root;
    ownPresses(root);
    api.host().append(root);
    window.addEventListener('keydown', key, true);
    return box;
  }
  const head = (title: string, sub: string) => h('div.ccab', {}, h('div', {}, h('b', {}, title), h('span.ctip', {}, sub)), h('button.cx', { title: 'Cerrar (Esc)', 'aria-label': 'Cerrar', onclick: close }, '✕'));

  // ---------------- a thing you press, and its little menu over it
  let picked: HTMLElement | null = null;
  function unpick() { picked?.classList.remove('on'); picked?.querySelector('.cmenu')?.remove(); picked = null; }
  function thing(n: string, action: string, fn: () => void): HTMLElement {
    const it: HTMLElement = h('div.cosa-c', {
      role: 'button', tabindex: '0', title: nameOf(n), 'aria-label': nameOf(n),
      onclick: (e: Event) => {
        e.stopPropagation();
        if ((e.target as HTMLElement).closest('.cmenu')) return;
        const same = picked === it;
        unpick();
        if (same) return;
        picked = it;
        it.classList.add('on');
        it.append(h('div.cmenu', {}, h('b', {}, nameOf(n)), h('button', { onclick: () => { unpick(); fn(); } }, action)));
      },
      onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter' && e.target === it) it.click(); },
    }, img(n));
    return it;
  }

  // ---------------- the shelves and the fridge
  function openStore(de: string) {
    const s = STORES[de], cold = de === 'nevera';
    playCook(cold ? 'nevera-abrir' : 'estante-abrir');
    const take = (n: string) => {
      const has = api.held();
      if (has) { toast(`Ya llevas ${foodName(has)} en la mano: úsalo o quítalo de tu mano`, 3200); return; }
      api.send({ t: 'cocina', op: 'tomar', de, n });
      playCook('tomar');
      close();
    };
    open(cold ? 'cnevera' : 'cestante', head(s.name, s.about),
      h('div.cmueble', { onclick: unpick }, ...s.shelves.map((row) => h('div.cnivel', {}, h('div.cfila', {}, ...row.map((n) => thing(n, 'Usar', () => take(n)))), h('div.cbalda', {})))));
    if (cold) onClose = () => playCook('nevera-cerrar');
  }

  // ---------------- the recipe book
  let page = 0;
  let turn: (d: number) => void = () => {};
  function openBook() {
    playCook('libro-abrir');
    const sheet = h('div.chojas', {});
    const num = h('span.cnum', {});
    const paint = () => {
      const r = RECIPES[page];
      sheet.replaceChildren(
        h('div.ctitulo', {}, h('i', {}, 'Plato:'), h('b', {}, nameOf(r.dish))),
        h('div.ccols', {},
          h('div', {}, h('h3', {}, 'Ingredientes'), h('ul', {}, ...r.needs.map((n) => h('li', {}, img(n), h('span', {}, h('b', {}, nameOf(n)), h('small', {}, whereIs(n))))))),
          h('div.cfoto', {}, img(r.dish), h('h3', {}, 'Notas'), h('p', {}, r.how))));
      num.textContent = `${String(page + 1).padStart(2, '0')} / ${RECIPES.length}`;
    };
    turn = (d) => { page = (page + d + RECIPES.length) % RECIPES.length; playCook('libro-pagina'); paint(); };
    open('clibro', h('button.cx', { title: 'Cerrar (Esc)', 'aria-label': 'Cerrar', onclick: close }, '✕'), h('h2', {}, 'Recetario de la casa'), sheet,
      h('div.cpaginas', {}, h('button', { title: 'Página anterior', 'aria-label': 'Página anterior', onclick: () => turn(-1) }, '‹'), num, h('button', { title: 'Página siguiente', 'aria-label': 'Página siguiente', onclick: () => turn(1) }, '›')));
    paint();
  }

  // ---------------- your oven, from the inside
  function openOven() {
    playCook('horno-abrir');
    const slots = h('div.chuecos', { onclick: unpick }), note = h('div.cnota', {});
    const put = h('button.btn.cponer', { onclick: () => { api.send({ t: 'cocina', op: 'meter' }); playCook('horno-poner'); } }) as HTMLButtonElement;
    const cook = h('button.btn.green', { onclick: () => {
      // asked always, right or wrong: the answer is the surprise
      sure(() => { api.send({ t: 'cocina', op: 'cocinar' }); close(); });
    } }, 'Cocinar') as HTMLButtonElement;
    const take = h('button.btn.green.hidden', { onclick: () => { if (api.held()) { toast('Primero suelta lo que llevas en la mano', 2500); return; } api.send({ t: 'cocina', op: 'recoger' }); playCook('plato-levantar'); close(); } }, 'Recoger plato');
    open('chorno', head('Horno especial', 'Solo tú ves lo que pones aquí'), h('div.cmueble', {}, slots, h('div.cbrasas', {})), note, h('div.cbotones', {}, put, cook, take));
    paintOven = () => {
      const has = api.held(), busy = oven.done > Date.now(), ing = isIngredient(has);
      unpick();
      if (oven.plato) slots.replaceChildren(h('div.cplato', {}, img(oven.plato)));
      else slots.replaceChildren(...Array.from({ length: OVEN_SLOTS }, (_, i) => h('div.chueco', {}, i < oven.dentro.length ? thing(oven.dentro[i], 'Quitar', () => { if (api.held()) toast(`${nameOf(oven.dentro[i])}: de vuelta en su lugar`, 1800); api.send({ t: 'cocina', op: 'sacar', i }); playCook('horno-quitar'); }) : null)));
      put.textContent = ing ? `Colocar ${nameOf(has!).toLowerCase()}` : 'Colocar ingrediente';
      put.disabled = !ing || busy || !!oven.plato || oven.dentro.length >= OVEN_SLOTS;
      cook.disabled = !oven.dentro.length || busy || !!oven.plato;
      put.classList.toggle('hidden', !!oven.plato); cook.classList.toggle('hidden', !!oven.plato); take.classList.toggle('hidden', !oven.plato);
      note.textContent = busy ? 'Se está cocinando…' : oven.plato ? `${nameOf(oven.plato)}: tu plato está listo` : oven.dentro.length >= OVEN_SLOTS ? 'El horno está lleno' : has && !ing ? `${nameOf(has)} no va en el horno` : !has && !oven.dentro.length ? 'Trae ingredientes en la mano y colócalos aquí' : `${oven.dentro.length} de ${OVEN_SLOTS}`;
      el?.classList.toggle('ardiendo', busy);
    };
    paintOven();
  }
  /** Asked before cooking, whatever is inside. */
  function sure(yes: () => void) {
    modal((shut) => h('div.modal.ask', { role: 'alertdialog' }, h('div', {}, '¿Estás seguro de que los ingredientes son los correctos?'),
      h('div.askbtns', {}, h('button.btn.ghost', { onclick: shut }, 'No'), h('button.btn.red', { onclick: () => { shut(); yes(); } }, 'Cocinar'))));
  }

  // ---------------- the dish comes out: the dome goes up
  function present(n: string, mano: boolean) {
    close();
    const cv = document.createElement('canvas'), g = cv.getContext('2d')!;
    const plate = h('div.pplato', {}, img(n)), dome = h('img.pixel.pcampana', { src: cookArt('campana'), alt: '', draggable: 'false' });
    const root = h('div.cocina.cpresenta', { onclick: () => { if (performance.now() - t0 > 1600) end(); } },
      h('div.pescena', {}, h('div.pmantel', {}), cv, h('div.pluz', {}), h('img.pixel.pcharola', { src: cookArt('charola'), alt: '', draggable: 'false' }), plate, dome),
      h('div.pnombre', {}, nameOf(n)), h('div.psub', {}, mano ? 'Lo llevas en la mano. ¡Cómelo o sírvelo!' : 'Te espera en el horno: suelta lo que llevas y recógelo'));
    const t0 = performance.now();
    el = root; api.host().append(root); window.addEventListener('keydown', key, true);
    setTimeout(() => { if (el === root) { root.classList.add('abierta'); playCook('plato-destapar'); } }, 900);
    setTimeout(() => { if (el === root) playCook('plato-listo'); }, 1250);
    // stars and confetti, in square pixels
    const S = 80, colors = ['#ffd117', '#ff7aa8', '#6fd3ff', '#8ee06a', '#c79bff', '#ff9a4a'];
    cv.width = S * 2; cv.height = S * 1.5;
    const bits = Array.from({ length: 64 }, () => ({ a: Math.random() * 6.28, v: 40 + Math.random() * 78, x: 0, y: 0, c: colors[Math.floor(Math.random() * 6)], s: Math.random() < 0.5 ? 2 : 3, w: Math.random() * 6 }));
    const stars = Array.from({ length: 16 }, (_, i) => ({ a: (i / 16) * 6.28 + Math.random() * 0.3, r: 34 + Math.random() * 34, p: Math.random() * 2.4 }));
    const draw = () => {
      if (el !== root) return;
      const t = (performance.now() - t0) / 1000 - 1.1;
      g.clearRect(0, 0, cv.width, cv.height);
      if (t > 0) {
        for (const b of bits) {
          const k = Math.min(1, t / 3.2), x = S + Math.cos(b.a) * b.v * Math.min(1, t * 1.5) * 0.9 + Math.sin(t * 3 + b.w) * 3, y = 78 + Math.sin(b.a) * b.v * 0.7 * Math.min(1, t * 1.5) - 34 * Math.min(1, t * 2) + 26 * t * t * 0.6;
          if (k >= 1) continue;
          g.globalAlpha = Math.min(1, (1 - k) * 2.5); g.fillStyle = b.c;
          g.fillRect(Math.round(x), Math.round(y), b.s, Math.abs(Math.sin(t * 7 + b.w)) > 0.4 ? b.s : 1);
        }
        for (const st of stars) {
          const q = (t * 0.8 + st.p) % 2.4, z = q < 0.8 ? Math.round(Math.sin((q / 0.8) * Math.PI) * 3) : 0;
          if (!z) continue;
          const x = Math.round(S + Math.cos(st.a) * st.r), y = Math.round(72 + Math.sin(st.a) * st.r * 0.72);
          g.globalAlpha = 1; g.fillStyle = '#fffbe0';
          g.fillRect(x - z, y, z * 2 + 1, 1); g.fillRect(x, y - z, 1, z * 2 + 1); if (z > 2) g.fillRect(x - 1, y - 1, 3, 3);
        }
        g.globalAlpha = 1;
      }
      requestAnimationFrame(draw);
    };
    draw();
    const end = () => { if (el === root) { root.classList.add('sale'); setTimeout(() => { if (el === root) close(); }, 260); } };
    setTimeout(end, 5200);
  }

  // ---------------- the hand work
  /** What each tool says when you come without what it needs. */
  const NEEDS: Record<string, string> = { sarten: 'Trae un huevo o carne en la mano para usar la sartén', tabla: 'Trae algo para cortar (pan, tomate, limón, zanahoria o papa) o una bola de masa', batidora: 'Trae un huevo en la mano para batirlo' };
  function openTool(con: string) {
    const has = api.held();
    if (!has || !MAKES[con][has]) { toast(has ? `${nameOf(has)} no va aquí. ${NEEDS[con]}` : NEEDS[con], 3600); return; }
    close();
    const done: Done = (n) => { work = null; if (n !== undefined && n !== has) api.send({ t: 'cocina', op: 'hecho', con, n }); };
    const host = api.host();
    work = con === 'sarten' ? panGame(host, has, done) : con === 'batidora' ? mixGame(host, done) : has === 'masa' ? rollGame(host, done) : cutGame(host, has, done);
  }

  /** Dishes that came out while something else covered the screen. */
  let waiting: { n: string; mano: boolean } | null = null;
  return {
    isOpen: () => !!el || !!work,
    close,
    /** Something of the kitchen was pressed. */
    use(uso: string) {
      if (STORES[uso]) openStore(uso);
      else if (uso === 'libro') openBook();
      else if (uso === 'horno') openOven();
      else if (MAKES[uso]) openTool(uso);
    },
    /** The hand changed. */
    refresh() { paintOven?.(); },
    /** Is your oven on now? from 0 to 1, or null. */
    progress(): number | null { const left = oven.done - Date.now(); return left > 0 ? Math.min(1, 1 - left / COOK_MS) : null; },
    hasDish: () => !!oven.plato,
    /** Every frame: shows a finished dish as soon as nothing else is on the screen. busy: something is. */
    tick(busy: boolean) { if (waiting && !busy && !el && !work) { const w = waiting; waiting = null; present(w.n, w.mano); } },
    onMessage(m: CookServerMsg): boolean {
      if (m.t === 'horno') {
        oven = { dentro: m.dentro, done: m.ms ? Date.now() + m.ms : 0, plato: m.plato };
        if (m.ms && !cooking) { cooking = loopCook('horno-cocinar', 0.6); clearTimeout(cookTimer); cookTimer = setTimeout(() => { cooking?.stop(); cooking = null; }, m.ms); }
        if (m.mal) { playCook('error'); const w = h('div.cmal', {}, 'Los ingredientes no fueron los correctos'); api.host().append(w); setTimeout(() => w.remove(), 4200); }
        paintOven?.();
        return true;
      }
      if (m.t === 'plato') { cooking?.stop(); cooking = null; playCook('horno-campana'); if (isDish(m.n)) waiting = { n: m.n, mano: m.mano }; return true; }
      return false;
    },
    stop() { cooking?.stop(); clearTimeout(cookTimer); close(); },
  };
}
