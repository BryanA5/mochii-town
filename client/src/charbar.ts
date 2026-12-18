import { h } from './dom.ts';
import { getFrame } from './sprites.ts';
import { poseHead, type Appearance } from '../../shared/src/character.ts';
import { MAX_CHARACTERS, type Character } from './store.ts';

/**
 * The bar above the character (home and editor): its name (editable right there), "nuevo",
 * optionally "editar" and the trash, and ▾, which opens the list of saved characters with a search
 * box. Each row shows the character's face in a circle and its name; the one shown now is in bold.
 */
export interface CharBarOpts {
  list: () => Character[];
  current: () => Character;
  /** Characters saved so far; at MAX_CHARACTERS "nuevo" is turned off. */
  count?: () => number;
  /** The name as it is typed. */
  onName: (name: string) => void;
  /** The name once edited (Enter or leaving the field). */
  onNameDone?: (name: string) => void;
  onNew: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  onPick: (c: Character) => void;
}

/** The face crop of the parado frame (the head, a little hair around it). */
const [HX, HY] = poseHead('stand');
const FACE: [number, number, number, number] = [HX - 1, HY + 1, 28, 28];

export function faceIcon(app: Appearance) {
  const [x, y, w, hh] = FACE;
  const cv = h('canvas.pixel', { width: w, height: hh }) as HTMLCanvasElement;
  cv.getContext('2d')!.drawImage(getFrame(app, 'stand'), x, y, w, hh, 0, 0, w, hh);
  return cv;
}

export function charBar(o: CharBarOpts) {
  const name = h('input.cname', { value: o.current().name, maxlength: 24, spellcheck: false, placeholder: 'Nombre', title: 'Nombre del personaje (puedes cambiarlo aquí)' }) as HTMLInputElement;
  name.oninput = () => o.onName(name.value);
  name.onchange = () => o.onNameDone?.(name.value);
  name.onkeydown = (e) => { if (e.key === 'Enter') name.blur(); };

  const search = h('input.csearch', { type: 'search', spellcheck: false }) as HTMLInputElement;
  const rows = h('div.clist', {});
  const drop = h('div.cdrop.hidden', {}, h('div.csearchrow', {}, h('span.cicon', {}, '⌕'), search), rows);
  const toggle = h('button.carrow', { title: 'Mis personajes' }, '▾');

  const fill = () => {
    const all = o.list(), cur = o.current();
    const q = search.value.trim().toLowerCase();
    const shown = q ? all.filter((c) => c.name.toLowerCase().includes(q)) : all;
    search.placeholder = `Buscar (${shown.length} / ${all.length} personajes)`;
    rows.replaceChildren(...shown.map((c) =>
      h('button.crow' + (c.id === cur.id ? '.on' : ''), { onclick: () => { close(); if (c.id !== o.current().id) o.onPick(c); } },
        h('span.cface', {}, faceIcon(c.appearance)), h('span.cn', {}, c.name || 'Sin nombre'))));
    if (!shown.length) rows.append(h('div.cempty', {}, 'Ningún personaje con ese nombre'));
  };
  search.oninput = fill;

  const outside = (e: PointerEvent) => { if (!wrap.contains(e.target as Node)) close(); };
  const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
  function open() {
    search.value = '';
    fill();
    drop.classList.remove('hidden');
    toggle.classList.add('on');
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', esc);
    search.focus();
  }
  function close() {
    drop.classList.add('hidden');
    toggle.classList.remove('on');
    document.removeEventListener('pointerdown', outside);
    document.removeEventListener('keydown', esc);
  }
  toggle.onclick = () => (drop.classList.contains('hidden') ? open() : close());

  const newBtn = h('button.cnew', { onclick: () => { close(); if (!full()) o.onNew(); } }, 'nuevo') as HTMLButtonElement;
  const full = () => (o.count ?? (() => o.list().length))() >= MAX_CHARACTERS;
  /** "nuevo" is off once the player has the most characters allowed. */
  const refresh = () => {
    newBtn.disabled = full();
    newBtn.title = newBtn.disabled ? `Llegaste al máximo de ${MAX_CHARACTERS} personajes: borra uno para crear otro` : 'Crear un personaje nuevo';
  };
  refresh();
  const wrap = h('div.charbar', {},
    name,
    newBtn,
    o.onEdit ? h('button', { onclick: () => { close(); o.onEdit!(); }, title: 'Editar este personaje' }, 'editar') : null,
    toggle,
    o.onDelete ? h('button.cdel', { onclick: () => { close(); o.onDelete!(); }, title: 'Borrar personaje' }, '🗑') : null,
    drop,
  );
  return {
    el: wrap,
    /** Shows another name (after switching characters). */
    setName: (n: string) => { name.value = n; refresh(); },
    refresh,
    close,
  };
}
