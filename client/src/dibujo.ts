/**
 * The drawing table: a square sheet with layers, brushes, colors and tools, over the game. It can be
 * lowered to look at the game and brought back. It knows nothing of the backpack: `api` saves.
 *
 * Everything is kept in canvases of SHEET px. Undo keeps only the rectangle each change touched.
 */
import { ask, h, modal, toast } from './dom.ts';
import { SHEET, TITLE_MAX } from '../../shared/src/mochila.ts';

export interface DraftLayer { n: string; ve: boolean; img: string | null }
export interface TableApi {
  /** Saves (a finished drawing or a draft). null: saved; otherwise why not. */
  save: (what: { borrador: boolean; titulo: string; img?: string; capas?: DraftLayer[] }) => Promise<{ id: string } | { error: string; lleno?: boolean }>;
  /** The sheet has something drawn now, or was lowered or raised. */
  onState: (s: { hoja: boolean; oculta: boolean }) => void;
  /** Closed. place: the finished drawing to put on the map. */
  onClose: (place?: { id: string; t: string }) => void;
  /** Opens the backpack over the table (there was no room). */
  openBag: () => void;
}

type Tool = 'lapiz' | 'goma' | 'balde' | 'regla' | 'gotero' | 'espejo' | 'mover' | 'sello' | 'mano';
type Ctx = CanvasRenderingContext2D;
type Rect = [x0: number, y0: number, x1: number, y1: number];
interface Layer { n: string; ve: boolean; cv: HTMLCanvasElement; c: Ctx }
interface Undo { undo: () => void; redo: () => void; px: number }

const S = SHEET, MAX_LAYERS = 6, UNDO_MAX = 60, UNDO_PX = 45e6;
const canvas = (w = S, hh = w): [HTMLCanvasElement, Ctx] => { const cv = document.createElement('canvas'); cv.width = w; cv.height = hh; return [cv, cv.getContext('2d')!]; };
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

// ---------------- icons (24×24)
const I: Record<string, string> = {
  lapiz: '<path d="M4 20l1.2-4.800L16.400 4a1.800 1.800 0 0 1 2.600 0l1 1a1.800 1.800 0 0 1 0 2.600L8.800 18.800z"/>',
  goma: '<path d="M8.500 20 3.600 15.100a1.800 1.800 0 0 1 0-2.500l8.800-8.800a1.800 1.800 0 0 1 2.500 0l5.500 5.500a1.800 1.800 0 0 1 0 2.500L12.200 20z"/><path d="M12 20h9" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  balde: '<path d="M9 2.500 3.300 11a2 2 0 0 0 .3 2.600l5.300 5.300a2 2 0 0 0 2.700.2L20 12z"/><path d="M20.500 14.500s-2 2.700-2 4.200a2 2 0 0 0 4 0c0-1.500-2-4.200-2-4.200z"/>',
  regla: '<path d="M2.500 16 16 2.500 21.500 8 8 21.500z"/><path d="M6.200 12.300l2 2M9 9.500l3 3M11.900 6.600l2 2" stroke="var(--dh, #222)" stroke-width="1.600" stroke-linecap="round"/>',
  gotero: '<path d="M20.700 3.300a2.700 2.700 0 0 0-3.800 0l-2.500 2.500-1.200-1.200-1.700 1.700 1.200 1.200L4.500 15.700 3 21l5.300-1.500 8.200-8.200 1.200 1.200 1.700-1.700-1.200-1.200 2.500-2.500a2.700 2.700 0 0 0 0-3.800z"/>',
  espejo: '<path d="M10 4v16H2.500zM14 4v16h7.500z"/><path d="M12 2.500v19" stroke="currentColor" stroke-width="1.400" stroke-dasharray="2.500 2"/>',
  mover: '<path d="M12 1.500 8.500 5.500h2.300v5.300H5.500V8.500L1.500 12l4 3.500v-2.300h5.300v5.300H8.500l3.500 4 3.500-4h-2.300v-5.300h5.300v2.300l4-3.500-4-3.500v2.300h-5.300V5.500h2.300z"/>',
  sello: '<path d="M12 2.500a4 4 0 0 0-3.600 5.700c.8 1.700 1.100 2.900.9 4.300H5a2 2 0 0 0-2 2V17h18v-2.500a2 2 0 0 0-2-2h-4.300c-.2-1.400.1-2.600.9-4.300A4 4 0 0 0 12 2.500zM4 19h16v2.500H4z"/>',
  mano: '<path d="M8.200 21.500 3.300 14.400a1.500 1.500 0 0 1 2.400-1.800L8 15V5.200a1.400 1.400 0 0 1 2.800 0V11h.7V3.400a1.400 1.400 0 0 1 2.800 0V11h.7V4.800a1.400 1.400 0 0 1 2.800 0V12h.7V7.800a1.300 1.300 0 0 1 2.600 0V15c0 4-2.300 6.500-6 6.500z"/>',
  giraizq: '<path d="M8.500 1.500v4h4.200a8 8 0 1 1-8 8h3a5 5 0 1 0 5-5H8.500v4L2.500 7z"/>',
  girader: '<path d="M15.500 1.500v4h-4.200a8 8 0 1 0 8 8h-3a5 5 0 1 1-5-5h4.200v4L21.500 7z"/>',
  menos: '<path d="M4 10.500h16v3H4z"/>',
  centro: '<path d="M3 3h7L7.500 5.500l3 3-2 2-3-3L3 10zM21 3v7l-2.500-2.500-3 3-2-2 3-3L14 3zM3 21v-7l2.500 2.500 3-3 2 2-3 3L10 21zM21 21h-7l2.500-2.500-3-3 2-2 3 3L21 14z"/>',
  basura: '<path d="M8 2.500h8l1 2h4v2.500H3V4.500h4zM4.500 8.500h15L18.300 21.500H5.700zM9 11v8M12 11v8M15 11v8" /><path d="M9 11v8M12 11v8M15 11v8" stroke="var(--dh, #222)" stroke-width="1.400" stroke-linecap="round"/>',
  atras: '<path d="M9 4 3 9.500 9 15v-3.500h5a4 4 0 0 1 0 8H7V22h7a6.500 6.500 0 0 0 0-13H9z"/>',
  adelante: '<path d="M15 4l6 5.500L15 15v-3.500h-5a4 4 0 0 0 0 8h7V22h-7a6.500 6.500 0 0 1 0-13h5z"/>',
  ojo: '<path d="M12 5C6.500 5 2.500 9.500 1 12c1.500 2.500 5.500 7 11 7s9.500-4.500 11-7c-1.500-2.500-5.500-7-11-7zm0 11.500a4.500 4.500 0 1 1 0-9 4.500 4.500 0 0 1 0 9z"/><circle cx="12" cy="12" r="2.400"/>',
  noojo: '<path d="M12 8c4 0 7.300 2.300 9.300 4.500M2.700 12.500C4.700 10.300 8 8 12 8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" transform="matrix(1 0 0 -1 0 24)"/><path d="M4 15.500 2.500 17.500M9 17.500l-.6 2.300M15 17.500l.6 2.300M20 15.500l1.500 2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  mas: '<path d="M10.500 4h3v6.500H20v3h-6.500V20h-3v-6.500H4v-3h6.500z"/>',
  doble: '<path d="M8 2h12a2 2 0 0 1 2 2v12h-3V5H8zM2 9a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z"/>',
  unir: '<path d="M12 1.500 22 6.500l-10 5-10-5zM4 11l8 4 8-4v3.500l-8 4-8-4zM10.800 17h2.400v2h2.300L12 23l-3.500-4h2.300z"/>',
  check: '<path d="M9.500 19.500 2.500 12.500l3-3 4 4 9-9.500 3 3z"/>',
  baja: '<path d="M12 20 3 10.500h5.500V3h7v7.500H21z"/>',
  sube: '<path d="M12 4l9 9.500h-5.500V21h-7v-7.500H3z"/>',
  libreta: '<path d="M4 2h12l4 4v16H4zM7.500 9v2h9V9zM7.500 13v2h9v-2zM7.500 17v2h6v-2z" fill-rule="evenodd"/>',
};
const svg = (name: string) => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.innerHTML = I[name];
  return s;
};

// ---------------- color
type Hsv = [h: number, s: number, v: number];
function toRgb([hh, s, v]: Hsv): [number, number, number] {
  const f = (n: number) => { const k = (n + hh / 60) % 6; return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))); };
  return [f(5), f(3), f(1)];
}
function toHsv(hex: string): Hsv {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const v = Math.max(r, g, b), d = v - Math.min(r, g, b);
  const hh = !d ? 0 : v === r ? ((g - b) / d + 6) % 6 : v === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [hh * 60, v ? d / v : 0, v];
}
const hexOf = (c: Hsv) => '#' + toRgb(c).map((n) => n.toString(16).padStart(2, '0')).join('');
const BASIC = ['#000000', '#4b4b55', '#8b8d98', '#c9ccd4', '#ffffff', '#6b3a1e', '#a5622f', '#d9995a', '#f2c9a0', '#ffe3cf', '#8f1127', '#e5383b', '#ff7b54', '#ff9f1c', '#ffd117', '#1b5e3a', '#2f9e44', '#74c947', '#b9e769', '#0b7285', '#1c3faa', '#1c7ed6', '#4dc3ff', '#5f3dc4', '#9c4de0', '#d6409f', '#ff8fc7', '#3d1d5c'];
const PASTEL = ['#ffd1dc', '#ffb3c6', '#ffc8a2', '#ffdfba', '#fff1b8', '#fffac8', '#e2f0cb', '#c1e7c0', '#b5ead7', '#c7f0ee', '#bde0fe', '#a2d2ff', '#c7ceea', '#d5c6f2', '#e2c6f5', '#f5c6e8', '#f4e1d2', '#e8d5c4', '#d8d2e1', '#cfd8dc', '#eef1f5'];

// ---------------- brushes
type Brush = 'redondo' | 'lapiz' | 'marcador' | 'aire' | 'pluma';
const BRUSHES: Record<Brush, string> = { redondo: 'Pincel', lapiz: 'Lápiz', marcador: 'Marcador', aire: 'Aerógrafo', pluma: 'Pluma' };
/** A pencil's grain: a round dot with holes, in the color. */
function grain(color: string, size: number): HTMLCanvasElement {
  const n = Math.max(2, Math.ceil(size)), [cv, c] = canvas(n);
  c.fillStyle = color;
  let r = 12345;
  const rnd = () => (r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const d = Math.hypot(x + 0.5 - n / 2, y + 0.5 - n / 2) / (n / 2);
    if (d <= 1 && rnd() > 0.25 + d * 0.45) { c.globalAlpha = 0.35 + rnd() * 0.5; c.fillRect(x, y, 1, 1); }
  }
  return cv;
}
function soft(color: string, size: number): HTMLCanvasElement {
  const n = Math.max(4, Math.ceil(size)), [cv, c] = canvas(n), g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  g.addColorStop(0, color + '30'); g.addColorStop(0.5, color + '16'); g.addColorStop(1, color + '00');
  c.fillStyle = g; c.fillRect(0, 0, n, n);
  return cv;
}

// ---------------- stamps, in a box from -1 to 1
const poly = (pts: number[][]) => { const p = new Path2D(); pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return p; };
const star = (n: number, r: number) => poly(Array.from({ length: n * 2 }, (_, i) => { const a = (i * Math.PI) / n - Math.PI / 2, k = i % 2 ? r : 1; return [Math.cos(a) * k, Math.sin(a) * k]; }));
const STAMPS: [name: string, path: Path2D][] = [
  ['Corazón', new Path2D('M0 .9C-.5 .45-1 .1-1-.35A.52 .52 0 0 1 0-.5 .52 .52 0 0 1 1-.35C1 .1 .5 .45 0 .9z')],
  ['Estrella', star(5, 0.42)],
  ['Destello', star(4, 0.3)],
  ['Flor', (() => { const p = new Path2D(); for (let i = 0; i < 5; i++) { const a = (i * Math.PI * 2) / 5 - Math.PI / 2; p.moveTo(Math.cos(a) * 0.55 + 0.42, Math.sin(a) * 0.55); p.arc(Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0.42, 0, 7); } p.moveTo(0.2, 0); p.arc(0, 0, 0.3, 0, 7); return p; })()],
  ['Copo', (() => { const p = new Path2D(); for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3, q = new Path2D(); q.rect(-0.08, -1, 0.16, 1); q.rect(-0.3, -0.74, 0.6, 0.14); p.addPath(q, new DOMMatrix().rotate((a * 180) / Math.PI)); } return p; })()],
  ['Nube', new Path2D('M-.62 .5A.4 .4 0 0 1-.6-.28 .5 .5 0 0 1 .3-.42 .46 .46 0 0 1 .68 .5z')],
  ['Luna', new Path2D('M.35-.92A.95 .95 0 1 0 .92 .4 .8 .8 0 0 1 .35-.92z')],
  ['Huella', (() => { const p = new Path2D(); p.ellipse(0, 0.35, 0.52, 0.42, 0, 0, 7); for (const [x, y] of [[-0.72, -0.12], [-0.28, -0.58], [0.28, -0.58], [0.72, -0.12]]) { p.moveTo(x + 0.2, y); p.ellipse(x, y, 0.2, 0.27, 0, 0, 7); } return p; })()],
  ['Círculo', (() => { const p = new Path2D(); p.arc(0, 0, 0.95, 0, 7); return p; })()],
  ['Cuadrado', new Path2D('M-.85-.85H.85V.85H-.85z')],
  ['Triángulo', poly([[0, -0.9], [0.95, 0.8], [-0.95, 0.8]])],
  ['Mensaje', new Path2D('M-.6-.8H.6A.35 .35 0 0 1 .95-.45V.1A.35 .35 0 0 1 .6 .45H-.05L-.5 .9V.45H-.6A.35 .35 0 0 1-.95 .1V-.45A.35 .35 0 0 1-.6-.8z')],
];

// ---------------- a drawing left halfway (the page closed, the connection lost): kept in this browser
const DB = 'ht-dibujo';
function idb<T>(mode: IDBTransactionMode, run: (st: IDBObjectStore) => IDBRequest): Promise<T | null> {
  return new Promise((done) => {
    try {
      const o = indexedDB.open(DB, 1);
      o.onupgradeneeded = () => o.result.createObjectStore('auto');
      o.onerror = () => done(null);
      o.onsuccess = () => {
        const r = run(o.result.transaction('auto', mode).objectStore('auto'));
        r.onsuccess = () => { done((r.result as T) ?? null); o.result.close(); };
        r.onerror = () => { done(null); o.result.close(); };
      };
    } catch { done(null); }
  });
}
/** capas: as in a draft. de: the draft of the backpack it came from. */
export interface Rescue { capas: DraftLayer[]; de?: string; t?: string; at: number }
export const rescued = () => idb<Rescue>('readonly', (st) => st.get('hoja'));
export const forgetRescue = () => idb('readwrite', (st) => st.delete('hoja'));

const PREF = 'ht.dibujo';

export async function openTable(host: HTMLElement, api: TableApi, from?: { capas: DraftLayer[]; de?: string; t?: string }) {
  // ---------------- what is remembered between drawings
  const pref = { color: '#000000', size: 14, opac: 1, stab: 0.2, brush: 'redondo' as Brush, hist: [] as string[] };
  try {
    const p = JSON.parse(localStorage.getItem(PREF) ?? '{}');
    if (/^#[0-9a-f]{6}$/.test(p.color)) pref.color = p.color;
    if (p.size >= 1 && p.size <= 150) pref.size = p.size;
    if (p.opac > 0 && p.opac <= 1) pref.opac = p.opac;
    if (p.stab >= 0 && p.stab <= 1) pref.stab = p.stab;
    if (p.brush in BRUSHES) pref.brush = p.brush;
    if (Array.isArray(p.hist)) pref.hist = p.hist.filter((c: unknown) => typeof c === 'string' && /^#[0-9a-f]{6}$/.test(c)).slice(0, 14);
  } catch { /* the first time */ }
  const savePref = () => { try { localStorage.setItem(PREF, JSON.stringify(pref)); } catch { /* full */ } };

  // ---------------- the layers
  let layers: Layer[] = [], cur = 0, made = 0;
  const newLayer = (n = `Capa ${++made}`): Layer => { const [cv, c] = canvas(); return { n, ve: true, cv, c }; };
  for (const l of from?.capas ?? []) {
    const k = newLayer(l.n || undefined);
    k.ve = l.ve;
    if (l.img) await new Promise<void>((done) => { const im = new Image(); im.onload = () => { k.c.drawImage(im, 0, 0, S, S); done(); }; im.onerror = () => done(); im.src = l.img!; });
    layers.push(k);
  }
  if (!layers.length) layers.push(newLayer());
  made = Math.max(made, layers.length);
  cur = layers.length - 1;

  const [view, vc] = canvas();
  view.className = 'dview';
  /** What is under and over the current layer, already joined. */
  const [below, bc] = canvas(), [above, ac] = canvas();
  /** The stroke being made, alone; and the current layer as it would look with it. */
  const [stroke, sc] = canvas(), [mix, mc] = canvas();
  let cached = false, dirtyView = true;
  /** While something is being made: how it changes the current layer. */
  let live: ((c: Ctx) => void) | null = null;
  function cache() {
    bc.globalAlpha = 1; bc.fillStyle = '#fff'; bc.fillRect(0, 0, S, S); ac.clearRect(0, 0, S, S);
    layers.forEach((l, i) => { if (l.ve && i !== cur) (i < cur ? bc : ac).drawImage(l.cv, 0, 0); });
    cached = true;
  }
  function compose() {
    if (!cached) cache();
    vc.drawImage(below, 0, 0);
    const l = layers[cur];
    if (l.ve) {
      if (live) { mc.globalCompositeOperation = 'copy'; mc.drawImage(l.cv, 0, 0); mc.globalCompositeOperation = 'source-over'; live(mc); vc.drawImage(mix, 0, 0); }
      else vc.drawImage(l.cv, 0, 0);
    }
    vc.drawImage(above, 0, 0);
  }
  const redraw = (all = false) => { if (all) cached = false; dirtyView = true; };

  // ---------------- undo
  const done: Undo[] = [], undone: Undo[] = [];
  let changes = 0, savedAt = 0;
  function push(u: Undo) {
    done.push(u); undone.length = 0; changes++;
    let px = done.reduce((t, x) => t + x.px, 0);
    while (done.length > UNDO_MAX || (px > UNDO_PX && done.length > 1)) px -= done.shift()!.px;
    touched();
  }
  function step(a: Undo[], b: Undo[], what: 'undo' | 'redo') {
    if (drag) return;
    const u = a.pop();
    if (!u) return;
    u[what](); b.push(u); changes++;
    redraw(true); renderLayers(); touched();
  }
  const undo = () => step(done, undone, 'undo'), redo = () => step(undone, done, 'redo');
  /** Changes a rectangle of a layer, remembering how it was. */
  function change(l: Layer, r: Rect, fn: (c: Ctx) => void) {
    const x = clamp(Math.floor(r[0]), 0, S), y = clamp(Math.floor(r[1]), 0, S), w = clamp(Math.ceil(r[2]), 0, S) - x, hh = clamp(Math.ceil(r[3]), 0, S) - y;
    if (w <= 0 || hh <= 0) return;
    const copy = () => { const [cv, c] = canvas(w, hh); c.drawImage(l.cv, -x, -y); return cv; };
    const before = copy();
    l.c.save(); fn(l.c); l.c.restore();
    const after = copy();
    const put = (cv: HTMLCanvasElement) => () => { l.c.clearRect(x, y, w, hh); l.c.drawImage(cv, x, y); };
    push({ undo: put(before), redo: put(after), px: w * hh * 2 });
    redraw();
  }
  /** Something changed: the buttons, the rescue copy, and whether the sheet is blank. */
  let blank = true, checkTimer: ReturnType<typeof setTimeout> | undefined, rescueTimer: ReturnType<typeof setTimeout> | undefined;
  const [tiny, tc] = canvas(150);
  function isBlank(only?: Layer) {
    tc.clearRect(0, 0, 150, 150); tc.imageSmoothingEnabled = true; tc.imageSmoothingQuality = 'high';
    for (const l of only ? [only] : layers) if (only || l.ve) tc.drawImage(l.cv, 0, 0, 150, 150);
    const d = tc.getImageData(0, 0, 150, 150).data;
    for (let i = 3; i < d.length; i += 4) if (d[i]) return false;
    return true;
  }
  function touched() {
    paintButtons();
    clearTimeout(checkTimer);
    checkTimer = setTimeout(() => {
      const b = isBlank();
      const none = isBlank(layers[cur]);
      for (const t of ['espejo', 'mover'] as const) toolBtn.get(t)!.classList.toggle('apagado', none);
      if (b !== blank) { blank = b; state(); }
    }, 150);
    rescueTimer ??= setTimeout(() => { rescueTimer = undefined; void keepRescue(); }, 6000);
  }
  const exportLayers = (): DraftLayer[] => layers.map((l) => ({ n: l.n, ve: l.ve, img: isBlank(l) ? null : l.cv.toDataURL('image/webp', 0.96) }));
  async function keepRescue() {
    if (closed || isBlank()) return;
    const r: Rescue = { capas: exportLayers(), de: from?.de, t: from?.t, at: Date.now() };
    await idb('readwrite', (st) => st.put(r, 'hoja'));
  }

  // ---------------- tools
  let tool: Tool = 'lapiz', before: Tool = 'lapiz', shape: 'linea' | 'rect' | 'elipse' = 'linea', stamp = 0;
  let hsv = toHsv(pref.color);
  function setColor(c: Hsv, keep = false) { hsv = c; pref.color = hexOf(c); if (!keep) paintColor(); savePref(); }
  /** The color just used, first in the history. */
  function useColor() {
    if (pref.hist[0] === pref.color) return;
    pref.hist = [pref.color, ...pref.hist.filter((c) => c !== pref.color)].slice(0, 14);
    savePref(); renderHist();
  }
  const canDraw = () => { if (layers[cur].ve) return true; toast('Esta capa está oculta: muéstrala con el ojo para dibujar en ella', 2500); return false; };
  function setTool(t: Tool) {
    closeTips();
    if (t === 'espejo') { mirror(); return; }
    if (t === 'mover' && isBlank(layers[cur])) { toast('Esta capa no tiene nada para mover', 1800); return; }
    if (t !== tool) before = tool;
    if (t === tool && (t === 'regla' || t === 'sello')) openTips(t);
    tool = t;
    for (const [k, b] of toolBtn) b.classList.toggle('on', k === t);
    paper.dataset.t = t;
    el.classList.toggle('conmano', t === 'mano');
  }
  function mirror() {
    const l = layers[cur];
    if (!canDraw() || isBlank(l)) return;
    change(l, [0, 0, S, S], (c) => { const [cv, k] = canvas(); k.translate(S, 0); k.scale(-1, 1); k.drawImage(l.cv, 0, 0); c.globalCompositeOperation = 'copy'; c.drawImage(cv, 0, 0); });
  }
  /** Fills the area of similar color around a point (as the whole drawing looks), on the current layer. */
  function fill(px: number, py: number) {
    const x0 = Math.floor(px), y0 = Math.floor(py);
    if (x0 < 0 || y0 < 0 || x0 >= S || y0 >= S || !canDraw()) return;
    live = null; compose();
    const d = new Uint32Array(vc.getImageData(0, 0, S, S).data.buffer), start = d[y0 * S + x0];
    const same = (v: number) => { let t = 0; for (const s of [0, 8, 16]) { const e = ((v >> s) & 255) - ((start >> s) & 255); t += e * e; } return t <= 2600; };
    const mask = new Uint8Array(S * S), stack = [y0 * S + x0];
    let ax = S, ay = S, bx = 0, by = 0;
    while (stack.length) {
      const p = stack.pop()!;
      if (mask[p]) continue;
      const y = Math.floor(p / S);
      let a = p, b = p;
      while (a > y * S && !mask[a - 1] && same(d[a - 1])) a--;
      while (b < y * S + S - 1 && !mask[b + 1] && same(d[b + 1])) b++;
      mask.fill(1, a, b + 1);
      ax = Math.min(ax, a - y * S); bx = Math.max(bx, b - y * S); ay = Math.min(ay, y); by = Math.max(by, y);
      for (const q of [a - S, a + S]) {
        if (q < 0 || q >= S * S) continue;
        for (let k = q, open = false; k <= q + b - a; k++) { const ok = !mask[k] && same(d[k]); if (ok && !open) stack.push(k); open = ok; }
      }
    }
    // one more pixel around: under the soft edge of the lines, no white rim is left
    ax = Math.max(0, ax - 1); ay = Math.max(0, ay - 1); bx = Math.min(S - 1, bx + 1); by = Math.min(S - 1, by + 1);
    const w = bx - ax + 1, hh = by - ay + 1, img = new ImageData(w, hh), out = new Uint32Array(img.data.buffer), [r, g, b] = toRgb(hsv);
    const ink = ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0, on = (x: number, y: number) => x >= 0 && y >= 0 && x < S && y < S && mask[y * S + x];
    for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) {
      const X = x + ax, Y = y + ay;
      if (mask[Y * S + X] || on(X - 1, Y) || on(X + 1, Y) || on(X, Y - 1) || on(X, Y + 1)) out[y * w + x] = ink;
    }
    const [cv, c] = canvas(w, hh);
    c.putImageData(img, 0, 0);
    change(layers[cur], [ax, ay, bx + 1, by + 1], (k) => { k.globalAlpha = pref.opac; k.drawImage(cv, ax, ay); });
    useColor();
  }
  function pick(px: number, py: number) {
    compose();
    const [r, g, b] = vc.getImageData(clamp(Math.floor(px), 0, S - 1), clamp(Math.floor(py), 0, S - 1), 1, 1).data;
    setColor(toHsv('#' + [r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('')));
  }

  // ---------------- the stroke: points come in, go through the steadier, and are laid on `stroke`
  interface Drag { id: number; x: number; y: number; x0: number; y0: number; box: Rect; tx: number; ty: number; px: number; py: number; left: number; stampCv?: HTMLCanvasElement; w: number; pen: boolean; moved: boolean }
  let drag: Drag | null = null;
  const grow = (r: Rect, x: number, y: number, m: number) => { r[0] = Math.min(r[0], x - m); r[1] = Math.min(r[1], y - m); r[2] = Math.max(r[2], x + m); r[3] = Math.max(r[3], y + m); };
  const opacity = () => pref.opac * (tool === 'lapiz' && pref.brush === 'marcador' ? 0.55 : 1);
  /** Lays a piece of stroke from (x0, y0) to (x1, y1). */
  function lay(d: Drag, x0: number, y0: number, x1: number, y1: number, w: number) {
    const style = tool === 'goma' ? 'redondo' : pref.brush, ink = tool === 'goma' ? '#000000' : pref.color;
    grow(d.box, x0, y0, w / 2 + 2); grow(d.box, x1, y1, w / 2 + 2);
    if (style === 'redondo') {
      sc.strokeStyle = ink; sc.lineWidth = w; sc.lineCap = sc.lineJoin = 'round';
      sc.beginPath(); sc.moveTo(x0, y0); sc.lineTo(x1, y1 + (x0 === x1 && y0 === y1 ? 0.01 : 0)); sc.stroke();
      return;
    }
    const len = Math.hypot(x1 - x0, y1 - y0), gap = style === 'aire' ? Math.max(1, w * 0.1) : style === 'lapiz' ? Math.max(0.6, w * 0.16) : 0.7;
    sc.fillStyle = ink;
    for (let t = d.left; t <= len || (len === 0 && t === 0); t += gap) {
      const k = len ? t / len : 0, x = x0 + (x1 - x0) * k, y = y0 + (y1 - y0) * k;
      d.left = t + gap - len;
      if (style === 'marcador') { sc.fillRect(x - w * 0.5, y - w * 0.28, w, w * 0.56); }
      else if (style === 'pluma') { const a = w * 0.5; sc.beginPath(); sc.moveTo(x - a, y + a * 0.7); sc.lineTo(x - a + 1.6, y + a * 0.7 + 1.6); sc.lineTo(x + a, y - a * 0.7); sc.lineTo(x + a - 1.6, y - a * 0.7 - 1.6); sc.closePath(); sc.fill(); }
      else {
        d.stampCv ??= style === 'aire' ? soft(ink, w * 1.6) : grain(ink, w);
        const n = d.stampCv.width;
        if (style === 'lapiz') { sc.save(); sc.translate(x, y); sc.rotate(t * 2.399); sc.drawImage(d.stampCv, -n / 2, -n / 2); sc.restore(); }
        else { sc.drawImage(d.stampCv, x - n / 2, y - n / 2); grow(d.box, x, y, n / 2 + 1); }
      }
      if (!len) break;
    }
  }
  const applyStroke = (c: Ctx) => { c.globalAlpha = opacity(); if (tool === 'goma') c.globalCompositeOperation = 'destination-out'; c.drawImage(stroke, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; };
  /** The line, box or oval of the ruler; Shift: straight angles, square, round. */
  function drawShape(c: Ctx, d: Drag, even: boolean) {
    let dx = d.x - d.x0, dy = d.y - d.y0;
    if (even) {
      if (shape === 'linea') { const a = Math.round(Math.atan2(dy, dx) / (Math.PI / 12)) * (Math.PI / 12), n = Math.hypot(dx, dy); dx = Math.cos(a) * n; dy = Math.sin(a) * n; }
      else { const n = Math.max(Math.abs(dx), Math.abs(dy)); dx = Math.sign(dx || 1) * n; dy = Math.sign(dy || 1) * n; }
    }
    c.globalAlpha = pref.opac; c.strokeStyle = pref.color; c.lineWidth = pref.size; c.lineCap = c.lineJoin = 'round';
    c.beginPath();
    if (shape === 'linea') { c.moveTo(d.x0, d.y0); c.lineTo(d.x0 + dx, d.y0 + dy); }
    else if (shape === 'rect') c.rect(d.x0, d.y0, dx, dy);
    else c.ellipse(d.x0 + dx / 2, d.y0 + dy / 2, Math.abs(dx / 2), Math.abs(dy / 2), 0, 0, 7);
    c.stroke();
    d.box = [Math.min(d.x0, d.x0 + dx), Math.min(d.y0, d.y0 + dy), Math.max(d.x0, d.x0 + dx), Math.max(d.y0, d.y0 + dy)].map((v, i) => v + (i < 2 ? -1 : 1) * (pref.size + 2)) as Rect;
  }
  const stampR = () => Math.max(10, pref.size * 2.2);
  function drawStamp(c: Ctx, x: number, y: number) {
    const r = stampR();
    c.save(); c.globalAlpha = pref.opac; c.translate(x, y); c.scale(r, r); c.fillStyle = pref.color; c.fill(STAMPS[stamp][1], 'evenodd'); c.restore();
  }

  // ---------------- the pointer over the sheet (two fingers, or the hand: zoom, move and turn)
  const ZMIN = 0.3, ZMAX = 8, TURN_MIN = 0.14;
  /** turn: the sheet's angle (radians). */
  let turn = 0;
  const spin = (x: number, y: number, a: number): [number, number] => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  /** An angle between -180° and 180°; and one that stays straight when it almost is. */
  const half = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
  const straight = (a: number) => { const q = Math.round(a / (Math.PI / 2)) * (Math.PI / 2); return half(Math.abs(a - q) < 0.06 ? q : a); };
  function resetView() { zoom = 1; panX = panY = turn = 0; placePaper(); }
  let zoom = 1, panX = 0, panY = 0, side = 600, shift = false;
  const fingers = new Map<number, [number, number]>();
  let pinch: { d: number; a: number; x: number; y: number; z: number; px: number; py: number; r: number; turns: boolean } | null = null;
  /** The hand (or the space key): moves the sheet; with a0 (the right button, or Shift) turns it. */
  let grabbing: { x: number; y: number; px: number; py: number; a0?: number; r: number } | null = null;
  const middle = (): [number, number] => { const f = frameEl.getBoundingClientRect(); return [f.left + f.width / 2, f.top + f.height / 2]; };
  const toSheet = (e: { clientX: number; clientY: number }): [number, number] => { const [ox, oy] = middle(), [x, y] = spin(e.clientX - ox - panX, e.clientY - oy - panY, -turn), k = S / (side * zoom); return [x * k + S / 2, y * k + S / 2]; };
  function setZoom(z: number, cx?: number, cy?: number) {
    const f = frameEl.getBoundingClientRect(), x = (cx ?? f.left + f.width / 2) - f.left - f.width / 2, y = (cy ?? f.top + f.height / 2) - f.top - f.height / 2;
    z = clamp(z, ZMIN, ZMAX);
    // coming back out to 100%: the whole sheet, in its place
    if (!turn && zoom > 1 && z < 1.04) { if (z > 0.9 || zoom > 1.04) return resetView(); }
    panX = x - ((x - panX) * z) / zoom; panY = y - ((y - panY) * z) / zoom;
    zoom = z; placePaper();
  }
  function placePaper() {
    // a part of it always stays in sight
    const m = (side * zoom * (Math.abs(Math.cos(turn)) + Math.abs(Math.sin(turn)))) / 2 + side * 0.25;
    panX = clamp(panX, -m, m); panY = clamp(panY, -m, m);
    paper.style.transform = `translate(${panX}px, ${panY}px) rotate(${turn}rad) scale(${zoom})`;
    const deg = Math.round((turn * 180) / Math.PI);
    zoomLabel.textContent = `Zoom ${Math.round(zoom * 100)}%${deg ? ` · ${deg}°` : ''}`;
    zoomLabel.classList.toggle('cerca', zoom !== 1 || !!deg);
  }
  function down(e: PointerEvent) {
    if (hidden || closed) return;
    e.preventDefault();
    closeTips();
    if (small_ && open) { open = false; layout(); return; } // on a phone the panel covers the sheet: a touch puts it away
    (document.activeElement as HTMLElement | null)?.blur?.();
    frameEl.setPointerCapture(e.pointerId);
    if (e.pointerType === 'touch') {
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (fingers.size === 2) {
        if (drag && performance.now() - dragAt > 350 && drag.moved) return; // a second finger that touched by accident
        cancel();
        const [a, b] = [...fingers.values()];
        grabbing = null;
        pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, a: Math.atan2(b[1] - a[1], b[0] - a[0]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, z: zoom, px: panX, py: panY, r: turn, turns: false };
        return;
      }
      if (fingers.size > 2) return;
    }
    const hand = tool === 'mano' || spaceDown;
    if (e.button === 1 || (hand && (e.button === 0 || e.button === 2))) {
      const [ox, oy] = middle(), turns = e.button === 2 || (e.button === 0 && e.shiftKey);
      grabbing = { x: e.clientX, y: e.clientY, px: panX, py: panY, r: turn, ...(turns && { a0: Math.atan2(e.clientY - oy - panY, e.clientX - ox - panX) }) };
      paper.classList.add('agarra');
      return;
    }
    if (e.button || drag) return;
    const [x, y] = toSheet(e);
    if (tool === 'balde') return fill(x, y);
    if (tool === 'gotero') { pick(x, y); drag = newDrag(e, x, y); return; }
    if (!canDraw()) return;
    drag = newDrag(e, x, y); dragAt = performance.now();
    if (tool === 'lapiz' || tool === 'goma') {
      sc.clearRect(0, 0, S, S);
      live = applyStroke;
      lay(drag, x, y, x, y, drag.w);
    } else if (tool === 'regla') live = (c) => drawShape(c, drag!, shift);
    else if (tool === 'sello') live = (c) => drawStamp(c, drag!.x, drag!.y);
    else if (tool === 'mover') { const l = layers[cur], d = drag; live = (c) => { c.globalCompositeOperation = 'copy'; c.drawImage(l.cv, d.x - d.x0, d.y - d.y0); c.globalCompositeOperation = 'source-over'; }; }
    redraw();
  }
  let dragAt = 0, spaceDown = false;
  const widthOf = (e: PointerEvent) => pref.size * (e.pointerType === 'pen' && e.pressure > 0 ? 0.35 + e.pressure * 0.9 : 1);
  const newDrag = (e: PointerEvent, x: number, y: number): Drag => ({ id: e.pointerId, x, y, x0: x, y0: y, tx: x, ty: y, px: x, py: y, box: [S, S, 0, 0], left: 0, w: widthOf(e), pen: e.pointerType === 'pen', moved: false });
  function move(e: PointerEvent) {
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch && fingers.size >= 2) {
      const [a, b] = [...fingers.values()], [ox, oy] = middle();
      const z = clamp((pinch.z * Math.hypot(a[0] - b[0], a[1] - b[1])) / pinch.d, ZMIN, ZMAX), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      // it turns with the fingers, once they really turn (a plain zoom stays straight)
      const angle = Math.atan2(b[1] - a[1], b[0] - a[0]), da = half(angle - pinch.a);
      if (!pinch.turns && Math.abs(da) > TURN_MIN) { pinch.turns = true; pinch.a += Math.sign(da) * TURN_MIN; }
      if (pinch.turns) turn = straight(pinch.r + half(angle - pinch.a));
      // the point between the fingers stays between them
      const [qx, qy] = spin(pinch.x - ox - pinch.px, pinch.y - oy - pinch.py, turn - pinch.r);
      zoom = z;
      panX = mx - ox - (qx * z) / pinch.z; panY = my - oy - (qy * z) / pinch.z;
      placePaper();
      return;
    }
    if (grabbing) {
      if (grabbing.a0 !== undefined) { const [ox, oy] = middle(); turn = straight(grabbing.r + Math.atan2(e.clientY - oy - panY, e.clientX - ox - panX) - grabbing.a0); }
      else { panX = grabbing.px + e.clientX - grabbing.x; panY = grabbing.py + e.clientY - grabbing.y; }
      placePaper();
      return;
    }
    showCursor(e);
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    shift = e.shiftKey;
    if (tool === 'gotero') { const [x, y] = toSheet(e); pick(x, y); return; }
    const list = e.getCoalescedEvents?.() ?? [];
    for (const ev of list.length ? list : [e]) {
      const [x, y] = toSheet(ev);
      if (Math.hypot(x - d.x0, y - d.y0) > 3) d.moved = true;
      if (tool === 'lapiz' || tool === 'goma') { d.tx = x; d.ty = y; if (d.pen) d.w += (widthOf(ev) - d.w) * 0.4; follow(d, 1 - pref.stab * 0.9); }
      else { d.x = x; d.y = y; }
    }
    redraw();
  }
  /** The brush goes part of the way to the pointer (k: how much): that is what steadies it. A curve joins the pieces. */
  function follow(d: Drag, k: number) {
    const nx = d.x + (d.tx - d.x) * k, ny = d.y + (d.ty - d.y) * k;
    if (Math.hypot(nx - d.x, ny - d.y) < 0.4) return;
    const mx = (d.x + nx) / 2, my = (d.y + ny) / 2, n = clamp(Math.ceil(Math.hypot(mx - d.px, my - d.py) / 5), 1, 40);
    let ax = d.px, ay = d.py;
    for (let i = 1; i <= n; i++) {
      const t = i / n, q = 1 - t, x = q * q * d.px + 2 * q * t * d.x + t * t * mx, y = q * q * d.py + 2 * q * t * d.y + t * t * my;
      lay(d, ax, ay, x, y, d.w); ax = x; ay = y;
    }
    d.px = mx; d.py = my; d.x = nx; d.y = ny;
  }
  function up(e: PointerEvent) {
    fingers.delete(e.pointerId);
    if (pinch) { if (!fingers.size) pinch = null; return; }
    if (grabbing) { grabbing = null; paper.classList.remove('agarra'); return; }
    if (!drag || e.pointerId !== drag.id) return;
    if (e.type === 'pointercancel') return cancel();
    const d = drag, l = layers[cur];
    if (tool === 'gotero') { drag = null; useColor(); setTool(before === 'gotero' ? 'lapiz' : before); return; }
    if (tool === 'lapiz' || tool === 'goma') {
      // the brush catches up with the finger
      for (let i = 0; i < 40 && Math.hypot(d.tx - d.x, d.ty - d.y) > 1; i++) follow(d, 0.35);
      if (d.moved) lay(d, d.px, d.py, d.x, d.y, d.w);
      live = null; drag = null;
      change(l, d.box, applyStroke);
      if (tool === 'lapiz') useColor();
    } else if (tool === 'regla') {
      const even = shift;
      live = null; drag = null;
      const [cv, c] = canvas(); drawShape(c, d, even);
      if (d.moved) { change(l, d.box, (k) => k.drawImage(cv, 0, 0)); useColor(); }
    } else if (tool === 'sello') {
      const r = stampR() + 2;
      live = null; drag = null;
      change(l, [d.x - r, d.y - r, d.x + r, d.y + r], (c) => drawStamp(c, d.x, d.y)); useColor();
    } else if (tool === 'mover') {
      live = null; drag = null;
      const dx = Math.round(d.x - d.x0), dy = Math.round(d.y - d.y0);
      if (dx || dy) change(l, [0, 0, S, S], (c) => { const [cv, k] = canvas(); k.drawImage(l.cv, dx, dy); c.globalCompositeOperation = 'copy'; c.drawImage(cv, 0, 0); });
    }
    redraw();
  }
  function cancel() { drag = null; live = null; redraw(); }
  const cursor = h('div.dcursor.hidden', {});
  function showCursor(e: PointerEvent) {
    const show = e.pointerType !== 'touch' && !hidden && (tool === 'lapiz' || tool === 'goma' || tool === 'regla' || tool === 'sello');
    cursor.classList.toggle('hidden', !show);
    if (!show) return;
    const f = frameEl.getBoundingClientRect(), n = Math.max(3, ((tool === 'sello' ? stampR() * 2 : pref.size) / S) * side * zoom);
    cursor.style.width = cursor.style.height = `${n}px`;
    cursor.style.transform = `translate(${e.clientX - f.left - n / 2}px, ${e.clientY - f.top - n / 2}px)`;
  }

  // ---------------- the color part of the panel
  const swatch = h('span.dswatch', {}), hexIn = h('input.dhex', { maxlength: 7, spellcheck: false, title: 'Código del color' }) as HTMLInputElement;
  hexIn.onchange = () => { const v = hexIn.value.trim().toLowerCase().replace(/^#?/, '#'); if (/^#[0-9a-f]{6}$/.test(v)) setColor(toHsv(v)); else paintColor(); };
  const WHEEL = 200, [wheel, wc] = canvas(WHEEL * 2);
  wheel.className = 'dwheel';
  const R1 = WHEEL - 4, R0 = WHEEL * 0.79, SQ = R0 * 0.66;
  const [ring, rc] = canvas(WHEEL * 2);
  {
    const g = rc.createConicGradient(-Math.PI / 2, WHEEL, WHEEL);
    for (let i = 0; i <= 12; i++) g.addColorStop(i / 12, hexOf([(i * 30) % 360, 1, 1]));
    rc.fillStyle = g; rc.beginPath(); rc.arc(WHEEL, WHEEL, R1, 0, Math.PI * 2); rc.moveTo(WHEEL + R0, WHEEL); rc.arc(WHEEL, WHEEL, R0, 0, Math.PI * 2, true); rc.fill();
  }
  function paintWheel() {
    wc.clearRect(0, 0, WHEEL * 2, WHEEL * 2);
    wc.drawImage(ring, 0, 0);
    const x = WHEEL - SQ, n = SQ * 2;
    let g = wc.createLinearGradient(x, 0, x + n, 0);
    g.addColorStop(0, '#fff'); g.addColorStop(1, hexOf([hsv[0], 1, 1]));
    wc.fillStyle = g; wc.fillRect(x, x, n, n);
    g = wc.createLinearGradient(0, x, 0, x + n);
    g.addColorStop(0, '#0000'); g.addColorStop(1, '#000');
    wc.fillStyle = g; wc.fillRect(x, x, n, n);
    const dot = (a: number, b: number) => { wc.beginPath(); wc.arc(a, b, 11, 0, 7); wc.lineWidth = 7; wc.strokeStyle = '#000'; wc.stroke(); wc.lineWidth = 4; wc.strokeStyle = '#fff'; wc.stroke(); };
    const a = (hsv[0] - 90) * (Math.PI / 180), r = (R0 + R1) / 2;
    dot(WHEEL + Math.cos(a) * r, WHEEL + Math.sin(a) * r);
    dot(x + hsv[1] * n, x + (1 - hsv[2]) * n);
  }
  let part: 'ring' | 'sq' | null = null;
  const wheelAt = (e: PointerEvent) => {
    const r = wheel.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * WHEEL * 2 - WHEEL, y = ((e.clientY - r.top) / r.height) * WHEEL * 2 - WHEEL;
    if (e.type === 'pointerdown') part = Math.hypot(x, y) > (R0 + SQ) / 2 && Math.max(Math.abs(x), Math.abs(y)) > SQ ? 'ring' : 'sq';
    if (part === 'ring') setColor([(Math.atan2(y, x) * (180 / Math.PI) + 450) % 360, hsv[1] < 0.02 && hsv[2] < 0.02 ? 1 : hsv[1], hsv[2] < 0.02 ? 1 : hsv[2]]);
    else if (part === 'sq') setColor([hsv[0], clamp((x + SQ) / (SQ * 2), 0, 1), clamp(1 - (y + SQ) / (SQ * 2), 0, 1)]);
  };
  wheel.onpointerdown = (e) => { wheel.setPointerCapture(e.pointerId); wheelAt(e); };
  wheel.onpointermove = (e) => { if (part) wheelAt(e); };
  wheel.onpointerup = wheel.onpointercancel = () => (part = null);
  const light = h('input.dlight', { type: 'range', min: 0, max: 100, step: 1, title: 'Brillo' }) as HTMLInputElement;
  light.oninput = () => setColor([hsv[0], hsv[1], Number(light.value) / 100]);
  const chip = (c: string) => h('button.dchip' + (c === pref.color ? '.on' : ''), { style: `background:${c}`, title: c, onclick: () => setColor(toHsv(c)) });
  let mode: 'rueda' | 'basico' | 'pastel' | 'tonos' = 'rueda';
  const colorBody = h('div.dcolor', {}), modes = h('div.dmodes', {});
  function shades() {
    const [a, s] = hsv, k = s < 0.04;
    return Array.from({ length: 21 }, (_, i) => { const t = i / 20; return k ? hexOf([0, 0, 1 - t]) : i <= 10 ? hexOf([a, clamp(0.08 + (t * 2) * 0.92, 0, 1), 1]) : hexOf([a, 1, 1 - (t - 0.5) * 1.7]); });
  }
  let tones: string[] = [];
  function setMode(m: typeof mode) {
    mode = m;
    if (m === 'tonos') tones = shades();
    modes.replaceChildren(...([['rueda', 'Rueda'], ['basico', 'Básico'], ['pastel', 'Pastel'], ['tonos', 'Tonos']] as const).map(([k, t]) => h('button' + (k === m ? '.on' : ''), { onclick: () => setMode(k) }, t)));
    paintColor(true);
  }
  function paintColor(rebuild = false) {
    swatch.style.background = pref.color; openBtn.style.setProperty('--c', pref.color);
    if (document.activeElement !== hexIn) hexIn.value = pref.color;
    if (mode === 'rueda') {
      if (rebuild || !wheel.isConnected) colorBody.replaceChildren(h('div.drueda', {}, wheel, light));
      paintWheel();
      light.value = String(Math.round(hsv[2] * 100));
      light.style.setProperty('--c', hexOf([hsv[0], hsv[1], 1]));
    } else colorBody.replaceChildren(h('div.dchips', {}, ...(mode === 'basico' ? BASIC : mode === 'pastel' ? PASTEL : tones).map(chip)));
    paintSample();
  }
  const hist = h('div.dhist', {});
  const renderHist = () => hist.replaceChildren(...pref.hist.map(chip));

  // ---------------- the brush part
  const SAMPLE_W = 220, SAMPLE_H = 44;
  /** A wavy line made with a brush, for its button. */
  function sample(b: Brush, w: number, color: string): HTMLCanvasElement {
    const [cv, c] = canvas(SAMPLE_W, SAMPLE_H), was = pref.brush, wasColor = pref.color, wasTool = tool;
    sc.clearRect(0, 0, SAMPLE_W, SAMPLE_H);
    pref.brush = b; pref.color = color; tool = 'lapiz';
    const d: Drag = { id: 0, x: 0, y: 0, x0: 0, y0: 0, tx: 0, ty: 0, px: 0, py: 0, box: [0, 0, 0, 0], left: 0, w, pen: false, moved: true };
    const at = (t: number): [number, number] => [22 + t * (SAMPLE_W - 44), SAMPLE_H / 2 - Math.sin(t * Math.PI * 2) * 9];
    for (let i = 0; i < 60; i++) lay(d, ...at(i / 60), ...at((i + 1) / 60), w);
    c.globalAlpha = opacity(); c.drawImage(stroke, 0, 0);
    pref.brush = was; pref.color = wasColor; tool = wasTool;
    sc.clearRect(0, 0, SAMPLE_W, SAMPLE_H);
    return cv;
  }
  const styleBtn = h('button.destilo', { title: 'Cambiar de pincel', onclick: () => styles.classList.toggle('hidden') });
  const styles = h('div.destilos.hidden', {});
  function paintSample() {
    if (drag) return;
    styleBtn.replaceChildren(sample(pref.brush, clamp(pref.size * 0.5, 2, 20), pref.color === '#ffffff' ? '#dddddd' : pref.color), h('span', {}, BRUSHES[pref.brush], ' ▾'));
    styles.replaceChildren(...(Object.keys(BRUSHES) as Brush[]).map((b) => h('button' + (b === pref.brush ? '.on' : ''), { onclick: () => { pref.brush = b; savePref(); styles.classList.add('hidden'); if (tool !== 'lapiz') setTool('lapiz'); paintSample(); } }, sample(b, 9, '#26262e'), h('span', {}, BRUSHES[b]))));
  }
  /** A slider with its arrows. curve: finer at the small end. */
  function slider(label: string, cls: string, min: number, max: number, get: () => number, set: (v: number) => void, unit = '', pow = 1) {
    const val = h('b', {}), r = h('input', { type: 'range', min: 0, max: 1000, step: 1, 'aria-label': label }) as HTMLInputElement;
    const show = () => { val.textContent = `${get()}${unit}`; const k = Math.pow((get() - min) / (max - min), 1 / pow); r.value = String(Math.round(k * 1000)); r.style.setProperty('--p', `${k * 100}%`); };
    const go = (v: number) => { set(clamp(Math.round(v), min, max)); savePref(); show(); paintSample(); };
    r.oninput = () => go(min + Math.pow(Number(r.value) / 1000, pow) * (max - min));
    const arrow = (d: number) => {
      let t: ReturnType<typeof setTimeout> | undefined;
      const stop = () => clearTimeout(t);
      const run = (ms: number) => { go(get() + d); t = setTimeout(() => run(70), ms); };
      return h('button', { 'aria-label': d < 0 ? 'Menos' : 'Más', onpointerdown: (e: PointerEvent) => { if (!e.button) run(400); }, onpointerup: stop, onpointerleave: stop, onpointercancel: stop, onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') go(get() + d); } }, d < 0 ? '◀' : '▶');
    };
    show();
    return { el: h('div.dslider.' + cls, {}, h('div', {}, h('span', {}, label), val), h('div', {}, arrow(-1), r, arrow(1))), show };
  }
  const sizeS = slider('Tamaño del pincel', 'tam', 1, 150, () => pref.size, (v) => (pref.size = v), '', 2);
  const opacS = slider('Opacidad', 'opa', 1, 100, () => Math.round(pref.opac * 100), (v) => (pref.opac = v / 100), '%');
  const stabS = slider('Estabilizador', 'est', 0, 100, () => Math.round(pref.stab * 100), (v) => (pref.stab = v / 100), '%');
  const setSize = (v: number) => { pref.size = clamp(Math.round(v), 1, 150); savePref(); sizeS.show(); paintSample(); renderSizes(); };
  const sizes = h('div.dsizes', {});
  const renderSizes = () => sizes.replaceChildren(...[2, 4, 7, 11, 16, 24, 34, 48, 66, 90, 120, 150].map((n) => h('button' + (n === pref.size ? '.on' : ''), { title: `${n}`, onclick: () => setSize(n) }, h('i', { style: `width:${clamp(n * 0.42, 2, 40)}px;height:${clamp(n * 0.42, 2, 40)}px` }), h('span', {}, String(n)))));

  // ---------------- the layers' list (the one on top, first)
  const layerList = h('div.dcapas', {});
  function renderLayers() {
    layerList.replaceChildren(...layers.map((l, i) => {
      const [cv, c] = canvas(56);
      c.fillStyle = '#fff'; c.fillRect(0, 0, 56, 56); c.imageSmoothingQuality = 'high'; c.drawImage(l.cv, 0, 0, 56, 56);
      const row = h('div.dcapa' + (i === cur ? '.on' : '') + (l.ve ? '' : '.oculta'), {},
        h('span.dasa', { title: 'Arrastra para cambiar el orden' }, '⠿'),
        h('button.dojo', { title: l.ve ? 'Ocultar la capa' : 'Mostrar la capa', onclick: (e: Event) => { e.stopPropagation(); l.ve = !l.ve; changes++; redraw(true); renderLayers(); touched(); } }, svg(l.ve ? 'ojo' : 'noojo')),
        cv, h('span.dnom', {}, l.n),
        layers.length > 1 ? h('button.dquita', { title: 'Eliminar la capa', onclick: (e: Event) => { e.stopPropagation(); ask(`¿Eliminar «${l.n}»?`, () => removeLayer(layers.indexOf(l))); } }, '✕') : null);
      row.onclick = () => { if (i !== cur) { cur = i; redraw(true); renderLayers(); touched(); } };
      (row.firstChild as HTMLElement).onpointerdown = (e) => dragLayer(e, i, row);
      return row;
    }).reverse());
    addBtn.classList.toggle('apagado', layers.length >= MAX_LAYERS); dupBtn.classList.toggle('apagado', layers.length >= MAX_LAYERS); joinBtn.classList.toggle('apagado', cur === 0);
  }
  /** Changes the list of layers, so that it can be undone. */
  function relist(next: Layer[], at: number) {
    const was = layers, wasCur = cur;
    const set = (l: Layer[], c: number) => () => { layers = l; cur = c; };
    set(next, at)();
    push({ undo: set(was, wasCur), redo: set(next, at), px: 0 });
    redraw(true); renderLayers();
  }
  const noRoom = () => { if (layers.length < MAX_LAYERS) return false; toast(`Máximo ${MAX_LAYERS} capas: une o elimina una`, 2200); return true; };
  const addLayer = () => { if (!noRoom()) relist([...layers.slice(0, cur + 1), newLayer(), ...layers.slice(cur + 1)], cur + 1); };
  const dupLayer = () => { if (noRoom()) return; const l = newLayer(`${layers[cur].n.replace(/ copia$/, '')} copia`); l.c.drawImage(layers[cur].cv, 0, 0); relist([...layers.slice(0, cur + 1), l, ...layers.slice(cur + 1)], cur + 1); };
  const removeLayer = (i: number) => { if (layers.length > 1) relist(layers.filter((_, k) => k !== i), Math.max(0, cur - (i <= cur ? 1 : 0))); };
  const joinLayer = () => {
    if (!cur) { toast('No hay otra capa debajo', 1500); return; }
    const l = newLayer(layers[cur - 1].n);
    for (const k of [layers[cur - 1], layers[cur]]) if (k.ve) l.c.drawImage(k.cv, 0, 0);
    relist([...layers.slice(0, cur - 1), l, ...layers.slice(cur + 1)], cur - 1);
  };
  function dragLayer(e: PointerEvent, i: number, row: HTMLElement) {
    e.preventDefault(); e.stopPropagation();
    const y0 = e.clientY, hgt = row.offsetHeight + 4, asa = e.currentTarget as HTMLElement;
    asa.setPointerCapture(e.pointerId); row.classList.add('mueve');
    const steps = (y: number) => clamp(Math.round((y0 - y) / hgt), -i, layers.length - 1 - i);
    asa.onpointermove = (m) => { row.style.transform = `translateY(${m.clientY - y0}px)`; };
    asa.onpointerup = asa.onpointercancel = (u) => {
      const n = u.type === 'pointerup' ? steps(u.clientY) : 0;
      if (!n) { renderLayers(); return; }
      const next = layers.filter((_, k) => k !== i), who = layers[cur];
      next.splice(i + n, 0, layers[i]);
      relist(next, next.indexOf(who));
    };
  }
  const small = (icon: string, label: string, title: string, fn: () => void, cls: string) => h('button.' + cls, { title, onclick: fn }, svg(icon), h('span', {}, label));
  const addBtn = small('mas', 'Nueva capa', 'Nueva capa', addLayer, 'dnueva'), dupBtn = small('doble', 'Duplicar', 'Duplicar la capa', dupLayer, 'ddup'), joinBtn = small('unir', 'Unir', 'Unir con la capa de abajo', joinLayer, 'dunir');

  // ---------------- the panel, with its two tabs
  const tabs = h('div.dtabs', {}), tabBody = h('div.dtab', {});
  let tab: 'color' | 'tam' = 'color';
  function setTab(t: typeof tab) {
    tab = t;
    tabs.replaceChildren(h('button.tcolor' + (t === 'color' ? '.on' : ''), { onclick: () => setTab('color') }, 'Color'), h('button.ttam' + (t === 'tam' ? '.on' : ''), { onclick: () => setTab('tam') }, 'Tamaño'));
    tabBody.replaceChildren(...(t === 'color' ? [colorBody, h('div.dcode', {}, swatch, hexIn), modes] : [sizes]));
    if (t === 'tam') renderSizes();
  }
  const panel = h('div.dpanel', {},
    h('div.dcaja.dcaja1', {}, tabs, tabBody,
      h('div.dline', {}, h('span', {}, 'Estilo'), h('div.destwrap', {}, styleBtn, styles)),
      sizeS.el, opacS.el, stabS.el,
      h('div.dhlabel', {}, 'Historial de colores'), hist),
    h('div.dcaja.dcaja2', {}, layerList, h('div.dcbtns', {}, addBtn, dupBtn, joinBtn)));
  let open = true;
  const foldBtn = h('button.dfold', { onclick: () => { open = !open; layout(); } });
  /** On a small screen: the color button of the tools opens the panel. */
  const openBtn = h('button.dtool.dopen', { title: 'Colores, pinceles y capas', onclick: () => { open = !open; layout(); } }, h('span', {}, 'Panel'));

  // ---------------- the bar of tools
  const TOOLS: [Tool, string][] = [['lapiz', 'Pincel'], ['goma', 'Borrador'], ['balde', 'Rellenar'], ['regla', 'Líneas y formas'], ['gotero', 'Tomar un color'], ['espejo', 'Voltear la capa'], ['mover', 'Mover la capa'], ['sello', 'Sellos'], ['mano', 'Mano: mover, girar y alejar la hoja']];
  const toolBtn = new Map<Tool, HTMLElement>(TOOLS.map(([t, name], i) => [t, h('button.dtool.dt-' + t, { title: `${name} (${i + 1})`, onclick: () => setTool(t) }, svg(t), h('b', {}, String(i + 1)))]));
  const centerBtn = h('button.dtool.dcentro', { title: 'Centrar la hoja (derecha y al 100%)', onclick: resetView }, svg('centro'));
  const bar = h('div.dbar', {}, openBtn, centerBtn, ...toolBtn.values());
  /** With the hand: turning and zooming with buttons too. */
  const turnBy = (deg: number) => { const a = (deg * Math.PI) / 180; [panX, panY] = spin(panX, panY, a); turn = straight(turn + a); placePaper(); };
  const hb = (ic: string, title: string, fn: () => void) => h('button', { title, 'aria-label': title, onclick: fn }, svg(ic));
  const handBar = h('div.dmano', {}, h('div', {}, hb('giraizq', 'Girar a la izquierda', () => turnBy(-15)), hb('girader', 'Girar a la derecha', () => turnBy(15)), hb('menos', 'Alejar', () => setZoom(zoom / 1.25)), hb('mas', 'Acercar', () => setZoom(zoom * 1.25))),
    h('span', {}, 'Arrastra: mover · Clic derecho o Shift: girar · Rueda: zoom'));
  let tips: HTMLElement | null = null;
  const closeTips = () => { tips?.remove(); tips = null; };
  /** The choices of the ruler (shapes) and of the stamps, over their button. */
  function openTips(t: 'regla' | 'sello') {
    closeTips();
    const icon = (path: Path2D, fill: boolean) => { const [cv, c] = canvas(40); c.translate(20, 20); c.scale(14, 14); c.lineWidth = 0.2; c.fillStyle = c.strokeStyle = '#fff'; if (fill) c.fill(path, 'evenodd'); else c.stroke(path); return cv; };
    const items: [string, HTMLCanvasElement, boolean, () => void][] = t === 'sello'
      ? STAMPS.map(([n, p], i) => [n, icon(p, true), i === stamp, () => (stamp = i)])
      : ([['linea', 'Línea', 'M-.9 .9 .9-.9'], ['rect', 'Rectángulo', 'M-.9-.7H.9V.7H-.9z'], ['elipse', 'Óvalo', 'M-1 0a1 .75 0 1 0 2 0 1 .75 0 1 0-2 0z']] as const).map(([k, n, p]) => [n, icon(new Path2D(p), false), k === shape, () => (shape = k)]);
    tips = h('div.dtips.' + t, {}, ...items.map(([n, cv, on, fn]) => h('button' + (on ? '.on' : ''), { title: n, onclick: () => { fn(); closeTips(); } }, cv)));
    el.append(tips);
    const b = toolBtn.get(t)!.getBoundingClientRect(), r = el.getBoundingClientRect(), n = tips.getBoundingClientRect(), sideways = bar.classList.contains('lado');
    tips.style.left = `${sideways ? b.left - r.left - n.width - 8 : clamp(b.left - r.left + b.width / 2 - n.width / 2, 6, r.width - n.width - 6)}px`;
    tips.style.top = `${sideways ? clamp(b.top - r.top, 6, r.height - n.height - 6) : b.top - r.top - n.height - 8}px`;
  }

  // ---------------- the top buttons
  const btn = (cls: string, icon: string, title: string, fn: () => void, label?: string) => h('button.db.' + cls, { title, onclick: (e: Event) => { (e.currentTarget as HTMLElement).blur(); fn(); } }, svg(icon), label ? h('span', {}, label) : null);
  const undoBtn = btn('dundo', 'atras', 'Deshacer (Ctrl+Z)', undo), redoBtn = btn('dredo', 'adelante', 'Rehacer (Ctrl+Y)', redo);
  const clearBtn = btn('dtrash', 'basura', 'Borrar todo el dibujo', () => { if (isBlank()) return; ask('¿Borrar todo el dibujo? (puedes deshacerlo)', () => relist([newLayer('Capa 1')], 0)); });
  const hideBtn = btn('dhide', 'baja', 'Baja la hoja para ver el juego', () => setHidden(!hidden), 'Ocultar hoja');
  const draftBtn = btn('ddraft', 'libreta', 'Guardar para seguir después', () => void saveDraft(), 'Guardar borrador');
  const okBtn = btn('dok', 'check', 'Terminar el dibujo', () => finish());
  const exitBtn = h('button.db.dexit', { title: 'Salir', onclick: () => leave() }, '✕');
  const zoomLabel = h('button.dzoom', { title: 'Volver a 100%', onclick: () => centerBtn.click() });
  const paintButtons = () => { undoBtn.classList.toggle('apagado', !done.length); redoBtn.classList.toggle('apagado', !undone.length); };

  const paper = h('div.dpaper', {}, view);
  const frameEl = h('div.dframe', { oncontextmenu: (e: Event) => e.preventDefault() }, paper, cursor);
  frameEl.onpointerdown = down; frameEl.onpointermove = move; frameEl.onpointerup = frameEl.onpointercancel = up;
  frameEl.onpointerleave = () => cursor.classList.add('hidden');
  frameEl.addEventListener('wheel', (ev) => { const e = ev as WheelEvent; if (hidden) return; e.preventDefault(); setZoom(zoom * Math.pow(1.0016, -e.deltaY), e.clientX, e.clientY); }, { passive: false });
  const tl = h('div.dtl', {}, clearBtn, undoBtn, redoBtn), tm = h('div.dtm', {}, hideBtn), tr = h('div.dtr', {}, draftBtn, okBtn, exitBtn);
  const el = h('div.dib', {}, h('div.dback', { onclick: () => { if (small_ && open) { open = false; layout(); } } }), h('div.dholder', {}, frameEl), handBar, panel, foldBtn, bar, tl, zoomLabel, tr, tm);

  // ---------------- where everything goes: the chat's column (left) stays free, also its bar
  let small_ = false;
  const chatEl = host.querySelector('.chatpanel');
  const chatSeen = new MutationObserver(() => { if (small_ && !drag) layout(); });
  if (chatEl) chatSeen.observe(chatEl, { attributes: true, attributeFilter: ['class'] });
  function layout() {
    const W = innerWidth, H = innerHeight, wasSmall = small_;
    const phone = W < 820 || H < 520, wide = W > H;
    small_ = phone;
    if (phone && !wasSmall) open = false;
    el.classList.toggle('movil', phone); el.classList.toggle('apaisado', phone && wide); el.classList.toggle('abierto', open);
    bar.classList.toggle('lado', phone && wide);
    foldBtn.textContent = open ? '◀' : '▶';
    foldBtn.title = open ? 'Contraer las herramientas' : 'Mostrar las herramientas';
    let x: number, y: number, topY = 0, chat: [x: number, w: number, bottom: number, h: number], log = 0;
    if (!phone) {
      const left = 58 + (open ? 282 : 22), top = 62, bottom = 82;
      side = Math.floor(Math.min(W - left - 14, H - top - bottom));
      const rest = W - left - side;
      // room on the right: the chat goes there, beside the sheet
      const beside = rest >= 290;
      x = beside ? left + Math.min(16, rest) : left + (rest - 14) / 2; y = top;
      const cx = beside ? x + side + 14 : x + 8, cw = beside ? W - cx - 10 : Math.min(420, side - 16);
      chat = [cx, Math.min(cw, 460), beside ? 10 : H - y - side + 8, beside ? Math.min(H - 140, 440) : Math.min(side * 0.5, 320)];
    } else if (wide) {
      const right = 100, top = 46;
      side = Math.floor(Math.min(H - top - 6, W - 52 - right));
      x = 52 + (W - 52 - right - side) / 2; y = top;
      chat = [52, Math.min(430, W - 52 - right - 6), 6, H - top - 60];
    } else {
      side = Math.floor(Math.min(W - 12, H - 52 - 100 - 100));
      // everything in the middle of the screen (above the chat's buttons); with the chat's log open, up, to leave it room
      const used = 52 + side + 104, free = H - used;
      topY = chatEl && !chatEl.classList.contains('hidden') ? 0 : Math.max(0, Math.floor(Math.min(free / 2, free - 92)));
      x = (W - side) / 2; y = 52 + topY;
      // the log goes under the tools; on a short phone, where it doesn't fit, over the sheet: never over the tools
      const room = H - (y + side + 110) - 62;
      chat = [52, W - 58, 6, room >= 130 ? Math.min(room, 330) : Math.min(side - 20, 240)];
      if (room < 130) log = H - y - side + 6;
    }
    const st = el.style;
    st.setProperty('--ty', `${topY}px`);
    st.setProperty('--hx', `${x}px`); st.setProperty('--hy', `${y}px`); st.setProperty('--hs', `${side}px`);
    st.setProperty('--baja', `${H - y - (phone ? 30 : 34)}px`);
    host.style.setProperty('--chx', `${chat[0]}`); host.style.setProperty('--chw', `${chat[1]}`); host.style.setProperty('--chb', `${chat[2]}`); host.style.setProperty('--chh', `${chat[3]}`); host.style.setProperty('--chl', `${log || chat[2] + 52}`);
    placePaper(); closeTips();
  }

  // ---------------- lowering the sheet
  let hidden = false, closed = false;
  const state = () => api.onState({ hoja: !blank, oculta: hidden });
  function setHidden(on: boolean) {
    cancel(); closeTips();
    hidden = on;
    el.classList.toggle('oculta', on);
    host.classList.toggle('mirando', on);
    hideBtn.replaceChildren(svg(on ? 'sube' : 'baja'), h('span', {}, on ? 'Seguir dibujando' : 'Ocultar hoja'));
    hideBtn.title = on ? 'Sube la hoja' : 'Baja la hoja para ver el juego';
    resetView();
    state();
  }

  // ---------------- saving
  let saving = false;
  async function save(what: Parameters<TableApi['save']>[0]): Promise<string | null> {
    if (saving) return null;
    saving = true; el.classList.add('guardando');
    const r = await api.save(what).catch(() => ({ error: 'No se pudo guardar el dibujo. Revisa tu conexión y prueba otra vez.' }));
    saving = false; el.classList.remove('guardando');
    if ('id' in r) { savedAt = changes; return r.id; }
    toast(r.error, 4000);
    if ('lleno' in r && r.lleno) api.openBag();
    return null;
  }
  async function saveDraft() {
    if (isBlank()) { toast('Tu hoja está en blanco', 1800); return; }
    if (await save({ borrador: true, titulo: from?.t ?? '', capas: exportLayers() })) { toast('Borrador guardado en tu mochila', 2500); close(); }
  }
  /** The finished drawing, flat on white. */
  function flat(): string {
    live = null; cached = false; compose();
    let q = 0.92, out = view.toDataURL('image/webp', q);
    if (!out.startsWith('data:image/webp')) out = view.toDataURL('image/jpeg', q); // Safari
    while (out.length > 1_300_000 && q > 0.4) { q -= 0.12; out = view.toDataURL(out.slice(5, out.indexOf(';')), q); }
    return out;
  }
  /** ✓: its name, then where it goes. */
  function finish() {
    if (isBlank()) { toast('Tu hoja está en blanco', 1800); return; }
    const name = h('input', { maxlength: TITLE_MAX, placeholder: 'Mi dibujo', value: from?.t && from.t !== 'Borrador' ? from.t : '' }) as HTMLInputElement;
    modal((shut) => {
      const next = () => { shut(); where(name.value.trim()); };
      name.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') next(); if (e.key === 'Escape') shut(); };
      return h('div.modal.dname', {}, h('h2', {}, 'Nombra tu dibujo'), name, h('div.small', {}, 'Cuando lo termines ya no podrás editarlo.'),
        h('div.askbtns', {}, h('button.btn.ghost', { onclick: shut }, 'Seguir dibujando'), h('button.btn.green', { onclick: next }, 'Siguiente')));
    });
    name.focus();
  }
  function where(titulo: string) {
    modal((shut) => {
      const go = async (place: boolean) => {
        shut();
        const id = await save({ borrador: false, titulo, img: flat() });
        if (!id) return;
        if (!place) toast('Dibujo guardado en tu mochila', 2500);
        close(place ? { id, t: titulo || 'Sin título' } : undefined);
      };
      return h('div.modal.dname', {}, h('h2', {}, '¿Dónde lo dejas?'), h('div.small', {}, 'En el mundo, los demás podrán ver tu dibujo en un caballete.'),
        h('button.btn.green', { onclick: () => void go(false) }, 'Guardar en la mochila'),
        h('button.btn.dmundo', { onclick: () => void go(true) }, 'Colocar en el mundo'),
        h('button.btn.ghost', { onclick: shut }, 'Seguir dibujando'));
    });
  }
  /** ✕: with something new drawn, asks what to do with it. */
  function leave() {
    if (saving) return;
    if (changes === savedAt || isBlank()) return close();
    modal((shut) => h('div.modal.dname', {}, h('h2', {}, '¿Salir sin terminar?'), h('div.small', {}, 'Si guardas un borrador puedes seguir después.'),
      h('button.btn.green', { onclick: () => { shut(); void saveDraft(); } }, 'Guardar borrador y salir'),
      h('button.btn.red', { onclick: () => { shut(); close(); } }, 'Descartar el dibujo'),
      h('button.btn.ghost', { onclick: shut }, 'Seguir dibujando')));
  }
  function close(place?: { id: string; t: string }) { stop(); void forgetRescue(); api.onClose(place); }
  /** Takes the table away (the game closed: the rescue copy stays). */
  function stop() {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(raf); clearTimeout(checkTimer); clearTimeout(rescueTimer);
    chatSeen.disconnect();
    host.removeEventListener('click', onChat, true);
    removeEventListener('resize', layout); removeEventListener('keydown', onKey, true); removeEventListener('keyup', onKey, true);
    host.classList.remove('dibujando', 'mirando');
    el.remove();
  }

  /** On a phone the panel and the chat share the room: opening the chat puts the panel away. */
  const onChat = (e: Event) => { if (small_ && open && (e.target as Element).closest('.chatbtn, .logbtn')) { open = false; layout(); } };
  const onKey = (e: KeyboardEvent) => {
    const a = document.activeElement;
    if ((a instanceof HTMLInputElement && a.type !== 'range') || a instanceof HTMLTextAreaElement || document.querySelector('.modal-bg')) return;
    shift = e.shiftKey;
    if (e.key === ' ') { spaceDown = e.type === 'keydown' && !hidden; if (!hidden) e.preventDefault(); return; }
    if (e.type !== 'keydown' || hidden) return;
    const k = e.key.toLowerCase();
    if (e.ctrlKey || e.metaKey) {
      if (k === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); } else if (k === 'y') { e.preventDefault(); redo(); }
      return;
    }
    if (/^[1-9]$/.test(k)) setTool(TOOLS[Number(k) - 1][0]);
    else if (k === '[') setSize(pref.size - (pref.size > 20 ? 4 : 1));
    else if (k === ']') setSize(pref.size + (pref.size >= 20 ? 4 : 1));
  };
  addEventListener('keydown', onKey, true); addEventListener('keyup', onKey, true);
  addEventListener('resize', layout);
  host.addEventListener('click', onChat, true);

  let raf = 0;
  const loop = () => {
    // a steadied brush keeps coming to a finger that stopped
    if (drag && (tool === 'lapiz' || tool === 'goma') && pref.stab > 0.05 && Math.hypot(drag.tx - drag.x, drag.ty - drag.y) > 1) { follow(drag, (1 - pref.stab * 0.9) * 0.5); redraw(); }
    if (dirtyView && !closed) { dirtyView = false; compose(); }
    raf = requestAnimationFrame(loop);
  };
  host.append(el);
  host.classList.add('dibujando');
  setTab('color'); setMode('rueda'); renderHist(); renderLayers(); layout(); setTool('lapiz'); paintButtons(); touched();
  blank = isBlank();
  el.classList.add('sube');
  setTimeout(() => el.classList.remove('sube'), 500);
  state();
  loop();
  // thumbnails of the layers follow the drawing, now and then
  let seen = changes;
  const thumbs = setInterval(() => { if (closed) return clearInterval(thumbs); if (seen !== changes && !drag && !layerList.querySelector('.mueve') && (open || !small_)) { seen = changes; renderLayers(); } }, 700);

  return { stop, close, isHidden: () => hidden, layout };
}
export type Table = Awaited<ReturnType<typeof openTable>>;
