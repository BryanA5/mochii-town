/**
 * The school's sounds. Each one plays by its name if there is a file for it in assets/efectos/sonidos/escuela/
 * (<name>.mp3, .ogg or .wav); without the file, it is silent. Adding or changing a sound is only adding the file.
 */
import { gameVolume } from './volume.ts';

const FILES = import.meta.glob('../../assets/efectos/sonidos/escuela/*.{mp3,ogg,wav}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const URLS = new Map(Object.entries(FILES).map(([p, url]) => [p.slice(p.lastIndexOf('/') + 1).replace(/\.\w+$/, ''), url]));

/** Every name the game asks for. */
export type SchoolSound =
  | 'pizarra-abrir' | 'tiza-tomar' | 'tiza-escribir' | 'borrador-tomar' | 'borrador-pasar' | 'pizarra-listo'
  | 'cuaderno-tomar' | 'cuaderno-abrir' | 'cuaderno-hoja' | 'cuaderno-cerrar' | 'cuaderno-firmar' | 'libro-tomar' | 'varita-tomar'
  | 'balon-tomar' | 'balon-bote' | 'balon-lanzar' | 'balon-aro' | 'balon-red' | 'balon-atrapar' | 'balon-robar' | 'cancha-punto' | 'cancha-gana';

/** Plays a sound once. vol: 0 to 1. */
export function playSchool(name: SchoolSound, vol = 1) {
  const url = URLS.get(name), v = gameVolume.volume * vol;
  if (!url || v <= 0.01) return;
  const a = new Audio(url);
  a.volume = Math.min(1, v);
  void a.play().catch(() => {});
}
/** One that goes on until stopped (chalk writing, the eraser rubbing). */
export function loopSchool(name: SchoolSound, vol = 1): () => void {
  const url = URLS.get(name);
  if (!url) return () => {};
  const a = new Audio(url);
  a.loop = true;
  a.volume = Math.min(1, gameVolume.volume * vol);
  void a.play().catch(() => {});
  return () => { a.pause(); a.src = ''; };
}
