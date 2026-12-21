"""Mostrador, vitrina, decoracion de pared, plantas y cosas chicas."""
import numpy as np
from fx import *
from pt import grid

LUCES = ['k0', 'or0', 'l1', 'bl0', 'pk1', 'y1']


def luces_colgando(cv, x0, x1, y, sag=3, step=7, seed=0):
    """cable con focos de colores, colgando en arcos"""
    xs = np.arange(x0, x1)
    span = 28
    for x in xs:
        t = ((x - x0) % span) / span
        yy = int(round(y + sag * 4 * t * (1 - t)))
        cv.k[yy, x] = KID['ch2']
    for i, x in enumerate(range(x0 + 3, x1 - 2, step)):
        t = ((x - x0) % span) / span
        yy = int(round(y + sag * 4 * t * (1 - t)))
        k = LUCES[(i + seed) % len(LUCES)]
        cv.k[yy + 1:yy + 3, x:x + 2] = KID[k]
        cv.k[yy + 1, x] = KID['cl0']


def mostrador(W=168):
    H = 64
    cv = C(W, H)
    # cuerpo
    t, f = box(cv, 1, W - 1, 2, 20, 38, top=('mw0', 'mw1'), front=('mw2', 'mw4'))
    # tapete rojo largo sobre la cubierta
    put(cv, R(cv, 20, 6, W - 20, 17), 'k2')
    put(cv, R(cv, 20, 6, W - 20, 7), 'k1')
    put(cv, R(cv, 20, 16, W - 20, 17), 'k3')
    # paneles del frente
    n = max(3, W // 40)
    pw = (W - 10) / n
    for i in range(n):
        a, b = int(6 + i * pw), int(6 + (i + 1) * pw) - 4
        put(cv, R(cv, a, 28, b, 54), 'mw3')
        put(cv, R(cv, a + 1, 29, b, 54), 'mw2')
        put(cv, R(cv, a + 1, 53, b, 54), 'mw1')
    # zocalo
    put(cv, R(cv, 1, 56, W - 1, 60), 'mw4')
    put(cv, R(cv, 1, 56, W - 1, 57), 'mw3')
    # canto de la cubierta (sobresale)
    put(cv, R(cv, 0, 22, W, 25), 'mw1')
    put(cv, R(cv, 0, 24, W, 25), 'mw3')
    # guirnalda verde con luces en el frente
    for x in range(2, W - 2):
        yy = 26 + int(2 * abs(np.sin((x - 2) / 14 * np.pi)))
        cv.k[yy:yy + 3, x] = KID['e2' if (x // 3) % 2 else 'e1']
    luces_colgando(cv, 3, W - 3, 28, sag=2, step=9)
    img = finish(cv)
    return img, {'choque': [2, 4, img.width - 4, img.height - 4], 'orden_y': -(img.height - 8)}


def vitrina():
    W, H = 100, 66
    cv = C(W, H)
    # base de madera
    box(cv, 1, W - 1, 30, 4, 30, top=('mw1', 'mw2'), front=('mw2', 'mw4'))
    put(cv, R(cv, 5, 38, W - 5, 58), 'mw3')
    put(cv, R(cv, 6, 39, W - 5, 58), 'mw2')
    # caja de vidrio
    glass = R(cv, 2, 2, W - 2, 34)
    put(cv, glass, 'gl2')
    put(cv, R(cv, 2, 2, W - 2, 10), 'gl1')                                # tapa de vidrio (vista de arriba)
    put(cv, R(cv, 2, 10, W - 2, 11), 'gl3')
    put(cv, R(cv, 2, 22, W - 2, 23), 'cr2')                               # repisa
    # pasteles adentro (dos repisas)
    rs = np.random.RandomState(4)
    kinds = [('pk1', 'pk0'), ('ch1', 'ch0'), ('cl1', 'cl0'), ('y1', 'y0'), ('l1', 'l0'), ('k1', 'k0')]
    for row, (yb, hgt) in enumerate(((21, 7), (33, 7))):
        x = 6
        i = row
        while x < W - 14:
            a, b = kinds[i % len(kinds)]
            w = 9 + (i % 3) * 3
            put(cv, R(cv, x, yb - hgt, x + w, yb), a)
            put(cv, R(cv, x, yb - hgt, x + w, yb - hgt + 2), b)
            put(cv, R(cv, x, yb - 1, x + w, yb), 'cl2')
            if i % 2 == 0:
                put(cv, R(cv, x + w // 2 - 1, yb - hgt - 2, x + w // 2 + 1, yb - hgt), 'k1')   # cereza
            x += w + 4
            i += 1
    # reflejos del vidrio (dos diagonales cortas)
    for x0 in (14, 58):
        for d in range(9):
            if 12 + d < 33:
                cv.k[12 + d, x0 + d] = KID['gl0']
                cv.k[12 + d, x0 + d + 1] = KID['gl0']
    # marco
    for (a, b, c, d) in ((2, 1, W - 2, 2), (1, 1, 2, 34), (W - 2, 1, W - 1, 34)):
        put(cv, R(cv, a, b, c, d), 'mw1')
    luces_colgando(cv, 3, W - 3, 35, sag=2, step=8, seed=2)
    img = finish(cv)
    return img, {'choque': [2, 4, img.width - 4, img.height - 4], 'orden_y': -(img.height - 8)}


def estante(W=104, cosas=True):
    """repisa de pared con frascos y plantitas (va en la pared: capa del suelo)"""
    H = 44
    cv = C(W, H)
    # tabla
    put(cv, R(cv, 1, 30, W - 1, 35), 'mw1')
    put(cv, R(cv, 1, 30, W - 1, 31), 'mw0')
    put(cv, R(cv, 1, 34, W - 1, 35), 'mw3')
    for bx in (8, W - 12):                                               # mensulas
        put(cv, R(cv, bx, 35, bx + 4, 42), 'mw2')
        put(cv, R(cv, bx + 3, 35, bx + 4, 42), 'mw3')
    if cosas:
        x = 6
        items = ['planta', 'frasco:bl', 'frasco:l', 'pan', 'pastel', 'jarra', 'frasco:k', 'planta']
        for it in items:
            if it == 'planta':
                put(cv, R(cv, x, 22, x + 8, 30), 'tc2')
                put(cv, R(cv, x, 22, x + 8, 23), 'tc1')
                for j, (dx, dy) in enumerate(((0, 14), (5, 10), (9, 15), (3, 18), (7, 17))):
                    put(cv, E(cv, x + dx, dy + 3, 3, 2), 'e1' if j % 2 else 'e0')
                x += 12
            elif it.startswith('frasco'):
                c = it.split(':')[1]
                put(cv, R(cv, x, 16, x + 9, 30), c + '1')
                put(cv, R(cv, x + 1, 17, x + 3, 28), c + '0')
                put(cv, R(cv, x + 7, 17, x + 9, 30), c + '2')
                put(cv, R(cv, x + 1, 13, x + 8, 16), 'mw1')                  # tapa de corcho
                put(cv, R(cv, x + 1, 13, x + 8, 14), 'mw0')
                x += 12
            elif it == 'pan':
                put(cv, E(cv, x + 7, 25, 7, 5), 'y2')
                put(cv, E(cv, x + 6, 23, 5, 3), 'y1')
                for d in (3, 7, 11):
                    put(cv, R(cv, x + d, 22, x + d + 1, 26), 'y3')
                x += 16
            elif it == 'pastel':
                put(cv, R(cv, x, 19, x + 12, 28), 'ch1')
                put(cv, R(cv, x, 19, x + 12, 22), 'cl0')
                put(cv, R(cv, x - 1, 28, x + 13, 30), 'cl2')
                put(cv, R(cv, x + 5, 16, x + 7, 19), 'k1')
                x += 16
            elif it == 'jarra':
                put(cv, R(cv, x, 18, x + 9, 30), 'cl1')
                put(cv, R(cv, x, 18, x + 3, 30), 'cl0')
                put(cv, R(cv, x + 9, 20, x + 12, 26) & ~R(cv, x + 9, 22, x + 11, 24), 'cl2')
                put(cv, R(cv, x - 1, 17, x + 4, 19), 'cl1')
                x += 15
            if x > W - 12:
                break
    luces_colgando(cv, 2, W - 2, 31, sag=3, step=8, seed=1)
    img = finish(cv)
    return img, {'capa': 'suelo', 'sombra': False, 'choque': None}


def pizarra_menu():
    W, H = 48, 26
    cv = C(W, H)
    put(cv, R(cv, 1, 1, W - 1, H - 1), 'mw2')
    put(cv, R(cv, 3, 3, W - 3, H - 3), 'm4')
    # "texto" de tiza: rayitas
    for j, y in enumerate((6, 10, 14, 18)):
        x = 6
        for w in ((8, 5, 10), (6, 9, 4), (11, 6, 6), (5, 7, 9))[j]:
            put(cv, R(cv, x, y, x + w, y + 1), 'cl1')
            x += w + 3
    put(cv, R(cv, W - 13, 6, W - 6, 11), 'cl0')                            # tacita dibujada
    put(cv, R(cv, W - 12, 7, W - 7, 10), 'm4')
    img = finish(cv)
    return img, {'capa': 'suelo', 'sombra': False, 'choque': None}


def ventana_redonda():
    W = H = 46
    cv = C(W, H)
    c = W / 2
    put(cv, E(cv, c, c, 21, 21), 'cr2')
    put(cv, E(cv, c, c, 20, 20), 'cr1')
    put(cv, E(cv, c - 1, c - 1, 19, 19), 'cr0')
    g = E(cv, c, c, 15, 15)
    put(cv, g, 'gl1')
    put(cv, g & (grid(W, H)[0] > c + 4), 'cl1')                            # nieve afuera
    put(cv, g & (grid(W, H)[0] > c + 8), 'cl0')
    put(cv, E(cv, c - 5, c - 6, 5, 4) & g, 'gl0')
    put(cv, R(cv, c - 1, c - 15, c + 1, c + 15) & g, 'cr1')                # cruz
    put(cv, R(cv, c - 15, c - 1, c + 15, c + 1) & g, 'cr1')
    img = finish(cv)
    return img, {'capa': 'suelo', 'sombra': False, 'choque': None}


def cuadro():
    W, H = 44, 32
    cv = C(W, H)
    put(cv, R(cv, 1, 1, W - 1, H - 1), 'or2')
    put(cv, R(cv, 1, 1, W - 1, 2), 'or0')
    put(cv, R(cv, 4, 4, W - 4, H - 4), 'gl1')
    put(cv, R(cv, 4, 4, W - 4, 12), 'gl0')
    ys, xs = grid(W, H)
    hill = (ys > 18 + 3 * np.sin(xs / 6)) & R(cv, 4, 4, W - 4, H - 4)
    put(cv, hill, 'cl1')
    tree = (np.abs(xs - 30) < (ys - 9) * 0.45) & (ys < 22) & (ys > 9)
    put(cv, tree & R(cv, 4, 4, W - 4, H - 4), 'e2')
    put(cv, R(cv, 29, 22, 31, 24), 'b2')
    put(cv, E(cv, 12, 9, 3, 3), 'y1')
    img = finish(cv)
    return img, {'capa': 'suelo', 'sombra': False, 'choque': None}


def guirnalda_pared(W=100):
    H = 30
    cv = C(W, H)
    for x in range(2, W - 2):
        t = ((x - 2) % 48) / 48
        y = int(4 + 12 * 4 * t * (1 - t))
        put(cv, E(cv, x, y, 2.5, 3), 'e1' if (x // 3) % 2 else 'e2')
    for x in range(2, W - 2, 3):
        t = ((x - 2) % 48) / 48
        y = int(4 + 12 * 4 * t * (1 - t))
        cv.k[y - 2, x] = KID['e0']
    # moños rojos en los ganchos y bastones colgando
    for x in (3, 50, W - 4):
        put(cv, E(cv, x - 3, 4, 3, 2), 'k1'); put(cv, E(cv, x + 3, 4, 3, 2), 'k1'); put(cv, E(cv, x, 4, 1.5, 1.5), 'k2')
    for x in (16, 34, 66, 84):
        if x < W - 4:
            t = ((x - 2) % 48) / 48
            y = int(6 + 12 * 4 * t * (1 - t))
            for d in range(9):
                put(cv, R(cv, x, y + d, x + 2, y + d + 1), 'cl0' if (d // 2) % 2 else 'k1')
            put(cv, R(cv, x + 2, y, x + 4, y + 1), 'k1')
            put(cv, R(cv, x + 3, y + 1, x + 4, y + 3), 'cl0')
    img = finish(cv)
    return img, {'capa': 'suelo', 'sombra': False, 'choque': None}


def corona():
    W, H = 34, 38
    cv = C(W, H)
    c = 17
    ring = E(cv, c, 17, 15, 15) & ~E(cv, c, 17, 8, 8)
    put(cv, ring, 'e2')
    ys, xs = grid(W, H)
    ang = np.arctan2(ys - 17, xs - c)
    put(cv, ring & (np.sin(ang * 9) > 0.3), 'e1')
    put(cv, ring & (np.sin(ang * 9) > 0.8) & (ys < 17), 'e0')
    for a in np.linspace(0, 2 * np.pi, 7, endpoint=False):
        bx, by = c + 11.5 * np.cos(a + 0.3), 17 + 11.5 * np.sin(a + 0.3)
        put(cv, E(cv, bx, by, 1.6, 1.6), 'k1')
    # moño
    put(cv, E(cv, c - 5, 29, 5, 3.5), 'k1'); put(cv, E(cv, c + 5, 29, 5, 3.5), 'k2')
    put(cv, R(cv, c - 4, 30, c - 2, 37), 'k2'); put(cv, R(cv, c + 2, 30, c + 4, 36), 'k3')
    put(cv, E(cv, c, 29, 2, 2), 'k0')
    img = finish(cv)
    return img, {'capa': 'suelo', 'sombra': False, 'choque': None}


def maceta(cv, cx, y_top, w, h, ramp=('tc0', 'tc1', 'tc2', 'tc3')):
    put(cv, R(cv, cx - w / 2, y_top, cx + w / 2, y_top + h), ramp[1])
    put(cv, R(cv, cx + w / 2 - 3, y_top, cx + w / 2, y_top + h), ramp[2])
    put(cv, R(cv, cx - w / 2 - 1, y_top, cx + w / 2 + 1, y_top + 3), ramp[0])
    put(cv, R(cv, cx - w / 2 - 1, y_top + 2, cx + w / 2 + 1, y_top + 3), ramp[2])
    put(cv, E(cv, cx, y_top + 0.5, w / 2 - 1, 1.5), 'ch2')                  # tierra


def planta_maceta():
    W, H = 40, 52
    cv = C(W, H)
    cx = W / 2
    leaves = [(-12, 20, -0.6), (12, 20, 0.6), (-8, 10, -0.3), (8, 9, 0.3), (0, 6, 0), (-15, 30, -1.0), (15, 30, 1.0), (-4, 16, -0.1), (5, 16, 0.2)]
    for i, (dx, dy, tilt) in enumerate(leaves):
        m = E(cv, cx + dx, dy + 6, 6, 9, wob=0.05, seed=i)
        put(cv, m, 'e1' if i % 2 else 'e0')
        put(cv, rim(m, -1, -1) & m, 'e2')
        put(cv, R(cv, cx + dx, dy + 2, cx + dx + 1, dy + 12) & m, 'e2')    # nervio
    maceta(cv, cx, 36, 18, 14)
    img = finish(cv)
    return img, {'choque': [8, img.height - 10, img.width - 16, 10]}


def arbolito_navidad():
    W, H = 34, 60
    cv = C(W, H)
    cx = W / 2
    for i, (y, r) in enumerate(((8, 6), (18, 10), (28, 13), (37, 15))):
        tri = (np.abs(grid(W, H)[1] - cx) < (grid(W, H)[0] - (y - 9)) * (r / 11)) & (grid(W, H)[0] < y + 3) & (grid(W, H)[0] > y - 9)
        put(cv, tri, 'e2')
        put(cv, tri & (grid(W, H)[1] < cx - 1), 'e1')
        put(cv, tri & rim(tri, 0, -1), 'e3')
    rs = np.random.RandomState(2)
    for (x, y, k) in ((cx - 5, 18, 'k1'), (cx + 4, 25, 'or0'), (cx - 7, 31, 'bl1'), (cx + 7, 36, 'k1'), (cx - 1, 34, 'y1'), (cx + 2, 13, 'pk1'), (cx - 10, 39, 'or0')):
        put(cv, E(cv, x, y, 1.6, 1.6), k)
    put(cv, E(cv, cx, 2, 2.5, 2.5), 'y1')                                 # estrella
    put(cv, R(cv, cx - 2, 40, cx + 2, 46), 'b2')
    maceta(cv, cx, 45, 14, 12, ('cl0', 'cl1', 'cl2', 'cl3'))
    put(cv, R(cv, cx - 3, 50, cx + 3, 53), 'k1')                          # corazon en la maceta
    img = finish(cv)
    return img, {'choque': [7, img.height - 9, img.width - 14, 9]}


def flor_pascua():
    W, H = 30, 30
    cv = C(W, H)
    cx = W / 2
    for i, a in enumerate(np.linspace(0, 2 * np.pi, 7, endpoint=False)):
        put(cv, E(cv, cx + 7 * np.cos(a), 10 + 5 * np.sin(a), 4.5, 3.2, seed=i), 'e1')
    for i, a in enumerate(np.linspace(0.4, 2 * np.pi + 0.4, 6, endpoint=False)):
        m = E(cv, cx + 5 * np.cos(a), 9 + 3.5 * np.sin(a), 4, 2.8)
        put(cv, m, 'k1')
        put(cv, rim(m, -1, -1) & m, 'k2')
    put(cv, E(cv, cx, 9, 2, 1.5), 'y1')
    maceta(cv, cx, 17, 14, 11, ('m2', 'm3', 'm4', 'm5'))
    img = finish(cv)
    return img, {'choque': [6, img.height - 8, img.width - 12, 8]}


def florero():
    W, H = 14, 26
    cv = C(W, H)
    cx = W / 2
    put(cv, R(cv, cx, 4, cx + 1, 14), 'e2'); put(cv, R(cv, cx - 3, 6, cx - 2, 14), 'e2'); put(cv, R(cv, cx + 3, 5, cx + 4, 14), 'e2')
    for (x, y, k) in ((cx - 3, 5, 'or0'), (cx + 1, 3, 'k1'), (cx + 4, 6, 'y1')):
        put(cv, E(cv, x, y, 2.6, 2.4), k)
        cv.k[int(y), int(x)] = KID[k[0] + '0' if k[0] != 'o' else 'or0']
    vase = E(cv, cx, 19, 4.5, 5) | R(cv, cx - 2, 12, cx + 3, 17)
    put(cv, vase, 'gl1')
    put(cv, vase & (grid(W, H)[1] > cx + 1), 'gl2')
    put(cv, R(cv, cx - 3, 15, cx - 1, 21), 'gl0')
    img = finish(cv)
    return img, {'choque': None, 'sombra': False}


def candelabro():
    W, H = 24, 30
    cv = C(W, H)
    cx = W / 2
    put(cv, E(cv, cx, H - 4, 6, 2.2), 'y2')
    put(cv, R(cv, cx - 1, 14, cx + 1, H - 4), 'y2')
    put(cv, R(cv, cx - 8, 13, cx + 8, 15), 'y2')
    put(cv, R(cv, cx - 8, 13, cx + 8, 14), 'y1')
    for x in (cx - 8, cx, cx + 8):
        put(cv, R(cv, x - 1, 6, x + 2, 13), 'cl0')
        put(cv, R(cv, x + 1, 6, x + 2, 13), 'cl2')
        put(cv, E(cv, x + 0.5, 3, 1.3, 2.4), 'x1')
        cv.k[3, int(x)] = KID['x0']
    img = finish(cv)
    return img, {'choque': None, 'luces': '0,-2,70,#ffc978,24'}


def rama_blanca():
    W, H = 30, 88
    cv = C(W, H)
    pts = [(15, 86), (14, 60), (12, 40), (9, 22), (6, 6)]
    m = np.zeros((H, W), bool)
    from pt import grid as g2
    ys, xs = g2(W, H)
    for (ax, ay), (bx, by) in zip(pts[:-1], pts[1:]):
        for t in np.linspace(0, 1, 40):
            px, py = ax + (bx - ax) * t, ay + (by - ay) * t
            r = 2.2 if py > 40 else 1.5
            m |= (xs - px) ** 2 + (ys - py) ** 2 <= r * r
    for (ax, ay, bx, by) in ((14, 54, 24, 34), (12, 38, 3, 28), (19, 44, 26, 26), (10, 26, 16, 10)):
        for t in np.linspace(0, 1, 30):
            px, py = ax + (bx - ax) * t, ay + (by - ay) * t
            m |= (xs - px) ** 2 + (ys - py) ** 2 <= 1.0
    put(cv, m, 'cl1')
    put(cv, m & (xs > 14), 'cl2')
    for y in range(10, 84, 9):                                               # marcas del abedul
        put(cv, m & R(cv, 0, y, W, y + 1), 'm3')
    for i, (x, y) in enumerate(((24, 33), (3, 28), (26, 26), (16, 10), (6, 6), (20, 40), (8, 34), (13, 48))):
        cv.k[y, x] = KID[LUCES[i % len(LUCES)]]
    img = finish(cv)
    return img, {'choque': [img.width // 2 - 4, img.height - 6, 8, 6]}


OBJS = {
    'mostrador': mostrador,
    'vitrina-pasteles': vitrina,
    'estante-frascos': estante,
    'pizarra-menu': pizarra_menu,
    'ventana-redonda': ventana_redonda,
    'cuadro-paisaje': cuadro,
    'guirnalda-pared': guirnalda_pared,
    'corona-navidad': corona,
    'planta-maceta': planta_maceta,
    'arbolito-navidad': arbolito_navidad,
    'flor-pascua': flor_pascua,
    'florero-rosas': florero,
    'candelabro': candelabro,
    'rama-blanca': rama_blanca,
}
