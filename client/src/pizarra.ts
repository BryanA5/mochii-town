/**
 * The shared blackboard: how chalk looks, the boards of the map (their writing is asked for when it changes) and the window
 * to write on one. The strokes are kept as lines, each with whose it is: someone you blocked or hid is simply not in yours.
 */
import eraserUrl from '../../assets/sprites/escuela/borrador.png?url';
import { ask, h, ownPresses, toast } from './dom.ts';
import { loopSchool, playSchool } from './escuela-sonidos.ts';
import { BOARD_H, BOARD_W, CHALKS, CHALK_SIZES, ERASER_SIZE, type BoardData, type Stroke } from '../../shared/src/escuela.ts';

type Ctx = CanvasRenderingContext2D;
const canvas = (w: number, hh: number): [HTMLCanvasElement, Ctx] => { const cv = document.createElement('canvas'); cv.width = w; cv.height = hh; return [cv, cv.getContext('2d')!]; };

// ---------------- chalk: a line full of little holes, always in the same places (the board's own grain)
let grain: CanvasPattern | null = null;
function grainOf(c: Ctx): CanvasPattern {
  if (grain) return grain;
  const N = 256, [cv, k] = canvas(N, N), im = k.createImageData(N, N);
  let r = 20261231;
  const rnd = () => (r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  // coarse spots with fine dust over them
  const spots = Array.from({ length: 64 * 64 }, rnd);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const s = spots[(y >> 2) * 64 + (x >> 2)], d = rnd();
    im.data[(y * N + x) * 4 + 3] = d < 0.2 + s * 0.24 ? 150 + rnd() * 105 : d < 0.62 ? s * 95 : 0;
  }
  k.putImageData(im, 0, 0);
  return (grain = c.createPattern(cv, 'repeat')!);
}
const [tmp, tc] = canvas(BOARD_W, BOARD_H);
function path(c: Ctx, p: number[]) {
  c.beginPath();
  c.moveTo(p[0], p[1]);
  if (p.length === 2) { c.lineTo(p[0] + 0.01, p[1]); return; }
  for (let i = 2; i + 3 < p.length; i += 2) c.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2);
  c.lineTo(p[p.length - 2], p[p.length - 1]);
}
/** Lays one stroke on a canvas of BOARD_W × BOARD_H. */
export function drawStroke(c: Ctx, s: Stroke) {
  if (s.b) {
    c.save();
    c.globalCompositeOperation = 'destination-out'; c.globalAlpha = 0.97; // a trace of dust stays
    c.lineCap = c.lineJoin = 'round'; c.lineWidth = ERASER_SIZE;
    path(c, s.p); c.stroke();
    c.restore();
    return;
  }
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < s.p.length; i += 2) { x0 = Math.min(x0, s.p[i]); x1 = Math.max(x1, s.p[i]); y0 = Math.min(y0, s.p[i + 1]); y1 = Math.max(y1, s.p[i + 1]); }
  x0 = Math.max(0, Math.floor(x0 - s.w)); y0 = Math.max(0, Math.floor(y0 - s.w)); x1 = Math.min(BOARD_W, Math.ceil(x1 + s.w)); y1 = Math.min(BOARD_H, Math.ceil(y1 + s.w));
  const w = x1 - x0, hh = y1 - y0;
  if (w <= 0 || hh <= 0) return;
  tc.globalCompositeOperation = 'source-over';
  tc.clearRect(x0, y0, w, hh);
  tc.strokeStyle = CHALKS[s.c] ?? CHALKS[0]; tc.lineCap = tc.lineJoin = 'round';
  path(tc, s.p);
  tc.globalAlpha = 0.5; tc.lineWidth = s.w; tc.stroke();
  tc.globalAlpha = 1; tc.lineWidth = s.w * 0.72; tc.stroke();
  tc.globalCompositeOperation = 'destination-out'; tc.fillStyle = grainOf(tc);
  tc.fillRect(x0, y0, w, hh);
  c.drawImage(tmp, x0, y0, w, hh, x0, y0, w, hh);
}

// ---------------- the boards of the map
/** writers: who wrote what is on it. */
interface Known { v: string; data: BoardData | null; cv: HTMLCanvasElement; c: Ctx; small: HTMLCanvasElement; loading: boolean; blank: boolean }
export interface BoardsApi {
  http: string; key: () => string; mapa: () => string;
  /** Writers you asked not to see (their public key). */
  hides: (k: string) => boolean;
  /** Asked not to see what this one writes. */
  hide: (who: { n: string; k: string }) => void;
  host: () => HTMLElement;
  /** Is the player near enough to write on it? */
  near: (i: number) => boolean;
}
export function boardsUI(api: BoardsApi) {
  let known = new Map<number, Known>();
  let win: ReturnType<typeof openWindow> | null = null;
  const url = (i: number) => `${api.http}/pizarra/${api.mapa()}/${i}`;
  /** (Re)draws a board from its strokes. */
  function paint(b: Known) {
    b.c.clearRect(0, 0, BOARD_W, BOARD_H);
    const d = b.data, off = new Set((d?.autores ?? []).flatMap((a, k) => (!a.yo && api.hides(a.k) ? [k] : [])));
    let n = 0;
    for (const s of d?.trazos ?? []) if (!off.has(s.a)) { drawStroke(b.c, s); n++; }
    b.blank = !n;
    shrink(b);
  }
  /** What is seen on the map: in two steps, so that the thin lines are not lost. */
  function shrink(b: Known) {
    const [half, hc] = canvas(BOARD_W / 2, BOARD_H / 2), s = b.small.getContext('2d')!;
    hc.imageSmoothingQuality = 'high'; hc.drawImage(b.cv, 0, 0, half.width, half.height);
    s.clearRect(0, 0, b.small.width, b.small.height); s.imageSmoothingQuality = 'high';
    s.drawImage(half, 0, 0, b.small.width, b.small.height); s.globalAlpha = 0.6; s.drawImage(half, 0, 0, b.small.width, b.small.height); s.globalAlpha = 1;
  }
  async function load(i: number, v: string) {
    let b = known.get(i);
    if (!b) { const [cv, c] = canvas(BOARD_W, BOARD_H); known.set(i, (b = { v: '', data: null, cv, c, small: canvas(BOARD_W / 4, BOARD_H / 4)[0], loading: false, blank: true })); }
    if (b.v === v && b.data) return;
    b.v = v;
    if (b.loading) return; // it asks again when it is done
    b.loading = true;
    const mine = known;
    try {
      const d = await fetch(url(i), { headers: { 'x-llave': api.key() } }).then((r) => (r.ok ? (r.json() as Promise<BoardData>) : null), () => null);
      if (known !== mine) return;
      if (d) { b.data = d; paint(b); win?.changed(i); }
    } finally {
      b.loading = false;
      if (known === mine && b.data && b.v !== b.data.v) setTimeout(() => { if (known === mine) { const want = b!.v; b!.v = ''; void load(i, want); } }, 400);
    }
  }

  function openWindow(i: number, edit: boolean) {
    const b = known.get(i);
    if (!b) return null;
    /** What you wrote since you opened it (nobody else sees it until you are done). */
    const mine: Stroke[] = [], undone: Stroke[] = [];
    let live: Stroke | null = null, chalk = 0, size = 1, tool: 'tiza' | 'borrador' = 'tiza', sending = false, closed = false;
    try { const p = JSON.parse(localStorage.getItem('ht.tiza') ?? '{}'); if (CHALKS[p.c]) chalk = p.c; if (CHALK_SIZES[p.s]) size = p.s; } catch { /* the first time */ }
    const [view, vc] = canvas(BOARD_W, BOARD_H), [done, dc] = canvas(BOARD_W, BOARD_H);
    view.className = 'pzlienzo';
    const show = () => { vc.globalCompositeOperation = 'copy'; vc.drawImage(done, 0, 0); vc.globalCompositeOperation = 'source-over'; if (live) drawStroke(vc, live); };
    /** Everything again: the board as it is now, and yours on top. */
    const redo = () => { dc.globalCompositeOperation = 'copy'; dc.drawImage(b.cv, 0, 0); dc.globalCompositeOperation = 'source-over'; for (const s of mine) drawStroke(dc, s); show(); };

    // ---------------- zoom (two fingers or the wheel): to write small on a phone
    let zoom = 1, px = 0, py = 0;
    const inner = h('div.pzhoja', {}, view), board = h('div.pzverde', {}, inner);
    function place() {
      zoom = Math.max(1, Math.min(6, zoom));
      const W = board.clientWidth, H = board.clientHeight, mx = (W * (zoom - 1)) / 2, my = (H * (zoom - 1)) / 2;
      px = Math.max(-mx, Math.min(mx, px)); py = Math.max(-my, Math.min(my, py));
      inner.style.transform = `translate(${px}px, ${py}px) scale(${zoom})`;
    }
    /** From the screen to the board's px (whatever the page's own zoom is). */
    const at = (x: number, y: number): [number, number] => { const r = view.getBoundingClientRect(); return [((x - r.left) / r.width) * BOARD_W, ((y - r.top) / r.height) * BOARD_H]; };
    const css = () => board.getBoundingClientRect().width / board.clientWidth; // the page's zoom
    board.onwheel = (e) => {
      e.preventDefault();
      const r = board.getBoundingClientRect(), k = css(), x = (e.clientX - r.left - r.width / 2) / k, y = (e.clientY - r.top - r.height / 2) / k, z = Math.max(1, Math.min(6, zoom * (e.deltaY < 0 ? 1.2 : 1 / 1.2)));
      px = x - ((x - px) * z) / zoom; py = y - ((y - py) * z) / zoom; zoom = z; place();
    };
    const fingers = new Map<number, [number, number]>();
    let pinch: { d: number; x: number; y: number; z: number; px: number; py: number } | null = null;

    // ---------------- writing
    let hush: (() => void) | null = null, hushTimer: ReturnType<typeof setTimeout> | undefined;
    const rub = () => { clearTimeout(hushTimer); hush ??= loopSchool(live?.b ? 'borrador-pasar' : 'tiza-escribir', 0.6); hushTimer = setTimeout(() => { hush?.(); hush = null; }, 140); };
    function begin(x: number, y: number, eraser: boolean) { live = eraser ? { b: 1, c: 0, w: ERASER_SIZE, p: [x, y] } : { c: chalk, w: CHALK_SIZES[size], p: [x, y] }; live.p = live.p.map(Math.round); show(); }
    function go(x: number, y: number) {
      if (!live) return;
      const p = live.p, X = Math.round(x), Y = Math.round(y), step = live.b ? 9 : 3 / Math.sqrt(zoom);
      if (Math.hypot(X - p[p.length - 2], Y - p[p.length - 1]) < step) return;
      p.push(X, Y); rub();
      if (p.length >= 1600) { end(); begin(X, Y, tool === 'borrador' || carrying); } else show();
    }
    function end() {
      if (!live) return;
      mine.push(live); undone.length = 0; drawStroke(dc, live); live = null; show(); buttons();
    }
    if (edit) {
      board.onpointerdown = (e) => {
        if (e.button) return;
        e.preventDefault();
        board.setPointerCapture(e.pointerId);
        if (e.pointerType === 'touch') {
          fingers.set(e.pointerId, [e.clientX, e.clientY]);
          if (fingers.size === 2) { live = null; show(); const [a, c] = [...fingers.values()]; pinch = { d: Math.hypot(a[0] - c[0], a[1] - c[1]) || 1, x: (a[0] + c[0]) / 2, y: (a[1] + c[1]) / 2, z: zoom, px, py }; return; }
          if (fingers.size > 2) return;
        }
        begin(...at(e.clientX, e.clientY), tool === 'borrador');
        ghostAt(e);
      };
      board.onpointermove = (e) => {
        if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [e.clientX, e.clientY]);
        if (pinch && fingers.size >= 2) {
          const [a, c] = [...fingers.values()], r = board.getBoundingClientRect(), k = css(), cx = (pinch.x - r.left - r.width / 2) / k, cy = (pinch.y - r.top - r.height / 2) / k;
          zoom = Math.max(1, Math.min(6, (pinch.z * Math.hypot(a[0] - c[0], a[1] - c[1])) / pinch.d));
          px = cx - ((cx - pinch.px) * zoom) / pinch.z + ((a[0] + c[0]) / 2 - pinch.x) / k; py = cy - ((cy - pinch.py) * zoom) / pinch.z + ((a[1] + c[1]) / 2 - pinch.y) / k;
          place(); return;
        }
        ghostAt(e);
        for (const q of e.getCoalescedEvents?.() ?? [e]) go(...at(q.clientX, q.clientY));
      };
      board.onpointerup = board.onpointercancel = (e) => {
        fingers.delete(e.pointerId);
        if (pinch) { if (!fingers.size) pinch = null; return; }
        end();
        if (e.pointerType === 'touch') ghost.classList.add('hidden');
      };
      board.onpointerleave = () => { if (!live) ghost.classList.add('hidden'); };
    }

    // ---------------- the eraser: held and rubbed over the board; a press without moving keeps it in the hand
    const ghost = h('img.pzfantasma.pixel.hidden', { src: eraserUrl, alt: '', draggable: 'false' });
    let carrying = false;
    function ghostAt(e: PointerEvent) {
      const on = carrying || tool === 'borrador';
      ghost.classList.toggle('hidden', !on);
      if (!on) return;
      const r = el.getBoundingClientRect(), k = r.width / el.clientWidth, s = (view.getBoundingClientRect().width / BOARD_W) * (ERASER_SIZE / 62) / k;
      ghost.style.transform = `translate(${(e.clientX - r.left) / k - 31}px, ${(e.clientY - r.top) / k - 20}px) scale(${Math.max(0.7, s)})`;
    }
    const over = (e: PointerEvent) => { const r = board.getBoundingClientRect(); return e.clientX > r.left - 20 && e.clientX < r.right + 20 && e.clientY > r.top - 20 && e.clientY < r.bottom + 20; };
    const eraser = h('button.pzborrador', { title: 'Borrador: sostenlo y pásalo por la pizarra', 'aria-label': 'Borrador' }, h('img.pixel', { src: eraserUrl, alt: '', draggable: 'false' }));
    eraser.onpointerdown = (e) => {
      e.preventDefault();
      eraser.setPointerCapture(e.pointerId);
      const x0 = e.clientX, y0 = e.clientY;
      let moved = false;
      carrying = true; eraser.classList.add('fuera'); ghostAt(e); playSchool('borrador-tomar', 0.7);
      eraser.onpointermove = (m) => {
        ghostAt(m);
        if (Math.hypot(m.clientX - x0, m.clientY - y0) > 8) moved = true;
        if (!moved) return;
        if (!over(m)) { end(); return; }
        for (const q of m.getCoalescedEvents?.() ?? [m]) { const [x, y] = at(q.clientX, q.clientY); if (!live) begin(x, y, true); else go(x, y); }
      };
      eraser.onpointerup = eraser.onpointercancel = (u) => {
        eraser.onpointermove = eraser.onpointerup = eraser.onpointercancel = null;
        carrying = false; end();
        if (moved) { pick(tool === 'borrador' ? 'borrador' : 'tiza'); if (tool === 'tiza') ghost.classList.add('hidden'); }
        else { pick(tool === 'borrador' ? 'tiza' : 'borrador'); if (u.pointerType !== 'mouse' || tool === 'tiza') ghost.classList.add('hidden'); }
      };
    };
    function pick(t: typeof tool, c = chalk) {
      tool = t; chalk = c;
      eraser.classList.toggle('fuera', t === 'borrador'); board.classList.toggle('conborrador', t === 'borrador');
      sticks.forEach((s, k) => s.classList.toggle('on', t === 'tiza' && k === chalk));
      sizes.forEach((s, k) => s.classList.toggle('on', k === size));
      try { localStorage.setItem('ht.tiza', JSON.stringify({ c: chalk, s: size })); } catch { /* full */ }
    }
    const NAMES = ['blanca', 'amarilla', 'rosada', 'celeste', 'verde', 'naranja'];
    const sticks = CHALKS.map((c, k) => h('button.pztiza', { title: `Tiza ${NAMES[k]}`, 'aria-label': `Tiza ${NAMES[k]}`, style: `--t:${c}`, onclick: () => { playSchool('tiza-tomar', 0.6); pick('tiza', k); } }, h('i', {})));
    const sizes = CHALK_SIZES.map((s, k) => h('button.pzgrosor', { title: ['Punta fina', 'Punta normal', 'Punta gruesa'][k], onclick: () => { size = k; pick('tiza'); } }, h('i', { style: `width:${6 + k * 5}px;height:${6 + k * 5}px` })));

    // ---------------- the window
    const btn = (label: string, title: string, fn: () => void, cls = '') => h('button.pzb' + cls, { title, 'aria-label': title, onclick: (e: Event) => { (e.currentTarget as HTMLElement).blur(); fn(); } }, label) as HTMLButtonElement;
    const undo = () => { const s = mine.pop(); if (!s || live) return; undone.push(s); redo(); buttons(); };
    const again = () => { const s = undone.pop(); if (!s || live) return; mine.push(s); drawStroke(dc, s); show(); buttons(); };
    const bUndo = btn('↶', 'Deshacer (Ctrl+Z)', undo), bRedo = btn('↷', 'Rehacer (Ctrl+Y)', again), bOk = btn('✓ Terminar', 'Dejarlo en la pizarra: todos lo verán', () => void finish(), '.pzok');
    function buttons() { bUndo.disabled = !mine.length; bRedo.disabled = !undone.length; bOk.disabled = !mine.length || sending; }
    async function finish() {
      if (sending || !mine.length) return;
      sending = true; buttons(); bOk.textContent = 'Guardando…';
      const r = await fetch(url(i), { method: 'POST', headers: { 'x-llave': api.key(), 'content-type': 'application/json' }, body: JSON.stringify({ trazos: mine }) }).then((x) => x.json(), () => null);
      sending = false; bOk.textContent = '✓ Terminar'; buttons();
      if (!r?.ok) { toast(r?.error ?? 'No se pudo guardar. Prueba otra vez.', 3500); return; }
      // at once on your screen; the same comes from the server
      for (const s of mine) drawStroke(b!.c, s);
      b!.blank = false; shrink(b!); playSchool('pizarra-listo', 0.8);
      close();
    }
    function leave() { if (edit && mine.length) ask('¿Salir sin dejarlo en la pizarra? Se perderá lo que escribiste.', close); else close(); }
    const who = h('div.pzquien', {});
    function writers() {
      const list = (b!.data?.autores ?? []).filter((a, k) => b!.data!.trazos.some((s) => s.a === k && !s.b) && (a.yo || !api.hides(a.k)));
      const empty = b!.blank ? h('span', {}, edit ? 'La pizarra está vacía: escribe algo con la tiza' : 'La pizarra está vacía') : h('span', {}, 'Escribieron:');
      who.replaceChildren(empty, ...list.map((a) => h('span.pzautor', {}, a.yo ? 'tú' : a.n, a.yo ? null : h('button', { title: `No ver lo que escribe ${a.n} por 5 horas`, 'aria-label': `Ocultar lo que escribió ${a.n}`, onclick: () => api.hide(a) }, '🚫'))));
    }
    const tray = edit ? h('div.pzrepisa', {}, h('div.pztizas', {}, ...sticks), h('div.pzgrosores', {}, ...sizes), eraser) : null;
    const el = h('div.pizarra' + (edit ? '' : '.solover'), {},
      h('div.pzcaja', {},
        h('div.pzcab', {}, h('b', {}, 'Pizarra'), h('span.pznota', {}, edit ? 'Lo que escribas se verá cuando pulses Terminar' : 'Acércate para escribir en ella'), ...(edit ? [bUndo, bRedo, bOk] : []), btn('✕', 'Cerrar (Esc)', leave)),
        h('div.pzmarco', {}, board, tray), who), ghost);
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector('.modal-bg')) return;
      const k = e.key.toLowerCase();
      if (k === 'escape') { e.stopPropagation(); leave(); }
      else if (edit && (e.ctrlKey || e.metaKey) && (k === 'z' || k === 'y')) { e.preventDefault(); e.stopPropagation(); (k === 'y' || e.shiftKey ? again : undo)(); }
    };
    window.addEventListener('keydown', onKey, true);
    const fit = () => place();
    window.addEventListener('resize', fit);
    function close() {
      if (closed) return;
      closed = true; hush?.(); clearTimeout(hushTimer);
      window.removeEventListener('keydown', onKey, true); window.removeEventListener('resize', fit);
      el.remove(); if (win === self) win = null;
    }
    ownPresses(el);
    api.host().append(el);
    redo(); writers(); buttons(); if (edit) pick('tiza');
    playSchool('pizarra-abrir', 0.7);
    if (edit && innerHeight > innerWidth && innerWidth < 600) toast('Gira tu celular para ver la pizarra más grande. Con dos dedos la acercas.', 4000);
    const self = { i, close, changed: (j: number) => { if (j === i) { redo(); writers(); } } };
    return self;
  }

  return {
    onList(list: { i: number; v: string }[]) { for (const { i, v } of list) void load(i, v); },
    /** Another map: its boards come next. */
    clear() { win?.close(); known = new Map(); },
    /** Pressed: near, to write on it; from far, only to look at it. */
    open(i: number) { win?.close(); win = openWindow(i, api.near(i)); if (!win) toast('La pizarra todavía está cargando', 1500); },
    isOpen: () => !!win,
    close: () => win?.close(),
    /** Who you don't want to see changed. */
    refresh() { for (const [i, b] of known) { paint(b); win?.changed(i); } },
    /** Its writing, small, for the map (null: nothing on it). */
    small: (i: number) => { const b = known.get(i); return b && !b.blank ? b.small : null; },
  };
}
