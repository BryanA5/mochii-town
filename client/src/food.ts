/**
 * Food in the hand, eating, crumbs and the z's of /zzz.
 *
 * - assets/sprites/comida/<food>.png (whole), <food>-1.png and -2.png (one and two bites), migajas-<food>.png.
 * - comida.json: per food, its size, `agarre` (the point that goes on the hand) and `boca` (the point that
 *   touches the mouth when biting), and the crumbs' colors.
 * - manos.json: `mano[pose]` = the middle of the hand that holds the food, `boca[pose]` = the middle of the
 *   mouth in the eating poses, in the 80×80 frame.
 * The food is drawn over the whole character, in the frame's coordinates, so it follows the hand while
 * walking, sitting or lying, and it mirrors with the character.
 */
import z1Url from '../../assets/efectos/z-1.png?url';
import z2Url from '../../assets/efectos/z-2.png?url';
import { baseOf, isSchool, schoolName } from '../../shared/src/escuela.ts';
import { COOK_ITEMS, cookItem, isDish } from '../../shared/src/cocina.ts';
import { ANCHOR_X, ANCHOR_Y, poseHeadCenter, poseHeadTop, type Anim, type PoseName } from '../../shared/src/character.ts';

interface FoodInfo { w: number; h: number; agarre: [number, number]; boca: [number, number]; migajas: string[] }
interface Hands { mano: Record<string, [number, number]>; boca: Record<string, [number, number]> }

const JSON_FILES = import.meta.glob('../../assets/sprites/comida/*.json', { eager: true, import: 'default' }) as Record<string, unknown>;
/** The kitchen's ingredients and dishes (assets/sprites/cocina/): same files; grande/ has them big, for the kitchen's windows. */
const COOK_JSON = import.meta.glob('../../assets/sprites/cocina/cocina.json', { eager: true, import: 'default' }) as Record<string, Record<string, FoodInfo>>;
const COOK_PNG = import.meta.glob('../../assets/sprites/cocina/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const BIG_PNG = import.meta.glob('../../assets/sprites/cocina/grande/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const FOODS = { ...(JSON_FILES['../../assets/sprites/comida/comida.json'] as object), ...Object.values(COOK_JSON)[0] } as Record<string, FoodInfo>;
const HANDS = (JSON_FILES['../../assets/sprites/comida/manos.json'] ?? { mano: {}, boca: {} }) as Hands;
const PNG = import.meta.glob('../../assets/sprites/comida/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

/** Every image of assets/sprites/comida/, by file name without .png, loaded right away (they are small). */
const images = new Map<string, HTMLImageElement>(Object.entries({ ...PNG, ...COOK_PNG }).map(([path, url]) => {
  const im = new Image();
  im.src = url;
  return [path.slice(path.lastIndexOf('/') + 1, -4), im];
}));
/** An image by name (null if there is none, or until it has loaded). */
function img(name: string): HTMLImageElement | null {
  const im = images.get(name);
  return im?.complete && im.naturalWidth ? im : null;
}
const loadImg = (url: string) => { const im = new Image(); im.src = url; return im; };
const Z_SMALL = loadImg(z1Url), Z_BIG = loadImg(z2Url);

/** The middle of the hand in a pose, in the 80×80 frame. */
export const handOf = (pose: PoseName): [number, number] => HANDS.mano[pose] ?? HANDS.mano.stand ?? [ANCHOR_X + 9, ANCHOR_Y - 14];
export const isFood = (name: string | null | undefined): name is string => !!name && !!FOODS[name];
/** Can it be eaten as it is? (flour or a raw egg can't) */
export const isEdible = (name: string | null | undefined): name is string => isFood(name) && (cookItem(name) ? !!cookItem(name)!.edible : true);
/** Its picture as it is in the hand, once loaded (for the plates on the tables). */
export const foodImage = (name: string) => img(name);
/** Its big picture, for the kitchen's windows. */
export const bigUrl = (name: string) => BIG_PNG[`../../assets/sprites/cocina/grande/${name}.png`] ?? foodUrl(name);

// ---------------- eating
/** The poses of each mode: [hand at the chest, hand under the chin]. */
const EAT_POSES: Record<'stand' | 'sit' | 'lie', [PoseName, PoseName]> = {
  stand: ['eat1', 'eat2'], sit: ['sitEat1', 'sitEat2'], lie: ['lieEat1', 'lieEat2'],
};
/** A pose of the timeline: how long (ms), which (1 or 2), the food's bites (0..2, -1 = gone), the mouth (7 open, 8 closed). */
const EAT_STEPS: [ms: number, pose: 1 | 2, bites: number, mouth?: number][] = [
  [120, 1, 0],
  [200, 2, 0],
  [170, 2, 1, 7], [170, 2, 1, 8], [170, 2, 1, 7], [170, 2, 1, 8],
  [170, 2, 2, 7], [170, 2, 2, 8], [170, 2, 2, 7], [170, 2, 2, 8],
  [150, 1, -1],
];
export const EAT_MS = EAT_STEPS.reduce((t, s) => t + s[0], 0);
/** When the food is gone (the crumbs fall). */
export const EAT_GONE_MS = EAT_STEPS.slice(0, -1).reduce((t, s) => t + s[0], 0);

/** Eating: from what pose it started (the mode), when, and what (kept even if the hand is emptied meanwhile). */
export interface Eating { start: number; mode: 'stand' | 'sit' | 'lie'; food: string }
/** The mode for a resting animation (walking can't eat). */
export function eatMode(anim: Anim): Eating['mode'] | null {
  return anim === 'idle' ? 'stand' : anim === 'sit' ? 'sit' : anim === 'lie' ? 'lie' : null;
}
/** The eating frame at this moment, or null when it is over. */
export function eatFrame(e: Eating, now: number): { pose: PoseName; bites: number; mouth?: number; atMouth: boolean } | null {
  let t = now - e.start;
  for (const [ms, p, bites, mouth] of EAT_STEPS) {
    if (t < ms) return { pose: EAT_POSES[e.mode][p - 1], bites, mouth, atMouth: p === 2 };
    t -= ms;
  }
  return null;
}

/**
 * Draws the food in the hand, over the character drawn with the same (x, y, scale, face) (feet at x, y).
 * bites: 0 whole, 1 or 2 bitten. atMouth: in the "hand under the chin" frames the food's mouth point goes
 * on the character's mouth (one pixel ahead) instead of its grip on the hand.
 */
export function drawHeldFood(ctx: CanvasRenderingContext2D, food: string, bites: number, pose: PoseName, x: number, y: number, scale: number, face: 1 | -1, atMouth = false, shift: [number, number] = [0, 0]) {
  const info = FOODS[food];
  const im = img(bites > 0 ? `${food}-${bites}` : food);
  if (!info || !im) return;
  const mouth = atMouth ? HANDS.boca[pose] : undefined;
  const hand = HANDS.mano[pose] ?? HANDS.mano.stand;
  if (!mouth && !hand) return;
  // carried in the raised hand (throw2 and the like): it stands on the palm, away from the body
  const agarre: [number, number] = pose.toLowerCase().endsWith('throw2') && !isDish(food) ? [info.w * 0.42, info.h - 1.5] : info.agarre;
  // top-left of the food in the frame
  const fx = mouth ? Math.round(mouth[0] + 1 - info.boca[0]) : Math.round(hand[0] - agarre[0]) + shift[0];
  const fy = mouth ? Math.round(mouth[1] - info.boca[1]) : Math.round(hand[1] - agarre[1]) + shift[1];
  const top = Math.round(y - ANCHOR_Y * scale);
  if (face === 1) {
    ctx.drawImage(im, Math.round(x - ANCHOR_X * scale) + fx * scale, top + fy * scale, im.width * scale, im.height * scale);
    return;
  }
  // mirrored like the character (see drawCharacter): the frame's column fx lands where 2·ANCHOR_X - fx would
  ctx.save();
  ctx.translate(Math.round(x + (ANCHOR_X + 1) * scale), top);
  ctx.scale(-1, 1);
  ctx.drawImage(im, fx * scale, fy * scale, im.width * scale, im.height * scale);
  ctx.restore();
}

/** The middle of the mouth in an eating pose, in world px from the feet (for the crumbs). */
export function mouthOffset(pose: PoseName, face: 1 | -1): [number, number] {
  const m = HANDS.boca[pose] ?? [ANCHOR_X + 6, ANCHOR_Y - 40];
  return [(m[0] + 0.5 - ANCHOR_X) * face, m[1] - ANCHOR_Y];
}

// ---------------- crumbs: fall about 12 px in 0.5 s, then fade out in about 1 s
interface Crumbs { food: string; x: number; y: number; t0: number; face: 1 | -1; bits: { dx: number; c: string; v: number }[] }
const FALL_MS = 500, FADE_MS = 1000;
export class CrumbFx {
  private list: Crumbs[] = [];
  /** Crumbs of this food from a mouth at world (x, y). */
  drop(food: string, x: number, y: number, face: 1 | -1, now: number) {
    const cols = FOODS[food]?.migajas ?? ['#c9b27a'];
    const bits = Array.from({ length: 3 + Math.floor(Math.random() * 2) }, () => ({ dx: (Math.random() - 0.5) * 7, c: cols[Math.floor(Math.random() * cols.length)], v: 0.8 + Math.random() * 0.5 }));
    this.list.push({ food, x, y, t0: now, face, bits });
  }
  draw(ctx: CanvasRenderingContext2D, toScreen: (x: number, y: number) => number[], scale: number, now: number) {
    this.list = this.list.filter((c) => now - c.t0 < FALL_MS + FADE_MS);
    for (const c of this.list) {
      const t = now - c.t0, k = Math.min(1, t / FALL_MS);
      const fall = 12 * k * k; // speeding up, like falling
      ctx.globalAlpha = t < FALL_MS ? 1 : 1 - (t - FALL_MS) / FADE_MS;
      const im = img(`migajas-${c.food}`);
      if (im) {
        const [sx, sy] = toScreen(c.x - im.width / 2, c.y + fall - im.height / 2);
        if (c.face === 1) ctx.drawImage(im, sx, sy, im.width * scale, im.height * scale);
        else { ctx.save(); ctx.translate(sx + im.width * scale, sy); ctx.scale(-1, 1); ctx.drawImage(im, 0, 0, im.width * scale, im.height * scale); ctx.restore(); }
      } else {
        // a few loose pixels in the food's colors, spreading a little
        for (const b of c.bits) {
          ctx.fillStyle = b.c;
          const [sx, sy] = toScreen(c.x + b.dx * k, c.y + fall * b.v);
          ctx.fillRect(sx, sy, scale, scale);
        }
      }
    }
    ctx.globalAlpha = 1;
  }
}

// ---------------- /zzz: a z is born by the top of the head every 0.9 s, on the side it faces, rises about
// 14 px swaying gently, grows from small to big halfway and fades out in 1.6 s; at most 3 at a time
const Z_EVERY = 900, Z_LIFE = 1600, Z_RISE = 14, Z_MAX = 3;
interface Z { t0: number; sway: number }
/** A music note (o outline, w fill), small and big, in the z's colors: they float over whoever plays. */
const NOTE_PX = [
  ['..oooo', '..owwo', '..o.oo', '..o...', 'ooo...', 'owo...', 'ooo...'],
  ['...oooo', '...owwo', '...owoo', '...o...', '...o...', 'oooo...', 'owwo...', 'oooo...'],
];
const noteImg = (rows: string[]) => {
  const c = document.createElement('canvas');
  c.width = rows[0].length; c.height = rows.length;
  const g = c.getContext('2d')!;
  rows.forEach((r, y) => [...r].forEach((ch, x) => {
    if (ch === '.') return;
    g.fillStyle = ch === 'o' ? 'rgb(100,67,93)' : 'rgba(242,246,253,0.67)';
    g.fillRect(x, y, 1, 1);
  }));
  return c;
};
type Pic = HTMLImageElement | HTMLCanvasElement;
const ready = (im: Pic) => im instanceof HTMLCanvasElement || (im.complete && im.naturalWidth > 0);
export class Zzz {
  private zs: Z[] = [];
  private pics: [Pic, Pic];
  /** notes: music notes instead of z's (someone playing an instrument). */
  constructor(notes = false) { this.pics = notes ? [noteImg(NOTE_PX[0]), noteImg(NOTE_PX[1])] : [Z_SMALL, Z_BIG]; }
  private next = 0;
  /** Some z's still fading out (after waking up). */
  get busy() { return this.zs.length > 0; }
  /** Call every frame for a sleeping player (or with asleep false to let the last ones finish). */
  draw(ctx: CanvasRenderingContext2D, asleep: boolean, pose: PoseName, x: number, y: number, face: 1 | -1, toScreen: (x: number, y: number) => number[], scale: number, now: number) {
    this.zs = this.zs.filter((z) => now - z.t0 < Z_LIFE);
    if (asleep && now >= this.next && this.zs.length < Z_MAX) {
      this.zs.push({ t0: now, sway: Math.random() * Math.PI * 2 });
      this.next = now + Z_EVERY;
    }
    if (!asleep) this.next = 0;
    if (!this.zs.length) return;
    // the crown: the top of the head, towards the side it faces
    const [hx] = poseHeadCenter(pose);
    const cx = x + (hx + 6) * face, cy = y - poseHeadTop(pose) + 2;
    for (const z of this.zs) {
      const t = (now - z.t0) / Z_LIFE;
      const im = this.pics[t < 0.5 ? 0 : 1];
      if (!ready(im)) continue;
      const zx = cx + face * (t * 5 + Math.sin(z.sway + t * Math.PI * 2) * 1.5);
      const zy = cy - t * Z_RISE;
      ctx.globalAlpha = 1 - t;
      const [sx, sy] = toScreen(zx - im.width / 2, zy - im.height);
      ctx.drawImage(im, sx, sy, im.width * scale, im.height * scale);
    }
    ctx.globalAlpha = 1;
  }
}

/** The URL of a food's whole image (for buttons). */
/** The instruments: their picture on the map. */
const OBJ = import.meta.glob('../../assets/mapa/objetos/{guitarra,trompeta,violin,flauta,piano}.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const SCHOOL_PNG = import.meta.glob('../../assets/sprites/escuela/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export const foodUrl = (name: string) => SCHOOL_PNG[`../../assets/sprites/escuela/${baseOf(name)}.png`] ?? PNG[`../../assets/sprites/comida/${name}.png`] ?? COOK_PNG[`../../assets/sprites/cocina/${name}.png`] ?? OBJ[`../../assets/mapa/objetos/${name}.png`] ?? '';

/** How a food is called in messages ("te quiere dar una manzana"). */
const FOOD_NAMES: Record<string, string> = {
  manzana: 'una manzana', naranja: 'una naranja', pera: 'una pera', platano: 'un plátano', palta: 'una palta',
  'sandia-tajada': 'una tajada de sandía', uvas: 'unas uvas', arvejas: 'unas arvejas', zanahoria: 'una zanahoria',
  ...Object.fromEntries(Object.entries(COOK_ITEMS).map(([k, v]) => [k, v.name])),
  pan: 'un pan', pretzel: 'un pretzel', pastel: 'un pastel', 'caramelo-palo': 'un caramelo', guitarra: 'una guitarra', trompeta: 'una trompeta', violin: 'un violín', flauta: 'una flauta', piano: 'un piano',
};
export const foodName = (f: string) => (isSchool(f) ? schoolName(f) : null) ?? FOOD_NAMES[f] ?? f.replace(/-/g, ' ');
