// Pone los percheros de uniformes en los mapas del restaurante y la escuela, sin tocar nada más: node tools/mapa/poner_percheros.mjs
// Un mapa que ya tenga el tileset percheros.tsj no se cambia. Después: npm run map:import. En Tiled se pueden mover como cualquier objeto.
import { readFileSync, writeFileSync } from 'node:fs';
const ROOT = new URL('../../assets/mapa/', import.meta.url);
const SET = JSON.parse(readFileSync(new URL('objetos/percheros.tsj', ROOT), 'utf8'));
const WHERE = {
  restaurante: [['chef', 118, 208], ['mesero', 348, 468]],
  escuela: [['profesor', 92, 400], ['escolar', 317, 148]],
};
for (const [name, list] of Object.entries(WHERE)) {
  const file = new URL(`interiores/${name}.tmj`, ROOT), text = readFileSync(file, 'utf8'), map = JSON.parse(text);
  if (map.tilesets.some((t) => t.source.endsWith('percheros.tsj'))) { console.log(`${name}: ya tiene sus percheros, no se toca.`); continue; }
  const last = Math.max(...map.tilesets.map((t) => {
    const s = JSON.parse(readFileSync(new URL(t.source, file), 'utf8'));
    return t.firstgid + Math.max(s.tilecount ?? 0, ...(s.tiles ?? []).map((x) => x.id + 1));
  }));
  const firstgid = Math.ceil((last + 40) / 100) * 100 + 1; // room for more pieces in the tilesets before it
  map.tilesets.push({ firstgid, source: '../objetos/percheros.tsj' });
  const layer = map.layers.find((l) => l.name === 'objetos');
  for (const [k, x, y] of list) {
    const t = SET.tiles.find((q) => q.image === `perchero-${k}.png`);
    layer.objects.push({ gid: firstgid + t.id, height: t.imageheight, id: map.nextobjectid++, name: '', opacity: 1, rotation: 0, type: '', visible: true, width: t.imagewidth, x, y });
  }
  const out = JSON.stringify(map, null, 1).replace(/\[[\d,\s-]+\]/g, (a) => a.replace(/\s+/g, ''));
  writeFileSync(file, text.includes('\r\n') ? out.replace(/\n/g, '\r\n') : out);
  console.log(`${name}: ${list.map(([k, x, y]) => `perchero-${k} en (${x}, ${y})`).join(', ')}`);
}
