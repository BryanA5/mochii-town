/**
 * A puff of smoke when a character changes look in the game (swap or edit): a gray cloud covers the
 * whole body at once, then breaks into round puffs that rise, drift apart, shrink and fade (~0.8 s).
 * Pixel art: every puff is drawn in world pixels (fill, a shade below, a darker edge).
 */
interface Puff { dx: number; dy: number; r: number; vx: number; vy: number; delay: number }
interface Cloud { x: number; y: number; t0: number; puffs: Puff[] }

const COVER_MS = 140, LIFE_MS = 820;
const FILL = '#dcdcdc', SHADE = '#c2c2c2', EDGE = '#8e8e8e';

export class SmokeFx {
  private clouds: Cloud[] = [];

  /** A cloud over the character whose feet are at (x, y). */
  puff(x: number, y: number, now: number) {
    const puffs: Puff[] = [];
    // the body, bottom to top: big overlapping puffs that hide it
    for (let k = 0; k < 22; k++) {
      const up = Math.random();
      puffs.push({
        dx: (Math.random() - 0.5) * 26, dy: -3 - up * 46, r: 7 + Math.random() * 5,
        vx: (Math.random() - 0.5) * 50, vy: -25 - Math.random() * 55 - up * 20, delay: Math.random() * 120,
      });
    }
    this.clouds.push({ x, y, t0: now, puffs });
  }

  get busy() { return this.clouds.length > 0; }

  /** Over everything (call after the characters). */
  draw(ctx: CanvasRenderingContext2D, toScreen: (x: number, y: number) => number[], scale: number, now: number) {
    this.clouds = this.clouds.filter((c) => now - c.t0 < LIFE_MS + 150);
    for (const c of this.clouds) {
      const t = now - c.t0;
      const discs: [number, number, number, number][] = [];
      for (const p of c.puffs) {
        const tt = Math.max(0, t - (t > COVER_MS ? p.delay : 0)) / 1000;
        // first it covers (full size, in place); then it rises, spreads, shrinks and fades
        const move = Math.max(0, tt - COVER_MS / 1000);
        const k = Math.min(1, move / ((LIFE_MS - COVER_MS) / 1000));
        const r = p.r * (t < COVER_MS ? 0.7 + 0.3 * (t / COVER_MS) : 1 - 0.75 * k);
        if (r < 1 || k >= 1) continue;
        const cx = c.x + p.dx + p.vx * move, cy = c.y + p.dy + p.vy * move;
        discs.push([cx, cy, r, k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4]);
      }
      // the edges first, then every fill over them: touching puffs merge into one cloud
      for (const pass of [0, 1]) for (const [x, y, r, a] of discs) { ctx.globalAlpha = a; disc(ctx, toScreen, scale, x, y, r, pass === 0); }
    }
    ctx.globalAlpha = 1;
  }
}

/** A pixel disc: its edge ring (edge = true, one pixel bigger), or its fill with a shade on its lower part. */
function disc(ctx: CanvasRenderingContext2D, toScreen: (x: number, y: number) => number[], scale: number, cx: number, cy: number, r: number, edge: boolean) {
  const x0 = Math.round(cx), y0 = Math.round(cy), R = Math.ceil(r) + 1;
  for (let y = -R; y <= R; y++)
    for (let x = -R; x <= R; x++) {
      const d = Math.hypot(x, y);
      if (d > (edge ? r + 1 : r)) continue;
      ctx.fillStyle = edge ? EDGE : y > r * 0.35 ? SHADE : FILL;
      const [sx, sy] = toScreen(x0 + x, y0 + y);
      ctx.fillRect(sx, sy, scale, scale);
    }
}
