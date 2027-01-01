/**
 * The game in other languages. Everything in the code is written in Spanish; assets/idiomas/textos.txt has each text in the
 * others (`npm run idiomas` makes src/idiomas/*.json from it). Here each text is changed right before it is seen: a watcher
 * goes over what appears on the page, and tr() does it for what is painted on the canvas. In Spanish nothing of this runs.
 * What people write (chat, names, notebooks, drawing titles) is never touched: see NOT.
 */
import { h, modal } from './dom.ts';

export type Lang = 'es' | 'en' | 'ru' | 'id';
type Words = Record<string, string>;
const KEY = 'ht.idioma';
const LOAD: Record<Exclude<Lang, 'es'>, () => Promise<{ default: Words }>> = {
  en: () => import('./idiomas/en.json'), ru: () => import('./idiomas/ru.json'), id: () => import('./idiomas/id.json'),
};
const isLang = (v: unknown): v is Lang => v === 'es' || (typeof v === 'string' && Object.hasOwn(LOAD, v));
const saved = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
export const lang: Lang = ((v) => (isLang(v) ? v : 'es'))(saved());

/** Written by people, or already in their language: left as it is. */
const NOT = '.nt,.cn,.fname,.pname,.wname,.wtab,.fnote,.ftip,.fmhead>b,.nmid>b:first-child,.sled-row>span,.btitle,.cdtexto,.cname,.news .nbody,[contenteditable],textarea';
const ATTRS = ['title', 'placeholder', 'aria-label'];

const words = new Map<string, string>();
let rules: { re: RegExp; out: string; deep: boolean[] }[] = [];
const known = new Map<string, string>();
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1), low = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** One phrase, without spaces around it; null if nobody translated it. */
function look(s: string): string | null {
  const w = words.get(s);
  if (w !== undefined) return w;
  const l = words.get(low(s)), c = words.get(cap(s));
  if (s !== low(s) && l !== undefined) return cap(l);
  if (s !== cap(s) && c !== undefined) return low(c);
  for (const r of rules) {
    const m = r.re.exec(s);
    if (m) return r.out.replace(/\{(\d)\}/g, (_, n) => { const v = m[+n + 1] ?? ''; return r.deep[+n] ? look(v) ?? v : v; });
  }
  // a list: "la ropa de arriba, el calzado y lo del cuello"
  const parts = s.split(/, | y /);
  if (parts.length > 1) {
    const all = parts.map((p) => words.get(p));
    if (all.every((p) => p !== undefined)) return all.slice(0, -1).join(', ') + ` ${words.get('y')} ` + all[all.length - 1];
  }
  return null;
}
/** The text in the chosen language (the same one, if it has no translation). */
export function tr(s: string): string {
  if (lang === 'es' || !s) return s;
  const was = known.get(s);
  if (was !== undefined) return was;
  const t = s.trim();
  const out = /\p{L}/u.test(t) ? look(t) : null;
  const full = out === null ? s : s.slice(0, s.indexOf(t)) + out + s.slice(s.indexOf(t) + t.length);
  if (known.size > 3000) known.clear();
  known.set(s, full);
  return full;
}

// ---------------- the page
const doneText = new WeakMap<Node, string>(), doneAttr = new WeakMap<Element, Record<string, string>>();
function text(n: Node) {
  const v = n.nodeValue;
  if (!v || doneText.get(n) === v || n.parentElement?.closest(NOT)) return;
  const t = tr(v);
  if (t !== v) { doneText.set(n, t); n.nodeValue = t; }
}
function attr(el: Element, a: string) {
  const v = el.getAttribute(a);
  if (!v || doneAttr.get(el)?.[a] === v) return;
  const t = tr(v);
  if (t !== v) { doneAttr.set(el, { ...doneAttr.get(el), [a]: t }); el.setAttribute(a, t); }
}
function walk(n: Node) {
  if (n.nodeType === Node.TEXT_NODE) return text(n);
  if (!(n instanceof Element)) return;
  for (const a of ATTRS) if (n.hasAttribute(a)) attr(n, a);
  for (const k of n.childNodes) walk(k);
}

/** Before showing anything: the words of the chosen language. */
export async function loadLang() {
  if (lang === 'es') return;
  let list: Words;
  try { list = (await LOAD[lang]()).default; } catch (e) { console.error(e); return; } // stays in Spanish
  for (const [es, out] of Object.entries(list)) {
    if (!/\{\d/.test(es)) {
      words.set(es, out);
      // "una manzana" is also shown as "Manzana"
      const bare = es.replace(/^(una?|unos|unas) /, '');
      if (bare !== es && !words.has(bare) && !Object.hasOwn(list, bare)) words.set(bare, out.replace(/^(an?|some) /, ''));
      continue;
    }
    const deep: boolean[] = [];
    const re = es.split(/(\{\d[*#]?\})/).map((p) => {
      const m = /^\{(\d)([*#]?)\}$/.exec(p);
      if (!m) return p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      deep[+m[1]] = m[2] === '*';
      return m[2] === '#' ? '([\\d-]+)' : '(.+?)';
    }).join('');
    rules.push({ re: new RegExp(`^${re}$`, 's'), out, deep });
  }
  // the ones that say the most first
  rules = rules.sort((a, b) => b.re.source.length - a.re.source.length);
  document.documentElement.lang = lang;
  walk(document.body);
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') text(m.target);
      else if (m.type === 'attributes') attr(m.target as Element, m.attributeName!);
      else for (const n of m.addedNodes) walk(n);
    }
  }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}

// ---------------- choosing it (the button under Jugar)
const FLAG: Record<Lang, string> = {
  // Mexico
  es: '<path fill="#006847" d="M0 0h10v20H0z"/><path fill="#fff" d="M10 0h10v20H10z"/><path fill="#ce1126" d="M20 0h10v20H20z"/><path fill="none" stroke="#5b8f3a" stroke-width="1" d="M12 11.300a3.100 3.100 0 0 0 6 0"/><path fill="#8a5a2b" d="M13 8.200c1.200-1.500 2.800-1.700 3.900-.7l.9.300-.8.600c.2 1.600-.7 2.700-1.900 2.900-1.300 0-2.200-1.300-2.100-3.100z"/><path fill="#3f9fc4" d="M13.800 12.400h2.400v.7h-2.400z"/>',
  // United States
  en: '<path fill="#fff" d="M0 0h30v20H0z"/><path stroke="#b22234" stroke-width="1.540" d="M0 .77h30M0 3.850h30M0 6.920h30M0 10h30M0 13.080h30M0 16.150h30M0 19.230h30"/><path fill="#3c3b6e" d="M0 0h13v10.770H0z"/><path stroke="#fff" stroke-width="1.100" stroke-linecap="round" stroke-dasharray="0 2.500" d="M1.700 1.800h10M2.900 3.600h8M1.700 5.400h10M2.900 7.200h8M1.700 9h10"/>',
  ru: '<path fill="#fff" d="M0 0h30v6.700H0z"/><path fill="#0039a6" d="M0 6.700h30v6.600H0z"/><path fill="#d52b1e" d="M0 13.300h30V20H0z"/>',
  id: '<path fill="#ce1126" d="M0 0h30v10H0z"/><path fill="#fff" d="M0 10h30v10H0z"/>',
};
const NAME: Record<Lang, string> = { es: 'Español', en: 'English', ru: 'Русский', id: 'Bahasa Indonesia' };
function flag(l: Lang) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 30 20'); s.setAttribute('class', 'flag');
  s.innerHTML = FLAG[l];
  return s;
}
export const langButton = () => h('button.langbtn', { onclick: pickLang }, flag(lang), h('span', {}, 'Selecciona tu idioma'), h('b.nt', {}, NAME[lang]));
function pickLang() {
  modal((close) => h('div.modal.langs', { role: 'dialog' },
    h('div.ahead', {}, h('h2', {}, 'Selecciona tu idioma'), h('button.aclose', { title: 'Cerrar', onclick: close }, '✕')),
    h('div.langlist', {}, ...(Object.keys(NAME) as Lang[]).map((l) => h('button.nt' + (l === lang ? '.on' : ''), { lang: l, onclick: () => {
      if (l === lang) return close();
      try { localStorage.setItem(KEY, l); } catch { /* not kept */ }
      location.reload();
    } }, flag(l), h('span', {}, NAME[l]), l === lang ? h('i', {}, '✓') : null)))));
}
