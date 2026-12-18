import { h } from './dom.ts';
import { getFrame } from './sprites.ts';
import {
  EYE_STYLES, BROW_STYLES, MOUTH_STYLES, GAZES, expressionFace, sanitizeExpression, poseHead,
  type Appearance, type Expression,
} from '../../shared/src/character.ts';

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

function load(): (Expression | null)[] {
  let raw: unknown;
  try { raw = JSON.parse(localStorage.getItem(STORE) ?? 'null'); } catch { raw = null; }
  const list = Array.isArray(raw) ? raw : [];
  return Array.from({ length: SLOTS }, (_, i) => sanitizeExpression(list[i]));
}

function icon(app: Appearance, e: Expression | null, [x, y, w, hh]: [number, number, number, number] = HEAD, flip = false) {
  const cv = h('canvas.pixel', { width: w, height: hh }) as HTMLCanvasElement;
  cv.getContext('2d')!.drawImage(getFrame(app, 'stand', flip, 0, expressionFace(e)), x, y, w, hh, 0, 0, w, hh);
  return cv;
}

export interface ExpressionBar {
  el: HTMLElement;
  /** Picks slot i (keys 1..0). Picking the expression already shown goes back to the own face. */
  pick: (i: number) => void;
  /** Redraws the icons (the character changed). */
  refresh: () => void;
  close: () => void;
  /** The expression editor is open (others see a menu icon over the head). */
  isOpen: () => boolean;
}

/**
 * The bottom bar of face expressions. The pencil opens the expression editor: choose eyes, brows
 * and mouth, then drag its icon into a slot (or press "Agregar a la barra"). Slots can be dragged
 * to swap them; dragging one out of the bar, or right-clicking it, removes it.
 */
export function expressionBar(app: () => Appearance, current: () => Expression | null, use: (e: Expression | null) => void): ExpressionBar {
  const slots = load();
  const save = () => localStorage.setItem(STORE, JSON.stringify(slots));
  const same = (a: Expression | null, b: Expression | null) => !!a && !!b && a.every((v, i) => v === b[i]);

  const bar = h('div.exbar', {});
  const panel = h('div.expanel.hidden', {});
  const el = h('div', {}, panel, bar);

  // ---------------- the bar
  function render() {
    const cur = current();
    bar.replaceChildren(
      ...slots.map((e, i) => {
        const b = h('button.exslot' + (e && same(e, cur) ? '.on' : ''), {
          title: e ? `Expresión ${(i + 1) % 10} (clic derecho para quitar)` : 'Arrastra aquí una expresión',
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
            else { const n = sanitizeExpression(JSON.parse(ev.dataTransfer!.getData(DRAG_NEW) || 'null')); if (n) slots[i] = n; }
            save(); render();
          },
        }, e ? icon(app(), e) : '', h('span.exkey', {}, String((i + 1) % 10)));
        return b;
      }),
      h('button.exslot.expen', { title: 'Crear expresión', onclick: () => toggleEditor() }, svgIcon(PENCIL)),
    );
  }

  function pick(i: number) {
    const e = slots[i];
    if (!e) return toggleEditor(true);
    use(same(e, current()) ? null : e);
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

  /** The face in a card: the character's head without hair or hats, with this expression. */
  const bare = (a: Appearance): Appearance => {
    const none = { id: 0, c: [] };
    return { ...a, hairFront: none, hairBack: none, head: none, horns: none };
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
      h('div.ptitle', {}, 'Expresiones', h('button.pclose', { onclick: () => toggleEditor(false) }, '✕')),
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
    isOpen: () => !panel.classList.contains('hidden'),
  };
}

function svgIcon(path: string) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.innerHTML = path;
  return s;
}
