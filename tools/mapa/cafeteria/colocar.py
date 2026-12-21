"""Agrega la fachada 'cafeteria' al tileset y la pone en mapa.tmj (zona de arriba, entre los muros de la colina).
Quita lo que queda debajo o tapando la fachada y corre el farol doble y su guirnalda. Edita mapa.tmj en su lugar."""
import json, sys
ROOT = sys.argv[1]
tsp = f'{ROOT}/objetos/objetos.tsj'
ts = json.load(open(tsp))
W, H = 337, 261
props = [
    {'name': 'nombre', 'type': 'string', 'value': 'cafeteria'},
    {'name': 'capa', 'type': 'string', 'value': 'objeto'},
    {'name': 'sombra', 'type': 'string', 'value': 'cafeteria-sombra.png'},
    {'name': 'sombra_x', 'type': 'float', 'value': -158.5},
    {'name': 'sombra_y', 'type': 'int', 'value': -14},
    {'name': 'luces', 'type': 'string', 'value': '-129,6,80,#ffc978,55;-30,6,80,#ffc978,55;54,8,95,#ffb86b,38;36,0,50,#ffb86b,124'},
    {'name': 'puerta', 'type': 'string', 'value': '72,244,40,20'},
    {'name': 'destino', 'type': 'string', 'value': 'cafeteria'},
]
rects = [(10, 96, 62, 165), (112, 96, 216, 165), (72, 96, 40, 150)]
tile = {'id': None, 'image': 'cafeteria.png', 'imagewidth': W, 'imageheight': H, 'properties': props,
        'objectgroup': {'type': 'objectgroup', 'draworder': 'index', 'name': '', 'opacity': 1, 'visible': True, 'x': 0, 'y': 0,
                        'objects': [{'id': i + 1, 'name': 'choque', 'type': '', 'x': x, 'y': y, 'width': w, 'height': h, 'rotation': 0, 'visible': True}
                                    for i, (x, y, w, h) in enumerate(rects)]}}
old = next((t for t in ts['tiles'] if t['image'] == 'cafeteria.png'), None)
if old:
    tile['id'] = old['id']; ts['tiles'][ts['tiles'].index(old)] = tile
else:
    tile['id'] = max(t['id'] for t in ts['tiles']) + 1; ts['tiles'].append(tile)
ts['tiles'].sort(key=lambda t: t['id'])
ts['tilecount'] = len(ts['tiles'])
ts['tilewidth'] = max(t['imagewidth'] for t in ts['tiles']); ts['tileheight'] = max(t['imageheight'] for t in ts['tiles'])
json.dump(ts, open(tsp, 'w'), indent=1)
print('cafeteria id', tile['id'])

if '--mapa' not in sys.argv:
    raise SystemExit
mp = f'{ROOT}/mapa.tmj'
m = json.load(open(mp))
fg = next(t['firstgid'] for t in m['tilesets'] if 'objetos' in t['source'])
gid = fg + tile['id']
img = {t['id'] + fg: t['image'] for t in ts['tiles']}
BX, BY = 1255, 672
x0, x1 = BX - W / 2, BX + W / 2
QUITAR_EN_FRENTE = {'arbusto-nevado-chico.png', 'piedrita-2.png', 'farol-redondo-rosa.png', 'matorral.png', 'matita.png', 'farol-doble-1.png'}
removed, moved = [], []
for L in m['layers']:
    if L['type'] != 'objectgroup':
        continue
    keep = []
    for o in L['objects']:
        g = o.get('gid', 0) & 0x0fffffff
        name = img.get(g)
        if g == gid:
            continue          # la volvemos a poner
        if name and name.startswith('colina'):
            keep.append(o); continue
        inside = x0 + 6 < o['x'] < x1 - 6 and BY - 168 < o['y'] <= BY + 2
        front = name in QUITAR_EN_FRENTE and x0 - 10 < o['x'] < x1 + 10 and BY < o['y'] < BY + 40
        if name == 'poste-caramelo.png' and abs(o['x'] - 1197) < 3 and abs(o['y'] - 711) < 3:
            o['x'], o['y'] = 1228, 702; moved.append(name); keep.append(o); continue
        if name == 'trineo.png' and abs(o['x'] - 1143) < 3 and abs(o['y'] - 474) < 3:
            o['x'], o['y'] = 1232, 796; moved.append(name); keep.append(o); continue
        if name and (inside or front):
            removed.append((name, round(o['x']), round(o['y']))); continue
        if o.get('polyline') and o['id'] in (1104, 1118):
            removed.append(('guirnalda', o['id'])); continue
        keep.append(o)
    L['objects'] = keep
lay = next(L for L in m['layers'] if L['name'] == 'objetos')
m['nextobjectid'] = m.get('nextobjectid', 2000) + 1
lay['objects'].append({'id': m['nextobjectid'] - 1, 'gid': gid, 'name': 'cafeteria', 'type': '', 'x': BX, 'y': BY,
                       'width': W, 'height': H, 'rotation': 0, 'visible': True})
json.dump(m, open(mp, 'w'), indent=1, ensure_ascii=False)
print('quitados', removed)
print('movidos', moved)
