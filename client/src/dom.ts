type Attrs = Record<string, any>;

/** Tiny DOM helper: h('div.cls', {onclick}, children...) */
export function h<K extends keyof HTMLElementTagNameMap>(sel: string, attrs: Attrs = {}, ...kids: (Node | string | null | false)[]): HTMLElementTagNameMap[K] {
  const [tag, ...classes] = sel.split('.');
  const el = document.createElement(tag || 'div') as HTMLElementTagNameMap[K];
  if (classes.length) el.className = classes.join(' ');
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) (el as any)[k] = v;
    else if (k === 'value' || k === 'checked' || k === 'selected') (el as any)[k] = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const k of kids) if (k != null && k !== false) el.append(k);
  return el;
}

export function toast(msg: string, ms = 2500) {
  const t = h('div.toast', {}, msg);
  document.body.append(t);
  setTimeout(() => t.remove(), ms);
}

/** Asks before doing something: Sí does it; No, Escape or a click outside don't. */
/** no: called when it is not Sí. */
export function ask(question: string, yes: () => void, no?: () => void) {
  let said = false;
  const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  const close = modal((shut) => h('div.modal.ask', { role: 'alertdialog' },
    h('div', {}, question),
    h('div.askbtns', {},
      h('button.btn.ghost', { onclick: shut }, 'No'),
      h('button.btn.red', { onclick: () => { said = true; shut(); yes(); } }, 'Sí'))),
  () => { window.removeEventListener('keydown', esc, true); if (!said) no?.(); });
  window.addEventListener('keydown', esc, true);
}

/** onClose: called when it closes. */
export function modal(build: (close: () => void) => HTMLElement, onClose?: () => void) {
  const bg = h('div.modal-bg', {});
  const close = () => { bg.remove(); onClose?.(); };
  bg.onclick = (e) => { if (e.target === bg) close(); };
  bg.append(build(close));
  document.body.append(bg);
  return close;
}

/** On a phone, the finger that opens a window also sends it a click when it lifts: only presses that began in it count. */
export function ownPresses(el: HTMLElement) {
  let began = false;
  el.addEventListener('pointerdown', () => { began = true; }, true);
  el.addEventListener('click', (e) => { if (!began && e.detail > 0) { e.stopPropagation(); e.preventDefault(); } }, true);
}
