"""Mostrador, vitrinas, estantes y decoracion de pared/mesa de la cafeteria (version 2)."""
import numpy as np
from mueble import Art, ramp, top_face, front_face, panel, drawer, legs, lights

CHALK3 = {  # 3x5 para tiza
    'M': ['101', '111', '111', '101', '101'], 'E': ['111', '100', '110', '100', '111'],
    'N': ['101', '111', '111', '111', '101'], 'U': ['101', '101', '101', '101', '111'],
    'C': ['111', '100', '100', '100', '111'], 'A': ['010', '101', '111', '101', '101'],
    'F': ['111', '100', '110', '100', '100'], ' ': ['0', '0', '0', '0', '0'],
}


def chalk(a, s, x, y, mat='tiza', lvl=1):
    for c in s:
        g = CHALK3[c]
        a.fill(a.pix([(x + i, y + j) for j, r in enumerate(g) for i, v in enumerate(r) if v == '1']), mat, lvl)
        x += len(g[0]) + 1


# ------------------------------------------------------------------ piezas chicas reutilizables
def cake_slice(a, x, y, flav='rosa'):
    """porcion de torta 7x6 vista en 3/4: tapa crema, capas, cereza"""
    a.fill(a.rect(x, y + 2, x + 7, y + 6), flav, 2)
    a.fill(a.rect(x, y + 3, x + 7, y + 4), 'crema', 1)
    a.setl(a.rect(x + 5, y + 2, x + 7, y + 6), 3)
    a.fill(a.rect(x, y, x + 7, y + 2), 'blanco', 1)
    a.setl(a.rect(x, y + 1, x + 7, y + 2), 2)
    a.fill(a.pix([(x + 3, y - 1)]), 'rojo', 1)


def whole_cake(a, cx, yb, w=12, flav='chocolate', top='blanco'):
    h = 7
    body = a.rect(cx - w // 2, yb - h, cx + w // 2, yb)
    a.fill(body, flav, 2)
    a.setl(body & (a.xs >= cx + w // 2 - 3), 3)
    t = a.ell(cx, yb - h, w / 2, 2)
    a.fill(t, top, 1)
    for i, dx in enumerate(range(-w // 2 + 1, w // 2, 2)):                    # chorreado
        a.fill(a.rect(cx + dx, yb - h, cx + dx + 1, yb - h + 2 + (i % 2) * 2), top, 2)
    for dx in (-3, 0, 3):
        a.fill(a.pix([(cx + dx, yb - h - 1)]), 'rojo', 1)


def jar(a, x, yb, w=7, h=10, fill_mat='chocolate', lid='rojo'):
    body = a.rrect(x, yb - h, x + w, yb, 1)
    a.fill(body, 'vidrio', 2)
    a.fill(body & (a.ys >= yb - h + 3), fill_mat, 2)
    a.setl(body & (a.ys >= yb - h + 3) & (a.xs == x + w - 2), 3)
    a.fill(body & (a.xs == x + 1) & (a.ys < yb - 1), 'vidrio', 0)              # reflejo
    a.fill(a.rect(x, yb - h - 2, x + w, yb - h), lid, 2)
    a.setl(a.rect(x, yb - h - 2, x + w, yb - h - 1), 1)


def mug(a, x, yb, mat='blanco'):
    b = a.rect(x, yb - 5, x + 5, yb)
    a.fill(b, mat, 1); a.setl(b & (a.xs == x + 4), 2)
    a.fill(a.pix([(x + 5, yb - 4), (x + 6, yb - 3), (x + 5, yb - 2)]), mat, 2)
    a.fill(a.rect(x + 1, yb - 5, x + 4, yb - 4), 'chocolate', 3)


def plant(a, cx, yb, r=5):
    pot = a.rect(cx - 3, yb - 5, cx + 3, yb)
    a.fill(pot, 'cobre', 2); a.setl(pot & (a.xs == cx + 2), 3)
    a.fill(a.rect(cx - 4, yb - 6, cx + 4, yb - 4), 'cobre', 1)
    rs = np.random.RandomState(cx)
    for k in range(7):
        ang = -np.pi / 2 + rs.uniform(-1.3, 1.3)
        ex, ey = cx + np.cos(ang) * r, yb - 6 + np.sin(ang) * r
        a.fill(a.ell(ex, ey, 2.2, 1.5), 'hoja', 2 if k % 2 else 1)


def flame(a, cx, y, frame=0, big=False):
    if big:
        return
    a.fill(a.pix([(cx, y), (cx, y + 1)]), 'fuego', 0)
    a.fill(a.pix([(cx, y + 2)]), 'naranja', 1)
    if frame % 2:
        a.fill(a.pix([(cx + 1, y + 1)]), 'fuego', 1)


# ------------------------------------------------------------------ mostrador y vitrina
def mostrador():
    W, Hh = 168, 60
    a = Art(W, Hh)
    topd = 12
    t = a.rect(0, 0, W, topd)
    top_face(a, t, 'roble', seed=11, planks=[4, 8])
    a.setl(a.rect(0, topd - 1, W, topd), 0)                                    # canto con brillo
    fr = a.rect(1, topd, W - 1, Hh)
    front_face(a, fr, 'roble', seed=12, lvl=2, grain=True)
    a.setl(a.rect(1, topd, W - 1, topd + 2), 3)                                # sombra bajo el canto
    # paneles
    n = 4
    pw = (W - 2 - 10) // n
    for i in range(n):
        x0 = 6 + i * (pw + 0) + 2
        panel(a, x0, topd + 10, x0 + pw - 4, Hh - 9, lvl=2)
        panel(a, x0 + 4, topd + 14, x0 + pw - 8, Hh - 13, lvl=1)
        a.grain(a.rect(x0 + 5, topd + 15, x0 + pw - 9, Hh - 14), seed=40 + i, horiz=False, dens=0.25, knots=False)
    a.setl(a.rect(1, Hh - 5, W - 1, Hh), 3)                                    # zocalo
    a.setl(a.rect(1, Hh - 5, W - 1, Hh - 4), 1)
    lights(a, 2, W - 2, topd + 2, seed=1, sag=3)
    img = a.img()
    return img, {'choque': [2, 4, img.width - 4, img.height - 4], 'orden_y': -(img.height - 8)}


def vitrina_pasteles():
    W, Hh = 100, 66
    a = Art(W, Hh)
    # mueble de abajo
    base = a.rect(0, 40, W, Hh)
    front_face(a, base, 'roble', seed=4, lvl=3, grain=True)
    a.setl(a.rect(0, 40, W, 42), 4)
    for x0 in (4, 52):
        panel(a, x0, 45, x0 + 44, Hh - 6, lvl=2)
    a.setl(a.rect(0, Hh - 3, W, Hh), 4)
    # caja de vidrio: tapa (cara de arriba) y frente
    gtop = a.rect(1, 0, W - 1, 7)
    a.fill(gtop, 'vidrio', 1)
    a.setl(a.rect(1, 0, W - 1, 1), 2)
    gfr = a.rect(1, 7, W - 1, 40)
    a.fill(gfr, 'vidrio', 2)
    a.setl(a.rect(1, 7, W - 1, 9), 3)                                          # sombra adentro, arriba
    # estantes
    for sy in (22, 38):
        a.fill(a.rect(2, sy, W - 2, sy + 2), 'blanco', 2); a.setl(a.rect(2, sy, W - 2, sy + 1), 1)
    # tortas en los estantes
    flav = ['rosa', 'chocolate', 'amarillo', 'verde', 'rojo', 'blanco']
    for i, x in enumerate(range(5, W - 10, 11)):
        cake_slice(a, x, 15, flav[i % len(flav)])
    for i, cx in enumerate((14, 36, 60, 84)):
        if i % 2:
            whole_cake(a, cx, 38, 14, ['rosa', 'chocolate'][i // 2], 'blanco')
        else:
            for k in range(3):                                                 # cupcakes
                x = cx - 7 + k * 5
                a.fill(a.poly([(x, 34), (x + 4, 34), (x + 3, 37), (x + 1, 37)]), ['azul', 'rosa', 'verde'][k], 2)
                a.fill(a.ell(x + 2, 33, 2.6, 1.8), ['blanco', 'rosa', 'chocolate'][k], 1)
                a.fill(a.pix([(x + 2, 31)]), 'rojo', 1)
    # etiquetas de precio
    for x in range(8, W - 8, 22):
        a.fill(a.rect(x, 24, x + 5, 27), 'papel', 1)
        a.fill(a.rect(x + 1, 25, x + 4, 26), 'rojo', 2)
    # reflejos diagonales del vidrio (franjas limpias)
    refl = np.zeros((Hh, W), bool)
    for x0 in (10, 14, 58):
        for y in range(8, 40):
            x = x0 + (40 - y) // 2
            if x0 == 14:
                refl[y, x:x + 1] = True
            else:
                refl[y, x:x + 2] = True
    a.lvl(refl & gfr & (a.m == a.mid('vidrio')), -2)
    a.fill(refl & gfr & (a.m != a.mid('vidrio')) & (a.ys < 20), 'vidrio', 0)
    # marco metalico
    for x in (0, W - 1):
        a.fill(a.rect(x, 0, x + 1, 40), 'metal', 2)
    a.fill(a.rect(0, 6, W, 7), 'metal', 1)
    a.fill(a.rect(0, 39, W, 40), 'metal', 2)
    lights(a, 2, W - 2, 41, seed=5, sag=2)
    img = a.img()
    return img, {'choque': [2, 4, img.width - 4, img.height - 4], 'orden_y': -(img.height - 8)}


def estante_frascos():
    W, Hh = 104, 34
    a = Art(W, Hh)
    # repisa
    t = a.rect(0, 24, W, 28)
    top_face(a, t, 'roble', seed=2)
    a.fill(a.rect(0, 28, W, 31), 'roble', 3)
    a.setl(a.rect(0, 30, W, 31), 4)
    for x in (8, W - 12):                                                       # mensulas
        b = a.poly([(x, 31), (x + 4, 31), (x + 4, 34), (x + 2, 34)])
        a.fill(b, 'hierro', 2)
    # cosas sobre la repisa (base en y=26)
    yb = 26
    plant(a, 8, yb, 6)
    jar(a, 15, yb, 7, 12, 'chocolate', 'rojo')
    jar(a, 24, yb, 7, 9, 'pan', 'verde')
    jar(a, 33, yb, 6, 13, 'rosa', 'oro')
    a.fill(a.ell(36, yb - 8, 1, 1), 'rojo', 1)
    # bolsa de cafe
    bag = a.rect(43, yb - 12, 52, yb)
    a.fill(bag, 'pan', 2); a.setl(bag & (a.xs == 51), 3)
    a.fill(a.rect(43, yb - 13, 52, yb - 11), 'pan', 1)
    a.fill(a.rect(45, yb - 8, 50, yb - 4), 'crema', 1)
    a.fill(a.pix([(47, yb - 7), (46, yb - 6), (47, yb - 5), (48, yb - 6)]), 'chocolate', 2)
    # pila de tazas
    for k in range(3):
        mug(a, 56 + k * 2 if k == 2 else 56, yb - k * 5 if k < 2 else yb, ['rojo', 'blanco', 'verde'][k])
    mug(a, 63, yb, 'azul')
    # libros de recetas
    for k, (c, hgt) in enumerate((('rojo', 12), ('verde', 14), ('mostaza', 11))):
        b = a.rect(72 + k * 4, yb - hgt, 76 + k * 4, yb)
        a.fill(b, c, 2); a.setl(b & (a.xs == 75 + k * 4), 3)
        a.fill(a.rect(72 + k * 4, yb - hgt + 2, 76 + k * 4, yb - hgt + 3), 'oro', 1)
    jar(a, 86, yb, 7, 10, 'verde', 'oro')
    plant(a, 98, yb, 5)
    lights(a, 1, W - 1, 30, seed=3, sag=2)
    img = a.img()
    return img, {'choque': None, 'sombra': False}


# ------------------------------------------------------------------ pared
def pizarra_menu():
    W, Hh = 52, 34
    a = Art(W, Hh)
    fr = a.rect(0, 0, W, Hh)
    a.fill(fr, 'roble', 2)
    a.grain(fr, seed=9, dens=0.3, knots=False)
    a.setl(a.edge(fr, 't') & fr, 1); a.setl(a.edge(fr, 'b') & fr, 3)
    b = a.rect(3, 3, W - 3, Hh - 5)
    a.fill(b, 'pizarra', 2)
    a.setl(a.rect(3, 3, W - 3, 4), 3); a.setl(a.rect(3, 3, 4, Hh - 5), 3)
    a.setl(a.rect(5, 6, 20, 14) & (a.ys + a.xs) % 7 == 0, 1)                 # restos de tiza borrada
    chalk(a, 'MENU', 18, 5, 'tiza', 0)
    for i, y in enumerate((13, 17, 21, 25)):
        a.fill(a.rect(6, y, 22 + (i % 2) * 4, y + 1), 'tiza', 2)
        for x in range(28, 40, 2):
            a.fill(a.pix([(x, y)]), 'tiza', 3)
        a.fill(a.rect(41, y, 45, y + 1), 'amarillo', 1)
    a.fill(a.pix([(44, 6), (45, 6), (46, 6), (44, 7), (46, 7), (44, 8), (45, 8), (46, 8), (47, 7)]), 'rosa', 1)  # taza
    a.fill(a.rect(2, Hh - 5, W - 2, Hh - 3), 'roble', 1)                       # bandeja de tiza
    a.fill(a.rect(10, Hh - 6, 15, Hh - 5), 'tiza', 0)
    a.fill(a.rect(30, Hh - 6, 33, Hh - 5), 'rosa', 1)
    img = a.img()
    return img, {'choque': None, 'sombra': False}


def ventana_redonda():
    S = 44
    a = Art(S, S)
    c = S / 2
    ring = a.ell(c, c, 22, 22)
    a.fill(ring, 'roble', 2)
    a.grain(ring, seed=21, dens=0.3, knots=False)
    a.shade_round(ring & ~a.ell(c, c, 19, 19), c, c, 22, base=2)
    glass = a.ell(c, c, 17, 17)
    a.fill(glass, 'celeste', 1)
    a.fill(glass & (a.ys > c - 2), 'celeste', 2)
    hill = glass & (a.ys > c + 3 + 3 * np.sin(a.xs * 0.25))
    a.fill(hill, 'nieve', 1); a.setl(hill & (a.ys > c + 9), 2)
    for px, py, h in ((12, c + 6, 9), (30, c + 4, 11), (21, c + 7, 6)):          # pinos lejanos
        for k in range(h):
            w = max(0, (k * 3) // h)
            a.fill(a.rect(px - w, py - h + k, px + w + 1, py - h + k + 1) & glass, 'pino', 2 + (k > h // 2))
        a.fill(a.pix([(px - w, py - 1)]) & glass, 'nieve', 1)
    for x, y in ((9, 12), (26, 9), (33, 17), (16, 19), (20, 7)):                # copos
        a.fill(a.pix([(x, y)]) & glass, 'blanco', 0)
    a.fill(glass & (a.ys >= S - 9) & ~a.ell(c, c - 3, 17, 17), 'nieve', 0)       # nieve juntada abajo
    # marco en cruz
    a.fill((a.rect(c - 1, 3, c + 1, S - 3) | a.rect(3, c - 1, S - 3, c + 1)) & glass, 'roble', 2)
    a.setl((a.rect(c - 1, 3, c, S - 3) | a.rect(3, c - 1, S - 3, c)) & glass, 1)
    # reflejo
    refl = a.line([(10, 18), (18, 10)], 2) & glass
    a.lvl(refl, -1)
    a.fill(a.ell(c, S - 2, 10, 2.4) & ~a.ell(c, c, 21, 21), 'roble', 1)        # repisita
    img = a.img()
    return img, {'choque': None, 'sombra': False}


def cuadro_paisaje():
    W, Hh = 44, 32
    a = Art(W, Hh)
    fr = a.rect(0, 0, W, Hh)
    a.fill(fr, 'oro', 2)
    a.setl(a.edge(fr, 't') & fr, 1); a.setl(a.edge(fr, 'l') & fr, 1)
    a.setl(a.edge(fr, 'b') & fr, 3); a.setl(a.edge(fr, 'r') & fr, 3)
    a.fill(a.rect(2, 2, W - 2, Hh - 2) & ~a.rect(3, 3, W - 3, Hh - 3), 'oro', 3)
    p = a.rect(3, 3, W - 3, Hh - 3)
    a.fill(p, 'celeste', 1)
    a.fill(p & (a.ys > 9), 'celeste', 2)
    a.fill(a.ell(33, 9, 3, 3), 'amarillo', 0)
    m1 = a.poly([(3, 22), (14, 9), (24, 20), (30, 13), (41, 23), (41, 28), (3, 28)]) & p
    a.fill(m1, 'lila', 2)
    a.fill(m1 & (a.ys < 13), 'nieve', 1); a.fill(m1 & (a.xs > 28) & (a.ys < 16), 'nieve', 1)
    a.setl(m1 & (a.xs > 14) & (a.ys > 12) & (a.ys < 22), 3)
    g = a.rect(3, 23, W - 3, Hh - 3)
    a.fill(g, 'nieve', 1); a.setl(g & (a.ys > 26), 2)
    for px in (9, 13, 35):
        for k in range(8):
            w = (k * 3) // 8
            a.fill(a.rect(px - w, 18 + k, px + w + 1, 19 + k), 'pino', 2)
    img = a.img()
    return img, {'choque': None, 'sombra': False}


def _needles(a, m, seed):
    """relleno de ramas de pino: racimos ovalados con luz arriba"""
    rs = np.random.RandomState(seed)
    ys, xs = np.nonzero(m)
    a.fill(m, 'pino', 3)
    for i in rs.choice(len(ys), max(1, len(ys) // 9), replace=False):
        cx, cy = xs[i], ys[i]
        e = a.ell(cx + 0.5, cy + 0.5, 2.2, 1.4) & m
        a.setl(e, 2)
        a.setl(e & a.edge(e, 't'), 1)


def guirnalda_pared():
    W, Hh = 100, 28
    a = Art(W, Hh)
    band = np.zeros((Hh, W), bool)
    for x in range(W):
        t = (x % 50) / 50
        y = 5 + 11 * np.sin(np.pi * t)
        band |= a.ell(x + 0.5, y, 3.2, 3.2)
    _needles(a, band, 1)
    for x in range(2, W - 2, 6):                                               # luces y bayas
        t = (x % 50) / 50; y = int(5 + 11 * np.sin(np.pi * t))
        a.fill(a.pix([(x, y + 3)]), ['rojo', 'amarillo', 'azul', 'rosa'][(x // 6) % 4], 0)
    for x in (12, 37, 62, 87):                                                 # pinas
        t = (x % 50) / 50; y = 5 + 11 * np.sin(np.pi * t)
        e = a.ell(x + 0.5, y + 3, 1.6, 2.2)
        a.fill(e, 'madera_osc', 2); a.setl(e & a.edge(e, 't'), 1)
    for bx in (2, 50, 97):                                                     # monos rojos en los clavos
        a.fill(a.ell(bx - 2, 4, 2.4, 2) | a.ell(bx + 2.5, 4, 2.4, 2), 'rojo', 2)
        a.fill(a.ell(bx + 0.5, 4.5, 1.2, 1.2), 'rojo', 1)
        a.fill(a.line([(bx, 6), (bx - 2, 11)]) | a.line([(bx + 1, 6), (bx + 3, 11)]), 'rojo', 3)
    img = a.img()
    return img, {'choque': None, 'sombra': False}


def corona_navidad():
    a = Art(32, 38)
    ring = a.ell(16, 15, 15, 14) & ~a.ell(16, 15, 7.5, 7)
    _needles(a, ring, 4)
    a.setl(ring & a.edge(ring, 'b'), 4)
    for ang in np.linspace(0, 2 * np.pi, 9)[:-1]:                              # bayas
        x, y = 16 + 11 * np.cos(ang + 0.3), 15 + 10.5 * np.sin(ang + 0.3)
        a.fill(a.pix([(int(x), int(y)), (int(x) + 1, int(y))]), 'rojo', 1)
        a.fill(a.pix([(int(x), int(y) - 1)]), 'rojo', 0)
    bow = a.ell(11, 27, 4, 3) | a.ell(21, 27, 4, 3)
    a.fill(bow, 'rojo', 2); a.setl(bow & (a.ys < 26), 1)
    tails = a.poly([(14, 28), (11, 37), (14, 35), (16, 29)]) | a.poly([(18, 28), (21, 37), (18, 35), (16, 29)])
    a.fill(tails, 'rojo', 3)
    a.fill(a.ell(16, 27.5, 2, 2), 'rojo', 1)
    img = a.img()
    return img, {'choque': None, 'sombra': False}


def arbolito_navidad():
    W, Hh = 36, 60
    a = Art(W, Hh)
    cx = W // 2
    pot = a.poly([(cx - 8, 48), (cx + 8, 48), (cx + 6, Hh), (cx - 6, Hh)])
    a.fill(pot, 'rojo', 2); a.setl(pot & (a.xs > cx + 3), 3)
    a.fill(a.rect(cx - 9, 46, cx + 9, 49), 'rojo', 1); a.setl(a.rect(cx - 9, 48, cx + 9, 49), 3)
    a.fill(a.rect(cx - 7, 52, cx + 7, 54) & pot, 'oro', 1)
    a.fill(a.rect(cx - 1, 42, cx + 2, 47), 'madera_osc', 2)
    tiers = [(6, 8, 11), (14, 12, 19), (22, 15, 29), (30, 17, 39), (38, 17, 45)]
    for i, (yt, hw, yb) in enumerate(tiers):
        m = a.poly([(cx, yt - 4), (cx + hw, yb), (cx - hw, yb)])
        # borde de abajo festoneado
        for x in range(cx - hw, cx + hw + 1, 3):
            m |= a.ell(x + 0.5, yb, 1.8, 1.3)
        a.fill(m, 'pino', 2)
        a.setl(m & (a.xs > cx + 2) & (a.ys > yt + 1), 3)
        a.setl(m & a.edge(m, 'b'), 4)
        a.setl(m & (a.xs < cx - 1) & (a.ys < yb - 3), 1)
    for x, y, c in ((cx - 4, 16, 'rojo'), (cx + 5, 20, 'oro'), (cx - 8, 26, 'azul'), (cx + 3, 28, 'rojo'),
                    (cx + 10, 33, 'rosa'), (cx - 3, 35, 'oro'), (cx - 11, 41, 'rojo'), (cx + 7, 42, 'azul'), (cx, 22, 'rosa')):
        o = a.ell(x + 0.5, y + 0.5, 1.6, 1.6)
        a.fill(o, c, 2); a.fill(a.pix([(x, y)]), c, 0)
    for k, (y0, x0, x1) in enumerate(((18, cx - 9, cx + 9), (31, cx - 14, cx + 14))):   # guirnalda dorada
        for x in range(x0, x1):
            y = y0 + (x - x0) // 4
            if a.solid()[y, x]:
                a.fill(a.pix([(x, y)]), 'oro', 1)
    star = a.pix([(cx, 0), (cx - 1, 1), (cx, 1), (cx + 1, 1), (cx - 2, 2), (cx - 1, 2), (cx, 2), (cx + 1, 2), (cx + 2, 2),
                  (cx - 1, 3), (cx + 1, 3), (cx, 3)])
    a.fill(star, 'amarillo', 1); a.fill(a.pix([(cx, 1)]), 'amarillo', 0)
    img = a.img()
    return img, {'choque': [img.width // 2 - 6, img.height - 8, 12, 8], 'luces': '0,-30,46,#ffd88a,26'}


def candelabro():
    a = Art(22, 30)
    base = a.ell(11, 27, 6, 2.5)
    a.fill(base, 'oro', 2); a.setl(base & (a.ys < 27), 1)
    a.fill(a.rect(10, 15, 12, 27), 'oro', 2); a.setl(a.rect(10, 15, 11, 27), 1)
    a.fill(a.ell(11, 18, 2.5, 1.5), 'oro', 1)
    arm = a.line([(3, 12), (3, 14), (5, 16), (17, 16), (19, 14), (19, 12)], 1)
    a.fill(arm, 'oro', 2)
    for x in (3, 11, 19):
        a.fill(a.rect(x - 1, 11, x + 2, 13), 'oro', 1)
        cnd = a.rect(x - 1, 4 if x == 11 else 6, x + 1, 11)
        a.fill(cnd, 'crema', 1); a.setl(cnd & (a.xs == x), 2)
        top = 4 if x == 11 else 6
        a.fill(a.pix([(x, top - 3), (x - 1, top - 2), (x, top - 2), (x, top - 1)]), 'fuego', 0)
        a.fill(a.pix([(x - 1, top - 1)]), 'naranja', 1)
    img = a.img()
    return img, {'choque': None, 'sombra': False, 'luces': '0,-24,40,#ffcf7a,18'}


# ------------------------------------------------------------------ nuevos: mostrador y mesas
def maquina_espresso():
    W, Hh = 36, 30
    a = Art(W, Hh)
    body = a.rect(2, 6, W - 2, Hh - 4)
    a.fill(body, 'metal', 2)
    a.setl(body & (a.xs <= 4), 1); a.setl(body & (a.xs >= W - 5), 3)
    a.fill(a.rect(2, 2, W - 2, 6), 'metal', 1); a.setl(a.rect(2, 2, W - 2, 3), 0)     # tapa con tazas encima
    for x in (6, 12, 18):
        mug(a, x, 4, 'blanco')
    a.fill(a.rect(2, 9, W - 2, 12), 'rojo', 2); a.setl(a.rect(2, 9, W - 2, 10), 1)   # franja roja
    g = a.ell(W - 9, 15.5, 3, 3)                                                  # manometro
    a.fill(g, 'crema', 1); a.fill(a.pix([(W - 9, 14), (W - 9, 15)]), 'negro', 2)
    a.fill(a.ell(W - 9, 15.5, 3, 3) & ~a.ell(W - 9, 15.5, 2.2, 2.2), 'oro', 2)
    for gx in (9, 19):                                                          # grupos y portafiltros
        a.fill(a.rect(gx - 2, 13, gx + 3, 17), 'metal', 3)
        a.fill(a.rect(gx - 6, 17, gx + 1, 19), 'negro', 2); a.setl(a.rect(gx - 6, 17, gx + 1, 18), 1)
        a.fill(a.rect(gx - 1, 19, gx + 2, 20), 'chocolate', 2)
    a.fill(a.line([(W - 4, 14), (W - 2, 22)]), 'metal', 1)                     # vaporizador
    tray = a.rect(1, Hh - 6, W - 1, Hh - 2)
    a.fill(tray, 'hierro', 2)
    for x in range(3, W - 3, 2):
        a.setl(a.pix([(x, Hh - 5)]), 3)
    a.fill(a.rect(1, Hh - 2, W - 1, Hh), 'hierro', 3)
    mug(a, 17, Hh - 5, 'rojo')
    img = a.img()
    return img, {'choque': None, 'sombra': False}


def caja_registradora():
    W, Hh = 26, 24
    a = Art(W, Hh)
    base = a.rect(1, 12, W - 1, Hh)
    a.fill(base, 'oro', 2); a.setl(base & (a.xs == 1), 1); a.setl(base & (a.xs >= W - 3), 3)
    a.fill(a.rect(1, Hh - 5, W - 1, Hh - 4), 'oro', 3)
    drawer(a, 4, Hh - 4, W - 4, Hh, lvl=2, handle='hierro')
    keys = a.poly([(2, 12), (W - 2, 12), (W - 4, 6), (4, 6)])
    a.fill(keys, 'oro', 1)
    for y in (7, 9):
        for x in range(6, W - 6, 3):
            a.fill(a.rect(x, y, x + 2, y + 1), 'crema', 1)
    top = a.rect(7, 0, W - 7, 6)
    a.fill(top, 'oro', 2); a.fill(a.rect(9, 1, W - 9, 4), 'negro', 2)
    a.fill(a.pix([(10, 2), (12, 2), (14, 2)]), 'verde', 0)
    img = a.img()
    return img, {'choque': None, 'sombra': False}


def frasco_galletas():
    a = Art(13, 17)
    body = a.rrect(1, 4, 12, 17, 2)
    a.fill(body, 'vidrio', 2)
    for x, y in ((3, 13), (7, 14), (5, 10), (9, 11), (4, 7)):
        e = a.ell(x + 0.5, y + 0.5, 2, 1.5) & body
        a.fill(e, 'pan', 1); a.fill(a.pix([(x, y)]) & body, 'chocolate', 2)
    a.fill(body & (a.xs == 2) & (a.ys < 15) & (a.ys > 5), 'vidrio', 0)
    a.fill(a.rect(2, 2, 11, 4), 'rojo', 2); a.fill(a.rect(5, 0, 8, 2), 'rojo', 1)
    img = a.img()
    return img, {'choque': None, 'sombra': False}


def velas():
    frames = []
    for f in range(3):
        a = Art(14, 16)
        a.fill(a.ell(7, 14, 6.5, 2), 'oro', 2); a.setl(a.ell(6, 13.5, 4, 1), 1)
        for x, h in ((3, 6), (7, 9), (11, 5)):
            c = a.rect(x - 1, 14 - h, x + 1, 14)
            a.fill(c, 'crema', 1); a.setl(c & (a.xs == x), 2)
            t = 14 - h
            fl = [(x, t - 3), (x, t - 2), (x - 1 + (f == 1), t - 1), (x, t - 1)] if f != 2 else [(x, t - 2), (x, t - 1), (x - 1, t - 1)]
            a.fill(a.pix(fl), 'fuego', 0)
            a.fill(a.pix([(x, t - 1)]), 'naranja', 1)
        frames.append(a.img())
    w = max(i.width for i in frames); h = max(i.height for i in frames)
    from PIL import Image
    out = []
    for im in frames:
        c = Image.new('RGBA', (w, h)); c.alpha_composite(im, ((w - im.width) // 2, h - im.height)); out.append(c)
    return out, {'choque': None, 'sombra': False, 'luces': '0,-6,34,#ffcf7a,10'}


# ------------------------------------------------------------------ nuevos: pared
def reloj_pared():
    a = Art(22, 24)
    case = a.ell(11, 11, 10.5, 10.5)
    a.fill(case, 'nogal', 2)
    a.shade_round(case & ~a.ell(11, 11, 8, 8), 11, 11, 10.5, base=2)
    face = a.ell(11, 11, 8, 8)
    a.fill(face, 'crema', 1); a.setl(face & (a.ys > 14), 2)
    for ang in range(12):
        t = ang / 12 * 2 * np.pi
        a.fill(a.pix([(int(round(11 + 6.5 * np.sin(t) - 0.5)), int(round(11 - 6.5 * np.cos(t) - 0.5)))]), 'negro', 2)
    a.fill(a.line([(10, 10), (10, 5)]) | a.line([(10, 10), (14, 12)]), 'negro', 2)
    a.fill(a.pix([(10, 10)]), 'oro', 1)
    a.fill(a.rect(9, 21, 13, 24), 'nogal', 3)
    img = a.img()
    return img, {'choque': None, 'sombra': False}


def aplique_pared():
    a = Art(14, 22)
    a.fill(a.rect(5, 12, 9, 20), 'oro', 2); a.setl(a.rect(5, 12, 6, 20), 1)
    a.fill(a.ell(7, 19, 3, 1.6), 'oro', 3)
    shade = a.poly([(3, 12), (11, 12), (13, 3), (1, 3)])
    a.fill(shade, 'crema', 0)
    a.setl(shade & (a.xs > 9), 1)
    a.setl(a.edge(shade, 'b') & shade, 2)
    a.fill(a.rect(1, 2, 13, 3), 'crema', 1)
    a.fill(a.rect(5, 12, 9, 13), 'fuego', 0)
    img = a.img()
    return img, {'choque': None, 'sombra': False, 'luces': '0,-12,60,#ffd49a,30'}


def planta_colgante():
    a = Art(22, 36)
    a.fill(a.rect(10, 0, 12, 3), 'oro', 2)
    a.fill(a.line([(11, 2), (5, 12)]) | a.line([(11, 2), (17, 12)]) | a.line([(11, 2), (11, 12)]), 'lana', 2)
    pot = a.poly([(4, 12), (18, 12), (16, 20), (6, 20)])
    a.fill(pot, 'crema', 1); a.setl(pot & (a.xs > 13), 2)
    a.fill(a.rect(4, 14, 18, 15) & pot, 'cobre', 2)
    rs = np.random.RandomState(3)
    for x0, length in ((5, 14), (8, 11), (14, 15), (17, 9), (11, 7)):
        for k in range(length):
            x = x0 + int(round(np.sin(k * 0.7 + x0) * 1.2)); y = 13 + k
            a.fill(a.ell(x + 0.5, y + 0.5, 1.6, 1.1), 'hoja', 1 + (k % 3 == 0))
    for x in range(3, 20, 2):
        a.fill(a.ell(x + 0.5, 11.5, 1.8, 1.6), 'hoja', 1 + (x % 4 == 1))
    img = a.img()
    return img, {'choque': None, 'sombra': False}


def muerdago():
    a = Art(16, 22)
    a.fill(a.rect(7, 0, 9, 6), 'rojo', 2)
    a.fill(a.ell(5, 6, 3, 2) | a.ell(11, 6, 3, 2), 'rojo', 1)
    for x, y, r in ((5, 12, 0), (11, 12, 1), (8, 15, 0), (4, 16, 1), (12, 17, 0)):
        e = a.ell(x + 0.5, y + 0.5, 3, 1.6)
        a.fill(e, 'hoja', 2 - r)
    for x, y in ((7, 10), (9, 11), (8, 13)):
        a.fill(a.pix([(x, y)]), 'blanco', 0)
    img = a.img()
    return img, {'choque': None, 'sombra': False}


def estanteria_libros():
    W, Hh = 48, 68
    a = Art(W, Hh)
    case = a.rect(0, 4, W, Hh)
    a.fill(case, 'nogal', 2)
    a.grain(case, seed=8, horiz=False, dens=0.3, knots=False)
    top = a.rect(0, 0, W, 5)
    top_face(a, top, 'nogal', seed=8)
    inside = a.rect(3, 6, W - 3, Hh - 6)
    a.fill(inside, 'nogal', 4)
    rs = np.random.RandomState(2)
    cols = ['rojo', 'verde', 'azul', 'mostaza', 'vino', 'crema', 'tela_verde', 'lila']
    for si, (y0, y1) in enumerate(((7, 23), (25, 41), (43, 59))):
        a.fill(a.rect(3, y1, W - 3, y1 + 2), 'nogal', 1)                         # tabla
        x = 4
        while x < W - 6:
            if si == 1 and 26 <= x <= 32:
                plant(a, 31, y1, 5); x = 36; continue
            if si == 2 and 30 <= x <= 34:                                        # tetera
                a.fill(a.ell(36, y1 - 4, 5, 4), 'azul', 2); a.fill(a.ell(34, y1 - 6, 2, 1.4), 'azul', 1)
                a.fill(a.pix([(41, y1 - 5), (42, y1 - 6)]), 'azul', 2); x = 43; continue
            bw = rs.randint(2, 5); bh = rs.randint(9, 15)
            if rs.rand() < 0.12 and x < W - 12:                                  # libro inclinado
                b = a.poly([(x, y1), (x + 3, y1), (x + 8, y1 - bh + 3), (x + 5, y1 - bh + 2)])
                bw = 8
            else:
                b = a.rect(x, y1 - bh, x + bw, y1)
            c = cols[rs.randint(len(cols))]
            a.fill(b, c, 2); a.setl(b & (a.xs == x), 1); a.setl(b & (a.xs == x + bw - 1), 3)
            a.fill(b & (a.ys == y1 - bh + 2), 'oro', 1)
            x += bw
    a.setl(a.rect(0, Hh - 3, W, Hh), 3)
    img = a.img()
    return img, {'choque': [1, img.height - 12, img.width - 2, 12], 'orden_y': 0}


def chimenea():
    W, Hh = 76, 72
    frames = []
    for f in range(3):
        a = Art(W, Hh)
        # piedras
        st = a.rect(4, 14, W - 4, Hh)
        a.fill(st, 'piedra', 3)
        rs = np.random.RandomState(7)
        y = 14
        row = 0
        while y < Hh:
            hh = rs.randint(5, 8)
            x = 4 - (row % 2) * 5
            while x < W - 4:
                ww = rs.randint(8, 14)
                s = a.rrect(x + 1, y + 1, x + ww, y + hh, 1) & st
                a.fill(s, 'piedra', 2)
                a.setl(s & a.edge(s, 't'), 1)
                a.setl(s & a.edge(s, 'b'), 3)
                x += ww
            y += hh; row += 1
        # boca del fuego (arco)
        mouth = a.rect(20, 36, W - 20, Hh - 4) | a.ell(W / 2, 37, 18, 9)
        a.fill(mouth, 'negro', 3)
        a.fill(mouth & (a.ys > Hh - 12), 'negro', 2)
        a.fill(a.ell(W / 2, 37, 20, 11) & ~mouth & (a.ys < 40), 'piedra', 1)       # dovelas claras
        a.fill(a.rect(16, Hh - 4, W - 16, Hh), 'piedra', 1)                       # hogar
        # lenos
        for (x0, x1, y0) in ((26, 46, Hh - 9), (32, 52, Hh - 7)):
            lg = a.rect(x0, y0, x1, y0 + 3)
            a.fill(lg, 'madera_osc', 2); a.setl(lg & (a.ys == y0), 1)
            a.fill(a.ell(x1 - 0.5, y0 + 1.5, 1.6, 1.6), 'madera_cl', 1)
        # fuego (animado): lenguas por bandas
        rs2 = np.random.RandomState(30 + f)
        for k, cx in enumerate(range(28, 50, 5)):
            h = 9 + rs2.randint(0, 6) + (3 if k == 2 else 0)
            base_y = Hh - 9
            fl = a.poly([(cx - 3, base_y), (cx + 3, base_y), (cx + rs2.randint(-1, 2), base_y - h)])
            a.fill(fl, 'naranja', 2)
            a.fill(a.poly([(cx - 2, base_y), (cx + 2, base_y), (cx, base_y - h + 4)]), 'fuego', 1)
            a.fill(a.poly([(cx - 1, base_y), (cx + 1, base_y), (cx, base_y - h // 2)]), 'fuego', 0)
        for k in range(3):
            a.fill(a.pix([(30 + rs2.randint(0, 18), Hh - 22 - rs2.randint(0, 6))]), 'fuego', 0)
        # repisa de madera
        man = a.rect(0, 8, W, 16)
        a.fill(a.rect(0, 8, W, 12), 'roble', 1)
        a.grain(a.rect(0, 8, W, 12), seed=3, dens=0.5, knots=False)
        a.fill(a.rect(0, 12, W, 16), 'roble', 3); a.setl(a.rect(0, 15, W, 16), 4)
        # adornos sobre la repisa
        a.fill(a.rect(8, 2, 11, 8), 'crema', 1); a.fill(a.pix([(9, 0), (9, 1)]), 'fuego', 0)
        a.fill(a.rect(64, 3, 67, 8), 'crema', 1); a.fill(a.pix([(65, 1), (65, 2)]), 'fuego', 0)
        jar(a, 18, 9, 6, 6, 'rojo', 'oro')
        a.fill(a.ell(56, 6, 4, 3), 'pino', 2); a.fill(a.pix([(55, 5), (57, 6)]), 'rojo', 1)
        lights(a, 0, W, 10, seed=4, sag=2)
        # medias navidenas colgando
        for i, (sx, c) in enumerate(((16, 'rojo'), (32, 'verde'), (48, 'rojo'), (62, 'tela_verde'))):
            sock = a.rect(sx, 16, sx + 5, 26) | a.ell(sx + 4, 26, 4, 2.5)
            a.fill(sock, c, 2); a.setl(sock & (a.xs == sx + 4), 3)
            a.fill(a.rect(sx - 1, 15, sx + 6, 18), 'blanco', 1)
            if i % 2 == 0:
                a.fill(a.rect(sx, 21, sx + 5, 22) & sock, 'blanco', 1)
        frames.append(a.img())
    return frames, {'choque': [2, Hh - 24, W - 4, 24], 'orden_y': 0, 'luces': '0,-14,120,#ff9a4a,40'}


def perchero():
    a = Art(22, 58)
    a.fill(a.ell(11, 56, 8, 2), 'nogal', 3)
    for p in ([(11, 52), (4, 57)], [(11, 52), (18, 57)]):
        a.fill(a.line(p, 2), 'nogal', 2)
    pole = a.rect(10, 6, 13, 54)
    a.fill(pole, 'nogal', 2); a.setl(pole & (a.xs == 10), 1); a.setl(pole & (a.xs == 12), 3)
    a.fill(a.ell(11.5, 5, 2, 2), 'nogal', 1)
    for p in ([(10, 9), (5, 6)], [(13, 9), (18, 6)], [(10, 14), (6, 12)], [(13, 14), (17, 12)]):
        a.fill(a.line(p), 'nogal', 2)
    # bufanda roja a rayas
    sc = a.rect(14, 12, 18, 34)
    a.fill(sc, 'rojo', 2); a.setl(sc & (a.xs == 17), 3)
    a.fill(sc & (a.ys % 5 == 0), 'blanco', 1)
    for x in range(14, 18):
        a.fill(a.pix([(x, 34 + (x % 2))]), 'rojo', 1)
    # gorro de lana con pompon
    hat = a.ell(6, 10, 5, 4) & (a.ys < 12)
    a.fill(hat, 'verde', 2); a.setl(hat & (a.xs < 4), 1)
    a.fill(a.rect(1, 11, 11, 13), 'blanco', 1)
    a.fill(a.ell(6, 5, 2, 2), 'blanco', 0)
    # abrigo
    coat = a.poly([(6, 14), (11, 14), (12, 40), (3, 42), (4, 20)])
    a.fill(coat, 'mostaza', 2); a.setl(coat & (a.xs < 6), 1); a.setl(coat & (a.xs > 9), 3)
    for y in (22, 28, 34):
        a.fill(a.pix([(8, y)]), 'chocolate', 2)
    img = a.img()
    return img, {'choque': [5, img.height - 6, img.width - 10, 6]}


def letrero_pie():
    a = Art(26, 34)
    for p in ([(4, 2), (1, 33)], [(21, 2), (24, 33)]):
        a.fill(a.line(p, 2), 'roble', 2)
    b = a.poly([(4, 2), (21, 2), (23, 28), (2, 28)])
    a.fill(b, 'roble', 2)
    inner = a.poly([(6, 4), (19, 4), (20, 26), (5, 26)])
    a.fill(inner, 'pizarra', 2)
    chalk(a, 'CAFE', 6, 6, 'tiza', 0)
    m = a.rect(9, 15, 15, 21)
    a.fill(m, 'tiza', 1)
    a.fill(a.pix([(15, 16), (16, 17), (15, 18)]), 'tiza', 1)
    a.fill(a.pix([(10, 13), (12, 12), (11, 13), (13, 13)]), 'tiza', 2)
    a.fill(a.rect(7, 23, 18, 24), 'rosa', 1)
    img = a.img()
    return img, {'choque': [3, img.height - 6, img.width - 6, 6]}


OBJS = {
    'mostrador': mostrador, 'vitrina-pasteles': vitrina_pasteles, 'estante-frascos': estante_frascos,
    'pizarra-menu': pizarra_menu, 'ventana-redonda': ventana_redonda, 'cuadro-paisaje': cuadro_paisaje,
    'guirnalda-pared': guirnalda_pared, 'corona-navidad': corona_navidad, 'arbolito-navidad': arbolito_navidad,
    'candelabro': candelabro, 'maquina-espresso': maquina_espresso, 'caja-registradora': caja_registradora,
    'frasco-galletas': frasco_galletas, 'velas': velas, 'reloj-pared': reloj_pared, 'aplique-pared': aplique_pared,
    'planta-colgante': planta_colgante, 'muerdago': muerdago, 'estanteria-libros': estanteria_libros,
    'chimenea': chimenea, 'perchero': perchero, 'letrero-pie': letrero_pie,
}
