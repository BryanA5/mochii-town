/** Flying, on screen: how high each one is, the beat of their wings, their shadow on the ground and the button's pictures. The rules are in shared/src/vuelo.ts and world.ts. */
import type { Animator } from './sprites.ts';
import { wingsName, type Appearance, type FaceOverride } from '../../shared/src/character.ts';
import { FLY_MS, FLY_UP, beatNow, canFlyOver } from '../../shared/src/vuelo.ts';
import type { MapObject } from '../../shared/src/map.gen.ts';

export interface Flight {
  /** Flying (going up or staying up); false: on the ground, or coming down. */
  fly?: boolean;
  /** 0 on the ground … 1 up; and how many px over it they are drawn now. */
  alt: number; air: number;
  /** The frame of the wings' beat (undefined: on the ground). */
  beat?: number;
  /** How much they lean forward (0 … 1, and its step 0, 1, 2), and how much of their shadow shows (0 past a cliff). */
  tilt: number; lean: number; shade: number;
}
export const onGround = (): Flight => ({ alt: 0, air: 0, tilt: 0, lean: 0, shade: 1 });
export const inTheAir = (fly?: boolean): Flight => ({ ...onGround(), ...(fly && { fly, alt: 1, air: FLY_UP }) });

/** Once per frame. side: are they moving to a side? ground: is there ground under them? */
export function flightTick(f: Flight, an: Animator, app: Appearance, seed: number, side: boolean, ground: boolean, dt: number, now: number) {
  const step = (dt * 1000) / FLY_MS;
  f.alt = f.fly ? Math.min(1, f.alt + step) : Math.max(0, f.alt - step);
  an.air = f.alt > 0.25;
  if (!f.alt) { f.air = f.tilt = f.lean = 0; f.beat = undefined; f.shade = 1; return; }
  const wings = wingsName(app), { k, bob } = beatNow(wings ?? '', now, seed), up = f.alt * f.alt * (3 - 2 * f.alt);
  f.air = Math.round((FLY_UP + bob) * up);
  f.beat = wings ? k : undefined;
  f.tilt += ((side && f.fly ? 1 : 0) - f.tilt) * Math.min(1, dt * 9);
  f.lean = f.tilt > 0.7 ? 2 : f.tilt > 0.25 ? 1 : 0;
  f.shade += ((ground ? 1 : 0) - f.shade) * Math.min(1, dt * 10);
}
/** What a look needs in the air. */
export const inAir = (f: Flight, look: FaceOverride): FaceOverride => (f.air || f.beat !== undefined ? { ...look, noShadow: true, ...(f.beat !== undefined && { fly: f.beat, lean: f.lean }) } : look);

/** The shadow on the ground under them (x, y on screen): smaller and lighter the higher they are. */
export function drawFlyShadow(ctx: CanvasRenderingContext2D, f: Flight, x: number, y: number, scale: number) {
  const a = (0.32 - 0.1 * f.alt) * f.shade;
  if (a < 0.02) return;
  const rx = 11 - 2 * f.alt, ry = 3;
  ctx.fillStyle = `rgba(0,0,0,${a.toFixed(3)})`;
  for (let j = -2; j <= 2; j++) {
    const half = Math.round(rx * Math.sqrt(1 - (j / ry) ** 2));
    ctx.fillRect(x - half * scale, y + j * scale, (half * 2 + 1) * scale, scale);
  }
}

const LOW = new WeakMap<MapObject, boolean>();
/** Is this thing of the map (inside: of an interior) under someone who flies (drawn behind them even when it is nearer)? */
export function isLow(o: MapObject, inside: boolean): boolean {
  let v = LOW.get(o);
  if (v === undefined) LOW.set(o, (v = canFlyOver(o.name, inside ? o.y - o.y0 : undefined)));
  return v;
}

/** The button: a pair of wings with an arrow up (take off) or down (come down). */
export const FLY_ICON = [
  '..........o..........',
  '.........oGo.........',
  '........oGLGo........',
  '.......oGLLGGo.......',
  '.oo...oGLLLGGGo...oo.',
  'oWWoo.oooLGGooo.ooWWo',
  'oWWWWo..oLGGo..oWWWWo',
  '.oWWWWo.oLGGo.oWWWWo.',
  '.owwWWWooLGGooWWWwwo.',
  '..ooWWWWoLGGoWWWWoo..',
  '...owwWWoLGGoWWwwo...',
  '....oowwoLGGowwoo....',
  '......oooLGGooo......',
  '........oLGGo........',
  '........ooooo........',
], LAND_ICON = [
  '........ooooo........',
  '.oo.....oLGGo.....oo.',
  'oWWoo...oLGGo...ooWWo',
  'oWWWWo..oLGGo..oWWWWo',
  '.oWWWWo.oLGGo.oWWWWo.',
  '.owwWWWooLGGooWWWwwo.',
  '..ooWWWWoLGGoWWWWoo..',
  '...owwWWoLGGoWWwwo...',
  '....oowwoLGGowwoo....',
  '......oooLGGooo......',
  '......oGLLLGGGo......',
  '.......oGLLGGo.......',
  '........oGLGo........',
  '.........oGo.........',
  '..........o..........',
];
export const FLY_COLORS = { o: '#2a2226', G: '#3fae5a', L: '#8be29a', W: '#ffffff', w: '#c3d1ed' }, LAND_COLORS = { ...FLY_COLORS, G: '#e0803a', L: '#ffc48a' };
