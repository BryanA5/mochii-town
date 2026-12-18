"""Herramientas de pixel art: paleta, formas organicas, sombreado por bloques y contorno selectivo."""
import numpy as np
from PIL import Image
from scipy import ndimage as ndi


def hx(s):
    s = s.lstrip('#')
    return np.array([int(s[i:i + 2], 16) for i in (0, 2, 4)] + [255], np.uint8)


# ---------------------------------------------------------------- paleta (luces calidas, sombras frias)
P = {
    # nieve
    'n0': '#f2f6fd', 'n1': '#e4edfa', 'n2': '#c6d2e6', 'n3': '#aab7d3', 'n4': '#8997ba', 'n5': '#67719b',
    # suelo
    'g0': '#cdd6e9', 'g1': '#b8c1d8', 'sh': '#a2aab9', 'sh2': '#9299ab',
    # follaje (menta -> azul marino)
    'f0': '#a9d6c6', 'f1': '#8dc1b8', 'f2': '#649e9c', 'f3': '#4c7b84', 'f4': '#39576b', 'f5': '#283651', 'f6': '#1b1e3a',
    # hiedra
    'h0': '#5fb37f', 'h1': '#358b69', 'h2': '#2a645a', 'h3': '#1a4350',
    # corteza
    'b0': '#9a7360', 'b1': '#7e5b4a', 'b2': '#664738', 'b3': '#54332c', 'b4': '#362422',
    # madera clara (postes, cercas)
    'w0': '#e0a873', 'w1': '#c78a5d', 'w2': '#a9704a', 'w3': '#8d573f', 'w4': '#714335', 'w5': '#502b28',
    # madera de tocon
    't0': '#e3b083', 't1': '#d69f74', 't2': '#c08665', 't3': '#9f725f', 't4': '#815947', 't5': '#683f36', 't6': '#462e2c',
    # banca roja
    'r0': '#c97766', 'r1': '#b66658', 'r2': '#aa5b59', 'r3': '#965154', 'r4': '#854a4f', 'r5': '#733d42',
    'r6': '#58272e', 'r7': '#351b27',
    # piedra calida
    'p0': '#bdb8a6', 'p1': '#aaa696', 'p2': '#8e8b7c', 'p3': '#78716a', 'p4': '#5d564c', 'p5': '#423a35',
    # piedra fria (rocas sueltas)
    'q0': '#70a195', 'q1': '#57787f', 'q2': '#445169', 'q3': '#283651',
    # metal
    'm0': '#b3b0ad', 'm1': '#8f8f90', 'm2': '#6b6869', 'm3': '#544e58', 'm4': '#3f3843', 'm5': '#241f27',
    # cuerda / laton
    'c0': '#c9b27a', 'c1': '#af915a', 'c2': '#7d6540',
    # fuego
    'x0': '#fff6d8', 'x1': '#f9c957', 'x2': '#f19a45', 'x3': '#e06a2e', 'x4': '#9c4125', 'x5': '#5a1d0e',
    # tela roja (cojin)
    'k0': '#d65a52', 'k1': '#c14240', 'k2': '#a0323d', 'k3': '#812338', 'k4': '#681831', 'k5': '#4d0f28',
    # roca de la colina (gris violeta)
    'a0': '#a9a6ae', 'a1': '#8d8994', 'a2': '#72707c', 'a3': '#5b5a67', 'a4': '#454553', 'a5': '#30303d',
    # amarillos (platano, queso)
    'y0': '#fff4b0', 'y1': '#f6d55c', 'y2': '#dcab3c', 'y3': '#a8742c', 'y4': '#6e4420',
    # verdes claros (pera, uvas, arvejas, sandia)
    'l0': '#d4ec8a', 'l1': '#9fcc58', 'l2': '#67a13d', 'l3': '#3f7430', 'l4': '#244a2a',
    # tela verde
    'e0': '#69a88c', 'e1': '#4e8c78', 'e2': '#3a6e66', 'e3': '#2b5257', 'e4': '#1f3b48', 'e5': '#162a3a',
}
P = {k: hx(v) for k, v in P.items()}

# contorno selectivo: color del borde segun el color de adentro
OUT = {}
for k in ('n0', 'n1', 'n2'):
    OUT[k] = 'n4'
for k in ('n3', 'n4', 'n5'):
    OUT[k] = 'n5'
for k in ('f0', 'f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'h0', 'h1', 'h2', 'h3', 'q0', 'q1', 'q2', 'q3'):
    OUT[k] = 'f5'
for k in ('b0', 'b1', 'b2', 'b3', 'b4'):
    OUT[k] = 'b4'
for k in ('w0', 'w1', 'w2', 'w3', 'w4', 'w5'):
    OUT[k] = 'w5'
for k in ('t0', 't1', 't2', 't3', 't4', 't5', 't6'):
    OUT[k] = 't6'
for k in ('r0', 'r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7'):
    OUT[k] = 'r7'
for k in ('p0', 'p1', 'p2', 'p3', 'p4', 'p5'):
    OUT[k] = 'p5'
for k in ('m0', 'm1', 'm2', 'm3', 'm4', 'm5', 'c0', 'c1', 'c2'):
    OUT[k] = 'm5'
for k in ('k0', 'k1', 'k2', 'k3', 'k4', 'k5'):
    OUT[k] = 'k5'
for k in ('a0', 'a1', 'a2', 'a3', 'a4', 'a5'):
    OUT[k] = 'a5'
for k in ('y0', 'y1', 'y2', 'y3', 'y4'):
    OUT[k] = 'y4'
for k in ('l0', 'l1', 'l2', 'l3', 'l4'):
    OUT[k] = 'l4'
for k in ('e0', 'e1', 'e2', 'e3', 'e4', 'e5'):
    OUT[k] = 'e5'
for k in ('x0', 'x1', 'x2', 'x3', 'x4', 'x5'):
    OUT[k] = 'x5'
# borde de arriba (iluminado): un paso mas suave
OUT_TOP = dict(OUT)
OUT_TOP.update({k: 'n4' for k in ('n0', 'n1', 'n2')})
OUT_TOP.update({k: 'f4' for k in ('f0', 'f1', 'f2', 'f3')})
OUT_TOP.update({k: 'b3' for k in ('b0', 'b1', 'b2')})
OUT_TOP.update({k: 'w4' for k in ('w0', 'w1', 'w2', 'w3')})
OUT_TOP.update({k: 't5' for k in ('t0', 't1', 't2', 't3', 't4')})
OUT_TOP.update({k: 'r6' for k in ('r0', 'r1', 'r2', 'r3', 'r4', 'r5')})
OUT_TOP.update({k: 'p4' for k in ('p0', 'p1', 'p2', 'p3')})
OUT_TOP.update({k: 'k4' for k in ('k0', 'k1', 'k2', 'k3')})
OUT_TOP.update({k: 'e4' for k in ('e0', 'e1', 'e2', 'e3')})
OUT_TOP.update({k: 'a4' for k in ('a0', 'a1', 'a2', 'a3')})

KEYS = list(P.keys())
KID = {k: i + 1 for i, k in enumerate(KEYS)}          # 0 = transparente


class Canvas:
    """imagen indexada (cada pixel guarda la llave de su color)"""

    def __init__(self, w, h):
        self.w, self.h = w, h
        self.k = np.zeros((h, w), np.int16)

    def put(self, mask, key):
        self.k[mask] = KID[key]

    def mask(self, keys=None):
        if keys is None:
            return self.k > 0
        ids = [KID[k] for k in keys]
        return np.isin(self.k, ids)

    def key_at(self, y, x):
        v = self.k[y, x]
        return KEYS[v - 1] if v else None

    def img(self):
        a = np.zeros((self.h, self.w, 4), np.uint8)
        for k, i in KID.items():
            a[self.k == i] = P[k]
        return Image.fromarray(a, 'RGBA')

    def paste(self, other, x, y):
        sl = other.k > 0
        h, w = other.k.shape
        y0, x0 = max(0, y), max(0, x)
        y1, x1 = min(self.h, y + h), min(self.w, x + w)
        sub = other.k[y0 - y:y1 - y, x0 - x:x1 - x]
        m = sub > 0
        self.k[y0:y1, x0:x1][m] = sub[m]


def grid(w, h):
    ys, xs = np.mgrid[0:h, 0:w]
    return ys + 0.5, xs + 0.5


def ellipse(w, h, cx, cy, rx, ry, wob=0.0, seed=0, lobes=(3, 5, 7)):
    """elipse con borde ondulado suave (organico, sin ruido de pixel)"""
    ys, xs = grid(w, h)
    dx, dy = (xs - cx) / rx, (ys - cy) / ry
    th = np.arctan2(dy, dx)
    r = np.hypot(dx, dy)
    rs = np.random.RandomState(seed)
    m = 1.0
    for i, n in enumerate(lobes):
        m = m + wob / (i + 1) * np.sin(n * th + rs.rand() * 6.28)
    return r <= m


def smooth_noise(w, h, cell, seed):
    """ruido suave: valores al azar en una grilla gruesa, interpolados (da manchas grandes, no granos)"""
    rs = np.random.RandomState(seed)
    gh, gw = h // cell + 3, w // cell + 3
    g = rs.rand(gh, gw)
    z = ndi.zoom(g, cell, order=3)
    return z[cell:cell + h, cell:cell + w]


def clean(mask, it=1):
    """quita pixeles sueltos y puntas de 1 px"""
    m = ndi.binary_opening(mask, np.ones((2, 2)), iterations=it) | (mask & ~ndi.binary_erosion(mask, iterations=2) & False)
    m = ndi.binary_closing(m, np.ones((2, 2)))
    return m & ndi.binary_dilation(mask)


def tidy(cv, keys=None, passes=2):
    """bloques limpios: un pixel cuyo color no aparece en ninguno de sus 4 vecinos toma el color mas comun de ellos"""
    k = cv.k
    for _ in range(passes):
        pad = np.pad(k, 1)
        nb = np.stack([pad[:-2, 1:-1], pad[2:, 1:-1], pad[1:-1, :-2], pad[1:-1, 2:]])
        lone = (k > 0) & (nb != k[None]).all(0) & (nb > 0).sum(0).astype(bool)
        if keys is not None:
            lone &= np.isin(k, [KID[x] for x in keys])
        ys, xs = np.nonzero(lone)
        for y, x in zip(ys, xs):
            v = nb[:, y, x]
            v = v[v > 0]
            if len(v):
                vals, c = np.unique(v, return_counts=True)
                k[y, x] = vals[np.argmax(c)]


def selout(cv, top_light=True, only=None):
    """contorno de 1 px por fuera, del color oscuro del vecino (mas suave arriba)"""
    k = cv.k
    inside = k > 0
    if only is not None:
        inside &= np.isin(k, [KID[x] for x in only])
    ring = ndi.binary_dilation(inside, structure=[[0, 1, 0], [1, 1, 1], [0, 1, 0]]) & (k == 0)
    ys, xs = np.nonzero(ring)
    new = k.copy()
    for y, x in zip(ys, xs):
        # vecino de referencia: prioridad abajo (el borde de arriba toma el pixel de abajo)
        cand = []
        for dy, dx, top in ((1, 0, True), (0, -1, False), (0, 1, False), (-1, 0, False)):
            yy, xx = y + dy, x + dx
            if 0 <= yy < cv.h and 0 <= xx < cv.w and inside[yy, xx]:
                cand.append((KEYS[k[yy, xx] - 1], top))
        if not cand:
            continue
        key, top = cand[0]
        tbl = OUT_TOP if (top and top_light) else OUT
        new[y, x] = KID[tbl.get(key, key)]
    cv.k = new


def inner_line(cv, key_from, key_to, where):
    m = where & (cv.k == KID[key_from])
    cv.k[m] = KID[key_to]


def edge_bottom(mask, n=1):
    """pixeles de la mascara cuyo pixel n mas abajo no esta en la mascara"""
    sh = np.zeros_like(mask)
    sh[:-n] = mask[n:]
    return mask & ~sh


def edge_top(mask, n=1):
    sh = np.zeros_like(mask)
    sh[n:] = mask[:-n]
    return mask & ~sh


def edge_side(mask, side, n=1):
    sh = np.zeros_like(mask)
    if side == 'izq':
        sh[:, n:] = mask[:, :-n]
    else:
        sh[:, :-n] = mask[:, n:]
    return mask & ~sh


def shadow_ellipse(w, h, rx, ry, seed=0, wob=0.06):
    m = ellipse(w, h, w / 2, h / 2, rx, ry, wob, seed)
    return m


def zoom(img, s):
    return img.resize((img.width * s, img.height * s), Image.NEAREST)
