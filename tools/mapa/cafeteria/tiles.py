"""Tileset de interiores (32 px): pisos, muros con papel tapiz y remates. Escribe interior.png + interior.tsj en la carpeta dada."""
import json, os, sys
import numpy as np
from PIL import Image
import ipal
from pt import Canvas, KID, P

T = 32
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)


def canvas():
    return Canvas(T, T)


def rect(cv, x0, y0, x1, y1, k):
    cv.k[max(0, y0):max(0, y1), max(0, x0):max(0, x1)] = KID[k]


# ---------------------------------------------------------------- pisos
def piso_madera(var):
    """tablas largas (8 px de alto), una junta por fila escalonada, vetas cortas"""
    cv = canvas()
    offs = [0, 16, 8, 24] if var == 0 else [24, 8, 16, 0]
    for r in range(4):
        y0 = r * 8
        s = offs[r]
        k0, k1 = (('fw1', 'fw2') if (r + var) % 2 == 0 else ('fw2', 'fw1'))
        rect(cv, 0, y0, 32, y0 + 7, k0)
        if s:
            rect(cv, s, y0, 32, y0 + 7, k1)
        rect(cv, 0, y0, 32, y0 + 1, 'fw0')
        rect(cv, 0, y0 + 7, 32, y0 + 8, 'fw3')
        if s:
            rect(cv, s, y0, s + 1, y0 + 7, 'fw3')
        gx = (s + 6 + 11 * r + 5 * var) % 26 + 2                              # una veta corta
        rect(cv, gx, y0 + 3, gx + 5, y0 + 4, 'fw2' if (k0 == 'fw1') == (gx < s or not s) else 'fw3')
    return cv


def piso_cocina(var):
    cv = canvas()
    for j in range(2):
        for i in range(2):
            x0, y0 = i * 16, j * 16
            k = ['ks0', 'ks1'][(i + j + var) % 2]
            rect(cv, x0, y0, x0 + 16, y0 + 16, k)
            rect(cv, x0, y0 + 14, x0 + 16, y0 + 15, 'ks2')                   # sombra abajo
            rect(cv, x0 + 14, y0, x0 + 15, y0 + 15, 'ks2')
            rect(cv, x0 + 1, y0 + 1, x0 + 14, y0 + 2, 'ks0')
            rect(cv, x0, y0 + 15, x0 + 16, y0 + 16, 'ks3')                   # fragua
            rect(cv, x0 + 15, y0, x0 + 16, y0 + 16, 'ks3')
    return cv


# ---------------------------------------------------------------- caras de muro (3 casillas de alto = 96 px)
def cara(kind):
    cv = Canvas(T, 96)
    # remate (la parte de arriba del muro, vista desde arriba)
    rect(cv, 0, 0, 32, 8, 'wc0')
    rect(cv, 0, 0, 32, 1, 'wc2')
    rect(cv, 0, 6, 32, 8, 'wc1')
    if kind == 'salon':
        rect(cv, 0, 8, 32, 60, 'wp1')
        for x in (6, 22):                                                    # franjas del papel
            rect(cv, x, 14, x + 4, 60, 'wp0')
        for x in (13, 29):
            rect(cv, x, 14, x + 1, 60, 'wp2')
        rect(cv, 0, 8, 32, 13, 'cr1')                                        # moldura de arriba
        rect(cv, 0, 8, 32, 9, 'cr0')
        rect(cv, 0, 12, 32, 13, 'cr2')
        rect(cv, 0, 13, 32, 14, 'wp3')
        rect(cv, 0, 60, 32, 64, 'cr1')                                       # baranda
        rect(cv, 0, 60, 32, 61, 'cr0')
        rect(cv, 0, 63, 32, 64, 'cr3')
        rect(cv, 0, 64, 32, 88, 'mw1')                                       # zocalo de madera
        rect(cv, 3, 68, 29, 85, 'mw2')
        rect(cv, 4, 69, 28, 84, 'mw1')
        rect(cv, 3, 68, 29, 69, 'mw3')
        rect(cv, 3, 68, 4, 85, 'mw3')
        rect(cv, 4, 84, 29, 85, 'mw0')
        rect(cv, 28, 69, 29, 85, 'mw0')
    else:  # cocina
        rect(cv, 0, 8, 32, 52, 'tc1')
        rect(cv, 0, 8, 32, 10, 'tc3')
        for x in (0, 16):
            rect(cv, x + 2, 14, x + 4, 50, 'tc2')
        rect(cv, 0, 52, 32, 88, 'ks0')                                       # azulejos
        for j in range(4):
            for i in range(4):
                x0, y0 = i * 8, 52 + j * 9
                rect(cv, x0, y0 + 8, x0 + 8, y0 + 9, 'ks3')
                rect(cv, x0 + 7, y0, x0 + 8, y0 + 8, 'ks2')
                if (i + j) % 2:
                    rect(cv, x0, y0, x0 + 7, y0 + 8, 'ks1')
        rect(cv, 0, 51, 32, 52, 'tc3')
    rect(cv, 0, 88, 32, 96, 'mw3')                                           # rodapie
    rect(cv, 0, 88, 32, 89, 'mw2')
    rect(cv, 0, 95, 32, 96, 'mw4')
    return cv


# ---------------------------------------------------------------- remates de muros vistos desde arriba
CAP = 12


def remate(lados, piso=None, fin_arriba=False, frente=None):
    """lados: conjunto de 'izq' (remate en el borde izquierdo de la casilla), 'der', 'arriba', 'abajo'.
    frente: franja de la cara exterior del muro de abajo (y0, y1, x0, x1)."""
    cv = piso_madera(0) if piso == 'madera' else canvas()
    m = np.zeros((T, T), bool)
    if 'izq' in lados: m[:, :CAP] = True
    if 'der' in lados: m[:, T - CAP:] = True
    if 'arriba' in lados: m[:CAP, :] = True
    if 'abajo' in lados: m[T - CAP:, :] = True
    if 'barra_der' in lados: m[:, T - CAP:] = True      # muro a la derecha (muro izquierdo de la sala)
    cv.k[m] = KID['wc0']
    # bordes: oscuro donde termina el remate
    ys, xs = np.nonzero(m)
    for y, x in zip(ys, xs):
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            yy, xx = y + dy, x + dx
            if 0 <= yy < T and 0 <= xx < T and not m[yy, xx]:
                cv.k[y, x] = KID['wc2']
    if fin_arriba:
        cv.k[0][m[0]] = KID['wc2']
    # luz en el lado de arriba/izquierda del remate (un paso)
    inner = m.copy()
    for y, x in zip(ys, xs):
        if cv.k[y, x] == KID['wc0'] and (y == 0 or not m[y - 1, x]) and not fin_arriba:
            pass
    if frente:
        y0, y1, x0, x1 = frente
        rect(cv, x0, y0, x1, y1, 'wc1')
        rect(cv, x0, y1 - 1, x1, y1, 'wc3')
        rect(cv, x0, y0 + 4, x1, y0 + 5, 'wc2')
    return cv, m


def bloqueo_de(mask):
    s = ''
    for r in range(4):
        for c in range(4):
            s += '1' if mask[r * 8:r * 8 + 8, c * 8:c * 8 + 8].mean() >= 0.25 else '0'
    return s


tiles = []   # (nombre, Canvas 32x32, props)


def add(name, cv, **props):
    tiles.append((name, cv, props))


add('piso-madera-1', piso_madera(0), suelo='madera')
add('piso-madera-2', piso_madera(1), suelo='madera')
add('piso-cocina-1', piso_cocina(0), suelo='piedra')
add('piso-cocina-2', piso_cocina(1), suelo='piedra')
for kind in ('salon', 'cocina'):
    big = cara(kind)
    for r, part in enumerate(('arriba', 'medio', 'abajo')):
        cv = canvas(); cv.k[:] = big.k[r * 32:(r + 1) * 32]
        add(f'muro-{kind}-{part}', cv, bloqueo='1' * 16)
# remates: el muro izquierdo de la sala tiene el remate a la DERECHA de su casilla (pegado al piso)
cv, m = remate({'der'}); add('remate-izq', cv, bloqueo=bloqueo_de(m))
cv, m = remate({'der'}, fin_arriba=True); add('remate-izq-fin', cv, bloqueo=bloqueo_de(m))
cv, m = remate({'izq'}); add('remate-der', cv, bloqueo=bloqueo_de(m))
cv, m = remate({'izq'}, fin_arriba=True); add('remate-der-fin', cv, bloqueo=bloqueo_de(m))
# muro de abajo: remate arriba + cara exterior
cv, m = remate({'arriba'}, frente=(CAP, CAP + 10, 0, 32)); m2 = m.copy(); m2[CAP:CAP + 10] = True
add('remate-abajo', cv, bloqueo=bloqueo_de(m2))
# esquinas de abajo
cvl = canvas(); ml = np.zeros((T, T), bool); ml[:CAP, T - CAP:] = True
cvl.k[ml] = KID['wc0']; rect(cvl, T - CAP, 0, T, 1, 'wc2'); rect(cvl, T - CAP, 0, T - CAP + 1, CAP, 'wc2'); rect(cvl, T - CAP, CAP - 1, T, CAP, 'wc2')
rect(cvl, T - CAP, CAP, T, CAP + 10, 'wc1'); rect(cvl, T - CAP, CAP + 4, T, CAP + 5, 'wc2'); rect(cvl, T - CAP, CAP + 9, T, CAP + 10, 'wc3')
ml2 = ml.copy(); ml2[CAP:CAP + 10, T - CAP:] = True
add('esquina-abajo-izq', cvl, bloqueo=bloqueo_de(ml2))
cvr = canvas(); cvr.k[:] = cvl.k[:, ::-1]
add('esquina-abajo-der', cvr, bloqueo=bloqueo_de(ml2[:, ::-1]))
# entrada: remate de abajo que dobla hacia abajo (lado del vestibulo)
cv, m = remate({'arriba'}, frente=(CAP, CAP + 10, 0, T - CAP))
mv = np.zeros((T, T), bool); mv[:, T - CAP:] = True
cv.k[CAP:, T - CAP:] = KID['wc0']; rect(cv, T - CAP, CAP, T - CAP + 1, T, 'wc2'); rect(cv, T - 1, CAP - 1, T, T, 'wc2')
cv.k[CAP - 1, T - CAP + 1:T - 1] = KID['wc0']
m3 = m | mv; m3[CAP:CAP + 10, :T - CAP] = True
add('entrada-izq', cv, bloqueo=bloqueo_de(m3))
cvr = canvas(); cvr.k[:] = cv.k[:, ::-1]
add('entrada-der', cvr, bloqueo=bloqueo_de(m3[:, ::-1]))

COLS = 8
rows = (len(tiles) + COLS - 1) // COLS
sheet = Image.new('RGBA', (COLS * T, rows * T))
tsj_tiles = []
for i, (name, cv, props) in enumerate(tiles):
    sheet.paste(cv.img(), ((i % COLS) * T, (i // COLS) * T))
    pr = [{'name': 'nombre', 'type': 'string', 'value': name}]
    for k, v in props.items():
        pr.append({'name': k, 'type': 'string', 'value': v})
    tsj_tiles.append({'id': i, 'properties': pr})
sheet.save(os.path.join(OUT, 'interior.png'))
tsj = {'type': 'tileset', 'version': '1.10', 'tiledversion': '1.10.2', 'name': 'interior', 'tilewidth': T, 'tileheight': T,
       'tilecount': len(tiles), 'columns': COLS, 'margin': 0, 'spacing': 0, 'image': 'interior.png',
       'imagewidth': COLS * T, 'imageheight': rows * T, 'tiles': tsj_tiles}
json.dump(tsj, open(os.path.join(OUT, 'interior.tsj'), 'w'), indent=1)
json.dump({n: i for i, (n, _, _) in enumerate(tiles)}, open(os.path.join(HERE, 'casillas.json'), 'w'), indent=0)
print('interior.png:', len(tiles), 'casillas')
