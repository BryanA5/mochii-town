// Pone la escuela en el pueblo (assets/mapa/mapa.tmj) sin rehacer nada más: agrega la fachada, su sombra y el caminito a la
// puerta, y quita solo los árboles, plantas y piedras que quedarían debajo de ella. Si ya está puesta, no hace nada.
//   node tools/mapa/escuela/poner_fachada.mjs [x] [y]     (el centro de su base)
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const M = join(dirname(fileURLToPath(import.meta.url)), '../../../assets/mapa/');
const FILE = join(M, 'mapa.tmj'), read = (f) => JSON.parse(readFileSync(f, 'utf8'));
const X = Number(process.argv[2] ?? 640), Y = Number(process.argv[3] ?? 780);
const map = read(FILE);
if (map.tilesets.some((t) => t.source?.endsWith('escuela.tsj'))) { console.log('mapa.tmj: la escuela ya está puesta, no se toca.'); process.exit(0); }
const sets = map.tilesets.map((t) => ({ first: t.firstgid, d: read(join(M, t.source)), src: t.source })).sort((a, b) => b.first - a.first);
const tileOf = (gid) => { const s = sets.find((k) => (gid & 0x0fffffff) >= k.first); return s?.d.tiles?.find((t) => t.id === (gid & 0x0fffffff) - s.first); };
const nameOf = (gid) => (tileOf(gid)?.image ?? '').replace(/(-\d)?\.png$/, '');
const layer = (n) => map.layers.find((l) => l.name === n);

const sch = read(join(M, 'objetos/escuela.tsj')), sh = read(join(M, 'objetos/escuela-sombras.tsj'));
const face = sch.tiles.find((t) => t.image === 'escuela.png'), W = face.imagewidth, H = face.imageheight;
const last = sets[0], next = Math.ceil((last.first + Math.max(...last.d.tiles.map((t) => t.id)) + 101) / 100) * 100;
map.tilesets.push({ firstgid: next, source: 'objetos/escuela.tsj' }, { firstgid: next + 300, source: 'objetos/escuela-sombras.tsj' });

// what would be left under or right in front of it (the hill's walls, and what stands behind and shows over the roof, stay)
const gone = new Set(), taken = [];
const out = (o) => {
  const n = nameOf(o.gid);
  if (n.startsWith('colina')) return false;
  const inside = o.x > X - W / 2 - 2 && o.x < X + W / 2 + 2 && o.y > Y - 210 && o.y <= Y + 22;
  const front = Math.abs(o.x - X) < 60 && o.y > Y && o.y < Y + 60;
  return inside || front;
};
for (const n of ['objetos', 'decoracion_suelo']) {
  const l = layer(n);
  l.objects = l.objects.filter((o) => { if (!o.gid || !out(o)) return true; gone.add(o.id); taken.push(o); return false; });
}
const box = layer('choques_objetos');
if (box) {
  box.objects = box.objects.filter((o) => !gone.has(o.properties?.find((p) => p.name === 'objeto')?.value));
  const h = box.properties?.find((p) => p.name === 'hechos');
  if (h) h.value = String(h.value).split(',').filter((v) => !gone.has(Number(v))).join(',');
}
// each one's loose shadow: the nearest of its own drawing
const shades = layer('sombras');
for (const o of taken) {
  const want = (tileOf(o.gid)?.image ?? '').replace(/(-1)?\.png$/, '-sombra.png');
  let best = -1, d = 40;
  shades.objects.forEach((s, i) => { if ((tileOf(s.gid)?.image ?? '') !== want) return; const k = Math.hypot(s.x + s.width / 2 - o.x, s.y + s.height / 2 - o.y); if (k < d) { d = k; best = i; } });
  if (best >= 0) shades.objects.splice(best, 1);
}
// the lights hung from the trees that are gone
const lamps = layer('guirnaldas');
if (lamps) lamps.objects = lamps.objects.filter((o) => { const p = (o.polyline ?? []).map((q) => [o.x + q.x, o.y + q.y]); return !p.every(([x, y]) => x > X - W / 2 && x < X + W / 2 && y > Y - H && y < Y); });

// the path to the door: the ground tiles by their corners (the tileset's own rules)
const ground = layer('suelo'), G = sets.find((k) => k.src.endsWith('suelo.tsj')), wang = G.d.wangsets[0].wangtiles;
const cornersOf = new Map(wang.map((w) => [w.tileid, [w.wangid[7], w.wangid[1], w.wangid[5], w.wangid[3]]])); // nw ne sw se
const byCorners = new Map();
for (const [id, c] of cornersOf) if (!byCorners.has(c.join())) byCorners.set(c.join(), id);
const cw = map.width, at = (tx, ty) => cornersOf.get(ground.data[ty * cw + tx] - G.first);
const cx0 = Math.floor((X - 24) / 32), cx1 = Math.ceil((X + 24) / 32), cy0 = Math.floor((Y + 8) / 32);
let cy1 = cy0;
while (cy1 < cy0 + 5 && [cx0, cx1].some((c) => at(c, cy1)?.[0] !== 2)) cy1++;
const painted = new Map();
for (let cy = cy0; cy <= cy1; cy++) for (let c = cx0; c <= cx1; c++) painted.set(`${c},${cy}`, 2);
for (let ty = cy0 - 1; ty <= cy1; ty++) for (let tx = cx0 - 1; tx <= cx1; tx++) {
  const now = at(tx, ty);
  if (!now) continue;
  const c = now.map((v, k) => painted.get(`${tx + (k % 2)},${ty + (k >> 1)}`) ?? v);
  if (c.join() === now.join()) continue;
  const id = byCorners.get(c.join());
  if (id === undefined) { console.log(`aviso: no hay casilla para la esquina ${tx},${ty}`); continue; }
  ground.data[ty * cw + tx] = G.first + id;
}

const base = { name: '', opacity: 1, rotation: 0, type: '', visible: true };
layer('objetos').objects.push({ gid: next + face.id, height: H, id: map.nextobjectid++, ...base, width: W, x: X, y: Y });
shades.objects.push({ gid: next + 300, height: sh.tileheight, id: map.nextobjectid++, ...base, width: sh.tilewidth, x: Math.round(X - W / 2) + 4, y: Y - 12 });
// lists of numbers on one line, as Tiled does
writeFileSync(FILE, JSON.stringify(map, null, 1).replace(/\[[\d,\s-]+\]/g, (a) => a.replace(/\s+/g, '')));
console.log(`mapa.tmj: escuela en (${X}, ${Y}); se quitaron ${taken.length} adornos: ${taken.map((o) => nameOf(o.gid)).join(', ')}`);
