"""Arma el interior de la cafeteria (interiores/cafeteria.tmj): muros y pisos con el tileset 'interior'
y los muebles del tileset 'objetos'. Uso: python interior.py <assets/mapa>"""
import json, os, sys
ROOT = sys.argv[1]
INT = os.path.join(ROOT, 'interiores')
ids = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'casillas.json')))
obj_ts = json.load(open(os.path.join(ROOT, 'objetos', 'objetos.tsj')))
OBJ_ID = {t['image'][:-4]: t['id'] for t in obj_ts['tiles']}
OBJ_SIZE = {t['image'][:-4]: (t['imagewidth'], t['imageheight']) for t in obj_ts['tiles']}
FG_INT, FG_OBJ = 1, 201
MW, MH, T = 31, 25, 32
grid = [[0] * MW for _ in range(MH)]


def tset(x, y, name):
    grid[y][x] = FG_INT + ids[name]


def floor(x0, x1, y0, y1, kind):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            tset(x, y, f'piso-{kind}-{1 + (x * 3 + y * 5) % 2}')


def face(x0, x1, y0, kind):
    for x in range(x0, x1 + 1):
        for i, part in enumerate(('arriba', 'medio', 'abajo')):
            tset(x, y0 + i, f'muro-{kind}-{part}')


# cocina (arriba a la derecha): cara del muro filas 0-2, piso filas 3-7
face(17, 28, 0, 'cocina')
floor(17, 28, 3, 7, 'cocina')
for y in range(0, 8):
    tset(16, y, 'remate-izq-fin' if y == 0 else 'remate-izq')
    tset(29, y, 'remate-der-fin' if y == 0 else 'remate-der')
# salon: muro del fondo filas 8-10 (con el paso a la cocina en las columnas 25-26), piso filas 11-20
face(3, 28, 8, 'salon')
for x in (25, 26):
    for y in (8, 9, 10):
        tset(x, y, f'piso-madera-{1 + (x + y) % 2}')
floor(3, 28, 11, 20, 'madera')
tset(2, 8, 'remate-izq-fin')
for y in range(9, 21):
    tset(2, y, 'remate-izq')
for y in range(8, 21):
    tset(29, y, 'remate-der')
# muro de abajo con la entrada (columnas 14-15) y el vestibulo
for x in range(3, 29):
    tset(x, 21, 'remate-abajo')
tset(2, 21, 'esquina-abajo-izq')
tset(29, 21, 'esquina-abajo-der')
floor(14, 15, 21, 22, 'madera')
tset(13, 21, 'entrada-izq')
tset(16, 21, 'entrada-der')
tset(13, 22, 'remate-izq')
tset(16, 22, 'remate-der')
tset(13, 23, 'esquina-abajo-izq')
tset(16, 23, 'esquina-abajo-der')
tset(14, 23, 'remate-abajo')
tset(15, 23, 'remate-abajo')

# ---------------------------------------------------------------- muebles (x = centro, y = base, en px)
objs = []   # (capa, nombre, x, y)
def o(name, x, y, capa=None):
    if name not in OBJ_ID:
        raise SystemExit(f'no existe el objeto {name}')
    objs.append((capa, name, x, y))

WALL = 352          # pie del muro del fondo del salon
KWALL = 96          # pie del muro de la cocina
# --- pared del salon (decoracion, capa suelo: van pegadas al muro)
o('ventana-redonda', 150, 318); o('guirnalda-pared', 250, 300); o('corona-navidad', 250, 330)
o('ventana-redonda', 350, 318)
o('estante-frascos', 470, 330); o('estante-frascos', 600, 330); o('pizarra-menu', 700, 304)
o('cuadro-paisaje', 740, 312)
# --- rincon de estar (izquierda, arriba)
o('alfombra-peluda', 214, 472, 'decoracion_suelo')
o('sofa-rojo', 214, 404)
o('sofa-rojo-lado', 120, 560)
o('mesa-redonda', 214, 478)
o('tetera', 205, 450); o('taza-cafe', 228, 452)
o('puf-rojo', 286, 486, 'decoracion_suelo')
o('planta-maceta', 116, 400)
o('flor-pascua', 312, 392)
# --- mostrador y vitrina
o('alfombra-roja', 560, 470, 'decoracion_suelo')
o('mostrador', 500, 436)
o('vitrina-pasteles', 640, 436)
o('candelabro', 428, 394); o('cafetera', 458, 394); o('taza-cafe', 486, 392); o('taza-cafe', 500, 395); o('cesta-pan', 534, 394); o('pastel-entero', 568, 396)
o('banquito', 470, 470); o('banquito', 530, 470)
# --- mesas redondas con mantel y pufs
for (tx, ty, k) in ((380, 560, 'puf-rojo'), (560, 590, 'puf-rojo'), (760, 520, 'puf-verde')):
    for (dx, dy) in ((-44, -8), (44, -8), (-26, 22), (26, 22)):
        o(k, tx + dx, ty + dy, 'decoracion_suelo')
    o('mesa-redonda-mantel', tx, ty)
    o('florero-rosas', tx, ty - 32)
o('cupcakes', 372, 532); o('galletas', 578, 562); o('pastel', 750, 494); o('plato', 772, 496)
# --- reservados contra el muro de abajo
for bx in (612, 742, 872):
    o('reservado-der', bx - 44, 668)
    o('mesa-ovalada', bx, 664)
    o('reservado-izq', bx + 44, 668)
    o('florero-rosas', bx, 640)
o('taza-cafe', 606, 628); o('taza-cafe', 620, 650); o('pan', 736, 650); o('cupcakes', 748, 630); o('tetera', 868, 630)
# --- rincon de abajo a la izquierda
o('mesa-redonda', 230, 640)
o('puf-verde', 186, 634, 'decoracion_suelo'); o('puf-verde', 274, 634, 'decoracion_suelo')
o('galletas', 232, 604)
o('rama-blanca', 112, 668)
o('arbolito-navidad', 380, 664)
o('regalo-1', 400, 668); o('regalo-2-b', 356, 670)
o('arbolito-navidad', 905, 400)
o('tapete-entrada', 480, 736, 'decoracion_suelo')
# --- paso a la cocina
o('arco-piedra', 832, WALL)
# --- cocina
o('alacena', 610, 66); o('ventana-redonda', 720, 68); o('utensilios', 800, 60)
o('encimera', 580, 144); o('fregadero', 644, 144); o('cocina-hornillas', 707, 146)
o('horno-piedra', 880, 196)
o('lena', 800, 150)
o('mesa-cocina', 690, 244)
o('cesta-pan', 640, 206); o('pan', 690, 210); o('manzana', 720, 206); o('manzana', 730, 210); o('naranja', 742, 207)
o('tetera', 590, 112); o('molinillo', 650, 110)
o('saco-harina', 566, 246); o('barril', 898, 250); o('banquito', 790, 236)

# ---------------------------------------------------------------- escribir el .tmj
layers = []
layers.append({'id': 1, 'name': 'suelo', 'type': 'tilelayer', 'width': MW, 'height': MH, 'x': 0, 'y': 0,
               'opacity': 1, 'visible': True, 'data': [v for row in grid for v in row]})
nid = 1
def tobj(name, x, y):
    global nid
    w, h = OBJ_SIZE[name]
    nid += 1
    return {'id': nid, 'gid': FG_OBJ + OBJ_ID[name], 'name': '', 'type': '', 'x': x, 'y': y, 'width': w, 'height': h,
            'rotation': 0, 'visible': True}
deco = [tobj(n, x, y) for c, n, x, y in objs if c == 'decoracion_suelo']
main = [tobj(n, x, y) for c, n, x, y in objs if c != 'decoracion_suelo']
layers.append({'id': 2, 'name': 'decoracion_suelo', 'type': 'objectgroup', 'draworder': 'topdown', 'opacity': 1, 'visible': True, 'x': 0, 'y': 0, 'objects': deco})
layers.append({'id': 3, 'name': 'objetos', 'type': 'objectgroup', 'draworder': 'topdown', 'opacity': 1, 'visible': True, 'x': 0, 'y': 0, 'objects': main})
nid += 1; sp = nid
nid += 1; sa = nid
layers.append({'id': 4, 'name': 'marcas', 'type': 'objectgroup', 'draworder': 'topdown', 'opacity': 1, 'visible': True, 'x': 0, 'y': 0, 'objects': [
    {'id': sp, 'name': 'spawn', 'type': '', 'x': 480, 'y': 700, 'width': 0, 'height': 0, 'rotation': 0, 'visible': True, 'point': True},
    {'id': sa, 'name': 'salida', 'type': '', 'x': 452, 'y': 716, 'width': 56, 'height': 20, 'rotation': 0, 'visible': True,
     'properties': [{'name': 'destino', 'type': 'string', 'value': 'mapa'}, {'name': 'puerta', 'type': 'string', 'value': 'cafeteria'}]},
]})
tmj = {'type': 'map', 'version': '1.10', 'tiledversion': '1.10.2', 'orientation': 'orthogonal', 'renderorder': 'right-down',
       'width': MW, 'height': MH, 'tilewidth': T, 'tileheight': T, 'infinite': False, 'nextlayerid': 5, 'nextobjectid': nid + 1,
       'compressionlevel': -1,
       'properties': [{'name': 'nombre', 'type': 'string', 'value': 'Cafetería'},
                      {'name': 'fondo', 'type': 'color', 'value': '#ff0b0910'},
                      {'name': 'noche_oscuridad', 'type': 'float', 'value': 0},
                      {'name': 'sombra_color', 'type': 'color', 'value': '#ff2a1c24'},
                      {'name': 'sombra_opacidad', 'type': 'float', 'value': 0.2}],
       'tilesets': [{'firstgid': FG_INT, 'source': 'interior.tsj'}, {'firstgid': FG_OBJ, 'source': '../objetos/objetos.tsj'}],
       'layers': layers}
json.dump(tmj, open(os.path.join(INT, 'cafeteria.tmj'), 'w'), indent=1)
print('cafeteria.tmj:', len(deco) + len(main), 'objetos')
