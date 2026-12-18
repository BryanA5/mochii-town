// shared/src/poses.gen.ts -> PNG sprites in assets/sprites (80x80, transparent).   npm run sprites:export
// Overwrites the PNGs with what the game currently uses. Normally you edit the PNGs and run
// `npm run sprites:import`; export is for starting over from the game's data.
import { mkdirSync, writeFileSync, readdirSync, rmSync } from 'node:fs';
import { encodePng } from './png.ts';
import { BODY_DIR, HAIR_DIR, HAIR_BACK_DIR, TOP_ART_DIR, BOTTOM_ART_DIR, HEAD_ART_DIR, NECK_ART_DIR, BROW_DIR, MOUTH_DIR, EYE_DIR, PUPIL_DIR, PUPIL_NAMES, FRAME, FIXED_POSES, BODY_PAL, HAIR_PAL, walkFile } from './sprites-lib.ts';
import { POSE_BITMAPS, NOSE, HAIR_STYLES, BROW_LAYERS, MOUTH_LAYERS, EYE_LAYERS, PUPILS, TOP_ART, BOTTOM_ART, HEAD_ART, NECK_ART, WALK_FRAMES, type FaceLayer, type GarmentArt, type ArtStamp } from '../shared/src/poses.gen.ts';

const PAL: Record<string, string> = { ...BODY_PAL, ...HAIR_PAL };
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

/** ch: a palette character, or a color '#rrggbb'. */
function png(put: (set: (x: number, y: number, ch: string) => void) => void) {
  const data = new Uint8Array(FRAME * FRAME * 4);
  put((x, y, ch) => {
    if (ch === '.' || x < 0 || y < 0 || x >= FRAME || y >= FRAME) return;
    data.set([...rgb(ch.startsWith('#') ? ch : PAL[ch]), 255], (y * FRAME + x) * 4);
  });
  return encodePng({ width: FRAME, height: FRAME, data });
}

type Bm = { ox: number; oy: number; hx: number; hy: number; nk: [number, number]; rows: string[] };
/** Layer colors that follow the player are written in the base model's palette. */
const KEY_CH: Record<string, string> = {
  line: 'o', skin: 'b', shade: 's', deep: 'd', brow: 'm', browLight: 'c',
  lashes: '#000000', white: '#ffffff', shine: '#bfbbc3', iris: '#5e5468',
};
const drawLayer = (l: FaceLayer, hx: number, hy: number, set: (x: number, y: number, ch: string) => void) =>
  l.rows.forEach((r, y) => [...r].forEach((ch, x) => {
    if (ch === '.') return;
    const k = l.pal[parseInt(ch, 36)];
    set(hx + l.x + x, hy + l.y + y, KEY_CH[k] ?? k);
  }));
const drawPose = (bm: Bm) => png((set) => {
  bm.rows.forEach((r, y) => [...r].forEach((ch, x) => set(bm.ox + x, bm.oy + y, ch)));
  // the default eyes (with the pupil in the middle) and nose, so the sprite looks complete (the game stamps faces itself)
  for (const l of [EYE_LAYERS[0], PUPILS[0]]) drawLayer(l, bm.hx, bm.hy, set);
  if (NOSE) set(bm.hx + NOSE[0], bm.hy + NOSE[1], 'm');
});

mkdirSync(BODY_DIR, { recursive: true });
// only the pose PNGs are rewritten: cuerpo/partes/ (the part maps) is left as it is
mkdirSync(HAIR_DIR, { recursive: true });
for (const f of readdirSync(BODY_DIR)) if (/^caminar-\d+\.png$/.test(f)) rmSync(new URL(f, BODY_DIR));
const P = POSE_BITMAPS as Record<string, Bm>;
for (const [file, name] of FIXED_POSES) writeFileSync(new URL(file + '.png', BODY_DIR), drawPose(P[name]));
for (let i = 0; i < WALK_FRAMES; i++) writeFileSync(new URL(walkFile(i) + '.png', BODY_DIR), drawPose(P['walk' + i]));

// hairstyles: all the hair (front and back) except the fill the import adds where the body hides
// it ('7'); peinados/atras/ gets the part behind the body, so the split stays as it is
const stand = P.stand;
mkdirSync(HAIR_BACK_DIR, { recursive: true });
for (const d of [HAIR_DIR, HAIR_BACK_DIR]) for (const f of readdirSync(d)) if (/\.png$/i.test(f)) rmSync(new URL(f, d));
HAIR_STYLES.forEach((h, i) => {
  const file = `${i + 1}-${h.name.replace(/\s+/g, '-')}.png`;
  writeFileSync(new URL(file, HAIR_DIR), png((set) => {
    const X = stand.hx + h.x, Y = stand.hy + h.y;
    h.back.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '7') set(X + x, Y + y, ch); }));
    h.front.forEach((r, y) => [...r].forEach((ch, x) => set(X + x, Y + y, ch)));
  }));
  writeFileSync(new URL(file, HAIR_BACK_DIR), png((set) => {
    const X = stand.hx + h.x, Y = stand.hy + h.y;
    h.back.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '7') set(X + x, Y + y, ch); }));
  }));
});
// clothes: one folder per garment, one PNG per pose (colors as drawn). Poses drawn by the automatic
// clothes are not written: they are drawn again from parado.png on import.
const POSE_FILE: Record<string, string> = Object.fromEntries([...FIXED_POSES.map(([f, p]) => [p, f]), ...Array.from({ length: WALK_FRAMES }, (_, i) => ['walk' + i, walkFile(i)])]);
const stampPng = (st: ArtStamp, dx = 0, dy = 0) => png((set) =>
  st.rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.') set(st.ox + x + dx, st.oy + y + dy, st.pal[parseInt(ch, 36)]); })));
const fileName = (i: number, name: string) => `${i + 1}-${name.replace(/\s+/g, '-')}`;
const writeGarments = (root: URL, list: GarmentArt[]) => list.forEach((t, i) => {
  const dir = new URL(fileName(i, t.name) + '/', root);
  mkdirSync(dir, { recursive: true });
  for (const f of readdirSync(dir)) if (/\.png$/i.test(f)) rmSync(new URL(f, dir));
  for (const [pose, st] of Object.entries(t.poses)) if (!t.auto.includes(pose)) writeFileSync(new URL(POSE_FILE[pose] + '.png', dir), stampPng(st!));
});
writeGarments(TOP_ART_DIR, TOP_ART);
writeGarments(BOTTOM_ART_DIR, BOTTOM_ART);
// accessories: one PNG each, aligned with parado.png (head-local, or relative to the neck anchor)
const writeAccessories = (dir: URL, list: typeof HEAD_ART, dx: number, dy: number) => {
  if (!list.length) return;
  mkdirSync(dir, { recursive: true });
  for (const f of readdirSync(dir)) if (/\.png$/i.test(f)) rmSync(new URL(f, dir));
  list.forEach((a, i) => writeFileSync(new URL(fileName(i, a.name) + '.png', dir), stampPng(a, dx, dy)));
};
writeAccessories(HEAD_ART_DIR, HEAD_ART, stand.hx, stand.hy);
writeAccessories(NECK_ART_DIR, NECK_ART, stand.nk[0], stand.nk[1]);
// face layers, aligned with parado.png
const writeLayers = (dir: URL, list: FaceLayer[], names = list.map((l) => l.name)) => {
  mkdirSync(dir, { recursive: true });
  for (const f of readdirSync(dir)) if (/\.png$/i.test(f)) rmSync(new URL(f, dir));
  list.forEach((l, i) => writeFileSync(new URL(`${i + 1}-${names[i].replace(/\s+/g, '-')}.png`, dir), png((set) => drawLayer(l, stand.hx, stand.hy, set))));
};
writeLayers(BROW_DIR, BROW_LAYERS);
writeLayers(MOUTH_DIR, MOUTH_LAYERS);
writeLayers(EYE_DIR, EYE_LAYERS);
writeLayers(PUPIL_DIR, PUPILS, PUPIL_NAMES);
console.log(`assets/sprites: ${FIXED_POSES.length + WALK_FRAMES} sprites del cuerpo, ${HAIR_STYLES.length} peinados, ${BROW_LAYERS.length} cejas, ${MOUTH_LAYERS.length} bocas, ${EYE_LAYERS.length} ojos, ${PUPILS.length} pupilas, ${TOP_ART.length} prendas de torso, ${BOTTOM_ART.length} de piernas, ${HEAD_ART.length} accesorios de cabeza, ${NECK_ART.length} de cuello`);
