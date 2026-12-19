/**
 * Puts the new ambience objects into assets/mapa/mapa.tmj (one time; edit them in Tiled afterwards):
 * - the replaced objects (cojines, regalos, arbusto-redondo, matorral) get their new size;
 * - cushions and gifts in several colors, a few more gifts;
 * - some trees become arbol-nevado-2;
 * - wooden posts with lanterns, small lanterns on the ground and round lanterns hanging from trees;
 * - light garlands as polylines (layer "guirnaldas"): between lamp posts and over some trees.
 * Run: node tools/mapa/ambiente-mapa.ts   (then npm run map:import). It refuses to run twice.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { feetBlocked, groundAt } from '../../shared/src/world.ts';

const TMJ = 'assets/mapa/mapa.tmj', TSJ = 'assets/mapa/objetos/objetos.tsj';
const map = JSON.parse(readFileSync(TMJ, 'utf8'));
const ts = JSON.parse(readFileSync(TSJ, 'utf8'));
if (map.layers.some((l: any) => l.name === 'guirnaldas')) { console.log('ya hecho (existe la capa guirnaldas)'); process.exit(0); }
const FIRST = map.tilesets.find((t: any) => String(t.source).includes('objetos')).firstgid;
const tiles = new Map<string, any>(ts.tiles.map((t: any) => [t.image.slice(0, -4), t]));
const gidOf = (name: string) => { const t = tiles.get(name); if (!t) throw new Error('no existe ' + name); return FIRST + t.id; };
const nameOf = new Map<number, string>(ts.tiles.map((t: any) => [FIRST + t.id, t.image.slice(0, -4)]));
const objLayer = map.layers.find((l: any) => l.name === 'objetos');
const flatLayer = map.layers.find((l: any) => l.name === 'decoracion_suelo');
const all = (): any[] => [...objLayer.objects, ...flatLayer.objects];
const nm = (o: any) => nameOf.get(o.gid & 0x0fffffff) ?? '';

// a fixed random sequence: the same map every run
let seed = 20261219;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const pick = <T>(a: T[]) => a[Math.floor(rnd() * a.length)];

// ---- 1. replaced art: new image size (keeping any scale the object had)
const OLD: Record<string, [number, number]> = { 'cojin-rojo': [46, 32], 'cojin-verde': [46, 32], 'regalo-1': [30, 32], 'regalo-2': [30, 32], 'regalo-3': [30, 32], 'arbusto-redondo': [40, 37], matorral: [33, 30] };
for (const o of all()) {
  const n = nm(o), old = OLD[n];
  if (!old) continue;
  const t = tiles.get(n);
  o.width = Math.round(t.imagewidth * (o.width / old[0]));
  o.height = Math.round(t.imageheight * (o.height / old[1]));
}
const resize = (o: any, n: string) => { const t = tiles.get(n); o.gid = gidOf(n); o.width = t.imagewidth; o.height = t.imageheight; o.name = n; };

// ---- 2. cushions in colors, gifts in colors
const COJINES = ['cojin-rojo', 'cojin-morado', 'cojin-azul', 'cojin-verde', 'cojin-celeste', 'cojin-amarillo'];
flatLayer.objects.filter((o: any) => nm(o).startsWith('cojin-')).forEach((o: any, k: number) => resize(o, COJINES[k % COJINES.length]));
objLayer.objects.filter((o: any) => /^regalo-\d$/.test(nm(o))).forEach((o: any, k: number) => { const s = ['', '-b', '-c'][k % 3]; resize(o, nm(o) + s); });

// ---- placing new objects: on free ground, away from everything else
let nextId = map.nextobjectid;
/** What is already there (small decor like pebbles does not count) and what this script adds. */
const SMALL = /^(piedrita|matita|matorral|piedras-nevadas)/;
const existing: [number, number][] = all().filter((o: any) => !SMALL.test(nm(o))).map((o: any) => [o.x, o.y]);
const placed: [number, number][] = [];
const add = (layer: any, n: string, x: number, y: number) => {
  const t = tiles.get(n);
  layer.objects.push({ gid: gidOf(n), height: t.imageheight, id: nextId++, name: n, opacity: 1, rotation: 0, type: '', visible: true, width: t.imagewidth, x: Math.round(x), y: Math.round(y) });
  placed.push([x, y]);
};
const roomAt = (x: number, y: number, r: number, halfW = 10) => {
  if (feetBlocked(x, y) || feetBlocked(x - halfW, y) || feetBlocked(x + halfW, y) || feetBlocked(x, y - 8)) return false;
  return existing.every(([px, py]) => Math.hypot(px - x, (py - y) * 1.6) > 34) && placed.every(([px, py]) => Math.hypot(px - x, (py - y) * 1.6) > r);
};
const W = map.width * map.tilewidth, H = map.height * map.tileheight;
/** Up to n spots where ok(x, y) holds and there is room. */
function scatter(n: number, r: number, ok: (x: number, y: number) => boolean, halfW = 10) {
  const out: [number, number][] = [];
  for (let tries = 0; out.length < n && tries < 20000; tries++) {
    const x = 40 + rnd() * (W - 80), y = 260 + rnd() * (H - 300);
    if (!ok(x, y) || !roomAt(x, y, r, halfW)) continue;
    out.push([x, y]); placed.push([x, y]);
  }
  placed.splice(placed.length - out.length, out.length);
  return out;
}
const besidePath = (x: number, y: number) => groundAt(x, y) === 'nieve' && ['camino', 'nieve+camino'].some((k) => groundAt(x + 40, y) === k || groundAt(x - 40, y) === k || groundAt(x, y + 40) === k || groundAt(x, y - 40) === k);

// ---- 3. some trees become the new tree
const trees = objLayer.objects.filter((o: any) => /^arbol-nevado(-espejo)?$/.test(nm(o)));
trees.filter((_: any, k: number) => k % 3 === 0).forEach((o: any, k: number) => resize(o, k % 2 ? 'arbol-nevado-2-espejo' : 'arbol-nevado-2'));
// and a few more of it on open snow
for (const [x, y] of scatter(6, 150, (x, y) => groundAt(x, y) === 'nieve', 60)) add(objLayer, pick(['arbol-nevado-2', 'arbol-nevado-2-espejo']), x, y);

// ---- 4. wooden posts with lanterns, beside the paths (celeste and morado)
const posts: any[] = [];
for (const [x, y] of scatter(12, 170, besidePath, 14)) {
  const n = `${pick(['poste-farol', 'poste-2faroles'])}-${pick(['celeste', 'morado'])}`;
  add(objLayer, n, x, y); posts.push(objLayer.objects[objLayer.objects.length - 1]);
}

// ---- 5. small lanterns here and there, in colors
const COL = ['celeste', 'morado', 'rosa', 'ambar', 'verde', 'azul'];
for (const [x, y] of scatter(26, 90, (x, y) => groundAt(x, y) === 'nieve', 6)) add(objLayer, `${pick(['farolito', 'farol-redondo'])}-${pick(COL)}`, x, y);
// a few more gifts around
for (const [x, y] of scatter(10, 80, (x, y) => groundAt(x, y) === 'nieve', 8)) add(objLayer, `regalo-${pick(['1', '2', '3'])}${pick(['', '-b', '-c'])}`, x, y);

// ---- 6. round lanterns hanging from the big trees (in front of the trunk, a little to the side)
const bigTrees = objLayer.objects.filter((o: any) => /^arbol-nevado(-2)?(-grande)?(-espejo)?$/.test(nm(o)));
bigTrees.forEach((o: any, k: number) => {
  if (k % 2) return;
  const side = k % 4 ? 1 : -1;
  add(objLayer, `farol-redondo-colgado-${pick(COL)}`, o.x + side * o.width * 0.28, o.y + 3);
});

// ---- 7. garlands (polylines): between lamp posts, and over some trees
const garlands: any[] = [];
const polyline = (pts: [number, number][], p: Record<string, number>) => {
  const [x0, y0] = pts[0];
  garlands.push({
    height: 0, id: nextId++, name: 'guirnalda', opacity: 1, rotation: 0, type: '', visible: true, width: 0, x: x0, y: y0,
    polyline: pts.map(([x, y]) => ({ x: x - x0, y: y - y0 })),
    properties: Object.entries(p).map(([name, value]) => ({ name, type: 'int', value })),
  });
};
/** Where a wire hangs from on a lamp post: the top of its picture, in the middle (world px). */
const topOf = (o: any): [number, number] => {
  const n = nm(o);
  if (n === 'poste-caramelo') return [o.x - 2, o.y - 63];
  if (n.startsWith('poste-')) return [o.x, o.y - o.height + 14];
  return [o.x, o.y - o.height + 8];
};
const lamps = objLayer.objects.filter((o: any) => /^(farol-1|farol-doble-1|poste-caramelo|poste-farol-|poste-2faroles-)/.test(nm(o)));
const links = new Map<any, number>();
const edges: [any, any, number][] = [];
lamps.forEach((a: any, i: number) => lamps.slice(i + 1).forEach((b: any) => {
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
  if (d < 120 || d > 360 || Math.abs(dy) > Math.abs(dx) * 0.45) return;
  edges.push([a, b, d]);
}));
edges.sort((p, q) => p[2] - q[2]);
/** Do segments p1-p2 and q1-q2 cross (not just touch at an end)? */
const cross = (p1: number[], p2: number[], q1: number[], q2: number[]) => {
  const o = (a: number[], b: number[], c: number[]) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  return o(p1, p2, q1) * o(p1, p2, q2) < 0 && o(q1, q2, p1) * o(q1, q2, p2) < 0;
};
const used: [number[], number[]][] = [];
// the candy-cane posts keep their garland between each other (as before)
const canes = lamps.filter((o: any) => nm(o) === 'poste-caramelo');
edges.unshift(...canes.flatMap((a: any, i: number) => canes.slice(i + 1).filter((b: any) => Math.hypot(b.x - a.x, b.y - a.y) < 420 && Math.abs(b.y - a.y) < Math.abs(b.x - a.x) * 0.5).map((b: any) => [a, b, -1] as [any, any, number])));
for (const [a, b] of edges) {
  if ((links.get(a) ?? 0) >= 2 || (links.get(b) ?? 0) >= 2) continue;
  // no garland crossing another one, nor passing next to another lamp post on the way
  const A = [a.x, a.y], B = [b.x, b.y];
  const forced = nm(a) === 'poste-caramelo' && nm(b) === 'poste-caramelo';
  if (!forced && used.some(([p, q]) => cross(A, B, p, q))) continue;
  if (!forced && lamps.some((o: any) => o !== a && o !== b && Math.min(o.x - Math.min(a.x, b.x), Math.max(a.x, b.x) - o.x) > 10 && Math.abs(o.y - (a.y + (b.y - a.y) * (o.x - a.x) / (b.x - a.x))) < 40)) continue;
  used.push([A, B]);
  links.set(a, (links.get(a) ?? 0) + 1); links.set(b, (links.get(b) ?? 0) + 1);
  const [ax, ay] = topOf(a), [bx, by] = topOf(b);
  // sorted at each post's base: alto = from the hanging point down to the ground
  polyline(ax < bx ? [[ax, ay], [bx, by]] : [[bx, by], [ax, ay]], { alto: Math.round(((a.y - ay) + (b.y - by)) / 2) });
}
// over the trees: two strands across the crown, drawn in front of the tree
const crowned = objLayer.objects.filter((o: any) => /^(arbol-nevado|pino-nevado-grande)/.test(nm(o)));
crowned.forEach((o: any, k: number) => {
  if (k % 2) return;
  const w = o.width, h = o.height;
  const s1: [number, number][] = [[o.x - w * 0.36, o.y - h * 0.78], [o.x + w * 0.02, o.y - h * 0.66], [o.x + w * 0.38, o.y - h * 0.6]];
  const s2: [number, number][] = [[o.x - w * 0.42, o.y - h * 0.52], [o.x, o.y - h * 0.44], [o.x + w * 0.42, o.y - h * 0.38]];
  for (const s of [s1, s2]) polyline(s.map(([x, y]) => [Math.round(x), Math.round(y)]), { orden_y: Math.round(o.y + 2 - s[0][1]), curva: 5 });
});

map.layers.splice(map.layers.indexOf(objLayer) + 1, 0, {
  draworder: 'topdown', id: map.nextlayerid++, name: 'guirnaldas', objects: garlands, opacity: 1, type: 'objectgroup', visible: true, x: 0, y: 0,
});
map.nextobjectid = nextId;
// the night: a softer violet blue
for (const p of map.properties) if (p.name === 'noche_color') p.value = '#ff302c66';
writeFileSync(TMJ, JSON.stringify(map, null, 1));
console.log(`listo: ${posts.length} postes, ${garlands.length} guirnaldas, ${nextId - 1037 - garlands.length} objetos nuevos`);
