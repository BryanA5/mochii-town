"""Paisaje de la montana: cielo, nubes, cerros, bosque y pueblito (lo usan el fondo de la carrera y la cima)."""
import numpy as np
from PIL import Image, ImageDraw
from iso import curva

CIELO = ['#5fa8e4', '#79bbee', '#97cdf5', '#b8dff9', '#d6edfb']
NUBE = ['#ffffff', '#eef4fd', '#d6e2f6', '#b9caea']
LEJOS = dict(l='#a8bfe4', s='#8aa3d2', n='#f2f7ff', ns='#d0ddf4')
MEDIO = dict(l='#8ba3d0', s='#6c83b8', n='#f6f9ff', ns='#c3d1ee')
CERCA = dict(l='#7488bb', s='#55679e', n='#ffffff', ns='#b7c7ea')
hx = lambda c: tuple(int(c.lstrip('#')[i:i + 2], 16) for i in (0, 2, 4)) + (255,)


class Lienzo:
    def __init__(self, w, h, bg=None):
        self.im = Image.new('RGBA', (w, h), hx(bg) if bg else (0, 0, 0, 0)); self.w, self.h = w, h
        self.d = ImageDraw.Draw(self.im)

    def poly(self, pts, c):
        self.d.polygon([(int(round(x)), int(round(y))) for x, y in pts], fill=hx(c))

    def ell(self, x, y, rx, ry, c):
        self.d.ellipse((round(x - rx), round(y - ry), round(x + rx), round(y + ry)), fill=hx(c))

    def rect(self, x0, y0, x1, y1, c):
        self.d.rectangle((x0, y0, x1 - 1, y1 - 1), fill=hx(c))


def cielo(L, y1, seed=1):
    """bandas planas con el borde ondulado (sin degradado)"""
    rs = np.random.RandomState(seed); L.rect(0, 0, L.w, L.h, CIELO[0])
    for i, c in enumerate(CIELO[1:], 1):
        y = y1 * (i / len(CIELO)) ** .9; ph = rs.uniform(0, 6, 3)
        xs = np.arange(0, L.w + 8, 4)
        pts = [(x, y + 5 * np.sin(x / 91 + ph[0]) + 3 * np.sin(x / 37 + ph[1])) for x in xs]
        L.poly(pts + [(L.w + 8, L.h), (0, L.h)], c)


def nube(L, x, y, w, seed, h=None):
    rs = np.random.RandomState(seed); h = h or w * .34
    n = max(4, int(w / 22)); B = []
    for i in range(n):
        t = (i + .5) / n; r = h * (.35 + .62 * np.sin(np.pi * t)) * rs.uniform(.8, 1.15)
        B.append((x - w / 2 + w * t + rs.uniform(-4, 4), y - r * .55, max(6, r * .72)))
    m = Image.new('L', (L.w, L.h)); md = ImageDraw.Draw(m)
    for bx, by, r in B:
        md.ellipse((bx - r * 1.15, by - r, bx + r * 1.15, by + r), fill=255)
    md.rectangle((0, int(y), L.w, L.h), fill=0)
    M = np.asarray(m) > 0
    A = np.array(L.im)
    A[M] = hx(NUBE[2])
    for dx, dy, k, c in ((-1, -4, .93, NUBE[1]), (-3, -8, .74, NUBE[0])):
        q = Image.new('L', (L.w, L.h)); qd = ImageDraw.Draw(q)
        for bx, by, r in B:
            qd.ellipse((bx - r * 1.15 * k + dx, by - r * k + dy, bx + r * 1.15 * k + dx, by + r * k + dy), fill=255)
        A[(np.asarray(q) > 0) & M] = hx(c)
    ys, xs = np.mgrid[0:L.h, 0:L.w]
    A[M & (ys > y - 5)] = hx(NUBE[3])
    A[M & (ys > y - 5) & (np.sin(xs / 9 + seed) > .1) & (ys < y - 2)] = hx(NUBE[2])
    L.im = Image.fromarray(A); L.d = ImageDraw.Draw(L.im)


def cerro(L, px, py, w, base, pal, seed, corta=.38):
    """un pico: cara con luz a la izquierda, sombra a la derecha, nieve arriba con borde en zigzag"""
    rs = np.random.RandomState(seed); H = base - py
    def lado(s, n=7):
        pts = [(px, py)]
        for i in range(1, n + 1):
            t = i / n; pts.append((px + s * w / 2 * (t ** .92) + rs.uniform(-w, w) * .018, py + H * t + rs.uniform(-1, 1) * H * .02))
        return pts
    izq, der = lado(-1), lado(1)
    arista = [(px, py)] + [(px + rs.uniform(-.02, .11) * w * (1 if i % 2 else .2), py + H * i / 7) for i in range(1, 8)]
    L.poly(izq + arista[::-1], pal['l']); L.poly(der + arista[::-1], pal['s'])
    for _ in range(4):                                     # contrafuertes
        t = rs.uniform(.35, .75); x0 = px - w * .5 * t * rs.uniform(.15, .75); y0 = py + H * t
        L.poly([(x0, y0), (x0 + w * .05, y0 + H * .05), (x0 + w * .03, y0 + H * .3), (x0 - w * .015, y0 + H * .2)], pal['s'])
    for _ in range(3):
        t = rs.uniform(.4, .8); x0 = px + w * .5 * t * rs.uniform(.3, .8); y0 = py + H * t
        L.poly([(x0, y0), (x0 + w * .035, y0 + H * .1), (x0 - w * .03, y0 + H * .24)], pal['l'])
    # nieve
    zz = lambda s: [(px + s * w / 2 * (corta * f) ** .92 * 1.0 if f == 1 else px + s * w / 2 * corta * f, py + H * corta * (1 if k % 2 else .68) * (1 if f < 1 else .96)) for k, f in enumerate(np.linspace(0.1, 1, 7))]
    a, b = zz(-1), zz(1)
    sn = Lienzo(L.w, L.h)
    sn.poly([(px, py - 1)] + [(px - w / 2 * corta - 2, py + H * corta)] + a[::-1] + [(px, py + H * corta * .8)], pal['n'])
    sn.poly([(px, py - 1)] + [(px + w / 2 * corta + 2, py + H * corta)] + b[::-1] + [(px + 2, py + H * corta * .8)], pal['ns'])
    mk = Image.new('L', (L.w, L.h)); ImageDraw.Draw(mk).polygon([tuple(p) for p in izq + der[::-1]], fill=255)
    L.im.paste(sn.im, (0, 0), Image.fromarray(((np.asarray(mk) > 0) & (np.asarray(sn.im)[..., 3] > 0)).astype(np.uint8) * 255)); L.d = ImageDraw.Draw(L.im)


def loma(L, pts, c, sombra=None, borde=None):
    """loma de nieve: relleno hasta abajo, con una franja clara arriba"""
    P = curva(pts, 10); L.poly(P + [(P[-1][0], L.h), (P[0][0], L.h)], sombra or c)
    if sombra:
        n = len(P)
        L.poly(P + [(x, y + 16 + 9 * np.sin(i * .5)) for i, (x, y) in list(enumerate(P))[::-1]], c)
    if borde:
        for (x0, y0), (x1, y1) in zip(P, P[1:]):
            L.d.line([(round(x0), round(y0)), (round(x1), round(y1))], fill=hx(borde))


def pinito(L, x, y, h, lejos=1):
    """pino chico a lo lejos: 3 capas con nieve. lejos 0 = cerca (oscuro), 1 medio, 2 lejos"""
    v, vo, n, ns = (('#2f5f6c', '#24465a', '#f4f8ff', '#c4d2ee'), ('#4f7f92', '#3d6680', '#eef4ff', '#c0cfec'), ('#7f9fc0', '#6b8ab2', '#e2ecfb', '#bccdec'))[lejos]
    x, y = int(x), int(y); w = h * .5
    L.rect(x, y - max(1, int(h * .1)), x + max(1, int(h * .08)), y + 1, vo)
    k = 3 if h >= 12 else 2
    for i in range(k):
        yb = y - h * .1 - i * h * .27; ww = w * (1 - i * .27) / 2; yt = yb - h * .42
        L.poly([(x, yt), (x + ww, yb), (x - ww, yb)], vo)
        L.poly([(x, yt), (x + ww * .2, yb - 1), (x - ww, yb)], v)
        if h >= 9:
            L.poly([(x, yt), (x + ww * .55, yb - h * .14), (x + ww * .1, yb - h * .1), (x - ww * .3, yb - h * .16), (x - ww * .62, yb - h * .1)], n if i else ns)


def bosque(L, x0, x1, yf, h, lejos, seed, paso=7):
    rs = np.random.RandomState(seed); P = []
    x = x0
    while x < x1:
        P.append((x, yf(x) + rs.uniform(-4, 5), h * rs.uniform(.75, 1.25))); x += paso * rs.uniform(.6, 1.6)
    for x, y, hh in sorted(P, key=lambda p: p[1]):
        pinito(L, x, y, hh, lejos)


def casita(L, x, y, w, pared='#b0603e', luz='#ffd98a'):
    h = int(w * .5); L.rect(x, y - h, x + w, y, pared); L.rect(x + int(w * .7), y - h, x + w, y, '#7e4236')
    L.poly([(x - 2, y - h + 1), (x + w * .5, y - h - w * .45), (x + w + 1, y - h + 1)], '#f4f8ff')
    L.poly([(x + w * .5, y - h - w * .45), (x + w + 1, y - h + 1), (x + w * .62, y - h + 1)], '#c3d1ee')
    L.rect(x + int(w * .25), y - h + 2, x + int(w * .25) + 2, y - h + 4, luz)
    if w > 9: L.rect(x + int(w * .52), y - h + 2, x + int(w * .52) + 2, y - h + 4, luz)
    return (x + w / 2, y)
