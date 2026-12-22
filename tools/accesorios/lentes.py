"""Lentes rediseñados (reemplazan a los de accesorios_diseno.py) (grises: el juego los tiñe). Alineados con parado.png: ojo izq x34-42, der x46-52, filas 26-31.
python tools/accesorios/lentes.py assets/sprites/ropa/lentes"""
import os, sys
import numpy as np
from PIL import Image
F = (52, 52, 58)      # montura (oscuro)
F2 = (96, 96, 102)    # montura media / sombra
L = (110, 110, 116)   # vidrio oscuro
L2 = (150, 150, 156)  # vidrio medio
S = (236, 236, 240)   # brillo
W = (255, 255, 255)

class C:
    def __init__(s): s.a = np.zeros((80, 80, 4), np.uint8)
    def p(s, x, y, c):
        s.a[y, x, :3] = c; s.a[y, x, 3] = 255
    def h(s, x0, x1, y, c):
        for x in range(x0, x1 + 1): s.p(x, y, c)
    def v(s, x, y0, y1, c):
        for y in range(y0, y1 + 1): s.p(x, y, c)
    def ring(s, cx, cy, rx, ry, c, fill=None):
        ys, xs = np.mgrid[0:80, 0:80]
        d = ((xs + 0.5 - cx) / rx) ** 2 + ((ys + 0.5 - cy) / ry) ** 2
        inside = d <= 1
        if fill is not None:
            s.a[inside, :3] = fill; s.a[inside, 3] = 255
        edge = inside & ~(np.roll(inside, 1, 0) & np.roll(inside, -1, 0) & np.roll(inside, 1, 1) & np.roll(inside, -1, 1))
        s.a[edge, :3] = c; s.a[edge, 3] = 255
        return inside
    def img(s): return Image.fromarray(s.a)

def arm(c, y=28):
    c.h(29, 33, y, F)          # patilla hacia la oreja

def rectangulares():
    c = C()
    for x0, x1 in ((33, 43), (45, 54)):
        c.h(x0, x1, 26, F); c.h(x0, x1, 32, F); c.v(x0, 26, 32, F); c.v(x1, 26, 32, F)
        c.p(x0 + 1, 27, S); c.p(x0 + 2, 27, S)         # brillo en la esquina
    c.h(44, 44, 27, F); arm(c, 27)
    return c.img()

def redondos():
    c = C()
    c.ring(38.5, 29.5, 5.2, 4.1, F); c.ring(49.6, 29.5, 4.9, 4.1, F)
    c.p(36, 27, S); c.p(47, 27, S)
    c.h(44, 44, 28, F); arm(c, 28)
    return c.img()

def grandes():
    c = C()
    ys, xs = np.mgrid[0:80, 0:80]
    for cx, rx in ((38.5, 6.3), (49.8, 5.8)):
        d = ((xs + 0.5 - cx) / rx) ** 2 + ((ys + 0.5 - 29.2) / 4.9) ** 2
        c.a[d <= 1, :3] = F; c.a[d <= 1, 3] = 255
        d2 = ((xs + 0.5 - cx) / (rx - 1.8)) ** 2 + ((ys + 0.5 - 29.2) / 3.2) ** 2
        c.a[d2 <= 1] = 0                                   # vidrio claro: se ven los ojos
    c.p(35, 27, S); c.p(46, 27, S)
    c.h(44, 44, 28, F); c.h(29, 32, 28, F)
    return c.img()

def de_sol():
    c = C()
    # dos cristales grandes de aviador, oscuros, con dos rayas de brillo
    for cx, rx in ((38.4, 5.4), (49.8, 5.0)):
        ys, xs = np.mgrid[0:80, 0:80]
        d = ((xs + 0.5 - cx) / rx) ** 2 + ((ys + 0.5 - 28.6) / 3.6) ** 2
        top = (ys == 26) & (np.abs(xs + 0.5 - cx) <= rx)
        m = ((d <= 1) & (ys >= 26)) | top
        c.a[m, :3] = L; c.a[m, 3] = 255
        edge = m & ~(np.roll(m, 1, 0) & np.roll(m, -1, 0) & np.roll(m, 1, 1) & np.roll(m, -1, 1))
        c.a[edge, :3] = F
        x0 = int(cx - rx + 2)
        for k in range(3):
            c.p(x0 + k + 1, 29 - k, S if k else L2)
        c.p(x0 + 4, 30, L2); c.p(x0 + 5, 29, L2)
    c.h(44, 44, 27, F); c.h(29, 32, 27, F)
    return c.img()

def pixel():
    c = C()
    c.h(29, 54, 27, F)                                   # barra de arriba
    for x0, x1 in ((34, 43), (46, 54)):
        c.h(x0, x1, 28, F); c.h(x0 + 1, x1 - 1, 29, F); c.h(x0 + 2, x1 - 2, 30, F)
        for (dx, dy) in ((2, 28), (3, 29), (4, 28), (5, 29)):    # brillo de pixeles (2x2 en diagonal)
            pass
        c.p(x0 + 1, 28, W); c.p(x0 + 2, 29, W); c.p(x0 + 3, 28, W); c.p(x0 + 4, 29, W)
    return c.img()

def deportivos():
    c = C()
    ys, xs = np.mgrid[0:80, 0:80]
    # una sola pieza envolvente: borde de arriba recto, abajo con dos curvas
    m = (ys >= 26) & (ys <= 31) & (xs >= 32) & (xs <= 55)
    lo = 31 - ((np.abs(xs - 44) <= 1) * 3) - ((np.abs(xs - 44) == 2) * 2) - ((np.abs(xs - 44) == 3) * 1)
    m &= ys <= lo
    m &= ~((xs == 32) & (ys >= 30)) & ~((xs == 55) & (ys >= 29))
    c.a[m, :3] = L; c.a[m, 3] = 255
    edge = m & ~(np.roll(m, 1, 0) & np.roll(m, -1, 0) & np.roll(m, 1, 1) & np.roll(m, -1, 1))
    c.a[edge, :3] = F
    for k in range(4):
        c.p(36 + k, 30 - k, S); c.p(38 + k, 30 - k, L2)
        c.p(48 + k, 30 - k, S) if 48 + k < 55 else None
    c.h(28, 31, 27, F)
    return c.img()

def media_montura():
    c = C()
    for x0, x1 in ((33, 43), (45, 54)):
        c.h(x0, x1, 26, F); c.h(x0, x1, 27, F2)           # barra gruesa arriba
        c.p(x0, 28, F2); c.p(x1, 28, F2)
        c.h(x0 + 1, x1 - 1, 31, L2)                        # hilo fino abajo
        c.p(x0, 30, L2); c.p(x0, 29, L2); c.p(x1, 30, L2); c.p(x1, 29, L2)
    c.h(44, 44, 27, F); arm(c, 27)
    return c.img()

def ovalados():
    c = C()
    for cx, rx in ((38.5, 4.0), (49.6, 3.6)):
        c.ring(cx, 29.6, rx, 2.4, F, fill=L)
        c.p(int(cx) - 2, 29, S); c.p(int(cx) - 1, 29, S)
    c.h(43, 45, 29, F); c.h(29, 33, 28, F)
    return c.img()

def monoculo():
    c = C()
    c.ring(49.4, 29.4, 4.4, 3.7, F)
    c.p(47, 27, S)
    for k, (x, y) in enumerate(((53, 32), (54, 33), (54, 34), (55, 35), (55, 36), (55, 37), (54, 38))):
        c.p(x, y, F2 if k % 2 else F)
    return c.img()

ITEMS = [('1-lentes-rectangulares', rectangulares), ('2-lentes-redondos', redondos), ('3-lentes-de-sol', de_sol),
         ('4-lentes-pixel', pixel), ('5-lentes-grandes', grandes), ('6-lentes-deportivos', deportivos),
         ('7-media-montura', media_montura), ('8-lentes-ovalados', ovalados), ('9-monoculo', monoculo)]

if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    for n, f in ITEMS:
        f().save(os.path.join(out, n + '.png'))
