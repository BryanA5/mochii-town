// Reads the Tiled maps (assets/mapa/mapa.tmj, the interiors in assets/mapa/interiores/*.tmj, and their
// .tsj tilesets) and writes shared/src/map.gen.ts: for each map the ground tiles, the objects (placed as
// tools/mapa/tiled_render.py does), the collisions, the doors and the spawn.
//   node tools/map-import.ts      (npm run map:import)
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { groupChoques, readChoques } from './choques-lib.ts';
import { canFlyOver } from '../shared/src/vuelo.ts';

const ROOT = fileURLToPath(new URL('../assets/mapa/', import.meta.url));
const OUT = fileURLToPath(new URL('../shared/src/map.gen.ts', import.meta.url));
/** Tiled stores flips in the top bits of a gid. */
const GID_MASK = 0x0fffffff;

interface Prop { name: string; type?: string; value: unknown }
interface TsjTile {
  id: number; image?: string; imagewidth?: number; imageheight?: number; properties?: Prop[];
  objectgroup?: { objects: { name: string; x: number; y: number; width: number; height: number }[] };
  animation?: { tileid: number; duration: number }[];
}
interface Tsj { name: string; image?: string; columns: number; tilecount: number; tiles?: TsjTile[]; objectalignment?: string; _dir: string }
interface TmjObject { id: number; gid?: number; name: string; x: number; y: number; width?: number; height?: number; point?: boolean; visible?: boolean; polyline?: { x: number; y: number }[]; properties?: Prop[] }
interface TmjLayer { name: string; type: string; width?: number; data?: number[]; objects?: TmjObject[]; visible?: boolean }

const warnings: string[] = [];
let mapName = '';
const warn = (m: string) => warnings.push(`${mapName}: ${m}`);
const props = (list?: Prop[]) => Object.fromEntries((list ?? []).map((p) => [p.name, p.value])) as Record<string, any>;
/** Python's round(): halves go to the even neighbour (the reference renderer uses it). */
const pyRound = (v: number) => { const f = Math.floor(v), d = v - f; return d > 0.5 ? f + 1 : d < 0.5 ? f : f % 2 === 0 ? f : f + 1; };

function pngSize(file: string): [number, number] {
  const b = readFileSync(file);
  if (b.toString('latin1', 1, 4) !== 'PNG') throw new Error(`${file} no es un PNG`);
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}

function readMap(tmjFile: string) {
mapName = basename(tmjFile);
const tmj = JSON.parse(readFileSync(tmjFile, 'utf8'));
if (tmj.orientation !== 'orthogonal' || tmj.infinite || tmj.tilewidth !== 32 || tmj.tileheight !== 32) throw new Error(`${mapName} debe ser ortogonal, no infinito y de casillas de 32 px`);
const TW: number = tmj.tilewidth, TH: number = tmj.tileheight;
const MW: number = tmj.width, MH: number = tmj.height;
const W = MW * TW, H = MH * TH;

const tilesets: [firstgid: number, Tsj][] = tmj.tilesets.map((ts: { firstgid: number; source?: string }) => {
  if (!ts.source) throw new Error('Los tilesets deben ser externos (.tsj)');
  const file = join(dirname(tmjFile), ts.source);
  return [ts.firstgid, { ...JSON.parse(readFileSync(file, 'utf8')), _dir: dirname(file) }];
});
tilesets.sort((a, b) => a[0] - b[0]);
function find(gid: number): [Tsj, number] {
  for (let i = tilesets.length - 1; i >= 0; i--) if (gid >= tilesets[i][0]) return [tilesets[i][1], gid - tilesets[i][0]];
  throw new Error(`gid ${gid} sin tileset`);
}
const tileInfo = (d: Tsj, id: number) => d.tiles?.find((t) => t.id === id) ?? ({ id } as TsjTile);
/** Path of an image relative to assets/mapa/, with forward slashes. */
const rel = (d: Tsj, file: string) => {
  const abs = join(d._dir, file);
  if (!existsSync(abs)) throw new Error(`Falta la imagen ${relative(ROOT, abs)}`);
  return relative(ROOT, abs).split('\\').join('/');
};

const mp = props(tmj.properties);
/** Tiled writes colors as #AARRGGBB. */
const color = (v: unknown, def: string) => { const s = String(v ?? def); return s.length === 9 ? '#' + s.slice(3) : s; };
/** Only an interior has it. */
const fondo = mp.fondo ? color(mp.fondo, '') : undefined;

// ---------------- ground
const groundLayers = tmj.layers.filter((l: TmjLayer) => l.type === 'tilelayer') as TmjLayer[];
if (groundLayers.length !== 1) warn(`Se esperaba 1 capa de casillas y hay ${groundLayers.length}; se usa la primera.`);
const groundLayer = groundLayers[0];
let groundSet: Tsj | null = null;
const tiles: number[] = [];
/** Blocked 8x8 cells of the ice, merged into rectangles. */
const blocks: [number, number, number, number][] = [];
/** Of those, the ones that also stop whoever flies: trees, posts, signs and buildings (shared/src/vuelo.ts); and the low things flown over (rocks, fences; not the hill). */
const altos: [number, number, number, number][] = [], bajos: [number, number, number, number][] = [];
/** Ice (tile property "hielo": the same 4x4 mask of 8 px cells): you skate on it. */
const ice: [number, number, number, number][] = [];
/** A 4x4 mask of 8 px cells as rectangles (one per run of 1s in a row). */
function maskRects(m: string, tx: number, ty: number, out: [number, number, number, number][]) {
  for (let r = 0; r < 4; r++) {
    let c = 0;
    while (c < 4) {
      if (m[r * 4 + c] !== '1') { c++; continue; }
      const c0 = c;
      while (c < 4 && m[r * 4 + c] === '1') c++;
      out.push([tx + c0 * 8, ty + r * 8, (c - c0) * 8, 8]);
    }
  }
}
groundLayer.data!.forEach((raw, i) => {
  const gid = raw & GID_MASK;
  if (raw !== gid) warn(`Casilla ${i % MW},${Math.floor(i / MW)} volteada: se dibuja sin voltear.`);
  // no tile: outside of an interior, nobody can stand there
  if (!gid) { tiles.push(-1); maskRects('1111111111111111', (i % MW) * TW, Math.floor(i / MW) * TH, blocks); return; }
  const [d, id] = find(gid);
  if (!d.image) throw new Error(`La capa de suelo usa el tileset "${d.name}", que no es una imagen de casillas`);
  if (groundSet && groundSet !== d) throw new Error('La capa de suelo mezcla tilesets');
  groundSet = d;
  tiles.push(id);
  const tp = props(tileInfo(d, id).properties);
  const ic = tp.hielo as string | undefined;
  if (ic) {
    if (!/^[01]{16}$/.test(ic)) warn(`Casilla ${id} de ${d.name}: "hielo" debe tener 16 caracteres 0/1.`);
    else maskRects(ic, (i % MW) * TW, Math.floor(i / MW) * TH, ice);
  }
  const bl = tp.bloqueo as string | undefined;
  if (!bl) return;
  if (!/^[01]{16}$/.test(bl)) warn(`Casilla ${id} de ${d.name}: "bloqueo" debe tener 16 caracteres 0/1.`);
  const tx = (i % MW) * TW, ty = Math.floor(i / MW) * TH;
  for (let r = 0; r < 4; r++) {
    let c = 0;
    while (c < 4) {
      if (bl[r * 4 + c] !== '1') { c++; continue; }
      const c0 = c;
      while (c < 4 && bl[r * 4 + c] === '1') c++;
      blocks.push([tx + c0 * 8, ty + r * 8, (c - c0) * 8, 8]);
    }
  }
});
if (!groundSet) throw new Error('La capa de suelo está vacía');
const gs = groundSet as Tsj;
const groundImage = rel(gs, gs.image!);
const [giw] = pngSize(join(gs._dir, gs.image!));
if (giw !== gs.columns * TW) warn(`${groundImage} mide ${giw} px de ancho; con ${gs.columns} columnas deberían ser ${gs.columns * TW}.`);
const kinds = Array.from({ length: gs.tilecount }, (_, id) => String(props(tileInfo(gs, id).properties).suelo ?? ''));

// ---------------- objects
interface ObjOut { name: string; x: number; y: number; x0: number; y0: number; flat: boolean; frames: string[]; ms: number[]; shadow?: [string, number, number, number?, number?]; scale?: [number, number]; sortY?: number; lights?: [number, number, number, string, number][]; food?: string; respawn?: number; door?: [number, number, number, number]; destino?: string; instrument?: string; uso?: string; mesa?: [number, number, number, number]; asiento?: number; cosa?: string; asientos?: [number, number, number][]; pizarra?: [number, number, number, number]; marcador?: [number, number, number, number][]; aro?: [number, number, number, number] }
/** How far below an object's base point its collision reaches (see the "choque" rectangles below). */
const FRONT = 4;
/**
 * Layer "choques_objetos" (npm run map:choques): every object's collision, to see and change it on the map. A rectangle
 * left as it was made says nothing new (the tileset's counts); one moved, resized, added or deleted by hand changes only
 * that object.
 */
const byHand = new Map<number, [number, number, number, number][]>();
{
  const where = new Map<number, [number, number]>();
  for (const L of tmj.layers as TmjLayer[]) if (L.type === 'objectgroup') for (const o of L.objects ?? []) if (o.gid) where.set(o.id!, [o.x, o.y]);
  for (const L of tmj.layers as TmjLayer[]) {
    if (L.type !== 'objectgroup' || L.name !== 'choques_objetos') continue;
    const by = groupChoques(L.objects ?? []);
    // made once and no longer there: deleted by hand, that object does not block
    for (const id of String(props((L as TmjObject & TmjLayer).properties).hechos ?? '').split(',').filter(Boolean).map(Number)) if (!by.has(id) && where.has(id)) byHand.set(id, []);
    for (const [id, list] of by) {
      const at = where.get(id);
      if (!at) continue; // its object was deleted
      const r = readChoques(list, at);
      if (r.edited) byHand.set(id, r.rects);
    }
    // one drawn there by hand, of no object: an extra blocked area
    for (const o of L.objects ?? []) if (!o.gid && !o.polyline && o.width && o.height && !props(o.properties).objeto) blocks.push([Math.round(o.x), Math.round(o.y), Math.round(o.width), Math.round(o.height)]);
  }
}
// inside, what is blocked so far (by the floor, or drawn by hand) are the walls; outside it is the cliff, which is flown over
if (fondo) altos.push(...blocks);
/** Tables and counters (tile property "mesa"): what stands on them is drawn over them, whatever covers their base. */
const tables: { rect: [number, number, number, number]; y: number; top?: true }[] = [];
/** Furniture with its own order line (a chair, the end of a counter): never something standing on a table that says where its top is. */
const furniture = new Set<unknown>();
const objects: ObjOut[] = [];
let spawn: [number, number] | null = null;
/** Point "balon" (layer marcas): where the ball waits when nobody has it. */
let balon: [number, number] | undefined;
/** Layer "telesilla": the chairlift's cable (polyline: the wheel, the posts' heads, where it leaves the map; "altos": px of each point over the ground). */
let telesilla: { pts: [number, number][]; altos: number[] } | undefined;
/** Layer "carreras": the sled race's places (rectangles with "cupo" = riders and "lugares" = "x,y;x,y", where each sled waits). */
const carreras: { cupo: number; rect: [number, number, number, number]; lugares: [number, number][] }[] = [];
const exits: { rect: [number, number, number, number]; destino: string; puerta: string }[] = [];
/**
 * Light garlands: polylines (any layer, usually "guirnaldas"). The wire hangs between its points.
 * Properties: alto (px from the points down to the ground they hang over, to sort them with the
 * characters; default 64), orden_y (instead: one sort line for the whole garland, px from its first
 * point, e.g. on a tree), curva (how much each stretch sags, px; default by its length).
 */
const garlands: { pts: [number, number][]; alto: number; orden?: number; curva?: number }[] = [];
/**
 * Layer "sombras" (see tools/mapa/sombras_a_capa.py): each shadow is its own object (tileset sombras, placed by its
 * top-left corner, resizable in Tiled). When the map has this layer, the tiles' "sombra" property is not used.
 */
const shadows: [file: string, x: number, y: number, w: number, h: number][] = [];
/** Food objects, their shadow image and where it is expected. */
const foodShadows: [ObjOut, file: string, x: number, y: number][] = [];
const shadowLayer = (tmj.layers as TmjLayer[]).some((l) => l.type === 'objectgroup' && l.name === 'sombras');
for (const L of tmj.layers as TmjLayer[]) {
  if (L.type !== 'objectgroup') continue;
  // Layer "choques": rectangles drawn in Tiled are extra blocked areas (besides each object's own "choque").
  if (L.name === 'choques_objetos') continue;
  if (L.name === 'choques') {
    for (const o of L.objects ?? []) {
      if (o.gid || o.polyline || o.point || o.visible === false || !o.width || !o.height) continue;
      blocks.push([Math.round(o.x), Math.round(o.y), Math.round(o.width), Math.round(o.height)]);
      if (fondo) altos.push(blocks[blocks.length - 1]);
    }
    continue;
  }
  if (L.name === 'telesilla') {
    const o = (L.objects ?? []).find((k) => k.polyline && k.polyline.length > 1 && k.visible !== false);
    if (o) {
      const pts = o.polyline!.map((p) => [Math.round(o.x + p.x), Math.round(o.y + p.y)] as [number, number]), altos = String(props(o.properties).altos ?? '').split(',').map(Number).filter((v) => v > 0);
      if (altos.length !== pts.length) warn(`telesilla: "altos" debe tener ${pts.length} números (uno por punto).`);
      telesilla = { pts, altos: pts.map((_, i) => altos[i] ?? altos[altos.length - 1] ?? 100) };
    }
    continue;
  }
  if (L.name === 'carreras') {
    for (const o of L.objects ?? []) {
      const op = props(o.properties), lugares = String(op.lugares ?? '').split(';').filter(Boolean).map((p) => p.split(',').map(Number) as [number, number]);
      if (!o.width || !o.height || o.visible === false) continue;
      if (lugares.length !== Number(op.cupo)) { warn(`carrera de ${op.cupo}: "lugares" debe tener ${op.cupo} puntos "x,y" separados por ";".`); continue; }
      carreras.push({ cupo: Number(op.cupo), rect: [Math.round(o.x), Math.round(o.y), Math.round(o.width), Math.round(o.height)], lugares });
    }
    continue;
  }
  if (L.name === 'sombras') {
    for (const o of L.objects ?? []) {
      if (!o.gid || o.visible === false) continue;
      const [d, id] = find(o.gid & GID_MASK);
      const t = tileInfo(d, id);
      if (!t.image) continue;
      const [iw, ih] = pngSize(join(d._dir, t.image));
      shadows.push([rel(d, t.image), Math.round(o.x), Math.round(o.y), Math.round(o.width ?? iw), Math.round(o.height ?? ih)]);
    }
    continue;
  }
  for (const o of L.objects ?? []) {
    if (o.name === 'spawn') { spawn = [Math.round(o.x), Math.round(o.y)]; continue; }
    if (o.name === 'balon' && !o.gid) { balon = [Math.round(o.x), Math.round(o.y)]; continue; }
    const op = props(o.properties);
    if (!o.gid && op.destino && o.width && o.height) {
      exits.push({ rect: [o.x, o.y, o.width, o.height], destino: String(op.destino), puerta: String(op.puerta ?? '') });
      continue;
    }
    if (o.polyline) {
      if (o.visible === false || o.polyline.length < 2) continue;
      const gp = props(o.properties);
      garlands.push({
        pts: o.polyline.map((p) => [Math.round(o.x + p.x), Math.round(o.y + p.y)] as [number, number]),
        alto: Number(gp.alto ?? 64),
        ...(gp.orden_y !== undefined ? { orden: Math.round(o.y + Number(gp.orden_y)) } : {}),
        ...(gp.curva !== undefined ? { curva: Number(gp.curva) } : {}),
      });
      continue;
    }
    if (!o.gid) continue;
    const gid = o.gid & GID_MASK;
    if (o.gid !== gid) warn(`El objeto ${o.name || o.id} está volteado: se dibuja sin voltear.`);
    const [d, id] = find(gid);
    if (d.objectalignment !== 'bottom') warn(`El tileset "${d.name}" no tiene objectalignment "bottom".`);
    const t = tileInfo(d, id);
    if (!t.image) { warn(`El objeto ${o.name || o.id} no es una imagen; se omite.`); continue; }
    const [iw, ih] = pngSize(join(d._dir, t.image));
    const tp = props(t.properties);
    // Size from Tiled: the object can be resized there (width/height); everything scales from its
    // bottom-center (the base point): image, collision, shadow, orden_y and lights.
    const sx = o.width ? o.width / iw : 1, sy = o.height ? o.height / ih : 1;
    const scaled = Math.abs(sx - 1) > 1e-3 || Math.abs(sy - 1) > 1e-3;
    const x0 = pyRound(o.x - (iw * sx) / 2), y0 = pyRound(o.y - ih * sy);
    const anim = t.animation?.length ? t.animation : [{ tileid: id, duration: 0 }];
    const frames = anim.map((f) => {
      const ft = tileInfo(d, f.tileid);
      if (!ft.image) throw new Error(`Animación de ${o.name}: el cuadro ${f.tileid} no es una imagen`);
      return rel(d, ft.image);
    });
    const out: ObjOut = {
      name: String(tp.nombre ?? o.name ?? ''), x: o.x, y: o.y, x0, y0,
      flat: tp.capa === 'suelo', frames, ms: anim.map((f) => f.duration),
    };
    if (scaled) out.scale = [sx, sy];
    // food you can pick up (tile properties "comida" = its name in assets/sprites/comida/, "reaparece" = seconds)
    if (tp.comida) { out.food = String(tp.comida); out.respawn = Number(tp.reaparece ?? 20); }
    // an instrument you take with a click (tile property "instrumento", e.g. guitarra)
    if (tp.instrumento) out.instrument = String(tp.instrumento);
    // something of the kitchen you use with a click (tile property "uso", see shared/src/cocina.ts)
    if (tp.uso) out.uso = String(tp.uso);
    // a stool: "asiento" = how many px over its base point its seat is; whoever sits next to it sits up there
    if (tp.asiento) out.asiento = Math.round(Number(tp.asiento) * sy);
    // something you take with a click and carry (tile property "cosa", see shared/src/escuela.ts); there is always another one there
    if (tp.cosa) out.cosa = String(tp.cosa);
    // a bench: several places to sit, "asientos" = "dx,dy,alto;…" from its base point (alto: px over the ground)
    if (tp.asientos) out.asientos = String(tp.asientos).split(';').filter(Boolean).map((a) => { const [dx, dy, k] = a.split(',').map(Number); return [Math.round(o.x + dx * sx), Math.round(o.y + dy * sy), Math.round(k * sy)] as [number, number, number]; });
    /** "x,y,w,h" of its image, in the world. */
    const inside = (v: unknown) => { const [a, b, c, e] = String(v).split(',').map(Number); return [x0 + a * sx, y0 + b * sy, c * sx, e * sy] as [number, number, number, number]; };
    // a blackboard: where it is written on; a scoreboard: the boxes of red and blue
    if (tp.pizarra) out.pizarra = inside(tp.pizarra);
    if (tp.marcador) out.marcador = String(tp.marcador).split(';').filter(Boolean).map(inside);
    // a basket: "aro" = "x,y,gx,gy" of its image: the middle of the ring, and the ground under it
    if (tp.aro) { const [a, b, c, e] = String(tp.aro).split(',').map(Number); out.aro = [x0 + a * sx, y0 + b * sy, x0 + c * sx, y0 + e * sy]; }
    // its tabletop, where plates can be put: "mesa" = "x,y,w,h" in its image's px, or just true (the upper part)
    if (tp.mesa) {
      const [mx, my, mw, mh] = typeof tp.mesa === 'string' ? tp.mesa.split(',').map(Number) : [2, 2, iw - 4, Math.round(ih * 0.5)];
      out.mesa = [x0 + mx * sx, y0 + my * sy, mw * sx, mh * sy];
    }
    // a door: "puerta" = "x,y,w,h" in its image's px, "destino" = the map it leads to
    if (tp.puerta && tp.destino) {
      const [dx, dy, dw, dh] = String(tp.puerta).split(',').map(Number);
      out.door = [x0 + dx * sx, y0 + dy * sy, dw * sx, dh * sy];
      out.destino = String(tp.destino);
    }
    // "orden_y": the line (px from the base point, e.g. -28) that orders it with the characters, when it is
    // not the base: a bench whose seat you step onto (feet below the line = drawn in front of it).
    if (tp.orden_y !== undefined) out.sortY = o.y + Number(tp.orden_y) * sy;
    if (tp.sombra && !shadowLayer) out.shadow = [rel(d, tp.sombra), pyRound(o.x + Number(tp.sombra_x ?? 0) * sx), pyRound(o.y + Number(tp.sombra_y ?? 0) * sy)];
    // food in a map with the layer: its loose shadow is given back to it below (it goes away with the food)
    if (tp.sombra && shadowLayer && out.food) foodShadows.push([out, rel(d, tp.sombra), o.x + Number(tp.sombra_x ?? 0) * sx, o.y + Number(tp.sombra_y ?? 0) * sy]);
    if (tp.luces) {
      // "dx,dy,radio,#color,alto;..." relative to the object's base point. (dx, dy) = center of the halo on the
      // ground; alto = how many px above that point the flame/lantern is (for its small glow). alto is optional.
      out.lights = String(tp.luces).split(';').filter(Boolean).map((l) => {
        const [dx, dy, r, c, h] = l.split(',');
        return [pyRound(o.x + Number(dx) * sx), pyRound(o.y + Number(dy) * sy), Number(r) * (sx + sy) / 2, c.trim(), Number(h ?? 0) * sy] as [number, number, number, string, number];
      });
    }
    // The "choque" rectangles. The lowest one always reaches FRONT px below the base point (or below
    // orden_y, if it has one): walking up
    // from the front, the feet stop below the base, so the character is drawn in front of the object
    // (whoever is lower is drawn on top). If it stopped above the base, it would look as if it went
    // behind the object, through it.
    const rects = (t.objectgroup?.objects ?? []).filter((c) => c.width > 0 && c.height > 0)
      .map((c) => (scaled ? [o.x + (c.x - iw / 2) * sx, o.y + (c.y - ih) * sy, c.width * sx, c.height * sy] : [x0 + c.x, y0 + c.y, c.width, c.height]) as [number, number, number, number]);
    if (tp.mesa && !out.flat) tables.push({ rect: [x0, y0, iw * sx, ih * sy], y: out.sortY ?? o.y, ...(typeof tp.mesa === 'string' && { top: true as const }) });
    if (tp.orden_y !== undefined) furniture.add(out);
    const mine = byHand.get(o.id!);
    if (mine) rects.splice(0, rects.length, ...mine);
    else if (rects.length && !out.flat) {
      const bottom = Math.max(...rects.map((r) => r[1] + r[3]));
      for (const r of rects) if (r[1] + r[3] >= bottom - 0.5) r[3] = Math.max(r[3], (out.sortY ?? o.y) + FRONT - r[1]);
    }
    blocks.push(...rects);
    if (!canFlyOver(out.name, fondo ? o.y - y0 : undefined)) altos.push(...rects);
    else if (!out.name.startsWith('colina-')) bajos.push(...rects);
    if (L.name === 'decoracion_suelo' && !out.flat) warn(`${out.name} está en decoracion_suelo pero su capa no es "suelo".`);
    objects.push(out);
  }
}
// what is on a table: its base is on the tabletop, above the table's own base line; it goes right after the table
for (const o of objects) {
  if (o.flat || tables.some((t) => t.y === o.y && t.rect[0] === o.x0)) continue;
  const t = tables.find(({ rect: [x, y, w], y: line, top }) => !(top && furniture.has(o)) && o.x >= x && o.x <= x + w && o.y >= y - 6 && o.y < line - 2);
  if (t) o.sortY = t.y + 0.1 + (o.y - t.rect[1]) / 1000;
}
// the nearest loose shadow of the same image, if it is close to the food (moved or resized by hand is fine)
for (const [out, file, x, y] of foodShadows) {
  const near = shadows.map((s, i) => [s[0] === file ? Math.hypot(s[1] - x, s[2] - y) : Infinity, i]).sort((a, b) => a[0] - b[0])[0];
  if (near && near[0] <= 24) out.shadow = shadows.splice(near[1], 1)[0];
}
if (!spawn) { warn('No hay punto "spawn" en la capa marcas: se usa el centro del mapa.'); spawn = [W / 2, H / 2]; }

const shadow = { color: color(mp.sombra_color, '#1c2440'), opacity: Number(mp.sombra_opacidad ?? 0.22) };
const night = { color: color(mp.noche_color, '#2d3a5f'), darkness: Number(mp.noche_oscuridad ?? 1) };

console.log(`${mapName}: ${MW}x${MH} casillas de ${TW} px, ${objects.length} objetos (${objects.filter((o) => o.flat).length} en el suelo), ${blocks.length} zonas de choque, ${shadows.length} sombras sueltas, spawn ${spawn.join(',')}`);
return { cols: MW, rows: MH, groundImage, groundColumns: gs.columns, ground: tiles, kinds, shadow, night, fondo, spawn, balon, blocks, altos, bajos, ice, exits, garlands, shadows, telesilla, carreras: carreras.length ? carreras : undefined, objects };
}

/** Interiors kept as files but out of the game: the first café, now the restaurant (take it out of here to bring it back). */
const PUT_AWAY = new Set(['cafeteria']);
const dir = join(ROOT, 'interiores');
const files = [join(ROOT, 'mapa.tmj'), ...(existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.tmj') && !PUT_AWAY.has(basename(f, '.tmj'))).sort().map((f) => join(dir, f)) : [])];
const maps = files.map((f) => [basename(f, '.tmj'), readMap(f)] as const);
mapName = 'puertas';
for (const [name, m] of maps) {
  for (const o of m.objects) if (o.destino && !maps.some(([n]) => n === o.destino)) warn(`${o.name} (${name}) lleva a "${o.destino}", que no existe.`);
  for (const e of m.exits) if (!maps.find(([n]) => n === e.destino)?.[1].objects.some((o) => o.door && o.name === e.puerta)) warn(`la salida de ${name} busca la puerta "${e.puerta}" en "${e.destino}" y no está.`);
}

// ---------------- write
const js = (v: unknown) => JSON.stringify(v);
const lines = [
  '// Generated by tools/map-import.ts from assets/mapa/ (Tiled). Do not edit: run npm run map:import.',
  '',
  'export interface MapObject {',
  '  name: string;',
  '  /** Middle of the base (where it stands): its y orders it with the characters. */',
  '  x: number; y: number;',
  '  /** Top-left corner of the image. */',
  '  x0: number; y0: number;',
  '  /** Drawn flat on the ground, under everything else. */',
  '  flat: boolean;',
  '  /** Images (relative to assets/mapa/), one per animation frame, and each frame\'s ms. */',
  '  frames: string[]; ms: number[];',
  '  /** Shadow image, its top-left corner and its size (absent = the image\'s, scaled like the object). In a map with loose shadows only the food has it: it goes away with it. */',
  '  shadow?: [file: string, x: number, y: number, w?: number, h?: number];',
  '  /** World y that orders it with the characters, when it is not y (tile property "orden_y"). */',
  '  sortY?: number;',
  '  /** Resized in Tiled: [x, y] scale of the image and its shadow, from the base point (absent = 1). */',
  '  scale?: [number, number];',
  '  /** Lights (tile property "luces"), world px: x, y = halo center ON THE GROUND, radius, color, height of the flame/lantern above that point. */',
  '  lights?: [x: number, y: number, radius: number, color: string, height: number][];',
  '  /** Food you can pick up (tile property "comida": its name in assets/sprites/comida/) and the seconds it takes to come back ("reaparece"). */',
  '  food?: string; respawn?: number;',
  '  /** A door: the world rectangle [x, y, w, h] where the feet go in, and the map it leads to ("puerta", "destino"). */',
  '  door?: [number, number, number, number]; destino?: string;',
  '  /** Clicking it gives you this instrument (tile property "instrumento": "guitarra"). */',
  '  instrument?: string;',
  '  /** Something of the kitchen you use with a click (tile property "uso": "horno", "estante-1"…, see cocina.ts). */',
  '  uso?: string;',
  '  /** A table or a counter: the world rectangle [x, y, w, h] of its top, where plates can be put (tile property "mesa"). */',
  '  mesa?: [number, number, number, number];',
  '  /** A stool: how many px over its base point its seat is; you sit up there (tile property "asiento"). */',
  '  asiento?: number;',
  '  /** Clicking it gives you this (tile property "cosa": "cuaderno", "varita"…, see escuela.ts); it stays there for the others. */',
  '  cosa?: string;',
  '  /** The places to sit of a bench: x, y (world) and how high over the ground (tile property "asientos"). */',
  '  asientos?: [x: number, y: number, up: number][];',
  '  /** A blackboard: the world rectangle [x, y, w, h] that is written on (tile property "pizarra"). */',
  '  pizarra?: [number, number, number, number];',
  '  /** A scoreboard: the boxes of the red and the blue points (tile property "marcador"). */',
  '  marcador?: [number, number, number, number][];',
  '  /** A basket: the middle of its ring and the ground under it (tile property "aro"). */',
  '  aro?: [x: number, y: number, gx: number, gy: number];',
  '}',
  '',
  'export interface GameMap {',
  '  cols: number; rows: number;',
  '  groundImage: string; groundColumns: number;',
  '  /** Ground tile of each cell (left to right, top to bottom), -1 = empty (blocked). */',
  '  ground: number[];',
  '  /** What each ground tile is ("nieve", "camino", "hielo", "nieve+camino", "madera", "piedra"…), for footsteps. */',
  '  kinds: string[];',
  '  shadow: { color: string; opacity: number };',
  '  /** Night: scene *= (mix(white, color, darkness * nightAmount) + lights); see tools/mapa/tiled_render.py night(). darkness 0: it never gets dark. */',
  '  night: { color: string; darkness: number };',
  '  /** The color around an interior (only interiors have it). */',
  '  fondo?: string;',
  '  spawn: [number, number];',
  '  /** Where the basketball waits when nobody has it (point "balon"). */',
  '  balon?: [number, number];',
  '  /** Blocked rectangles in world pixels: the objects\' "choque", the walls and the blocked ice. */',
  '  blocks: [number, number, number, number][];',
  '  /** Of the blocks, those that also stop whoever flies, and the low things they fly over (see vuelo.ts). */',
  '  altos: [number, number, number, number][]; bajos: [number, number, number, number][];',
  '  /** Ice: world rectangles [x, y, w, h] where the feet skate. */',
  '  ice: [number, number, number, number][];',
  '  /** Ways out: stepping on rect leads to the map destino, in front of its door object puerta. */',
  '  exits: { rect: [number, number, number, number]; destino: string; puerta: string }[];',
  '  /** Light garlands (Tiled polylines): the points the wire hangs from; alto/orden: how they sort with the characters; curva: sag. */',
  '  garlands: { pts: [number, number][]; alto: number; orden?: number; curva?: number }[];',
  '  /** Shadows placed one by one in Tiled (layer "sombras"): image, top-left corner and size (world px). Draw them like the objects\' shadows (same color and opacity). */',
  '  shadows: [file: string, x: number, y: number, w: number, h: number][];',
  '  /** The chairlift (layer "telesilla"): the cable\'s points (first the wheel) and how high each one is over the ground. */',
  '  telesilla?: { pts: [number, number][]; altos: number[] };',
  '  /** The sled race\'s places (layer "carreras"): riders, the rectangle where it asks, and where each sled waits. */',
  '  carreras?: { cupo: number; rect: [number, number, number, number]; lugares: [number, number][] }[];',
  '  /** In the map\'s order (the reference sorts by y keeping this order on ties). */',
  '  objects: MapObject[];',
  '}',
  '',
  'export const MAP_TILE = 32;',
  '/** Every map by its file name: "mapa" (outside) and the interiors. */',
  'export const MAPS: Record<string, GameMap> = {',
  ...maps.flatMap(([name, { objects, ...m }]) => [
    `  ${js(name)}: {`,
    ...Object.entries(m).filter(([, v]) => v !== undefined).map(([k, v]) => `    ${k}: ${js(v)},`),
    '    objects: [',
    ...objects.map((o) => `      ${js(o)},`),
    '    ],',
    '  },',
  ]),
  '};',
  '',
];
writeFileSync(OUT, lines.join('\n'));
for (const w of warnings) console.warn('aviso: ' + w);
console.log(warnings.length ? `${warnings.length} avisos` : 'map.gen.ts escrito, sin avisos');
