/**
 * The guitar: its sounds, the strumming poses and the panel of notes.
 *
 * - assets/sprites/guitarra/<pose file>.png is drawn with the body (character.ts, FaceOverride.item).
 * - assets/efectos/sonidos/guitarra/<nota><octava>.wav: do..si in octaves 3, 4 and 5. Each touch plays its own
 *   copy with WebAudio, so a repeated note doesn't cut the one before and several sound together.
 */
import type { Anim, PoseName } from '../../shared/src/character.ts';
import { NOTE_DIST, NOTE_NAMES } from '../../shared/src/protocol.ts';
import { h } from './dom.ts';
import { instrumentVolume } from './volume.ts';

// ---------------- sound
const WAV = import.meta.glob('../../assets/efectos/sonidos/guitarra/*.wav', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const buffers = new Map<string, AudioBuffer>();
let ctx: AudioContext | null = null, out: GainNode | null = null;
let loading: Promise<void> | null = null;
/** Downloads and decodes the 21 notes, once (called as soon as a guitar is in sight). */
export function loadNotes(): Promise<void> {
  return (loading ??= (async () => {
    ctx = new AudioContext();
    // many notes at once must not distort
    const comp = ctx.createDynamicsCompressor();
    comp.connect(ctx.destination);
    out = ctx.createGain();
    out.gain.value = instrumentVolume.volume;
    out.connect(comp);
    instrumentVolume.onChange((v) => out!.gain.setTargetAtTime(v, ctx!.currentTime, 0.03));
    const c = ctx;
    await Promise.all(Object.entries(WAV).map(async ([path, url]) => {
      try {
        const data = await (await fetch(url)).arrayBuffer();
        buffers.set(path.slice(path.lastIndexOf('/') + 1, -4), await c.decodeAudioData(data));
      } catch { /* that note stays silent */ }
    }));
  })());
}
/** Browsers only let the sound start from a click or a key: call it from one. */
export function wakeNotes() { if (ctx && ctx.state !== 'running') void ctx.resume().catch(() => {}); }
/** How loud an instrument sounds from this far: full beside it, fading smoothly to nothing at NOTE_DIST. */
export function noteVolume(dist: number) {
  const k = Math.max(0, 1 - dist / NOTE_DIST);
  return k * k * (3 - 2 * k);
}
/** Each player's instrument has its own volume, which follows the distance even while a note rings. */
const voices = new Map<string, { gain: GainNode; vol: number }>();
/** Every frame: how loud each player is now (null: gone, it fades out). */
export function updateVoices(volumeOf: (who: string) => number | null) {
  for (const [who, v] of voices) {
    const to = volumeOf(who), vol = to ?? 0;
    if (Math.abs(vol - v.vol) > 0.004 || (vol === 0 && v.vol !== 0)) { v.vol = vol; v.gain.gain.setTargetAtTime(vol, ctx!.currentTime, 0.08); }
    if (to === null) { voices.delete(who); setTimeout(() => v.gain.disconnect(), 1000); }
  }
}
/** A note of a player's instrument, now. vol: 1 for yours, noteVolume() for the others'. */
export async function playNote(n: string, who: string, vol = 1) {
  if (!instrumentVolume.volume) return;
  const asked = performance.now();
  await loadNotes();
  if (ctx!.state !== 'running') await Promise.race([ctx!.resume().catch(() => {}), new Promise((r) => setTimeout(r, 400))]);
  const buf = buffers.get(n);
  // too late (still loading, or the sound not allowed yet): better silent than out of time
  if (!buf || ctx!.state !== 'running' || performance.now() - asked > 600) return;
  let voice = voices.get(who);
  if (!voice) {
    voice = { gain: ctx!.createGain(), vol };
    voice.gain.gain.value = vol;
    voice.gain.connect(out!);
    voices.set(who, voice);
  }
  const src = ctx!.createBufferSource();
  src.buffer = buf;
  src.connect(voice.gain);
  src.start();
}

// ---------------- strumming
const PLAY_POSES: Partial<Record<Anim, [PoseName, PoseName]>> = {
  idle: ['play1', 'play2'], sit: ['sitPlay1', 'sitPlay2'], lie: ['liePlay1', 'liePlay2'],
};
const STRUM_MS = 110, CHORD_MS = 30;
export interface Strum { at: number; step: 0 | 1 }
/** A note was played: the hand goes down; if it still was down (many in a row), up. A chord is one strum. */
export function strum(s: Strum | undefined, now: number): Strum {
  if (s && now - s.at < CHORD_MS) return s;
  return { at: now, step: s && now - s.at < STRUM_MS && s.step === 1 ? 0 : 1 };
}
/** The playing pose for a resting animation (null while walking or skating). */
export function playPose(anim: Anim, s: Strum | undefined, now: number): PoseName | null {
  const p = PLAY_POSES[anim];
  return p ? p[s && now - s.at < STRUM_MS ? s.step : 0] : null;
}

// ---------------- the panel: 3 rows (high, middle, low octave) of 7 notes
const LABELS = ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si'];
const ROWS: [octave: 3 | 4 | 5, keys: string][] = [[5, 'rtyuiop'], [4, 'fghjklñ'], [3, 'zxcvbnm']];
/** Clefs as drawings (few phones have these characters): outlines of Noto Music (SIL Open Font License). */
const CLEFS: Record<3 | 4 | 5, [viewBox: string, path: string]> = {
  5: ['0 0 35.3 100', 'M15.2 30.8Q14.4 27.7 13.9 24.7Q13.4 21.7 13.4 18.6Q13.4 15.9 13.8 13.5Q14.1 11.1 14.8 9.1Q15.6 6.8 16.8 4.7Q18 2.7 19.4 1.3Q20.7 0 21.8 0Q23.2 0 25.6 4.9Q26.8 7.4 27.4 10.3Q27.9 13.2 27.9 16.5Q27.9 20.6 26.8 24.6Q25.8 28.7 23.6 32.3Q21.5 35.9 18.6 38.6L20.6 48.3Q21.5 48.2 22.1 48.1Q22.6 48 22.9 48Q26.4 48 29.2 50Q32 52 33.6 55.3Q35.3 58.5 35.3 62.4Q35.3 66.8 33 70.4Q30.7 73.9 26.2 75.6Q26.4 76.6 27.8 83.8Q28.2 85.5 28.3 86.5Q28.5 87.5 28.6 88.3Q28.6 89 28.6 90Q28.6 92.9 27.2 95.2Q25.8 97.5 23.4 98.7Q21 100 18.1 100Q15.1 100 12.8 98.9Q10.5 97.7 9.1 95.8Q7.8 93.8 7.8 91.2Q7.8 88.4 9.3 86.5Q10.9 84.7 13.7 84.7Q16.1 84.7 17.6 86.5Q19.2 88.2 19.2 90.6Q19.2 92.7 17.7 94.3Q16.3 95.8 14 95.8H13.4Q14.9 98.1 18.1 98.1Q22.1 98.1 24.4 95.5Q26.6 92.9 26.6 88.9Q26.6 87.9 26.4 86.2Q26.2 84.6 25.6 82.3Q25 80 24.7 78.5Q24.4 77 24.2 76.3Q22.3 76.9 19.6 76.9Q14.7 76.9 9.9 74Q5.3 71.1 2.7 66.4Q0 61.7 0 56.2Q0 51 2.4 46.4Q4.7 41.9 8.2 38Q11.7 34.2 15.2 30.8ZM16.8 29.3Q18.1 28.6 19.6 26.8Q21.1 24.9 22.5 22.5Q23.9 20 24.8 17.6Q25.6 15.1 25.6 13.2Q25.6 11.1 25 9.9Q24.4 8.7 22.8 8.7Q21.4 8.7 20.1 9.9Q18.8 11.2 17.8 13.3Q16.8 15.4 16.2 18Q15.6 20.6 15.6 23.3Q15.6 25.2 16 26.7Q16.4 28.2 16.8 29.3ZM25.7 73.8Q31.4 71.4 31.4 63.9Q31.4 61.4 30.1 59.4Q28.8 57.3 26.7 56.1Q24.5 54.9 21.9 54.9ZM20.1 55.1Q18.5 55.5 17.1 56.6Q15.8 57.7 14.9 59.3Q14.1 60.9 14.1 62.7Q14.1 64.1 14.8 65.7Q15.6 67.2 16.7 68.1Q17.4 68.8 18.2 69.2Q19.1 69.6 19.1 69.9Q19.1 70.1 18.5 70.3Q16.3 69.7 14.5 68.3Q12.8 66.9 11.7 64.8Q10.7 62.8 10.7 60.5Q10.7 58 11.7 55.7Q12.8 53.3 14.6 51.5Q16.4 49.7 18.7 48.7L17 40Q10.3 45.4 7.2 50.7Q4 55.9 4 61Q4 64.8 6 68Q8 71.2 11.4 73.2Q14.8 75.2 19.1 75.2Q20.2 75.2 21.4 75Q22.6 74.8 23.9 74.4Z'],
  4: ['0 0 65.9 100', 'M0 99V1.2H11.4V99ZM17.2 99V1.2H20.8V49.1Q22.6 48.2 24.6 45.6Q26.5 43 28.3 39.5Q30 36 31.3 32.5Q32.6 29.1 32.9 26.4Q33.9 33.2 36.9 37Q39.9 40.9 44.3 40.9Q48.7 40.9 50.9 37.3Q53.1 33.7 53.1 23.2Q53.1 19 52.9 16Q52.6 13 52.1 11.2Q50.8 6.8 48 5Q45.3 3.2 41.1 3.2Q38.8 3.2 37.6 4.2Q36.3 5.1 36.3 6Q36.3 6.7 37 7.6Q37.7 8.6 38.5 9.6Q40.1 11.5 40.1 13.2Q40.1 15.6 38.4 17.5Q36.7 19.4 33.5 19.4Q30.5 19.4 28.6 17.3Q26.7 15.2 26.7 12.2Q26.7 8.6 29.1 5.9Q31.5 3.1 35.4 1.6Q39.2 0 43.7 0Q50 0 55 2.9Q60 5.9 63 11.1Q65.9 16.2 65.9 23Q65.9 27.2 65 30.7Q64.1 34.2 62.1 37.1Q59.5 40.8 55.4 42.9Q51.3 45 46.7 45Q44.5 45 42.2 44.5Q39.9 43.9 37.9 42.9L33.3 50.1L37.9 57.3Q40.1 56.5 42.5 56Q44.8 55.5 47.2 55.5Q52.5 55.5 56.8 58.5Q61.1 61.5 63.5 66.5Q65.9 71.5 65.9 77.6Q65.9 83.7 63 88.8Q60.1 93.9 55.1 97Q50.1 100 43.7 100Q35.5 100 31.1 96.7Q26.7 93.4 26.7 87.8Q26.7 84.8 28.6 82.7Q30.5 80.6 33.5 80.6Q36.7 80.6 38.4 82.5Q40.1 84.4 40.1 86.8Q40.1 88.6 38.5 90.4Q37.6 91.4 36.9 92.3Q36.3 93.2 36.3 93.9Q36.3 95.1 37.6 95.9Q38.8 96.8 41.1 96.8Q47.2 96.8 50.2 92.3Q53.3 87.9 53.3 77.6Q53.3 68.6 51.3 63.9Q49.2 59.3 44.3 59.3Q39.8 59.3 36.9 63.1Q34 66.9 33.1 73.6Q32.2 68.8 30.3 64.3Q28.5 59.8 26 56.3Q23.6 52.7 20.8 50.9V99Z'],
  3: ['0 0 86.6 100', 'M0 97.2Q20.8 83.7 29.8 75Q35.8 69.1 40.4 61.5Q45.1 53.9 47.7 45.6Q50.4 37.2 50.4 28.9Q50.4 21.5 48.2 15.8Q45.9 10.1 41.7 6.9Q37.4 3.6 31.5 3.6Q29.3 3.6 26.8 4.1Q24.4 4.6 21.8 5.6Q16.4 7.6 13.5 10.8Q10.6 14 10.6 16.9Q10.6 18 11.6 18.5Q12.6 19 13.5 19Q14.8 19 16.6 18.5Q17.5 18.3 18.3 18.1Q19.1 18 20 18Q24.8 18 27.8 20.8Q30.8 23.7 30.8 28.3Q30.8 32.8 27 36Q23.3 39.3 18.1 39.3Q12 39.3 7.6 35.4Q3.3 31.5 3.3 25.4Q3.3 18 7.4 12.3Q11.5 6.5 18.6 3.3Q25.7 0 34.3 0Q43.8 0 51.3 4.1Q58.8 8.3 63.3 15.5Q67.7 22.7 67.7 31.8Q67.7 43.7 61.1 54.6Q57.7 60.2 53.4 65.2Q49.1 70.2 42.4 75.4Q35.8 80.6 25.8 86.6Q15.8 92.6 0.9 100ZM79.7 11.4Q82.6 11.4 84.6 13.4Q86.6 15.4 86.6 18.3Q86.6 21.2 84.6 23.1Q82.6 25 79.7 25Q76.8 25 74.8 23.1Q72.8 21.2 72.8 18.3Q72.8 15.4 74.8 13.4Q76.8 11.4 79.7 11.4ZM79.7 38.9Q82.6 38.9 84.6 40.9Q86.6 42.9 86.6 45.8Q86.6 48.7 84.6 50.6Q82.6 52.6 79.7 52.6Q76.8 52.6 74.8 50.6Q72.8 48.7 72.8 45.8Q72.8 42.9 74.8 40.9Q76.8 38.9 79.7 38.9Z'],
};
/** The note of a key, or null. The key right of the L counts as ñ on any keyboard. */
export function noteOfKey(e: KeyboardEvent): string | null {
  if (e.ctrlKey || e.metaKey || e.altKey) return null;
  const k = e.key.toLowerCase();
  for (const [o, keys] of ROWS) {
    const i = keys.indexOf(k);
    if (i >= 0 && k.length === 1) return NOTE_NAMES[i] + o;
  }
  return e.code === 'Semicolon' ? 'si4' : null;
}

const PHONE = '(max-width: 700px), (max-height: 500px)';
export function notePanel(onNote: (n: string) => void, onStore: () => void) {
  /** Hidden notes: only the two buttons show, and nothing plays. */
  let folded = false, placedAt = 0;
  const circles = new Map<string, HTMLElement>();
  const timers = new Map<HTMLElement, ReturnType<typeof setTimeout>>();
  const rows = ROWS.map(([o, keys]) => {
    const clef = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    clef.setAttribute('viewBox', CLEFS[o][0]);
    clef.setAttribute('class', 'nclef');
    clef.innerHTML = `<path d="${CLEFS[o][1]}"/>`;
    return h('div.gtrow', {}, clef, ...LABELS.map((label, i) => {
      const n = NOTE_NAMES[i] + o;
      // a div (not a button): it never takes the keyboard's focus. Each finger plays its own.
      const el = h('div.note', { role: 'button', 'aria-label': `${label} ${o}`, onpointerdown: (e: PointerEvent) => { e.preventDefault(); onNote(n); } },
        h('b', {}, label), h('span', {}, keys[i].toUpperCase()));
      circles.set(n, el);
      return el;
    }));
  });
  const store = h('div.nstore', { role: 'button', title: 'Guardar guitarra (Esc)', onclick: onStore }, 'Guardar guitarra');
  const fold = h('div.nstore', { role: 'button' }) as HTMLElement;
  const setFold = (on: boolean) => { folded = on; el.classList.toggle('folded', on); fold.textContent = on ? 'Aparecer notas' : 'Ocultar notas'; placedAt = 0; };
  fold.onclick = () => setFold(!folded);
  const el = h('div.notes.hidden', { oncontextmenu: (e: Event) => e.preventDefault() }, h('div.nrows', {}, ...rows), h('div.nbtns2', {}, fold, store));
  setFold(false);

  /** Size and place: over the expression bar, clear of the chat (computers) and of the right column. */
  function place() {
    const game = el.parentElement;
    if (!game) return;
    const W = innerWidth, H = innerHeight;
    const rect = (sel: string) => { const r = game.querySelector(sel)?.getBoundingClientRect(); return r?.width ? r : null; };
    const col = rect('.actions'), bar = rect('.exbar'), log = rect('.logbtn');
    const right = (col?.left ?? W) - 6;
    const phone = matchMedia(PHONE).matches, wide = W > H;
    el.classList.toggle('phone', phone);
    el.classList.toggle('side', phone && wide);
    const gap = phone ? 4 : 8, clef = phone ? 18 : 30;
    const rowW = (d: number) => clef + 7 * (d + gap);
    let d: number, cx: number, bottom = H - (bar?.top ?? H - 60) + (phone ? 6 : 10);
    if (!phone) {
      const chat = rect('.chatpanel');
      const left = chat && chat.bottom > H - bottom - 200 ? chat.right + 10 : 8;
      d = Math.max(30, Math.min(52, Math.floor((right - left - 16 - clef) / 7 - gap)));
      const half = rowW(d) / 2 + 8;
      cx = Math.max(left + half, Math.min(right - half, W / 2));
    } else if (wide) {
      const left = (log?.right ?? 46) + 6, side = 84; // the "Guardar" button goes beside the rows
      d = Math.max(30, Math.min(40, Math.floor((right - left - side - clef) / 7 - gap), Math.floor((H * 0.5 - 22 - bottom - 2 * gap) / 3))); // below your character
      cx = (left + right) / 2;
    } else {
      bottom = Math.max(bottom, H - (log?.top ?? H - 90) + 6);
      const fit = (r: number) => Math.min(44, Math.floor((r - 6 - clef) / 7 - gap));
      let r = right;
      d = fit(r);
      // a very narrow phone: the whole width, when the right column ends above the panel
      if (d < 34 && (!col || col.bottom < H - bottom - 3 * 38 - 40)) { r = W - 6; d = fit(r); }
      d = Math.max(28, d);
      cx = (6 + r) / 2;
    }
    el.style.setProperty('--d', `${d}px`); el.style.setProperty('--gap', `${gap}px`); el.style.setProperty('--clef', `${clef}px`);
    el.style.left = `${Math.round(cx)}px`; el.style.bottom = `${Math.round(bottom)}px`;
  }
  return {
    el,
    /** The notes can be played (shown, not hidden by the player). */
    isOpen: () => !el.classList.contains('hidden') && !folded,
    /** Called every frame: shows or hides it, and follows what changes around it (the chat, the window). */
    show(on: boolean, now: number) {
      if (on && (el.classList.contains('hidden') || now - placedAt > 250)) { placedAt = now; el.classList.remove('hidden'); place(); }
      else if (!on) el.classList.add('hidden');
    },
    /** The circle sinks for a moment. */
    press(n: string) {
      const c = circles.get(n);
      if (!c) return;
      c.classList.add('down');
      clearTimeout(timers.get(c));
      timers.set(c, setTimeout(() => c.classList.remove('down'), 100));
    },
  };
}
