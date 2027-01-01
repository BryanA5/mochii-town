/**
 * Background music: a calm lo-fi / ambient piano, made in the browser with Web Audio (no files).
 * Slow seventh chords rolled like a felt piano, a soft bass, a few loose melody notes from the
 * pentatonic scale, a long reverb and a little vinyl hiss. It loops forever; each round the melody
 * changes a bit, so it never sounds like a short clip repeating.
 *
 * Browsers only allow sound after a click or a key: start() is called on the first one.
 */

import escuela from '../../assets/musica/escuela.mp3?url';
import restaurante from '../../assets/musica/restaurante.mp3?url';

/**
 * Places with their own music (by map) instead of the piano: a recording, downloaded the first time you go in. from and
 * loop (s): the round it repeats; the file goes on a little after it with its own beginning, so the seam is not heard.
 */
const THEMES: Record<string, { url: string; from: number; loop: number; gain: number }> = {
  restaurante: { url: restaurante, from: 0.2, loop: 64, gain: 0.8 },
  escuela: { url: escuela, from: 0.2, loop: 60, gain: 0.34 },
};
const VOL_KEY = 'ht.vol';
const BPM = 64;
const BEAT = 60 / BPM;
const BEATS_PER_CHORD = 8;

/** [bass, chord notes] in MIDI. Fmaj7 – Em7 – Dm7 – Cmaj7, then Fmaj7 – Em7 – Am7 – Gsus. */
const CHORDS: [number, number[]][] = [
  [41, [57, 60, 64]],
  [40, [55, 59, 62]],
  [38, [57, 60, 65]],
  [36, [55, 59, 64]],
  [41, [57, 60, 64]],
  [40, [55, 59, 62]],
  [45, [55, 60, 64]],
  [43, [55, 60, 62]],
];
/** C major pentatonic, high (the melody). */
const MELODY = [72, 74, 76, 79, 81, 84];

const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

/**
 * Phones and tablets: the whole loop (one minute) is made once ahead of time and played as a
 * recording, so the audio never stutters while the game draws. Computers play it live.
 */
const LITE = matchMedia('(pointer: coarse)').matches;

export class Music {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  /** The piano's own volume, under the master: down while a place's music plays. */
  private piano: GainNode | null = null;
  private theme: string | null = null;
  private playing: { name: string; src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private tapes = new Map<string, Promise<AudioBuffer>>();
  private timer = 0;
  private nextTime = 0;
  private step = 0;
  private vol: number;
  private listeners = new Set<(v: number) => void>();

  constructor() {
    const v = Number(localStorage.getItem(VOL_KEY));
    this.vol = localStorage.getItem(VOL_KEY) === null || !Number.isFinite(v) ? 0.4 : Math.max(0, Math.min(1, v));
  }

  get volume() { return this.vol; }

  /** 0..1. Saved; at 0 the sound stops (and costs nothing). */
  setVolume(v: number) {
    this.vol = Math.max(0, Math.min(1, v));
    localStorage.setItem(VOL_KEY, String(this.vol));
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.gainFor(this.vol), this.ctx.currentTime, 0.1);
    if (this.vol > 0) this.start(); else void this.ctx?.suspend();
    if (this.vol > 0 && this.ctx?.state === 'suspended') void this.ctx.resume();
    for (const f of this.listeners) f(this.vol);
  }
  /** Called when the volume changes (to keep every slider in step). */
  onChange(f: (v: number) => void) { this.listeners.add(f); return () => this.listeners.delete(f); }

  private gainFor(v: number) { return v * v * 0.55; }

  /** Starts the music (after a user gesture). Does nothing at volume 0 or if already playing. */
  start() {
    if (this.vol <= 0) return;
    // 'interrupted' (iPhone, after a call or another app) also comes back here
    if (this.ctx) { if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    // "playback": a bigger audio buffer, so a busy phone does not stutter
    const ctx = new AC({ latencyHint: 'playback' });
    this.ctx = ctx;
    const master = ctx.createGain();
    master.gain.value = 0;
    master.gain.setTargetAtTime(this.gainFor(this.vol), ctx.currentTime, 1.5); // fade in
    this.master = master;
    const piano = ctx.createGain();
    piano.gain.value = this.theme ? 0 : 1;
    piano.connect(master);
    this.piano = piano;
    void this.playTheme();
    if (LITE) { master.connect(ctx.destination); void this.prerender(ctx, piano); return; }
    // warm: the highs rolled off, like an old recording
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass'; tone.frequency.value = 2600; tone.Q.value = 0.3;
    tone.connect(piano);
    master.connect(ctx.destination);
    // a long, soft reverb (made from decaying noise)
    const verb = ctx.createConvolver();
    verb.buffer = this.impulse(ctx, 4.5);
    const wet = ctx.createGain(); wet.gain.value = 0.55;
    verb.connect(wet).connect(tone);
    this.dry = ctx.createGain(); this.dry.gain.value = 0.75;
    this.dry.connect(tone);
    this.dry.connect(verb);
    this.vinyl(ctx, tone);
    this.nctx = ctx;
    this.nextTime = ctx.currentTime + 0.3;
    this.step = 0;
    this.timer = window.setInterval(() => this.schedule(), 400);
    this.schedule();
  }
  /** The music of this map: its own, or the piano. One fades out while the other comes in. */
  setPlace(map: string) {
    const theme = Object.hasOwn(THEMES, map) ? map : null;
    if (theme === this.theme) return;
    this.theme = theme;
    void this.playTheme();
  }
  private async playTheme() {
    const ctx = this.ctx, master = this.master, piano = this.piano, name = this.theme;
    if (!ctx || !master || !piano) return; // start() calls it again
    const old = this.playing;
    if (old && old.name !== name) {
      this.playing = null;
      old.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.35);
      old.src.stop(ctx.currentTime + 2.5);
    }
    if (!name) { piano.gain.setTargetAtTime(1, ctx.currentTime, 0.8); return; }
    if (this.playing) return;
    const th = THEMES[name];
    let tape = this.tapes.get(name);
    if (!tape) this.tapes.set(name, (tape = fetch(th.url).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); }).then((b) => ctx.decodeAudioData(b))));
    let buffer: AudioBuffer;
    // it could not be downloaded: the piano goes on
    try { buffer = await tape; } catch { this.tapes.delete(name); if (this.ctx === ctx) piano.gain.setTargetAtTime(1, ctx.currentTime, 0.8); return; }
    if (this.ctx !== ctx || this.theme !== name || this.playing) return; // left meanwhile
    piano.gain.setTargetAtTime(0, ctx.currentTime, 0.35);
    const src = ctx.createBufferSource(), gain = ctx.createGain();
    src.buffer = buffer; src.loop = true; src.loopStart = th.from; src.loopEnd = th.from + th.loop;
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(th.gain, ctx.currentTime, 0.5);
    src.connect(gain).connect(master);
    src.start();
    this.playing = { name, src, gain };
  }
  private dry: GainNode | null = null;
  /** The context notes are made in: the live one, or the offline one while pre-rendering. */
  private nctx: BaseAudioContext | null = null;

  /** Makes one full round of the music offline, then loops it (its reverb tail wraps to the start). */
  private async prerender(ctx: AudioContext, out: AudioNode) {
    const sr = ctx.sampleRate, steps = CHORDS.length * BEATS_PER_CHORD, loop = steps * BEAT, tail = 5;
    const off = new OfflineAudioContext(2, Math.ceil(sr * (loop + tail)), sr);
    const tone = off.createBiquadFilter();
    tone.type = 'lowpass'; tone.frequency.value = 2600; tone.Q.value = 0.3;
    tone.connect(off.destination);
    const verb = off.createConvolver();
    verb.buffer = this.impulse(off, 4.5);
    const wet = off.createGain(); wet.gain.value = 0.55;
    verb.connect(wet).connect(tone);
    const dry = off.createGain(); dry.gain.value = 0.75;
    dry.connect(tone); dry.connect(verb);
    this.nctx = off; this.dry = dry;
    for (let s = 0; s < steps; s++) this.beat(s, s * BEAT);
    this.nctx = null; this.dry = null;
    const r = await off.startRendering();
    if (this.ctx !== ctx) return; // stopped meanwhile
    const n = Math.floor(sr * loop), buf = ctx.createBuffer(2, n, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = r.getChannelData(ch), o = buf.getChannelData(ch);
      o.set(d.subarray(0, n));
      for (let i = n; i < d.length; i++) o[i - n] += d[i];
    }
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    src.connect(out);
    this.vinyl(ctx, out);
    src.start();
  }

  stop() {
    clearInterval(this.timer);
    void this.ctx?.close();
    this.playing = null; this.tapes.clear(); this.piano = null;
    this.ctx = null; this.master = null; this.dry = null; this.nctx = null;
    this.listeners.clear();
  }

  /** Schedules the notes of the next second or so (one beat at a time). */
  private schedule() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    while (this.nextTime < ctx.currentTime + 2.5) {
      if (!this.playing) this.beat(this.step, this.nextTime); // nobody hears the piano under a place's own music
      this.nextTime += BEAT;
      this.step++;
    }
  }

  private beat(step: number, t: number) {
    const ci = Math.floor(step / BEATS_PER_CHORD) % CHORDS.length;
    const b = step % BEATS_PER_CHORD;
    const [bass, notes] = CHORDS[ci];
    // a little human timing
    const sw = () => (Math.random() - 0.5) * 0.03;
    if (b === 0) {
      this.note(bass, t + sw(), 0.32, 6);
      this.note(bass + 12, t + 0.02 + sw(), 0.12, 5);
      // the chord rolled from the bottom up
      notes.forEach((n, i) => this.note(n, t + 0.09 + i * 0.07 + sw(), 0.17, 5));
    } else if (b === 4) {
      // the chord again, softer, sometimes only part of it
      notes.forEach((n, i) => { if (i === 0 || Math.random() < 0.7) this.note(n, t + i * 0.05 + sw(), 0.1, 4); });
    } else if (b === 6 && Math.random() < 0.5) {
      this.note(bass + 7, t + sw(), 0.12, 4);
    }
    // the melody: loose notes, more often near the chord's notes, silence most of the time
    if (b !== 0 && Math.random() < 0.32) {
      const near = MELODY.filter((m) => notes.some((n) => (m - n) % 12 === 0));
      const pool = Math.random() < 0.6 && near.length ? near : MELODY;
      const m = pool[Math.floor(Math.random() * pool.length)];
      this.note(m, t + (Math.random() < 0.3 ? BEAT / 2 : 0) + sw(), 0.07 + Math.random() * 0.05, 3.5);
    }
  }

  /** One felt-piano note: a soft hammer, a few harmonics, a long fading tail. */
  private note(midi: number, t: number, vel: number, len: number) {
    const ctx = this.nctx, out = this.dry;
    if (!ctx || !out) return;
    t = Math.max(t, ctx.currentTime);
    const f = hz(midi);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vel, t + 0.012);
    g.gain.exponentialRampToValueAtTime(vel * 0.35, t + 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    // the higher the note, the brighter it starts; it darkens as it fades
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(5000, f * 6), t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(300, f * 1.5), t + len * 0.6);
    lp.connect(g).connect(out);
    const parts: [OscillatorType, number, number, number][] = [
      ['sine', 1, 1, 0], ['sine', 1, 0.5, 4], ['triangle', 2, 0.22, -3], ['sine', 3, 0.08, 2], ['sine', 4, 0.04, 0],
    ];
    for (const [type, mul, amp, cents] of parts) {
      const o = ctx.createOscillator();
      o.type = type; o.frequency.value = f * mul; o.detune.value = cents;
      const a = ctx.createGain(); a.gain.value = amp;
      o.connect(a).connect(lp);
      o.start(t); o.stop(t + len + 0.1);
    }
  }

  private impulse(ctx: BaseAudioContext, secs: number) {
    const n = Math.floor(ctx.sampleRate * secs), buf = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.6);
    }
    return buf;
  }

  /** A quiet hiss with an odd crackle, looping (four seconds of noise). */
  private vinyl(ctx: AudioContext, out: AudioNode) {
    const n = ctx.sampleRate * 4, buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) {
      d[i] = (Math.random() * 2 - 1) * 0.012;
      if (Math.random() < 0.00012) { const k = Math.random() * 0.35; for (let j = 0; j < 30 && i + j < n; j++) d[i + j] += k * (1 - j / 30) * (j % 2 ? -1 : 1); }
    }
    const src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = 0.5;
    const g = ctx.createGain(); g.gain.value = 0.5;
    src.connect(bp).connect(g).connect(out);
    src.start();
  }
}
