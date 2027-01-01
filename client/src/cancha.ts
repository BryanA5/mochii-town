/**
 * The basketball court on the screen: the balls on the floor and in the air, where a throw will go, the scoreboard and what
 * is announced (a point, a steal). The server decides what happens (server/src/escuela.ts).
 */
import { h } from './dom.ts';
import { tr } from './idioma.ts';
import { playSchool } from './escuela-sonidos.ts';
import { ballImage } from './escuela-mano.ts';
import { volumeAt } from './winter.ts';
import { HOOP_IN, HOOP_MAX, HOOP_RIM, THROW_MAX, floorSpot, type Loose, type SchoolServerMsg, type Team } from '../../shared/src/escuela.ts';
import type { World } from '../../shared/src/world.ts';
import type { MapObject } from '../../shared/src/map.gen.ts';

type ToScreen = (x: number, y: number) => number[];
interface Flight { x0: number; y0: number; g0: number; x1: number; y1: number; g1: number; t0: number; ms: number; h: number; aro?: number; ok?: 1 }
/** Where a throw goes: hoop: at the ring of object i (in: it would go in). far: it does not get there. */
export interface Aim { x: number; y: number; hoop?: { i: number; ring: [number, number, number, number]; ok: boolean }; far?: boolean; to?: string }
interface Pop { id: string; text: string; t0: number }

const D: Record<string, string> = { 0: '1110111', 1: '0010010', 2: '1011101', 3: '1011011', 4: '0111010', 5: '1101011', 6: '1101111', 7: '1010010', 8: '1111111', 9: '1111011' };

export class Court {
  private loose = new Map<string, Loose & { t0: number }>();
  private flights: Flight[] = [];
  private pops: Pop[] = [];
  private points = { r: 0, a: 0 };
  /** When a throw last got to a ring (its sound plays once). */
  private rang = 0;
  private flash: { eq: Team; t0: number } | null = null;
  readonly banner = h('div.canuncio', {});
  private bannerTimer: ReturnType<typeof setTimeout> | undefined;
  /** A ball let go near you is not picked up again at once. */
  private noPick = 0;

  clear() { this.loose.clear(); this.flights = []; this.pops = []; this.banner.classList.remove('on'); }
  get balls(): Iterable<Loose> { return this.loose.values(); }
  waitToPick(ms = 900) { this.noPick = performance.now() + ms; }
  onLoose(list: Loose[]) {
    const now = performance.now(), was = this.loose;
    this.loose = new Map(list.map((b) => [b.id, { ...b, t0: was.get(b.id)?.t0 ?? now }]));
  }
  /** here: you are in the court; from the other rooms only the scoreboard changes. */
  onScore(m: Extract<SchoolServerMsg, { t: 'cancha' }>, here: boolean) {
    this.points = { r: m.r, a: m.a };
    if (!m.eq) return;
    this.flash = { eq: m.eq, t0: performance.now() };
    if (!here) return;
    const name = m.eq === 'r' ? 'ROJO' : 'AZUL';
    this.banner.className = `canuncio on ${m.eq === 'r' ? 'rojo' : 'azul'}${m.gana ? ' gana' : ''}`;
    this.banner.replaceChildren(h('b', {}, m.gana ? `¡GANÓ EL EQUIPO ${name}!` : `¡Punto para ${name}!`), h('span', {}, `${m.r} - ${m.a}`), h('i', {}, m.de ? `Anotó ${m.de}` : ''),
      ...(m.gana ? Array.from({ length: 36 }, (_, i) => h('em', { style: `left:${(i * 37) % 100}%;background:hsl(${(i * 53) % 360} 85% 60%);animation-delay:${(i % 9) * 0.09}s` })) : []));
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => this.banner.classList.remove('on'), m.gana ? 5200 : 2200);
    playSchool(m.gana ? 'cancha-gana' : 'cancha-punto', 0.8);
  }
  pop(id: string, text: string) { this.pops = this.pops.filter((p) => p.id !== id); this.pops.push({ id, text: tr(text), t0: performance.now() }); }

  /** The ball leaves the hand at (x0, y0); g0: the ground under it. */
  launch(w: World, m: Extract<SchoolServerMsg, { t: 'tiro' }>, x0: number, y0: number, g0: number, now: number, dist: number) {
    const ring = m.aro !== undefined ? w.objects[m.aro]?.aro : undefined, d = Math.hypot(m.x - x0, (ring ? ring[3] : m.y) - g0);
    this.flights.push({ x0, y0, g0, x1: m.x, y1: ring ? m.y : m.y - 7, g1: ring ? ring[3] : m.y, t0: now, ms: m.ms, h: ring ? 34 + d * 0.16 : 14 + d * 0.17, aro: ring && m.aro, ok: m.ok });
    playSchool('balon-lanzar', 0.6 * volumeAt(dist));
  }
  /** The nearest ball right under the feet, to take it on the way. */
  underfoot(x: number, y: number, now: number): Loose | null {
    if (now < this.noPick) return null;
    for (const b of this.loose.values()) if (now - b.t0 > 250 && Math.abs(b.x - x) < 14 && Math.abs(b.y - y) < 11) return b;
    return null;
  }
  at(wx: number, wy: number): Loose | null { for (const b of this.loose.values()) if (Math.abs(b.x - wx) < 12 && wy > b.y - 18 && wy < b.y + 6) return b; return null; }

  // ---------------- aiming
  /** From the feet (px, py) towards the world point (wx, wy). touch: a finger, which is not as exact as the mouse. */
  aim(w: World, px: number, py: number, wx: number, wy: number, touch = false, to?: { id: string; x: number; y: number }): Aim {
    for (let i = 0; i < w.objects.length; i++) {
      const ring = w.objects[i].aro;
      if (!ring) continue;
      const off: [number, number] = [wx - ring[0], wy - ring[1]];
      if (Math.hypot(...off) > HOOP_RIM) continue;
      if (touch) { off[0] *= 0.6; off[1] *= 0.6; }
      const d = Math.hypot(...off);
      return { x: ring[0] + off[0], y: ring[1] + off[1], hoop: { i, ring, ok: d <= HOOP_IN }, far: Math.hypot(ring[2] - px, ring[3] - py) > HOOP_MAX };
    }
    if (to) { const d = Math.hypot(to.x - px, to.y - py); if (d <= THROW_MAX) return { x: to.x, y: to.y, to: to.id }; }
    const [x, y] = floorSpot(w, px, py, wx, wy);
    return { x, y };
  }
  /**
   * The way the ball will go: dots along it and a mark where it ends. At a basket nothing says whether it goes in: with the
   * mouse there is no guide, and with a finger only which way it leaves the hand.
   */
  drawAim(ctx: CanvasRenderingContext2D, a: Aim, hand: [number, number], feet: number, toScreen: ToScreen, scale: number, now: number, touch: boolean) {
    if (a.hoop && !touch) return;
    const ring = a.hoop?.ring, color = a.to ? '#7fd4ff' : touch && a.far ? '#ff7a6b' : '#ffffff'; // red: too far from the basket
    const x1 = a.x, y1 = a.hoop ? a.y : a.y - 7, d = Math.hypot(x1 - hand[0], (ring ? ring[3] : a.y) - feet), hh = a.hoop ? 34 + d * 0.16 : 14 + d * 0.17, n = Math.max(6, Math.round(d / 13));
    const end = a.hoop ? 0.6 : 1;
    ctx.fillStyle = color;
    for (let i = 0; i <= n; i++) {
      const t = (i + ((now / 260) % 1)) / (n + 1);
      if (t > end) break;
      const x = hand[0] + (x1 - hand[0]) * t, y = hand[1] + (y1 - hand[1]) * t - hh * Math.sin(Math.PI * t), [sx, sy] = toScreen(x, y);
      ctx.globalAlpha = touch ? 1 : 0.5 + 0.5 * t;
      const s = (t > 0.6 && !touch ? 2 : 3) * scale;
      ctx.fillStyle = '#2a1226'; ctx.fillRect(sx - s / 2 - scale, sy - s / 2 - scale, s + 2 * scale, s + 2 * scale);
      ctx.fillStyle = color; ctx.fillRect(sx - s / 2, sy - s / 2, s, s);
    }
    ctx.globalAlpha = 1;
    if (a.hoop) return;
    ctx.globalAlpha = 0.95;
    ctx.strokeStyle = '#2a1226'; ctx.lineWidth = Math.max(2, scale) * 2.4;
    const [ex, ey] = toScreen(x1, a.y), big = touch ? 1.7 : 1; // seen around the finger
    ctx.beginPath();
    ctx.ellipse(ex, ey, (a.to ? 14 : 10) * big * scale, (a.to ? 6 : 4.5) * big * scale, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = color; ctx.lineWidth = Math.max(2, scale); ctx.stroke();
    const im = ballImage(0);
    if (im) { ctx.globalAlpha = 0.35; ctx.drawImage(im, ex - 7 * scale, ey - 12 * scale, im.width * scale, im.height * scale); }
    ctx.globalAlpha = 1;
  }

  // ---------------- drawing
  /** The balls on the floor, to be sorted with the characters. */
  items(now: number) {
    return [...this.loose.values()].map((b) => {
      // it comes down bouncing, each time lower
      const t = (now - b.t0) / 1000, z = t < 1.3 ? Math.abs(Math.cos(t * 7.2)) * 26 * Math.exp(-t * 3) * (t < 0.03 ? 0 : 1) : 0;
      return { y: b.y, x: b.x, id: b.id, box: [b.x - 10, b.y - 44, 20, 50] as [number, number, number, number], draw: (ctx: CanvasRenderingContext2D, toScreen: ToScreen, scale: number) => {
        const [sx, sy] = toScreen(b.x, b.y), im = ballImage(t < 1.3 ? t * 9 : 0);
        ctx.fillStyle = `rgba(0,0,0,${0.24 - z * 0.004})`; ctx.fillRect(sx - 6 * scale, sy - scale, 12 * scale, 3 * scale); ctx.fillRect(sx - 4 * scale, sy - 2 * scale, 8 * scale, 5 * scale);
        if (im) ctx.drawImage(im, sx - 7 * scale, sy - Math.round(13 + z) * scale, im.width * scale, im.height * scale);
      } };
    });
  }
  /** The points on a scoreboard. */
  drawBoard(ctx: CanvasRenderingContext2D, o: MapObject, toScreen: ToScreen, scale: number, now: number) {
    if (!o.marcador) return;
    ([['r', '#ff5b62'], ['a', '#5cb4ff']] as const).forEach(([k, c], i) => {
      const [x, y, w, hh] = o.marcador![i], lit = this.flash?.eq === k && now - this.flash.t0 < 1800 && Math.floor((now - this.flash.t0) / 180) % 2 === 0;
      const s = String(this.points[k]), W = 13, G = 4, all = s.length * W + (s.length - 1) * G, x0 = Math.round(x + (w - all) / 2), y0 = Math.round(y + (hh - 23) / 2);
      ctx.fillStyle = lit ? '#fff3b0' : c;
      [...s].forEach((ch, j) => {
        const X = x0 + j * (W + G), on = D[ch], bar = (a: number, b: number, bw: number, bh: number) => { const [sx, sy] = toScreen(X + a, y0 + b); ctx.fillRect(sx, sy, bw * scale, bh * scale); };
        // top, up-left, up-right, middle, low-left, low-right, bottom
        ([[2, 0, 9, 3], [0, 2, 3, 9], [10, 2, 3, 9], [2, 10, 9, 3], [0, 12, 3, 9], [10, 12, 3, 9], [2, 20, 9, 3]] as const).forEach((q, n) => { if (on[n] === '1') bar(q[0], q[1], q[2], q[3]); });
      });
    });
  }
  /** Balls in the air, over everything; listener: your feet. */
  drawAir(ctx: CanvasRenderingContext2D, toScreen: ToScreen, scale: number, now: number, listener: [number, number]) {
    this.flights = this.flights.filter((f) => {
      const t = (now - f.t0) / f.ms, vol = volumeAt(Math.hypot(f.x1 - listener[0], f.g1 - listener[1]));
      if (t >= 1 && f.aro !== undefined) {
        if (this.rang < f.t0) { this.rang = now; playSchool(f.ok ? 'balon-red' : 'balon-aro', 0.8 * vol); }
        // in: down through the net
        const k = (now - f.t0 - f.ms) / 260;
        if (!f.ok || k >= 1) return false;
        const im = ballImage(now / 90), [sx, sy] = toScreen(f.x1, f.y1 + k * 40);
        if (im) ctx.drawImage(im, sx - 7 * scale, sy - 7 * scale, im.width * scale, im.height * scale);
        return true;
      }
      if (t >= 1) { playSchool('balon-bote', 0.7 * vol); return false; }
      const x = f.x0 + (f.x1 - f.x0) * t, y = f.y0 + (f.y1 - f.y0) * t - f.h * Math.sin(Math.PI * t), g = f.g0 + (f.g1 - f.g0) * t, im = ballImage(t * f.ms / 70);
      const [gx, gy] = toScreen(x, g);
      ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.fillRect(gx - 5 * scale, gy - scale, 10 * scale, 3 * scale);
      const [sx, sy] = toScreen(x, y);
      if (im) ctx.drawImage(im, sx - 7 * scale, sy - 7 * scale, im.width * scale, im.height * scale);
      return true;
    });
  }
  /** What is written over a head for a moment. where: a player's place over the head (HUD px), or null. */
  drawPops(ctx: CanvasRenderingContext2D, where: (id: string) => number[] | null, size: number, now: number) {
    this.pops = this.pops.filter((p) => now - p.t0 < 1100);
    for (const p of this.pops) {
      const at = where(p.id), t = (now - p.t0) / 1100;
      if (!at) continue;
      const s = size * (t < 0.12 ? 0.6 + (t / 0.12) * 0.8 : 1.4 - Math.min(1, (t - 0.12) / 0.1) * 0.15);
      ctx.save();
      ctx.globalAlpha = t < 0.55 ? 1 : 1 - (t - 0.55) / 0.45;
      ctx.font = `900 ${Math.round(s)}px "Segoe UI", sans-serif`; ctx.textAlign = 'center';
      ctx.lineJoin = 'round'; ctx.lineWidth = s / 4; ctx.strokeStyle = '#2c1045'; ctx.fillStyle = '#ffe14d';
      const y = at[1] - size * (0.4 + t * 1.6);
      ctx.strokeText(p.text, at[0], y); ctx.fillText(p.text, at[0], y);
      ctx.restore();
    }
    return this.pops.length > 0;
  }
}
