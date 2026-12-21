/** A volume with its own slider (0..1), saved on this device. Music has the same three members. */
export interface VolumeControl { readonly volume: number; setVolume(v: number): void; onChange(f: (v: number) => void): () => void }

const clamp = (v: number) => Math.max(0, Math.min(1, v));
export const VOLUME_DEFAULT = 0.7;
/** Instruments start at half for someone new: many playing at once is loud. */
export const INSTRUMENT_DEFAULT = 0.5;

class SavedVolume implements VolumeControl {
  volume: number;
  private listeners = new Set<(v: number) => void>();
  private key: string;
  constructor(key: string, def = VOLUME_DEFAULT) {
    this.key = key;
    const own = localStorage.getItem(key), music = localStorage.getItem('ht.vol');
    // never set: these sounds used to follow the music's slider, so they start as loud as they were
    const v = own !== null ? Number(own) : music !== null ? Number(music) * 1.8 : def;
    this.volume = Number.isFinite(v) ? clamp(v) : def;
  }
  setVolume(v: number) {
    this.volume = clamp(v);
    localStorage.setItem(this.key, String(this.volume));
    for (const f of this.listeners) f(this.volume);
  }
  onChange(f: (v: number) => void) { this.listeners.add(f); return () => { this.listeners.delete(f); }; }
}
/** The game's sounds (snowballs). */
export const gameVolume = new SavedVolume('ht.vol.juego');
/** The instruments, yours and the others'. */
export const instrumentVolume = new SavedVolume('ht.vol.instrumentos', INSTRUMENT_DEFAULT);

/** Your volume for each player's instrument (by account, or player id for guests): 1 unless you lowered it. */
const PER_KEY = 'ht.vol.jugador';
const perPlayer: Record<string, number> = (() => { try { return JSON.parse(localStorage.getItem(PER_KEY) ?? '{}'); } catch { return {}; } })();
export const playerVolume = (key: string) => perPlayer[key] ?? 1;
export function setPlayerVolume(key: string, v: number) {
  if (v >= 1) delete perPlayer[key]; else perPlayer[key] = clamp(v);
  localStorage.setItem(PER_KEY, JSON.stringify(perPlayer));
}
