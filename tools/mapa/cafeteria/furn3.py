"""Cocina, arco y cosas chicas para mesas y mostradores."""
import numpy as np
from fx import *
from pt import grid
from furn2 import luces_colgando, maceta


def piedras(cv, m, ramp=('p0', 'p1', 'p2', 'p3'), bw=10, bh=6, seed=0):
    """bloques de piedra (aparejo) dentro de la mascara"""
    ys, xs = grid(cv.w, cv.h)
    yi, xi = ys.astype(int), xs.astype(int)
    row = yi // bh
    off = (row % 2) * (bw // 2)
    col = (xi + off) // bw
    put(cv, m, ramp[1])
    put(cv, m & ((col * 7 + row * 3 + seed) % 3 == 0), ramp[0])
    put(cv, m & ((yi % bh) == bh - 1), ramp[3])
    put(cv, m & (((xi + off) % bw) == bw - 1), ramp[3])
    put(cv, m & ((yi % bh) == 0) & (((xi + off) % bw) != bw - 1), ramp[0])


def horno():
    W, H = 86, 124
    cv = C(W, H)
    cx = W / 2
    # chimenea
    ch = R(cv, cx - 9, 2, cx + 9, 50)
    piedras(cv, ch, bw=8, bh=5)
    put(cv, R(cv, cx - 11, 0, cx + 11, 5), 'p0'); put(cv, R(cv, cx - 11, 4, cx + 11, 6), 'p3')
    # cupula
    dome = E(cv, cx, 64, 38, 30) & (grid(W, H)[0] < 70)
    piedras(cv, dome, bw=9, bh=5, seed=1)
    put(cv, rim(dome, -2, -2) & dome, 'p2')
    # base
    base = R(cv, 2, 70, W - 2, 118)
    piedras(cv, base, bw=11, bh=6, seed=2)
    put(cv, R(cv, 2, 70, W - 2, 73), 'p0')
    put(cv, R(cv, W - 6, 70, W - 2, 118), 'p2')
    # boca del horno con fuego
    mouth = E(cv, cx, 64, 17, 14) & (grid(W, H)[0] < 72)
    put(cv, mouth, 'p4')
    inner = E(cv, cx, 66, 14, 11) & (grid(W, H)[0] < 72)
    put(cv, inner, 'x5')
    fire = E(cv, cx, 70, 10, 6) & (grid(W, H)[0] < 72)
    put(cv, fire, 'x3')
    put(cv, E(cv, cx, 70, 6, 4) & (grid(W, H)[0] < 72), 'x2')
    put(cv, E(cv, cx - 1, 70, 3, 2.5) & (grid(W, H)[0] < 72), 'x1')
    put(cv, R(cv, cx - 18, 72, cx + 18, 74), 'p3')
    # leña bajo la boca
    for i, x in enumerate(range(int(cx - 20), int(cx + 20), 8)):
        put(cv, E(cv, x + 4, 84, 4, 4), 'b1')
        put(cv, E(cv, x + 4, 84, 2.2, 2.2), 't1')
        put(cv, E(cv, x + 4, 84, 1, 1), 't3')
    put(cv, R(cv, cx - 22, 78, cx + 22, 92) & ~R(cv, cx - 21, 79, cx + 21, 91), 'p3')
    img = finish(cv)
    return img, {'choque': [4, img.height - 52, img.width - 8, 52], 'luces': '0,-8,120,#ff9a4a,50'}


def cocina():
    W, H = 58, 60
    cv = C(W, H)
    box(cv, 1, W - 1, 4, 16, 36, top=('m2', 'm3'), front=('m3', 'm5'))
    for x in (16, 40):                                                     # hornillas
        put(cv, E(cv, x, 12, 9, 5), 'm4')
        put(cv, E(cv, x, 12, 6, 3.4), 'x4')
        put(cv, E(cv, x, 12, 6, 3.4) & ~E(cv, x, 12, 4.5, 2.4), 'x3')
        put(cv, E(cv, x, 11, 2, 1), 'm3')
    # puerta del horno
    put(cv, R(cv, 6, 26, W - 6, 50), 'm4')
    put(cv, R(cv, 10, 30, W - 10, 44), 'x5')
    put(cv, R(cv, 12, 33, W - 12, 41), 'x4')
    put(cv, R(cv, 14, 36, W - 14, 40), 'x3')                              # pan dorado adentro
    put(cv, R(cv, 10, 30, W - 10, 31), 'm2')
    put(cv, R(cv, 14, 23, W - 14, 25), 'm1')                              # manija
    for x in (8, W - 10):
        put(cv, R(cv, x, 54, x + 3, 58), 'm4')
    img = finish(cv)
    return img, {'choque': [2, 4, img.width - 4, img.height - 4], 'orden_y': -(img.height - 8), 'luces': '0,-20,60,#ff8a3a,20'}


def encimera(W=64, fregadero=False):
    H = 54
    cv = C(W, H)
    box(cv, 1, W - 1, 2, 16, 34, top=('cr0', 'cr1'), front=('mw2', 'mw4'))
    put(cv, R(cv, 0, 18, W, 21), 'mw1')
    put(cv, R(cv, 0, 20, W, 21), 'mw3')
    n = max(2, W // 28)
    pw = (W - 6) / n
    for i in range(n):
        a, b = int(4 + i * pw), int(4 + (i + 1) * pw) - 3
        put(cv, R(cv, a, 24, b, 46), 'mw3')
        put(cv, R(cv, a + 1, 25, b, 46), 'mw2')
        put(cv, R(cv, (a + b) // 2 - 2, 28, (a + b) // 2 + 3, 30), 'mw5')   # tirador
    put(cv, R(cv, 1, 48, W - 1, 52), 'mw4')
    if fregadero:
        sink = R(cv, W / 2 - 14, 6, W / 2 + 10, 16)
        put(cv, sink, 'm1')
        put(cv, R(cv, W / 2 - 12, 8, W / 2 + 8, 15), 'm2')
        put(cv, R(cv, W / 2 - 12, 8, W / 2 + 8, 10), 'm3')
        put(cv, R(cv, W / 2 - 10, 11, W / 2 + 6, 14), 'gl2')                # agua
        # bomba de agua
        put(cv, R(cv, W / 2 + 14, 0, W / 2 + 18, 14), 'm3')
        put(cv, R(cv, W / 2 + 6, 1, W / 2 + 16, 4), 'm3')
        put(cv, R(cv, W / 2 + 6, 1, W / 2 + 16, 2), 'm1')
        put(cv, R(cv, W / 2 + 6, 4, W / 2 + 8, 7), 'm3')
        put(cv, R(cv, W / 2 + 17, -1, W / 2 + 25, 2), 'm2')
    img = finish(cv)
    return img, {'choque': [2, 4, img.width - 4, img.height - 4], 'orden_y': -(img.height - 8)}


def mesa_cocina(W=150):
    H = 56
    cv = C(W, H)
    box(cv, 1, W - 1, 2, 22, 26, top=('mw0', 'mw1'), front=('mw2', 'mw4'))
    for x in range(8, W - 8, 18):                                          # vetas de la cubierta
        put(cv, R(cv, x, 6 + (x // 18) % 3 * 5, x + 10, 7 + (x // 18) % 3 * 5), 'mw2')
    n = max(3, W // 44)
    pw = (W - 8) / n
    for i in range(n):
        a, b = int(5 + i * pw), int(5 + (i + 1) * pw) - 4
        put(cv, R(cv, a, 28, b, 44), 'mw3')
        put(cv, R(cv, a + 1, 29, b, 44), 'mw2')
        put(cv, R(cv, (a + b) // 2 - 3, 33, (a + b) // 2 + 3, 35), 'mw5')
    for x in (3, W - 8):
        put(cv, R(cv, x, 50, x + 5, 55), 'mw3')
    # harina esparcida
    for (x, y, rx, ry) in ((W * 0.6, 12, 14, 4), (W * 0.75, 15, 8, 3)):
        put(cv, E(cv, x, y, rx, ry, wob=0.15, seed=int(x)), 'cl1')
    img = finish(cv)
    return img, {'choque': [2, 4, img.width - 4, img.height - 4], 'orden_y': -(img.height - 8)}


def alacena(W=100):
    H = 46
    cv = C(W, H)
    put(cv, R(cv, 1, 1, W - 1, 40), 'mw2')
    put(cv, R(cv, 1, 1, W - 1, 4), 'mw1')
    put(cv, R(cv, 1, 38, W - 1, 42), 'mw3')
    n = 4
    pw = (W - 4) / n
    for i in range(n):
        a, b = int(3 + i * pw), int(3 + (i + 1) * pw) - 2
        put(cv, R(cv, a, 6, b, 36), 'mw3')
        put(cv, R(cv, a + 1, 7, b, 36), 'mw2')
        put(cv, R(cv, a + 3, 9, b - 2, 33), 'mw3')
        hx_ = b - 5 if i % 2 == 0 else a + 4
        put(cv, R(cv, hx_, 18, hx_ + 1, 25), 'm5')
    # guirnalda arriba
    for x in range(2, W - 2):
        yy = 2 + int(2 * abs(np.sin((x - 2) / 25 * np.pi)))
        cv.k[yy:yy + 3, x] = KID['e2' if (x // 3) % 2 else 'e1']
    for x in (25, 50, 75):
        put(cv, E(cv, x, 4, 3, 2.5), 'k1'); put(cv, R(cv, x - 1, 5, x + 1, 11), 'k2')
    img = finish(cv)
    return img, {'capa': 'suelo', 'sombra': False, 'choque': None}


def utensilios():
    W, H = 34, 36
    cv = C(W, H)
    put(cv, R(cv, 1, 2, W - 1, 6), 'mw1'); put(cv, R(cv, 1, 5, W - 1, 6), 'mw3')
    # cucharon, espatula, batidor, cuchara
    for i, x in enumerate((6, 13, 20, 27)):
        put(cv, R(cv, x, 6, x + 2, 24), 'm1' if i % 2 else 'mw2')
        if i == 0:
            put(cv, E(cv, x + 1, 27, 4, 3.5), 'm1'); put(cv, E(cv, x + 1, 26, 2.5, 2), 'm3')
        elif i == 1:
            put(cv, R(cv, x - 2, 22, x + 4, 31), 'm1'); put(cv, R(cv, x - 1, 24, x + 3, 25), 'm3')
        elif i == 2:
            put(cv, E(cv, x + 1, 28, 3.5, 6) & ~E(cv, x + 1, 28, 2, 4.5), 'm0')
        else:
            put(cv, E(cv, x + 1, 27, 3, 4), 'mw1')
        put(cv, R(cv, x, 3, x + 2, 6), 'm4')
    img = finish(cv)
    return img, {'capa': 'suelo', 'sombra': False, 'choque': None}


def lena():
    W, H = 36, 30
    cv = C(W, H)
    for row, (y, xs) in enumerate(((22, (6, 14, 22, 30)), (15, (10, 18, 26)), (8, (14, 22)))):
        for x in xs:
            put(cv, E(cv, x, y, 4.2, 4.2), 'b1')
            put(cv, E(cv, x, y, 3, 3), 't1')
            put(cv, E(cv, x, y, 1.6, 1.6), 't2')
            cv.k[int(y), int(x)] = KID['t3']
    img = finish(cv)
    return img, {}


def saco_harina():
    W, H = 26, 30
    cv = C(W, H)
    body = E(cv, 13, 18, 10, 11) | R(cv, 4, 10, 22, 20)
    put(cv, body, 'cr1')
    put(cv, body & (grid(W, H)[1] > 16), 'cr2')
    put(cv, rim(body, -1, -1) & body, 'cr0')
    put(cv, R(cv, 8, 4, 18, 10), 'cr1')
    put(cv, R(cv, 7, 8, 19, 10), 'mw3')                                   # amarre
    put(cv, E(cv, 13, 4, 5, 2.5), 'cl0')                                  # harina asomando
    put(cv, R(cv, 9, 16, 17, 22), 'cr0')
    put(cv, R(cv, 12, 17, 14, 21), 'y3')                                  # espiga
    put(cv, R(cv, 10, 18, 16, 19), 'y3')
    img = finish(cv)
    return img, {}


def banquito():
    W, H = 22, 26
    cv = C(W, H)
    cx = W / 2
    for x in (4, 15):
        put(cv, R(cv, x, 8, x + 3, 24), 'mw2')
        put(cv, R(cv, x + 2, 8, x + 3, 24), 'mw3')
    put(cv, R(cv, 5, 17, 17, 19), 'mw3')
    cyl(cv, cx, 6, 9, 4, 3)
    img = finish(cv)
    return img, {'choque': [3, img.height - 6, img.width - 6, 6]}


def barril():
    W, H = 28, 36
    cv = C(W, H)
    cx = W / 2
    tm, bm = cyl(cv, cx, 6, 11, 4.5, 24, top=('t1', 't2'), body=('mw1', 'mw3'))
    for y in (11, 26):
        put(cv, bm & R(cv, 0, y, W, y + 2), 'm3')
    put(cv, E(cv, cx, 6, 11, 4.5) & ~E(cv, cx, 6, 9.5, 3.4), 'm2')
    img = finish(cv)
    return img, {'choque': [3, img.height - 10, img.width - 6, 10]}


def arco():
    W, H = 92, 104
    cv = C(W, H)
    ys, xs = grid(W, H)
    outer = (R(cv, 2, 30, W - 2, H) | E(cv, W / 2, 32, W / 2 - 2, 30))
    hole = R(cv, 16, 34, W - 16, H) | E(cv, W / 2, 34, W / 2 - 16, 24)
    m = outer & ~hole
    piedras(cv, m, ramp=('cr0', 'cr1', 'cr2', 'cr3'), bw=12, bh=8)
    put(cv, rim(m, -2, 0) & m & (xs > W / 2), 'cr2')
    # dovela clave
    put(cv, R(cv, W / 2 - 5, 2, W / 2 + 5, 12), 'cr0'); put(cv, R(cv, W / 2 - 5, 11, W / 2 + 5, 12), 'cr3')
    # rama con luces (como en las fotos de referencia)
    luces_colgando(cv, 6, W - 6, 6, sag=8, step=9)
    img = finish(cv)
    return img, {'choque': None, 'sombra': False}


# ---------------------------------------------------------------- cosas chicas
def taza():
    cv = C(14, 12)
    put(cv, E(cv, 6, 9, 6, 2.2), 'cl1')                                   # platillo
    put(cv, E(cv, 6, 9, 6, 2.2) & ~E(cv, 6, 8, 6, 2.2), 'cl2')
    put(cv, R(cv, 3, 3, 10, 8), 'cl0'); put(cv, R(cv, 8, 3, 10, 8), 'cl1')
    put(cv, E(cv, 6.5, 3, 3.5, 1.3), 'ch1')
    put(cv, R(cv, 10, 4, 12, 7) & ~R(cv, 10, 5, 11, 6), 'cl1')
    return finish(cv), {'choque': None, 'sombra': False}


def tetera():
    cv = C(20, 16)
    body = E(cv, 9, 9, 6, 5)
    lit(cv, body, 'cl1', 'cl0', 'cl2')
    put(cv, R(cv, 15, 6, 18, 8), 'cl1'); put(cv, R(cv, 17, 4, 19, 6), 'cl1')  # pico
    put(cv, R(cv, 1, 7, 3, 11) & ~R(cv, 2, 8, 3, 10), 'cl2')
    put(cv, E(cv, 9, 4, 3, 1.4), 'cl2'); put(cv, R(cv, 8, 2, 10, 4), 'bl1')
    put(cv, R(cv, 5, 9, 13, 10), 'bl1')
    return finish(cv), {'choque': None, 'sombra': False}


def cafetera():
    """maquina de espresso de metal con franja roja, dos tazas bajo los grupos"""
    cv = C(30, 30)
    box(cv, 2, 28, 4, 6, 18, top=('m0', 'm1'), front=('m1', 'm3'))
    put(cv, R(cv, 2, 10, 28, 13), 'k1')
    put(cv, R(cv, 2, 10, 28, 11), 'k0')
    put(cv, R(cv, 23, 10, 28, 28), 'm2')
    put(cv, R(cv, 2, 24, 28, 28), 'm3')
    put(cv, R(cv, 6, 15, 24, 17), 'm4')                                   # grupos
    put(cv, R(cv, 9, 17, 11, 19), 'm4'); put(cv, R(cv, 18, 17, 20, 19), 'm4')
    put(cv, R(cv, 8, 21, 12, 24), 'cl0'); put(cv, R(cv, 17, 21, 21, 24), 'cl0')
    put(cv, E(cv, 8, 7, 2, 1.3), 'm3'); put(cv, E(cv, 21, 7, 2, 1.3), 'm3')
    put(cv, R(cv, 25, 2, 27, 6), 'm2')                                    # vaporizador
    return finish(cv), {'choque': None}


def pastel_entero():
    cv = C(24, 24)
    put(cv, E(cv, 12, 21, 7, 2), 'cl2'); put(cv, R(cv, 11, 15, 13, 21), 'cl2')  # pedestal
    put(cv, E(cv, 12, 15, 10, 3), 'cl1')
    body = R(cv, 4, 6, 20, 14) | E(cv, 12, 14, 8, 2.5)
    put(cv, body, 'pk1'); put(cv, body & (grid(24, 24)[1] > 16), 'pk2')
    put(cv, R(cv, 4, 9, 20, 10), 'cl0')
    top = E(cv, 12, 6, 8, 2.5)
    put(cv, top, 'cl0')
    for x in (7, 12, 17):
        put(cv, E(cv, x, 5, 1.4, 1.4), 'k1')
    return finish(cv), {'choque': None}


def cupcakes():
    cv = C(24, 14)
    put(cv, E(cv, 12, 11, 11, 2.5), 'cl1')
    for i, (x, k) in enumerate(((5, 'pk1'), (12, 'ch0'), (19, 'l0'))):
        put(cv, R(cv, x - 3, 6, x + 3, 11), 'or1'); put(cv, R(cv, x + 1, 6, x + 3, 11), 'or2')
        put(cv, E(cv, x, 5, 4, 3), k)
        cv.k[2, x] = KID['k1']
    return finish(cv), {'choque': None, 'sombra': False}


def cesta_pan():
    cv = C(30, 20)
    basket = E(cv, 15, 13, 13, 5) | R(cv, 2, 10, 28, 14)
    put(cv, basket, 'y3'); put(cv, basket & (grid(30, 20)[0] > 13), 'y4')
    for x in range(3, 28, 3):
        put(cv, R(cv, x, 11, x + 1, 17) & basket, 'y2')
    for (x, y) in ((8, 7), (15, 5), (22, 7)):                              # croissants
        put(cv, E(cv, x, y, 5.5, 3), 'y1'); put(cv, E(cv, x, y - 1, 3.5, 1.5), 'y0')
        put(cv, R(cv, x - 1, y - 2, x, y + 2), 'y2'); put(cv, R(cv, x + 2, y - 2, x + 3, y + 2), 'y2')
    return finish(cv), {'choque': None}


def galletas():
    cv = C(22, 10)
    put(cv, E(cv, 11, 6, 10, 3), 'cl1'); put(cv, E(cv, 11, 5, 9, 2.4), 'cl0')
    for (x, y) in ((6, 4), (11, 5), (16, 4), (9, 3), (13, 3)):
        put(cv, E(cv, x, y, 2.6, 1.6), 'y2'); cv.k[y, x] = KID['ch1']
    return finish(cv), {'choque': None, 'sombra': False}


def molinillo():
    cv = C(14, 20)
    put(cv, R(cv, 2, 9, 12, 18), 'mw2'); put(cv, R(cv, 9, 9, 12, 18), 'mw3')
    put(cv, R(cv, 4, 5, 10, 9), 'm2'); put(cv, R(cv, 6, 1, 8, 5), 'm2')
    put(cv, R(cv, 7, 1, 13, 2), 'm2'); put(cv, R(cv, 11, 0, 13, 3), 'mw1')
    put(cv, R(cv, 6, 13, 8, 14), 'y1')
    return finish(cv), {'choque': None}


OBJS = {
    'horno-piedra': horno, 'cocina-hornillas': cocina,
    'encimera': lambda: encimera(64, False), 'fregadero': lambda: encimera(64, True),
    'mesa-cocina': mesa_cocina, 'alacena': alacena, 'utensilios': utensilios,
    'lena': lena, 'saco-harina': saco_harina, 'banquito': banquito, 'barril': barril, 'arco-piedra': arco,
    'taza-cafe': taza, 'tetera': tetera, 'cafetera': cafetera, 'pastel-entero': pastel_entero,
    'cupcakes': cupcakes, 'cesta-pan': cesta_pan, 'galletas': galletas, 'molinillo': molinillo,
}
