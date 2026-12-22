"""Sprites para comer y para /zzz.

python3 tools/comer/comida_mano.py            (desde la raíz del proyecto)

Escribe:
  assets/sprites/comida/<comida>.png, <comida>-1.png, <comida>-2.png   en la mano: entera, 1 y 2 mordiscos
  assets/sprites/comida/migajas-<comida>.png                         migajas que caen al terminar
  assets/sprites/comida/comida.json   tamaño y punto de agarre de cada comida, colores de migajas
  assets/sprites/comida/manos.json    centro de la mano que sostiene la comida en cada pose (80x80)
  assets/sprites/bocas/7-masticar-abierta.png, 8-masticar-cerrada.png
  assets/efectos/z-1.png, z-2.png     las "z" de dormir (chica y grande)

El arte de cada comida sale de tools/mapa/comida.py (el mismo del mapa), reducido a tamaño de mano.
"""
import json, os, sys
from collections import Counter
import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
sys.path.insert(0, os.path.join(ROOT, 'tools', 'mapa'))
from pt import Canvas, KID, KEYS, P, ellipse, selout, tidy  # noqa: E402
from comida import COMIDAS  # noqa: E402

SPR = os.path.join(ROOT, 'assets', 'sprites')
ESCALA = 1.0  # en la mano va el mismo modelo del mapa
# color de la pulpa que se ve al morder
PULPA = {'manzana': 'y0', 'naranja': 'x1', 'pera': 'y0', 'platano': 'y0', 'palta': 'l0',
         'sandia-tajada': 'k0', 'uvas': 'l0', 'arvejas': 'l0', 'zanahoria': 'x2', 'pan': 'x0',
         'pretzel': 'w0', 'pastel': 'y0', 'caramelo-palo': 'n0'}
ESCALAS = {}


def reducir(cv, f):
    if f == 1:
        return cv
    h, w = cv.k.shape
    H, W = max(3, round(h * f)), max(3, round(w * f))
    out = Canvas(W, H)
    for y in range(H):
        for x in range(W):
            y0 = int(y / f); y1 = max(y0 + 1, int((y + 1) / f))
            x0 = int(x / f); x1 = max(x0 + 1, int((x + 1) / f))
            blk = cv.k[y0:y1, x0:x1].ravel()
            cnt = Counter(int(v) for v in blk)
            lleno = sum(n for v, n in cnt.items() if v)
            if lleno * 2 < len(blk):
                continue
            out.k[y, x] = max((n, v) for v, n in cnt.items() if v)[1]
    tidy(out, passes=1)
    selout(out)
    return out


def morder(cv, n, pulpa):
    """n mordiscos desde arriba a la izquierda (el lado que queda contra la boca)."""
    c = Canvas(cv.w, cv.h); c.k = cv.k.copy()
    ys, xs = np.nonzero(c.k)
    w, h = xs.max() - xs.min() + 1, ys.max() - ys.min() + 1
    r = max(1.8, min(w, h) * 0.3)
    # el borde de la comida más cerca de la boca (izquierda, algo arriba)
    tx, ty = xs.min(), ys.min() + h * 0.35
    j = int(np.argmin((xs - tx) ** 2 + (ys - ty) ** 2))
    cx, cy = xs[j] + 0.5, ys[j] + 0.5
    c.boca = (float(cx), float(cy))
    for i in range(n):
        # el primero muerde el borde, el segundo entra más hacia adentro
        bx, by = cx - r * 0.25 + i * r * 0.95, cy - r * 0.1 + i * r * 0.35
        c.k[ellipse(c.w, c.h, bx, by, r, r)] = 0
    hueco = (cv.k > 0) & (c.k == 0)
    lleno = c.k > 0
    borde = np.zeros_like(lleno)
    borde[:, 1:] |= hueco[:, :-1]; borde[:, :-1] |= hueco[:, 1:]
    borde[1:, :] |= hueco[:-1, :]; borde[:-1, :] |= hueco[1:, :]
    c.k[lleno & borde] = KID[pulpa]
    # sin pedacitos sueltos
    from scipy import ndimage as ndi
    lab, n = ndi.label(c.k > 0)
    for i in range(1, n + 1):
        if (lab == i).sum() < 4:
            c.k[lab == i] = 0
    return c


def png(cv):
    return cv.img()


def hexk(k):
    return '#%02x%02x%02x' % tuple(int(v) for v in P[k][:3])


def migajas(cv, pulpa):
    cnt = Counter(int(v) for v in cv.k.ravel() if v)
    # el color del cuerpo de la comida (el más común que no sea contorno oscuro)
    cols = [KEYS[k - 1] for k, _ in cnt.most_common()]
    cuerpo = cols[0] if len(cols) < 2 else cols[0] if sum(int(v) for v in P[cols[0]][:3]) > 180 else cols[1]
    m = Canvas(7, 3)
    for (x, y, k) in ((0, 1, cuerpo), (2, 0, pulpa), (4, 2, cuerpo), (6, 1, pulpa)):
        m.k[y, x] = KID[k]
    return m, [hexk(cuerpo), hexk(pulpa)]


# ---------------------------------------------------------------- manos (puntos de agarre)
POSES = [('parado', 'stand'), ('sentarse-1', 'sitA'), ('sentarse-2', 'sitB'), ('sentarse-3', 'sit'),
         ('acostarse-1', 'kneel'), ('acostarse-2', 'lie'),
         ('comer-1', 'eat1'), ('comer-2', 'eat2'), ('sentarse-comer-1', 'sitEat1'),
         ('sentarse-comer-2', 'sitEat2'), ('acostarse-comer-1', 'lieEat1'), ('acostarse-comer-2', 'lieEat2'),
         ('patinar-1', 'skate1'), ('patinar-2', 'skate2'), ('lanzar-1', 'throw1'), ('lanzar-2', 'throw2'),
         ('sentarse-lanzar-1', 'sitThrow1'), ('sentarse-lanzar-2', 'sitThrow2'),
         ('acostarse-lanzar-1', 'lieThrow1'), ('acostarse-lanzar-2', 'lieThrow2'),
         ('saludar-1', 'wave1'), ('saludar-2', 'wave2'), ('sentarse-saludar-1', 'sitWave1'), ('sentarse-saludar-2', 'sitWave2'),
         ('acostarse-saludar-1', 'lieWave1'), ('acostarse-saludar-2', 'lieWave2')]


def manos():
    d = os.path.join(SPR, 'cuerpo', 'partes')
    walk = sorted((f for f in os.listdir(d) if f.startswith('caminar-')), key=lambda f: int(f[8:-4]))
    lista = POSES + [(f[:-4], 'walk%d' % (int(f[8:-4]) - 1)) for f in walk]
    out = {}
    for f, pose in lista:
        im = Image.open(os.path.join(d, f + '.png')).convert('RGBA')
        pts = [(x, y) for y in range(80) for x in range(80)
               if im.getpixel((x, y))[3] and im.getpixel((x, y))[:3] == (0, 255, 255)]
        if not pts:
            continue
        out[pose] = [round(sum(p[0] for p in pts) / len(pts) + 0.5, 1),
                     round(sum(p[1] for p in pts) / len(pts) + 0.5, 1)]
    return out


# centro de la boca en las poses de comer (la cabeza de sentado/acostado va 2 a la izquierda y 14 abajo)
BOCAS = {'eat1': [44.5, 34.5], 'eat2': [44.5, 34.5], 'sitEat1': [42.5, 48.5], 'sitEat2': [42.5, 48.5],
         'lieEat1': [42.5, 48.5], 'lieEat2': [42.5, 48.5]}


# ---------------------------------------------------------------- bocas y z
LINEA, LENGUA, DENTRO, CLARO = (176, 145, 153), (255, 175, 195), (122, 78, 96), (211, 187, 193)


def boca(pix):
    im = Image.new('RGBA', (80, 80))
    for (x, y), c in pix.items():
        im.putpixel((x, y), c + (255,))
    return im


BOCA_ABIERTA = {(44, 33): LINEA, (45, 33): LINEA, (43, 34): LINEA, (44, 34): DENTRO, (45, 34): LENGUA,
                (46, 34): LINEA, (44, 35): LINEA, (45, 35): LINEA}
BOCA_CERRADA = {(43, 34): LINEA, (44, 34): LINEA, (45, 34): LINEA, (46, 33): CLARO, (44, 35): CLARO}

Z_TRAZO, Z_BORDE = (100, 67, 93, 255), (242, 246, 253, 170)
Z = {1: ["####", "..#.", ".#..", "####"],
     2: ["#####", "...#.", "..#..", ".#...", "#####"]}


def zeta(n):
    rows = Z[n]
    h, w = len(rows) + 2, len(rows[0]) + 2
    im = Image.new('RGBA', (w, h))
    tr = {(x + 1, y + 1) for y, r in enumerate(rows) for x, c in enumerate(r) if c == '#'}
    for x, y in tr:
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                q = (x + dx, y + dy)
                if q not in tr and abs(dx) + abs(dy) == 1:
                    im.putpixel(q, Z_BORDE)
    for p in tr:
        im.putpixel(p, Z_TRAZO)
    return im


if __name__ == '__main__':
    dst = os.path.join(SPR, 'comida')
    os.makedirs(dst, exist_ok=True)
    info = {}
    for nombre, fn in COMIDAS.items():
        cv = reducir(fn(), ESCALAS.get(nombre, ESCALA))
        pul = PULPA[nombre]
        png(cv).save(os.path.join(dst, nombre + '.png'))
        for n in (1, 2):
            png(morder(cv, n, pul)).save(os.path.join(dst, f'{nombre}-{n}.png'))
        m, cols = migajas(cv, pul)
        png(m).save(os.path.join(dst, f'migajas-{nombre}.png'))
        # se sostiene por abajo a la derecha: ese punto va sobre el centro de la mano
        b = morder(cv, 0, pul).boca
        info[nombre] = {'w': cv.w, 'h': cv.h, 'agarre': [round(cv.w * 0.68, 1), round(cv.h * 0.8, 1)],
                        'boca': [round(b[0], 1), round(b[1], 1)], 'migajas': cols}
    json.dump(info, open(os.path.join(dst, 'comida.json'), 'w'), indent=1, ensure_ascii=False)
    json.dump({'mano': manos(), 'boca': BOCAS}, open(os.path.join(dst, 'manos.json'), 'w'), indent=1)
    boca(BOCA_ABIERTA).save(os.path.join(SPR, 'bocas', '7-masticar-abierta.png'))
    boca(BOCA_CERRADA).save(os.path.join(SPR, 'bocas', '8-masticar-cerrada.png'))
    ef = os.path.join(ROOT, 'assets', 'efectos')
    os.makedirs(ef, exist_ok=True)
    zeta(1).save(os.path.join(ef, 'z-1.png'))
    zeta(2).save(os.path.join(ef, 'z-2.png'))
    print('listo:', len(info), 'comidas')
