"""Mechones: formas curvas que se afinan (coletas, colas), dibujadas pixel a pixel con bandas de tono limpias.

Coordenadas del cuadro de 80x80 de parado.png (pueden ser negativas: el PNG sale de 128x128, con el cuadro
empezando en 24,28). Un Lienzo guarda un nivel por pixel: 0 vacio, 1 contorno, 2.. de oscuro a claro."""
import numpy as np
from PIL import Image

W, OX, OY = 128, 24, 28
YS, XS = np.mgrid[0:W, 0:W]
PX, PY = XS - OX + 0.5, YS - OY + 0.5          # centro de cada pixel, en coordenadas del cuadro


def curva(pts, n=240):
    """Catmull-Rom por los puntos: n puntos, su tangente y t (0..1)"""
    p = np.array([pts[0]] + list(pts) + [pts[-1]], float)
    out = []
    seg = len(pts) - 1
    for i in range(seg):
        a, b, c, d = p[i], p[i + 1], p[i + 2], p[i + 3]
        for u in np.linspace(0, 1, n // seg, endpoint=False):
            out.append(0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3))
    out.append(p[-2])
    q = np.array(out)
    tg = np.gradient(q, axis=0)
    tg /= np.maximum(np.hypot(tg[:, 0], tg[:, 1]), 1e-6)[:, None]
    dist = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]
    return q, tg, dist / dist[-1]


def campo(pts, anchos):
    """(dentro, t, s, luz): s = -1..1 a lo ancho; luz = cuanto mira ese borde hacia arriba-izquierda"""
    q, tg, t = curva(pts)
    ts = np.linspace(0, 1, len(anchos))
    w = np.interp(t, ts, anchos)
    dx = PX[..., None] - q[:, 0]; dy = PY[..., None] - q[:, 1]
    d = np.hypot(dx, dy)
    k = np.argmin(d / np.maximum(w, 0.3), axis=2)
    ii = np.indices(k.shape)
    dk = d[ii[0], ii[1], k]; ww = w[k]
    side = dx[ii[0], ii[1], k] * -tg[k, 1] + dy[ii[0], ii[1], k] * tg[k, 0]
    s = np.clip(side / np.maximum(ww, 0.3), -1.5, 1.5)
    nx, ny = dx[ii[0], ii[1], k] / np.maximum(ww, 0.3), dy[ii[0], ii[1], k] / np.maximum(ww, 0.3)
    luz = -(nx * 0.55 + ny * 0.83)
    return dk <= np.maximum(ww, 0.55), t[k], s, luz


def poligono(pts):
    """mascara de un poligono, en coordenadas del cuadro"""
    dentro = np.zeros((W, W), bool)
    for (x0, y0), (x1, y1) in zip(pts, pts[1:] + pts[:1]):
        if y0 != y1:
            dentro ^= ((PY >= min(y0, y1)) & (PY < max(y0, y1)) & (PX < x0 + (PY - y0) * (x1 - x0) / (y1 - y0)))
    return dentro


def vecinos(m):
    p = np.pad(m, 1)
    return p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:]


class Lienzo:
    def __init__(self):
        self.n = np.zeros((W, W), int)

    def poner(self, m, nivel, borde=1):
        """pega una forma (nivel: numero o matriz) con su contorno por dentro"""
        niv = np.where(m, nivel, 0)
        niv = np.where(m & ~vecinos(m), borde, niv)
        self.n = np.where(m, niv, self.n)

    def pintar(self, m, nivel):
        """cambia el nivel solo dentro de lo ya dibujado y sin tocar el contorno"""
        self.n = np.where(m & (self.n > 1), nivel, self.n)

    def contorno(self):
        """el borde de afuera siempre es contorno; los de adentro (entre mechones) quedan como estan"""
        m = self.n > 0
        self.n = np.where(m & ~vecinos(m), 1, self.n)

    def limpiar(self):
        """quita pixeles sueltos"""
        m = self.n > 0
        p = np.pad(m, 1).astype(int)
        v = p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:]
        self.n[m & (v == 0)] = 0

    def espejo(self, eje):
        """refleja alrededor de la columna 'eje' (x -> 2*eje - x)"""
        o = Lienzo()
        for y, x in zip(*np.nonzero(self.n)):
            nx = int(2 * eje - (x - OX)) + OX
            if 0 <= nx < W:
                o.n[y, nx] = self.n[y, x]
        return o

    def img(self, colores):
        a = np.zeros((W, W, 4), np.uint8)
        for k, c in colores.items():
            a[self.n == k, :3] = c; a[self.n == k, 3] = 255
        return Image.fromarray(a)


def tonos(luz, cortes, niveles):
    """bandas de tono segun la luz: cortes de mayor a menor, un nivel mas que cortes"""
    out = np.full(luz.shape, niveles[-1])
    for c, v in reversed(list(zip(cortes, niveles))):
        out = np.where(luz > c, v, out)
    return out
