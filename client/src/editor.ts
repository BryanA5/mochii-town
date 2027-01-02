import { RELIEVE } from '../../shared/src/relieve.ts';
import { tr } from './idioma.ts';
import { h, modal, toast } from './dom.ts';
import { floatingFigure, previewBox } from './preview.ts';
import { charBar } from './charbar.ts';
import { getFrame } from './sprites.ts';
import {
  renderCharacter, markColors, MAX_MARKS, GAZES, CATALOG, HAIR_PATTERNS, HAIR_PATTERN_ORDER, HAIR_SLOTS, DESIGN_PATTERN, hairDesign, patternOf, EYE_STYLES, BROW_STYLES, MOUTH_STYLES, itemColors, OUTLINE_SLOTS, autoOutline, autoSkinOutline, STAND_ROWS, ANCHOR_Y, poseHead,
  type Anim, type Appearance, type ItemSlot,
} from '../../shared/src/character.ts';
import { MARKINGS } from '../../shared/src/markings.ts';
import { MOUTH_LAYERS } from '../../shared/src/poses.gen.ts';
import { saveCharacter, deleteCharacter, newCharacter, MAX_CHARACTERS, type Character } from './store.ts';

interface Hooks {
  /** The saved characters (for the ▾ list). */
  characters: () => Character[];
  /** Another character was opened in the editor. */
  onSelect: (c: Character) => void;
  onSaved: (c: Character, oldId: string) => void;
  onDeleted: (id: string) => void;
  onPlay: () => void;
  /** Opened over the game (the swap list's pencil): its own Cerrar and Jugar buttons, no "Guardar y Jugar". */
  inGame?: boolean;
}

/** Pigtail slots: they follow a whole hairstyle's color (unless they have their own). */
const PIGTAIL_SLOTS: readonly ItemSlot[] = ['pigtailL', 'pigtailR'];

/** The sections of the hair tab. */
const HAIR_TAB: Record<string, ItemSlot[]> = { completo: ['hairFront'], base: ['hairBase'], flequillo: ['hairBangs'], mechones: ['hairLocks'], 'atrás': ['hairBack'], coletas: ['pigtailL', 'pigtailR'] };
const ACC_TAB: Record<string, ItemSlot> = { cabeza: 'head', capuchas: 'hood', cuernos: 'horns', orejas: 'ears', 'audífonos': 'phones', cara: 'face', lentes: 'glasses', cuello: 'neck', capas: 'cape', alas: 'wings', colas: 'tail' };

/** Item cards already drawn (by slot, item and colors), so the panel redraws fast. */
const cardCache = new Map<string, HTMLCanvasElement>();

/**
 * A card with only the item, in its colors and outlines, centered and as big as fits with whole
 * pixels. Hair is drawn without the body (so the part behind it shows too); the rest is the bare
 * base with and without the item, keeping the pixels that change (on a skin no item uses).
 */
function itemCard(slot: ItemSlot, item: Appearance[ItemSlot], outlines: boolean): HTMLCanvasElement {
  const key = `${slot}|${outlines ? 1 : 0}|${JSON.stringify(item)}`;
  const hit = cardCache.get(key);
  if (hit) return copyCanvas(hit);
  const bare = { ...structuredClone(newCharacter().appearance), skin: '#ff00ff', outlines };
  const withItem = { ...structuredClone(bare), [slot]: structuredClone(item) };
  // hair, pigtails and tails without the body: the part behind it shows too
  const hair = HAIR_SLOTS.includes(slot) || slot === 'tail' || slot === 'cape' || slot === 'wings';
  const relieve = RELIEVE.on;
  RELIEVE.on = relieve && hair; // its shadow on the body is not part of the item
  const fr = renderCharacter(withItem, 'stand', false, 0, {}, hair, true);
  // without the body the face is still drawn: comparing with the bare frame (no body) takes it out
  const base = renderCharacter(bare, 'stand', false, 0, {}, hair, true);
  RELIEVE.on = relieve;
  const W = fr.width, H = fr.height;
  const keep = new Uint8Array(W * H);
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let i = 0; i < W * H; i++) {
    const a = fr.data[i * 4 + 3];
    if (a < 255) continue; // the ground shadow
    if (base.data[i * 4 + 3] === 255 && [0, 1, 2].every((k) => base.data[i * 4 + k] === fr.data[i * 4 + k])) continue;
    keep[i] = 1;
    const x = i % W, y = (i / W) | 0;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  // a square canvas around the item (shown at the card's size, so every item fills its card)
  const side = x1 < 0 ? 1 : Math.max(x1 - x0, y1 - y0) + 3;
  const cv = document.createElement('canvas');
  cv.width = side; cv.height = side;
  cv.className = 'pixel';
  if (x1 >= 0) {
    const w = x1 - x0 + 1, hh = y1 - y0 + 1;
    const img = new ImageData(w, hh);
    for (let y = 0; y < hh; y++)
      for (let x = 0; x < w; x++) {
        const i = (y0 + y) * W + x0 + x;
        if (!keep[i]) continue;
        for (let c = 0; c < 4; c++) img.data[(y * w + x) * 4 + c] = fr.data[i * 4 + c];
      }
    const tmp = document.createElement('canvas');
    tmp.width = w; tmp.height = hh;
    tmp.getContext('2d')!.putImageData(img, 0, 0);
    const ctx = cv.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(tmp, Math.floor((side - w) / 2), Math.floor((side - hh) / 2));
  }
  if (cardCache.size > 400) cardCache.clear();
  cardCache.set(key, cv);
  return copyCanvas(cv);
}
/** A canvas with the same picture (cloneNode would copy the element, not what is drawn on it). */
function copyCanvas(src: HTMLCanvasElement) {
  const cv = document.createElement('canvas');
  cv.width = src.width; cv.height = src.height; cv.className = src.className;
  cv.getContext('2d')!.drawImage(src, 0, 0);
  return cv;
}

type Tab = 'cuerpo' | 'cabello' | 'cara' | 'ropa' | 'accesorios';
type Crop = [x: number, y: number, w: number, h: number];

/** Thumbnail crops of the parado frame, measured from its head and parts (any body height works). */
const [HX, HY] = poseHead('stand');
const R = STAND_ROWS, FOOT = ANCHOR_Y + 3;
/** Every mouth's box (head-local), with a pixel around: the mouth cards show only that, big. */
const MOUTH_CROP: Crop = (() => {
  const xs: number[] = [], ys: number[] = [];
  for (const l of MOUTH_LAYERS) l.rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') { xs.push(l.x + x); ys.push(l.y + y); } }));
  const x0 = Math.min(...xs) - 1, y0 = Math.min(...ys) - 1, w = Math.max(...xs) + 2 - x0, hh = Math.max(...ys) + 2 - y0;
  return [HX + x0, HY + y0, w, hh];
})();
const CROP: Record<string, Crop> = {
  head: [HX - 5, HY - 6, 36, 36],
  hairBack: [16, HY - 10, 48, FOOT - (HY - 10)],
  face: [HX, HY + 9, 28, 15],
  top: [22, R.neck, 34, R.thigh + 6 - R.neck],
  bottom: [22, R.hips - 2, 34, FOOT - (R.hips - 2)],
  feet: [24, R.knee - 1, 30, FOOT - (R.knee - 1)],
  neck: [25, R.neck - 5, 28, 20],
};

export interface EditorApi {
  stop: () => void;
  /** Before leaving the editor (the top menu): unsaved changes ask first. */
  canLeave: () => Promise<boolean>;
  /** The character in the editor now (maybe not saved). */
  current: () => Character;
  /** It has changes not saved (or is new). */
  dirty: () => boolean;
  /** Saves it; false if it failed. */
  save: () => Promise<boolean>;
  /** The character in the editor as it is saved. */
  saved: () => Character;
}

/** stored: how the character is saved, if it comes here with something else on (a coat rack's uniform): undo and Revertir go back to it. */
export function openEditor(root: HTMLElement, original: Character, isNew: boolean, hooks: Hooks, stored: Character = original): EditorApi {
  let saved = structuredClone(stored);
  let c: Character = structuredClone(original);
  let tab: Tab = 'cuerpo';
  let sub: Record<string, string> = { ropa: 'superior', accesorios: 'cabeza', cabello: 'completo' };
  let anim: Anim = 'idle';
  /** 4x by default (the player may change it; it is not remembered). */
  let zoom = 4;
  let paused = false;
  /** Preview only: the head turned to the other side (H in the game). */
  let headFlip = false;
  let bg = localStorage.getItem('ht.previewBg') ?? '#90ee90';
  /** One color for all the hair: on while every part has the same one. */
  const sameHair = (a: Appearance) => new Set(HAIR_SLOTS.filter((s) => a[s].id && !(a.hairFront.id && PIGTAIL_SLOTS.includes(s) && !a[s].own)).map((s) => a[s].c[0])).size <= 1;
  let matchHair = sameHair(original.appearance);
  /** With one color for all the hair, the color (and outline) just changed in a part goes to the others. */
  function spreadHair(a: Appearance, was: Appearance) {
    if (!matchHair) return;
    const on = HAIR_SLOTS.filter((s) => a[s].id);
    const from = on.find((s) => was[s].id && (a[s].c[0] !== was[s].c[0] || (a[s].o?.[0] ?? null) !== (was[s].o?.[0] ?? null)));
    if (!from) return;
    for (const s of on) {
      if (s === from) continue;
      a[s].c[0] = a[from].c[0];
      const line = a[from].o?.[0] ?? null;
      if (line || a[s].o) { const o = [...(a[s].o ?? [])]; o[0] = line; for (let k = 0; k < o.length; k++) o[k] ??= null; a[s].o = o; }
    }
  }
  /** The marking layer chosen in the face tab: -1 = the base layer (the head's color). */
  let markSel = -1;
  const undo: Appearance[] = JSON.stringify(stored.appearance) === JSON.stringify(original.appearance) ? [] : [structuredClone(stored.appearance)];
  const redo: Appearance[] = [];

  // the name is in the bar above: the preview shows only the character
  const pv = previewBox(() => ({ c, anim, zoom, bg, paused, headFlip }), false);
  // phone (one column): once the green box scrolls away, the character floats at the top center
  // over the options, so each change is seen while scrolling
  const oneColumn = window.matchMedia('(max-width: 1259px)');
  const fl = floatingFigure(() => ({ c, anim, bg, paused, headFlip }), () =>
    oneColumn.matches && pv.el.isConnected && pv.el.getBoundingClientRect().bottom < 60 && panel.getBoundingClientRect().bottom > 220);

  /** Commit a change (with undo history) and redraw the option panel. */
  const update = (fn: (a: Appearance) => void, rebuild = true) => {
    undo.push(c.appearance);
    redo.length = 0;
    const a = structuredClone(c.appearance);
    fn(a);
    spreadHair(a, c.appearance);
    c = { ...c, appearance: a };
    if (rebuild) renderPanel();
    renderToolbar();
  };
  /** Live change while dragging a color picker (no history, no rebuild). */
  const live = (fn: (a: Appearance) => void) => {
    const a = structuredClone(c.appearance);
    fn(a);
    spreadHair(a, c.appearance);
    c = { ...c, appearance: a };
  };

  // ---------------- left column
  const toolbar = h('div.toolbar', {});
  const ANIM_LABEL: Record<Anim, string> = { idle: 'parado', walk: 'caminar', run: 'correr', sit: 'sentado', lie: 'echado', skate: 'patinar' };
  function renderToolbar() {
    const b = (label: string, on: boolean, fn: () => void, title = '', disabled = false) =>
      h('button' + (on ? '.on' : ''), { title, disabled, onclick: () => { fn(); renderToolbar(); } }, label);
    toolbar.replaceChildren(
      b(`${zoom}x`, false, () => (zoom = zoom >= 5 ? 3 : zoom + 1), 'Zoom'),
      ...(['idle', 'walk', 'sit', 'lie'] as Anim[]).map((a) => b(ANIM_LABEL[a], anim === a, () => (anim = a))),
      b('girar cabeza', headFlip, () => (headFlip = !headFlip), 'Girar la cabeza al otro lado (H en el juego)'),
      b(paused ? '▶' : '❚❚', paused, () => (paused = !paused), 'Pausar animación'),
      b('↶', false, () => { const p = undo.pop(); if (p) { redo.push(c.appearance); c = { ...c, appearance: p }; renderPanel(); } }, 'Deshacer', !undo.length),
      b('↷', false, () => { const n = redo.pop(); if (n) { undo.push(c.appearance); c = { ...c, appearance: n }; renderPanel(); } }, 'Rehacer', !redo.length),
    );
  }
  renderToolbar();

  /** True when the character in the editor has changes that are not saved. */
  const dirty = () => isNew || JSON.stringify(c) !== JSON.stringify(saved);
  /**
   * Before leaving this character (another one, a new one, another screen): with unsaved changes,
   * the player sees the saved version and the changed one and decides. True = go on.
   */
  async function canLeave(): Promise<boolean> {
    if (!dirty()) return true;
    const choice = await askUnsaved(c, isNew ? null : saved);
    if (choice === 'cancel') return false;
    if (choice === 'save') return doSave();
    if (!isNew) hooks.onSelect(saved); // as it was saved
    return true;
  }
  /** Opens another character in the editor (a saved one, or a new one). */
  async function switchTo(next: Character, nextIsNew: boolean, ask = true) {
    if (ask && !(await canLeave())) return;
    saved = structuredClone(next);
    c = structuredClone(next);
    isNew = nextIsNew;
    matchHair = sameHair(c.appearance);
    undo.length = 0; redo.length = 0;
    bar.setName(c.name);
    if (!isNew) hooks.onSelect(next);
    renderPanel();
    renderToolbar();
  }
  const bar = charBar({
    list: hooks.characters,
    current: () => c,
    onName: (n) => (c = { ...c, name: n }),
    onNew: () => switchTo(newCharacter('Nuevo'), true),
    onPick: (x) => switchTo(x, false),
    onDelete: async () => {
      if (isNew) {
        if (!confirm(tr('¿Descartar este personaje nuevo?'))) return;
      } else {
        if (!confirm(tr(`¿Borrar a ${c.name}?`))) return;
        try { await deleteCharacter(c.id); } catch (e: any) { return toast('Error al borrar: ' + (e?.message ?? e)); }
        hooks.onDeleted(c.id);
        toast('Personaje borrado');
      }
      const rest = hooks.characters();
      switchTo(rest[0], !rest.length, false); // nothing left to keep
    },
  });

  const doSave = async () => {
    try {
      const oldId = c.id;
      const res = await saveCharacter(c);
      c = res; saved = structuredClone(res); isNew = false;
      bar.setName(c.name);
      hooks.onSaved(res, oldId);
      toast('Personaje guardado');
      return true;
    } catch (e: any) {
      toast('Error al guardar: ' + (e?.message ?? e));
      return false;
    }
  };

  const left = h('div.left', {},
    bar.el,
    pv.el,
    toolbar,
    h('div.btnrow', {},
      h('button.btn', { onclick: () => {
        if (hooks.characters().length >= MAX_CHARACTERS) return toast(`Llegaste al máximo de ${MAX_CHARACTERS} personajes: borra uno para crear otro`);
        c = newCharacter(c.name + ' 2', c.appearance); isNew = true; bar.setName(c.name); toast('Copia creada (aún sin guardar)');
      } }, 'Duplicar'),
      h('button.btn', { onclick: () => { if (!dirty()) return; undo.push(c.appearance); redo.length = 0; c = structuredClone(saved); matchHair = sameHair(c.appearance); bar.setName(c.name); renderPanel(); renderToolbar(); } }, 'Revertir'),
      h('button.btn.white', { onclick: doSave }, 'Guardar'),
    ),
    hooks.inGame ? null : h('button.play', { onclick: async () => { if (await doSave()) hooks.onPlay(); } }, h('b', {}, 'Guardar y Jugar')),
  );

  // ---------------- right column helpers
  const tabs = h('div.tabs', {});
  const panel = h('div.panel', {});

  function thumb(a: Appearance, [x, y, w, hh]: Crop) {
    const cv = h('canvas.pixel', { width: w, height: hh }) as HTMLCanvasElement;
    cv.getContext('2d')!.drawImage(getFrame(a, 'stand'), x, y, w, hh, 0, 0, w, hh);
    return cv;
  }

  /** PT-style grid of options. `apply(a, id)` sets the option on a copy for the thumbnail. */
  function grid(current: number, count: number, labels: string[], crop: Crop, apply: (a: Appearance, id: number) => void, hasNone: boolean, card = (a: Appearance) => a, cls = '') {
    return h('div.grid' + cls, {},
      ...Array.from({ length: count }, (_, id) => {
        const a = structuredClone(c.appearance);
        apply(a, id);
        const inner = hasNone && id === 0 ? h('span.x', {}, '✕') : thumb(card(a), crop);
        return h('button' + (id === current ? '.on' : ''), { title: labels[id], onclick: () => update((x) => apply(x, id)) }, inner);
      }),
    );
  }

  /**
   * A color: its swatch, its hex code and the arrow that opens the palette (a saturation/brightness
   * square and a hue bar, the same on computers and phones). While dragging, the swatch, the code and
   * the preview change live; closing the palette keeps the color (one step for undo).
   */
  function colorInput(get: () => string, set: (a: Appearance, v: string) => void, disabled = false) {
    const swatch = h('button.cswatch', { style: `background:${get()}`, disabled, title: 'Paleta de colores' }) as HTMLButtonElement;
    const text = h('input', { type: 'text', value: get().slice(1), maxlength: 6, spellcheck: false, disabled }) as HTMLInputElement;
    const arrow = h('button.ctoggle', { disabled, title: 'Paleta de colores' }, '⌃') as HTMLButtonElement;
    const box = h('div.color' + (disabled ? '.locked' : ''), {}, swatch, text, arrow);
    text.onchange = () => { if (/^[0-9a-f]{6}$/i.test(text.value)) update((a) => set(a, '#' + text.value.toLowerCase())); else text.value = get().slice(1); };
    const open = () => {
      if (palette?.box === box) { palette.close(); return; }
      const from = get();
      openPalette(box, from, (v, done) => {
        text.value = v.slice(1); swatch.style.background = v;
        if (!done) return live((a) => set(a, v));
        if (v === from) return;
        live((a) => set(a, from)); // back to where it was, so undo goes there in one step
        update((a) => set(a, v));
      });
    };
    swatch.onclick = open; arrow.onclick = open;
    return box;
  }

  /** The open palette (one at a time). */
  let palette: { box: HTMLElement; close: () => void } | null = null;
  function openPalette(box: HTMLElement, start: string, onPick: (v: string, done: boolean) => void) {
    palette?.close();
    let [hu, sa, va] = hexToHsv(start);
    let cur = start;
    const sv = h('div.cp-sv', {}), svDot = h('div.cp-dot', {});
    const hue = h('div.cp-hue', {}), hueBar = h('div.cp-bar', {});
    sv.append(svDot); hue.append(hueBar);
    const shut = h('button.cp-close', { title: 'Cerrar' }, '⌄');
    const pop = h('div.cpop', {}, h('div.cp-main', {}, sv, hue), shut);
    const paint = () => {
      sv.style.background = `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(${hu}, 100%, 50%))`;
      svDot.style.left = `${sa * 100}%`; svDot.style.top = `${(1 - va) * 100}%`;
      svDot.style.background = cur;
      hueBar.style.top = `${(hu / 360) * 100}%`;
    };
    const pick = () => { cur = hsvToHex(hu, sa, va); paint(); onPick(cur, false); };
    const drag = (el: HTMLElement, fn: (x: number, y: number) => void) => {
      const at = (e: PointerEvent) => { const r = el.getBoundingClientRect(); fn(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))); };
      el.onpointerdown = (e) => { e.preventDefault(); el.setPointerCapture(e.pointerId); at(e); el.onpointermove = at; };
      el.onpointerup = el.onpointercancel = () => { el.onpointermove = null; };
    };
    drag(sv, (x, y) => { sa = x; va = 1 - y; pick(); });
    drag(hue, (_, y) => { hu = Math.min(359.9, y * 360); pick(); });
    const outside = (e: PointerEvent) => { if (!pop.contains(e.target as Node) && !box.contains(e.target as Node)) close(); };
    const close = () => {
      if (palette?.box !== box) return;
      palette = null;
      pop.remove(); box.classList.remove('open');
      document.removeEventListener('pointerdown', outside, true);
      window.removeEventListener('resize', place);
      clearInterval(watch);
      onPick(cur, true);
    };
    shut.onclick = close;
    // over the color field (under it if there is no room above), inside the window
    const place = () => {
      const r = box.getBoundingClientRect(), w = pop.offsetWidth, ph = pop.offsetHeight;
      pop.style.left = `${Math.max(6, Math.min(window.innerWidth - w - 6, r.right - w))}px`;
      pop.style.top = `${r.top - ph - 6 >= 6 ? r.top - ph - 6 : Math.min(window.innerHeight - ph - 6, r.bottom + 6)}px`;
    };
    document.body.append(pop);
    box.classList.add('open');
    paint(); place();
    window.addEventListener('resize', place);
    document.addEventListener('pointerdown', outside, true);
    // the editor closed (or redrew) under it: close it too
    const watch = setInterval(() => { if (!box.isConnected) close(); }, 300);
    palette = { box, close };
  }

  /**
   * A thing's outline color, next to its color (only with custom outlines on). Locked: the
   * automatic outline, shown but not editable. Unlocked: any color, starting from the automatic one.
   */
  interface OutlineCtl { get: () => string | null; auto: () => string; set: (a: Appearance, v: string | null) => void }
  function outlineInput(o: OutlineCtl) {
    const custom = o.get();
    const lock = h('button.lock' + (custom ? '' : '.on'), {
      title: custom ? 'Volver al contorno automático' : 'Elegir el color del contorno',
      onclick: () => update((a) => o.set(a, custom ? null : o.auto())),
    }, custom ? '🔓' : '🔒');
    return h('div.outline', {}, lock, colorInput(() => o.get() ?? o.auto(), (a, v) => o.set(a, v), !custom));
  }

  /** One color row; with custom outlines on, its outline color sits next to it. */
  function colorRow(label: string, get: () => string, set: (a: Appearance, v: string) => void, dot?: string, outline?: OutlineCtl) {
    return h('div.row', {},
      h('label', {}, dot ? h('span.dot', { style: `background:${dot}` }) : null, label),
      h('div.colors', {},
        colorInput(get, set),
        outline && c.appearance.outlines ? outlineInput(outline) : null,
      ),
    );
  }

  /** The item cards (hair, clothes, accessories): each shows only its item, in the chosen colors. */
  function itemGrid(slot: ItemSlot, apply: (a: Appearance, id: number) => void) {
    const styles = CATALOG[slot];
    return h('div.igrid', {},
      ...styles.map((st, id) => {
        const a = structuredClone(c.appearance);
        apply(a, id);
        // ears are painted in the skin's colors: their cards use the player's skin
        // ears: the bare head (in the player's skin) wearing them, the normal ear included
        const inner = slot === 'ears' ? thumb({ ...structuredClone(newCharacter().appearance),
          skin: a.skin, skinO: a.skinO, headC: a.headC, headO: a.headO, earC: a.earC, earO: a.earO, outlines: a.outlines, eyes: a.eyes, ears: a.ears }, CROP.head)
          : id === 0 ? h('span.x', {}, '✕') : itemCard(slot, a[slot], a.outlines);
        return h('button' + (id === c.appearance[slot].id ? '.on' : ''), { title: st.name, onclick: () => update((x) => apply(x, id)) }, inner);
      }),
    );
  }

  /** Animal ears: their own color (closed lock: the head's color), and its outline. */
  function earColorRow() {
    const A = c.appearance, own = A.earC !== null;
    const base = () => c.appearance.headC ?? c.appearance.skin;
    const lock = h('button.lock' + (own ? '' : '.on'), {
      title: own ? 'Usar el color de la cabeza' : 'Elegir otro color para las orejas',
      onclick: () => update((a) => { a.earC = own ? null : (a.headC ?? a.skin); if (own) a.earO = null; }),
    }, own ? '🔓' : '🔒');
    const outline = own && A.outlines ? outlineInput({
      get: () => c.appearance.earO, auto: () => autoSkinOutline(c.appearance.earC ?? base()), set: (a, v) => (a.earO = v),
    }) : null;
    return lockRow('Color de las orejas', lock,
      h('div.colors', {}, colorInput(() => c.appearance.earC ?? base(), (a, v) => (a.earC = v), !own), outline));
  }

  const DOTS = ['#f59f00', '#339af0', '#51cf66', '#cc5de8', '#ff4d6d', '#63e6be', '#ffe066'];
  function itemSection(title: string, slot: ItemSlot) {
    const it = c.appearance[slot];
    const styles = CATALOG[slot];
    const out: HTMLElement[] = [
      h('div.section', {}, title),
      itemGrid(slot, (a, id) => {
        // the colors and custom outlines stay when switching between styles of the same section
        const p = a[slot].p;
        // pigtails show the hair's color; a first tail starts in it too
        const isHair = HAIR_SLOTS.includes(slot), other = HAIR_SLOTS.find((s) => s !== slot && a[s].id && (a[s].own || !PIGTAIL_SLOTS.includes(s))) ?? HAIR_SLOTS.find((s) => s !== slot && a[s].id);
        const hairC = other ? a[other].c[0] : null;
        // the first time, a part of the hair starts in the color (and outline) of the hair there is
        const first = !a[slot].id && hairC && (isHair || slot === 'tail');
        const c0 = first ? [hairC] : a[slot].c;
        const o = first && isHair && a[other!].o?.[0] ? [a[other!].o![0]] : a[slot].o;
        // each author's colors are the ones of that hair
        const cs = p === DESIGN_PATTERN && id !== a[slot].id ? c0.slice(0, 1) : c0;
        const own = a[slot].own;
        // a color nobody touched does not stay: the new item starts in its own (a brown hat, a red cape)
        const was = CATALOG[slot][a[slot].id]?.colors ?? [];
        const kept = isHair || slot === 'tail' ? cs : cs.map((v, i) => (v === was[i] ? '' : v));
        a[slot] = { id, c: itemColors(slot, { id, c: kept, p }), ...(o ? { o } : {}), ...(p ? { p } : {}), ...(own ? { own } : {}) };
      }),
    ];
    // hair: the color patterns (one color for all, or several by regions), as cards of the hairstyle itself
    if (it.id && HAIR_SLOTS.includes(slot)) {
      out.push(h('div.subhead', {}, 'Patrón de color'),
        h('div.igrid.patgrid', {}, ...HAIR_PATTERN_ORDER.filter((p) => p !== DESIGN_PATTERN || hairDesign(slot, it.id).length).map((p) => { const pt = HAIR_PATTERNS[p];
          const cs = p === DESIGN_PATTERN && p !== patternOf(slot, it) ? it.c.slice(0, 1) : it.c;
          const item: Appearance[ItemSlot] = { ...structuredClone(it), c: cs, p };
          item.c = itemColors(slot, item);
          if (!p) delete item.p;
          const mine = p === DESIGN_PATTERN;
          return h('button' + (p === patternOf(slot, it) ? '.on' : '') + (mine ? '.design' : ''), { title: mine ? 'Diseño original: los colores que le puso su autor' : pt.name, onclick: () => update((a) => {
            a[slot] = { ...a[slot], c: itemColors(slot, { ...a[slot], c: cs, p }), p };
            if (!p) delete a[slot].p;
          }) }, itemCard(slot, item, c.appearance.outlines));
        })));
    }
    // pigtails take a whole hairstyle's color, unless the hair is not all the same color
    const follows = !!it.id && PIGTAIL_SLOTS.includes(slot) && !!c.appearance.hairFront.id && !it.own;
    if (it.id) {
      const def = styles[it.id];
      itemColors(slot, it).forEach((_, i) => {
        if (follows && i === 0) { out.push(h('div.muted', {}, 'Usa el color del peinado.')); return; }
        const outline: OutlineCtl | undefined = OUTLINE_SLOTS.includes(slot) ? {
          get: () => c.appearance[slot].o?.[i] ?? null,
          auto: () => autoOutline(slot, { ...c.appearance[slot], c: itemColors(slot, c.appearance[slot]) }, i),
          set: (a, v) => { const o = [...(a[slot].o ?? [])]; o[i] = v; for (let k = 0; k < o.length; k++) o[k] ??= null; a[slot].o = o; },
        } : undefined;
        out.push(colorRow(`Color ${i + 1}` + (def.slots?.[i] && itemColors(slot, it).length === 1 ? ` · ${def.slots[i]}` : ''), () => itemColors(slot, c.appearance[slot])[i],
          (a, v) => { a[slot].c = itemColors(slot, a[slot]); a[slot].c[i] = v; }, DOTS[i], outline));
      });
    }
    return out;
  }

  // ---------------- face: eyes (each one may be different), pupils, brows, mouth, blush, markings
  /** A row with a lock between the label and the controls (the lock splits a setting in right and left). */
  function lockRow(label: string, lock: HTMLElement | null, ...content: (HTMLElement | null)[]) {
    return h('div.facerow', {}, h('label', {}, label), h('div.flock', {}, lock), h('div.fbody', {}, ...content));
  }
  /** Closed: one value for both eyes. Open: the left eye gets its own (starting as a copy of the right). */
  function eyeLock(open: boolean, split: (a: Appearance) => void, join: (a: Appearance) => void, what: string) {
    return h('button.lock' + (open ? '' : '.on'), {
      title: open ? `Usar ${what} igual en los dos ojos` : `Elegir ${what} distinto para cada ojo`,
      onclick: () => update((a) => (open ? join(a) : split(a))),
    }, open ? '🔓' : '🔒');
  }
  /** The eyes and the space around them (pupil cards). */
  const EYES_CROP: Crop = [HX + 5, HY + 12, 21, 9];
  /**
   * A copy for a face card: the head without hair or anything on it, so only what the card is
   * about shows (and, if asked, without the mouth or the brows).
   */
  function faceCard(a: Appearance, drop: { mouth?: boolean; brows?: boolean; eyes?: boolean } = {}): Appearance {
    const none = { id: 0, c: [] };
    const f: Appearance = { ...a, hairFront: none, hairBack: none, hairBase: none, hairLocks: none, hairBangs: none, head: none, horns: none, face: none, pigtailL: none, pigtailR: none, phones: none, hood: none };
    if (drop.mouth) f.mouth = { id: 0 };
    if (drop.brows) f.brows = { ...a.brows, id: 0 };
    if (drop.eyes) f.eyes = structuredClone(newCharacter().appearance.eyes);
    return f;
  }
  /** Pupil cards: the 9 looks laid out as they point (up-left .. down-right), normal or tiny. */
  const PUPIL_GRID = [8, 1, 2, 7, 0, 3, 6, 5, 4];
  function pupilGrid(current: number, tiny: boolean, apply: (a: Appearance, look: number) => void) {
    return h('div.grid.pgrid', {},
      ...PUPIL_GRID.map((g) => {
        const look = g + (tiny ? GAZES : 0);
        const a = structuredClone(c.appearance);
        apply(a, look);
        return h('button' + (look === current ? '.on' : ''), { title: tiny ? 'Pupila pequeña' : 'Pupila', onclick: () => update((x) => apply(x, look)) }, thumb(faceCard(a, { mouth: true }), EYES_CROP));
      }),
    );
  }
  function faceRows(): HTMLElement[] {
    const A = c.appearance, E = A.eyes;
    const rows: HTMLElement[] = [h('div.section', {}, 'Ojos')];
    const color = (get: () => string, set: (a: Appearance, v: string) => void) => colorInput(get, set);
    // eye color and eye white: one for both, or each eye its own
    const twoColors = (label: string, key: 'iris' | 'white', keyL: 'irisL' | 'whiteL') => {
      const open = E[keyL] !== null;
      const lock = eyeLock(open, (a) => (a.eyes[keyL] = a.eyes[key]), (a) => (a.eyes[keyL] = null), label.toLowerCase());
      if (!open) return [lockRow(label, lock, color(() => c.appearance.eyes[key], (a, v) => (a.eyes[key] = v)))];
      return [
        lockRow(label + ' (derecho)', lock, color(() => c.appearance.eyes[key], (a, v) => (a.eyes[key] = v))),
        lockRow(label + ' (izquierdo)', null, color(() => c.appearance.eyes[keyL] ?? c.appearance.eyes[key], (a, v) => (a.eyes[keyL] = v))),
      ];
    };
    rows.push(...twoColors('Color de ojos', 'iris', 'irisL'));
    rows.push(...twoColors('Blanco de ojos', 'white', 'whiteL'));
    // eye style
    {
      const open = E.idL !== null;
      const lock = eyeLock(open, (a) => (a.eyes.idL = a.eyes.id), (a) => (a.eyes.idL = null), 'el tipo de ojo');
      if (!open) rows.push(lockRow('Ojos', lock, grid(E.id, EYE_STYLES.length, EYE_STYLES, CROP.face, (a, id) => (a.eyes.id = id), false)));
      else {
        rows.push(lockRow('Ojo (derecho)', lock, grid(E.id, EYE_STYLES.length, EYE_STYLES, CROP.face, (a, id) => (a.eyes.id = id), false)));
        rows.push(lockRow('Ojo (izquierdo)', null, grid(E.idL ?? E.id, EYE_STYLES.length, EYE_STYLES, CROP.face, (a, id) => (a.eyes.idL = id), false)));
      }
    }
    // pupils: where they look by default, normal (left grid) or tiny (right grid)
    {
      const open = E.lookL !== null;
      const lock = eyeLock(open, (a) => (a.eyes.lookL = a.eyes.look), (a) => (a.eyes.lookL = null), 'la pupila');
      const pair = (cur: number, apply: (a: Appearance, look: number) => void) =>
        h('div.pupils', {}, pupilGrid(cur, false, apply), pupilGrid(cur, true, apply));
      if (!open) rows.push(lockRow('Pupilas', lock, pair(E.look, (a, l) => (a.eyes.look = l))));
      else rows.push(lockRow('Pupilas', lock, h('div.pupils2', {},
        h('div', {}, h('div.ptitle2', {}, 'Pupila (derecha)'), pupilGrid(E.look, false, (a, l) => (a.eyes.look = l)), pupilGrid(E.look, true, (a, l) => (a.eyes.look = l))),
        h('div', {}, h('div.ptitle2', {}, 'Pupila (izquierda)'), pupilGrid(E.lookL ?? E.look, false, (a, l) => (a.eyes.lookL = l)), pupilGrid(E.lookL ?? E.look, true, (a, l) => (a.eyes.lookL = l))),
      )));
      rows.push(h('div.muted', {}, 'La mirada de siempre. Con doble clic en el juego tus ojos miran hacia otro lado; /e los devuelve aquí. Las pupilas de la derecha son de un solo píxel.'));
    }
    rows.push(lockRow('Pestañas', null, color(() => c.appearance.eyes.lashes, (a, v) => (a.eyes.lashes = v))));
    // the grey row on the white under the lashes: the player decides
    const noShade = h('input', { type: 'checkbox', checked: A.noEyeShade }) as HTMLInputElement;
    noShade.onchange = () => update((a) => (a.noEyeShade = noShade.checked));
    rows.push(h('label.check', {}, noShade, ' Quitar sombreado de ojos'));
    const dot = h('input', { type: 'checkbox', checked: !A.noEyeDot }) as HTMLInputElement;
    dot.onchange = () => update((a) => (a.noEyeDot = !dot.checked));
    rows.push(h('label.check', {}, dot, ' Punto de brillo en los ojos'));
    rows.push(h('div.section', {}, 'Cejas'));
    rows.push(grid(A.brows.id, BROW_STYLES.length, BROW_STYLES, CROP.face, (a, id) => (a.brows.id = id), true, (a) => faceCard(a, { mouth: true })));
    if (A.brows.id) rows.push(colorRow('Color de cejas', () => A.brows.c, (a, v) => (a.brows.c = v), DOTS[0]));
    rows.push(h('div.section', {}, 'Boca'));
    rows.push(grid(A.mouth.id, MOUTH_STYLES.length, MOUTH_STYLES, MOUTH_CROP, (a, id) => (a.mouth.id = id), true, (a) => faceCard(a, { brows: true }), '.mouths'));
    const blush = h('input', { type: 'checkbox', checked: A.blush.on }) as HTMLInputElement;
    blush.onchange = () => update((a) => (a.blush.on = blush.checked));
    rows.push(h('div.section', {}, 'Rubor'));
    rows.push(h('label.check', {}, blush, ' Mostrar rubor'));
    if (A.blush.on) rows.push(colorRow('Color de rubor', () => A.blush.c, (a, v) => (a.blush.c = v), DOTS[0]));
    rows.push(...markingRows());
    return rows;
  }

  /** A gray head with only this marking (marking cards and layer icons). */
  function markHead(a0: Appearance, marks: Appearance['marks'], headC: string | null) {
    // a fresh base: no hair or mouth, and its own eyes (not the ones being edited)
    const a = { ...structuredClone(newCharacter().appearance), skin: '#5c5c5c', headC, marks, mouth: { id: 0 }, outlines: a0.outlines };
    return thumb(a, CROP.head);
  }
  /**
   * Marcas: layers painted on the head. The base layer (always there, at the bottom) is the head's
   * color; each added layer is a shape with its colors. Layers can be dragged up and down.
   */
  function markingRows(): HTMLElement[] {
    const A = c.appearance;
    if (markSel >= A.marks.length) markSel = A.marks.length - 1;
    const out: HTMLElement[] = [h('div.section', {}, 'Marcas')];
    // the list: the top layer first, the base layer last
    const list = h('div.mlist', {});
    let dragFrom = -1;
    const row = (i: number) => {
      const isBase = i < 0;
      const icon = isBase ? markHead(A, [], A.headC ?? A.skin) : markHead(A, [A.marks[i]], null);
      const r = h('div.mrow' + (markSel === i ? '.on' : ''), {
        draggable: !isBase,
        onclick: () => { markSel = i; renderPanel(); },
      }, h('span.mgrip', {}, isBase ? '' : '⠿'), h('span.micon', {}, icon),
        h('span.mname', {}, isBase ? 'Capa base' : `Capa ${i + 1} · ${MARKINGS[A.marks[i].id]?.name ?? ''}`));
      if (!isBase) {
        r.addEventListener('dragstart', () => { dragFrom = i; r.classList.add('drag'); });
        r.addEventListener('dragend', () => r.classList.remove('drag'));
        r.addEventListener('dragover', (e) => e.preventDefault());
        r.addEventListener('drop', (e) => {
          e.preventDefault();
          if (dragFrom < 0 || dragFrom === i) return;
          const from = dragFrom;
          update((a) => { const [m] = a.marks.splice(from, 1); a.marks.splice(i, 0, m); });
          markSel = i;
          renderPanel();
        });
      }
      return r;
    };
    for (let i = A.marks.length - 1; i >= 0; i--) list.append(row(i));
    list.append(row(-1));
    out.push(list);
    const move = (d: number) => {
      const j = markSel + d;
      if (markSel < 0 || j < 0 || j >= A.marks.length) return;
      const from = markSel;
      markSel = j;
      update((a) => { const [m] = a.marks.splice(from, 1); a.marks.splice(j, 0, m); });
    };
    out.push(h('div.mbtns', {},
      h('button.btn.red.mdel', { title: 'Borrar la capa', disabled: markSel < 0, onclick: () => {
        const k = markSel;
        markSel = k - 1;
        update((a) => a.marks.splice(k, 1));
      } }, '🗑'),
      h('button.btn.mini2', { title: 'Subir la capa', disabled: markSel < 0 || markSel >= A.marks.length - 1, onclick: () => move(1) }, '▲'),
      h('button.btn.mini2', { title: 'Bajar la capa', disabled: markSel <= 0, onclick: () => move(-1) }, '▼'),
      h('span.grow', {}),
      h('button.btn.white', { disabled: A.marks.length >= MAX_MARKS, onclick: () => {
        markSel = A.marks.length;
        update((a) => a.marks.push({ id: 0, c: markColors({ id: 0, c: [] }) }));
      } }, '+ Agregar capa'),
    ));
    if (markSel < 0) {
      // the base layer: the head's color (closed lock: the same as the skin)
      const own = A.headC !== null;
      const lock = h('button.lock' + (own ? '' : '.on'), {
        title: own ? 'Usar el color de la piel' : 'Elegir otro color para la cabeza',
        onclick: () => update((a) => { a.headC = own ? null : a.skin; if (own) a.headO = null; }),
      }, own ? '🔓' : '🔒');
      const outline = own && A.outlines ? outlineInput({
        get: () => c.appearance.headO, auto: () => autoSkinOutline(c.appearance.headC ?? c.appearance.skin), set: (a, v) => (a.headO = v),
      }) : null;
      out.push(lockRow('Color base de la cabeza', lock,
        h('div.colors', {}, colorInput(() => c.appearance.headC ?? c.appearance.skin, (a, v) => (a.headC = v), !own), outline)));
    } else {
      const m = A.marks[markSel];
      const k = markSel;
      out.push(h('div.grid.mgrid', {},
        ...MARKINGS.map((mk, id) => {
          // each card shows the shape in its own colors (not the layer's); choosing one takes them
          const mm = { id, c: markColors({ id, c: [] }) };
          return h('button' + (id === m.id ? '.on' : ''), { title: mk.name, onclick: () => update((a) => (a.marks[k] = mm)) }, markHead(A, [mm], null));
        })));
      const defs = MARKINGS[m.id]?.colors ?? [];
      markColors(m).forEach((_, i) => out.push(colorRow(`Color ${i + 1}`, () => markColors(c.appearance.marks[k])[i],
        (a, v) => { a.marks[k].c = markColors(a.marks[k]); a.marks[k].c[i] = v; }, defs[i])));
    }
    return out;
  }

  /** used: the ones with something put on get a dot. */
  function subTabs(key: string, names: string[], used?: (n: string) => boolean) {
    return h('div.subtabs', {}, ...names.map((n) => h('button' + (sub[key] === n ? '.on' : '') + (used?.(n) ? '.used' : ''), { onclick: () => { sub[key] = n; renderPanel(); } }, n)));
  }

  // ---------------- panel content
  function renderPanel() {
    tabs.replaceChildren(
      ...(['cuerpo', 'cabello', 'cara', 'ropa', 'accesorios'] as Tab[]).map((t) =>
        h('button' + (t === tab ? '.on' : ''), { onclick: () => { tab = t; renderPanel(); } }, t)),
    );
    const rows: (HTMLElement | null)[] = [];
    const A = c.appearance;
    if (tab === 'cuerpo') {
      // first the preview background, export and start over; then the skin
      const bgSw = h('button.cswatch', { style: `background:${bg}`, title: 'Paleta de colores' }) as HTMLButtonElement;
      const bgBox = h('div.color', { style: 'width:auto' }, bgSw);
      bgSw.onclick = () => { if (palette?.box === bgBox) return palette.close(); openPalette(bgBox, bg, (v) => { bg = v; bgSw.style.background = v; localStorage.setItem('ht.previewBg', v); }); };
      rows.push(h('div.row', {}, h('label', {}, 'Fondo de vista previa'), bgBox));
      rows.push(h('div.row', {}, h('label', {}, 'Exportar'),
        h('div.btnrow', { style: 'justify-content:flex-start' },
          ...[4, 8].map((k) => h('button.btn.white', { onclick: () => exportPng(k) }, `PNG ${k}x`)))));
      rows.push(h('div.row', {}, h('label', {}, 'Empezar de cero'),
        h('button.btn', { onclick: () => update((a) => Object.assign(a, structuredClone(newCharacter().appearance), { skin: a.skin })) }, 'Quitar todo (dejar base)')));
      rows.push(colorRow('Color de piel', () => A.skin, (a, v) => (a.skin = v), DOTS[0],
        { get: () => c.appearance.skinO, auto: () => autoSkinOutline(c.appearance.skin), set: (a, v) => (a.skinO = v) }));
      const outlines = h('input', { type: 'checkbox', checked: A.outlines }) as HTMLInputElement;
      outlines.onchange = () => update((a) => (a.outlines = outlines.checked));
      // off (the default): the game remembers where this player was and they come back there
      const respawn = h('input', { type: 'checkbox', checked: A.respawn }) as HTMLInputElement;
      respawn.onchange = () => update((a) => (a.respawn = respawn.checked));
      rows.push(h('div.section', {}, 'Opciones avanzadas'));
      rows.push(h('label.check', {}, respawn, ' Aparecer siempre en el punto de inicio'));
      rows.push(h('label.check', {}, outlines, ' Permitir contornos personalizados'));
      if (A.outlines) rows.push(h('div.muted', {}, 'Junto a cada color aparece el de su contorno. Ábrelo con el candado para elegir cualquier color; ciérralo para volver al automático. Los ojos no llevan contorno propio.'));
    } else if (tab === 'cabello') {
      rows.push(subTabs('cabello', ['completo', 'base', 'flequillo', 'mechones', 'atrás', 'coletas'], (n) => HAIR_TAB[n].some((x) => !!A[x].id)));
      const s = sub.cabello;
      if (HAIR_SLOTS.filter((x) => A[x].id).length > 1) {
        const chk = h('input', { type: 'checkbox', checked: matchHair }) as HTMLInputElement;
        chk.onchange = () => {
          matchHair = chk.checked;
          update((a) => {
            // apart: each pigtail keeps the color it had; together: everything takes this section's color
            const lead = HAIR_TAB[s].find((x) => a[x].id && (a[x].own || !PIGTAIL_SLOTS.includes(x))) ?? HAIR_SLOTS.find((x) => a[x].id)!;
            const { c: cc, o } = structuredClone(a[lead]);
            for (const x of HAIR_SLOTS) {
              if (!a[x].id) continue;
              if (PIGTAIL_SLOTS.includes(x) && a.hairFront.id && !matchHair && !a[x].own) { a[x].own = true; a[x].c[0] = a.hairFront.c[0]; if (a.hairFront.o?.[0]) a[x].o = [a.hairFront.o[0], ...(a[x].o ?? []).slice(1)]; }
              if (matchHair) { delete a[x].own; a[x].c[0] = cc[0]; if (o?.[0] || a[x].o) a[x].o = [o?.[0] ?? null, ...(a[x].o ?? []).slice(1)]; }
            }
          });
        };
        rows.push(h('label.check', {}, chk, ' Mismo color en todo el cabello'));
      }
      if (s === 'completo') rows.push(h('div.muted', {}, 'Un peinado entero. Para armar el tuyo, quítalo (✕) y combina las otras secciones; también se pueden sumar: el flequillo va encima; la base y los mechones, debajo.'), ...itemSection('Peinado completo', 'hairFront'));
      if (s === 'base') rows.push(...itemSection('Base y orejas', 'hairBase'));
      if (s === 'flequillo') rows.push(...itemSection('Flequillo', 'hairBangs'));
      if (s === 'mechones') rows.push(...itemSection('Mechones laterales', 'hairLocks'));
      if (s === 'atrás') rows.push(...itemSection('Cabello de atrás', 'hairBack'));
      if (s === 'coletas') rows.push(...itemSection('Coleta izquierda', 'pigtailL'), ...itemSection('Coleta derecha', 'pigtailR'));
    } else if (tab === 'cara') {
      rows.push(...faceRows());
    } else if (tab === 'ropa') {
      rows.push(subTabs('ropa', ['superior', 'inferior', 'calzado', 'medias']));
      const s = sub.ropa;
      if (s === 'superior') rows.push(...itemSection('Parte de arriba', 'top'));
      if (s === 'inferior') rows.push(...itemSection('Parte de abajo', 'bottom'));
      if (s === 'calzado') rows.push(...itemSection('Calzado', 'shoes'));
      if (s === 'medias') rows.push(...itemSection('Medias', 'socks'));
    } else if (tab === 'accesorios') {
      rows.push(subTabs('accesorios', ['cabeza', 'capuchas', 'cuernos', 'orejas', 'audífonos', 'cara', 'lentes', 'cuello', 'capas', 'alas', 'colas'], (n) => !!A[ACC_TAB[n]].id));
      const s = sub.accesorios;
      if (s === 'cabeza') rows.push(...itemSection('Accesorios de cabeza', 'head'));
      if (s === 'cuernos') rows.push(...itemSection('Cuernos y orejas de animal', 'horns'));
      if (s === 'orejas') { rows.push(...itemSection('Orejas', 'ears')); if (c.appearance.ears.id) rows.push(earColorRow()); }
      if (s === 'cara') rows.push(...itemSection('Accesorios de cara', 'face'));
      if (s === 'lentes') rows.push(...itemSection('Lentes', 'glasses'));
      if (s === 'cuello') rows.push(...itemSection('Accesorios de cuello', 'neck'));
      if (s === 'audífonos') rows.push(...itemSection('Audífonos', 'phones'));
      if (s === 'capuchas') rows.push(...itemSection('Capuchas', 'hood'));
      if (s === 'capas') rows.push(...itemSection('Capas para la espalda', 'cape'));
      if (s === 'alas') rows.push(...itemSection('Alas', 'wings'));
      if (s === 'colas') rows.push(...itemSection('Colas', 'tail'));
    }
    panel.replaceChildren(...rows.filter((r): r is HTMLElement => !!r));
  }
  renderPanel();

  function exportPng(k: number) {
    const fr = getFrame(c.appearance, anim === 'walk' || anim === 'run' ? 'walk0' : anim === 'idle' || anim === 'skate' ? 'stand' : anim, headFlip, 0, {}, true);
    const cv = document.createElement('canvas');
    cv.width = fr.width * k; cv.height = fr.height * k;
    const ctx = cv.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.drawImage(fr, 0, 0, cv.width, cv.height);
    const a = document.createElement('a');
    a.href = cv.toDataURL('image/png');
    a.download = `${c.name || 'personaje'}.png`;
    a.click();
  }

  root.replaceChildren(h('div.editor', {}, left, h('div.right', {}, tabs, panel)), fl.el);
  return {
    stop: () => { bar.close(); pv.stop(); fl.stop(); },
    canLeave,
    current: () => c,
    dirty,
    save: doSave,
    saved: () => saved,
  };
}

/** A character standing, big, for the unsaved-changes dialog. */
function bigFigure(app: Appearance) {
  // the whole picture: tall pigtails and wide tails stick out of the 80x80 frame
  const fr = getFrame(app, 'stand', false, 0, {}, true);
  const cv = h('canvas.pixel', { width: fr.width, height: fr.height }) as HTMLCanvasElement;
  cv.getContext('2d')!.drawImage(fr, 0, 0);
  return cv;
}

/**
 * The character has unsaved changes: shows the saved version (null = never saved) next to the
 * changed one. Resolves 'discard' (keep going without them), 'save' or 'cancel' (stay).
 */
export function askUnsaved(now: Character, stored: Character | null): Promise<'save' | 'discard' | 'cancel'> {
  return new Promise((resolve) => {
    let done = false;
    const close = modal((closeIt) => {
      const end = (v: 'save' | 'discard' | 'cancel') => { if (done) return; done = true; closeIt(); resolve(v); };
      return h('div.modal.unsaved', {},
        h('div.ahead', {}, h('h2', {}, `Tu personaje "${now.name || 'Sin nombre'}" tiene cambios sin guardar.`),
          h('button.aclose', { title: 'Cancelar', onclick: () => end('cancel') }, '✕')),
        h('div.ubody', {},
          h('p', {}, stored
            ? '¿Quieres guardar los cambios o descartarlos y volver a la versión guardada?'
            : 'Este personaje todavía no está guardado. ¿Quieres guardarlo o descartarlo?'),
          h('div.ucols', {},
            h('div.ucol', {},
              h('b', {}, 'Versión guardada:'),
              h('div.ufig', {}, stored ? bigFigure(stored.appearance) : h('span.muted', {}, 'Nunca se guardó')),
              h('button.btn.red', { onclick: () => end('discard') }, '↺ Descartar cambios')),
            h('div.ucol', {},
              h('b', {}, 'Cambios sin guardar:'),
              h('div.ufig', {}, bigFigure(now.appearance)),
              h('button.btn.green', { onclick: () => end('save') }, '💾 Guardar cambios')),
          ),
        ),
        h('div.ufoot', {}, h('button.btn', { onclick: () => end('cancel') }, '✕ Cancelar')),
      );
    }, () => { if (!done) { done = true; resolve('cancel'); } });
    void close;
  });
}

/** #rrggbb → [hue 0..360, saturation 0..1, value 0..1]. */
function hexToHsv(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), d = mx - Math.min(r, g, b);
  const hh = d === 0 ? 0 : mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [hh * 60, mx === 0 ? 0 : d / mx, mx];
}
function hsvToHex(hu: number, s: number, v: number): string {
  const f = (k: number) => { const t = (k + hu / 60) % 6; return v - v * s * Math.max(0, Math.min(t, 4 - t, 1)); };
  return '#' + [f(5), f(3), f(1)].map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('');
}
