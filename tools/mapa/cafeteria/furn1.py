"""Muebles del salon: mesas, asientos, alfombras."""
import numpy as np
from fx import *
from pt import grid


def scallop(cv, m, k_edge, step=4):
    """borde de encaje: festones (bultitos) en el borde de abajo de la mascara"""
    bot = rim(m, 0, 1)
    ys, xs = np.nonzero(bot)
    for y, x in zip(ys, xs):
        if (x // 2) % 2 == 0 and y + 1 < cv.h:
            cv.k[y + 1, x] = KID[k_edge]


def mesa_redonda(mantel=False):
    W, H = 64, 52
    cv = C(W, H)
    cx = W / 2
    # pie y base
    put(cv, E(cv, cx, H - 5, 13, 4), 'mw3')
    put(cv, E(cv, cx, H - 6, 12, 3.2), 'mw2')
    put(cv, R(cv, cx - 4, 24, cx + 4, H - 6), 'mw2')
    put(cv, R(cv, cx + 1, 24, cx + 4, H - 6), 'mw3')
    put(cv, R(cv, cx - 4, 24, cx - 2, H - 6), 'mw1')
    if not mantel:
        side = E(cv, cx, 19, 27, 13) | R(cv, cx - 27, 14, cx + 27, 19)
        put(cv, side & ~E(cv, cx, 14, 27, 13), 'mw2')
        put(cv, side & ~E(cv, cx, 14, 27, 13) & (grid(W, H)[1] > cx + 12), 'mw3')
        top = E(cv, cx, 14, 27, 13)
        lit(cv, top, 'mw1', 'mw0', 'mw2', n=2)
        put(cv, E(cv, cx, 14, 17, 8) & ~E(cv, cx, 14, 16, 7), 'mw2')       # aro tallado
        put(cv, E(cv, cx - 8, 9, 7, 2.5), 'mw0')                            # brillo
    else:
        skirt = E(cv, cx, 22, 30, 14) | R(cv, cx - 30, 14, cx + 30, 22)
        put(cv, skirt, 'cl1')
        put(cv, skirt & (grid(W, H)[1] > cx + 14), 'cl2')
        put(cv, rim(skirt, 0, 1), 'cl2')
        scallop(cv, skirt, 'cl1')
        top = E(cv, cx, 14, 30, 14)
        lit(cv, top, 'cl0', None, 'cl1', n=2)
        ring = E(cv, cx, 14, 18, 8.5) & ~E(cv, cx, 14, 16, 7)
        put(cv, ring, 'or1')
        put(cv, ring & (grid(W, H)[0] < 12), 'or0')
        put(cv, E(cv, cx, 14, 10, 4.5), 'cl1')                              # tapete de encaje al centro
        put(cv, E(cv, cx, 14, 9, 3.8), 'cl0')
    img = finish(cv)
    h = img.height
    return img, {'choque': [6, 6, img.width - 12, h - 6], 'orden_y': -(h - 8)}


def mesa_ovalada():
    """mesa larga vista desde arriba (para los reservados): ovalo con mantel largo que casi toca el suelo"""
    W, H = 46, 70
    cv = C(W, H)
    cx = W / 2
    put(cv, E(cv, cx, H - 4, 10, 3), 'mw3')
    put(cv, R(cv, cx - 3, 52, cx + 3, H - 4), 'mw2')
    skirt = E(cv, cx, 34, 20, 24) | R(cv, cx - 20, 26, cx + 20, 34)
    put(cv, skirt, 'cl1')
    put(cv, skirt & (grid(W, H)[1] > cx + 9), 'cl2')
    put(cv, rim(skirt, 0, 1), 'cl2')
    scallop(cv, skirt, 'cl1')
    top = E(cv, cx, 26, 20, 23)
    lit(cv, top, 'cl0', None, 'cl1', n=2)
    ring = E(cv, cx, 26, 13, 15) & ~E(cv, cx, 26, 11, 13)
    put(cv, ring, 'or1')
    put(cv, ring & (grid(W, H)[0] < 16), 'or0')
    put(cv, E(cv, cx, 26, 7, 8), 'cl1')
    put(cv, E(cv, cx, 26, 6, 7), 'cl0')
    img = finish(cv)
    return img, {'choque': [5, 6, img.width - 10, img.height - 6], 'orden_y': -(img.height - 8)}


def puf(color='k'):
    """taburete redondo acolchado (bajo: va en la capa del suelo, como los cojines)"""
    W, H = 30, 24
    cv = C(W, H)
    cx = W / 2
    r = [color + str(i) for i in range(6)]
    body = E(cv, cx, 15, 12, 6) | R(cv, cx - 12, 9, cx + 12, 15)
    put(cv, body, r[2])
    put(cv, body & (grid(W, H)[1] > cx + 5), r[3])
    put(cv, rim(body, 0, 1), r[4])
    put(cv, R(cv, cx - 12, 13, cx + 12, 14) & body, r[3])                 # costura
    top = E(cv, cx, 9, 12, 6)
    lit(cv, top, r[1], r[0], r[2])
    put(cv, E(cv, cx, 9, 2, 1.2), r[3])                                  # boton
    put(cv, E(cv, cx - 4, 7, 3, 1.2), r[0])
    # patitas de madera
    for x in (cx - 8, cx + 6):
        put(cv, R(cv, x, 19, x + 2, 22), 'mw3')
    img = finish(cv)
    return img, {'capa': 'suelo', 'sombra': True}


def sofa(W=104):
    """sofa rojo de frente (te sientas en el asiento: orden_y como la banca)"""
    H = 62
    cv = C(W + 2, H)
    x0, x1 = 1, W + 1
    # respaldo
    back = R(cv, x0 + 6, 4, x1 - 6, 30)
    put(cv, back, 'k2')
    put(cv, R(cv, x0 + 6, 4, x1 - 6, 8), 'k1')
    put(cv, R(cv, x0 + 6, 4, x1 - 6, 5), 'k0')
    n = 3
    seg = (x1 - x0 - 12) / n
    for i in range(1, n):
        xs = int(x0 + 6 + seg * i)
        put(cv, R(cv, xs, 6, xs + 1, 30), 'k3')
    for i in range(n):                                                    # capitone
        for j, yy in enumerate((13, 21)):
            xb = int(x0 + 6 + seg * (i + 0.5) + (j - 0.5) * 8)
            put(cv, R(cv, xb, yy, xb + 2, yy + 1), 'k3')
    # asiento
    seat = R(cv, x0 + 6, 30, x1 - 6, 42)
    put(cv, seat, 'k1')
    put(cv, R(cv, x0 + 6, 30, x1 - 6, 31), 'k3')
    for i in range(1, n):
        xs = int(x0 + 6 + seg * i)
        put(cv, R(cv, xs, 30, xs + 1, 42), 'k2')
    put(cv, R(cv, x0 + 6, 41, x1 - 6, 42), 'k0')
    front = R(cv, x0 + 6, 42, x1 - 6, 54)
    put(cv, front, 'k2')
    put(cv, R(cv, x0 + 6, 52, x1 - 6, 54), 'k3')
    # brazos
    for ax, k in ((x0, 'k1'), (x1 - 10, 'k2')):
        arm = R(cv, ax, 14, ax + 10, 54)
        put(cv, arm, k)
        put(cv, E(cv, ax + 5, 15, 5, 3.5), 'k0' if k == 'k1' else 'k1')
        put(cv, R(cv, ax, 50, ax + 10, 54), 'k3')
    # patas
    for fx_ in (x0 + 3, x1 - 6):
        put(cv, R(cv, fx_, 54, fx_ + 3, 58), 'mw3')
    img = finish(cv)
    return img, {'choque': [4, 4, img.width - 8, 26], 'orden_y': -30}


def sofa_lado(H=110):
    """sofa rojo de lado (mirando a la derecha), para ponerlo contra el muro izquierdo"""
    W = 44
    cv = C(W, H)
    # respaldo (canto) a la izquierda
    back = R(cv, 2, 2, 14, H - 6)
    put(cv, back, 'k2')
    put(cv, R(cv, 2, 2, 8, H - 6), 'k1')
    put(cv, R(cv, 2, 2, 14, 4), 'k0')
    # asiento (vista desde arriba, hacia la derecha)
    seat = R(cv, 14, 14, W - 4, H - 18)
    put(cv, seat, 'k1')
    put(cv, R(cv, 14, 14, 15, H - 18), 'k3')
    n = 3
    seg = (H - 32) / n
    for i in range(1, n):
        ys = int(14 + seg * i)
        put(cv, R(cv, 14, ys, W - 4, ys + 1), 'k2')
    put(cv, R(cv, W - 5, 14, W - 4, H - 18), 'k0')
    put(cv, R(cv, W - 4, 14, W - 1, H - 18), 'k2')                         # canto del cojin
    # brazos arriba y abajo
    for ay, front in ((2, False), (H - 22, True)):
        arm_top = R(cv, 2, ay, W - 1, ay + 10)
        put(cv, arm_top, 'k1')
        put(cv, R(cv, 2, ay, W - 1, ay + 2), 'k0')
        put(cv, R(cv, 2, ay + 10, W - 1, ay + 16), 'k2')
        put(cv, R(cv, 2, ay + 15, W - 1, ay + 16), 'k3')
    put(cv, R(cv, 2, H - 6, W - 1, H - 4), 'k3')
    for fy in (H - 4,):
        for fx_ in (4, W - 6):
            put(cv, R(cv, fx_, fy, fx_ + 3, fy + 3), 'mw3')
    img = finish(cv)
    return img, {'choque': [1, 2, 14, img.height - 4], 'orden_y': -(img.height - 18)}


def reservado(derecha=True):
    """banca alta de reservado vista de lado: respaldo alto y asiento (mira a la derecha)"""
    W, H = 34, 86
    cv = C(W, H)
    # respaldo alto (canto) con remate de madera
    put(cv, R(cv, 2, 2, 12, H - 8), 'k2')
    put(cv, R(cv, 2, 2, 7, H - 8), 'k1')
    put(cv, R(cv, 1, 0, 13, 4), 'mw1')
    put(cv, R(cv, 1, 0, 13, 1), 'mw0')
    for y in range(12, H - 14, 12):                                        # capitone
        put(cv, R(cv, 6, y, 8, y + 1), 'k3')
    # asiento
    put(cv, R(cv, 12, 26, W - 3, H - 18), 'k1')
    put(cv, R(cv, 12, 26, 13, H - 18), 'k3')
    put(cv, R(cv, W - 4, 26, W - 3, H - 18), 'k0')
    put(cv, R(cv, 12, H - 18, W - 3, H - 8), 'k2')                        # frente del asiento
    put(cv, R(cv, 12, H - 9, W - 3, H - 8), 'k3')
    # base de madera
    put(cv, R(cv, 1, H - 8, W - 2, H - 2), 'mw2')
    put(cv, R(cv, 1, H - 8, W - 2, H - 7), 'mw1')
    put(cv, R(cv, 1, H - 3, W - 2, H - 2), 'mw3')
    img = finish(cv)
    if not derecha:
        img = img.transpose(0)
    w = img.width
    ch = [0, 2, 14, img.height - 2] if derecha else [w - 14, 2, 14, img.height - 2]
    return img, {'choque': ch, 'orden_y': -(img.height - 28)}


def alfombra_peluda():
    W, H = 120, 64
    cv = C(W, H)
    m = E(cv, W / 2, H / 2, W / 2 - 3, H / 2 - 3, wob=0.03, seed=3, lobes=(9, 13, 17))
    put(cv, m, 'fz1')
    put(cv, E(cv, W / 2 - 6, H / 2 - 4, W / 2 - 14, H / 2 - 12), 'fz0')
    put(cv, rim(m, 0, 2) & m, 'fz2')
    # mechones: pequenas comas regulares
    ys, xs = grid(W, H)
    tuft = m & (((xs.astype(int) * 7 + ys.astype(int) * 13) % 23) == 0) & ~rim(m, 2, 2)
    put(cv, tuft, 'fz2')
    img = finish(cv)
    return img, {'capa': 'suelo', 'sombra': False}


def alfombra_roja(W=136, H=76):
    cv = C(W, H)
    m = R(cv, 1, 1, W - 1, H - 1)
    put(cv, m, 'k2')
    put(cv, R(cv, 5, 5, W - 5, H - 5), 'k1')
    put(cv, R(cv, 8, 8, W - 8, H - 8), 'k2')
    put(cv, R(cv, 9, 9, W - 9, H - 9), 'k1')
    # borde dorado
    for (a, b, c, d) in ((5, 5, W - 5, 6), (5, H - 6, W - 5, H - 5), (5, 5, 6, H - 5), (W - 6, 5, W - 5, H - 5)):
        put(cv, R(cv, a, b, c, d), 'or1')
    # rombo central
    ys, xs = grid(W, H)
    dia = (np.abs(xs - W / 2) / 34 + np.abs(ys - H / 2) / 18) <= 1
    put(cv, dia, 'k3')
    put(cv, (np.abs(xs - W / 2) / 30 + np.abs(ys - H / 2) / 15) <= 1, 'k0')
    put(cv, (np.abs(xs - W / 2) / 12 + np.abs(ys - H / 2) / 6) <= 1, 'or0')
    # flecos
    for x in range(3, W - 3, 3):
        put(cv, R(cv, x, 0, x + 1, 1), 'cl1')
        put(cv, R(cv, x, H - 1, x + 1, H), 'cl1')
    img = finish(cv, outline=False)
    return img, {'capa': 'suelo', 'sombra': False}


def tapete_entrada():
    W, H = 60, 28
    cv = C(W, H)
    put(cv, R(cv, 1, 1, W - 1, H - 1), 'k3')
    put(cv, R(cv, 3, 3, W - 3, H - 3), 'k2')
    for x in range(6, W - 6, 6):
        put(cv, R(cv, x, 6, x + 3, H - 6), 'k1')
    put(cv, R(cv, 3, H - 4, W - 3, H - 3), 'k4')
    img = finish(cv)
    return img, {'capa': 'suelo', 'sombra': False}


OBJS = {
    'mesa-redonda': lambda: mesa_redonda(False),
    'mesa-redonda-mantel': lambda: mesa_redonda(True),
    'mesa-ovalada': mesa_ovalada,
    'puf-rojo': lambda: puf('k'),
    'puf-verde': lambda: puf('e'),
    'sofa-rojo': sofa,
    'sofa-rojo-lado': sofa_lado,
    'reservado-der': lambda: reservado(True),
    'reservado-izq': lambda: reservado(False),
    'alfombra-peluda': alfombra_peluda,
    'alfombra-roja': alfombra_roja,
    'tapete-entrada': tapete_entrada,
}
