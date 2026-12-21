/** A volume with its own slider (0..1), saved on this device. Music has the same three members. */
export interface VolumeControl { readonly volume: number; setVolume(v: number): void; onChange(f: (v: number) => void): () => void }

const clamp = (v: number) => Math.max(0, Math.min(1, v));
export const VOLUME_DEFAULT = 0.7;

class SavedVolume implements VolumeControl {
  volume: number;
  private listeners = new Set<(v: number) => void>();
  private key: string;
  constructor(key: string) {
    this.key = key;
    const own = localStorage.getItem(key), music = localStorage.getItem('ht.vol');
    // never set: these sounds used to follow the music's slider, so they start as loud as they were
    const v = own !== null ? Number(own) : music !== null ? Number(music) * 1.8 : VOLUME_DEFAULT;
    this.volume = Number.isFinite(v) ? clamp(v) : VOLUME_DEFAULT;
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
export const instrumentVolume = new SavedVolume('ht.vol.instrumentos');
