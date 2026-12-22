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
import type { Sky } from '../../shared/src/clock.ts';
import { rgb01, type Light } from './mapArt.ts';

/** Optional tints: warm at sunset, cold at sunrise (how much at most). */
const DUSK_TINT = rgb01('#ff9c78'), DUSK_MAX = 0.3;
const DAWN_TINT = rgb01('#cfe0ff'), DAWN_MAX = 0.2;
/** Halo: y squashed, and where it ends (d = 1.25 × radius). */
const FLAT_Y = 0.7, HALO_END = 1.25;
/** Bloom: its reach (× radius), opacity, and the small glow's radius. */
const BLOOM_END = 1.6, BLOOM_ALPHA = 0.16, GLOW_R = 12;
/** At night a soft violet haze over everything (screen), so the dark reads lavender, not just dim. */
const HAZE = '#7a63c9', HAZE_ALPHA = 0.06;

/** The lightmap and bloom are drawn at 1/LM of the world's size. */
const LM = 2;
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

/**
 * A radial gradient drawn once into a small canvas (per stops, color and size) and reused: making
 * gradients every frame was most of the cost of the night. Drawn with globalAlpha = brightness.
 */
const SPRITES = new Map<string, HTMLCanvasElement | ImageBitmap>();
function gradSprite(stops: number[][], col: string, R: number): HTMLCanvasElement | ImageBitmap {
  const Ri = Math.max(2, Math.ceil(R));
  const key = `${stops.length}|${stops[1][1]}|${col}|${Ri}`;
  let cv = SPRITES.get(key);
  if (!cv) {
    cv = document.createElement('canvas');
    cv.width = cv.height = Ri * 2;
    const g = cv.getContext('2d')!;
    const grad = g.createRadialGradient(Ri, Ri, 0, Ri, Ri, Ri);
    for (const [t, a] of stops) grad.addColorStop(t, `rgba(${col},${Math.min(1, a)})`);
    g.fillStyle = grad;
    g.fillRect(0, 0, Ri * 2, Ri * 2);
    if (SPRITES.size > 400) SPRITES.clear();
    SPRITES.set(key, cv);
    // a small canvas is drawn from the CPU each time; as an image it stays on the GPU
    if (typeof createImageBitmap === 'function') void createImageBitmap(cv).then((bm) => { if (SPRITES.get(key) === cv) SPRITES.set(key, bm); }, () => {});
  }
  return cv;
}

export interface View { camX: number; camY: number; vw: number; vh: number; scale: number }

export class Lighting {
  /** The map's night (map.gen.ts). darkness 0 (an interior): never dark nor tinted, and its lights always glow softly. */
  night = { color: '#302c66', darkness: 1 };
  private map = document.createElement('canvas');
  private bloom = document.createElement('canvas');

  /** The ambient light (each channel 0..1) for this sky. */
  ambient(sky: Sky): [number, number, number] {
    const dark = this.night.darkness * sky.night, NIGHT_RGB = rgb01(this.night.color);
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
  /**
   * The garland bulbs' halos (hundreds of small lights): drawn into their own layer around the view,
   * a quarter of them each frame into a back layer that replaces the front one when complete. They
   * twinkle slowly, so refreshing them every few frames looks the same, at a quarter of the cost.
   */
  private bulbFront = document.createElement('canvas');
  private bulbBack = document.createElement('canvas');
  private front = { x: 0, y: 0, ok: false };
  private back = { x: 0, y: 0, list: [] as Light[], k: 0 };
  private stepBulbs(v: View, bulbs: Light[], on: number, now: number, strength: (l: Light) => number) {
    const M = 96, BW = Math.ceil((v.vw + 2 + 2 * M) / LM), BH = Math.ceil((v.vh + 2 + 2 * M) / LM);
    const g = this.bulbBack.getContext('2d')!;
    if (this.back.k === 0) {
      // start a new layer around where the camera is now
      if (this.bulbBack.width !== BW || this.bulbBack.height !== BH) { this.bulbBack.width = BW; this.bulbBack.height = BH; }
      this.back.x = v.camX - M; this.back.y = v.camY - M;
      const x0 = this.back.x, y0 = this.back.y, x1 = x0 + BW * LM, y1 = y0 + BH * LM;
      this.back.list = bulbs.filter((l) => l.x + l.r * 2 > x0 && l.x - l.r * 2 < x1 && l.y + l.r * 2 > y0 && l.y - l.r * 2 < y1);
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      g.fillStyle = '#000'; g.fillRect(0, 0, BW, BH);
      g.setTransform(1 / LM, 0, 0, 1 / LM, 0, 0);
      g.globalCompositeOperation = 'lighter';
      g.imageSmoothingEnabled = true;
    }
    const list = this.back.list, per = Math.ceil(list.length / 4) || 1;
    for (let i = this.back.k; i < Math.min(list.length, this.back.k + per); i++) {
      const l = list[i], bright = on * strength(l);
      if (bright <= 0.002) continue;
      const R = l.r * HALO_END, col = l.color.map((c) => Math.round(c * 255)).join(',');
      g.globalAlpha = Math.min(1, bright);
      g.drawImage(gradSprite(HALO_STOPS, col, R), l.x - this.back.x - R, l.y - this.back.y - R * FLAT_Y, R * 2, R * 2 * FLAT_Y);
    }
    this.back.k += per;
    if (this.back.k >= list.length) {
      // complete: it becomes the front layer
      [this.bulbFront, this.bulbBack] = [this.bulbBack, this.bulbFront];
      this.front = { x: this.back.x, y: this.back.y, ok: true };
      this.back.k = 0;
    }
  }

  apply(ctx: CanvasRenderingContext2D, v: View, lights: Light[], sky: Sky, now: number, strength: (l: Light) => number = () => 1, bulbs: Light[] = []) {
    const inside = !this.night.darkness;
    const amb = this.ambient(sky);
    if (!inside && amb.every((c) => c > 0.999)) return; // full day: nothing to do
    const on = inside ? 1 : lightsOn(sky);
    // both layers in world pixels over the view (cheap), stretched smoothly onto the screen
    const w = v.vw + 2, h = v.vh + 2;
    // at half size: they are soft anyway, and it is a quarter of the pixels to fill
    const cw = Math.ceil(w / LM), ch = Math.ceil(h / LM);
    for (const c of [this.map, this.bloom]) if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
    const m = this.map.getContext('2d')!, b = this.bloom.getContext('2d')!;
    m.setTransform(1 / LM, 0, 0, 1 / LM, 0, 0); b.setTransform(1 / LM, 0, 0, 1 / LM, 0, 0);
    m.globalCompositeOperation = 'source-over';
    m.fillStyle = `rgb(${amb.map((c) => Math.round(c * 255)).join(',')})`;
    m.fillRect(0, 0, w, h);
    b.globalCompositeOperation = 'source-over';
    b.fillStyle = '#000';
    b.fillRect(0, 0, w, h);
    let bloomed = false;
    m.imageSmoothingEnabled = true; b.imageSmoothingEnabled = true;
    if (on > 0.002) {
      m.globalCompositeOperation = 'lighter';
      b.globalCompositeOperation = 'lighter';
      if (bulbs.length) {
        this.stepBulbs(v, bulbs, on, now, strength);
        // the layer uses black for no light: added with 'lighter' it only brightens
        if (this.front.ok) { m.globalAlpha = 1; m.drawImage(this.bulbFront, this.front.x - v.camX, this.front.y - v.camY, this.bulbFront.width * LM, this.bulbFront.height * LM); }
      }
      for (const l of lights) {
        let r = l.r, bright = on * strength(l);
        if (l.kind === 'flame') { r *= 1 + 0.05 * noise(now, l.seed); bright *= 1 + 0.08 * noise(now * 1.3, l.seed + 7); }
        else if (l.kind === 'lamp') { r *= 1 + 0.02 * noise(now * 0.4, l.seed); bright *= 1 + 0.02 * noise(now * 0.4, l.seed + 3); }
        if (bright <= 0.002) continue;
        const x = l.x - v.camX, y = l.y - v.camY;
        if (x + r * BLOOM_END < 0 || x - r * BLOOM_END > w || y + r * BLOOM_END < 0 || y - l.h - r * BLOOM_END > h) continue;
        const col = l.color.map((c) => Math.round(c * 255)).join(',');
        // the base size picks the sprite; the flicker only stretches it
        const ellipse = (g: CanvasRenderingContext2D, R: number, R0: number, stops: number[][], k: number) => {
          g.globalAlpha = Math.min(1, k);
          g.drawImage(gradSprite(stops, col, R0), x - R, y - R * FLAT_Y, R * 2, R * 2 * FLAT_Y);
        };
        ellipse(m, r * HALO_END, l.r * HALO_END, HALO_STOPS, bright);
        if (l.kind === 'bulb') continue; // small lights: no bloom
        ellipse(b, r * BLOOM_END, l.r * BLOOM_END, BLOOM_STOPS, bright);
        const gy = y - l.h;
        b.globalAlpha = Math.min(1, bright);
        b.drawImage(gradSprite(GLOW_STOPS, col, GLOW_R * 2.5), x - GLOW_R * 2.5, gy - GLOW_R * 2.5, GLOW_R * 5, GLOW_R * 5);
        bloomed = true;
      }
    }
    m.globalAlpha = 1; b.globalAlpha = 1;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = true; // only these two layers are smooth
    const dw = cw * LM * v.scale, dh = ch * LM * v.scale;
    if (!inside) {
      ctx.globalCompositeOperation = 'multiply';
      ctx.drawImage(this.map, 0, 0, dw, dh);
    }
    if (!inside && sky.night > 0.01) {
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
