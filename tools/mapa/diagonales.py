"""Esquinas diagonales de la colina.

Donde la pared cambia de fila (un tramo mas adelante que el otro), en vez de un borde vertical
delgado la pared gira en diagonal hacia atras, a 45 grados, como una pared que se ve de lado.

Las piezas diagonales salen de la propia pared (colina-pared-1/2/3.png): la textura se inclina
columna por columna. Cada pieza es una tira de 8 px de ancho con su propio punto de apoyo, asi el
orden "quien va delante" con los personajes sigue bien a lo largo de toda la diagonal.

  colina-diagonal-baja-N: la pared baja hacia la derecha (viene de atras y llega adelante)
  colina-diagonal-sube-N: la pared sube hacia la derecha (va de adelante hacia atras)
  N = 1..4: que cuarto de la pared de 32 px usa (asi la textura sigue continua)

Uso (desde la raiz del proyecto):  python tools/mapa/diagonales.py [assets/mapa]
  1. genera los PNG de las tiras (y sus sombras) en objetos/;
  2. los agrega al tileset objetos.tsj (con su zona de choque);
  3. en mapa.tmj, en cada esquina de la colina: quita los bordes verticales (colina-borde-*) y las
     piezas del tramo de adelante que tapa la diagonal, y pone las tiras.
Se puede correr de nuevo: si ya no hay bordes verticales, el mapa no cambia.
Despues: npm run map:import
"""
import json, os, sys
import numpy as np
from PIL import Image

ROOT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'mapa')
OBJ = os.path.join(ROOT, 'objetos')
STRIP = 8           # ancho de cada tira
FACE_TOP, FACE_H = 10, 88   # la cara de roca dentro de colina-pared-*.png (su zona de choque)
WALL_W = 32
# la cara que mira a la derecha (lejos de la luz, que viene de arriba a la izquierda) es un poco mas oscura
SHADE = {'baja': 1.0, 'sube': 0.86}


def shear(src, k, kind, shade=1.0):
    """La tira k (columnas 8k..8k+7) de una imagen de pared, inclinada 1 px por columna."""
    a = np.array(src.convert('RGBA'))
    h = a.shape[0]
    out = np.zeros((h + STRIP - 1, STRIP, 4), np.uint8)
    for c in range(STRIP):
        off = c if kind == 'baja' else STRIP - 1 - c
        col = a[:, k * STRIP + c].astype(np.float32)
        col[:, :3] *= shade
        out[off:off + h, c] = np.clip(col, 0, 255).astype(np.uint8)
    return Image.fromarray(out)


def make_pieces(ts):
    """PNG de las tiras y sus entradas en el tileset. Devuelve {nombre: id}."""
    tiles = {t['image']: t for t in ts['tiles']}
    wall = Image.open(os.path.join(OBJ, 'colina-pared-1.png'))
    wsh = Image.open(os.path.join(OBJ, 'colina-pared-1-sombra.png'))
    base = tiles['colina-pared-1.png']
    sh_x = next(p['value'] for p in base['properties'] if p['name'] == 'sombra_x')
    sh_y = next(p['value'] for p in base['properties'] if p['name'] == 'sombra_y')
    ids = {}
    next_id = max(t['id'] for t in ts['tiles']) + 1
    for kind in ('baja', 'sube'):
        for k in range(WALL_W // STRIP):
            name = f'colina-diagonal-{kind}-{k + 1}'
            img = shear(wall, k, kind, SHADE[kind])
            img.save(os.path.join(OBJ, name + '.png'))
            # la sombra: el pedazo de la sombra de la pared bajo esta tira, inclinado igual
            sh = shear(wsh, k, kind)
            sh.save(os.path.join(OBJ, name + '-sombra.png'))
            h = img.height
            # punto de apoyo = abajo al centro de la imagen; la sombra de la pared estaba a sombra_y de su base
            entry = {
                'image': name + '.png', 'imagewidth': STRIP, 'imageheight': h,
                'properties': [
                    {'name': 'nombre', 'type': 'string', 'value': name},
                    {'name': 'capa', 'type': 'string', 'value': 'objeto'},
                    {'name': 'sombra', 'type': 'string', 'value': name + '-sombra.png'},
                    {'name': 'sombra_x', 'type': 'float', 'value': -STRIP / 2},
                    # la sombra inclinada empieza 7 px mas arriba (la columna mas alta)
                    {'name': 'sombra_y', 'type': 'int', 'value': int(sh_y) - (STRIP - 1)},
                ],
                'objectgroup': {'type': 'objectgroup', 'draworder': 'index', 'name': '', 'opacity': 1, 'visible': True, 'x': 0, 'y': 0,
                                'objects': [{'id': 1, 'name': 'choque', 'type': '', 'x': 0, 'y': FACE_TOP, 'width': STRIP,
                                             'height': FACE_H + STRIP - 1, 'rotation': 0, 'visible': True}]},
            }
            old = tiles.get(entry['image'])
            if old:
                entry['id'] = old['id']
                ts['tiles'][ts['tiles'].index(old)] = entry
            else:
                entry['id'] = next_id
                next_id += 1
                ts['tiles'].append(entry)
            ids[name] = entry['id']
    ts['tilecount'] = len(ts['tiles'])
    return ids


def patch_map(tmj, ts, ids):
    first = next(x['firstgid'] for x in tmj['tilesets'] if 'objetos' in x['source'])
    name_of = {first + t['id']: t['image'][:-4] for t in ts['tiles']}
    layer = next(L for L in tmj['layers'] if L['type'] == 'objectgroup' and L['name'] == 'objetos')
    objs = layer['objects']
    walls = [o for o in objs if name_of.get(o.get('gid'), '').startswith('colina-pared')]
    if not any(name_of.get(o.get('gid'), '').startswith('colina-borde') for o in objs):
        print('mapa.tmj: ya no hay bordes verticales, no se cambia')
        return 0
    # cada pared ocupa [x-16, x+16) con su base en y; las esquinas: dos paredes vecinas con distinta base
    walls.sort(key=lambda o: o['x'])
    corners = []
    for a, b in zip(walls, walls[1:]):
        if abs((b['x'] - a['x']) - WALL_W) < 1 and a['y'] != b['y']:
            corners.append((a, b))
    remove = set()
    add = []
    nid = tmj['nextobjectid']
    for a, b in corners:
        edge = a['x'] + WALL_W / 2          # donde se juntan los dos tramos
        d = abs(b['y'] - a['y'])            # cuanto mas adelante esta un tramo: la diagonal ocupa d px de ancho
        if b['y'] > a['y']:
            # el de la derecha esta adelante: la pared baja hacia la derecha, sobre el tramo de la derecha
            kind, x0, y0 = 'baja', edge, a['y']
            covered = [o for o in walls if edge <= o['x'] - 16 and o['x'] + 16 <= edge + d and o['y'] == b['y']]
        else:
            # el de la izquierda esta adelante: la pared sube hacia la derecha, sobre el tramo de la izquierda
            kind, x0, y0 = 'sube', edge - d, a['y']
            covered = [o for o in walls if edge - d <= o['x'] - 16 and o['x'] + 16 <= edge and o['y'] == a['y']]
        remove.update(id(o) for o in covered)
        for i in range(int(d) // STRIP):
            k = int((x0 + i * STRIP) % WALL_W) // STRIP
            name = f'colina-diagonal-{kind}-{k + 1}'
            # base (y del punto de apoyo) = la de la columna mas adelantada de la tira
            yb = y0 + (i + 1) * STRIP if kind == 'baja' else y0 - i * STRIP
            add.append({'id': nid, 'gid': first + ids[name], 'name': name, 'type': '', 'x': x0 + i * STRIP + STRIP / 2,
                        'y': yb, 'width': STRIP, 'height': 102 + STRIP - 1, 'rotation': 0, 'visible': True})
            nid += 1
        print(f'esquina en x={edge:.0f}: {kind}, {int(d) // STRIP} tiras, quita {len(covered)} piezas de pared')
    bordes = [o for o in objs if name_of.get(o.get('gid'), '').startswith('colina-borde')]
    remove.update(id(o) for o in bordes)
    layer['objects'] = [o for o in objs if id(o) not in remove] + add
    tmj['nextobjectid'] = nid
    print(f'quitados {len(bordes)} bordes verticales')
    return len(corners)


if __name__ == '__main__':
    tsp = os.path.join(OBJ, 'objetos.tsj')
    ts = json.load(open(tsp, encoding='utf8'))
    ids = make_pieces(ts)
    json.dump(ts, open(tsp, 'w', encoding='utf8'), indent=1)
    mp = os.path.join(ROOT, 'mapa.tmj')
    tmj = json.load(open(mp, encoding='utf8'))
    if patch_map(tmj, ts, ids):
        json.dump(tmj, open(mp, 'w', encoding='utf8'), indent=1)
    print('listo: corre npm run map:import')
