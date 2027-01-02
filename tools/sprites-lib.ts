// Shared by sprites-export.ts and sprites-import.ts: file names, palette, PNG <-> character grids.
import { readFileSync } from 'node:fs';
import { decodePng, type Image } from './png.ts';

export const FRAME = 80;
export const ASSETS = new URL('../assets/sprites/', import.meta.url);
export const BODY_DIR = new URL('cuerpo/', ASSETS);
export const HAIR_DIR = new URL('peinados/', ASSETS);
export const BROW_DIR = new URL('cejas/', ASSETS);
export const MOUTH_DIR = new URL('bocas/', ASSETS);
export const EYE_DIR = new URL('ojos/', ASSETS);
/** Behind-the-body part of each hairstyle (same file names as peinados/). */
export const HAIR_BACK_DIR = new URL('peinados/atras/', ASSETS);
/** Torso clothes drawn by the artist: one folder per garment, one PNG per pose. */
export const TOP_ART_DIR = new URL('ropa/torso/', ASSETS);
export const PUPIL_DIR = new URL('pupilas/', ASSETS);
/** The artist's map of body parts, one PNG per pose (same names as cuerpo/). */
export const PARTS_DIR = new URL('cuerpo/partes/', ASSETS);
/** Part map colors: T torso and neck, L/R left/right arm, HL/HR left/right hand, G legs and hips. */
export const PART_COLORS: Record<string, 'T' | 'L' | 'R' | 'HL' | 'HR' | 'G'> = {
  '#ff0000': 'T', '#00c800': 'L', '#0000ff': 'R', '#ffff00': 'HL', '#00ffff': 'HR', '#ff00ff': 'G',
};
/**
 * Optional forearm colors in the part map (dark green: image-left arm, dark blue: image-right arm).
 * Without them the elbow is put halfway between the shoulder and the hand; with a hand raised to
 * the face (comer-N) that guess is wrong, so those maps paint the forearm.
 */
export const FOREARM_COLORS: Record<string, 'L' | 'R'> = { '#006400': 'L', '#000080': 'R' };
/** Leg clothes drawn by the artist (like ropa/torso): one folder per garment, one PNG per pose. */
export const BOTTOM_ART_DIR = new URL('ropa/piernas/', ASSETS);
/** Head and neck accessories drawn by the artist: one PNG each, aligned with parado.png. */
export const HEAD_ART_DIR = new URL('ropa/cabeza/', ASSETS);
export const NECK_ART_DIR = new URL('ropa/cuello/', ASSETS);
export const HORN_ART_DIR = new URL('ropa/cuernos/', ASSETS);
export const EAR_ART_DIR = new URL('ropa/orejas/', ASSETS);
/** Socks and shoes: one folder each, a PNG per pose like ropa/piernas (tools/ropa_pies.py draws them from parado). */
export const SOCK_ART_DIR = new URL('ropa/medias/', ASSETS);
export const SHOE_ART_DIR = new URL('ropa/calzado/', ASSETS);
/** Face accessories (masks, marks...) and glasses: one PNG on parado each, head-local like ropa/cabeza. */
export const FACE_ART_DIR = new URL('ropa/cara/', ASSETS);
export const GLASSES_ART_DIR = new URL('ropa/lentes/', ASSETS);
/** Pigtails (in the hair palette: they take the hair color), aligned with parado: image-left, image-right and loose ponytails. */
export const PIGTAIL_DIRS = { izquierda: new URL('coletas/izquierda/', ASSETS), derecha: new URL('coletas/derecha/', ASSETS), atras: new URL('coletas/atras/', ASSETS) };
/** Hair in sections (base, fringe, front locks, back hair), to be combined: hair palette, aligned with parado. */
export const HAIR_PART_DIRS = { atras: new URL('peinados/secciones/atras/', ASSETS), base: new URL('peinados/secciones/base/', ASSETS), flequillo: new URL('peinados/secciones/flequillo/', ASSETS), mechones: new URL('peinados/secciones/mechones/', ASSETS) };
/** Animal tails (and wings): gray, tinted; they follow the hips. Headphones: gray, head-local like ropa/cuernos. */
export const TAIL_ART_DIR = new URL('ropa/colas/', ASSETS);
export const PHONE_ART_DIR = new URL('ropa/audifonos/', ASSETS);
/** Hoods (head-local; atras/: their lining, behind the head), capes (behind the body; frente/: the shoulders and the
 *  clasp, in front) and wings (behind everything): both relative to the neck anchor. */
export const HOOD_ART_DIR = new URL('ropa/capuchas/', ASSETS);
export const CAPE_ART_DIR = new URL('ropa/capas/', ASSETS);
export const WING_ART_DIR = new URL('ropa/alas/', ASSETS);
/** Instruments held in both hands: one folder each, a PNG (80x80, fixed colors) per playing pose. */
export const INSTRUMENT_DIRS: Record<string, URL> = { guitarra: new URL('guitarra/', ASSETS), trompeta: new URL('trompeta/', ASSETS), violin: new URL('violin/', ASSETS), flauta: new URL('flauta/', ASSETS), piano: new URL('piano/', ASSETS) };
/** Pupil files, in the order the game uses them (gaze directions). */
export const PUPIL_NAMES = ['centro', 'arriba', 'arriba-derecha', 'derecha', 'abajo-derecha', 'abajo', 'abajo-izquierda', 'izquierda', 'arriba-izquierda'];
export const GEN_FILE = new URL('../shared/src/poses.gen.ts', import.meta.url);

/** File name (without .png) <-> pose name used by the game [<- pose it is drawn from, for new poses]. */
export const FIXED_POSES: [file: string, pose: string, base?: string][] = [
  ['parado', 'stand'],
  ['sentarse-1', 'sitA'], ['sentarse-2', 'sitB'], ['sentarse-3', 'sit'],
  ['acostarse-1', 'kneel'], ['acostarse-2', 'lie'],
  // comer: igual que parado / sentarse-3 / acostarse-2 pero con la mano (izquierda del personaje)
  // subiendo a la boca: -1 a medio camino, -2 bajo el mentón
  ['comer-1', 'eat1', 'stand'], ['comer-2', 'eat2', 'stand'],
  ['sentarse-comer-1', 'sitEat1', 'sit'], ['sentarse-comer-2', 'sitEat2', 'sit'],
  ['acostarse-comer-1', 'lieEat1', 'lie'], ['acostarse-comer-2', 'lieEat2', 'lie'],
  // patinar: parado con una pierna empujando hacia atrás (1: la de la derecha de la imagen, 2: la otra);
  // deslizarse es parado. lanzar: el brazo de la comida tira la bola de nieve (1 atrás, 2 suelta)
  ['patinar-1', 'skate1', 'stand'], ['patinar-2', 'skate2', 'stand'],
  ['lanzar-1', 'throw1', 'stand'], ['lanzar-2', 'throw2', 'stand'],
  ['sentarse-lanzar-1', 'sitThrow1', 'sit'], ['sentarse-lanzar-2', 'sitThrow2', 'sit'],
  ['acostarse-lanzar-1', 'lieThrow1', 'lie'], ['acostarse-lanzar-2', 'lieThrow2', 'lie'],
  // tocar la guitarra: los dos brazos nuevos (la guitarra va aparte, en guitarra/<pose>.png); 1 rasgueo arriba, 2 abajo
  ['tocar-1', 'play1', 'stand'], ['tocar-2', 'play2', 'stand'],
  ['sentarse-tocar-1', 'sitPlay1', 'sit'], ['sentarse-tocar-2', 'sitPlay2', 'sit'],
  ['acostarse-tocar-1', 'liePlay1', 'lie'], ['acostarse-tocar-2', 'liePlay2', 'lie'],
  ['trompeta-1', 'trumpet1', 'stand'], ['trompeta-2', 'trumpet2', 'stand'],
  ['sentarse-trompeta-1', 'sitTrumpet1', 'sit'], ['sentarse-trompeta-2', 'sitTrumpet2', 'sit'],
  ['acostarse-trompeta-1', 'lieTrumpet1', 'lie'], ['acostarse-trompeta-2', 'lieTrumpet2', 'lie'],
  ['violin-1', 'violin1', 'stand'], ['violin-2', 'violin2', 'stand'],
  ['sentarse-violin-1', 'sitViolin1', 'sit'], ['sentarse-violin-2', 'sitViolin2', 'sit'],
  ['acostarse-violin-1', 'lieViolin1', 'lie'], ['acostarse-violin-2', 'lieViolin2', 'lie'],
  ['flauta-1', 'flute1', 'stand'], ['flauta-2', 'flute2', 'stand'],
  ['sentarse-flauta-1', 'sitFlute1', 'sit'], ['sentarse-flauta-2', 'sitFlute2', 'sit'],
  ['acostarse-flauta-1', 'lieFlute1', 'lie'], ['acostarse-flauta-2', 'lieFlute2', 'lie'],
  ['piano-1', 'piano1', 'stand'], ['piano-2', 'piano2', 'stand'],
  ['sentarse-piano-1', 'sitPiano1', 'sit'], ['sentarse-piano-2', 'sitPiano2', 'sit'],
  ['acostarse-piano-1', 'liePiano1', 'lie'], ['acostarse-piano-2', 'liePiano2', 'lie'],
  // saludar con la mano (1 junto a la cabeza, 2 ladeada hacia afuera): tools/comer/saludar.py
  ['saludar-1', 'wave1', 'stand'], ['saludar-2', 'wave2', 'stand'],
  ['sentarse-saludar-1', 'sitWave1', 'sit'], ['sentarse-saludar-2', 'sitWave2', 'sit'],
  ['acostarse-saludar-1', 'lieWave1', 'lie'], ['acostarse-saludar-2', 'lieWave2', 'lie'],
  // en el trineo de la carrera (tools/trineos/pose.py): acostarse-2 con las piernas en la diagonal de la pista
  ['acostarse-trineo', 'lieSled', 'lie'],
];
export const walkFile = (i: number) => `caminar-${i + 1}`;

/**
 * Exact colors of every pixel kind. Body: o outline, b skin, s shade, d deep shade, R/r underwear.
 * Face (only read from parado.png): k lashes, w eye white, I iris, J light iris, x iris glow,
 * g eye shine, m brow/nose, c light brow. Hair: tones 1 (outline), 3 (shadow) and 5 (base).
 */
export const BODY_PAL: Record<string, string> = {
  o: '#64435d', b: '#ffe6df', s: '#ecd2cf', d: '#d8b8bb', R: '#bc1f41', r: '#8e1d37',
  k: '#000000', w: '#ffffff', I: '#5e5468', J: '#6d5f76', x: '#918b98', g: '#bfbbc3', m: '#b79aa2', c: '#e2c7c6',
  // the base model's white shorts (same white as the eyes: below the head it is read as shorts)
  W: '#ffffff', V: '#f0f0f0',
};
/** The owner's three hair colors: 1 outline, 3 shadow, 5 base. The game tints them with the player's color. */
export const HAIR_PAL: Record<string, string> = { 1: '#6f5900', 3: '#cca712', 5: '#ffd117' };
export const FACE_CHARS = 'kwIJxgmc';

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

export interface Grid { rows: string[]; inexact: number }

/**
 * Reads a sprite PNG as 80x80 colors ('#rrggbb', or null = empty).
 * Accepts 80x80 frames, 37x56 cells (the artist's sheet size, placed like the game does) and
 * whole-number enlargements of both (e.g. 400x400). Background: transparency, or the color of the
 * top-left corner when it is opaque.
 */
export function readPixels(file: URL): (string | null)[][] {
  const img = decodePng(readFileSync(file));
  const { k, dx, dy, w, h } = layout(img, file);
  const at = (x: number, y: number) => {
    const i = ((y * k + (k >> 1)) * img.width + (x * k + (k >> 1))) * 4;
    return [img.data[i], img.data[i + 1], img.data[i + 2], img.data[i + 3]];
  };
  const c0 = at(0, 0);
  const bgOpaque = c0[3] >= 128;
  const out: (string | null)[][] = Array.from({ length: FRAME }, () => Array(FRAME).fill(null));
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const p = at(x, y);
      if (p[3] < 128) continue;
      if (bgOpaque && Math.abs(p[0] - c0[0]) + Math.abs(p[1] - c0[1]) + Math.abs(p[2] - c0[2]) <= 12) continue;
      const fx = x + dx, fy = y + dy;
      if (fx >= 0 && fy >= 0 && fx < FRAME && fy < FRAME) out[fy][fx] = '#' + p.slice(0, 3).map((v) => v.toString(16).padStart(2, '0')).join('');
    }
  return out;
}

/**
 * Reads a drawing that may stick out of the 80x80 frame (hairstyles, pigtails, tails, accessories) as
 * "y,x" -> '#rrggbb', in the coordinates of the 80x80 frame (negative above or to its left). Besides the
 * usual sizes it accepts a 128x128 canvas: the same drawing with room around it, the 80x80 frame starting
 * at WIDE_X, WIDE_Y (parado.png pasted there lines up).
 */
export const WIDE = 128, WIDE_X = 24, WIDE_Y = 28;
export function readWide(file: URL): Map<string, string> {
  const img = decodePng(readFileSync(file));
  const out = new Map<string, string>();
  if (img.width !== WIDE || img.height !== WIDE) {
    readPixels(file).forEach((r, y) => r.forEach((c, x) => { if (c) out.set(y + ',' + x, c); }));
    return out;
  }
  for (let y = 0; y < WIDE; y++)
    for (let x = 0; x < WIDE; x++) {
      const i = (y * WIDE + x) * 4;
      if (img.data[i + 3] < 128) continue;
      out.set(y - WIDE_Y + ',' + (x - WIDE_X), '#' + [0, 1, 2].map((k) => img.data[i + k].toString(16).padStart(2, '0')).join(''));
    }
  return out;
}
/** The palette character nearest to each pixel of a readWide drawing. */
export function toPalette(px: Map<string, string>, pal: Record<string, string>): Map<string, string> {
  const entries = Object.entries(pal).map(([ch, hx]) => [ch, rgb(hx)] as const);
  const out = new Map<string, string>();
  for (const [k, hx] of px) {
    const p = rgb(hx);
    let best = '', bd = Infinity;
    for (const [ch, c] of entries) {
      const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2;
      if (d < bd) { bd = d; best = ch; }
    }
    out.set(k, best);
  }
  return out;
}

/** Reads a sprite PNG as an 80x80 grid of palette characters ('.' = empty): the nearest color wins. */
export function readGrid(file: URL, pal: Record<string, string>): Grid {
  const px = readPixels(file);
  const entries = Object.entries(pal).map(([ch, hx]) => [ch, rgb(hx)] as const);
  let inexact = 0;
  const rows = px.map((r) => r.map((hx) => {
    if (!hx) return '.';
    const p = rgb(hx);
    let best = '', bd = Infinity;
    for (const [ch, c] of entries) {
      const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2;
      if (d < bd) { bd = d; best = ch; }
    }
    if (bd > 0) inexact++;
    return best;
  }).join(''));
  return { rows, inexact };
}

function layout(img: Image, file: URL) {
  const { width: W, height: H } = img;
  if (W % FRAME === 0 && H === W) return { k: W / FRAME, dx: 0, dy: 0, w: FRAME, h: FRAME };
  if (W % 37 === 0 && H % 56 === 0 && W / 37 === H / 56) return { k: W / 37, dx: 20, dy: 20, w: 37, h: 56 };
  throw new Error(`${file.pathname.split('/').pop()}: tamaño ${W}x${H}. Usa 80x80 (o 37x56), o un aumento exacto (x2, x3, x5...).`);
}
