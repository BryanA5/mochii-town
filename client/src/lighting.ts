/**
 * Day and night over the whole scene (ground, shadows, objects, characters; not names or bubbles),
 * the way night() in tools/mapa/tiled_render.py does it:
 *
 *   1. lightmap = ambient (mix(white, NIGHT.color, NIGHT.darkness × night)) + soft halos, one per
 *      light: 0.95·exp(-2.6·d²), going to 0 with a smoothstep between d = 0.75 and 1.25, centered on
 *      the ground under the lantern or flame and squashed ×0.7 in y. Added with 'lighter'.
 *   2. scene × lightmap (multiply): where there is light the map keeps its own colors, elsewhere it
 *      turns indigo. Characters and objects are lit the same way, since it goes over everything.
 *   3. bloom, in 'screen' at 12 %: a wide, very soft halo (exp(-0.9·d²)) and a small glow (radius
 *      ~12 px) on the lantern or flame itself, `h` px above the halo's center.
 *
 * Only the lightmap and the bloom are smooth (imageSmoothingEnabled on); the scene stays crisp.
 * Lights fade in at dusk and out at dawn; flames flicker gently, lanterns hardly do.
 */
import { NIGHT } from '../../shared/src/map.gen.ts';
import type { Sky } from '../../shared/src/clock.ts';
import { rgb01, type Light } from './mapArt.ts';

const NIGHT_RGB = rgb01(NIGHT.color);
/** Optional tints: warm at sunset, cold at sunrise (how much at most). */
const DUSK_TINT = rgb01('#ff9c78'), DUSK_MAX = 0.3;
const DAWN_TINT = rgb01('#cfe0ff'), DAWN_MAX = 0.2;
/** Halo: y squashed, and where it ends (d = 1.25 × radius). */
const FLAT_Y = 0.7, HALO_END = 1.25;
/** Bloom: its reach (× radius), opacity, and the small glow's radius. */
const BLOOM_END = 1.6, BLOOM_ALPHA = 0.16, GLOW_R = 12;
/** At night a soft violet haze over everything (screen), so the dark reads lavender, not just dim. */
const HAZE = '#7a63c9', HAZE_ALPHA = 0.06;

const smooth = (t: number) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };
/** Smooth noise in about -1..1, continuous in time (no jumps between frames), different per seed. */
const noise = (t: number, seed: number) =>
  0.55 * Math.sin(t / 230 + seed) + 0.3 * Math.sin(t / 97 + seed * 2.3) + 0.15 * Math.sin(t / 51 + seed * 4.1);

/** How lit the lights are (0 off .. 1 on): they come on as night falls and go off as it ends. */
export const lightsOn = (sky: Sky) => smooth((sky.night - 0.2) / 0.5);

/** The halo's profile at d (in radii), as gradient stops. */
const HALO_STOPS = Array.from({ length: 11 }, (_, k) => {
  const d = (k / 10) * HALO_END;
  return [k / 10, 0.95 * Math.exp(-2.6 * d * d) * (1 - smooth((d - 0.75) / 0.5))];
});
const BLOOM_STOPS = Array.from({ length: 9 }, (_, k) => {
  const d = (k / 8) * BLOOM_END;
  return [k / 8, k === 8 ? 0 : 0.5 * Math.exp(-0.9 * d * d)];
});
const GLOW_STOPS = Array.from({ length: 7 }, (_, k) => {
  const g = (k / 6) * 2.5; // exp(-g²) is ~0 at 2.5 radii
  return [k / 6, k === 6 ? 0 : 0.9 * Math.exp(-g * g)];
});

export interface View { camX: number; camY: number; vw: number; vh: number; scale: number }

export class Lighting {
  private map = document.createElement('canvas');
  private bloom = document.createElement('canvas');

  /** The ambient light (each channel 0..1) for this sky. */
  ambient(sky: Sky): [number, number, number] {
    const dark = NIGHT.darkness * sky.night;
    return [0, 1, 2].map((k) => {
      let v = 1 - dark * (1 - NIGHT_RGB[k]);
      v *= 1 - DUSK_MAX * sky.dusk * (1 - DUSK_TINT[k]);
      v *= 1 - DAWN_MAX * sky.dawn * (1 - DAWN_TINT[k]);
      return v;
    }) as [number, number, number];
  }

  /**
   * Lights the scene already drawn on ctx (world → screen: (x - camX) × scale).
   * strength(l): a light's own brightness now (a garland bulb's twinkle), default 1.
   */
  apply(ctx: CanvasRenderingContext2D, v: View, lights: Light[], sky: Sky, now: number, strength: (l: Light) => number = () => 1) {
    const amb = this.ambient(sky);
    if (amb.every((c) => c > 0.999)) return; // full day: nothing to do
    const on = lightsOn(sky);
    // both layers in world pixels over the view (cheap), stretched smoothly onto the screen
    const w = v.vw + 2, h = v.vh + 2;
    for (const c of [this.map, this.bloom]) if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const m = this.map.getContext('2d')!, b = this.bloom.getContext('2d')!;
    m.globalCompositeOperation = 'source-over';
    m.fillStyle = `rgb(${amb.map((c) => Math.round(c * 255)).join(',')})`;
    m.fillRect(0, 0, w, h);
    b.globalCompositeOperation = 'source-over';
    b.fillStyle = '#000';
    b.fillRect(0, 0, w, h);
    let bloomed = false;
    if (on > 0.002) {
      m.globalCompositeOperation = 'lighter';
      b.globalCompositeOperation = 'lighter';
      for (const l of lights) {
        let r = l.r, bright = on * strength(l);
        if (l.kind === 'flame') { r *= 1 + 0.05 * noise(now, l.seed); bright *= 1 + 0.08 * noise(now * 1.3, l.seed + 7); }
        else if (l.kind === 'lamp') { r *= 1 + 0.02 * noise(now * 0.4, l.seed); bright *= 1 + 0.02 * noise(now * 0.4, l.seed + 3); }
        if (bright <= 0.002) continue;
        const x = l.x - v.camX, y = l.y - v.camY;
        if (x + r * BLOOM_END < 0 || x - r * BLOOM_END > w || y + r * BLOOM_END < 0 || y - l.h - r * BLOOM_END > h) continue;
        const col = l.color.map((c) => Math.round(c * 255)).join(',');
        const ellipse = (g: CanvasRenderingContext2D, R: number, stops: number[][], k: number) => {
          g.save();
          g.translate(x, y);
          g.scale(1, FLAT_Y);
          const grad = g.createRadialGradient(0, 0, 0, 0, 0, R);
          for (const [t, a] of stops) grad.addColorStop(t, `rgba(${col},${Math.min(1, a * k)})`);
          g.fillStyle = grad;
          g.fillRect(-R, -R, R * 2, R * 2);
          g.restore();
        };
        ellipse(m, r * HALO_END, HALO_STOPS, bright);
        if (l.kind === 'bulb') continue; // small lights: no bloom
        ellipse(b, r * BLOOM_END, BLOOM_STOPS, bright);
        const gy = y - l.h;
        const grad = b.createRadialGradient(x, gy, 0, x, gy, GLOW_R * 2.5);
        for (const [t, a] of GLOW_STOPS) grad.addColorStop(t, `rgba(${col},${Math.min(1, a * bright)})`);
        b.fillStyle = grad;
        b.fillRect(x - GLOW_R * 2.5, gy - GLOW_R * 2.5, GLOW_R * 5, GLOW_R * 5);
        bloomed = true;
      }
    }
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = true; // only these two layers are smooth
    const dw = w * v.scale, dh = h * v.scale;
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(this.map, 0, 0, dw, dh);
    if (sky.night > 0.01) {
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = HAZE_ALPHA * sky.night;
      ctx.fillStyle = HAZE;
      ctx.fillRect(0, 0, dw, dh);
      ctx.globalAlpha = 1;
    }
    if (bloomed) {
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = BLOOM_ALPHA;
      ctx.drawImage(this.bloom, 0, 0, dw, dh);
    }
    ctx.restore();
  }
}
