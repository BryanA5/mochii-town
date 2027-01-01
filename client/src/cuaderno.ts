/**
 * The notebook: two pages (one on a narrow screen) to write on, with marks, colors, sizes and symbols. What is written is
 * kept as pieces of text with their marks (escuela.ts), never as HTML, so nothing strange can come in someone's notebook.
 */
import { ask, h, modal, ownPresses, toast } from './dom.ts';
import { playSchool } from './escuela-sonidos.ts';
import { INKS, NOTEBOOK_PAGES, NOTEBOOK_TITLE, isBlankNotebook, isSigned, notebookId, notebookTitle, type Notebook, type Page, type Run, type TextLine } from '../../shared/src/escuela.ts';

export interface NotebookApi { http: string; key: () => string; host: () => HTMLElement; sign: (title: string) => void }

const SYMBOLS = '★ ♥ ♪ ♫ ☀ ☾ ☁ ❄ ✿ ☂ ☺ ☻ ✓ ✗ ● ■ ▲ ◆ → ← ↑ ↓ + − × ÷ = ≠ < > ½ ² ³ ° π ∞ √ ¿ ¡ « »'.split(' ');
const hexRgb = (x: string) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16));
const RGB = INKS.map(hexRgb);
/** The ink nearest to a CSS color. */
function inkOf(css: string): number {
  const c = (css.match(/[\d.]+/g) ?? []).map(Number);
  let best = 0, d = Infinity;
  RGB.forEach((k, i) => { const e = (k[0] - c[0]) ** 2 + (k[1] - c[1]) ** 2 + (k[2] - c[2]) ** 2; if (e < d) { d = e; best = i; } });
  return best;
}
/** A page's text on the screen. */
function show(el: HTMLElement, page: Page) {
  el.replaceChildren(...(page.length ? page : [{ a: 0, r: [] } as TextLine]).map((l) => {
    const line = h('div' + (l.h ? '.tit' : ''));
    if (l.a) line.style.textAlign = l.a === 1 ? 'center' : 'right';
    for (const [t, m, ink] of l.r) {
      const s = document.createElement('span');
      s.textContent = t;
      if (m & 1) s.style.fontWeight = '700';
      if (m & 2) s.style.fontStyle = 'italic';
      if (m & 12) s.style.textDecorationLine = [m & 4 && 'underline', m & 8 && 'line-through'].filter(Boolean).join(' ');
      if (ink) s.style.color = INKS[ink];
      line.append(s);
    }
    if (!l.r.length) line.append(document.createElement('br'));
    return line;
  }));
}
/** And back: what is on the screen, whatever the browser made of it. */
function read(el: HTMLElement): Page {
  const out: Page = [];
  const marks = (n: Node): [number, number] => {
    const at = (n instanceof Element ? n : n.parentElement)!, cs = getComputedStyle(at), title = !!at.closest('.tit');
    let m = (Number(cs.fontWeight) >= 600 && !title ? 1 : 0) | (cs.fontStyle === 'italic' ? 2 : 0);
    for (let e: Element | null = at; e && e !== el; e = e.parentElement) { const d = getComputedStyle(e).textDecorationLine; if (d.includes('underline')) m |= 4; if (d.includes('line-through')) m |= 8; }
    return [m, inkOf(cs.color)];
  };
  let line: TextLine | null = null;
  const open = (of: Element) => { const al = getComputedStyle(of).textAlign; line = { a: al === 'center' ? 1 : al === 'right' || al === 'end' ? 2 : 0, ...(of.closest('.tit') && { h: 1 as const }), r: [] }; out.push(line); };
  const walk = (n: Node) => {
    if (n.nodeType === Node.TEXT_NODE) {
      const t = n.textContent!.replace(/\u00a0/g, ' ').replace(/[\n\r]/g, '');
      if (!t) return;
      if (!line) open(n.parentElement!);
      const [m, ink] = marks(n), last = line!.r[line!.r.length - 1];
      if (last && last[1] === m && last[2] === ink) last[0] += t; else line!.r.push([t, m, ink] satisfies Run);
      return;
    }
    if (!(n instanceof HTMLElement)) return;
    if (n.tagName === 'BR') { if (!line) open(n.parentElement!); line = null; return; }
    const block = n.tagName === 'DIV' || n.tagName === 'P';
    if (block) { line = null; if (!n.querySelector('div, p')) open(n); }
    n.childNodes.forEach(walk);
    if (block) line = null;
  };
  // a line's own <br> does not start another one
  for (const n of [...el.childNodes]) walk(n);
  return out.length ? out : [];
}

export function notebookUI(api: NotebookApi) {
  let win: { close: (force?: boolean) => Promise<boolean>; stop: () => void; keep: () => void } | null = null, opening = false;
  const RESCUE = 'ht.cuaderno.';
  const url = (id: string) => `${api.http}/cuaderno/${id}`;
  async function open(name: string) {
    if (win || opening) return;
    opening = true;
    const id = notebookId(name), r = await fetch(url(id), { headers: { 'x-llave': api.key() } }).then((x) => x.json(), () => null);
    opening = false;
    if (!r?.ok) { toast(r?.error ?? 'No se pudo abrir el cuaderno. Prueba otra vez.', 3000); return; }
    let doc = r.cuaderno as Notebook;
    const only = isSigned(name) || !!doc.f;
    if (!only) try { const kept = JSON.parse(localStorage.getItem(RESCUE + id) ?? 'null'); if (Array.isArray(kept) && kept.length) { doc = { p: kept }; toast('Recuperamos lo último que escribiste', 2500); } } catch { /* nothing kept */ }
    win = openWindow(id, name, doc, only);
  }

  function openWindow(id: string, name: string, doc: Notebook, only: boolean) {
    const pages: Page[] = doc.p.length ? doc.p : [[]];
    const cover = name.split('#')[0].split('-')[1];
    /** Two pages at once, or one: at is the first one shown. */
    let at = 0, two = true, dirty = false, saving: Promise<boolean> | null = null, closed = false;
    // ---------------- undo: the whole notebook as it was, a little after each change
    const past: string[] = [JSON.stringify(pages)], future: string[] = [];
    let pastTimer: ReturnType<typeof setTimeout> | undefined;
    const remember = () => { clearTimeout(pastTimer); const s = JSON.stringify(pages); if (s === past[past.length - 1]) return; past.push(s); if (past.length > 80) past.shift(); future.length = 0; buttons(); };
    const go = (a: string[], b: string[]) => {
      take(); remember();
      if (a === past ? past.length < 2 : !future.length) return;
      if (a === past) { future.push(past.pop()!); } else past.push(future.pop()!);
      void b;
      pages.splice(0, pages.length, ...(JSON.parse(past[past.length - 1]) as Page[]));
      at = Math.min(at, first(pages.length - 1)); dirty = true; render(); buttons();
    };
    const first = (i: number) => (two ? i - (i % 2) : i);

    // ---------------- the two pages
    const make = () => {
      const text = h('div.cdtexto', { spellcheck: 'false', ...(only ? {} : { contenteditable: 'true', role: 'textbox', 'aria-multiline': 'true' }) });
      const num = h('span.cdnum', {}), add = h('button.cdnueva.hidden', { onclick: () => addPage() }, h('b', {}, '+'), 'Agregar hoja');
      const side = h('div.cdpag', {}, text, add, num);
      return { side, text, num, add, i: -1 };
    };
    const L = make(), R2 = make(), both = [L, R2];
    let focused = L;
    /** What is on the screen, into `pages`. */
    function take() { if (only) return; for (const s of both) if (s.i >= 0 && s.i < pages.length) pages[s.i] = read(s.text); }
    function render() {
      both.forEach((s, k) => {
        const i = at + k, on = i < pages.length;
        s.side.classList.toggle('hidden', k === 1 && !two);
        s.i = on ? i : -1;
        s.text.classList.toggle('hidden', !on);
        s.add.classList.toggle('hidden', on || only || pages.length >= NOTEBOOK_PAGES || !two || k === 0);
        s.num.textContent = on ? String(i + 1) : '';
        if (on) show(s.text, pages[i]);
      });
      if (focused.i < 0) focused = L;
      buttons();
    }
    const caretEnd = (s: typeof L) => { s.text.focus({ preventScroll: true }); const r = document.createRange(); const l = s.text.lastElementChild ?? s.text; r.selectNodeContents(l); r.collapse(!l.textContent); const g = getSelection()!; g.removeAllRanges(); g.addRange(r); };
    function turn(to: number, focus = false) {
      take(); remember();
      to = first(Math.max(0, Math.min(pages.length - 1, to)));
      if (to !== at) { at = to; playSchool('cuaderno-hoja', 0.8); render(); book.classList.remove('pasa'); void book.offsetWidth; book.classList.add('pasa'); }
      if (focus) caretEnd(L);
    }
    function addPage(after = pages.length - 1) {
      if (pages.length >= NOTEBOOK_PAGES) { toast(`El cuaderno tiene ${NOTEBOOK_PAGES} hojas como máximo`, 2500); return; }
      take(); pages.splice(after + 1, 0, []); dirty = true; remember();
      const i = after + 1;
      at = first(i); playSchool('cuaderno-hoja', 0.8); render();
      focused = both[i - at]; caretEnd(focused);
    }
    function dropPage() {
      const i = focused.i;
      if (i < 0) return;
      const doit = () => { take(); if (pages.length === 1) pages[0] = []; else pages.splice(i, 1); at = first(Math.min(at, pages.length - 1)); dirty = true; remember(); render(); };
      take();
      if (isBlankNotebook([pages[i]])) doit(); else ask(`¿Quitar la hoja ${i + 1}? Puedes recuperarla con Deshacer.`, doit);
    }
    const full = (s: typeof L) => s.text.scrollHeight > s.text.clientHeight + 3;
    /** Too much for the page: its last lines go on to the next one (a new one, if that one has no room), with the caret if it was there. */
    function spill(s: typeof L) {
      const gone: HTMLElement[] = [], caret = getSelection()?.anchorNode ?? null, from = s.i;
      while (full(s) && s.text.children.length > 1) { const l = s.text.lastElementChild as HTMLElement; gone.unshift(l); l.remove(); }
      if (full(s)) {
        // a single line as long as the page: its last words don't go in
        s.text.append(...gone);
        setTimeout(() => { document.execCommand('undo'); s.text.scrollTop = 0; });
        toast('Esta hoja está llena: pulsa Enter para seguir en otra', 2500);
        return;
      }
      if (!gone.length) return;
      const box = h('div', { style: 'position:absolute;visibility:hidden' }, ...gone), follows = !!caret && box.contains(caret);
      s.text.after(box);
      const moved = read(box);
      box.remove(); take();
      const next = pages[from + 1];
      // a page that already has things gets a new one before it
      if (next && isBlankNotebook([next])) pages[from + 1] = moved;
      else if (pages.length < NOTEBOOK_PAGES) pages.splice(from + 1, 0, moved);
      else { toast('El cuaderno está lleno', 2500); return; }
      dirty = true; remember();
      at = first(follows ? from + 1 : from);
      const mark = follows ? null : getSelection()?.rangeCount ? getSelection()!.getRangeAt(0).cloneRange() : null;
      if (follows) { render(); focused = both[from + 1 - at]; caretEnd(focused); }
      else { const k = both.find((q) => q !== s && s === L && two); if (k) { k.i = from + 1; k.text.classList.remove('hidden'); k.add.classList.add('hidden'); k.num.textContent = String(from + 2); show(k.text, moved); } if (mark) { getSelection()!.removeAllRanges(); getSelection()!.addRange(mark); } buttons(); }
    }
    // it can't grow past its lines: what does not fit goes to the next page
    for (const s of both) {
      s.text.onfocus = () => { focused = s; buttons(); };
      s.text.oninput = (e) => {
        dirty = true;
        // under a title, plain text again (here and not on the key: phones don't say which key it was)
        if ((e as InputEvent).inputType === 'insertParagraph') { const l = lineAt(); if (l && !l.textContent) l.classList.remove('tit'); }
        if (!s.text.firstElementChild) document.execCommand('formatBlock', false, 'div');
        s.text.scrollTop = 0;
        if (full(s)) spill(s);
        clearTimeout(pastTimer); pastTimer = setTimeout(() => { take(); remember(); }, 500);
      };
      s.text.onpaste = (e) => { e.preventDefault(); const t = (e.clipboardData?.getData('text/plain') ?? '').slice(0, 1400); if (t) document.execCommand('insertText', false, t); };
      s.text.ondrop = (e) => e.preventDefault();
      s.text.onkeydown = (e) => {
        const k = e.key.toLowerCase();
        if ((e.ctrlKey || e.metaKey) && (k === 'z' || k === 'y')) { e.preventDefault(); if (k === 'y' || e.shiftKey) go(future, past); else go(past, future); }
        else if (e.key === 'Tab') { e.preventDefault(); document.execCommand('insertText', false, '    '); }
      };
    }
    /** The line the caret is on. */
    function lineAt(): HTMLElement | null {
      let n: Node | null = getSelection()?.anchorNode ?? null;
      while (n && n.parentNode !== focused.text) n = n.parentNode;
      return n instanceof HTMLElement ? n : null;
    }

    // ---------------- the tools (they don't take the caret away)
    const act = (label: string | Node, title: string, fn: () => void, cls = '') => h('button.cdb' + cls, { title, 'aria-label': title, onpointerdown: (e: Event) => e.preventDefault(), onclick: fn }, label) as HTMLButtonElement;
    const cmd = (name: string, value?: string) => { if (focused.i < 0) return; if (!focused.text.contains(getSelection()?.anchorNode ?? null)) caretEnd(focused); document.execCommand('styleWithCSS', false, 'true'); document.execCommand(name, false, value); dirty = true; take(); remember(); state(); };
    const bB = act(h('b', {}, 'N'), 'Negrita (Ctrl+B)', () => cmd('bold')), bI = act(h('i', {}, 'K'), 'Cursiva (Ctrl+I)', () => cmd('italic')), bU = act(h('u', {}, 'S'), 'Subrayado (Ctrl+U)', () => cmd('underline')), bS = act(h('s', {}, 'T'), 'Tachado', () => cmd('strikeThrough'));
    const lines = (a: string) => h('span.cdal.' + a, {}, h('i', {}), h('i', {}), h('i', {}));
    const inks = INKS.map((c, i) => act('', `Color ${i + 1}`, () => cmd('foreColor', c), '.cdtinta'));
    inks.forEach((b, i) => b.style.setProperty('--c', INKS[i]));
    const bH = act('Aa', 'Título (letra grande)', () => { if (focused.i < 0) return; if (!lineAt()) { if (!focused.text.lastElementChild) focused.text.replaceChildren(h('div', {}, h('br', {}))); caretEnd(focused); } lineAt()?.classList.toggle('tit'); focused.text.dispatchEvent(new InputEvent('input')); state(); });
    const symbols = h('div.cdsimbolos.hidden', {}, ...SYMBOLS.map((s) => act(s, `Símbolo ${s}`, () => { if (focused.i < 0) return; if (!focused.text.contains(getSelection()?.anchorNode ?? null)) caretEnd(focused); document.execCommand('insertText', false, s); })));
    const bSym = act('★', 'Símbolos', () => { symbols.classList.toggle('hidden'); bSym.classList.toggle('on', !symbols.classList.contains('hidden')); });
    const bUndo = act('↶', 'Deshacer (Ctrl+Z)', () => go(past, future)), bRedo = act('↷', 'Rehacer (Ctrl+Y)', () => go(future, past));
    const bClean = act('Limpiar', 'Borrar todo lo de esta hoja', () => { if (focused.i < 0) return; take(); if (isBlankNotebook([pages[focused.i]])) return; pages[focused.i] = []; dirty = true; remember(); render(); caretEnd(focused); }, '.cdpal');
    const tools = only ? null : h('div.cdherr', {}, h('div.cdgrupo', {}, bB, bI, bU, bS), h('div.cdgrupo.cdtintas', {}, ...inks),
      h('div.cdgrupo', {}, act(lines('i'), 'A la izquierda', () => cmd('justifyLeft')), act(lines('c'), 'Al centro', () => cmd('justifyCenter')), act(lines('d'), 'A la derecha', () => cmd('justifyRight'))),
      h('div.cdgrupo', {}, bH, bSym), h('div.cdgrupo', {}, bUndo, bRedo), h('div.cdgrupo', {}, bClean), symbols);
    /** The marks where the caret is, on their buttons. */
    function state() {
      if (only || !focused.text.contains(getSelection()?.anchorNode ?? null)) return;
      for (const [b, c] of [[bB, 'bold'], [bI, 'italic'], [bU, 'underline'], [bS, 'strikeThrough']] as const) b.classList.toggle('on', document.queryCommandState(c));
      const l = lineAt(); bH.classList.toggle('on', !!l?.classList.contains('tit'));
      const k = inkOf(String(document.queryCommandValue('foreColor'))); inks.forEach((b, i) => b.classList.toggle('on', i === k));
    }
    document.addEventListener('selectionchange', state);

    // ---------------- the bottom: pages
    const nav = (label: string, title: string, fn: () => void, cls = '') => h('button.cdb' + cls, { title, 'aria-label': title, onclick: fn }, label) as HTMLButtonElement;
    const step = () => (two ? 2 : 1);
    const bFirst = nav('«', 'Primera hoja', () => turn(0)), bPrev = nav('‹', 'Hoja anterior', () => turn(at - step())), bNext = nav('›', 'Hoja siguiente', () => turn(at + step())), bLast = nav('»', 'Última hoja', () => turn(pages.length - 1));
    const count = h('span.cdcuenta', {}), bAdd = nav('+ Hoja', 'Agregar una hoja después de esta', () => addPage(focused.i < 0 ? pages.length - 1 : focused.i), '.cdpal'), bDel = nav('− Hoja', 'Quitar esta hoja', dropPage, '.cdpal');
    function buttons() {
      bFirst.disabled = bPrev.disabled = at === 0; bNext.disabled = bLast.disabled = at + step() >= pages.length;
      count.textContent = two && at + 1 < pages.length ? `${at + 1}-${at + 2} de ${pages.length}` : `${at + 1} de ${pages.length}`;
      bAdd.disabled = pages.length >= NOTEBOOK_PAGES;
      if (!only) { bUndo.disabled = past.length < 2; bRedo.disabled = !future.length; }
    }

    // ---------------- saving: by itself now and then, and on closing
    function save(): Promise<boolean> {
      if (only) return Promise.resolve(true);
      take();
      if (!dirty) return saving ?? Promise.resolve(true);
      dirty = false;
      const sent = JSON.stringify({ p: pages });
      return (saving = fetch(url(id), { method: 'POST', headers: { 'x-llave': api.key(), 'content-type': 'application/json' }, body: sent }).then((x) => x.json(), () => null).then((r) => {
        saving = null;
        if (r?.ok) { try { localStorage.removeItem(RESCUE + id); } catch { /* private mode */ } return true; }
        dirty = true;
        try { localStorage.setItem(RESCUE + id, JSON.stringify(pages)); } catch { /* full */ }
        toast(r?.error ?? 'No se pudo guardar el cuaderno. Revisa tu conexión.', 3500);
        return false;
      }));
    }
    const auto = setInterval(() => { if (dirty && !saving) void save(); }, 8000);

    const plate = h('div.cdcab', {}, h('div', {}, only ? h('b', {}, `«${doc.t ?? notebookTitle(name)}»`) : h('b', {}, 'Cuaderno'), h('span', {}, only ? `Escrito y firmado por ${doc.a ?? '…'}` : 'Se guarda solo')),
      ...(only ? [] : [h('button.cdlisto', { title: 'Guardar y cerrar (Esc)', onclick: () => void close() }, '✓ Listo')]), h('button.cdx', { title: 'Cerrar (Esc)', onclick: () => void close() }, '✕'));
    const book = h('div.cdlibro.' + (['rosa', 'celeste', 'verde'].includes(cover) ? cover : 'rosa') + (only ? '.firmado' : ''), {}, L.side, h('div.cdespiral', {}), R2.side);
    const hold = h('div.cdsitio', {}, book);
    const el = h('div.cuaderno', {}, h('div.cdcaja', {}, plate, tools, hold, h('div.cdpie', {}, bFirst, bPrev, count, bNext, bLast, ...(only ? [] : [bAdd, bDel]))));
    /** One size of page on every screen (the text falls the same for everyone), shown bigger or smaller. */
    function fit() {
      const W = el.clientWidth - 12, was = two;
      two = W > 620 || el.clientWidth > el.clientHeight;
      if (was !== two) { take(); at = first(at); render(); }
      book.classList.toggle('una', !two);
      // a phone lying down: the tools at the sides, so the book takes the whole height
      const side = el.clientHeight <= 480 && el.clientWidth > el.clientHeight;
      el.classList.toggle('lado', side);
      const rest = side ? 0 : plate.offsetHeight + (tools?.offsetHeight ?? 0) + 58, wide = side ? W - (tools ? 252 : 124) : W;
      const k = Math.min(1.5, wide / (two ? 772 : 396), Math.max(180, el.clientHeight - rest - 24) / 500);
      book.style.setProperty('--raya', `${Math.max(1, 1.25 / k)}px`);
      book.style.transform = `scale(${k})`;
      hold.style.width = `${(two ? 772 : 396) * k}px`; hold.style.height = `${500 * k}px`;
    }
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector('.modal-bg')) return;
      if (e.key === 'Escape') { e.stopPropagation(); void close(); }
      else if (only && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.stopPropagation(); turn(at + (e.key === 'ArrowRight' ? step() : -step())); }
    };
    window.addEventListener('keydown', onKey, true); window.addEventListener('resize', fit);
    function stop() {
      if (closed) return;
      closed = true; clearInterval(auto); clearTimeout(pastTimer);
      window.removeEventListener('keydown', onKey, true); window.removeEventListener('resize', fit); document.removeEventListener('selectionchange', state);
      el.remove(); win = null;
    }
    async function close(force = false): Promise<boolean> {
      if (closed) return true;
      (document.activeElement as HTMLElement | null)?.blur?.();
      if (!(await save()) && !force) { ask('No se pudo guardar. ¿Cerrar de todos modos? Lo escrito queda en este navegador.', stop); return false; }
      playSchool('cuaderno-cerrar', 0.8); stop();
      return true;
    }
    ownPresses(el);
    api.host().append(el);
    try { document.execCommand('defaultParagraphSeparator', false, 'div'); } catch { /* old browsers */ }
    render(); fit(); void document.fonts?.ready.then(fit);
    playSchool('cuaderno-abrir', 0.8);
    if (!only && matchMedia('(hover: hover)').matches) caretEnd(L);
    /** What is not saved yet, kept in this browser: it is there when the notebook is opened again. */
    const keep = () => { take(); if (dirty) try { localStorage.setItem(RESCUE + id, JSON.stringify(pages)); } catch { /* full */ } };
    return { close, stop, keep };
  }

  /** Asks for the title; once signed it can't be changed. */
  function askSign() {
    const title = h('input.cdtitulo', { maxlength: NOTEBOOK_TITLE, placeholder: 'Título del cuaderno', spellcheck: 'false' }) as HTMLInputElement;
    const ok = h('button.btn.green', { onclick: () => sign() }, 'Firmar') as HTMLButtonElement;
    ok.disabled = true;
    title.oninput = () => { ok.disabled = !title.value.trim(); };
    title.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') sign(); else if (e.key === 'Escape') shut(); };
    const shut = modal((close) => h('div.modal.cdfirma', { role: 'dialog' }, h('b', {}, 'Firmar cuaderno'), title,
      h('p', {}, 'Si lo firmas, el cuaderno NO se podrá editar nunca más: solo se podrá ver.'),
      h('div.askbtns', {}, h('button.btn.ghost', { onclick: close }, 'Cancelar'), ok)));
    const sign = () => { const t = title.value.trim(); if (!t) return; shut(); api.sign(t); };
    title.focus();
  }
  return { open: (n: string) => void open(n), askSign, isOpen: () => !!win || opening, close: () => win?.close(), keep: () => win?.keep(), stop: () => win?.stop() };
}
