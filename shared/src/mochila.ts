/**
 * The backpack (20 slots), the drawings made in the game and the easels that show them on the map.
 * Shared by the client and the server.
 */
import type { World } from './world.ts';

export const BAG_SLOTS = 20;
/** What others think of a drawing they see on the map: one vote each. */
export const VOTES = ['like', 'dislike', 'corazon'] as const;
export type Vote = (typeof VOTES)[number];
/** How many of each, in the order of VOTES. */
export type Tally = [like: number, dislike: number, corazon: number];
/** A drawing offered to someone waits this long for the answer. */
export const PRESENT_MS = 60_000;
/** What a slot of the backpack has: a food or an instrument, a finished drawing, or a draft. */
export type Slot =
  | { k: 'cosa'; n: string }
  /** puesto: it is on the map now, on an easel (its slot waits for it). a: who drew it, when it was a present. n: its votes. */
  | { k: 'dibujo'; id: string; t: string; puesto?: 1; a?: string; n?: Tally }
  | { k: 'borrador'; id: string; t: string }
  | null;

/** The sheet of paper: a square this many px wide. */
export const SHEET = 900;
export const TITLE_MAX = 30;
/** An easel stays on the map this long; then its drawing goes back to the backpack. */
export const EASEL_MS = 60_000;
/** Blocking someone's drawings lasts this long. */
export const NO_PICS_MS = 5 * 3600_000;
/** How near your feet (world px) you must put it. */
export const EASEL_REACH = 110;
/** The easel takes this much room: to each side of its base, and up from it. */
export const EASEL_HALF = 16, EASEL_DEEP = 6;

export interface Easel {
  id: string;
  /** Its drawing (GET /dibujo/<id>) and the drawing's name. */
  dib: string; t: string;
  /** The name to show (who drew it) and the player id of who put it. mio: yours. */
  due: string; de: string; mio?: 1;
  /** Opaque keys of who put it and, when it was a present, of who drew it: to stop seeing someone's drawings. */
  llaves: string[];
  x: number; y: number;
  /** Mirrored. */
  giro?: 1;
  /** Its votes, and yours. */
  n: Tally; yo?: Vote;
}

/** Drawing now: 1 with the sheet up (they don't see the game), 2 with the sheet hidden. */
export type Painting = 0 | 1 | 2;

/** Why an easel can't stand at (x, y), for someone standing at (px, py): null when it can. */
export function easelProblem(w: World, px: number, py: number, x: number, y: number, others: { x: number; y: number }[], slack = 0): 'lejos' | 'ocupado' | null {
  if (Math.hypot(x - px, y - py) > EASEL_REACH + slack) return 'lejos';
  for (let dy = -EASEL_DEEP; dy <= 2; dy += 2)
    for (let dx = -EASEL_HALF + 4; dx <= EASEL_HALF - 4; dx += 4)
      if (w.feetBlocked(x + dx, y + dy) || w.isOnIce(x + dx, y + dy)) return 'ocupado';
  // not in front of a door, nor over another easel
  if (w.doorAt(x, y, EASEL_HALF)) return 'ocupado';
  if (others.some((o) => Math.abs(o.x - x) < EASEL_HALF * 2 && Math.abs(o.y - y) < 14)) return 'ocupado';
  return null;
}

export type BagClientMsg =
  /** Puts what the hand holds (food or an instrument) in the backpack. */
  | { t: 'bolsa'; op: 'guardar' }
  /** Takes it out to the hand (what the hand held goes to that slot). */
  | { t: 'bolsa'; op: 'usar'; i: number }
  /** Throws it away for good. id: the drawing's, so that a slot that changed meanwhile is safe. */
  | { t: 'bolsa'; op: 'quitar'; i: number; id?: string }
  /** Swaps two slots. */
  | { t: 'bolsa'; op: 'mover'; a: number; b: number }
  /** Started or stopped drawing. cara: the side they face (the easel's). hoja: the sheet has something drawn. */
  | { t: 'pinta'; on: Painting; cara: 1 | -1; hoja: boolean }
  /** Puts a finished drawing of the backpack on the map. One at a time: cambiar takes back the one already there. */
  | { t: 'poner'; id: string; x: number; y: number; giro: boolean; cambiar?: true }
  /** Offers a finished drawing (id) to player `to` (one at a time); takes the offer back; answers one. */
  | { t: 'regalar'; id: string; to: string }
  | { t: 'regaloCancelar' }
  | { t: 'regaloResp'; id: string; ok: boolean }
  /** Votes for the drawing on easel id (null: takes the vote away). */
  | { t: 'votar'; id: string; v: Vote | null }
  /** Takes your easel back. */
  | { t: 'recoger'; id: string };

export type BagServerMsg =
  /** Your backpack. que: what just happened (guardado: something went in; lleno: no room; vuelve: an easel's time was up; regalo: `de` gave you a drawing). */
  | { t: 'bolsa'; slots: Slot[]; que?: 'guardado' | 'lleno' | 'vuelve' | 'regalo'; titulo?: string; de?: string }
  /** Your key to send and get your drawings (this connection only). guest: the backpack is not an account's. */
  | { t: 'llave'; llave: string; guest: boolean }
  | { t: 'pinta'; id: string; on: Painting; cara: 1 | -1; hoja: boolean }
  /** Every easel on your map (sent whenever one changes). */
  | { t: 'caballetes'; list: Easel[] }
  /** Yours is up now (or could not be). */
  | { t: 'puesto'; ok: boolean; msg?: string }
  /** Someone offers you the drawing id; and that offer is over. */
  | { t: 'regaloPide'; id: string; from: string; name: string; titulo: string; ms: number }
  | { t: 'regaloFin'; id: string }
  /** Someone voted for the drawing on easel id (its counts come in 'caballetes'). yo: it was you. */
  | { t: 'voto'; id: string; v: Vote; yo?: 1 }
  /** Your present got there (or not): what to tell you. */
  | { t: 'regalado'; ok: boolean; msg: string };
