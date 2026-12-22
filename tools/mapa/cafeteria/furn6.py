"""Cocina y cosas chicas de la cafeteria (version 2)."""
import numpy as np
from mueble import Art, ramp, top_face, front_face, panel, drawer, legs, lights
from furn5 import jar, mug, plant, whole_cake


def cocina_hornillas():
    W, Hh = 60, 58
    a = Art(W, Hh)
    legs(a, (4, W - 8), Hh - 6, Hh, 4, 'hierro')
    # cuerpo de hierro: tapa (arriba) y frente
    t = a.rect(1, 6, W - 1, 20)
    a.fill(t, 'hierro', 2)
    a.setl(a.edge(t, 't') & t, 1)
    for cx in (17, 43):                                                         # hornillas
        r = a.ell(cx, 13, 9, 5)
        a.fill(r, 'hierro', 4)
        a.fill(r & ~a.ell(cx, 13, 7, 3.6), 'hierro', 3)
        a.setl(a.ell(cx, 12.4, 7, 3.4) & ~a.ell(cx, 13, 7, 3.6), 1)
        a.fill(a.ell(cx, 13, 3, 1.6), 'naranja', 2)
    a.fill(a.rect(1, 2, W - 1, 7), 'hierro', 3)                                 # respaldo
    a.fill(a.rect(1, 2, W - 1, 3), 'hierro', 2)
    a.fill(a.rect(22, 0, 38, 3), 'metal', 2)                                    # barra para toallas
    fr = a.rect(1, 20, W - 1, Hh - 6)
    front_face(a, fr, 'hierro', lvl=2)
    a.fill(a.rect(1, 20, W - 1, 22), 'metal', 1)                                # canto cromado
    door = a.rrect(8, 25, W - 8, Hh - 10, 2)
    a.fill(door, 'hierro', 3)
    a.setl(door & a.edge(door, 'b'), 1)
    win = a.rrect(13, 29, W - 13, Hh - 15, 2)
    a.fill(win, 'fuego', 2)
    a.fill(win & (a.ys > Hh - 20), 'naranja', 2)
    a.fill(a.rect(16, Hh - 19, W - 16, Hh - 17) & win, 'chocolate', 2)          # bandeja con pan
    a.fill(a.ell(24, Hh - 20, 4, 2) | a.ell(36, Hh - 20, 4, 2), 'pan', 1)
    a.fill(a.rect(14, 30, 16, 32) & win, 'fuego', 0)
    a.fill(a.rect(16, 25, W - 16, 27), 'oro', 1); a.setl(a.rect(16, 26, W - 16, 27), 2)   # manija
    for x in (5, W - 7):                                                        # perillas
        a.fill(a.ell(x + 1, 24, 1.6, 1.6), 'oro', 1)
    img = a.img()
    return img, {'choque': [2, 4, img.width - 4, img.height - 4], 'orden_y': -(img.height - 8), 'luces': '0,-20,60,#ff8a3a,20'}


def alacena():
    W, Hh = 100, 44
    a = Art(W, Hh)
    body = a.rect(0, 4, W, Hh - 2)
    a.fill(body, 'roble', 2)
    a.fill(a.rect(0, 0, W, 5), 'roble', 1); a.setl(a.rect(0, 0, W, 1), 0)       # cornisa
    a.fill(a.rect(0, 4, W, 6), 'roble', 3)
    a.fill(a.rect(0, Hh - 3, W, Hh), 'roble', 3)
    n = 4; dw = W // n
    for i in range(n):
        x0 = i * dw + 2
        panel(a, x0, 8, x0 + dw - 4, Hh - 5, lvl=2)
        g = a.rect(x0 + 3, 11, x0 + dw - 7, Hh - 8)
        a.fill(g, 'vidrio', 3)
        a.fill(g & (a.ys == (11 + Hh - 8) // 2), 'roble', 2)                    # repisa interna
        mid = (11 + Hh - 8) // 2
        for k, x in enumerate(range(x0 + 4, x0 + dw - 9, 5)):                   # platos y tazas
            if i % 2 == 0:
                a.fill(a.ell(x + 2, mid - 4, 2.4, 3.4) & g, 'blanco', 1 + (k % 2))
            else:
                a.fill(a.rect(x, mid - 4, x + 3, mid) & g, ['rojo', 'azul', 'blanco'][k % 3], 2)
            a.fill(a.rect(x, Hh - 12, x + 4, Hh - 8) & g, ['blanco', 'celeste', 'crema'][k % 3], 1)
        a.fill(g & a.line([(x0 + 4, Hh - 9), (x0 + 12, 12)]), 'vidrio', 1)         # reflejo
        a.fill(a.rect(x0 + dw - 7 if i % 2 == 0 else x0 + 4, Hh - 14, x0 + dw - 6 if i % 2 == 0 else x0 + 5, Hh - 11), 'oro', 1)
    lights(a, 1, W - 1, 3, seed=6, sag=2)
    img = a.img()
    return img, {'choque': None, 'sombra': False}


def utensilios():
    W, Hh = 36, 34
    a = Art(W, Hh)
    a.fill(a.rect(0, 1, W, 4), 'hierro', 2); a.setl(a.rect(0, 1, W, 2), 1)
    for x in (2, W - 3):
        a.fill(a.rect(x, 0, x + 1, 5), 'hierro', 3)
    # sarten de cobre, cucharon, batidor, espatula, olla chica
    a.fill(a.rect(6, 4, 7, 14), 'hierro', 2)
    pan = a.ell(6.5, 21, 6, 6)
    a.fill(pan, 'cobre', 2); a.shade_round(pan, 6.5, 21, 6)
    a.fill(a.ell(6.5, 21, 4, 4), 'cobre', 3); a.setl(a.ell(5.5, 20, 2, 2), 1)
    a.fill(a.rect(14, 4, 15, 22), 'metal', 2)
    a.fill(a.ell(14.5, 24, 3, 2.4), 'metal', 2); a.setl(a.ell(13.5, 23.5, 1.4, 1), 0)
    a.fill(a.rect(20, 4, 21, 14), 'madera', 2)
    wh = a.ell(20.5, 20, 3, 6) & ~a.ell(20.5, 20, 2, 5)
    a.fill(wh | (a.rect(20, 14, 21, 26)), 'metal', 1)
    a.fill(a.rect(26, 4, 27, 15), 'madera', 2)
    a.fill(a.rrect(24, 15, 30, 22, 1), 'madera_cl', 1)
    a.fill(a.rect(32, 4, 33, 9), 'hierro', 2)
    pot = a.rect(28, 10, 36, 17)
    a.fill(pot, 'cobre', 2); a.setl(pot & (a.xs > 33), 3); a.fill(a.rect(28, 9, 36, 11), 'cobre', 1)
    img = a.img()
    return img, {'choque': None, 'sombra': False}


def lena():
    a = Art(36, 26)
    logs = [(7, 21), (17, 21), (27, 21), (12, 13), (22, 13), (17, 6)]
    for i, (x, y) in enumerate(logs):
        side = a.rect(x - 5, y - 4, x + 4, y + 4)
        e = a.ell(x + 0.5, y + 0.5, 5, 4.6)
        a.fill(e, 'madera_osc', 2)                                              # corteza
        a.setl(e & a.edge(e, 't'), 1)
        f = a.ell(x + 0.5, y + 0.5, 3.6, 3.3)
        a.fill(f, 'madera_cl', 1)                                               # corte con anillos
        a.setl(f & ~a.ell(x + 0.5, y + 0.5, 2.4, 2.2), 2)
        a.setl(a.ell(x + 0.5, y + 0.5, 1.2, 1.1), 2)
        a.setl(f & (a.xs > x + 1) & (a.ys > y + 1), 3)
    img = a.img()
    return img, {'choque': [3, img.height - 10, img.width - 6, 10]}


def saco_harina():
    a = Art(24, 30)
    body = a.poly([(4, 8), (20, 8), (23, 24), (21, 29), (3, 29), (1, 24)])
    a.fill(body, 'lana', 2)
    a.setl(body & (a.xs > 17), 3); a.setl(body & (a.xs < 5), 1)
    a.setl(a.edge(body, 'b') & body, 4)
    for x in (8, 15):                                                           # pliegues
        a.setl(body & (a.xs == x) & (a.ys > 10) & (a.ys < 22), 3)
    top = a.ell(12, 8, 8, 3.4)
    a.fill(top, 'lana', 1)
    a.fill(a.ell(12, 7.5, 6, 2.4), 'blanco', 1)                                 # harina
    a.fill(a.ell(11, 5.5, 3.5, 2), 'blanco', 0)
    a.fill(a.rect(4, 10, 20, 12), 'lana', 3)                                    # cuerda
    lab = a.rect(7, 15, 17, 24)
    a.fill(lab, 'papel', 1)
    a.fill(a.pix([(12, 17), (11, 18), (13, 18), (10, 19), (14, 19), (12, 19), (12, 20), (12, 21)]), 'rojo', 2)   # espiga
    a.fill(a.ell(19, 28, 3, 1.4), 'blanco', 0)
    img = a.img()
    return img, {'choque': [3, img.height - 10, img.width - 6, 10]}


def barril():
    W, Hh = 26, 36
    a = Art(W, Hh)
    body = a.ell(13, 18, 12.5, 18) & a.rect(0, 4, W, Hh - 2) | a.rect(2, 4, W - 2, Hh - 3)
    body = a.rect(1, 4, W - 1, Hh - 3) | a.ell(13, 18, 12.6, 17)
    body &= a.ell(13, 18, 13, 19)
    a.fill(body, 'madera', 2)
    for x in range(3, W - 2, 4):                                                # duelas
        a.setl(body & (a.xs == x), 3)
    a.setl(body & (a.xs < 5), 1); a.setl(body & (a.xs > W - 6), 3)
    for y in (9, 26):                                                           # aros
        hp = a.rect(0, y, W, y + 3) & body
        a.fill(hp, 'hierro', 2); a.setl(hp & (a.ys == y), 1); a.setl(hp & (a.xs > W - 6), 3)
    bot = a.ell(13, Hh - 3.5, 11.5, 3) & ~a.rect(0, 0, W, Hh - 4)
    a.fill(bot, 'madera', 3)
    top = a.ell(13, 5, 11.5, 4.5)
    top_face(a, top, 'madera_cl', seed=6, horiz=True, planks=[3, 5, 7])
    a.fill(top & ~a.ell(13, 5, 10, 3.5), 'hierro', 2)
    img = a.img()
    return img, {'choque': [3, img.height - 10, img.width - 6, 10]}


def arco_piedra():
    W, Hh = 90, 104
    a = Art(W, Hh)
    outer = a.rect(0, 30, W, Hh) | a.ell(W / 2, 32, 45, 32)
    inner = a.rect(16, 34, W - 16, Hh) | a.ell(W / 2, 36, 29, 22)
    m = outer & ~inner
    a.fill(m, 'piedra', 3)
    rs = np.random.RandomState(5)
    # piedras de las jambas
    for side in (0, 1):
        x0 = 0 if side == 0 else W - 16
        y = 40; k = 0
        while y < Hh:
            hh = rs.randint(7, 10)
            ww = 16
            s = a.rrect(x0 + 1 + (k % 2), y + 1, x0 + ww - 1 + (k % 2) - 1, y + hh, 1) & m
            a.fill(s, 'piedra', 2); a.setl(s & a.edge(s, 't'), 1); a.setl(s & a.edge(s, 'b'), 3)
            y += hh; k += 1
    # dovelas radiales del arco
    cx, cy = W / 2, 36
    ang = np.arctan2(a.ys + 0.5 - cy, a.xs + 0.5 - cx)
    rad = np.hypot((a.xs + 0.5 - cx) / 1.0, (a.ys + 0.5 - cy) * 1.4)
    seg = np.floor((ang + np.pi) / (np.pi / 9)).astype(int)
    arch = m & (a.ys < 42)
    for s_ in np.unique(seg[arch]):
        sm = arch & (seg == s_) & (rad > 30) & (rad < 44)
        a.fill(sm, 'piedra', 2 if s_ % 2 else 1)
        a.setl(sm & a.edge(sm, 'b'), 3)
    a.fill(a.ell(cx, 4, 6, 4) & m, 'piedra', 1)                                 # clave
    # nieve/guirnalda sobre el arco
    band = np.zeros((Hh, W), bool)
    for x in range(6, W - 6):
        y = int(cy - np.sqrt(max(0, 1 - ((x - cx) / 40) ** 2)) * 28)
        band |= a.ell(x + 0.5, y + 1, 2.4, 2.2)
    a.fill(band & ~inner, 'pino', 2)
    a.setl(band & a.edge(band, 't'), 1)
    for x in range(8, W - 8, 7):
        y = int(cy - np.sqrt(max(0, 1 - ((x - cx) / 40) ** 2)) * 28)
        a.fill(a.pix([(x, y + 2)]), ['rojo', 'amarillo', 'azul'][(x // 7) % 3], 0)
    img = a.img()
    return img, {'choque': None, 'sombra': False}


def nevera():
    W, Hh = 34, 64
    a = Art(W, Hh)
    mint = 'celeste'
    body = a.rrect(1, 4, W - 1, Hh - 2, 4)
    a.fill(body, mint, 2)
    a.setl(body & (a.xs < 5), 1); a.setl(body & (a.xs > W - 5), 3)
    top = a.rrect(1, 0, W - 1, 8, 4)
    a.fill(top & (a.ys < 6), mint, 1)
    a.fill(a.rect(2, 22, W - 2, 24), mint, 4)                                   # separacion de puertas
    for y0, y1 in ((10, 18), (28, 40)):                                         # manijas cromadas
        a.fill(a.rect(W - 8, y0, W - 6, y1), 'metal', 1); a.setl(a.rect(W - 7, y0, W - 6, y1), 2)
    a.fill(a.rect(1, Hh - 4, W - 1, Hh - 2), 'metal', 2)
    for x in (3, W - 6):
        a.fill(a.rect(x, Hh - 2, x + 3, Hh), 'hierro', 2)
    # imanes y una nota
    a.fill(a.rect(6, 30, 13, 38), 'papel', 1); a.fill(a.rect(7, 32, 12, 33), 'azul', 2); a.fill(a.rect(7, 35, 11, 36), 'azul', 2)
    a.fill(a.ell(9.5, 29.5, 1.2, 1.2), 'rojo', 1)
    a.fill(a.ell(9, 12, 2, 2), 'amarillo', 1); a.fill(a.ell(15, 14, 1.6, 1.6), 'verde', 1)
    a.fill(a.rect(4, 46, 16, 50), 'rojo', 2)                                     # logo
    a.fill(a.rect(5, 47, 15, 48), 'blanco', 1)
    img = a.img()
    return img, {'choque': [1, img.height - 14, img.width - 2, 14], 'orden_y': 0}


def estante_cocina():
    W, Hh = 64, 44
    a = Art(W, Hh)
    for y in (18, 40):
        t = a.rect(0, y - 3, W, y)
        top_face(a, t, 'roble', seed=y)
        a.fill(a.rect(0, y, W, y + 2), 'roble', 3)
    for x in (4, W - 8):
        a.fill(a.poly([(x, 20), (x + 4, 20), (x + 4, 25), (x + 2, 25)]), 'hierro', 2)
        a.fill(a.poly([(x, 42), (x + 4, 42), (x + 4, 44), (x + 2, 44)]), 'hierro', 2)
    yb = 16
    for k, (c, l) in enumerate((('rojo', 'oro'), ('verde', 'rojo'), ('mostaza', 'verde'), ('chocolate', 'oro'), ('naranja', 'rojo'))):
        jar(a, 3 + k * 8, yb, 6, 7 + (k % 2) * 2, c, l)
    for k in range(3):                                                          # platos parados
        e = a.ell(47 + k * 5, yb - 5, 3, 5)
        a.fill(e, 'blanco', 1 + (k % 2)); a.fill(a.ell(47 + k * 5, yb - 5, 1.6, 3), 'azul', 2)
    yb = 38
    pot = a.rect(3, yb - 9, 17, yb)
    a.fill(pot, 'cobre', 2); a.setl(pot & (a.xs > 13), 3); a.setl(pot & (a.xs < 6), 1)
    a.fill(a.rect(2, yb - 10, 18, yb - 8), 'cobre', 1)
    a.fill(a.rect(0, yb - 7, 3, yb - 5) | a.rect(17, yb - 7, 20, yb - 5), 'cobre', 3)
    for k in range(3):
        mug(a, 24 + k * 8, yb, ['blanco', 'rojo', 'verde'][k])
    a.fill(a.ell(52, yb - 3, 8, 3.4), 'pan', 2)                                  # canasta con pan
    a.fill(a.ell(50, yb - 6, 3, 2) | a.ell(55, yb - 6, 3, 2), 'pan', 1)
    a.setl(a.rect(44, yb - 2, 60, yb) & (a.l == 2) & (a.xs % 2 == 0), 3)
    img = a.img()
    return img, {'choque': None, 'sombra': False}


def caja_manzanas():
    W, Hh = 30, 24
    a = Art(W, Hh)
    fr = a.rect(0, 9, W, Hh)
    a.fill(fr, 'madera_cl', 2)
    for y in (9, 15, 20):
        a.setl(fr & (a.ys == y), 3)
    a.grain(fr, seed=4, dens=0.25, knots=False)
    a.fill(a.rect(1, 2, W - 1, 10), 'madera', 3)                                # adentro
    rs = np.random.RandomState(1)
    for k in range(9):
        x, y = 4 + (k % 5) * 5 + (k // 5) * 2, 6 + (k // 5) * 2 - (k % 2)
        e = a.ell(x + 0.5, y + 0.5, 2.6, 2.4)
        c = 'rojo' if k % 3 else 'verde'
        a.fill(e, c, 2); a.setl(e & a.edge(e, 't'), 1); a.fill(a.pix([(x - 1, y - 1)]), c, 0)
    a.fill(a.rect(10, 13, 20, 17), 'papel', 1)
    a.fill(a.pix([(13, 14), (14, 15), (15, 14), (16, 15), (17, 14)]), 'rojo', 2)
    img = a.img()
    return img, {'choque': [1, img.height - 10, img.width - 2, 10]}


def sacos_cafe():
    a = Art(30, 26)
    for i, (x0, w, h) in enumerate(((0, 16, 22), (13, 16, 18))):
        yb = 26
        b = a.rrect(x0, yb - h, x0 + w, yb, 3)
        a.fill(b, 'lana', 2 + i)
        a.setl(b & (a.xs > x0 + w - 4), 3 + i); a.setl(a.edge(b, 'b') & b, 4)
        a.fill(a.ell(x0 + w / 2, yb - h + 1, w / 2 - 1, 2.4), 'chocolate', 2)     # granos
        a.fill(a.pix([(x0 + 5, yb - h), (x0 + 8, yb - h + 1), (x0 + 10, yb - h)]), 'chocolate', 1)
        lab = a.rect(x0 + 4, yb - h + 7, x0 + w - 4, yb - h + 13)
        a.fill(lab, 'papel', 1)
        a.fill(a.ell(x0 + w / 2, yb - h + 10, 2, 1.6), 'chocolate', 2)
    img = a.img()
    return img, {'choque': [2, img.height - 8, img.width - 4, 8]}


def lampara_pie():
    a = Art(20, 56)
    a.fill(a.ell(10, 54, 7, 2.2), 'oro', 2); a.setl(a.ell(9, 53.5, 4, 1), 1)
    pole = a.rect(9, 14, 11, 54)
    a.fill(pole, 'oro', 2); a.setl(pole & (a.xs == 9), 1)
    shade = a.poly([(4, 16), (16, 16), (19, 3), (1, 3)])
    a.fill(shade, 'crema', 0)
    a.setl(shade & (a.xs > 14), 1); a.setl(a.edge(shade, 'b') & shade, 2)
    a.fill(a.rect(1, 2, 19, 4), 'crema', 1)
    a.fill(a.rect(2, 13, 18, 14) & shade, 'rojo', 2)
    img = a.img()
    return img, {'choque': [5, img.height - 5, 10, 5], 'luces': '0,-44,70,#ffd49a,40'}


# ------------------------------------------------------------------ cosas chicas de mesa
def taza_cafe():
    a = Art(14, 12)
    a.fill(a.ell(7, 9.5, 6.5, 2.4), 'blanco', 2); a.setl(a.ell(6, 9, 4, 1.2), 1)
    cup = a.rect(3, 3, 10, 9) | a.ell(6.5, 9, 3.5, 1.4)
    a.fill(cup, 'rojo', 2); a.setl(cup & (a.xs == 3), 1); a.setl(cup & (a.xs >= 9), 3)
    a.fill(a.rect(3, 5, 10, 6) & cup, 'blanco', 1)
    a.fill(a.ell(6.5, 3, 3.5, 1.4), 'chocolate', 2); a.fill(a.pix([(5, 3)]), 'crema', 1)
    a.fill(a.pix([(10, 4), (11, 5), (11, 6), (10, 7)]), 'rojo', 3)
    a.fill(a.pix([(5, 0), (7, 1)]), 'blanco', 0)                               # vapor
    img = a.img()
    return img, {'choque': None, 'sombra': False}


def tetera():
    a = Art(22, 16)
    body = a.ell(10, 9.5, 7, 5.5)
    a.fill(body, 'blanco', 1); a.shade_round(body, 10, 9.5, 7, base=1)
    a.fill(a.rect(3, 9, 18, 10) & body, 'azul', 2)                             # banda azul
    a.fill(a.pix([(6, 7), (10, 6), (14, 7)]), 'azul', 2)
    a.fill(a.ell(10, 4.5, 3.5, 1.4), 'blanco', 2); a.fill(a.ell(10, 3, 1.3, 1.2), 'azul', 1)
    a.fill(a.line([(16, 10), (20, 6)], 2), 'blanco', 2)
    a.fill(a.pix([(3, 7), (2, 8), (2, 10), (3, 11)]), 'blanco', 3)
    img = a.img()
    return img, {'choque': None, 'sombra': False}


def cafetera():
    a = Art(28, 30)
    body = a.poly([(6, 6), (20, 6), (22, 24), (4, 24)])
    a.fill(body, 'metal', 2); a.setl(body & (a.xs < 8), 1); a.setl(body & (a.xs > 18), 3)
    a.fill(a.rect(5, 12, 21, 14) & body, 'hierro', 2)                           # cintura (moka)
    a.fill(a.ell(13, 6, 7, 2), 'metal', 1); a.fill(a.ell(13, 4.5, 2, 1.2), 'hierro', 2)
    a.fill(a.poly([(20, 7), (25, 4), (24, 8)]), 'metal', 2)
    a.fill(a.rect(1, 9, 5, 11) | a.rect(1, 9, 3, 20) | a.rect(1, 18, 5, 20), 'negro', 2)
    a.fill(a.ell(13, 26, 11, 3), 'hierro', 3)                                    # hornalla
    a.fill(a.ell(13, 25, 9, 2), 'hierro', 2)
    a.fill(a.pix([(9, 0), (11, 1), (15, 0), (17, 2)]), 'blanco', 0)
    img = a.img()
    return img, {'choque': None, 'sombra': False}


def pastel_entero():
    a = Art(24, 22)
    a.fill(a.ell(12, 18.5, 11, 3), 'blanco', 2); a.setl(a.ell(11, 18, 7, 1.4), 1)
    a.fill(a.rect(11, 18, 13, 22), 'blanco', 3)
    whole_cake(a, 12, 18, 16, 'rosa', 'blanco')
    a.fill(a.rect(5, 13, 19, 14) & (a.m > 0), 'crema', 1)
    a.fill(a.pix([(12, 7), (12, 8)]), 'fuego', 0); a.fill(a.rect(11, 9, 13, 12), 'azul', 1)   # velita
    img = a.img()
    return img, {'choque': None, 'sombra': False}


def cupcakes():
    a = Art(26, 14)
    a.fill(a.ell(13, 11.5, 12.5, 2.4), 'blanco', 2)
    for k, (c, f) in enumerate((('azul', 'rosa'), ('rosa', 'blanco'), ('verde', 'chocolate'))):
        x = 3 + k * 7
        a.fill(a.poly([(x, 6), (x + 6, 6), (x + 5, 11), (x + 1, 11)]), c, 2)
        a.setl(a.poly([(x, 6), (x + 6, 6), (x + 5, 11), (x + 1, 11)]) & (a.xs % 2 == 0), 3)
        e = a.ell(x + 3, 5, 3.6, 2.6)
        a.fill(e, f, 1); a.setl(e & a.edge(e, 't'), 0)
        a.fill(a.pix([(x + 3, 2)]), 'rojo', 1)
    img = a.img()
    return img, {'choque': None, 'sombra': False}


def cesta_pan():
    a = Art(28, 18)
    bask = a.ell(14, 12, 13, 5.5)
    a.fill(bask, 'pan', 2)
    for x in range(1, 28):
        a.setl(bask & (a.xs == x) & ((a.ys + x) % 3 == 0), 3)
    a.fill(a.ell(14, 9, 11.5, 3.5), 'madera', 3)
    for x, y, r in ((8, 7, 4.5), (15, 6, 5), (21, 8, 4)):
        e = a.ell(x, y, r, 2.6)
        a.fill(e, 'pan', 1); a.setl(e & a.edge(e, 't'), 0)
        a.setl(a.pix([(x - 1, y), (x + 1, y - 1)]), 3)
    a.fill(a.rect(12, 12, 16, 14), 'rojo', 2)                                   # pano a cuadros
    img = a.img()
    return img, {'choque': None, 'sombra': False}


def galletas():
    a = Art(22, 11)
    a.fill(a.ell(11, 7.5, 10.5, 3), 'blanco', 2); a.setl(a.ell(10, 7, 7, 1.6), 1)
    for x, y in ((6, 6), (11, 5), (16, 6), (9, 3), (14, 3)):
        e = a.ell(x + 0.5, y + 0.5, 3, 1.8)
        a.fill(e, 'pan', 1); a.setl(e & a.edge(e, 'b'), 2)
        a.fill(a.pix([(x, y), (x + 1, y + 1)]), 'chocolate', 2)
    img = a.img()
    return img, {'choque': None, 'sombra': False}


def molinillo():
    a = Art(14, 20)
    box = a.rect(2, 10, 12, 20)
    a.fill(box, 'madera', 2); a.setl(box & (a.xs > 9), 3)
    a.fill(a.rect(4, 15, 10, 17), 'madera_osc', 2); a.fill(a.pix([(7, 16)]), 'oro', 1)
    a.fill(a.rect(1, 9, 13, 11), 'madera', 1)
    a.fill(a.poly([(3, 9), (11, 9), (9, 5), (5, 5)]), 'metal', 2)
    a.fill(a.rect(6, 1, 8, 5), 'metal', 1)
    a.fill(a.line([(7, 2), (12, 1)]), 'hierro', 2); a.fill(a.ell(12.5, 2.5, 1.2, 1.2), 'madera_osc', 1)
    img = a.img()
    return img, {'choque': None, 'sombra': False}


def olla():
    frames = []
    for f in range(3):
        a = Art(20, 20)
        pot = a.rect(3, 9, 17, 18) | a.ell(10, 18, 7, 1.6)
        a.fill(pot, 'cobre', 2); a.setl(pot & (a.xs > 13), 3); a.setl(pot & (a.xs < 6), 1)
        a.fill(a.ell(10, 9, 7, 2.4), 'cobre', 1)
        a.fill(a.ell(10, 9, 5.6, 1.6), 'naranja', 2)                            # sopa
        a.fill(a.rect(0, 11, 3, 13) | a.rect(17, 11, 20, 13), 'cobre', 3)
        for k in range(2):                                                      # vapor animado
            y0 = 6 - k * 3 - f
            x0 = 7 + k * 5 + (f % 2)
            a.fill(a.pix([(x0, y0), (x0 + 1, y0 - 1)]) & (a.ys >= 0), 'blanco', 0)
        frames.append(a)
    from PIL import Image
    imgs = [fr.img() for fr in frames]
    w = max(i.width for i in imgs); h = max(i.height for i in imgs)
    out = []
    for im in imgs:
        c = Image.new('RGBA', (w, h)); c.alpha_composite(im, ((w - im.width) // 2, h - im.height)); out.append(c)
    return out, {'choque': None, 'sombra': False}


OBJS = {
    'cocina-hornillas': cocina_hornillas, 'alacena': alacena, 'utensilios': utensilios, 'lena': lena,
    'saco-harina': saco_harina, 'barril': barril, 'arco-piedra': arco_piedra, 'nevera': nevera,
    'estante-cocina': estante_cocina, 'caja-manzanas': caja_manzanas, 'sacos-cafe': sacos_cafe,
    'lampara-pie': lampara_pie, 'taza-cafe': taza_cafe, 'tetera': tetera, 'cafetera': cafetera,
    'pastel-entero': pastel_entero, 'cupcakes': cupcakes, 'cesta-pan': cesta_pan, 'galletas': galletas,
    'molinillo': molinillo, 'olla': olla,
}
