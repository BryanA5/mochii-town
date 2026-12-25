/**
 * The kitchen's sounds. Each one plays by its name if there is a file for it in assets/efectos/sonidos/cocina/
 * (<name>.mp3, .ogg or .wav); without the file, it is silent. Adding or changing a sound is only adding the file.
 */
import { gameVolume } from './volume.ts';

const FILES = import.meta.glob('../../assets/efectos/sonidos/cocina/*.{mp3,ogg,wav}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const URLS = new Map(Object.entries(FILES).map(([p, url]) => [p.slice(p.lastIndexOf('/') + 1).replace(/\.\w+$/, ''), url]));

/** Every name the game asks for. */
export type CookSound =
  | 'estante-abrir' | 'nevera-abrir' | 'nevera-cerrar' | 'horno-abrir' | 'libro-abrir' | 'libro-pagina' | 'tomar'
  | 'horno-poner' | 'horno-quitar' | 'horno-cocinar' | 'horno-campana' | 'plato-destapar' | 'plato-listo'
  | 'sarten-freir' | 'sarten-golpe' | 'sarten-lanzar' | 'sarten-caer'
  | 'cortar' | 'amasar' | 'batidora' | 'preparado'
  | 'fuego' | 'error' | 'plato-poner' | 'plato-levantar';

/** Plays a sound once. vol: 0 to 1. */
export function playCook(name: CookSound, vol = 1) {
  const url = URLS.get(name), v = gameVolume.volume * vol;
  if (!url || v <= 0.01) return;
  const a = new Audio(url);
  a.volume = Math.min(1, v);
  void a.play().catch(() => {});
}
/** Plays a sound again and again until the function it returns is called. */
export function loopCook(name: CookSound, vol = 1): { stop: () => void; volume: (v: number) => void } {
  const url = URLS.get(name);
  if (!url) return { stop() {}, volume() {} };
  const a = new Audio(url);
  a.loop = true;
  a.volume = Math.min(1, gameVolume.volume * vol);
  void a.play().catch(() => {});
  return { stop: () => { a.pause(); a.src = ''; }, volume: (v) => { a.volume = Math.max(0, Math.min(1, gameVolume.volume * v)); } };
}
