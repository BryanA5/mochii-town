import type { Anim, FaceOverride, PoseName } from '../../shared/src/character.ts';
import { BLINK_EYES, TEAR_FRAMES } from '../../shared/src/character.ts';
import type { Gesture } from '../../shared/src/protocol.ts';

/** What the special slots of the expression bar can do: a gesture (played once) or crying (on until it is turned off). */
/** robar: takes the ball from whoever is right there; it only works then (a purple slot, to be put in the bar by hand). */
export type Action = 'llorar' | 'robar' | Gesture;
export const ACTIONS: readonly Action[] = ['llorar', 'saludar', 'si', 'no'];
export const SPECIALS: readonly Action[] = ['robar'];
export const isSpecial = (a: unknown) => (SPECIALS as readonly unknown[]).includes(a);
export const isAction = (v: unknown): v is Action => typeof v === 'string' && ([...ACTIONS, ...SPECIALS] as readonly string[]).includes(v);
export const ACTION_INFO: Record<Action, { name: string; info: string }> = {
  robar: { name: 'Robar balón', info: 'Se enciende cuando estás encima de alguien que lleva el balón: púlsalo rápido, aunque estés corriendo.' },
  llorar: { name: 'Llorar', info: 'Sigue activo mientras caminas o haces otra cosa. Tócalo otra vez para parar.' },
  saludar: { name: 'Saludar', info: 'Saluda con la mano.' },
  si: { name: 'Sí', info: 'Mueve la cabeza de arriba a abajo.' },
  no: { name: 'No', info: 'Mueve la cabeza de un lado al otro.' },
};

export interface Gesturing { g: Gesture; start: number; mode: 'stand' | 'sit' | 'lie' }
const modeOf = (a: Anim): Gesturing['mode'] => (a === 'sit' ? 'sit' : a === 'lie' ? 'lie' : 'stand');
export const startGesture = (g: Gesture, anim: Anim, now: number): Gesturing => ({ g, start: now, mode: modeOf(anim) });

/** Waving: the hand up, then to the side, back and forth. */
const WAVE: Record<Gesturing['mode'], [PoseName, PoseName]> = { stand: ['wave1', 'wave2'], sit: ['sitWave1', 'sitWave2'], lie: ['lieWave1', 'lieWave2'] };
const WAVE_STEP = 170, WAVE_STEPS = 9;
/** The head's way: [x, y, and how much more the face goes, x, y] (ms each). */
const NOD_STEP = 62, SHAKE_STEP = 58;
type Head = NonNullable<FaceOverride['head']>;
const NOD_ONCE: Head[] = [[0, 1, 0, 0], [0, 2, 0, 1], [0, 3, 0, 1], [0, 3, 0, 1], [0, 2, 0, 1], [0, 1, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
const SHAKE_ONCE: Head[] = [[1, 0, 1, 0], [2, 0, 1, 0], [2, 0, 1, 0], [1, 0, 1, 0], [0, 0, 0, 0], [-1, 0, -1, 0], [-2, 0, -1, 0], [-2, 0, -1, 0], [-1, 0, -1, 0], [0, 0, 0, 0]];
const HEADS = { si: [...NOD_ONCE, ...NOD_ONCE, ...NOD_ONCE], no: [...SHAKE_ONCE, ...SHAKE_ONCE, ...SHAKE_ONCE] };

/** The gesture this frame: the arm's pose (waving) or the head's place; null when it is over. */
export function gestureNow(w: { gesture?: Gesturing | null }, anim: Anim, now: number): { pose?: PoseName; head?: Head } | null {
  const e = w.gesture;
  if (!e) return null;
  const t = now - e.start;
  if (e.g === 'saludar') {
    const k = Math.floor(t / WAVE_STEP);
    // walking away, sitting down or getting up ends it
    if (k >= WAVE_STEPS || (anim !== 'idle' && anim !== 'sit' && anim !== 'lie') || modeOf(anim) !== e.mode) { w.gesture = null; return null; }
    return { pose: WAVE[e.mode][k % 2] };
  }
  const list = HEADS[e.g], k = Math.floor(t / (e.g === 'si' ? NOD_STEP : SHAKE_STEP));
  if (k >= list.length) { w.gesture = null; return null; }
  return { head: list[k] };
}

const TEAR_MS = 95;
export const tearFrame = (now: number) => Math.floor(now / TEAR_MS) % TEAR_FRAMES;
/** The face with a nod or a shake (eyes closed) and the tears on top. */
export function gestureFace(f: FaceOverride, g: ReturnType<typeof gestureNow>, cry: boolean | undefined, now: number): FaceOverride {
  if (!g?.head && !cry) return f;
  const out = { ...f };
  if (g?.head) { out.head = g.head; out.eyes = BLINK_EYES.closed; out.eyesL = undefined; }
  if (cry) out.tears = tearFrame(now);
  return out;
}
