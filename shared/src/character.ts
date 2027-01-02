/**
 * Human Town character renderer (front view only).
 * The body is the artist's own pixel art (poses.gen.ts): every pixel keeps its outline and shade
 * level, and is recolored from the player's skin and clothes. Hairstyles are the artist's pixels too
 * (recolored tone by tone); clothes accessories are overlays with automatic outlines. Runs in the browser and in Node (returns raw RGBA).
 */
import { NEAR, RELIEVE, relieveHair, relieveShadows } from './relieve.ts';
import { beatStamp } from './vuelo.ts';
import { hexToRgb, isHex, outlineOf, shadowOf, deepOf, lightOf, mix, type RGB } from './color.ts';
import { MARKINGS } from './markings.ts';
import {
  POSE_BITMAPS, HEAD_ROWS, EYE_L as EYE_BOX_L, EYE_R as EYE_BOX_R, NOSE, HAIR_STYLES, BROW_LAYERS, MOUTH_LAYERS, EYE_LAYERS, PUPILS,
  TOP_ART, BOTTOM_ART, SOCK_ART, SHOE_ART, HEAD_ART, NECK_ART, HORN_ART, EAR_ART, FACE_ART, GLASSES_ART, WALK_FRAMES, HOOD_ART, CAPE_ART, WING_ART, INSTRUMENT_ART,
  PIGTAIL_LEFT, PIGTAIL_RIGHT, PIGTAIL_BACK, HAIR_BACKS, HAIR_BASES, HAIR_BANGS, HAIR_LOCKS, TAIL_ART, PHONE_ART, type PigtailBitmap,
  type PoseBitmap, type FaceLayer, type EyeBox, type ArtStamp, type AccessoryArt,
} from './poses.gen.ts';

export const FRAME_W = 80;
export const FRAME_H = 80;
/**
 * Room around the 80x80 frame for what sticks out of it (tall pigtails, long horns, wide tails). Everything
 * keeps its 80x80 coordinates (they may be negative); renderCharacter(..., full) returns the whole picture
 * and the pixel where the 80x80 frame starts.
 */
export const PAD_X = 24;
export const PAD_TOP = 28;
const FULL_W = FRAME_W + PAD_X * 2;
const FULL_H = FRAME_H + PAD_TOP;
/** The character's feet touch the ground at this point of the frame. */
export const ANCHOR_X = 38;
export const ANCHOR_Y = 73;

/** Stable states (sent over the network). Transitions between them are animated locally.
 * walk (Shift held) and run (the default) play the same frames at different speeds. */
/** skate: pushing on the ice (gliding is idle on the ice). */
export type Anim = 'idle' | 'walk' | 'run' | 'sit' | 'lie' | 'skate';
export const ANIMS: readonly Anim[] = ['idle', 'walk', 'run', 'sit', 'lie'];

// ---------------------------------------------------------------------------------------------
// Catalog

export interface StyleDef { name: string; colors: string[]; slots?: string[] }
export type ItemSlot = 'hairFront' | 'hairBack' | 'hairBase' | 'hairLocks' | 'hairBangs' | 'under' | 'top' | 'bottom' | 'shoes' | 'socks' | 'head' | 'face' | 'glasses' | 'neck' | 'horns' | 'ears' | 'pigtailL' | 'pigtailR' | 'tail' | 'phones' | 'hood' | 'cape' | 'wings';
export const ITEM_SLOTS: readonly ItemSlot[] = ['hairFront', 'hairBack', 'hairBase', 'hairLocks', 'hairBangs', 'under', 'top', 'bottom', 'shoes', 'socks', 'head', 'face', 'glasses', 'neck', 'horns', 'ears', 'pigtailL', 'pigtailR', 'tail', 'phones', 'hood', 'cape', 'wings'];

const NONE: StyleDef = { name: 'ninguno', colors: [] };
/** The artist's art as catalog items: one color, or two (white = exactly as drawn), or the ones its opciones.json says it starts with. */
const artItems = (list: { name: string; poses?: Partial<Record<string, ArtStamp>>; pal?: string[]; color?: string[]; other?: ArtStamp }[], slot: string): StyleDef[] => list.map((t) => {
  const two = [t.poses?.stand?.pal, t.pal, t.other?.pal].some((p) => p?.some(isSecond));
  return { name: t.name, colors: ['#ffffff', '#ffffff'].slice(0, two ? 2 : 1).map((w, i) => t.color?.[i] ?? w), slots: two ? [slot, slot] : [slot] };
});
/** The art stamp an art item shows on parado (for its automatic outline), or null. */
function artStampOf(slot: ItemSlot, id: number): ArtStamp | null {
  if (slot === 'top') return TOP_ART[id - ART_FROM.top]?.poses.stand ?? null;
  if (slot === 'bottom') return BOTTOM_ART[id - ART_FROM.bottom]?.poses.stand ?? null;
  if (slot === 'head') return HEAD_ART[id - ART_FROM.head] ?? null;
  if (slot === 'neck') return NECK_ART[id - ART_FROM.neck] ?? null;
  if (slot === 'horns') return HORN_ART[id - 1] ?? null;
  if (slot === 'socks') return SOCK_ART[id - 1]?.poses.stand ?? null;
  if (slot === 'shoes') return SHOE_ART[id - 1]?.poses.stand ?? null;
  if (slot === 'face') return FACE_ART[id - 1] ?? null;
  if (slot === 'glasses') return GLASSES_ART[id - 1] ?? null;
  if (slot === 'tail') return TAIL_ART[id - 1] ?? null;
  if (slot === 'phones') return PHONE_ART[id - 1] ?? null;
  if (slot === 'hood') return HOOD_ART[id - 1] ?? null;
  if (slot === 'cape') return CAPE_ART[id - 1] ?? null;
  if (slot === 'wings') return WING_ART[id - 1] ?? null;
  return null;
}
/** An art palette color marked '!' keeps its drawn color: never tinted (the white of a Christmas hat). */
const isFixed = (c: string) => c.startsWith('!');
/** Marked '~': a gray of the garment's second color. */
function isSecond(c: string) { return c.startsWith('~'); }
const grayOf = (c: string) => { const [r, g, b] = hexToRgb(c); return r === g && g === b ? r : 0.299 * r + 0.587 * g + 0.114 * b; };
const OUTLINE_IDX = [new WeakMap<ArtStamp, number>(), new WeakMap<ArtStamp, number>()];
/** The palette index of a stamp's outline: its most common color on the edge (the second color's: its darkest). */
function artOutlineIdx(st: ArtStamp, second = false): number {
  let v = OUTLINE_IDX[+second].get(st);
  if (v === undefined && second) {
    const dark = st.pal.map((c, i) => [isSecond(c) ? grayOf(c.slice(1)) : 999, i]).sort((a, b) => a[0] - b[0])[0];
    v = dark[1];
    OUTLINE_IDX[1].set(st, v);
  }
  if (v === undefined) {
    const n = st.pal.map(() => 0);
    const at = (x: number, y: number) => st.rows[y]?.[x] ?? '.';
    st.rows.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch !== '.' && !isFixed(st.pal[parseInt(ch, 36)]) && !isSecond(st.pal[parseInt(ch, 36)]) && (at(x - 1, y) === '.' || at(x + 1, y) === '.' || at(x, y - 1) === '.' || at(x, y + 1) === '.')) n[parseInt(ch, 36)]++;
    }));
    v = n.indexOf(Math.max(...n));
    OUTLINE_IDX[0].set(st, v);
  }
  return v;
}
/** The palette index most of an art's inside is painted with (line: its outline's). */
const PLAIN_IDX = new WeakMap<ArtStamp, number>();
function plainIdx(st: ArtStamp, line: number): number {
  let v = PLAIN_IDX.get(st);
  if (v === undefined) {
    const n = st.pal.map(() => 0);
    for (const row of st.rows) for (const ch of row) if (ch !== '.' && parseInt(ch, 36) !== line) n[parseInt(ch, 36)]++;
    PLAIN_IDX.set(st, (v = n.indexOf(Math.max(...n))));
  }
  return v;
}
/** Default hair color: the owner's yellow (tone 5 of the sheet). */
export const HAIR_DEFAULT = '#ffd117';
/** Tails start in brown. */
const TAIL_DEFAULT = '#987a68';
/**
 * The left pigtail slot: the first image-left pigtails, the loose ponytails, and the pigtails added after them
 * (new ones go last, so the ids of saved characters never move).
 */
const FIRST_LEFT = 5, FIRST_BACK = 3;
const PIGTAILS_L: PigtailBitmap[] = [...PIGTAIL_LEFT.slice(0, FIRST_LEFT), ...PIGTAIL_BACK.slice(0, FIRST_BACK), ...PIGTAIL_LEFT.slice(FIRST_LEFT), ...PIGTAIL_BACK.slice(FIRST_BACK)];
/** Hair in sections: they go together with each other, with a whole hairstyle and with the pigtails. */
const PART_ART: Partial<Record<ItemSlot, PigtailBitmap[]>> = {
  hairBack: HAIR_BACKS, hairBase: HAIR_BASES, hairLocks: HAIR_LOCKS, hairBangs: HAIR_BANGS, pigtailL: PIGTAILS_L, pigtailR: PIGTAIL_RIGHT,
};
/** Every slot with hair (its own color, outline and color pattern). */
export const HAIR_SLOTS: readonly ItemSlot[] = ['hairFront', 'hairBack', 'hairBase', 'hairLocks', 'hairBangs', 'pigtailL', 'pigtailR'];
const partItems = (list: PigtailBitmap[]): StyleDef[] => list.map((p) => ({ name: p.name, colors: [HAIR_DEFAULT], slots: ['Pelo'] }));
/** The colors a hair's author painted it with besides the hair's own (the "Diseño original" pattern), or []. */
export const hairDesign = (slot: ItemSlot, id: number): string[] => PART_ART[slot]?.[id - 1]?.colors ?? [];
const HAIRS: StyleDef[] = [NONE, ...HAIR_STYLES.map((h) => ({ name: h.name, colors: [HAIR_DEFAULT], slots: ['Pelo'] }))];
export const CATALOG: Record<ItemSlot, StyleDef[]> = {
  /** A whole hairstyle (it may hang behind the body: drawn in two layers). */
  hairFront: HAIRS,
  /** Hair in sections (assets/sprites/peinados/secciones): back hair, base (with its ears), front locks and fringe. */
  hairBack: [NONE, ...partItems(HAIR_BACKS)],
  hairBase: [NONE, ...partItems(HAIR_BASES)],
  hairLocks: [NONE, ...partItems(HAIR_LOCKS)],
  hairBangs: [NONE, ...partItems(HAIR_BANGS)],
  /** Underwear: none for now (the base model's white shorts are part of the body). */
  under: [NONE],
  top: [
    NONE,
    // the artist's torso clothes (assets/sprites/ropa/torso): white shows them exactly as drawn
    ...artItems(TOP_ART, 'Tela'),
  ],
  bottom: [
    NONE,
    ...artItems(BOTTOM_ART, 'Tela'),
  ],
  shoes: [NONE, ...artItems(SHOE_ART, 'Color')],
  socks: [NONE, ...artItems(SOCK_ART, 'Color')],
  head: [
    NONE,
    ...artItems(HEAD_ART, 'Color'),
  ],
  /** Face and neck accessories: none yet besides the artist's (assets/sprites/ropa/cuello). */
  face: [NONE, ...artItems(FACE_ART, 'Color')],
  /** Glasses: apart from face, so glasses and a mask can go together. */
  glasses: [NONE, ...artItems(GLASSES_ART, 'Color')],
  neck: [NONE, ...artItems(NECK_ART, 'Color')],
  /** Horns and animal ears (assets/sprites/ropa/cuernos): gray art tinted with the player's color. */
  horns: [NONE, ...artItems(HORN_ART, 'Color')],
  /** Ears (assets/sprites/ropa/orejas): in the skin's colors; 0 = the head's own ear. */
  ears: [{ name: 'oreja normal', colors: [] }, ...EAR_ART.map((e) => ({ name: e.name, colors: [] }))],
  /** Pigtails (assets/sprites/coletas): in the hair's color (their own only without a hairstyle). The left
   *  slot also has the loose ponytails (coletas/atras), so one of each side can go together. */
  pigtailL: [NONE, ...partItems(PIGTAILS_L)],
  pigtailR: [NONE, ...partItems(PIGTAIL_RIGHT)],
  /** Animal tails and wings (assets/sprites/ropa/colas): their own color, brown at first. */
  tail: [NONE, ...TAIL_ART.map((t) => ({ name: t.name, colors: [TAIL_DEFAULT], slots: ['Color de cola'] }))],
  /** Headphones (assets/sprites/ropa/audifonos). */
  phones: [NONE, ...artItems(PHONE_ART, 'Color')],
  /** Hoods (assets/sprites/ropa/capuchas), capes (capas) and wings (alas). */
  hood: [NONE, ...artItems(HOOD_ART, 'Color')],
  cape: [NONE, ...artItems(CAPE_ART, 'Color')],
  wings: [NONE, ...artItems(WING_ART, 'Color')],
};
/**
 * Item ids from these on are the artist's art (assets/sprites/ropa/): torso and leg clothes, head
 * and neck accessories. Each slot lists its built-in items first, then the art in folder order.
 */
const ART_FROM = {
  top: CATALOG.top.length - TOP_ART.length, bottom: CATALOG.bottom.length - BOTTOM_ART.length,
  head: CATALOG.head.length - HEAD_ART.length, neck: CATALOG.neck.length - NECK_ART.length,
};

/** Eyes, brows and mouths are the artist's layers (assets/sprites/ojos, cejas, bocas). Eyes 0 = default. */
export const EYE_STYLES = EYE_LAYERS.map((l) => l.name);
export const BROW_STYLES = ['ninguna', ...BROW_LAYERS.map((l) => l.name)];
export const MOUTH_STYLES = ['ninguna', ...MOUTH_LAYERS.map((l) => l.name)];

/** A head marking layer: which shape (MARKINGS) and its colors. */
export interface Mark { id: number; c: string[] }
/** At most this many marking layers. */
export const MAX_MARKS = 8;
/** Pupil looks: the gazes with normal pupils, then the same with one-pixel pupils. */
export const LOOKS = PUPILS.length * 2;
/** A marking's colors, filling missing ones with its defaults. */
export const markColors = (m: Mark) => (MARKINGS[m.id]?.colors ?? []).map((d, i) => hex(m.c?.[i], d));

/**
 * c: the item's colors. o: each color's outline when custom outlines are on (null = automatic).
 * p: hair only, the color pattern (HAIR_PATTERNS; absent = one color for all the hair).
 * own: pigtails only, their own color though there is a whole hairstyle (without it they take the hairstyle's).
 */
export interface Item { id: number; c: string[]; o?: (string | null)[]; p?: number; own?: boolean }

/**
 * Hair color patterns: the hair painted in several colors by regions, keeping its shading. n: how
 * many colors. Color 1 is always the hair's own color; the others start from HAIR_EXTRA.
 */
export const HAIR_PATTERNS: readonly { name: string; n: number }[] = [
  { name: 'Un color', n: 1 },
  { name: 'Mechones', n: 6 },
  { name: 'Divisiones en puntas', n: 4 },
  { name: 'Centro', n: 2 },
  { name: 'Líneas', n: 2 },
  { name: 'Puntas', n: 2 },
  { name: 'Divisiones horizontales en puntas', n: 4 },
  // the colors its author painted it with (only the hair that has them; as many colors as it has)
  { name: 'Diseño original', n: 2 },
];
export const DESIGN_PATTERN = 7;
/** The order the editor shows the patterns in (new ones go next to their relatives; ids stay). */
export const HAIR_PATTERN_ORDER = [0, 7, 1, 2, 6, 3, 4, 5];
export const HAIR_EXTRA = ['#1e90ff', '#32cd32', '#da70d6', '#dc143c', '#7fffd4', '#ffff00'];
/** The pattern of a hair item (0 for anything else). */
export const hairPattern = (it: Item) => (Number.isInteger(it.p) && (it.p as number) > 0 && (it.p as number) < HAIR_PATTERNS.length ? (it.p as number) : 0);
export interface Appearance {
  v: 4;
  skin: string;
  /**
   * The eyes. look: where the pupils look when nothing else moves them (GAZES order; +GAZES: tiny
   * pupils of one pixel). The *L fields: the left eye on its own (null = like the right one).
   * Right and left are the character's own: its right eye is the one on the left of the screen.
   */
  eyes: { id: number; iris: string; white: string; lashes: string; look: number; idL: number | null; irisL: string | null; whiteL: string | null; lookL: number | null };
  /** The head's own color (null = the skin's) and its outline (null = automatic). */
  headC: string | null;
  headO: string | null;
  /** Animal ears' own color and outline (null = the head's color). */
  earC: string | null;
  earO: string | null;
  /** Markings painted on the head, from the bottom layer up. */
  marks: Mark[];
  brows: { id: number; c: string };
  mouth: { id: number };
  blush: { on: boolean; c: string };
  /** Custom outlines allowed: skin, hair, clothes and accessories may set their outline color. */
  outlines: boolean;
  /** Always enter the game at the spawn point (off: where this player last was). */
  respawn: boolean;
  /** Without the eye shading: the grey row on the white under the lashes is plain white. */
  noEyeShade: boolean;
  /** Without the white dot of light on each iris. */
  noEyeDot: boolean;
  /** The skin's outline (null = automatic). */
  skinO: string | null;
  hairFront: Item;
  hairBack: Item;
  hairBase: Item;
  hairLocks: Item;
  hairBangs: Item;
  under: Item;
  top: Item;
  bottom: Item;
  shoes: Item;
  socks: Item;
  head: Item;
  face: Item;
  glasses: Item;
  neck: Item;
  horns: Item;
  ears: Item;
  pigtailL: Item;
  pigtailR: Item;
  tail: Item;
  phones: Item;
  hood: Item;
  cape: Item;
  wings: Item;
}

const none = (): Item => ({ id: 0, c: [] });
export const DEFAULT_APPEARANCE: Appearance = {
  v: 4,
  skin: '#ffe6df',
  eyes: { id: 0, iris: '#5e5468', white: '#ffffff', lashes: '#000000', look: 0, idL: null, irisL: null, whiteL: null, lookL: null },
  headC: null, headO: null, earC: null, earO: null, marks: [],
  brows: { id: 0, c: '#b79aa2' },
  mouth: { id: 0 },
  blush: { on: false, c: '#ffb3c1' },
  outlines: false, respawn: false, noEyeShade: false, noEyeDot: false, skinO: null,
  hairFront: none(), hairBack: none(), hairBase: none(), hairLocks: none(), hairBangs: none(), under: none(), top: none(), bottom: none(), shoes: none(), socks: none(),
  head: none(), face: none(), glasses: none(), neck: none(), horns: none(), ears: none(),
  pigtailL: none(), pigtailR: none(), tail: none(), phones: none(), hood: none(), cape: none(), wings: none(),
};

const hex = (v: unknown, def: string) => (isHex(v) ? (v.startsWith('#') ? v : '#' + v).toLowerCase() : def);
const idIn = (v: unknown, n: number) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) < n ? (v as number) : 0);

/** A hair item's pattern; the original design only where there is one. */
export const patternOf = (slot: ItemSlot, it: Item) => { const p = HAIR_SLOTS.includes(slot) ? hairPattern(it) : 0; return p === DESIGN_PATTERN && !hairDesign(slot, it.id).length ? 0 : p; };

/** Colors for an item, filling missing slots with the style's defaults. */
export function itemColors(slot: ItemSlot, it: Item): string[] {
  let def = CATALOG[slot][it.id]?.colors ?? [];
  // hair with a color pattern: its own color, then one more per region
  if (HAIR_SLOTS.includes(slot) && def.length) {
    const p = patternOf(slot, it);
    def = p === DESIGN_PATTERN ? [def[0], ...hairDesign(slot, it.id)] : [def[0], ...HAIR_EXTRA].slice(0, HAIR_PATTERNS[p].n);
  }
  return def.map((d, i) => hex(it.c?.[i], d));
}

/**
 * Version 2 had built-in clothes that are gone now (the artist draws them instead): those become
 * "none", and the art after them keeps being the same art with its new id.
 */
function migrateV2(a: any): Record<ItemSlot, number> {
  // per slot: [built-in items kept (after "none"), built-in items removed after those]
  const REMOVED: Partial<Record<ItemSlot, [number, number]>> = {
    top: [2, 4], bottom: [0, 4], shoes: [0, 3], socks: [0, 2], head: [0, 6], face: [0, 2], neck: [0, 3],
  };
  const out = {} as Record<ItemSlot, number>;
  for (const s of ITEM_SLOTS) {
    const id = Number.isInteger(a[s]?.id) ? a[s].id : 0;
    const r = REMOVED[s];
    out[s] = !r || id <= r[0] ? id : id <= r[0] + r[1] ? 0 : id - r[1];
  }
  return out;
}

/**
 * Version 3 had the hairstyles and clothes of the first model. Each old id (its place in the list)
 * becomes the new item with the same name, or else the closest one: [old name, closest new names...].
 * New hairstyles and clothes always go at the END of their folder, so the ids of version 4 never move.
 */
const FROM_V3: Partial<Record<ItemSlot, string[][]>> = {
  hairFront: [
    ['despeinado'], ['largo liso'], ['largo ondulado'], ['mediano ondulado', 'largo ondulado'], ['corto desordenado'], ['alborotado puntas'],
    ['bob flequillo', 'corto desordenado'], ['bob raya al lado', 'corto desordenado'], ['largo desordenado', 'largo liso'],
    ['mediano en capas', 'alborotado puntas'], ['despeinado antena', 'despeinado'], ['largo ondulado antena', 'largo ondulado'],
    ['dos monos', 'mono alto'], ['corto puntas'], ['largo raya al lado', 'largo liso'], ['corto de lado', 'corto puntas'],
    ['dos colitas bajas', 'largo ondulado'], ['mediano de lado', 'largo ondulado'],
  ],
  top: [['polera'], ['manga larga', 'cuello alto'], ['poleron cordones'], ['poleron estampado', 'poleron gato'], ['sueter', 'sueter trenzado'], ['poleron letras', 'universitaria']],
  bottom: [['pantalon cargo', 'cargo tapas'], ['pantalon ancho', 'ancho'], ['pantalon bicolor', 'bicolor'], ['falda', 'falda vuelo'], ['short']],
};
function migrateV3(slot: ItemSlot, id: unknown): unknown {
  const names = FROM_V3[slot]?.[(id as number) - 1];
  for (const n of names ?? []) {
    const k = CATALOG[slot].findIndex((d) => d.name === n);
    if (k > 0) return k;
  }
  return names ? 1 : FROM_V3[slot] ? 0 : id;
}

/** Validates untrusted appearance data (DB / network / old versions). */
export function sanitizeAppearance(raw: unknown): Appearance {
  const a = (raw && typeof raw === 'object' ? raw : {}) as any;
  const d = DEFAULT_APPEARANCE;
  if (a.v !== 2 && a.v !== 3 && a.v !== 4) return structuredClone(d);
  const ids = a.v === 2 ? migrateV2(a) : null;
  const out: Appearance = {
    v: 4,
    skin: hex(a.skin, d.skin),
    eyes: {
      id: idIn(a.eyes?.id, EYE_STYLES.length), iris: hex(a.eyes?.iris, d.eyes.iris), white: hex(a.eyes?.white, d.eyes.white), lashes: hex(a.eyes?.lashes, d.eyes.lashes),
      look: idIn(a.eyes?.look, LOOKS),
      idL: a.eyes?.idL == null ? null : idIn(a.eyes.idL, EYE_STYLES.length),
      irisL: isHex(a.eyes?.irisL) ? hex(a.eyes.irisL, '') : null,
      whiteL: isHex(a.eyes?.whiteL) ? hex(a.eyes.whiteL, '') : null,
      lookL: a.eyes?.lookL == null ? null : idIn(a.eyes.lookL, LOOKS),
    },
    headC: isHex(a.headC) ? hex(a.headC, '') : null,
    headO: isHex(a.headO) ? hex(a.headO, '') : null,
    earC: isHex(a.earC) ? hex(a.earC, '') : null,
    earO: isHex(a.earO) ? hex(a.earO, '') : null,
    marks: (Array.isArray(a.marks) ? a.marks : []).slice(0, MAX_MARKS).map((m: any) => {
      const id = idIn(m?.id, MARKINGS.length);
      return { id, c: markColors({ id, c: Array.isArray(m?.c) ? m.c : [] }) };
    }),
    brows: { id: idIn(a.brows?.id, BROW_STYLES.length), c: hex(a.brows?.c, d.brows.c) },
    mouth: { id: idIn(a.mouth?.id, MOUTH_STYLES.length) },
    blush: { on: !!a.blush?.on, c: hex(a.blush?.c, d.blush.c) },
    outlines: a.outlines === true,
    respawn: a.respawn === true,
    noEyeShade: a.noEyeShade === true,
    noEyeDot: a.noEyeDot === true,
    skinO: isHex(a.skinO) ? hex(a.skinO, '') : null,
  } as Appearance;
  for (const s of ITEM_SLOTS) {
    const was = ids ? ids[s] : a[s]?.id;
    const id = idIn(a.v === 4 ? was : migrateV3(s, was), CATALOG[s].length);
    const p = id ? patternOf(s, { ...(a[s] ?? {}), id }) : 0;
    const c = itemColors(s, { id, c: Array.isArray(a[s]?.c) ? a[s].c : [], p });
    const o = c.map((_, i) => (isHex(a[s]?.o?.[i]) ? hex(a[s].o[i], '') : null));
    out[s] = o.some((v) => v) ? { id, c, o } : { id, c };
    if (p) out[s].p = p;
    if (id && a[s]?.own === true && (s === 'pigtailL' || s === 'pigtailR')) out[s].own = true;
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Outlines: every color has an automatic outline; with custom outlines on, the player may pick it
// (skin, hair, clothes, accessories; not the eyes or the face).

/** Slots whose colors can have a custom outline. */
export const OUTLINE_SLOTS: readonly ItemSlot[] = ['hairFront', 'hairBack', 'hairBase', 'hairLocks', 'hairBangs', 'top', 'bottom', 'shoes', 'socks', 'head', 'face', 'glasses', 'neck', 'horns', 'tail', 'phones', 'hood', 'cape', 'wings', 'pigtailL', 'pigtailR'];
/** The wings worn, by name (undefined: none). */
export const wingsName = (app: Appearance): string | undefined => WING_ART[app.wings.id - 1]?.name;
/** The custom outline of an item's color i, or null (automatic, or custom outlines off). */
export function customOutline(app: Appearance, slot: ItemSlot, i: number): string | null {
  return app.outlines && OUTLINE_SLOTS.includes(slot) ? app[slot].o?.[i] ?? null : null;
}
const toHex = (c: RGB) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
/** The automatic outline of the skin. */
export const autoSkinOutline = (skin: string) => toHex(outlineOf(hexToRgb(skin)));
/** The automatic outline of an item's color i (what the game draws when it is not custom). */
export function autoOutline(slot: ItemSlot, it: Item, i: number): string {
  const c = hexToRgb(itemColors(slot, it)[i] ?? '#888888');
  if (HAIR_SLOTS.includes(slot)) return toHex(hairTone('1', c).map(Math.round) as RGB);
  const st = artStampOf(slot, it.id);
  if (st) { const lum = grayOf(st.pal[artOutlineIdx(st, i === 1)].replace('~', '')); return toHex(c.map((v) => (v * lum) / 255) as RGB); }
  return toHex(outlineOf(c));
}

// ---------------------------------------------------------------------------------------------
// Expressions and blinking

/**
 * An expression: what replaces the character's own face (-1 = keep its own). eyes, brows, mouth:
 * style ids; eyesL: the left eye's style (-1 = like the right one); look, lookL: the pupils (one of
 * LOOKS; -1 = the character's own, and lookL -1 = like the right one). Old expressions had only
 * the first three.
 */
export type Expression = [eyes: number, brows: number, mouth: number, eyesL: number, look: number, lookL: number];
export function sanitizeExpression(raw: unknown): Expression | null {
  if (!Array.isArray(raw) || raw.length < 3 || raw.length > 6) return null;
  const ok = (v: unknown, n: number) => (Number.isInteger(v) && (v as number) >= -1 && (v as number) < n ? (v as number) : -1);
  const e: Expression = [
    ok(raw[0], EYE_STYLES.length), ok(raw[1], BROW_STYLES.length), ok(raw[2], MOUTH_STYLES.length),
    ok(raw[3], EYE_STYLES.length), ok(raw[4], LOOKS), ok(raw[5], LOOKS),
  ];
  if (e[0] < 0) e[3] = -1;
  if (e[4] < 0) e[5] = -1;
  return e[0] >= 0 || e[1] >= 0 || e[2] >= 0 || e[4] >= 0 ? e : null;
}
/** The face a character shows: its own, with an expression (and a blink) on top. */
/** noShadow: without the ground shadow (skating: the body is lifted, the shadow is drawn apart).
 * item: the instrument in the hands (only drawn in its playing poses). */
export interface FaceOverride {
  /** Only when drawing: the legs of this other pose (see mixFrame in the client's sprites.ts); both: the raised arm on both sides. */
  legs?: PoseName; both?: boolean;
  eyes?: number; eyesL?: number; brows?: number; mouth?: number; look?: number; lookL?: number; noShadow?: boolean; item?: string;
  /** The head moved (px, on screen as drawn) and the face moved on it a little more: nodding, shaking the head. */
  head?: [dx: number, dy: number, faceX: number, faceY: number];
  /** Crying: the frame of the tears (0 .. TEAR_FRAMES - 1). */
  tears?: number;
  /** Flying: the frame of the wings' beat; only when drawing: -1 = the body without its wings, and `wings` = only them (see drawCharacter). */
  fly?: number; wings?: boolean;
  /** Flying forward: how much the body leans from the neck down (only when drawing, 0 = not at all). */
  lean?: number }
/** Frames of the tears' loop. */
export const TEAR_FRAMES = 6;
export function expressionFace(e: Expression | null): FaceOverride {
  if (!e) return {};
  const f: FaceOverride = {};
  if (e[0] >= 0) { f.eyes = e[0]; if (e[3] >= 0) f.eyesL = e[3]; }
  if (e[1] >= 0) f.brows = e[1];
  if (e[2] >= 0) f.mouth = e[2];
  if (e[4] >= 0) { f.look = e[4]; if (e[5] >= 0) f.lookL = e[5]; }
  return f;
}
const eyeNamed = (n: string) => EYE_STYLES.indexOf(n);
/** Blink frames: the artist's half-closed (somnolientos) and closed (cerrados) eyes. */
export const BLINK_EYES = { half: eyeNamed('somnolientos'), closed: eyeNamed('cerrados') };
/** Eyes that are open (they have a white): only those blink. */
export const eyesOpen = (id: number) => !!EYE_LAYERS[id]?.pal.includes('white');

// ---------------------------------------------------------------------------------------------
// Pixel buffer

const N = FULL_W * FULL_H;
/** Pixel index <-> frame coordinates (80x80, negative or over 79 in the room around it). */
const pxAt = (x: number, y: number) => (y + PAD_TOP) * FULL_W + x + PAD_X;
const colOf = (i: number) => (i % FULL_W) - PAD_X;
const rowOf = (i: number) => Math.floor(i / FULL_W) - PAD_TOP;
const inside = (x: number, y: number) => x >= -PAD_X && y >= -PAD_TOP && x < FRAME_W + PAD_X && y < FRAME_H;
type Tag = 'head' | 'neck' | 'torso' | 'hips' | 'armUpper' | 'armLower' | 'hand' | 'legUpper' | 'legLower' | 'foot';
const TAGS: Tag[] = ['head', 'neck', 'torso', 'hips', 'armUpper', 'armLower', 'hand', 'legUpper', 'legLower', 'foot'];

/** sh: 0 none, 1 shade, 2 light, 3 deep shade, 5 underwear shade. */
interface Px { z: number; g: string; t?: Tag; k?: number; col?: number; cov?: number; sh?: number; fo?: boolean }

class Buf {
  z = new Float32Array(N).fill(-Infinity);
  g = new Int16Array(N).fill(-1);
  t = new Int8Array(N).fill(-1);
  k = new Int8Array(N);
  /** The length of the pixel's part (rows or steps along it, like k): clothes measure with it. */
  kn = new Int8Array(N);
  col = new Int16Array(N).fill(-1);
  cov = new Int8Array(N);
  sh = new Int8Array(N);
  fo = new Uint8Array(N);
  /** 1 = pixel from the artist's bitmap (own outline and shading), 0 = overlay. */
  bm = new Uint8Array(N);
  /** The base model's shorts in the bitmap: 1 = white, 2 = shade. */
  sw = new Uint8Array(N);
  /** 1 = final color drawn by the artist (hair tones): no automatic outline or shading. */
  fx = new Uint8Array(N);
  /** 1 = a head pixel in the head's own color or a marking: its outline comes from that color. */
  hc = new Uint8Array(N);
  /** For the volume (relieve.ts): the hair's tone, the line of a drawing, and what is drawn on the face. */
  tone = new Uint8Array(N);
  line = new Uint8Array(N);
  vol = new Uint8Array(N);
  ink = new Uint8Array(N);
  groups: string[] = [];
  colors: RGB[] = [];
  /** Each color's custom outline (undefined = automatic). */
  lines: (RGB | undefined)[] = [];
  colorIdx(c: string | RGB, line?: string | null) {
    const rgb = typeof c === 'string' ? hexToRgb(c) : c;
    this.colors.push(rgb);
    this.lines.push(line ? hexToRgb(line) : undefined);
    return this.colors.length - 1;
  }
  /** Returns the pixel index, or -1 when outside the frame or hidden by something above. */
  set(x: number, y: number, p: Px): number {
    x = Math.round(x); y = Math.round(y);
    if (!inside(x, y)) return -1;
    const i = pxAt(x, y);
    if (p.z < this.z[i]) return -1;
    let gi = this.groups.indexOf(p.g);
    if (gi < 0) gi = this.groups.push(p.g) - 1;
    this.z[i] = p.z; this.g[i] = gi;
    this.t[i] = p.t ? TAGS.indexOf(p.t) : -1;
    this.k[i] = p.k ?? 0;
    this.col[i] = p.col ?? -1;
    this.cov[i] = p.cov ?? 0;
    this.sh[i] = p.sh ?? 0;
    this.fo[i] = p.fo ? 1 : 0;
    this.bm[i] = 0; this.sw[i] = 0; this.fx[i] = 0; this.tone[i] = 0; this.line[i] = 0; this.vol[i] = 0;
    return i;
  }
  at(x: number, y: number) {
    return inside(x, y) ? pxAt(x, y) : -1;
  }
}

// ---------------------------------------------------------------------------------------------
// Head: the artist's base head without the face (the face is stamped later).

const HEAD = HEAD_ROWS;
const HW = HEAD[0].length, HH = HEAD.length;

// ---------------------------------------------------------------------------------------------
// Poses: the artist's own frames (see poses.gen.ts).

export type PoseName = keyof typeof POSE_BITMAPS;
export const POSE_NAMES = Object.keys(POSE_BITMAPS) as PoseName[];

const CODE: Record<string, [Tag, string, number]> = {
  h: ['head', 'head', 7],
  n: ['neck', 'torso', 4], t: ['torso', 'torso', 4], p: ['hips', 'torso', 4],
  // hands are never covered by the torso clothes (5.5)
  a: ['armUpper', 'armL', 5], b: ['armLower', 'armL', 5], c: ['hand', 'armL', 5.6],
  A: ['armUpper', 'armR', 5], B: ['armLower', 'armR', 5], C: ['hand', 'armR', 5.6],
  l: ['legUpper', 'legL', 3], k: ['legLower', 'legL', 3], f: ['foot', 'legL', 3],
  L: ['legUpper', 'legR', 3], K: ['legLower', 'legR', 3], F: ['foot', 'legR', 3],
};
/** Sitting or lying, the legs and hips (and what they wear) are in front of the torso clothes. */
const SEATED_Z = { legs: 5.7, bottomArt: 5.75 };
/** The instrument in the hands: over the torso clothes (5.5), under the neck accessory (6); sitting or lying,
 *  also over the thighs and what they wear (5.75). */
const ITEM_Z = { stand: 5.6, seated: 5.8 };
const SH: Record<string, number> = { o: 0, b: 0, s: 1, d: 3, R: 0, r: 5, W: 0, V: 0 };
/** The base model's white shorts (fixed colors, not the skin). */
const SHORTS: Record<string, string> = { W: '#ffffff', V: '#f0f0f0' };

interface PoseDef {
  bm: PoseBitmap;
  hx: number; hy: number;
  /** Frame x of the body axis. */
  cx: number;
  /** stand: upright. sit: seated (short skirts). lie: legs on the ground (skirts recolor the legs). */
  mode: 'stand' | 'sit' | 'lie';
  torsoTop: number; hipTop: number;
  shadow: [cx: number, rx: number];
}

function makePose(name: PoseName): PoseDef {
  const bm: PoseBitmap = POSE_BITMAPS[name];
  let nx = 0, nn = 0, torsoTop = 99, hipTop = 99, legTop = 99, torsoBot = -1, x0 = 99, x1 = -1;
  bm.tags.forEach((row, y) =>
    [...row].forEach((t, x) => {
      const fx = bm.ox + x, fy = bm.oy + y;
      if (t === 'n') { nx += fx; nn++; }
      if (t === 't') torsoTop = Math.min(torsoTop, fy);
      if (t === 'p') hipTop = Math.min(hipTop, fy);
      if ('lkLK'.includes(t)) legTop = Math.min(legTop, fy);
      if (t === 't') torsoBot = Math.max(torsoBot, fy);
      if (t !== '.' && fy >= ANCHOR_Y - 3) { x0 = Math.min(x0, fx); x1 = Math.max(x1, fx); }
    }));
  // seen from the front sitting or lying, the thighs may hide the hips: the waist is where the legs
  // (or the end of the torso) start
  if (hipTop === 99) hipTop = Math.min(legTop, torsoBot + 1);
  const mode = name === 'kneel' || name.startsWith('lie') ? 'lie' : name.startsWith('sit') ? 'sit' : 'stand';
  return { bm, hx: bm.hx, hy: bm.hy, cx: nx / nn + 0.5, mode, torsoTop, hipTop, shadow: [(x0 + x1 + 1) / 2, (x1 - x0 + 1) / 2 + 1] };
}
const POSE_CACHE = new Map<PoseName, PoseDef>();
function getPose(n: PoseName): PoseDef {
  let p = POSE_CACHE.get(n);
  if (!p) POSE_CACHE.set(n, (p = makePose(n)));
  return p;
}

/** Where a pose's head goes in the frame (its top-left): crops and thumbnails follow it. */
export const poseHead = (n: PoseName): [x: number, y: number] => { const p = getPose(n); return [p.hx, p.hy]; };
/**
 * Frame rows of parado's parts, measured from its part tags: the first row of the neck, the torso,
 * the hips, the thigh and the lower leg (the knee). Thumbnails crop with them instead of fixed rows.
 */
export const STAND_ROWS = (() => {
  const { bm } = getPose('stand');
  const first = (tags: string) => {
    const y = bm.tags.findIndex((r) => [...r].some((t) => tags.includes(t)));
    return y < 0 ? -1 : bm.oy + y;
  };
  return { head: bm.hy, neck: first('n'), torso: first('t'), hips: first('p'), thigh: first('lL'), knee: first('kK') };
})();
/** Height of the top of the head above the feet, in sprite pixels (for name tags). */
export const poseHeadTop = (n: PoseName) => ANCHOR_Y - getPose(n).hy;
/** Middle of the head relative to the feet, in sprite pixels (facing right): where the eyes look from. */
export const poseHeadCenter = (n: PoseName): [number, number] => {
  const p = getPose(n);
  return [p.hx + HW / 2 - ANCHOR_X, p.hy + HH / 2 - ANCHOR_Y];
};

/**
 * Head-local column of the neck's middle (the axis the head turns around), measured on the stand
 * pose: the second row under the head, where the neck is just the neck.
 */
const NECK_X = (() => {
  const { bm, hx, hy } = getPose('stand');
  const row = bm.rows[hy + HH + 1 - bm.oy] ?? '';
  const xs = [...row].map((c, x) => (c !== '.' ? x : -1)).filter((x) => x >= 0);
  return xs.length ? Math.round((xs[0] + xs[xs.length - 1]) / 2) + bm.ox - hx : Math.floor(HW / 2);
})();

/** Arms (and what they wear or hold) from this many rows under the head up are drawn over the front hair. */
const RAISED = 2;
const RAISED_Z = { arm: 8.2, art: 8.25, item: 8.3 };
function buildBody(b: Buf, pose: PoseDef, hm: (x: number) => number, headX = 0, headY = 0) {
  const { bm } = pose;
  /** The first row under the head holds the chin's lower outline: it turns with the head. */
  const chinRow = pose.hy + HH;
  for (let y = 0; y < bm.rows.length; y++)
    for (let x = 0; x < bm.rows[y].length; x++) {
      const ch = bm.rows[y][x];
      if (ch === '.') continue;
      const [t, g, z0] = CODE[bm.tags[y][x]];
      // a hand raised to the face or beside it goes in front of the hair, however wide the hairstyle is
      const up = (g === 'armL' || g === 'armR') && bm.oy + y < pose.hy + HH + RAISED;
      const z = up ? RAISED_Z.arm : pose.mode !== 'stand' && (g === 'legL' || g === 'legR' || t === 'hips') ? SEATED_Z.legs : z0;
      // (headX, headY: the head is not where the bitmap has it)
      const ofHead = t === 'head' || bm.oy + y === chinRow - headY;
      const fy = bm.oy + y + (ofHead ? headY : 0);
      const fx = ofHead ? pose.hx + hm(bm.ox + x + headX - pose.hx) : bm.ox + x;
      const i = b.set(fx, fy, { z, g, t, fo: ch === 'o', sh: SH[ch] ?? 0 });
      if (i < 0) continue;
      b.bm[i] = 1;
      b.sw[i] = ch === 'W' ? 1 : ch === 'V' ? 2 : 0;
    }
  // k = position along each part (used by clothes: sleeve length, boot height...)
  const minY = new Map<string, number>(), maxY = new Map<string, number>();
  for (let i = 0; i < N; i++) {
    if (b.t[i] < 0) continue;
    const key = b.g[i] + ':' + b.t[i], y = rowOf(i);
    minY.set(key, Math.min(minY.get(key) ?? 999, y)); maxY.set(key, Math.max(maxY.get(key) ?? -1, y));
  }
  const tagOf = (i: number) => (b.t[i] < 0 ? null : TAGS[b.t[i]]);
  const near = (i: number) => {
    const x = colOf(i), y = rowOf(i);
    return [b.at(x - 1, y), b.at(x + 1, y), b.at(x, y - 1), b.at(x, y + 1)];
  };
  /** Distance (in pixels) inside `region` from the pixels touching the seed region. */
  const bfs = (region: Tag, seed: (j: number, i: number) => boolean) => {
    const dist = new Int16Array(N).fill(-1);
    const q: number[] = [];
    for (let i = 0; i < N; i++) {
      if (tagOf(i) !== region) continue;
      if (near(i).some((j) => j >= 0 && seed(j, i))) { dist[i] = 0; q.push(i); }
    }
    for (let h = 0; h < q.length; h++) {
      const i = q[h];
      for (const j of near(i))
        if (j >= 0 && dist[j] < 0 && tagOf(j) === region && b.g[j] === b.g[i]) { dist[j] = dist[i] + 1; q.push(j); }
    }
    return dist;
  };
  const same = (t: Tag) => (j: number, i: number) => tagOf(j) === t && b.g[j] === b.g[i];
  const fromShoulder = bfs('armUpper', (j) => tagOf(j) === 'torso' || tagOf(j) === 'neck');
  const fromHand = bfs('armLower', same('hand'));
  const fromWrist = bfs('hand', same('armLower'));
  const fromHips = bfs('legUpper', (j) => tagOf(j) === 'hips');
  const fromFoot = bfs('legLower', same('foot'));
  const fromAnkle = bfs('foot', same('legLower'));
  const len = new Map<string, number>();
  for (let i = 0; i < N; i++) {
    const t = tagOf(i);
    if (!t || t === 'head') continue;
    const y = rowOf(i), key = b.g[i] + ':' + b.t[i];
    let k = y - (minY.get(key) ?? y);
    if (t === 'armUpper' && fromShoulder[i] >= 0) k = fromShoulder[i];
    if (t === 'armLower' && fromHand[i] >= 0) k = fromHand[i];
    if (t === 'hand' && fromWrist[i] >= 0) k = fromWrist[i];
    if (t === 'legUpper' && fromHips[i] >= 0) k = fromHips[i];
    if (t === 'legLower' && fromFoot[i] >= 0) k = fromFoot[i];
    if (t === 'foot') k = pose.mode === 'stand' ? Math.min(2, (maxY.get(key) ?? y) - y) : Math.min(2, Math.max(0, 2 - (fromAnkle[i] < 0 ? 2 : fromAnkle[i])));
    b.k[i] = Math.min(127, Math.max(0, k));
    len.set(key, Math.max(len.get(key) ?? 0, b.k[i] + 1));
  }
  for (let i = 0; i < N; i++) if (b.t[i] >= 0) b.kn[i] = len.get(b.g[i] + ':' + b.t[i]) ?? 1;
}
/**
 * The bare body of each pose, kept: it is the same for everyone and it was most of the time of a frame (on a phone,
 * a jerk when people arrive). Only its pixels are kept (about 25 KB each).
 */
const BODY_KEYS = ['z', 'g', 't', 'k', 'kn', 'sh', 'fo', 'bm', 'sw'] as const;
const BODIES = new Map<string, { at: number[]; groups: string[]; px: number[][] }>();
function putBody(b: Buf, name: string, pose: PoseDef, flip: boolean, hm: (x: number) => number, headX: number, headY: number) {
  const key = `${name}/${flip ? 1 : 0}/${headX}/${headY}`, kept = BODIES.get(key);
  if (kept) {
    b.groups = [...kept.groups];
    BODY_KEYS.forEach((f, n) => { const to = b[f], from = kept.px[n]; for (let i = 0; i < from.length; i++) to[kept.at[i]] = from[i]; });
    return;
  }
  buildBody(b, pose, hm, headX, headY);
  const at: number[] = [];
  for (let i = 0; i < N; i++) if (b.g[i] >= 0) at.push(i);
  if (BODIES.size >= 160) BODIES.clear();
  BODIES.set(key, { at, groups: [...b.groups], px: BODY_KEYS.map((f) => at.map((i) => b[f][i])) });
}

// ---------------------------------------------------------------------------------------------
// Clothes covering body regions. k = position along the part, n = the part's length (so clothes
// follow the body's real proportions), xr = column relative to the body axis, lie = legs on the
// ground. Return the color slot, or -1 when the pixel is not covered.

type CoverFn = (t: Tag, k: number, xr: number, lie: boolean, n: number) => number;
const COVER_TOP: (CoverFn | null)[] = [null];
/** Torso and leg clothes, shoes and socks are all the artist's art now (or none yet). */
const COVER_BOTTOM: (CoverFn | null)[] = [null];
const COVER_SHOES: (CoverFn | null)[] = [null];
const COVER_SOCKS: (CoverFn | null)[] = [null];

// ---------------------------------------------------------------------------------------------
// Overlays (hair, skirts, hats...)

/**
 * Hairstyle layer drawn exactly as in the owner's sheet, in three tones: 1 outline, 3 shadow, 5 base.
 * They keep the sheet's ratios to the base color, so the default yellow is pixel-identical.
 */
/** The groups drawn as front hair, from the bottom one up, and the top one's height. */
const HAIR_GROUPS = ['hairBase', 'hairLocks', 'hairFront', 'hairBangs'];
const FRINGE_Z = 8.0625;
const HAIR_TONES = ['1', '3', '5', '7'] as const;
const HAIR_SHEET: Record<string, RGB> = { '1': [111, 89, 0], '3': [204, 167, 18], '5': [255, 209, 23] };
const HAIR_RATIO: Record<string, number> = { '1': 0.43, '3': 0.8, '5': 1 };
/** 7: the back hair the body hides, filled in on import: a shadow. */
function hairTone(t: string, c: RGB): RGB {
  const k = t === '7' ? '3' : t, y = HAIR_SHEET['5'];
  if (c[0] === y[0] && c[1] === y[1] && c[2] === y[2]) return HAIR_SHEET[k];
  return c.map((v) => v * HAIR_RATIO[k]) as RGB;
}
/**
 * Which color of a pattern each hair pixel takes ([layer][row][column], -1 = no hair), measured on the
 * whole hairstyle (front and back together) in its own coordinates, so it is the same in every pose
 * and mirrors with the head. Made once per hairstyle and pattern.
 */
type HairLayers = { x: number; y: number; front: string[]; back: string[]; mask?: string[]; side?: boolean };
/** A section's drawing as a hairstyle of one layer (made once). */
const LAYERS_OF = new WeakMap<PigtailBitmap, Record<'front' | 'back', HairLayers>>();
function layersOf(p: PigtailBitmap, layer: 'front' | 'back', side: boolean): HairLayers {
  let r = LAYERS_OF.get(p);
  if (!r) LAYERS_OF.set(p, (r = { front: { x: p.x, y: p.y, front: p.rows, back: [], mask: p.mask, side }, back: { x: p.x, y: p.y, front: [], back: p.rows, mask: p.mask, side } }));
  return r[layer];
}
const REGIONS = new WeakMap<HairLayers, Map<number, Record<'front' | 'back', Int8Array[]>>>();
function hairRegions(h: HairLayers, pat: number) {
  let known = REGIONS.get(h);
  if (!known) REGIONS.set(h, (known = new Map()));
  let r = known.get(pat);
  if (r) return r;
  if (pat === DESIGN_PATTERN) {
    const of = (rows: string[]) => rows.map((row, y) => Int8Array.from([...row], (t, x) => (t === '.' ? -1 : +(h.mask?.[y]?.[x] ?? '.') || 0)));
    r = { front: of(h.front), back: of(h.back) };
    known.set(pat, r);
    return r;
  }
  const n = HAIR_PATTERNS[pat].n;
  const rows = Math.max(h.front.length, h.back.length);
  const W = Math.max(...[...h.front, ...h.back].map((row) => row.length));
  const on = (x: number, y: number) => (h.front[y]?.[x] ?? '.') !== '.' || (h.back[y]?.[x] ?? '.') !== '.';
  // each column's first and last hair row; the crown: the middle of the hair, at its top
  const top: number[] = [], bot: number[] = [];
  let x0 = W, x1 = -1, y0 = rows;
  for (let x = 0; x < W; x++) {
    top[x] = -1; bot[x] = -1;
    for (let y = 0; y < rows; y++) if (on(x, y)) { if (top[x] < 0) top[x] = y; bot[x] = y; }
    if (top[x] >= 0) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, top[x]); }
  }
  // the middle of the head (where the face is), in the hairstyle's columns
  // (a pigtail hangs from its own middle)
  const cx = h.side ? (x0 + x1) / 2 : HW / 2 - 0.5 - h.x, width = x1 - x0 + 1;
  const angOf = (x: number, y: number) => Math.atan2(x - cx, y - y0 + 6);
  // the hair's angles from the crown, from its left edge to its right edge (the sections share them)
  let aMin = Infinity, aMax = -Infinity;
  for (let x = 0; x < W; x++) for (let y = 0; y < rows; y++) if (on(x, y)) { const a = angOf(x, y); aMin = Math.min(aMin, a); aMax = Math.max(aMax, a); }
  /** A triangle wave, -1..1, period 2·k. */
  const tri = (v: number, k: number) => { const m = ((v % (2 * k)) + 2 * k) % (2 * k); return m < k ? (2 * m) / k - 1 : 1 - (2 * (m - k)) / k; };
  const region = (x: number, y: number): number => {
    // how far down its column (0 at the top of the hair, 1 at the tip), and the angle from the crown
    const prog = (y - top[x]) / Math.max(1, bot[x] - top[x]);
    const ang = angOf(x, y);
    switch (pat) {
      case 1: return ((Math.floor(ang / 0.17) % n) + n) % n; // strands fanning out from the crown
      case 2: { // wide sections from top to bottom, with pointed edges
        const a = Math.min(0.999, Math.max(0, (ang - aMin) / Math.max(0.01, aMax - aMin)));
        return Math.min(n - 1, Math.max(0, Math.floor(a * n + 0.22 * tri(y, 3))));
      }
      case 3: return Math.abs(x - cx) < width * 0.2 + 0.6 * tri(y, 2) && prog > 0.1 ? 1 : 0; // a color down the middle
      case 4: return prog > 0.18 && ((Math.floor(ang / 0.085) % 4) + 4) % 4 === 0 ? 1 : 0; // thin lines down to the tips
      case 5: return prog + 0.07 * tri(x, 2) > 0.62 ? 1 : 0; // the tips
      case 6: { // bands from the top of the hair to its tips, with pointed edges
        const v = Math.min(0.999, Math.max(0, prog));
        return Math.min(n - 1, Math.max(0, Math.floor(v * n + 0.3 * tri(x, 3))));
      }
      default: return 0;
    }
  };
  const map = (rowsIn: string[]) => rowsIn.map((row, y) => Int8Array.from([...row], (t, x) => (t === '.' ? -1 : region(x, y))));
  r = { front: map(h.front), back: map(h.back) };
  known.set(pat, r);
  return r;
}
/** colors / lines: one per pattern color (lines[i] null = the automatic outline of colors[i]). */
/**
 * A hat presses the hair down: head-local pixels ("x,y") of a hairstyle that do not show with that hat
 * (what sticks out above it, and the volume beside it above its brim), and the ones that become outline
 * where the hair was cut. A hood covers the sides too: outside it, no hair until its bottom.
 */
const PRESSED = new WeakMap<HairLayers, Map<string, { cut: Set<string>; edge: Set<string> }>>();
function pressedHair(h: HairLayers, hat: AccessoryArt | undefined) {
  if (!hat) return null;
  let byHat = PRESSED.get(h);
  if (!byHat) PRESSED.set(h, (byHat = new Map()));
  const hood = HOOD_ART.includes(hat), key = (hood ? 'hood ' : '') + hat.name;
  const known = byHat.get(key);
  if (known) return known;
  const top = new Map<number, number>(), low = new Map<number, number>();
  hat.rows.forEach((r, y) => [...r].forEach((c, x) => { if (c !== '.') { const X = hat.ox + x, Y = hat.oy + y; if (!top.has(X)) top.set(X, Y); low.set(X, Y); } }));
  const xs = [...top.keys()], xl = Math.min(...xs), xr = Math.max(...xs);
  const brim = (from: number, step: number) => Math.max(...[0, 1, 2].map((k) => low.get(from + k * step) ?? -99));
  const yl = brim(xl, 1), yr = brim(xr, -1);
  // a hood: nothing beside it either, until the hair comes out from under it
  const sides = new Map<number, [number, number]>(), under = Math.max(...low.values()) - 3;
  if (hood) hat.rows.forEach((r, y) => sides.set(hat.oy + y, [hat.ox + r.search(/[^.]/), hat.ox + r.length - 1 - [...r].reverse().join('').search(/[^.]/)]));
  const beside = (x: number, y: number) => { const s = sides.get(y) ?? [99, -99]; return y < under + Math.round(Math.max(0, xl + 5 - x, x - xr + 5) * 1.3) && (x < s[0] || x > s[1]); };
  const cut = new Set<string>(), edge = new Set<string>(), on = new Set<string>();
  for (const rows of [h.front, h.back]) rows.forEach((r, ry) => [...r].forEach((c, rx) => {
    if (c === '.') return;
    const x = h.x + rx, y = h.y + ry, d = x < xl ? xl - x : x > xr ? x - xr : 0;
    on.add(x + ',' + y);
    if (hood ? beside(x, y) || y < (top.get(x) ?? -99) : d ? y < (x < xl ? yl : yr) - 2 + Math.round(d * 0.8) : y < (top.get(x) ?? -99)) cut.add(x + ',' + y);
  }));
  for (const k of on) {
    if (cut.has(k)) continue;
    const [x, y] = k.split(',').map(Number);
    if ([[0, -1], [-1, 0], [1, 0]].some(([dx, dy]) => cut.has(x + dx + ',' + (y + dy)))) edge.add(k);
  }
  const out = { cut, edge };
  byHat.set(key, out);
  return out;
}
/**
 * A hat worn over a hood. The hood stays whole behind it (its ears, eyes or fin show beside and above the hat);
 * lift: the rows a low hat (a cap, a beret) goes up to sit on the hood's top instead of inside it;
 * bits: what would be left of a tip behind a tall hat, a loose crumb floating over its crown: not drawn.
 */
const ON_HOOD = new Map<string, { lift: number; bits: Set<string> }>();
function hatOnHood(hood: AccessoryArt, hat: AccessoryArt) {
  const key = hood.name + '|' + hat.name, known = ON_HOOD.get(key);
  if (known) return known;
  const cells = (a: AccessoryArt) => a.rows.flatMap((r, y) => [...r].flatMap((c, x) => (c === '.' ? [] : [[a.ox + x, a.oy + y] as const])));
  const plain = HOOD_ART[0], mid = plain.ox + plain.rows[0].length / 2, crown = (a: AccessoryArt) => Math.min(...cells(a).filter(([x]) => Math.abs(x - mid) < 7).map(([, y]) => y));
  const lift = Math.max(0, Math.min(4, crown(hat) - crown(plain) + 1));
  const covered = new Set(cells(hat).map(([x, y]) => x + ',' + (y - lift))), left = new Set(cells(hood).map(([x, y]) => x + ',' + y).filter((k) => !covered.has(k)));
  const bits = new Set<string>(), tall = crown(hat) < crown(plain) - 8;
  while (tall && left.size) {
    const piece = [left.values().next().value!];
    left.delete(piece[0]);
    for (const k of piece) {
      const [x, y] = k.split(',').map(Number);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const n = x + dx + ',' + (y + dy); if (left.delete(n)) piece.push(n); }
    }
    const xs = piece.map((k) => +k.split(',')[0]);
    if (piece.length < 45 && Math.abs((Math.min(...xs) + Math.max(...xs)) / 2 - mid) < 7) for (const k of piece) bits.add(k);
  }
  const out = { lift, bits };
  ON_HOOD.set(key, out);
  return out;
}
/**
 * Long hair rests on the ground when sitting or lying: how many rows above it each column ends
 * (g: the ground's row in the drawing). The ends are rounded and each lock ends in its own tip.
 */
function groundEnds(rows: string[], g: number): number[] | null {
  const row = rows[g], next = rows[g + 1];
  if (!row || !next || !/[^.]/.test(next)) return null;
  const on = (x: number) => (row[x] ?? '.') !== '.';
  return [...row].map((t, x) => (!on(x - 1) || !on(x + 1) ? 2 : !on(x - 2) || !on(x + 2) || t === '1' ? 1 : 0));
}
/** A cape or wings resting on the ground (g: its row, in the stamp's coordinates): what goes below is cut, with its outline. */
function resting(st: ArtStamp, g: number): ArtStamp {
  const at = g - st.oy, ends = groundEnds(st.rows, at);
  if (!ends) return st.rows.length > at + 1 ? { ...st, rows: st.rows.slice(0, at + 1) } : st;
  const line = artOutlineIdx(st).toString(36);
  const rows = st.rows.slice(0, at + 1).map((row, y) => [...row].map((c, x) => {
    const last = at - (ends[x] ?? 0);
    return c === '.' || y > last ? '.' : y === last && (st.rows[y + 1]?.[x] ?? '.') !== '.' ? line : c;
  }).join(''));
  return { ...st, rows };
}
function drawHair(b: Buf, h: HairLayers | undefined, layer: 'front' | 'back', z: number, g: string, colors: string[], lines: (string | null)[], pat: number, hx: number, hy: number, hm: (x: number) => number, hat?: AccessoryArt) {
  if (!h) return;
  const press = pressedHair(h, hat);
  const idx = colors.map((color, k) => {
    const base = hexToRgb(color);
    const m: Record<string, number> = {};
    for (const t of HAIR_TONES) m[t] = b.colorIdx(hairTone(t, base).map(Math.round) as RGB);
    if (lines[k]) m['1'] = b.colorIdx(lines[k]!); // tone 1 is the hair's outline
    return m;
  });
  const regions = pat ? hairRegions(h, pat)[layer] : null;
  const ends = groundEnds(h[layer], ANCHOR_Y - hy - h.y);
  h[layer].forEach((row, ry) =>
    [...row].forEach((t, rx) => {
      if (t === '.') return;
      const y = hy + h.y + ry;
      const floor = ANCHOR_Y - (ends?.[rx] ?? 0); // long hair rests on the ground when sitting or lying
      if (y > floor) return;
      if (press?.cut.has(h.x + rx + ',' + (h.y + ry))) return;
      if (press?.edge.has(h.x + rx + ',' + (h.y + ry))) t = '1';
      if (ends && y === floor && (h[layer][ry + 1]?.[rx] ?? '.') !== '.') t = '1';
      const k = regions ? Math.max(0, regions[ry][rx]) : 0;
      if (k && pat === DESIGN_PATTERN && h.mask?.[ry]?.[rx] !== '.' && t === h[layer][ry][rx]) t = '5'; // its author's exact color
      const i = b.set(hx + hm(h.x + rx), y, { z, g, col: (idx[k] ?? idx[0])[t] });
      if (i >= 0) { b.fx[i] = 1; b.tone[i] = t === '7' ? 3 : +t; }
    }));
}

// ---------------------------------------------------------------------------------------------
// Face (head-local coordinates): the artist's layers. Eyes, then the pupil (only on the eye's
// white, so it never leaves the eye and closed eyes hide it), brows, nose, mouth.

/** Gaze directions (PUPILS order): 0 center, 1 up, 2 up-right, 3 right, 4 down-right, 5 down, 6 down-left, 7 left, 8 up-left. */
export const GAZES = PUPILS.length;
const centerX = (e: EyeBox, w: number) => e.x + Math.floor((e.w - w) / 2);
/** Eye shine (#bfbbc3) relative to the eye white (#ffffff), per channel. */
const SHINE: RGB = [191 / 255, 187 / 255, 195 / 255];

/** Head-local column between the two eyes: left of it, the character's right eye (left on screen). */
const EYE_SPLIT = 16;

/** The mean of a pupil layer's pixels on one eye. */
function pupilCenter(p: FaceLayer, side: number): [number, number] | null {
  let sx = 0, sy = 0, n = 0;
  p.rows.forEach((row, ry) => [...row].forEach((ch, rx) => {
    if (ch !== '.' && (p.x + rx < EYE_SPLIT ? 0 : 1) === side) { sx += p.x + rx; sy += p.y + ry; n++; }
  }));
  return n ? [sx / n, sy / n] : null;
}
/**
 * Where a one-pixel pupil goes (head-local): looking ahead, the white pixel nearest the middle of
 * the normal pupil; looking elsewhere, the white pixel nearest a point past where the normal pupil
 * goes (so looking down it sits on the white strip under the pupil).
 */
function tinyPupil(side: number, dir: number, white: [number, number][]): [number, number] {
  const c0 = pupilCenter(PUPILS[0], side) ?? [0, 0];
  if (!white.length) return [Math.round(c0[0]), Math.round(c0[1])];
  const c = pupilCenter(PUPILS[dir] ?? PUPILS[0], side) ?? c0;
  let dx = c[0] - c0[0], dy = c[1] - c0[1];
  const len = Math.hypot(dx, dy);
  if (len < 0.3) {
    return white.reduce((best, q) => ((q[0] - c0[0]) ** 2 + (q[1] - c0[1]) ** 2 < (best[0] - c0[0]) ** 2 + (best[1] - c0[1]) ** 2 ? q : best));
  }
  // two pixels further than the normal pupil goes, then the nearest white pixel to that
  const t = [c[0] + (dx / len) * 2, c[1] + (dy / len) * 2];
  const d = (q: [number, number]) => (q[0] - t[0]) ** 2 + (q[1] - t[1]) ** 2;
  return white.reduce((best, q) => (d(q) < d(best) ? q : best));
}

function stampFace(out: Uint8ClampedArray, b: Buf, hx: number, hy: number, app: Appearance, hm: (x: number) => number, gaze: number, skinLine: RGB, tears?: number) {
  const skin = hexToRgb(app.skin);
  const brow = hexToRgb(app.brows.c);
  const E = app.eyes;
  // each eye: [right (main), left (its own values, or the right one's)]
  const whites = [hexToRgb(E.white), hexToRgb(E.whiteL ?? E.white)];
  const irises = [hexToRgb(E.iris), hexToRgb(E.irisL ?? E.iris)];
  const eyeIds = [E.id, E.idL ?? E.id];
  const looks = [E.look, E.lookL ?? E.look];
  const lashes = hexToRgb(E.lashes);
  const headG = b.groups.indexOf('head');
  const at = (lx: number, ly: number) => b.at(hx + hm(lx), hy + ly);
  const put = (i: number, c: RGB) => { out[i * 4] = c[0]; out[i * 4 + 1] = c[1]; out[i * 4 + 2] = c[2]; out[i * 4 + 3] = 255; b.ink[i] = 1; };
  /** The color under a face pixel: the head's own color or marking there (else the skin). */
  const under = (i: number): [RGB, RGB] => {
    if (i >= 0 && b.hc[i]) { const c = b.colors[b.col[i]]; return [c, b.lines[b.col[i]] ?? outlineOf(c)]; }
    return [skin, skinLine];
  };
  const keyAt = (k: string, i: number, side: number): RGB => {
    switch (k) {
      case 'line': return under(i)[1];
      case 'skin': return under(i)[0];
      case 'shade': return shadowOf(under(i)[0]);
      case 'deep': return deepOf(under(i)[0]);
      case 'brow': return brow;
      case 'browLight': return mix(brow, under(i)[0], 0.595);
      case 'lashes': return lashes;
      case 'white': return whites[side];
      case 'shine': { const w = whites[side]; return app.noEyeShade ? w : [w[0] * SHINE[0], w[1] * SHINE[1], w[2] * SHINE[2]]; }
      case 'iris': return irises[side];
      default: return hexToRgb(k);
    }
  };
  /** Layers draw over the head and whatever is under it (a tongue below the chin), never over hair or hats in front. */
  const free = (i: number) => i >= 0 && (b.g[i] < 0 || b.z[i] <= 7);
  const sideOf = (lx: number) => (lx < EYE_SPLIT ? 0 : 1);
  /** side: only that eye's half of the layer. */
  const layer = (l: FaceLayer | undefined, only?: Set<number>, side?: number) => {
    if (!l) return;
    l.rows.forEach((row, ry) => [...row].forEach((ch, rx) => {
      if (ch === '.') return;
      const lx = l.x + rx;
      if (side !== undefined && sideOf(lx) !== side) return;
      const i = at(lx, l.y + ry);
      if (!free(i) || (only && !only.has(i))) return;
      const k = l.pal[parseInt(ch, 36)];
      put(i, keyAt(k, i, sideOf(lx)));
      if (k === 'skin' || k === 'shade' || k === 'deep') b.ink[i] = 0; // the skin around the eyes
    }));
  };
  // the eyes (each one its own style), and where they are white (the pupil may only go there)
  const whiteAt = new Set<number>();
  /** The eyes' own drawing (lashes, white): the blush never covers it. */
  const eyeInk = new Set<number>();
  const whiteLocal: [number, number][][] = [[], []];
  for (const side of [0, 1]) {
    const eye = EYE_LAYERS[eyeIds[side]] ?? EYE_LAYERS[0];
    eye.rows.forEach((row, ry) => [...row].forEach((ch, rx) => {
      const k = eye.pal[parseInt(ch, 36)];
      if (ch !== '.' && sideOf(eye.x + rx) === side && k === 'white') whiteLocal[side].push([eye.x + rx, eye.y + ry]);
      if (ch !== '.' && sideOf(eye.x + rx) === side && (k === 'white' || k === 'shine')) whiteAt.add(at(eye.x + rx, eye.y + ry));
      if (ch !== '.' && sideOf(eye.x + rx) === side && k !== 'shade' && k !== 'skin') eyeInk.add(at(eye.x + rx, eye.y + ry));
    }));
    layer(eye, undefined, side);
  }
  // the blush: 3 pixels centered under each eye's white (the lashes may stick out of the face), both
  // at the same row, just below the lower of the two eyes; measured on the eye style shown
  if (app.blush.on) {
    const spots = [0, 1].map((side) => {
      const eye = EYE_LAYERS[eyeIds[side]] ?? EYE_LAYERS[0];
      const px: [number, number, boolean][] = [];
      eye.rows.forEach((row, ry) => [...row].forEach((ch, rx) => {
        if (ch === '.' || sideOf(eye.x + rx) !== side) return;
        const k = eye.pal[parseInt(ch, 36)];
        px.push([eye.x + rx, eye.y + ry, k === 'white' || k === 'shine']);
      }));
      const use = px.some((p) => p[2]) ? px.filter((p) => p[2]) : px; // closed eyes: their lashes
      if (!use.length) { const e = side ? EYE_BOX_R : EYE_BOX_L; return { cx: centerX(e, 3), y: e.y + e.h - 1 }; }
      const xs = use.map((p) => p[0]);
      return { cx: Math.round((Math.min(...xs) + Math.max(...xs)) / 2) - 1, y: Math.max(...use.map((p) => p[1])) };
    });
    const y = Math.max(spots[0].y, spots[1].y) + 1;
    for (const { cx } of spots)
      for (let k = 0; k < 3; k++) {
        const i = at(cx + k, y);
        if (i >= 0 && b.g[i] === headG && !b.fo[i] && !eyeInk.has(i)) put(i, hexToRgb(app.blush.c));
      }
  }
  // the pupils: where the player makes them look (gaze), or each eye's own look; tiny ones are one pixel
  for (const side of [0, 1]) {
    const dir = gaze > 0 ? gaze : looks[side] % GAZES;
    const p = PUPILS[dir] ?? PUPILS[0];
    if (looks[side] < GAZES) { layer(p, whiteAt, side); if (!app.noEyeDot) eyeDot(p, side); continue; }
    const [tx, ty] = tinyPupil(side, dir, whiteLocal[side]);
    const i = at(tx, ty);
    if (free(i) && whiteAt.has(i)) put(i, irises[side]);
  }
  // the brows: also over the fringe (the front hair), so the expression is not lost under it;
  // never over hats or anything else in front of the hair
  const hairG = HAIR_GROUPS.map((g) => b.groups.indexOf(g)), browL = BROW_LAYERS[app.brows.id - 1];
  if (browL) browL.rows.forEach((row, ry) => [...row].forEach((ch, rx) => {
    if (ch === '.') return;
    const lx = browL.x + rx, i = at(lx, browL.y + ry), k = browL.pal[parseInt(ch, 36)];
    if (free(i)) put(i, keyAt(k, i, sideOf(lx)));
    else if (i >= 0 && b.g[i] >= 0 && hairG.includes(b.g[i]) && b.z[i] < 8.1) {
      const here: RGB = [out[i * 4], out[i * 4 + 1], out[i * 4 + 2]];
      put(i, k === 'browLight' ? mix(brow, here, 0.595) : k === 'line' || k === 'skin' || k === 'shade' || k === 'deep' ? here : keyAt(k, i, sideOf(lx)));
    }
  }));
  if (NOSE) {
    const i = at(NOSE[0], NOSE[1]);
    if (i >= 0 && b.g[i] === headG) { const c = under(i)[0]; put(i, [c[0] * 0.718, c[1] * 0.67, c[2] * 0.726]); }
  }
  layer(MOUTH_LAYERS[app.mouth.id - 1]);
  if (tears !== undefined) stampTears(tears);

  /** The dot of light: on the iris that shows, its left column and middle row (the upper one of two), so that it goes with the pupil wherever it looks. */
  function eyeDot(p: FaceLayer | undefined, side: number) {
    const seen: [number, number, number][] = [];
    p?.rows.forEach((row, ry) => [...row].forEach((ch, rx) => {
      const lx = p.x + rx, ly = p.y + ry;
      if (ch === '.' || p.pal[parseInt(ch, 36)] !== 'iris' || sideOf(lx) !== side) return;
      const i = at(lx, ly);
      if (free(i) && whiteAt.has(i)) seen.push([lx, ly, i]);
    }));
    if (seen.length < 4) return; // almost closed: no room for it
    // a column the corner of the eye cuts to one pixel doesn't count: the dot would look like the white
    const cols = [...new Set(seen.map(([x]) => x))].sort((a, c) => a - c).map((x) => seen.filter((q) => q[0] === x).sort((a, c) => a[1] - c[1])), col = cols.find((c) => c.length > 1);
    if (col) put(col[(col.length - 1) >> 1][2], [255, 255, 255]);
  }

  /** Tears: a wet line running down from each eye, and a drop that grows at its end and falls. */
  function stampTears(frame: number) {
    const rows = [0, 1].map((side) => {
      const eye = EYE_LAYERS[eyeIds[side]] ?? EYE_LAYERS[0], xs: number[] = [], ys: number[] = [];
      eye.rows.forEach((row, ry) => [...row].forEach((ch, rx) => {
        const k = eye.pal[parseInt(ch, 36)];
        if (ch !== '.' && sideOf(eye.x + rx) === side && k !== 'shade' && k !== 'skin') { xs.push(eye.x + rx); ys.push(eye.y + ry); }
      }));
      const box = side ? EYE_BOX_R : EYE_BOX_L;
      return xs.length ? { x: Math.round((Math.min(...xs) + Math.max(...xs)) / 2), y: Math.max(...ys) } : { x: centerX(box, 1), y: box.y + box.h - 1 };
    });
    const y0 = Math.max(rows[0].y, rows[1].y) + 1;
    const [water, light, deep] = [[126, 200, 245], [226, 246, 255], [70, 146, 214]] as RGB[];
    for (const side of [0, 1]) {
      // towards the outside of the face: the mouth stays clear
      const x = rows[side].x + (side ? 1 : -1);
      let end = y0;
      for (let y = y0; y <= HH; y++) {
        const i = at(x, y);
        if (i < 0 || b.g[i] !== headG) break;
        end = y;
        // the light runs down the line
        const k = (((y - y0 - frame) % 3) + 3) % 3;
        if (free(i)) put(i, k === 0 ? light : water);
        const j = at(x + 1, y);
        if (j >= 0 && b.g[j] === headG && free(j)) put(j, k === 1 ? light : y > y0 + 1 ? deep : water);
      }
      // the drop, each side at its own time
      const f = (frame + side * 3) % TEAR_FRAMES, d = end + 1 + f * 2;
      const drop: [number, number, RGB][] = f === 0 ? [[0, 0, water], [1, 0, water]]
        : [[0, -1, water], [0, 0, light], [1, 0, water], [-1, 0, deep], [0, 1, deep], [1, 1, deep]];
      for (const [dx, dy, c] of drop) {
        const i = b.at(hx + hm(x) + dx, hy + d + dy);
        if (i >= 0 && rowOf(i) < ANCHOR_Y && (b.g[i] < 0 || b.z[i] <= 8.6)) put(i, c);
      }
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Render

export interface Frame { width: number; height: number; ox: number; oy: number; data: Uint8ClampedArray<ArrayBuffer> }

/**
 * headFlip: the head (with its face, hair and hat) turns to the other side, mirrored around the
 * neck so it stays on the body. The body itself does not change.
 * gaze: where the pupils look, head-local (see GAZES); a turned head mirrors it with the head.
 * noBody: only what is drawn on its own (hair, art clothes): the editor's hair cards show the whole
 * hairstyle, also the part the body hides.
 * full: the whole picture, with the room around the 80x80 frame (which starts at ox, oy); without it, only
 * the 80x80 frame (thumbnails crop it by its coordinates).
 */
export function renderCharacter(appIn: Appearance, poseName: PoseName = 'stand', headFlip = false, gaze = 0, face: FaceOverride = {}, noBody = false, full = false): Frame {
  const app = sanitizeAppearance(appIn);
  // an expression or a blink replaces the eyes, brows or mouth
  // (an expression's eyes go on both eyes unless it gives the left one its own)
  if (face.eyes !== undefined) {
    app.eyes.id = idIn(face.eyes, EYE_STYLES.length);
    app.eyes.idL = face.eyesL !== undefined ? idIn(face.eyesL, EYE_STYLES.length) : null;
  }
  if (face.look !== undefined) {
    app.eyes.look = idIn(face.look, LOOKS);
    app.eyes.lookL = face.lookL !== undefined ? idIn(face.lookL, LOOKS) : null;
  }
  if (face.brows !== undefined) app.brows.id = idIn(face.brows, BROW_STYLES.length);
  if (face.mouth !== undefined) app.mouth.id = idIn(face.mouth, MOUTH_STYLES.length);
  const still = getPose(POSE_BITMAPS[poseName] ? poseName : 'stand');
  const [headX, headY, faceX, faceY] = face.head ?? [0, 0, 0, 0];
  const pose = headX || headY ? { ...still, hx: still.hx + headX, hy: still.hy + headY } : still;
  /** Head-local column -> head-local column (mirrored around the neck when the head is turned). */
  const hm = headFlip ? (lx: number) => 2 * NECK_X - lx : (lx: number) => lx;
  let b = new Buf();
  putBody(b, POSE_BITMAPS[poseName] ? poseName : 'stand', pose, headFlip, hm, headX, headY);
  if (noBody) b = new Buf();
  const lie = pose.mode === 'lie';

  // 1. the shorts (drawn in the bitmap) and clothes recolor body regions (socks < bottom < shoes < top)
  const skinIdx = b.colorIdx(app.skin);
  const shortsIdx = [0, b.colorIdx(SHORTS.W), b.colorIdx(SHORTS.V)];
  const layers: [ItemSlot, (CoverFn | null)[], number][] = [
    ['bottom', COVER_BOTTOM, 3], ['top', COVER_TOP, 5],
  ];
  // the head: its own color, then the marking layers (bottom to top)
  const headIdx = app.headC ? b.colorIdx(app.headC, app.outlines ? app.headO : null) : skinIdx;
  const marks = app.marks.map((m) => ({ mk: MARKINGS[m.id], idx: markColors(m).map((c) => b.colorIdx(c)) })).filter((m) => m.mk);
  const headPaint = app.headC || marks.length ? (i: number) => {
    const lx = hm(colOf(i) - pose.hx), ly = rowOf(i) - pose.hy;
    let col = headIdx;
    for (const m of marks) { const r = m.mk.at(lx, ly); if (r >= 0) col = m.idx[r] ?? m.idx[0]; }
    b.col[i] = col;
    if (col !== skinIdx) b.hc[i] = 1;
  } : null;
  const layerCols = layers.map(([s]) => itemColors(s, app[s]).map((c, i) => b.colorIdx(c, customOutline(app, s, i))));
  for (let i = 0; i < N; i++) {
    if (b.t[i] < 0) continue;
    b.col[i] = skinIdx;
    if (b.sw[i]) { b.col[i] = shortsIdx[b.sw[i]]; b.cov[i] = 1; }
    const t = TAGS[b.t[i]];
    if (t === 'head') { if (headPaint) headPaint(i); continue; }
    const xr = colOf(i) + 0.5 - pose.cx;
    for (let L = layers.length - 1; L >= 0; L--) {
      const [slot, fns, cov] = layers[L];
      const fn = fns[app[slot].id];
      const s = fn ? fn(t, b.k[i], xr, lie, b.kn[i]) : -1;
      if (s >= 0) {
        b.col[i] = layerCols[L][s] ?? layerCols[L][0]; b.cov[i] = cov;
        if (b.sh[i] === 5) b.sh[i] = 0; // the underwear's own shading
        break;
      }
    }
  }

  // 2. overlays
  const { hx, hy } = pose;
  const hoodArt = HOOD_ART[app.hood.id - 1], capeArt = CAPE_ART[app.cape.id - 1], wingArt = WING_ART[app.wings.id - 1];
  // what presses the hair: the hood, or a hat (not a tiara or a bow: those sit on the hair)
  const worn = HEAD_ART[app.head.id - ART_FROM.head], hat = hoodArt ?? (worn?.loose ? undefined : worn);
  /** One slot's hair. Pigtails take a whole hairstyle's color and outline unless they have their own. */
  const hair = (slot: ItemSlot, layer: 'front' | 'back', z: number) => {
    const it = app[slot], pig = slot === 'pigtailL' || slot === 'pigtailR', part = PART_ART[slot]?.[it.id - 1];
    if (!it.id || (pig && hoodArt)) return; // under a hood, the pigtails go inside
    const cols = itemColors(slot, it), lines = cols.map((_, i) => customOutline(app, slot, i));
    if (pig && app.hairFront.id && !it.own) { cols[0] = itemColors('hairFront', app.hairFront)[0]; lines[0] = customOutline(app, 'hairFront', 0); }
    drawHair(b, slot === 'hairFront' ? HAIR_STYLES[it.id - 1] : part && layersOf(part, layer, pig), layer, z, pig ? 'pigtail' : slot === 'hairFront' && layer === 'back' ? 'hairBack' : slot, cols, lines, patternOf(slot, it), hx, hy, hm, pig ? undefined : hat);
  };
  // pigtails, behind everything (the tail and the back hair included), moved with the head like the hair
  // and mirrored with it
  hair('pigtailL', 'back', 0.3);
  hair('pigtailR', 'back', 0.3);
  hair('hairBack', 'back', 0.95);
  hair('hairFront', 'back', 1);
  const seated = pose.mode !== 'stand';
  // the artist's art (assets/sprites/ropa/), drawn as is and tinted by luminance with the player's
  // color. Order: leg clothes (over the body, under the arms) < torso clothes < neck accessory <
  // head < front hair < head accessory. Sitting or lying, the legs and leg clothes go in front.
  const artTint = (slot: ItemSlot, k = 0) => {
    const tint = hexToRgb(itemColors(slot, app[slot])[k] ?? '#ffffff');
    return (c: string) => {
      const [r, g, bb] = hexToRgb(c);
      const lum = r === g && g === bb ? r : 0.299 * r + 0.587 * g + 0.114 * bb;
      return b.colorIdx(tint.map((v) => Math.round((v * lum) / 255)) as RGB);
    };
  };
  // playing sitting or lying: the arms rest on the lap, so the leg clothes don't cover them
  const itemArt = face.item ? INSTRUMENT_ART[face.item]?.[poseName] : undefined;
  const playing = seated && !!itemArt;
  const armAt = (x: number, y: number) => 'abcABC'.includes(pose.bm.tags[y - pose.bm.oy]?.[x - pose.bm.ox] ?? '.');
  const nearArm = (x: number, y: number) => armAt(x, y) || armAt(x - 1, y) || armAt(x + 1, y) || armAt(x, y - 1) || armAt(x, y + 1);
  /** Drawing only the wings: all their pixels, also those behind the body (it leans on its own, and would uncover a hole): color, is it outline. */
  const behind = new Map<number, [number, boolean]>();
  const drawArt = (st: ArtStamp, slot: ItemSlot, z: number, g: string, at: (x: number, y: number) => [number, number]) => {
    const tint = artTint(slot), two = st.pal.some(isSecond), tint2 = two ? artTint(slot, 1) : tint;
    const idx = st.pal.map((c) => (isFixed(c) ? b.colorIdx(c.slice(1)) : isSecond(c) ? tint2(c.slice(1)) : tint(c)));
    const line = customOutline(app, slot, 0), lineAt = artOutlineIdx(st);
    const plain = g === 'hoodArt' ? plainIdx(st, lineAt) : -1, back = g === 'capeArt' || g === 'wingArt';
    if (line) idx[lineAt] = b.colorIdx(line);
    const line2 = two ? customOutline(app, slot, 1) : null;
    if (line2) idx[artOutlineIdx(st, true)] = b.colorIdx(line2);
    st.rows.forEach((row, ry) => [...row].forEach((ch, rx) => {
      if (ch === '.') return;
      const [x, y] = at(st.ox + rx, st.oy + ry);
      if (playing && z > 5.7 && z < 6 && armAt(x, y)) return;
      const up = g === 'topArt' && y < pose.hy + HH + RAISED && nearArm(x, y);
      if (face.wings && g === 'wingArt' && inside(x, y)) behind.set(pxAt(x, y), [idx[parseInt(ch, 36)], parseInt(ch, 36) === lineAt]);
      const i = b.set(x, y, { z: up ? RAISED_Z.art : z, g, col: idx[parseInt(ch, 36)] });
      if (i >= 0) { b.fx[i] = 1; const k = parseInt(ch, 36); if (k === lineAt) b.line[i] = 1; if (back) b.vol[i] = 2; else if (k === plain) b.vol[i] = 1; }
    }));
  };
  /** A garment's stamp for this pose; a pose without one uses parado moved with the head. */
  const garment = (art: (typeof TOP_ART)[number] | undefined, slot: ItemSlot, z: number, g: string) => {
    if (!art) return;
    const own = art.poses[poseName as keyof typeof art.poses], st = own ?? art.poses.stand;
    if (!st) return;
    const stand = getPose('stand');
    const dx = own ? 0 : pose.hx - stand.hx, dy = own ? 0 : pose.hy - stand.hy;
    drawArt(st, slot, z, g, (x, y) => [x + dx, y + dy]);
  };
  garment(SOCK_ART[app.socks.id - 1], 'socks', seated ? 5.72 : 4.7, 'sockArt'); // under the trousers
  garment(BOTTOM_ART[app.bottom.id - ART_FROM.bottom], 'bottom', seated ? SEATED_Z.bottomArt : 4.8, 'bottomArt');
  garment(SHOE_ART[app.shoes.id - 1], 'shoes', seated ? 5.73 : 4.75, 'shoeArt'); // over the socks, under the trousers
  garment(TOP_ART[app.top.id - ART_FROM.top], 'top', 5.5, 'topArt');
  // the instrument: over the torso clothes, under the neck accessory; its own colors
  if (itemArt) {
    const idx = itemArt.pal.map((c) => b.colorIdx(c.replace('!', '')));
    itemArt.rows.forEach((row, ry) => [...row].forEach((ch, rx) => {
      if (ch === '.') return;
      const i = b.set(itemArt.ox + rx, itemArt.oy + ry, { z: itemArt.oy + ry < pose.hy + HH + RAISED ? RAISED_Z.item : seated ? ITEM_Z.seated : ITEM_Z.stand, g: 'item', col: idx[parseInt(ch, 36)] });
      if (i >= 0) b.fx[i] = 1;
    }));
  }
  // the tail: behind the body and the back hair, in front of the pigtails; it moves with the hips
  // (never below the ground) and keeps its drawing
  const tailArt = TAIL_ART[app.tail.id - 1];
  if (tailArt) {
    const hp = pose.bm.hp, sp = getPose('stand').bm.hp;
    const dx = hp[0] - sp[0], dy = Math.min(hp[1] - sp[1], ANCHOR_Y - (tailArt.oy + tailArt.rows.length - 1));
    drawArt(tailArt, 'tail', 0.6, 'tailArt', (x, y) => [x + dx, y + dy]);
  }
  // on the back: the wings behind everything, the cape over the pigtails and under the tail and the long hair.
  // They follow the neck. Walking, the wings beat a little and the cape trails behind.
  const [nx, ny] = pose.bm.nk, step = /^walk(\d+)$/.exec(poseName), phase = step ? (+step[1] / WALK_FRAMES) * 2 * Math.PI : 0;
  const moving = !!step || poseName === 'skate1' || poseName === 'skate2', fly = face.fly;
  if (wingArt && fly !== undefined) {
    // in the air: the beat of these wings (no ground to rest on)
    if (fly >= 0) drawArt(beatStamp(wingArt, wingArt.name, fly, artOutlineIdx(wingArt).toString(36)), 'wings', 0.2, 'wingArt', (x, y) => [nx + x, ny + y]);
  } else if (wingArt) drawArt(resting(wingArt, ANCHOR_Y - ny), 'wings', 0.2, 'wingArt', (x, y) => [nx + x, ny + y + (step ? Math.round((Math.max(0, Math.abs(x) - 4) / 40) * 4 * Math.sin(phase)) : 0)]);
  if (capeArt) {
    const long = capeArt.rows.length;
    drawArt(fly === undefined ? resting(capeArt, ANCHOR_Y - ny) : capeArt, 'cape', 0.5, 'capeArt', (x, y) => {
      const t = Math.max(0, y - capeArt.oy) / long;
      return [nx + x - (moving ? Math.round(t ** 1.5 * (3 + 1.5 * Math.sin(phase + 2 * t))) : 0), ny + y];
    });
    if (capeArt.other) drawArt(capeArt.other, 'cape', 5.9, 'capeFront', (x, y) => [nx + x, ny + y]);
  }
  const neckArt = NECK_ART[app.neck.id - ART_FROM.neck];
  if (neckArt) drawArt(neckArt, 'neck', 6, 'neckArt', (x, y) => [pose.bm.nk[0] + x, pose.bm.nk[1] + y]);
  // face things and glasses: over the eyes and mouth (z > 7), under the front hair; mirrored with the head
  const faceArt = FACE_ART[app.face.id - 1];
  if (faceArt) drawArt(faceArt, 'face', 7.55, 'faceArt', (x, y) => [hx + hm(x), hy + y]);
  const glassesArt = GLASSES_ART[app.glasses.id - 1];
  if (glassesArt) drawArt(glassesArt, 'glasses', 7.6, 'glassesArt', (x, y) => [hx + hm(x), hy + y]);
  // the whole hairstyle goes over the base and the side locks; only the bangs go over it
  hair('hairBase', 'front', 8);
  hair('hairLocks', 'front', 8.02);
  hair('hairFront', 'front', 8.04);
  hair('hairBangs', 'front', FRINGE_Z);
  // ears (in the head's skin colors): over the head, under the front hair
  const earArt = EAR_ART[app.ears.id - 1];
  if (earArt && !hoodArt) {
    const hc = hexToRgb(app.earC ?? app.headC ?? app.skin);
    const own = app.earC ? app.earO : app.headC ? app.headO : app.skinO;
    const line = app.outlines && own ? hexToRgb(own) : outlineOf(hc);
    const KEYS: Record<string, RGB> = { skin: hc, shade: shadowOf(hc), deep: deepOf(hc), line };
    const idx = earArt.pal.map((k) => b.colorIdx(KEYS[k] ?? hexToRgb(k)));
    earArt.rows.forEach((row, ry) => [...row].forEach((ch, rx) => {
      if (ch === '.') return;
      const i = b.set(hx + hm(earArt.ox + rx), hy + earArt.oy + ry, { z: 7.5, g: 'ears', col: idx[parseInt(ch, 36)] });
      if (i >= 0) b.fx[i] = 1;
    }));
  }
  // horns and animal ears: over the front hair, under hats
  const hornArt = HORN_ART[app.horns.id - 1];
  if (hornArt) drawArt(hornArt, 'horns', 8.5, 'hornArt', (x, y) => [hx + hm(x), hy + y]);
  const over = hoodArt && worn && !worn.loose ? hatOnHood(hoodArt, worn) : null;
  // the hood: over the front hair, under raised arms, horns (they come through it), headphones and hats; its lining, behind the head
  if (hoodArt) {
    const at = (x: number, y: number): [number, number] => [hx + hm(x), hy + y];
    if (hoodArt.other) drawArt(hoodArt.other, 'hood', 1.1, 'hoodBack', at);
    drawArt(hoodArt, 'hood', 8.1, 'hoodArt', (x, y) => (over?.bits.has(x + ',' + y) ? [x, -999] : at(x, y)));
  }
  // headphones: over the front hair and the horns, under hats
  const phoneArt = PHONE_ART[app.phones.id - 1];
  if (phoneArt) drawArt(phoneArt, 'phones', 8.7, 'phoneArt', (x, y) => [hx + hm(x), hy + y]);
  const headArt = HEAD_ART[app.head.id - ART_FROM.head];
  if (headArt) drawArt(headArt, 'head', headArt.loose ? 8.95 : 9, 'headArt', (x, y) => [hx + hm(x), hy + y - (over?.lift ?? 0)]);

  // 3. ground shadow + outlines (the artist's pixels keep their own outline)
  const out = new Uint8ClampedArray(N * 4);
  const [scx, srx] = pose.shadow;
  const [wide, deep, dark] = RELIEVE.on ? [2, 3.2, 82] : [0, 2.2, 60];
  if (!face.noShadow) for (let y = ANCHOR_Y - 3; y <= ANCHOR_Y + 3; y++)
    for (let x = 0; x < FRAME_W; x++) {
      const dx = (x + 0.5 - scx) / (srx + wide), dyy = (y + 0.5 - (ANCHOR_Y + 0.5)) / deep;
      if (dx * dx + dyy * dyy <= 1) out[pxAt(x, y) * 4 + 3] = dark;
    }
  const outline = new Uint8Array(N);
  for (let y = -PAD_TOP; y < FRAME_H; y++)
    for (let x = -PAD_X; x < FRAME_W + PAD_X; x++) {
      const i = pxAt(x, y);
      if (b.g[i] < 0 || b.fx[i]) continue;
      if (b.bm[i]) { outline[i] = b.fo[i]; continue; }
      let edge = false;
      for (const [nx, ny] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        const j = b.at(nx, ny);
        if (j < 0 || b.g[j] < 0 || (b.g[j] !== b.g[i] && b.z[j] < b.z[i])) { edge = true; break; }
      }
      outline[i] = edge ? 1 : 0;
    }

  // 4. colors + shading
  const skin = hexToRgb(app.skin);
  const skinLine = app.outlines && app.skinO ? hexToRgb(app.skinO) : outlineOf(skin);
  for (let y = -PAD_TOP; y < FRAME_H; y++)
    for (let x = -PAD_X; x < FRAME_W + PAD_X; x++) {
      const i = pxAt(x, y);
      if (b.g[i] < 0) continue;
      const base = b.colors[b.col[i]];
      let c = base;
      const u = b.at(x, y - 1);
      if (b.fx[i]) {
        // artist's final color
      } else if (b.bm[i]) {
        if (outline[i]) c = b.cov[i] > 1 || b.hc[i] ? b.lines[b.col[i]] ?? outlineOf(base) : skinLine;
        else {
          // an overlay above (hair, scarf...) casts a soft shadow on the body
          const cast = u >= 0 && b.g[u] >= 0 && !b.bm[u] && !b.fx[u] && b.z[u] > b.z[i];
          let hem = false;
          if (b.cov[i] > 1)
            for (const j of [b.at(x - 1, y), b.at(x + 1, y), u, b.at(x, y + 1)])
              if (j >= 0 && b.bm[j] && !b.fo[j] && b.t[j] >= 0 && b.cov[j] < b.cov[i] && b.g[j] === b.g[i]) { hem = true; break; }
          const sh = b.sh[i];
          c = sh === 5 ? [base[0] * 0.755, base[1] * 0.935, base[2] * 0.846]
            : sh === 3 || hem ? deepOf(base)
            : sh === 1 || cast ? shadowOf(base) : base;
        }
      } else if (outline[i]) c = b.lines[b.col[i]] ?? outlineOf(base);
      else {
        const l = b.at(x - 1, y);
        const rim = l >= 0 && outline[l] && b.g[l] === b.g[i];
        const cast = u >= 0 && b.g[u] >= 0 && !b.fx[u] && b.g[u] !== b.g[i] && b.z[u] > b.z[i];
        if (b.sh[i] === 1 || rim || cast) c = shadowOf(base);
        else if (b.sh[i] === 2) c = lightOf(base);
      }
      out[i * 4] = c[0]; out[i * 4 + 1] = c[1]; out[i * 4 + 2] = c[2]; out[i * 4 + 3] = 255;
    }

  const layered = { W: FULL_W, H: FULL_H, z: b.z, g: b.g, tone: b.tone, line: b.line, vol: b.vol, art: b.fx, ink: b.ink };
  if (RELIEVE.on) relieveHair(out, layered, [PAD_X + hx + Math.min(hm(0), hm(HW - 1)), PAD_TOP + hy, HW]);
  stampFace(out, b, hx + faceX, hy + faceY, app, hm, gaze, skinLine, face.tears);
  if (RELIEVE.on) relieveShadows(out, layered, PAD_TOP + hy + Math.min(EYE_BOX_L.y, EYE_BOX_R.y));
  if (face.wings) {
    const w = b.groups.indexOf('wingArt');
    for (let i = 0; i < N; i++) {
      if (b.g[i] === w) continue;
      const p = behind.get(i), c = p && b.colors[p[0]], k = p && !p[1] && RELIEVE.on ? NEAR : [1, 1, 1];
      if (c) for (let j = 0; j < 3; j++) out[i * 4 + j] = c[j] * k[j];
      out[i * 4 + 3] = c ? 255 : 0;
    }
  }
  if (full) return { width: FULL_W, height: FULL_H, ox: PAD_X, oy: PAD_TOP, data: out };
  const cut = new Uint8ClampedArray(FRAME_W * FRAME_H * 4);
  for (let y = 0; y < FRAME_H; y++) cut.set(out.subarray(pxAt(0, y) * 4, pxAt(FRAME_W, y) * 4), y * FRAME_W * 4);
  return { width: FRAME_W, height: FRAME_H, ox: 0, oy: 0, data: cut };
}
