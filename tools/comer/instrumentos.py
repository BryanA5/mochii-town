"""Poses e instrumentos para tocar: trompeta, violin, flauta y piano (como tocar.py hace la guitarra).
python tools/comer/instrumentos.py assets/sprites
Por cada instrumento escribe cuerpo/<nombre>-1/2, sentarse-<nombre>-1/2, acostarse-<nombre>-1/2 (+ partes) y
<nombre>/<pose>.png: el instrumento en 80x80, con hueco donde van los brazos (los brazos quedan delante).
  trompeta: las dos manos en los pistones frente al pecho, la campana mirando al frente. -2: pistones apretados.
  violin:   apoyado en el hombro (derecha de la imagen), la mano chica en el mastil, la grande lleva el arco.
            -1 arco a un lado, -2 arco al otro (al alternar se ve el vaiven).
  flauta:   traversa, de la boca hacia la izquierda de la imagen; la mano chica cerca de la boca, la grande al
            final. -2: los dedos se mueven (las manos se corren un pixel).
  piano:    teclado chico de llevar, sostenido frente a la panza con las teclas arriba (vista 3/4).
            -1 aprieta la mano grande, -2 la chica."""
import math, os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import tocar
from brazo import SHIFT, N4, save

G = (('g', {40: (34, 37), 41: (33, 37), 42: (33, 37), 43: (33, 37)}),)       # brazo grande, de hombro a codo
ARMS = {
    'trompeta': {
        1: ([('A', {40: (46, 49), 41: (47, 50), 42: (47, 50), 43: (47, 50)}), ('F', {44: (47, 50)}),
             ('H', {44: (45, 47), 45: (45, 48), 46: (45, 47)})],
            list(G) + [('f', {44: (34, 37), 45: (36, 39)}), ('y', {44: (40, 42), 45: (39, 42), 46: (40, 42)})]),
        2: ([('A', {40: (46, 49), 41: (47, 50), 42: (47, 50), 43: (47, 50)}), ('F', {44: (47, 50), 45: (47, 49)}),
             ('H', {45: (45, 47), 46: (45, 48), 47: (45, 47)})],
            list(G) + [('f', {44: (34, 37), 45: (36, 39)}), ('y', {45: (40, 42), 46: (39, 42), 47: (40, 42)})]),
    },
    'violin': {
        1: ([('A', {40: (46, 49), 41: (47, 51), 42: (49, 53)}), ('F', {41: (53, 56), 42: (53, 57)}),
             ('H', {39: (58, 60), 40: (57, 60), 41: (58, 60)})],
            list(G) + [('f', {44: (34, 37), 45: (35, 38), 46: (37, 39)}), ('y', {46: (40, 42), 47: (39, 42), 48: (40, 42)})]),
        2: ([('A', {40: (46, 49), 41: (47, 51), 42: (49, 53)}), ('F', {41: (53, 56), 42: (53, 57)}),
             ('H', {39: (58, 60), 40: (57, 60), 41: (58, 60)})],
            list(G) + [('f', {44: (34, 37), 43: (36, 39), 42: (38, 40)}), ('y', {41: (41, 43), 42: (41, 44), 43: (41, 43)})]),
    },
    'flauta': {
        1: ([('A', {40: (46, 49), 41: (46, 50), 42: (46, 50), 43: (45, 49)}),
             ('F', {38: (37, 40), 39: (38, 41), 40: (39, 43), 41: (41, 45), 42: (43, 47), 43: (44, 47)}),
             ('H', {36: (35, 38), 37: (34, 38), 38: (35, 38)})],
            [('g', {40: (33, 37), 41: (31, 36), 42: (30, 35), 43: (29, 33)}),
             ('f', {38: (24, 27), 39: (24, 27), 40: (24, 28), 41: (25, 29), 42: (26, 30), 43: (27, 30), 44: (27, 31)}),
             ('y', {36: (23, 26), 37: (22, 26), 38: (23, 26)})]),
        2: ([('A', {40: (46, 49), 41: (46, 50), 42: (46, 50), 43: (45, 49)}),
             ('F', {38: (36, 39), 39: (37, 40), 40: (39, 42), 41: (40, 44), 42: (42, 46), 43: (44, 47)}),
             ('H', {36: (34, 37), 37: (33, 37), 38: (34, 37)})],
            [('g', {40: (33, 37), 41: (31, 36), 42: (30, 35), 43: (29, 33)}),
             ('f', {38: (25, 28), 39: (25, 28), 40: (25, 28), 41: (25, 29), 42: (26, 30), 43: (27, 30), 44: (27, 31)}),
             ('y', {36: (24, 27), 37: (23, 27), 38: (24, 27)})]),
    },
    'piano': {
        1: ([('A', {40: (46, 49), 41: (47, 50), 42: (47, 50)}), ('F', {43: (47, 50), 44: (47, 50)}),
             ('H', {44: (46, 49), 45: (46, 50), 46: (47, 49)})],
            [('g', {40: (34, 37), 41: (33, 37), 42: (32, 36)}), ('f', {43: (31, 35), 44: (31, 35), 45: (31, 34)}),
             ('y', {45: (31, 34), 46: (30, 34), 47: (31, 33)})]),
        2: ([('A', {40: (46, 49), 41: (47, 50), 42: (47, 50)}), ('F', {43: (47, 50), 44: (47, 50), 45: (47, 50)}),
             ('H', {45: (46, 49), 46: (46, 50), 47: (47, 49)})],
            [('g', {40: (34, 37), 41: (33, 37), 42: (32, 36)}), ('f', {43: (31, 35), 44: (31, 35)}),
             ('y', {44: (31, 34), 45: (30, 34), 46: (31, 33)})]),
    },
}
COL = {'o0': (255, 236, 150), 'o1': (240, 196, 70), 'o2': (204, 148, 44), 'o3': (150, 98, 40), 'o4': (98, 60, 40),
       'v0': (214, 120, 70), 'v1': (176, 82, 48), 'v2': (132, 56, 40), 'v3': (82, 36, 36),
       'n0': (60, 40, 46), 'n1': (36, 24, 32), 'w0': (246, 240, 226), 'w1': (200, 190, 176), 'b0': (120, 80, 56),
       's0': (246, 250, 255), 's1': (196, 206, 224), 's2': (140, 150, 178), 's3': (92, 96, 130), 's4': (60, 58, 92),
       'r0': (240, 110, 96), 'r1': (206, 62, 64), 'r2': (150, 36, 56), 'r3': (96, 24, 48), 'k0': (250, 246, 236),
       'k1': (206, 196, 190), 'k2': (40, 30, 44), 'g0': (255, 214, 110)}
OUTL = {'o': 'o4', 'v': 'v3', 'n': 'v3', 's': 's4', 'r': 'r3', 'k': 'r3', 'g': 'r3'}
S = 4


def grid():
    ys, xs = np.mgrid[0:80 * S, 0:80 * S] / S + 0.5 / S
    return xs, ys


def seg(xs, ys, a, b, r):
    (x0, y0), (x1, y1) = a, b
    dx, dy = x1 - x0, y1 - y0
    t = np.clip(((xs - x0) * dx + (ys - y0) * dy) / (dx * dx + dy * dy), 0, 1)
    return (xs - x0 - t * dx) ** 2 + (ys - y0 - t * dy) ** 2 <= r * r


def trompeta(dx, dy, step):
    xs, ys = grid(); xs = xs - dx; ys = ys - dy
    key = np.full(xs.shape, '', object)
    key[seg(xs, ys, (44, 35.5), (44, 41), 0.7)] = 'o2'                     # tubo de la boquilla
    loop = seg(xs, ys, (41.5, 42), (41.5, 47), 0.8) | seg(xs, ys, (41.5, 47), (44, 48.5), 0.8)
    key[loop] = 'o1'
    key[seg(xs, ys, (46, 46), (49.5, 48.5), 1.1)] = 'o1'                     # hacia la campana
    valves = (np.abs(xs - 44.5) <= 2.4) & (ys >= 41.5) & (ys <= 46)
    key[valves] = 'o1'; key[valves & (xs > 45.6)] = 'o2'
    press = 1.0 if step == 2 else 0
    for vx in (43.0, 44.5, 46.0):
        key[(np.abs(xs - vx) <= 0.45) & (ys >= 39.8 + press) & (ys < 41.5)] = 'o0'
    bell = ((xs - 50.5) ** 2 + (ys - 49.5) ** 2) <= 4.6 ** 2
    key[bell] = 'o1'
    key[bell & (((xs - 50.5) ** 2 + (ys - 49.5) ** 2) <= 3.4 ** 2)] = 'o3'
    key[bell & (((xs - 50.5) ** 2 + (ys - 49.5) ** 2) <= 2.0 ** 2)] = 'o4'
    key[bell & (xs < 48.5) & (ys < 48) & (((xs - 50.5) ** 2 + (ys - 49.5) ** 2) > 3.4 ** 2)] = 'o0'
    return key


def violin(dx, dy, step):
    xs, ys = grid(); xs = xs - dx; ys = ys - dy
    key = np.full(xs.shape, '', object)
    cx, cy = 49.0, 39.5                       # centro de la caja, eje hacia el clavijero
    ux, uy = 0.97, 0.24
    u = (xs - cx) * ux + (ys - cy) * uy; v = -(xs - cx) * uy + (ys - cy) * ux
    lower = ((u + 2.2) / 3.6) ** 2 + (v / 3.6) ** 2 <= 1
    upper = ((u - 2.6) / 3.0) ** 2 + (v / 3.0) ** 2 <= 1
    waist = (u > -2.2) & (u < 2.6) & (np.abs(v) < 2.6)
    body = lower | upper | waist
    key[body] = 'v1'; key[body & (v < -1.6)] = 'v0'; key[body & (v > 2.2)] = 'v2'
    for s in (-1, 1):                                                       # efes
        key[body & (np.abs(v - 1.4 * s) < 0.35) & (np.abs(u + 0.2) < 1.3)] = 'v3'
    key[(np.abs(u + 0.4) < 0.45) & (np.abs(v) < 1.6)] = 'w1'                # puente
    key[(u > 5) & (u < 11.5) & (np.abs(v) < 0.75)] = 'n0'                    # diapason/mastil
    key[((u - 12.2) ** 2 + v ** 2) <= 1.1 ** 2] = 'v2'                       # voluta
    key[(u > -1.0) & (u < 11.5) & (np.abs(v) < 0.2)] = 'w1'                 # cuerdas
    key[((u + 5.2) / 1.4) ** 2 + (v / 1.4) ** 2 <= 1] = 'n1'                 # barbada
    # arco: de la mano grande hacia arriba a la derecha
    hx, hy = (41.0, 47.0) if step == 1 else (42.5, 42.0)
    a = (hx - 4.5, hy + 4.5); b = (hx + 14.5, hy - 14.5)
    key[seg(xs, ys, a, b, 0.45)] = 'b0'
    key[seg(xs, ys, (a[0] + 0.9, a[1] + 0.2), (b[0] + 0.9, b[1] + 0.2), 0.3)] = 'w0'   # cerdas
    return key


def flauta(dx, dy, step):
    xs, ys = grid(); xs = xs - dx; ys = ys - dy
    key = np.full(xs.shape, '', object)
    yl = lambda x: 35.2 + (46.0 - x) * 0.07                                  # eje del tubo
    a, b = (46.5, yl(46.5)), (16.5, yl(16.5))
    tube = seg(xs, ys, a, b, 0.95)
    key[tube] = 's1'
    key[tube & (ys < 35.2 + (46.0 - xs) * 0.07 - 0.25)] = 's0'               # brillo arriba
    key[tube & (ys > 35.2 + (46.0 - xs) * 0.07 + 0.45)] = 's2'
    for kx in (20.5, 23.0, 26.5, 29.0, 31.5):                                 # llaves
        key[((xs - kx) ** 2 + (ys - yl(kx) + 0.1) ** 2) <= 0.55 ** 2] = 's3'
    key[((xs - 41.0) / 0.8) ** 2 + ((ys - yl(41.0) + 0.1) / 0.5) ** 2 <= 1] = 's3'   # placa de la boca
    key[(np.abs(xs - 38.0) < 0.5) & tube] = 's3'                              # union cabeza-cuerpo
    key[(np.abs(xs - 17.2) < 0.6) & tube] = 's2'
    return key


def piano(dx, dy, step):
    xs, ys = grid(); xs = xs - dx; ys = ys - dy
    key = np.full(xs.shape, '', object)
    x0, x1 = 25.0, 56.0
    top0, keys0, keys1, bot = 43.8, 44.8, 47.4, 50.6
    inx = (xs >= x0) & (xs < x1)
    key[inx & (ys >= top0) & (ys < keys0)] = 'r1'                             # borde de atras (cara de arriba)
    key[inx & (ys >= top0) & (ys < top0 + 0.5)] = 'r0'
    kx = (xs >= x0 + 1) & (xs < x1 - 1)
    kb = kx & (ys >= keys0) & (ys < keys1)
    key[kb] = 'k0'
    col = np.floor(xs - x0 - 1).astype(int)
    key[kb & (col % 2 == 1) & (ys > keys0 + 0.6)] = 'k1'                      # rayas entre blancas
    blk = np.isin(np.floor((xs - x0 - 1) / 2).astype(int) % 7, (0, 1, 3, 4, 5)) & (((xs - x0 - 1) % 2) > 1.0)
    key[kb & blk & (ys < keys0 + 1.6)] = 'k2'                                 # negras
    key[inx & ~kx & (ys >= keys0) & (ys < keys1)] = 'r1'
    fr = inx & (ys >= keys1) & (ys < bot)
    key[fr] = 'r2'                                                             # cara de frente
    key[fr & (ys < keys1 + 0.6)] = 'r1'
    key[fr & (ys > bot - 0.9)] = 'r3'
    for i, cx in enumerate((28.0, 30.5)):                                     # perillas y parlante
        key[((xs - cx) ** 2 + (ys - 49.0) ** 2) <= 0.6 ** 2] = 'g0'
    for cx in np.arange(48.0, 54.0, 1.6):
        key[((xs - cx) ** 2 + (ys - 49.0) ** 2) <= 0.4 ** 2] = 'r3'
    return key


def render(key, mask_arms):
    out = {}
    for y in range(80):
        for x in range(80):
            blk = [b for b in key[y * S:(y + 1) * S, x * S:(x + 1) * S].ravel() if b]
            if len(blk) * 3 < S * S:
                continue
            vals, cnt = np.unique(blk, return_counts=True)
            thin = [k for k in ('b0', 'w0', 'w1', 'o0', 's3', 'k2', 'g0') if k in vals]
            out[(x, y)] = thin[0] if thin and len(blk) * 2 < S * S * 1.6 and dict(zip(vals, cnt))[thin[0]] >= 3 else vals[np.argmax(cnt)]
    img = Image.new('RGBA', (80, 80))
    for (x, y), k in out.items():
        img.putpixel((x, y), COL[k] + (255,))
    ring = {(x + a, y + b) for (x, y) in out for a, b in N4} - set(out)
    for (x, y) in ring:
        if 0 <= x < 80 and 0 <= y < 80:
            inner = [out[(x - a, y - b)] for a, b in N4 if (x - a, y - b) in out]
            if all(k in ('b0', 'w0', 'w1') for k in inner):
                continue                                                      # el arco va sin contorno (es fino)
            img.putpixel((x, y), COL[OUTL.get(inner[0][0], 'v3') if inner else 'v3'] + (255,))
    for p in mask_arms:
        img.putpixel(p, (0, 0, 0, 0))
    return img


DRAW = {'trompeta': trompeta, 'violin': violin, 'flauta': flauta, 'piano': piano}
OUT = {'parado': '', 'sentarse-3': 'sentarse-', 'acostarse-2': 'acostarse-'}

if __name__ == '__main__':
    sprites = sys.argv[1]
    solo = [a for a in sys.argv[2:] if a in ARMS]                            # p.ej. ... assets/sprites flauta piano
    for inst, arms in ARMS.items():
        if solo and inst not in solo:
            continue
        os.makedirs(os.path.join(sprites, inst), exist_ok=True)
        for step in (1, 2):
            tocar.BRAZO_CHICO = {step: arms[step][0]}
            tocar.BRAZO_GRANDE = {step: arms[step][1]}
            for base, pre in OUT.items():
                name = f'{pre}{inst}-{step}'
                pix, parts, _ = tocar.build(sprites, base, step)
                save(pix, parts, os.path.join(sprites, 'cuerpo', name + '.png'), os.path.join(sprites, 'cuerpo', 'partes', name + '.png'))
                m = {(x, y) for y in range(80) for x in range(80) if parts[y][x] in 'AHFgfy'}
                render(DRAW[inst](*SHIFT[base], step), m).save(os.path.join(sprites, inst, name + '.png'))
                print(name)
