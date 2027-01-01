/**
 * The characters' frames on shared sheets. A canvas of its own on the graphics card for each pose of each
 * player adds up to hundreds of them: phones slow down, and in the end the system closes the browser
 * ("too many fd"). So the frames live in normal memory and the ones on screen are copied to a few
 * sheets; when all are full, the one not drawn for the longest time is used again.
 */
const COLS = 4, ROWS = 8, MAX_SHEETS = 12;
interface Sheet { c: HTMLCanvasElement; g: CanvasRenderingContext2D; n: number; gen: number; used: number }
interface Slot { s: Sheet; gen: number; x: number; y: number }

/** Sheets by frame size (they are all the same one, but for the small frames of the thumbnails). */
const sheets = new Map<string, Sheet[]>();
const slots = new WeakMap<HTMLCanvasElement, Slot>();
let tick = 0;

/** Where a frame is now (copied to a sheet if it was not on one). */
export function onSheet(cv: HTMLCanvasElement): { im: HTMLCanvasElement; x: number; y: number } {
  tick++;
  const had = slots.get(cv);
  if (had && had.gen === had.s.gen) { had.s.used = tick; return { im: had.s.c, x: had.x, y: had.y }; }
  const key = `${cv.width}x${cv.height}`;
  let list = sheets.get(key);
  if (!list) sheets.set(key, (list = []));
  let s = list.find((q) => q.n < COLS * ROWS);
  if (!s) {
    if (list.length < MAX_SHEETS) {
      const c = document.createElement('canvas');
      c.width = COLS * cv.width; c.height = ROWS * cv.height;
      const made: Sheet = { c, g: c.getContext('2d')!, n: 0, gen: 0, used: tick };
      // the browser dropped it (memory): everything on it is copied again when needed
      c.addEventListener('contextrestored', () => { made.n = 0; made.gen++; });
      list.push((s = made));
    } else {
      s = list.reduce((a, b) => (b.used < a.used ? b : a));
      s.n = 0; s.gen++;
      s.g.clearRect(0, 0, s.c.width, s.c.height);
    }
  }
  const x = (s.n % COLS) * cv.width, y = Math.floor(s.n / COLS) * cv.height;
  s.n++; s.used = tick;
  s.g.drawImage(cv, x, y);
  slots.set(cv, { s, gen: s.gen, x, y });
  return { im: s.c, x, y };
}

/** Pictures kept by key, a limited number in all: past it, the quarter not asked for the longest goes. */
export class Kept {
  private all = new Set<{ m: Map<string, { cv: HTMLCanvasElement; used: number }>; key: string }>();
  private t = 0;
  constructor(readonly max: number) {}
  get(m: Map<string, { cv: HTMLCanvasElement; used: number }>, key: string): HTMLCanvasElement | undefined {
    const e = m.get(key);
    if (e) e.used = ++this.t;
    return e?.cv;
  }
  put(m: Map<string, { cv: HTMLCanvasElement; used: number }>, key: string, cv: HTMLCanvasElement) {
    m.set(key, { cv, used: ++this.t });
    this.all.add({ m, key });
    if (this.all.size <= this.max) return;
    const old = [...this.all].sort((a, b) => a.m.get(a.key)!.used - b.m.get(b.key)!.used).slice(0, Math.ceil(this.max / 4));
    for (const o of old) { o.m.delete(o.key); this.all.delete(o); }
  }
}
