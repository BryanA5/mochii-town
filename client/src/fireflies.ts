/**
 * Fireflies, only at night: little glowing dots that show up in small groups in random places of the
 * map (over trees, paths, anywhere). Each dot lights up and fades out on its own, at random, and
 * drifts a little; each gives a small light. Drawn over everything (after the night's lighting).
 */
import type { Light } from './mapArt.ts';

interface Dot { dx: number; dy: number; h: number; start: number; dur: number; wob: number }
interface Group { x: number; y: number; until: number; dots: Dot[] }

const GROUPS = 6;
const COLOR: [number, number, number] = [0.85, 1, 0.55];

export class Fireflies {
  private groups: Group[] = [];

  private newDot(now: number, first: boolean): Dot {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 34;
    return {
      dx: Math.cos(a) * r, dy: Math.sin(a) * r * 0.6, h: 6 + Math.random() * 26,
      start: now + (first ? Math.random() * 3000 : 300 + Math.random() * 2500),
      dur: 1400 + Math.random() * 2600, wob: Math.random() * 1000,
    };
  }

  /** Keeps a few groups around the view while it is night (on: 0..1, how much night). */
  update(now: number, view: { x0: number; y0: number; x1: number; y1: number }, on: number) {
    if (on < 0.3) { this.groups = []; return; }
    this.groups = this.groups.filter((g) => g.until > now && g.x > view.x0 - 300 && g.x < view.x1 + 300 && g.y > view.y0 - 300 && g.y < view.y1 + 300);
    while (this.groups.length < GROUPS) {
      const x = view.x0 + Math.random() * (view.x1 - view.x0), y = view.y0 + 20 + Math.random() * (view.y1 - view.y0);
      const n = 4 + Math.floor(Math.random() * 6);
      this.groups.push({ x, y, until: now + 9000 + Math.random() * 12000, dots: Array.from({ length: n }, () => this.newDot(now, true)) });
    }
    // a dot that finished its glow comes back somewhere else in its group, later
    for (const g of this.groups) g.dots = g.dots.map((d) => (now > d.start + d.dur ? this.newDot(now, false) : d));
  }

  private *each(now: number) {
    for (const g of this.groups)
      for (const d of g.dots) {
        const t = (now - d.start) / d.dur;
        if (t <= 0 || t >= 1) continue;
        const a = Math.sin(Math.PI * t) ** 1.5;
        const x = g.x + d.dx + 3 * Math.sin((now + d.wob) / 900), y = g.y + d.dy + 2 * Math.sin((now + d.wob) / 1300);
        yield { x, y, h: d.h + 2 * Math.sin((now + d.wob) / 700), a };
      }
  }

  /** Their small lights (a: how bright now), to add to the night's lights. */
  lights(now: number, on: number): (Light & { a: number })[] {
    return [...this.each(now)].map((f, i) => ({ x: f.x, y: f.y, r: 9, color: COLOR, h: f.h, kind: 'bulb' as const, seed: i, a: f.a * on }));
  }

  /** The dots themselves (after the lighting: they glow). */
  draw(ctx: CanvasRenderingContext2D, toScreen: (x: number, y: number) => number[], scale: number, now: number, on: number) {
    for (const f of this.each(now)) {
      const [sx, sy] = toScreen(f.x, f.y - f.h);
      ctx.globalAlpha = 0.35 * f.a * on;
      ctx.fillStyle = '#d8ff7a';
      ctx.fillRect(sx - scale, sy - scale, scale * 3, scale * 3);
      ctx.globalAlpha = f.a * on;
      ctx.fillStyle = '#f6ffd0';
      ctx.fillRect(sx, sy, scale, scale);
    }
    ctx.globalAlpha = 1;
  }
}
