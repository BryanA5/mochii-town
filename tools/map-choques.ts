// Makes (or brings up to date) the layer "choques_objetos" of every Tiled map: the collision of each object as a
// rectangle you can see and change. What was changed by hand is left as it is.
//   node tools/map-choques.ts            (npm run map:choques)
//   node tools/map-choques.ts --de-cero  (forgets the changes made by hand)
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { groupChoques, made, readChoques, round, type ChoqueObject, type Rect } from './choques-lib.ts';

const ROOT = fileURLToPath(new URL('../assets/mapa/', import.meta.url));
const NAME = 'choques_objetos', FRONT = 4, FLIPS = 0x0fffffff;
const fresh = process.argv.includes('--de-cero');
const dir = join(ROOT, 'interiores');
const files = [join(ROOT, 'mapa.tmj'), ...(existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.tmj')).map((f) => join(dir, f)) : [])];

for (const file of files) {
  const raw = readFileSync(file, 'utf8'), map = JSON.parse(raw);
  const sets = map.tilesets.map((t: any) => ({ first: t.firstgid, tiles: new Map((JSON.parse(readFileSync(join(dirname(file), t.source), 'utf8')).tiles ?? []).map((k: any) => [k.id, k])) }))
    .sort((a: any, b: any) => b.first - a.first);
  let layer = map.layers.find((l: any) => l.name === NAME);
  const old = fresh ? new Map<number, ChoqueObject[]>() : groupChoques(layer?.objects ?? []);
  const known = new Set(fresh ? [] : String(layer?.properties?.find((p: any) => p.name === 'hechos')?.value ?? '').split(',').filter(Boolean).map(Number));
  // rectangles of no object: extra blocked areas drawn there by hand
  const objects: any[] = (layer?.objects ?? []).filter((o: ChoqueObject) => !o.properties?.some((p) => p.name === 'objeto'));
  const ids: number[] = [];
  let kept = 0, next = map.nextobjectid;
  for (const L of map.layers) {
    if (L.type !== 'objectgroup' || ['sombras', NAME].includes(L.name)) continue;
    for (const o of L.objects) {
      if (!o.gid) continue;
      const gid = o.gid & FLIPS, set = sets.find((s: any) => gid >= s.first), t: any = set?.tiles.get(gid - set.first);
      const list = (t?.objectgroup?.objects ?? []).filter((c: any) => c.width > 0 && c.height > 0);
      const tp = Object.fromEntries((t?.properties ?? []).map((p: any) => [p.name, p.value]));
      const mine = old.get(o.id) ?? [], at: [number, number] = [o.x, o.y];
      if (mine.length || known.has(o.id)) {
        const r = readChoques(mine, at);
        if (r.edited || !mine.length) { // changed (or deleted) by hand: only brought to where its object is now
          if (mine.length || list.length) { ids.push(o.id); kept++; }
          mine.forEach((m, i) => {
            const mark = m.properties!.find((p) => p.name === 'hecho');
            if (mark) {
              const [b, n, p] = String(mark.value).split('/').map((s) => s.split(',').map(Number));
              mark.value = made([b[0] + at[0] - p[0], b[1] + at[1] - p[1], b[2], b[3]], n[0], at);
              m.x = round(r.rects[i][0]); m.y = round(r.rects[i][1]);
            }
            objects.push(m);
          });
          continue;
        }
      }
      if (!list.length) continue;
      const w = t.imagewidth, h = t.imageheight, sx = o.width ? o.width / w : 1, sy = o.height ? o.height / h : 1;
      const rects: Rect[] = list.map((c: any) => [o.x + (c.x - w / 2) * sx, o.y + (c.y - h) * sy, c.width * sx, c.height * sy]);
      // as the game does it: the lowest one reaches a little below the base, so nobody seems to go through it from the front
      if (tp.capa !== 'suelo') {
        const bottom = Math.max(...rects.map((r) => r[1] + r[3])), line = o.y + Number(tp.orden_y ?? 0) * sy + FRONT;
        for (const r of rects) if (r[1] + r[3] >= bottom - 0.5) r[3] = Math.max(r[3], line - r[1]);
      }
      ids.push(o.id);
      rects.forEach((r, i) => objects.push({
        height: round(r[3]), id: mine[i]?.id ?? next++, name: '',
        properties: [{ name: 'de', type: 'string', value: String(tp.nombre ?? o.name ?? '') }, { name: 'hecho', type: 'string', value: made(r, rects.length, at) }, { name: 'objeto', type: 'int', value: o.id }],
        rotation: 0, type: '', visible: true, width: round(r[2]), x: round(r[0]), y: round(r[1]),
      }));
    }
  }
  if (!layer) {
    layer = { draworder: 'topdown', id: map.nextlayerid++, name: NAME, objects: [], opacity: 0.8, type: 'objectgroup', visible: true, x: 0, y: 0 };
    map.layers.push(layer);
  }
  layer.color = '#ff2a2a';
  layer.objects = objects;
  layer.properties = [{ name: 'hechos', type: 'string', value: ids.sort((a, b) => a - b).join(',') }];
  map.nextobjectid = next;
  const out = JSON.stringify(map, null, 1);
  if (out !== raw) writeFileSync(file, out);
  console.log(`${basename(file)}: ${objects.length} rectángulos (${kept} objetos cambiados a mano, sin tocar)`);
}
