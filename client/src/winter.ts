/**
 * Winter: skating on the ice and snowballs.
 *
 * - assets/sprites/patines/<pose file>.png: the blades, 80×80 like the body, drawn under it while on ice
 *   (the whole character is lifted LIFT px; its shadow stays on the ground).
 * - assets/efectos/: bola-nieve.png, bola-nieve-sombra.png, nieve-estallido-1..5.png, mira.png (the
 *   cursor while holding a snowball), boton-bola-nieve.png, and sonidos/nieve-*.wav.
 * The hand of each pose is in assets/sprites/comida/manos.json ("mano"), shared with the food.
 */
import { ANCHOR_X, ANCHOR_Y, type Anim, type PoseName } from '../../shared/src/character.ts';
import { handOf } from './food.ts';
import { gameVolume } from './volume.ts';
import ballUrl from '../../assets/efectos/bola-nieve.png?url';
import ballShadowUrl from '../../assets/efectos/bola-nieve-sombra.png?url';
import miraUrl from '../../assets/efectos/mira.png?url';
import grabUrl from '../../assets/efectos/sonidos/nieve-agarrar.wav?url';
import throwUrl from '../../assets/efectos/sonidos/nieve-lanzar.wav?url';
import popUrl from '../../assets/efectos/sonidos/nieve-estallar.wav?url';
export { default as snowballButtonUrl } from '../../assets/efectos/boton-bola-nieve.png?url';


export { SNOWBALL } from '../../shared/src/protocol.ts';
/** The cursor while holding a snowball (computers). */
export const AIM_CURSOR = `url(${miraUrl}) 16 16, crosshair`;

const loadImg = (url: string) => { const im = new Image(); im.src = url; return im; };
const ready = (im: HTMLImageElement) => im.complete && im.naturalWidth > 0;
const BALL = loadImg(ballUrl), BALL_SHADOW = loadImg(ballShadowUrl);
const BURST_PNG = import.meta.glob('../../assets/efectos/nieve-estallido-*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const BURST = Object.entries(BURST_PNG).sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true })).map(([, u]) => loadImg(u));

// ---------------- skating
const BLADE_PNG = import.meta.glob('../../assets/sprites/patines/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const BLADES = new Map(Object.entries(BLADE_PNG).map(([p, u]) => [p.slice(p.lastIndexOf('/') + 1, -4), loadImg(u)]));
/** How much the skates lift the character (px). */
export const LIFT = 3;
/** The blades' file for a pose; null for poses without skates (sitting, lying). */
function bladeFile(pose: PoseName): string | null {
  if (pose === 'stand') return 'parado';
  const w = /^walk(\d+)$/.exec(pose);
  if (w) return `caminar-${Number(w[1]) + 1}`;
  const MAP: Partial<Record<PoseName, string>> = { skate1: 'patinar-1', skate2: 'patinar-2', eat1: 'comer-1', eat2: 'comer-2', throw1: 'lanzar-1', throw2: 'lanzar-2',
    play1: 'parado', play2: 'parado', trumpet1: 'parado', trumpet2: 'parado', violin1: 'parado', violin2: 'parado',
    flute1: 'parado', flute2: 'parado', piano1: 'parado', piano2: 'parado' }; // playing only moves the arms
  return MAP[pose] ?? null;
}
/** Does this pose wear skates (when on ice)? */
export const skatePose = (pose: PoseName) => bladeFile(pose) !== null;

/** Draws an 80×80 frame image like drawCharacter (feet at x, y; face -1 mirrors). */
function drawFrameImage(ctx: CanvasRenderingContext2D, im: HTMLImageElement, x: number, y: number, scale: number, face: 1 | -1) {
  const top = Math.round(y - ANCHOR_Y * scale);
  if (face === 1) { ctx.drawImage(im, Math.round(x - ANCHOR_X * scale), top, im.width * scale, im.height * scale); return; }
  ctx.save();
  ctx.translate(Math.round(x + (ANCHOR_X + 1) * scale), top);
  ctx.scale(-1, 1);
  ctx.drawImage(im, 0, 0, im.width * scale, im.height * scale);
  ctx.restore();
}
/** The shadow on the ground under a skater (the body's own is left out: it is lifted). */
export function drawSkateShadow(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number) {
  ctx.fillStyle = 'rgba(0,0,0,0.235)';
  ctx.beginPath();
  ctx.ellipse(x + scale / 2, y + scale / 2, 9 * scale, 2.2 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
}
/** The blades, under the body (y: the lifted feet). */
export function drawBlades(ctx: CanvasRenderingContext2D, pose: PoseName, x: number, y: number, scale: number, face: 1 | -1) {
  const f = bladeFile(pose), im = f ? BLADES.get(f) : null;
  if (im && ready(im)) drawFrameImage(ctx, im, x, y, scale, face);
}

// ---------------- snowballs in the hand and thrown
/** The hand of a pose in world px from the feet (mirrored with the character). */
export function handPoint(pose: PoseName, face: 1 | -1): [number, number] {
  const [hx, hy] = handOf(pose);
  return [face === 1 ? hx - ANCHOR_X : ANCHOR_X + 1 - hx, hy - ANCHOR_Y];
}
/** The snowball in the hand (x, y: the feet on screen, already lifted if skating). */
export function drawHeldSnowball(ctx: CanvasRenderingContext2D, pose: PoseName, x: number, y: number, scale: number, face: 1 | -1) {
  if (!ready(BALL)) return;
  const [dx, dy] = handPoint(pose, face);
  ctx.drawImage(BALL, Math.round(x + (dx - BALL.width / 2) * scale), Math.round(y + (dy - BALL.height / 2) * scale), BALL.width * scale, BALL.height * scale);
}

/** Throwing: arm back, then let go, then back to the pose it had. */
const THROW_POSES: Record<'stand' | 'sit' | 'lie', [PoseName, PoseName]> = {
  stand: ['throw1', 'throw2'], sit: ['sitThrow1', 'sitThrow2'], lie: ['lieThrow1', 'lieThrow2'],
};
export const THROW_BACK_MS = 180, THROW_MS = 330;
export interface Throwing { start: number; mode: 'stand' | 'sit' | 'lie'; tx: number; ty: number; launched: boolean }
export const throwMode = (anim: Anim): Throwing['mode'] => (anim === 'sit' ? 'sit' : anim === 'lie' ? 'lie' : 'stand');
/** The throwing pose now, or null when it is over. */
export function throwPose(t: Throwing, now: number): PoseName | null {
  const e = now - t.start;
  return e < THROW_BACK_MS ? THROW_POSES[t.mode][0] : e < THROW_MS ? THROW_POSES[t.mode][1] : null;
}
/** The pose whose hand lets the ball go. */
export const releasePose = (t: Throwing) => THROW_POSES[t.mode][1];

// ---------------- sounds (several at once: each play is a copy)
const SOUNDS = { grab: grabUrl, throw: throwUrl, pop: popUrl };
export function playSfx(name: keyof typeof SOUNDS, vol = 1) {
  const v = Math.max(0, Math.min(1, vol * gameVolume.volume));
  if (v < 0.02) return;
  const a = new Audio(SOUNDS[name]);
  a.volume = v;
  void a.play().catch(() => {});
}
/** Quieter the farther from you (silent past ~500 px). */
export const volumeAt = (dist: number) => Math.max(0, 1 - dist / 500);

interface Flight { x0: number; y0: number; g0: number; x1: number; y1: number; t0: number; dur: number; h: number }
interface Burst { x: number; y: number; t0: number }
const BURST_FRAME_MS = 70;

/** Snowballs in the air and their bursts: drawn over everything in the world. */
export class SnowFx {
  private flights: Flight[] = [];
  private bursts: Burst[] = [];
  /** A ball from (x0, y0) (the hand; g0: the ground under it, the thrower's feet) to the ground point (x1, y1). */
  launch(x0: number, y0: number, g0: number, x1: number, y1: number, now: number) {
    const dist = Math.hypot(x1 - x0, y1 - g0);
    this.flights.push({ x0, y0, g0, x1, y1, t0: now, dur: Math.min(0.9, Math.max(0.25, dist / 260)) * 1000, h: Math.min(40, dist * 0.25) });
  }
  /** listener: your feet, for the volume of the bursts. */
  draw(ctx: CanvasRenderingContext2D, toScreen: (x: number, y: number) => number[], scale: number, now: number, listener: [number, number]) {
    this.flights = this.flights.filter((f) => {
      const t = (now - f.t0) / f.dur;
      if (t >= 1) {
        this.bursts.push({ x: f.x1, y: f.y1, t0: now });
        playSfx('pop', 0.8 * volumeAt(Math.hypot(f.x1 - listener[0], f.y1 - listener[1])));
        return false;
      }
      const x = f.x0 + (f.x1 - f.x0) * t, y = f.y0 + (f.y1 - f.y0) * t, z = f.h * Math.sin(Math.PI * t);
      if (ready(BALL_SHADOW)) {
        // the shadow: on the ground under the ball, from the thrower's feet to the target
        const gy = f.g0 + (f.y1 - f.g0) * t;
        const [sx, sy] = toScreen(x - BALL_SHADOW.width / 2, gy - BALL_SHADOW.height / 2);
        ctx.globalAlpha = 0.35;
        ctx.drawImage(BALL_SHADOW, sx, sy, BALL_SHADOW.width * scale, BALL_SHADOW.height * scale);
        ctx.globalAlpha = 1;
      }
      if (ready(BALL)) {
        const [sx, sy] = toScreen(x - BALL.width / 2, y - z - BALL.height / 2);
        ctx.drawImage(BALL, sx, sy, BALL.width * scale, BALL.height * scale);
      }
      return true;
    });
    this.bursts = this.bursts.filter((b) => {
      const k = Math.floor((now - b.t0) / BURST_FRAME_MS);
      if (k >= BURST.length) return false;
      const im = BURST[k];
      if (ready(im)) {
        const [sx, sy] = toScreen(b.x - im.width / 2, b.y - im.height / 2);
        ctx.drawImage(im, sx, sy, im.width * scale, im.height * scale);
      }
      return true;
    });
  }
}
