/**
 * The sled race on screen: the slope, the riders, the bar with everyone's face, the end panel; and the sleds waiting at
 * the top of the mountain. The race itself (track, ride, times) is in shared/src/trineos.ts: this only draws it.
 * Art: assets/trineos/ (tools/trineos/), the slope goes down to the right, 2 px across for each px down.
 */
import './trineos.css';
import { ask, h } from './dom.ts';
import { tr } from './idioma.ts';
import { drawCharacter, getFrame } from './sprites.ts';
import { gameVolume } from './volume.ts';
import { PIECES } from './trineos.gen.ts';
import { PAD_X, PAD_TOP, ANCHOR_X, ANCHOR_Y, poseHead, type Appearance } from '../../shared/src/character.ts';
import { buildTrack, laneOf, seeded, standings, Ride, FALL_S, LANES, NOSE, SPEED, TICKS, TRACK_LEN, RUNOUT, type Piece, type Rider } from '../../shared/src/trineos.ts';

const ART = import.meta.glob('../../assets/trineos/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
/** From the map: trees and bushes beside the track. */
const DECOR = import.meta.glob(['../../assets/mapa/objetos/{pino-chico,pino-mediano,pino-nevado-chico,arbolito-joven,arbusto-nevado-chico,arbusto-nevado,roca-nevada-chica,matorral,tocon}.png'], { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const SND = import.meta.glob('../../assets/efectos/sonidos/{trineo-*,telesilla}.wav', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

const IMG = new Map<string, HTMLImageElement>();
let loading: Promise<void> | null = null;
/** Loads the race's pictures (once). */
export function loadSleds(): Promise<void> {
  return (loading ??= Promise.all(Object.entries({ ...ART, ...DECOR }).map(([path, url]) => new Promise<void>((ok, bad) => {
    const im = new Image();
    im.onload = () => { IMG.set(path.slice(path.lastIndexOf('/') + 1, -4), im); ok(); };
    im.onerror = () => bad(new Error(`Falta ${path}`));
    im.src = url;
  }))).then(() => undefined, (e) => { loading = null; throw e; }));
}

// ---------------- sounds
export type SledSound = 'carril' | 'choque' | 'hielo' | 'salto' | 'nieve' | 'cuenta' | 'ya' | 'meta';
const soundUrl = (n: string) => SND[`../../assets/efectos/sonidos/${n}.wav`];
export function sledSound(name: SledSound, vol = 1) {
  const v = Math.max(0, Math.min(1, vol * gameVolume.volume)), url = soundUrl(`trineo-${name}`);
  if (v < 0.02 || !url) return;
  const a = new Audio(url);
  a.volume = v;
  void a.play().catch(() => {});
}
/** A sound that goes on (sliding, the chairlift's motor): set(0..1) every frame; 0 stops it. */
export class LoopSound {
  private a: HTMLAudioElement | null = null;
  private v = 0;
  private readonly name: string;
  constructor(name: 'trineo-deslizar' | 'telesilla') { this.name = name; }
  set(vol: number) {
    const to = Math.max(0, Math.min(1, vol * gameVolume.volume));
    this.v += (to - this.v) * 0.18;
    if (this.v < 0.01 && to === 0) { this.v = 0; if (this.a && !this.a.paused) this.a.pause(); return; }
    const url = soundUrl(this.name);
    if (!url) return;
    this.a ??= Object.assign(new Audio(url), { loop: true });
    this.a.volume = this.v;
    if (this.a.paused) void this.a.play().catch(() => {});
  }
  stop() { this.v = 0; this.a?.pause(); }
}

// ---------------- a rider on their sled
/** The sleds' colors, by lane (or by place at the top). */
export const SLED_COLORS = ['rojo', 'azul', 'verde', 'amarillo'] as const;
export const SLED_HEX = ['#e85c54', '#60a0ea', '#6cc476', '#fad25c'];
/** The sled's middle on the ground, in the character's 80x80 frame: that point goes at (x, y). */
const MID_X = 51, MID_Y = 70;

/**
 * A sled with its middle at (x, y) (px of ctx), and the rider if there is one. For the places at the top of the
 * mountain too: draw it sorted by y with the characters. shake: 1 px bumps while it slides.
 */
export function drawSled(ctx: CanvasRenderingContext2D, color: number, app: Appearance | null, x: number, y: number, scale: number, o: { face?: Parameters<typeof drawCharacter>[9]; shadow?: boolean; z?: number } = {}) {
  const name = SLED_COLORS[color % SLED_COLORS.length], back = IMG.get(`trineo-${name}-atras`), front = IMG.get(`trineo-${name}-frente`), sh = IMG.get('sombra-trineo');
  if (!back || !front) return;
  if (o.shadow !== false && sh) {
    const [ax, ay] = PIECES['sombra-trineo'];
    ctx.globalAlpha = 0.24;
    ctx.drawImage(sh, x - ax * scale, y - ay * scale, sh.width * scale, sh.height * scale);
    ctx.globalAlpha = 1;
  }
  const fy = y - (o.z ?? 0) * scale, x0 = x - (MID_X + PAD_X) * scale, y0 = fy - (MID_Y + PAD_TOP) * scale;
  ctx.drawImage(back, x0, y0, back.width * scale, back.height * scale);
  if (app) drawCharacter(ctx, app, 'lieSled', x + (ANCHOR_X - MID_X) * scale, fy + (ANCHOR_Y - MID_Y) * scale, scale, 1, false, 0, { ...o.face, noShadow: true });
  ctx.drawImage(front, x0, y0, front.width * scale, front.height * scale);
}
/** How high the top of the rider's head is over the sled's middle (for names). */
export const SLED_HEAD = 62;

// ---------------- the race
export interface RacePlayer { id: string; name: string; app: Appearance }
export interface RaceOptions {
  /** Where the race goes (it covers it). */
  root: HTMLElement;
  /** By lane, as in 'trineoInicio'. */
  players: RacePlayer[];
  /** Your id. */
  me: string;
  seed: number;
  /** ms to the start (from 'trineoInicio'). */
  ms: number;
  /** A lane change of yours: send it ({ t: 'trineo', op: 'carril', k, c }). */
  onLane: (k: number, c: number) => void;
  /** You want to leave (the end panel, or the X): send { t: 'trineo', op: 'salir' } and close(). */
  onExit: () => void;
  /** The light now, 0..1 each: [1, 1, 1] by day (Lighting's ambient color), so it gets dark here too. */
  ambient?: () => [number, number, number];
}

const LANE = 36, EDGE = 78;
/** The standing head's corner in the frame (for the faces). */
const [HX, HY] = poseHead('stand');
const laneV = (l: number) => (l - (LANES - 1) / 2) * LANE;
const TILE = 256, TILE_TOP = 120;
const SNOW_OUT = '#dde6f6';
interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; c: string; s: number }
interface Runner { p: RacePlayer; i: number; ride: Ride; r: Rider; tick: number; seen: number; pos: number | null; ms: number | null; gone: boolean; /** Moved aside (px) when someone else is on the same spot. */ side: number }
const fmt = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}.${Math.floor((ms % 1000) / 100)}`;

export class SledRace {
  private readonly o: RaceOptions;
  private readonly track: Piece[];
  private readonly runners: Runner[];
  private readonly mine: Runner;
  private readonly start: number;
  private readonly el: HTMLElement;
  private readonly cv = h('canvas.pixel', {}) as HTMLCanvasElement;
  private readonly panel = h('div.sled-end.hidden', {});
  private readonly hint = h('div.sled-hint', {});
  private readonly slide = new LoopSound('trineo-deslizar');
  private readonly decor: { u: number; v: number; im: string; flip: boolean }[] = [];
  private bits: Bit[] = [];
  private raf = 0;
  private last = 0;
  private count = 99;
  private cam = 0;
  private zoomOut = 0;
  /** Who the camera follows (you, until you arrive and choose to watch). */
  private watch: Runner;
  private down: number | null = null;
  private closed = false;
  private readonly off: (() => void)[] = [];

  constructor(o: RaceOptions) {
    this.o = o;
    this.track = buildTrack(o.seed);
    this.start = performance.now() + o.ms;
    this.runners = o.players.map((p, i) => { const ride = new Ride(this.track, laneOf(i, o.players.length)); return { p, i, ride, r: ride.r, tick: 0, seen: -1, pos: null, ms: null, gone: false, side: 0 }; });
    this.mine = this.runners.find((r) => r.p.id === o.me) ?? this.runners[0];
    this.watch = this.mine;
    this.makeDecor(o.seed);

    const touch = matchMedia('(pointer: coarse)').matches;
    const btn = (d: number, s: string, t: string) => h('button.sled-btn' + (d < 0 ? '.l' : '.r'), { title: t, onpointerdown: (e: PointerEvent) => { e.preventDefault(); e.stopPropagation(); this.move(d); } }, s);
    this.hint.textContent = touch ? 'Toca ◀ ▶ (o cada lado de la pantalla) para cambiar de carril' : 'Usa ← → (o A y D) para cambiar de carril';
    this.el = h('div.sled-race', {}, this.cv, this.hint,
      touch ? btn(-1, '◀', 'Carril de abajo') : null, touch ? btn(1, '▶', 'Carril de arriba') : null,
      h('button.sled-x', { title: 'Salir de la carrera', onclick: () => ask('¿Salir de la carrera?', () => this.o.onExit()) }, '✕'), this.panel);
    o.root.append(this.el);
    // a chat left open under the race would take the lane keys
    if ((document.activeElement as HTMLElement | null)?.closest?.('input, textarea')) (document.activeElement as HTMLElement).blur();
    const on = <K extends keyof WindowEventMap>(k: K, f: (e: WindowEventMap[K]) => void) => { window.addEventListener(k, f as EventListener, true); this.off.push(() => window.removeEventListener(k, f as EventListener, true)); };
    on('keydown', (e) => {
      if ((e.target as HTMLElement)?.closest?.('input, textarea')) return;
      const k = e.key.toLowerCase();
      const d = k === 'arrowright' || k === 'arrowup' || k === 'd' || k === 'w' ? 1 : k === 'arrowleft' || k === 'arrowdown' || k === 'a' || k === 's' ? -1 : 0;
      if (!d) return;
      e.preventDefault(); e.stopPropagation();
      if (!e.repeat) this.move(d);
    });
    // a tap on a side of the screen, or a swipe
    this.cv.onpointerdown = (e) => { this.down = e.clientX; };
    this.cv.onpointerup = (e) => {
      if (this.down === null) return;
      const dx = e.clientX - this.down; this.down = null;
      this.move(Math.abs(dx) > 24 ? Math.sign(dx) : e.clientX < window.innerWidth / 2 ? -1 : 1);
    };
    void loadSleds().then(() => { if (!this.closed) this.raf = requestAnimationFrame(this.frame); });
  }

  // ---------------- messages
  /** 'trineoCarril' (yours comes back only if the server had to move it). */
  change(id: string, k: number, c: number) {
    const w = this.runners.find((r) => r.p.id === id);
    if (!w) return;
    if (w === this.mine) { let i = w.ride.changes.length - 1; while (i >= 0 && !(w.ride.changes[i].c === c && w.ride.changes[i].k <= k)) i--; if (i >= 0) w.ride.changes.splice(i, 1); }
    w.ride.change(k, c);
    w.r = w.ride.r;
  }
  /** 'trineoMeta' */
  arrive(id: string, ms: number, pos: number) {
    const w = this.runners.find((r) => r.p.id === id);
    if (!w) return;
    w.ms = ms; w.pos = pos;
    this.showEnd();
  }
  /** 'trineoSale' */
  leave(id: string) {
    const w = this.runners.find((r) => r.p.id === id);
    if (w) { w.gone = true; if (this.watch === w) this.watch = this.mine; this.showEnd(); }
  }
  close() {
    this.closed = true;
    cancelAnimationFrame(this.raf);
    this.slide.stop();
    for (const f of this.off) f();
    this.el.remove();
  }

  // ---------------- your lane
  private move(d: number) {
    const w = this.mine, tick = this.tickNow(), r = w.ride.goTo(Math.max(0, tick));
    if (tick < 0 || r.fall > 0 || r.done !== null) return;
    const to = Math.max(0, Math.min(LANES - 1, r.lane + d));
    if (to === r.lane) return;
    w.ride.change(tick, to);
    this.o.onLane(tick, to);
    sledSound('carril', 0.6);
    this.hint.classList.add('off');
  }
  private tickNow() { return Math.floor(((performance.now() - this.start) * TICKS) / 1000); }

  // ---------------- end panel
  private folded = false;
  private showEnd() {
    const m = this.mine;
    if (m.pos === null) return;
    const live = this.runners.filter((w) => !w.gone), racing = live.filter((w) => w.pos === null);
    const solo = this.runners.length === 1;
    const rows = [...live.filter((w) => w.pos !== null).sort((a, b) => a.pos! - b.pos!), ...racing];
    const face = (w: Runner) => { const c = h('canvas.pixel', { width: 34, height: 34 }) as HTMLCanvasElement; this.head(c.getContext('2d')!, w, 17, 17, 1); return c; };
    this.panel.replaceChildren(
      h('h2', {}, solo ? '¡Llegaste a la meta!' : m.pos === 1 ? '¡Ganaste la carrera!' : `Llegaste en ${m.pos}.º lugar`),
      h('div.sled-rows', {}, ...rows.map((w) => h('div.sled-row' + (w === m ? '.me' : ''), {},
        h('b', {}, w.pos === null ? '–' : `${w.pos}.º`), face(w), h('span', {}, w.p.name), h('i', {}, w.ms === null ? 'bajando…' : fmt(w.ms))))),
      h('div.askbtns', {},
        racing.length ? h('button.btn.ghost', { onclick: () => { this.folded = true; this.watch = racing.sort((a, b) => b.r.u - a.r.u)[0]; this.panel.classList.add('fold'); } }, 'Ver a los demás') : null,
        h('button.btn.green', { onclick: () => this.o.onExit() }, 'Volver a la cima')));
    if (!racing.length && this.folded) { this.folded = false; this.panel.classList.remove('fold'); }
    if (this.panel.classList.contains('hidden')) setTimeout(() => this.panel.classList.remove('hidden'), 1100);
  }

  // ---------------- things beside the track
  private makeDecor(seed: number) {
    const rnd = seeded(seed ^ 0x5a17), pick = <T,>(l: T[]) => l[Math.floor(rnd() * l.length)];
    for (let u = -420; u < TRACK_LEN + 1100; u += 34 + rnd() * 60) {
      if (rnd() < 0.5) this.decor.push({ u, v: EDGE + 15 + rnd() * 5, im: pick(['pino-chico', 'arbolito-joven', 'pino-chico', 'matorral']), flip: rnd() < 0.5 });
      // below: nothing tall near the track, it would cover the riders
      const v = -EDGE - 34 - rnd() * 250;
      this.decor.push({ u: u + rnd() * 30, v, im: v < -EDGE - 185 ? pick(['pino-nevado-chico', 'pino-mediano', 'pino-chico']) : v < -EDGE - 74 ? pick(['pino-chico', 'arbolito-joven', 'arbusto-nevado', 'roca-nevada-chica']) : pick(['matorral', 'arbusto-nevado-chico', 'roca-nevada-chica', 'tocon']), flip: rnd() < 0.5 });
    }
  }

  // ---------------- drawing
  private frame = (now: number) => {
    if (this.closed) return;
    this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min(0.05, (now - (this.last || now)) / 1000); this.last = now;
    const secs = (performance.now() - this.start) / 1000, tick = Math.max(0, Math.floor(secs * TICKS));
    for (const w of this.runners) if (!w.gone) w.r = w.ride.goTo(tick);
    // 3, 2, 1
    const c = secs < 0 ? Math.min(3, Math.ceil(-secs)) : 0;
    if (c < this.count) { if (this.count !== 99 || c === 3) sledSound(c ? 'cuenta' : 'ya'); this.count = c; }
    for (const w of this.runners) {
      this.events(w);
      // two on the same spot: a bit to each side, so both can be seen
      const near = this.runners.filter((o) => o !== w && !o.gone && Math.abs(o.r.at - w.r.at) < 0.5 && Math.abs(o.r.u - w.r.u) < 60);
      const to = Math.max(-13, Math.min(13, near.reduce((t, o) => t + (o.i < w.i ? 9 : -9), 0)));
      w.side += (to - w.side) * Math.min(1, dt * 7);
    }

    // the screen: an integer number of device px per art px
    const cv = this.cv, dpr = window.devicePixelRatio || 1, W = Math.round(window.innerWidth * dpr), H = Math.round(window.innerHeight * dpr);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const scale = Math.max(1, Math.floor(W > H ? Math.min(W / 520, H / 280) : Math.min(W / 270, H / 330)));
    const vw = Math.ceil(W / scale), vh = Math.ceil(H / scale), ctx = cv.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    // the camera goes with the rider (even u: whole pixels) and falls behind a bit when they speed up
    const w0 = this.watch.r, sub = secs > 0 ? (secs * TICKS - tick) / TICKS : 0, uNow = w0.u + w0.speed * sub;
    const lead = Math.max(-26, Math.min(40, (w0.speed - SPEED) * 0.22));
    this.zoomOut += (lead - this.zoomOut) * Math.min(1, dt * 3);
    const target = uNow - this.zoomOut;
    this.cam = Math.abs(target - this.cam) > 700 ? target : this.cam + (target - this.cam) * Math.min(1, dt * 14);
    const cam = Math.round(this.cam / 2) * 2;
    const cx = Math.round(vw * (W > H ? 0.3 : 0.34)), cy = Math.round(vh * (W > H ? 0.47 : 0.4));
    const X = (u: number, v: number) => Math.round(cx + u - cam + v), Y = (u: number, v: number, z = 0) => Math.round(cy + (u - cam - v) / 2 - z);
    const put = (im: HTMLImageElement | undefined, x: number, y: number, flip = false) => {
      if (!im || x > vw || y > vh || x + im.width < 0 || y + im.height < 0) return;
      if (!flip) { ctx.drawImage(im, x * scale, y * scale, im.width * scale, im.height * scale); return; }
      ctx.save(); ctx.translate((x + im.width) * scale, y * scale); ctx.scale(-1, 1); ctx.drawImage(im, 0, 0, im.width * scale, im.height * scale); ctx.restore();
    };
    const piece = (n: string, u: number, v: number, z = 0) => { const a = PIECES[n]; put(IMG.get(n), X(u, v) - a[0], Y(u, v, z) - a[1]); };

    // far away: the sky and the valley move slowly
    const far = IMG.get('fondo')!, fy = Math.min(0, cy - 176), k = Math.max(0, Math.min(1, cam / (TRACK_LEN + RUNOUT)));
    ctx.fillStyle = '#5fa8e4'; ctx.fillRect(0, 0, W, H);
    const fx = -Math.round(k * Math.max(0, far.width - vw));
    for (let x = fx; x < vw; x += far.width) put(far, x, Math.max(fy, cy - 176));
    // the slope
    const strip = IMG.get('pista')!, n0 = Math.floor((cam - cx - 40) / TILE), n1 = Math.ceil((cam + vw - cx) / TILE);
    ctx.fillStyle = SNOW_OUT;
    for (let n = n0 - 1; n <= n1; n++) {
      const x = cx + n * TILE - cam, y = cy + (n * TILE - cam) / 2 - TILE_TOP, yb = y + TILE / 2 + 200;
      if (yb < vh) ctx.fillRect(x * scale, yb * scale, TILE * scale, (vh - yb) * scale);
      put(strip, x, y);
    }
    const u0 = cam - cx - 120, u1 = cam + vw - cx + 260, seen = (u: number) => u > u0 && u < u1;
    // flat things: the lines, the ice, the tracks
    if (seen(NOSE)) piece('linea-salida', NOSE + 4, 0);
    if (seen(TRACK_LEN)) piece('linea-meta', TRACK_LEN + 10, 0);
    for (const p of this.track) if (p.kind === 'hielo' && seen(p.u)) for (const l of p.lanes) piece(`hielo-${1 + (p.v % 2)}`, p.u + 16, laneV(l));

    // the rest, from back to front: further down the slope and lower lanes are nearer
    const list: [key: number, draw: () => void][] = [];
    const at = (u: number, v: number, draw: () => void) => list.push([u - v, draw]);
    for (let u = Math.floor(u0 / 64) * 64; u < u1; u += 64) at(u, EDGE + 12, () => piece('banderines', u, EDGE + 12));
    for (const d of this.decor) if (seen(d.u)) { const im = IMG.get(d.im); if (im) at(d.u, d.v, () => put(im, X(d.u, d.v) - (im.width >> 1), Y(d.u, d.v) - im.height + 2, d.flip)); }
    if (seen(0)) for (let l = 0; l <= LANES; l++) at(-14, laneV(l) - LANE / 2, () => piece('poste-salida', -6, laneV(l) - LANE / 2));
    for (const p of this.track) {
      if (!seen(p.u) || p.kind === 'hielo') continue;
      if (p.kind === 'tronco') {
        // in one piece per lane, so a rider goes behind or in front of the right part
        const im = IMG.get('tronco')!, [ax, ay] = PIECES.tronco, x = X(p.u, 0) - ax, y = Y(p.u, 0) - ay;
        for (let l = 0; l < LANES; l++) {
          const a = l ? ax + laneV(l) - LANE / 2 : 0, b = l < LANES - 1 ? ax + laneV(l) + LANE / 2 : im.width;
          // the sleds go over the ramps: those lanes are drawn earlier
          at(p.u - (p.lanes.includes(l) ? 81 : 0), laneV(l), () => { if (x + a < vw && x + b > 0) ctx.drawImage(im, a, 0, b - a, im.height, (x + a) * scale, y * scale, (b - a) * scale, im.height * scale); });
        }
        for (const l of p.lanes) {
          at(p.u - 80, laneV(l), () => piece('rampa', p.u, laneV(l)));
          at(p.u - 20, laneV(l) + 17, () => piece('bandera-azul', p.u - 8, laneV(l) + 19));
          at(p.u - 6, laneV(l) - 19, () => piece('bandera-azul', p.u - 8, laneV(l) - 19));
        }
      } else for (const l of p.lanes) at(p.kind === 'roca' ? p.u : p.u - 60, laneV(l), () => piece(p.kind === 'roca' ? `roca-${1 + ((p.v + l) % 3)}` : `monticulo-${1 + ((p.v + l) % 2)}`, p.u, laneV(l)));
    }
    if (seen(TRACK_LEN)) at(TRACK_LEN, EDGE + 10, () => piece('meta-atras', TRACK_LEN, 0));
    if (seen(40)) at(40, EDGE + 10, () => piece('salida-atras', 40, 0));
    const names: [string, number, number, boolean][] = [];
    for (const w of this.runners) {
      if (w.gone) continue;
      const r = w.r, u = Math.round(secs > 0 ? r.u + r.speed * sub : r.u), v = laneV(r.at) + Math.round(w.side);
      if (!seen(u)) continue;
      const z = this.height(u, r);
      if (r.fall <= 0 && r.done === null && r.speed > 40) this.spray(u, v, z, r, dt);
      // sharing your spot, the others stay behind you
      const on = w === this.mine && this.runners.some((o) => o !== w && !o.gone && Math.abs(o.r.at - r.at) < 0.6 && Math.abs(o.r.u - r.u) < 60);
      at(u + (on ? 34 : 4), v, () => this.rider(ctx, w, X(u, v), Y(u, v), z, scale, now));
      names.push([w.p.name, X(u, v) - 14, Y(u, v, z) - SLED_HEAD, w === this.mine]);
    }
    list.sort((a, b) => a[0] - b[0]);
    for (const [, d] of list) d();
    if (seen(TRACK_LEN)) piece('meta-frente', TRACK_LEN, 0);
    if (seen(40)) piece('salida-frente', 40, 0);
    this.drawBits(ctx, dt, X, Y, scale);

    // the night
    const amb = this.o.ambient?.();
    if (amb && amb.some((c) => c < 0.999)) {
      ctx.globalCompositeOperation = 'multiply';
      // a bit lighter than outside: you have to see what is coming
      ctx.fillStyle = `rgb(${amb.map((c) => Math.round((0.28 + 0.72 * c) * 255)).join(',')})`;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
    }
    this.hud(ctx, W, H, scale, dpr, secs, names);
    const s = this.mine.r;
    this.slide.set(secs < 0 || s.fall > 0 || s.jump > 0 ? 0 : 0.55 * Math.min(1.2, s.speed / SPEED));
  };

  /** How high the sled goes at u: over a trunk's ramp (and the flight after it), and over soft snow. */
  private height(u: number, r: Rider): number {
    if (r.fall > 0) return 0;
    const lane = Math.round(r.at);
    for (let i = Math.max(0, r.next - 3); i < Math.min(this.track.length, r.next + 2); i++) {
      const p = this.track[i], d = u - p.u;
      if (p.kind === 'tronco' && p.lanes.includes(lane) && d > -64 && d < 130) return d < 0 ? 19 * ((d + 64) / 64) ** 1.6 : 19 * (1 - (d / 130) ** 2) + 17 * Math.sin((Math.PI * d) / 130);
      if (p.kind === 'monticulo' && p.lanes.includes(lane) && Math.abs(d) < 18) return 9 * Math.cos((d / 18) * (Math.PI / 2));
    }
    return 0;
  }

  private rider(ctx: CanvasRenderingContext2D, w: Runner, x: number, y: number, z: number, s: number, now: number) {
    const { app } = w.p, r = w.r;
    if (r.fall <= 0) {
      const bump = r.speed > 150 && z === 0 && Math.floor(now / 90 + w.i * 3) % 4 === 0 ? 1 : 0;
      drawSled(ctx, w.i, app, x * s, y * s, s, { z: z + bump, face: z > 10 ? { mouth: 2 } : undefined });
      return;
    }
    // the fall: rolls through the air, sits in the snow seeing stars, and gets back on the sled
    const t = FALL_S - r.fall, spin = 0.66, back = 1.55;
    if (t >= back) { drawSled(ctx, w.i, app, x * s, y * s, s, { z: t < back + 0.16 ? 6 * Math.sin((Math.PI * (t - back)) / 0.16) : 0 }); return; }
    const f = Math.min(1, t / spin), name = SLED_COLORS[w.i % 4], sh = IMG.get('sombra-trineo')!, [ax, ay] = PIECES['sombra-trineo'];
    // the empty sled turns over once and lands ahead
    const sz = 20 * Math.sin(Math.PI * Math.min(1, t / 0.5)), q = t < 0.5 ? Math.floor((t / 0.5) * 4) % 4 : 0;
    ctx.globalAlpha = 0.24; ctx.drawImage(sh, (x + 6 - ax) * s, (y + 3 - ay) * s, sh.width * s, sh.height * s); ctx.globalAlpha = 1;
    const turned = (im: CanvasImageSource, iw: number, ih: number, mx: number, my: number, px: number, py: number, turns: number) => {
      ctx.save(); ctx.translate(Math.round(px * s), Math.round(py * s)); ctx.rotate((turns * Math.PI) / 2); ctx.drawImage(im, -mx * s, -my * s, iw * s, ih * s); ctx.restore();
    };
    for (const part of ['atras', 'frente']) { const im = IMG.get(`trineo-${name}-${part}`)!; turned(im, im.width, im.height, MID_X + PAD_X, MID_Y + PAD_TOP - 8, x + 6, y + 3 - sz - 8, q); }
    if (t < spin) {
      const cv = getFrame(app, 'sit', false, 0, { eyes: undefined, noShadow: true }, true), jz = 34 * Math.sin(Math.PI * f) + 22;
      turned(cv, cv.width, cv.height, PAD_X + 39, PAD_TOP + 50, x - 26 * f, y - jz + 12 * f, 1 + (Math.floor(f * 6) % 4));
      return;
    }
    const px = x - 30, py = y + 6;
    drawCharacter(ctx, app, t > back - 0.14 ? 'sitB' : 'sit', px * s, py * s, s, 1);
    const star = IMG.get('estrella')!;
    for (let i = 0; i < 3; i++) {
      const a = now / 230 + (i * Math.PI * 2) / 3, sx = px + 2 + Math.cos(a) * 17, sy = py - 52 + Math.sin(a) * 5;
      ctx.drawImage(star, Math.round(sx - 3) * s, Math.round(sy - 3) * s, star.width * s, star.height * s);
    }
  }

  // ---------------- snow and sparks
  private bit(b: Bit) { if (this.bits.length < 260) this.bits.push(b); }
  private spray(u: number, v: number, z: number, r: Rider, dt: number) {
    if (z > 3) return;
    const turning = r.at !== r.lane, n = (turning ? 90 : r.ice > 0 ? 60 : 26) * dt;
    for (let i = 0; i < Math.floor(n + Math.random()); i++) {
      const side = Math.random() < 0.5 ? -9 : 9, ice = r.ice > 0 && Math.random() < 0.5;
      this.bit({ x: u - 24 + Math.random() * 10, y: v + side, z: 1, vx: r.speed * 0.35, vy: (side > 0 ? 1 : -1) * (10 + Math.random() * 26), vz: 24 + Math.random() * 42, life: 0.4 + Math.random() * 0.3, c: ice ? '#bfe9fb' : Math.random() < 0.5 ? '#ffffff' : '#c3d1ed', s: Math.random() < 0.35 ? 2 : 1 });
    }
  }
  private burst(u: number, v: number, n: number, colors: string[], power = 1) {
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, p = (20 + Math.random() * 80) * power; this.bit({ x: u, y: v, z: 4 + Math.random() * 8, vx: Math.cos(a) * p + 50, vy: Math.sin(a) * p, vz: (50 + Math.random() * 90) * power, life: 0.5 + Math.random() * 0.5, c: colors[i % colors.length], s: 1 + (i % 3) }); }
  }
  private drawBits(ctx: CanvasRenderingContext2D, dt: number, X: (u: number, v: number) => number, Y: (u: number, v: number, z?: number) => number, s: number) {
    this.bits = this.bits.filter((b) => {
      b.life -= dt; b.vz -= 260 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      if (b.life <= 0 || b.z < 0) return false;
      ctx.fillStyle = b.c; ctx.fillRect(X(b.x, b.y) * s, Y(b.x, b.y, b.z) * s, b.s * s, b.s * s);
      return true;
    });
  }
  /** What just happened to a rider: its sound (loud for you, soft for those near) and its snow. */
  private events(w: Runner) {
    const e = w.r.ev;
    if (!e || e.k <= w.seen) return;
    const old = w.seen < 0 && w.r.k - e.k > 30;
    w.seen = e.k;
    if (old || w.gone) return;
    const v = laneV(w.r.at), vol = w === this.mine ? 1 : Math.max(0, 0.45 - Math.abs(w.r.u - this.watch.r.u) / 900);
    if (e.kind === 'roca' || e.kind === 'tronco') { sledSound('choque', vol); this.burst(w.r.u + 12, v, 46, ['#ffffff', '#e4edfa', '#c3d1ed']); }
    else if (e.kind === 'hielo') { sledSound('hielo', 0.8 * vol); this.burst(w.r.u, v, 14, ['#d4f3fc', '#8cc8ea'], 0.7); }
    else if (e.kind === 'monticulo') { sledSound('nieve', 0.9 * vol); this.burst(w.r.u + 12, v, 24, ['#ffffff', '#dbe5f6'], 0.7); }
    else if (e.kind === 'salto') sledSound('salto', 0.7 * vol);
    else { sledSound('meta', vol); this.burst(w.r.u + 20, v, 70, ['#e85c54', '#fad25c', '#60a0ea', '#6cc476', '#ffffff'], 1.3); }
  }

  // ---------------- on top: names, the bar, the time
  /** A rider's face in a circle of their sled's color. */
  private head(ctx: CanvasRenderingContext2D, w: Runner, x: number, y: number, s: number) {
    const f = getFrame(w.p.app, 'stand', false, 0, {}, true), R = 16;
    const disc = (r: number, c: string) => { ctx.fillStyle = c; for (let dy = -r; dy < r; dy++) { const hw = Math.floor(Math.sqrt(r * r - (dy + 0.5) ** 2) + 0.3); ctx.fillRect((x - hw) * s, (y + dy) * s, hw * 2 * s, s); } };
    disc(R, w === this.mine ? '#ffffff' : '#2b2a3a'); disc(R - 1, SLED_HEX[w.i % 4]); disc(R - 3, '#f3f7ff');
    ctx.save();
    ctx.beginPath(); ctx.arc(x * s, y * s, (R - 2) * s, 0, Math.PI); ctx.lineTo((x - R + 2) * s, (y - R - 9) * s); ctx.lineTo((x + R - 2) * s, (y - R - 9) * s); ctx.closePath(); ctx.clip();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(f, HX + PAD_X - 6, HY + PAD_TOP - 12, 38, 36, (x - 19) * s, (y - 23) * s, 38 * s, 36 * s);
    ctx.restore();
  }

  private hud(ctx: CanvasRenderingContext2D, W: number, H: number, scale: number, dpr: number, secs: number, names: [string, number, number, boolean][]) {
    const text = (t: string, x: number, y: number, size: number, color = '#fff', align: CanvasTextAlign = 'center', line = '#1c2440') => {
      ctx.font = `800 ${Math.round(size)}px "Segoe UI", system-ui, sans-serif`; ctx.textAlign = align; ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(3, size / 5); ctx.strokeStyle = line; ctx.fillStyle = color;
      ctx.strokeText(t, x, y); ctx.fillText(t, x, y);
    };
    if (this.runners.length > 1) for (const [n, x, y, mine] of names.sort((p, q) => +p[3] - +q[3])) {
      if (!mine) { text(n, x * scale, y * scale, Math.max(12 * dpr, scale * 5.5)); continue; }
      // you: an arrow of your sled's color, bobbing
      const b = Math.round(Math.sin(performance.now() / 220) * 1.5), py = y - 6 + b;
      for (const [grow, c] of [[1, '#1c2440'], [0, SLED_HEX[this.mine.i % 4]]] as const)
        for (let r = -grow; r < 6 + grow; r++) { const hw = Math.max(0, 6 - Math.max(0, r) + (grow ? 1 : 0)); ctx.fillStyle = c; ctx.fillRect((x - hw) * scale, (py + r) * scale, hw * 2 * scale, scale); }
    }

    // the bar: from the start to the finish, with everyone's face
    const s = Math.max(1, Math.round(scale * 0.5)), len = Math.min(W * (W > H ? 0.5 : 0.62), 620 * dpr), x0 = Math.round((W - len) / 2), y0 = Math.round(26 * s + 4 * dpr), hh = 3 * s;
    ctx.fillStyle = '#1c2440'; ctx.fillRect(x0 - s, y0 - s, len + 2 * s, hh + 2 * s);
    ctx.fillStyle = '#f3f7ff'; ctx.fillRect(x0, y0, len, hh);
    ctx.fillStyle = SLED_HEX[this.mine.i % 4]; ctx.fillRect(x0, y0, len * Math.min(1, this.mine.r.u / TRACK_LEN), hh);
    const a = IMG.get('icono-salida')!, b = IMG.get('icono-meta')!;
    ctx.drawImage(a, x0 - 3 * s, y0 + hh - a.height * 2 * s, a.width * 2 * s, a.height * 2 * s);
    ctx.drawImage(b, x0 + len - 2 * s, y0 + hh - b.height * 2 * s, b.width * 2 * s, b.height * 2 * s);
    const order = this.runners.filter((w) => !w.gone).sort((p, q) => (p === this.mine ? 1 : q === this.mine ? -1 : p.r.u - q.r.u));
    for (const w of order) this.head(ctx, w, Math.round((x0 + len * Math.min(1, Math.max(0, w.r.u / TRACK_LEN))) / s), Math.round((y0 + hh / 2) / s), s);

    // place and time
    const big = Math.max(20 * dpr, Math.min(34 * dpr, W / 16)), m = this.mine, y1 = W > H ? 30 * dpr : y0 + 44 * s;
    if (this.runners.length > 1 && secs > 0) {
      const pos = m.pos ?? standings(this.runners.filter((w) => !w.gone).map((w) => [w.p.id, w.r] as const)).indexOf(m.p.id) + 1;
      text(`${pos}.º`, 16 * dpr, y1, big, pos === 1 ? '#ffd75a' : '#fff', 'left');
    }
    const t = m.ms ?? m.r.done ?? Math.max(0, secs * 1000);
    text(fmt(t), 16 * dpr, this.runners.length > 1 ? y1 + big * 0.95 : y1, big * 0.6, '#e4edfa', 'left');

    // 3, 2, 1, ¡Ya!
    if (secs < 0.9 && -secs * 1000 < this.o.ms - 300) {
      const f = secs < 0 ? 1 - (-secs % 1) : secs, n = secs < 0 ? String(Math.min(3, Math.ceil(-secs))) : tr('¡Ya!');
      ctx.globalAlpha = secs < 0 ? 1 : Math.max(0, 1 - secs / 0.9);
      text(n, W / 2, H * 0.44, Math.min(W, H) * (0.3 - 0.07 * Math.min(1, f * 3)), secs < 0 ? '#fff' : '#ffd75a');
      ctx.globalAlpha = 1;
    }
    if (m.pos !== null && this.folded) text(tr(`Mirando a ${this.watch.p.name}`), W / 2, H - 28 * dpr, 15 * dpr);
  }
}

// ---------------- at the top of the mountain: joining and waiting
/** The question on getting near a place: "¿Unirte a la carrera de N?". Shown until you answer or walk away (close()). */
export class SledPrompt {
  private el: HTMLElement | null = null;
  /** The place shown (0 = none), and how many it says are waiting. */
  n = 0; waiting = 0;
  private readonly root: HTMLElement;
  constructor(root: HTMLElement) { this.root = root; }
  /** waiting: how many are already there. */
  show(n: number, waiting: number, yes: () => void, no: () => void) {
    this.close();
    this.n = n; this.waiting = waiting;
    const btn = (cls: string, t: string, f: () => void) => h('button.btn' + cls, { onclick: () => { this.close(); f(); } }, t);
    this.el = h('div.sled-ask', {},
      h('b', {}, 'Carrera de trineos'),
      h('span', {}, n === 1 ? '¿Quieres bajar tú solo contra el reloj?' : `¿Quieres unirte a la carrera de ${n}? ${waiting ? `Hay ${waiting} esperando.` : 'Aún no hay nadie.'}`),
      h('div.askbtns', {}, btn('.ghost', 'No', no), btn('.green', n === 1 ? 'Empezar' : 'Unirme', yes)));
    this.root.append(this.el);
  }
  close() { this.el?.remove(); this.el = null; this.n = 0; }
}

/** The list of who waits, while you sit on your sled: update() whenever the place changes. */
export class SledWaiting {
  private el: HTMLElement | null = null;
  private readonly root: HTMLElement;
  private readonly leave: () => void;
  constructor(root: HTMLElement, leave: () => void) { this.root = root; this.leave = leave; }
  update(n: number, players: { name: string; app: Appearance }[]) {
    const face = (app: Appearance, i: number) => {
      const c = h('canvas.pixel', { width: 38, height: 36 }) as HTMLCanvasElement;
      c.style.background = SLED_HEX[i % 4];
      c.getContext('2d')!.drawImage(getFrame(app, 'stand', false, 0, {}, true), HX + PAD_X - 6, HY + PAD_TOP - 12, 38, 36, 0, 0, 38, 36);
      return c;
    };
    const el = h('div.sled-wait', {},
      h('b', {}, `Carrera de ${n}`), h('span', {}, `Esperando jugadores… ${players.length}/${n}`),
      h('div.sled-rows', {}, ...Array.from({ length: n }, (_, i) => players[i]
        ? h('div.sled-row', {}, face(players[i].app, i), h('span', {}, players[i].name))
        : h('div.sled-row.empty', {}, h('i', { style: `border-color:${SLED_HEX[i % 4]}` }), h('span', {}, 'Lugar libre')))),
      h('button.btn.ghost', { onclick: () => this.leave() }, 'Bajarme del trineo'));
    this.el ? this.el.replaceWith(el) : this.root.append(el);
    this.el = el;
  }
  close() { this.el?.remove(); this.el = null; }
}
