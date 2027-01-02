import { h } from './dom.ts';
import { getFrame } from './sprites.ts';
import {
  EYE_STYLES, BROW_STYLES, MOUTH_STYLES, GAZES, BLINK_EYES, expressionFace, sanitizeExpression, poseHead,
  type Appearance, type Expression,
} from '../../shared/src/character.ts';
import { ACTIONS, ACTION_INFO, SPECIALS, isAction, isSpecial, type Action } from './gestos.ts';
import { schoolUrl } from './escuela-mano.ts';

/** Slots in the bar; keys 1..9 and 0 pick the first ten. */
const SLOTS = 10;
const STORE = 'ht.expressions';
const DRAG_NEW = 'application/x-ht-expression';
const DRAG_SLOT = 'application/x-ht-slot';
/** Head crop of the stand frame (x, y, w, h) for the icons, and the face only for the option grids. */
const [HX, HY] = poseHead('stand');
const HEAD: [number, number, number, number] = [HX - 4, HY - 3, 34, 30];
const FACE: [number, number, number, number] = [HX, HY + 9, 28, 15];
/** The eyes and the space around them (pupil cards). */
const EYES: [number, number, number, number] = [HX + 5, HY + 12, 21, 9];

const PENCIL = '<path d="M3 17.3V21h3.7L17.8 9.9l-3.7-3.7zM20.7 7a1 1 0 0 0 0-1.4l-2.3-2.3a1 1 0 0 0-1.4 0l-1.8 1.8 3.7 3.7z"/>';

/** What a slot has: a face expression, or an action (crying, waving, yes, no). */
type Slot = Expression | Action | null;
const toSlot = (v: unknown): Slot => (isAction(v) ? v : sanitizeExpression(v));
/** Set once the actions were put in the last slots (only in those that were empty). */
const PLACED = 'ht.acciones';

function load(): Slot[] {
  let raw: unknown;
  try { raw = JSON.parse(localStorage.getItem(STORE) ?? 'null'); } catch { raw = null; }
  const list = Array.isArray(raw) ? raw : [];
  const slots = Array.from({ length: SLOTS }, (_, i) => toSlot(list[i]));
  if (!localStorage.getItem(PLACED)) {
    ACTIONS.forEach((a, k) => { const i = SLOTS - ACTIONS.length + k; if (!slots[i] && !slots.includes(a)) slots[i] = a; });
    localStorage.setItem(PLACED, '1');
    localStorage.setItem(STORE, JSON.stringify(slots));
  }
  return slots;
}

function icon(app: Appearance, e: Expression | null, [x, y, w, hh]: [number, number, number, number] = HEAD, flip = false) {
  const cv = h('canvas.pixel', { width: w, height: hh }) as HTMLCanvasElement;
  cv.getContext('2d')!.drawImage(getFrame(app, 'stand', flip, 0, expressionFace(e)), x, y, w, hh, 0, 0, w, hh);
  return cv;
}

/** Little black arrows (their tip's way) beside a head, on an icon. */
function arrow(c: CanvasRenderingContext2D, x: number, y: number, dx: number, dy: number) {
  c.fillStyle = '#2a2024';
  for (let k = 0; k < 4; k++) {
    if (dx) c.fillRect(x - dx * k, y - k, 1, k * 2 + 1);
    else c.fillRect(x - k, y - dy * k, k * 2 + 1, 1);
  }
}
/** An action's icon: your character doing it. */
function actionIcon(app: Appearance, a: Action): HTMLElement {
  if (a === 'robar') return h('img.pixel', { src: schoolUrl('robar'), alt: '', draggable: 'false' });
  const w = a === 'saludar' ? 40 : 38, hh = a === 'saludar' ? 36 : 34;
  const cv = h('canvas.pixel', { width: w, height: hh }) as HTMLCanvasElement, c = cv.getContext('2d')!;
  const face = a === 'llorar' ? { tears: 3 } : a === 'saludar' ? {} : { eyes: BLINK_EYES.closed };
  const im = getFrame(app, a === 'saludar' ? 'wave2' : 'stand', false, 0, face);
  const x = HX - (a === 'si' ? 2 : a === 'saludar' ? 1 : 6), y = HY - 4;
  c.drawImage(im, x, y, w, hh, 0, 0, w, hh);
  // yes: up and down, at the right of the head; no: to both sides, under it
  if (a === 'si') { arrow(c, 33, 9, 0, -1); arrow(c, 33, 24, 0, 1); c.fillRect(33, 13, 1, 8); }
  if (a === 'no') { c.clearRect(0, 27, w, 7); arrow(c, 10, 30, -1, 0); arrow(c, 27, 30, 1, 0); c.fillRect(14, 30, 10, 1); }
  return cv;
}
const slotIcon = (app: Appearance, s: Expression | Action) => (isAction(s) ? actionIcon(app, s) : icon(app, s));

export interface ExpressionBar {
  el: HTMLElement;
  /** Picks slot i (keys 1..0). Picking the expression already shown goes back to the own face. */
  pick: (i: number) => void;
  /** Redraws the icons (the character changed). */
  refresh: () => void;
  close: () => void;
  /** The steal can be used now: its slots light up. */
  setReady: (on: boolean) => void;
  /** The expression editor is open (others see a menu icon over the head). */
  isOpen: () => boolean;
}

/**
 * The bottom bar of face expressions. The pencil opens the expression editor: choose eyes, brows
 * and mouth, then drag its icon into a slot (or press "Agregar a la barra"). Slots can be dragged
 * to swap them; dragging one out of the bar, or right-clicking it, removes it.
 * Its other tab has the actions (crying, waving, yes, no): their slots are orange, and they are used
 * and moved like the rest (act does one; acting says if one that stays on is on).
 */
export function expressionBar(app: () => Appearance, current: () => Expression | null, use: (e: Expression | null) => void,
  act: (a: Action) => void = () => {}, acting: (a: Action) => boolean = () => false): ExpressionBar {
  const slots = load();
  const save = () => localStorage.setItem(STORE, JSON.stringify(slots));
  const same = (a: Slot, b: Expression | null) => !!a && !!b && !isAction(a) && a.every((v, i) => v === b[i]);

  let ready = false;
  const bar = h('div.exbar', {});
  const panel = h('div.expanel.hidden', {});
  const el = h('div', {}, panel, bar);

  // ---------------- the bar
  function render() {
    const cur = current();
    bar.replaceChildren(
      ...slots.map((e, i) => {
        const b = h('button.exslot' + (isAction(e) ? '.act' : '') + (isSpecial(e) ? '.esp' + (ready ? '.listo' : '') : '') + (same(e, cur) || (isAction(e) && acting(e)) ? '.on' : ''), {
          title: isAction(e) ? `${ACTION_INFO[e].name} (acción; clic derecho para quitar)` : e ? `Expresión ${(i + 1) % 10} (clic derecho para quitar)` : 'Arrastra aquí una expresión',
          draggable: e ? 'true' : null,
          // blur: Enter must open the chat, not press the slot again
          onclick: (ev: MouseEvent) => { (ev.currentTarget as HTMLElement).blur(); pick(i); },
          oncontextmenu: (ev: MouseEvent) => { ev.preventDefault(); if (e) { slots[i] = null; save(); render(); } },
          ondragstart: (ev: DragEvent) => { ev.dataTransfer!.setData(DRAG_SLOT, String(i)); ev.dataTransfer!.effectAllowed = 'move'; },
          // dropped outside the bar: the slot is emptied
          ondragend: (ev: DragEvent) => { if (ev.dataTransfer!.dropEffect === 'none') { slots[i] = null; save(); render(); } },
          ondragover: (ev: DragEvent) => {
            if (![DRAG_NEW, DRAG_SLOT].some((t) => ev.dataTransfer!.types.includes(t))) return;
            ev.preventDefault();
            b.classList.add('over');
          },
          ondragleave: () => b.classList.remove('over'),
          ondrop: (ev: DragEvent) => {
            ev.preventDefault();
            const from = ev.dataTransfer!.getData(DRAG_SLOT);
            if (from !== '') { const j = Number(from); [slots[i], slots[j]] = [slots[j], slots[i]]; }
            else { const n = toSlot(JSON.parse(ev.dataTransfer!.getData(DRAG_NEW) || 'null')); if (n) slots[i] = n; }
            save(); render();
          },
        }, e ? slotIcon(app(), e) : '', h('span.exkey', {}, String((i + 1) % 10)));
        return b;
      }),
      h('button.exslot.expen', { title: 'Crear expresión', onclick: () => toggleEditor() }, svgIcon(PENCIL)),
    );
  }

  function pick(i: number) {
    const e = slots[i];
    if (!e) return toggleEditor(true);
    if (isAction(e)) act(e);
    else use(same(e, current()) ? null : e);
    render();
  }

  // ---------------- the expression editor
  // Checkboxes say what the expression changes (eyes, brows, mouth, pupils); the rest stays the
  // character's own. "Igualar" off gives each eye (or pupil) its own option. The icon at the
  // bottom is the expression: drag it to the bar (or click it to use it now).
  /** -1 = keep the character's own (or, for the left eye and pupil, like the right one). */
  let draft: Expression = current() ? [...current()!] : [-1, -1, -1, -1, -1, -1];
  type Part = 'ojos' | 'cejas' | 'boca' | 'otros';
  let part: Part = 'ojos';
  let flip = false;
  /** The panel's page: making an expression, or the actions. */
  let page: 'expresiones' | 'acciones' = 'expresiones';
  const title = () => h('div.ptitle.extitle', {},
    h('button' + (page === 'expresiones' ? '.on' : ''), { onclick: () => { page = 'expresiones'; renderEditor(); } }, 'Expresiones'),
    h('button.acts' + (page === 'acciones' ? '.on' : ''), { onclick: () => { page = 'acciones'; renderEditor(); } }, 'Acciones'),
    h('button.pclose', { onclick: () => toggleEditor(false) }, '✕'));

  /** Puts an action in the bar: in a free slot, or else in the last one that is not an action. */
  function equip(k: Action) {
    if (slots.includes(k)) return;
    let i = slots.indexOf(null);
    if (i < 0) for (let k = SLOTS - 1; k >= 0 && i < 0; k--) if (!isAction(slots[k])) i = k;
    slots[i < 0 ? SLOTS - 1 : i] = k;
    save(); render(); renderEditor();
  }
  function renderActions() {
    const a = app();
    panel.replaceChildren(title(),
      h('div.exacts', {}, ...ACTIONS.map((k) => h('div.exact', {},
        h('button.exslot.act.exdrag2' + (acting(k) ? '.on' : ''), {
          draggable: 'true', title: 'Arrástrala a la barra de abajo (clic: hacerla ahora)',
          ondragstart: (ev: DragEvent) => { ev.dataTransfer!.setData(DRAG_NEW, JSON.stringify(k)); ev.dataTransfer!.effectAllowed = 'copy'; },
          onclick: (ev: MouseEvent) => { (ev.currentTarget as HTMLElement).blur(); act(k); render(); renderEditor(); },
        }, actionIcon(a, k)),
        h('div', {}, h('b', {}, ACTION_INFO[k].name), h('span.muted', {}, ACTION_INFO[k].info)))),
        h('div.exesp', {}, 'Acciones especiales'),
        ...SPECIALS.map((k) => h('div.exact.esp', {},
          h('button.exslot.act.esp.exdrag2', {
            draggable: 'true', title: 'Arrástrala a la barra de abajo',
            ondragstart: (ev: DragEvent) => { ev.dataTransfer!.setData(DRAG_NEW, JSON.stringify(k)); ev.dataTransfer!.effectAllowed = 'copy'; },
          }, actionIcon(a, k)),
          h('div', {}, h('b', {}, ACTION_INFO[k].name), h('span.muted', {}, ACTION_INFO[k].info),
            h('button.exequipa', { disabled: slots.includes(k), onclick: () => equip(k) }, slots.includes(k) ? 'Ya está en tu barra' : 'Poner en la barra'))))),
      h('div.exfoot', {}, h('span.muted', {}, 'Arrastra una acción a la casilla que quieras de la barra de abajo'),
        h('button.btn.exclose', { onclick: () => toggleEditor(false) }, 'Cerrar')));
  }

  /** The face in a card: the character's head without hair or hats, with this expression. */
  const bare = (a: Appearance): Appearance => {
    const none = { id: 0, c: [] };
    return { ...a, hairFront: none, hairBack: none, hairBase: none, hairLocks: none, hairBangs: none, head: none, horns: none, hood: none };
  };
  function card(a: Appearance, e: Expression, crop: [number, number, number, number]) {
    return icon(bare(a), e, crop);
  }
  /** A grid of options; set(e, id) writes the option into a copy of the draft. */
  function optGrid(ids: number[], cur: number, crop: [number, number, number, number], set: (e: Expression, id: number) => void, cls = '', noneX = false) {
    const a = app();
    return h('div.grid' + cls, {},
      ...ids.map((id) => {
        const e: Expression = [...draft];
        set(e, id);
        const inner = noneX && id === 0 ? h('span.x', {}, '✕') : card(a, e, crop);
        return h('button' + (cur === id ? '.on' : ''), { onclick: () => { set(draft, id); renderEditor(); } }, inner);
      }),
    );
  }
  const range = (n: number) => Array.from({ length: n }, (_, i) => i);
  /** The 9 looks laid out as they point (up-left .. down-right); +GAZES = one-pixel pupils. */
  const PUPIL_GRID = [8, 1, 2, 7, 0, 3, 6, 5, 4];

  function renderEditor() {
    if (page === 'acciones') return renderActions();
    const a = app();
    const own = a.eyes;
    const on = { ojos: draft[0] >= 0, cejas: draft[1] >= 0, boca: draft[2] >= 0, otros: draft[4] >= 0 };
    const check = (label: string, k: Part, enable: () => void, disable: () => void) => {
      const box = h('input', { type: 'checkbox', checked: on[k] }) as HTMLInputElement;
      box.onchange = () => { (box.checked ? enable : disable)(); renderEditor(); };
      return h('label.check', {}, box, ' ' + label);
    };
    const checks = h('div.exchecks', {},
      check('Ojos', 'ojos', () => (draft[0] = own.id), () => { draft[0] = -1; draft[3] = -1; }),
      check('Cejas', 'cejas', () => (draft[1] = a.brows.id || 1), () => (draft[1] = -1)),
      check('Boca', 'boca', () => (draft[2] = a.mouth.id || 1), () => (draft[2] = -1)),
      check('Pupilas', 'otros', () => (draft[4] = own.look), () => { draft[4] = -1; draft[5] = -1; }),
    );
    // the preview (the head with the expression); ⇄ turns it
    const pv = icon(a, draft, HEAD, flip);
    pv.className = 'pixel expreview';
    const turn = h('button.exflip', { title: 'Girar la cabeza', onclick: () => { flip = !flip; renderEditor(); } }, '⇄');
    // "Igualar": the same option for both eyes (or pupils)
    let match: HTMLElement = h('label.check.off', {}, h('input', { type: 'checkbox', disabled: true }), ' Igualar');
    if (part === 'ojos' || part === 'otros') {
      const eyes = part === 'ojos', enabled = eyes ? on.ojos : on.otros;
      const same = eyes ? draft[3] < 0 : draft[5] < 0;
      const box = h('input', { type: 'checkbox', checked: same, disabled: !enabled }) as HTMLInputElement;
      box.onchange = () => {
        if (eyes) draft[3] = box.checked ? -1 : draft[0];
        else draft[5] = box.checked ? -1 : draft[4];
        renderEditor();
      };
      match = h('label.check' + (enabled ? '' : '.off'), {}, box, eyes ? ' Igualar ojos' : ' Igualar pupilas');
    }

    // the options of the tab (dimmed while its checkbox is off)
    let body: HTMLElement;
    if (part === 'ojos') {
      const ids = range(EYE_STYLES.length);
      body = draft[3] < 0 || !on.ojos
        ? optGrid(ids, draft[0], FACE, (e, id) => { e[0] = id; })
        : h('div.extwo', {},
          h('div', {}, h('div.ptitle2', {}, 'Ojo derecho'), optGrid(ids, draft[0], FACE, (e, id) => { e[0] = id; }, '.ex4')),
          h('div', {}, h('div.ptitle2', {}, 'Ojo izquierdo'), optGrid(ids, draft[3], FACE, (e, id) => { e[3] = id; }, '.ex4')));
    } else if (part === 'cejas') {
      body = optGrid(range(BROW_STYLES.length), draft[1], FACE, (e, id) => { e[1] = id; }, '', true);
    } else if (part === 'boca') {
      body = optGrid(range(MOUTH_STYLES.length), draft[2], FACE, (e, id) => { e[2] = id; }, '', true);
    } else {
      const pupils = (k: 4 | 5, tiny: boolean) => {
        const cur = k === 5 && draft[5] < 0 ? draft[4] : draft[k];
        return optGrid(PUPIL_GRID.map((g) => g + (tiny ? GAZES : 0)), cur, EYES, (e, id) => { e[k] = id; }, '.ex3');
      };
      body = draft[5] < 0 || !on.otros
        ? h('div.extwo', {}, h('div', {}, pupils(4, false)), h('div', {}, pupils(4, true)))
        : h('div.extwo', {},
          h('div', {}, h('div.ptitle2', {}, 'Pupila derecha'), pupils(4, false), pupils(4, true)),
          h('div', {}, h('div.ptitle2', {}, 'Pupila izquierda'), pupils(5, false), pupils(5, true)));
    }
    if (!on[part]) body.classList.add('exoff');

    // the expression's icon (same size as the bar's slots): drag it to the bar
    const anything = draft[0] >= 0 || draft[1] >= 0 || draft[2] >= 0 || draft[4] >= 0;
    const drag = h('button.exslot.exdrag2', {
      draggable: anything ? 'true' : null,
      disabled: !anything,
      title: anything ? 'Arrástralo a la barra de abajo (clic: usarla ahora)' : 'Marca algo para cambiar',
      ondragstart: (ev: DragEvent) => {
        ev.dataTransfer!.setData(DRAG_NEW, JSON.stringify(draft));
        ev.dataTransfer!.effectAllowed = 'copy';
      },
      onclick: () => { use(sanitizeExpression(draft)); render(); },
    }, icon(a, draft));

    panel.replaceChildren(
      title(),
      h('div.extop', {},
        checks,
        h('div.expv', {}, h('div.expvbox', {}, pv, turn), match)),
      h('div.subtabs', {}, ...(['ojos', 'cejas', 'boca', 'otros'] as Part[]).map((q) =>
        h('button' + (q === part ? '.on' : ''), { onclick: () => { part = q; renderEditor(); } }, q[0].toUpperCase() + q.slice(1)))),
      h('div.exbody', {}, body),
      h('div.exfoot', {}, drag, h('span.muted', {}, 'Arrastra este ícono a la barra de abajo'),
        h('button.btn.exclose', { onclick: () => toggleEditor(false) }, 'Cerrar')),
    );
  }

  function toggleEditor(open = panel.classList.contains('hidden')) {
    panel.classList.toggle('hidden', !open);
    if (open) { const c = current(); if (c) draft = [...c]; renderEditor(); }
  }

  render();
  return {
    el,
    pick,
    refresh: () => { render(); if (!panel.classList.contains('hidden')) renderEditor(); },
    close: () => toggleEditor(false),
    setReady: (on) => { if (on === ready) return; ready = on; for (const b of bar.querySelectorAll('.esp')) b.classList.toggle('listo', on); },
    isOpen: () => !panel.classList.contains('hidden'),
  };
}

function svgIcon(path: string) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.innerHTML = path;
  return s;
}
