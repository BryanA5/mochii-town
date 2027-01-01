/**
 * The school: the things carried in it (notebooks, books, the teacher's wand, the basketball), the shared blackboard and
 * the basketball court. Shared by the client and the server.
 */
import type { World } from './world.ts';
import type { MapObject } from './map.gen.ts';

// ---------------- what the hand holds (PlayerState.food)
export const BALL = 'balon', WAND = 'varita';
/** The library's books: only to be seen reading them. */
export const BOOKS = ['libro-rojo', 'libro-azul', 'libro-verde', 'libro-amarillo', 'libro-morado', 'libro-naranja', 'libro-rosado', 'libro-celeste'];
const COVERS = ['rosa', 'celeste', 'verde'];
/**
 * A notebook is "cuaderno-<cover>#<id>" and, once signed, "firmado-<cover>#<id>#<title>": the id is of what is written in
 * it (GET /cuaderno/<id>), so it goes along to the backpack and to whoever it is given.
 */
export const baseOf = (n: string) => { const i = n.indexOf('#'); return i < 0 ? n : n.slice(0, i); };
export const isNotebook = (n: string | null | undefined): n is string => !!n && /^(cuaderno|firmado)-(rosa|celeste|verde)(#|$)/.test(n);
export const isSigned = (n: string | null | undefined) => !!n && n.startsWith('firmado-');
export const isBook = (n: string | null | undefined) => !!n && BOOKS.includes(n);
/** Something of the school in the hands: like an instrument, it is put away before taking something else. */
export const isSchool = (n: string | null | undefined): n is string => !!n && (n === BALL || n === WAND || isBook(n) || isNotebook(n));
export const notebookId = (n: string) => n.split('#')[1] ?? '';
export const notebookTitle = (n: string) => n.split('#').slice(2).join('#');
export const signedName = (n: string, title: string) => `firmado-${baseOf(n).split('-')[1]}#${notebookId(n)}#${title}`;
/** "un cuaderno", "el cuaderno «Diario»"… */
export function schoolName(n: string): string {
  if (n === BALL) return 'un balón de básquet';
  if (n === WAND) return 'una varita';
  if (isBook(n)) return `un libro ${n.slice(6)}`;
  return isSigned(n) ? `el cuaderno «${notebookTitle(n)}»` : 'un cuaderno';
}

// ---------------- things of the map used with a click (tile property "uso"; "cosa" is taken with a click too)
export const USE_NAMES: Record<string, string> = { pizarra: 'Pizarra', librero: 'Librero', caballete: 'Caballete para pintar', 'cesta-balones': 'Cesta de balones',
  'perchero-chef': 'Uniforme de chef', 'perchero-mesero': 'Uniforme de mesero', 'perchero-profesor': 'Uniforme de profesor(a)', 'perchero-escolar': 'Uniforme escolar' };
/** How far (px) someone at (x, y) is from an object's foot, along its whole width. */
export function reachOf(o: MapObject, x: number, y: number, w = 0): number {
  const [x0, x1] = o.pizarra ? [o.pizarra[0], o.pizarra[0] + o.pizarra[2]] : [o.x - w / 2, o.x + w / 2];
  return Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(o.y - 24 - y, 0, y - o.y));
}
export const SCHOOL_REACH = 72;
/** To write on the blackboard; from farther it is only looked at. */
export const BOARD_REACH = 84;

// ---------------- the blackboard: strokes of chalk and of the eraser, in the order they were made
/** The board's own px (8 per world px). */
export const BOARD_W = 1216, BOARD_H = 464;
export const CHALKS = ['#ffffff', '#ffe58a', '#ffb0c8', '#9fdcff', '#a9efb0', '#ffc089'];
export const CHALK_SIZES = [6, 11, 20];
export const ERASER_SIZE = 74;
/** b: rubs out. p: x, y, x, y… */
export interface Stroke { b?: 1; c: number; w: number; p: number[] }
/** As the server sends it: a: whose (index in autores). */
export interface BoardStroke extends Stroke { a: number }
/** k: an opaque key of theirs, to stop seeing what they write. */
export interface BoardAuthor { n: string; k: string; yo?: 1 }
export interface BoardData { v: string; autores: BoardAuthor[]; trazos: BoardStroke[] }
export const BOARD_POST = { trazos: 500, numeros: 60_000 };

// ---------------- notebooks
export const NOTEBOOK_PAGES = 40, NOTEBOOK_TITLE = 30, PAGE_CHARS = 1400, PAGE_LINES = 40;
export const INKS = ['#4a3b34', '#111111', '#1f3fae', '#2f7de0', '#15807a', '#2f9e44', '#8bbf2a', '#c92a2a', '#e8590c', '#f0a202', '#7a3fc0', '#d6409f', '#8a5a34', '#868e96'];
/** A piece of text: its letters, its marks (1 bold, 2 italic, 4 underlined, 8 crossed out) and its color (index in INKS). */
export type Run = [text: string, marks: number, ink: number];
/** a: 0 left, 1 middle, 2 right. h: a title (big). */
export interface TextLine { a: 0 | 1 | 2; h?: 1; r: Run[] }
export type Page = TextLine[];
export interface Notebook { p: Page[]; /** Signed: who and with what title. */ f?: 1; t?: string; a?: string }
/** Whatever came in, as a good notebook (or null). */
export function cleanPages(v: unknown): Page[] | null {
  if (!Array.isArray(v) || !v.length || v.length > NOTEBOOK_PAGES) return null;
  return v.map((pg): Page => {
    let left = PAGE_CHARS;
    return (Array.isArray(pg) ? pg : []).slice(0, PAGE_LINES).map((l: any): TextLine => ({
      a: l?.a === 1 || l?.a === 2 ? l.a : 0, ...(l?.h && { h: 1 as const }),
      r: (Array.isArray(l?.r) ? l.r : []).slice(0, 80).flatMap((r: any): Run[] => {
        // no control characters: only what is seen
        const s = String(Array.isArray(r) ? r[0] : '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, '').slice(0, left);
        left -= s.length;
        return s ? [[s, Number(r[1]) & 15, INKS[r[2]] ? r[2] : 0]] : [];
      }),
    }));
  });
}
export const isBlankNotebook = (p: Page[]) => !p.some((pg) => pg.some((l) => l.r.some((r) => r[0].trim())));

// ---------------- basketball
/** Farthest throw: to the floor (or a player) and to a basket (px from the feet). */
export const THROW_MAX = 190, HOOP_MAX = 225;
/** A throw at the ring goes in this near its middle, and bounces on it up to RIM. */
export const HOOP_IN = 10, HOOP_RIM = 34;
/** Whoever is this near where the ball falls gets it. */
export const CATCH_REACH = 22;
/** Taking the ball from someone: right over them. */
export const STEAL_REACH = 30;
export const PICK_BALL = 46;
export const WIN_AT = 10;
/** The arm goes back before the ball leaves the hand. */
export const BALL_BACK_MS = 180;
export const flightMs = (dist: number, hoop: boolean) => Math.max(hoop ? 620 : 380, Math.min(hoop ? 1000 : 850, dist * (hoop ? 4.6 : 4.2)));
export type Team = 'r' | 'a';
export const teamOf = (o: MapObject): Team => (o.name.includes('azul') ? 'a' : 'r');
export interface Loose { id: string; x: number; y: number }
/** Where a throw from (px, py) towards (x, y) ends on the floor: not farther than it can go, nor through a wall. */
export function floorSpot(w: World, px: number, py: number, x: number, y: number): [number, number] {
  const d = Math.hypot(x - px, y - py), k = d > THROW_MAX ? THROW_MAX / d : 1, dx = (x - px) * k, dy = (y - py) * k, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 4));
  let at: [number, number] = [px, py];
  for (let i = 1; i <= n; i++) {
    const q: [number, number] = [px + (dx * i) / n, py + (dy * i) / n];
    if (w.feetBlocked(q[0], q[1])) break;
    at = q;
  }
  return [Math.round(at[0]), Math.round(at[1])];
}

export type SchoolClientMsg =
  /** Takes what object i of your map gives: a notebook, the wand, a book of a shelf, a ball of the basket. */
  | { t: 'tomar'; i: number }
  /** Signs the notebook in the hand: it can't be changed any more. */
  | { t: 'firmar'; titulo: string }
  /** Throws the ball to the floor point (x, y); a: to that player; aro: at the basket (object i), (x, y) is where on the ring. */
  | { t: 'lanza'; x: number; y: number; a?: string; aro?: number }
  /** Picks up ball id of the floor. */
  | { t: 'agarra'; id: string }
  /** Takes the ball from whoever is right there with it. */
  | { t: 'robar' };
export type SchoolServerMsg =
  /** The balls on the floor of your map. */
  | { t: 'balones'; list: Loose[] }
  /** Player id threw the ball to (x, y): aro, at that basket (ok: it goes in); it takes ms after leaving the hand. */
  | { t: 'tiro'; id: string; x: number; y: number; ms: number; aro?: number; ok?: 1 }
  /** The points of the court. eq: that team just scored (gana: and won). de: who. */
  | { t: 'cancha'; r: number; a: number; eq?: Team; gana?: 1; de?: string }
  /** Player por took the ball from player id. */
  | { t: 'robada'; id: string; por: string }
  /** The blackboards of your map (object i) and the version of what is on each one. */
  | { t: 'pizarras'; list: { i: number; v: string }[] }
  /** Your notebook was signed (or why not). */
  | { t: 'firmado'; ok: boolean; msg?: string };
