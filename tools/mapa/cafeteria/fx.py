"""Ayudas de dibujo para muebles en 3/4 (cara de arriba + cara de frente), con contorno de color."""
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
import ipal
from pt import Canvas, KID, KEYS, ellipse, selout, tidy, grid


def C(w, h):
    return Canvas(w, h)


def E(cv, cx, cy, rx, ry, wob=0.0, seed=0, lobes=(3, 5, 7)):
    return ellipse(cv.w, cv.h, cx, cy, rx, ry, wob, seed, lobes)


def R(cv, x0, y0, x1, y1):
    m = np.zeros((cv.h, cv.w), bool)
    m[max(0, int(y0)):max(0, int(y1)), max(0, int(x0)):max(0, int(x1))] = True
    return m


def put(cv, m, k):
    cv.k[m] = KID[k]


def shift(m, dx, dy):
    o = np.zeros_like(m)
    h, w = m.shape
    ys, yd = (slice(0, h - dy), slice(dy, h)) if dy >= 0 else (slice(-dy, h), slice(0, h + dy))
    xs, xd = (slice(0, w - dx), slice(dx, w)) if dx >= 0 else (slice(-dx, w), slice(0, w + dx))
    o[yd, xd] = m[ys, xs]
    return o


def rim(m, dx, dy):
    """borde de la mascara del lado (dx, dy): lo que queda al quitarle la mascara corrida"""
    return m & ~shift(m, dx, dy)


def lit(cv, m, base, light=None, dark=None, n=1):
    """relleno con luz arriba-izquierda y sombra abajo-derecha (bloques, sin degradado)"""
    put(cv, m, base)
    if dark:
        put(cv, rim(m, -n, -n) & m, dark)
    if light:
        put(cv, rim(m, n, n) & m, light)


def box(cv, x0, x1, yt, depth, h, top=('mw0', 'mw1'), front=('mw2', 'mw3'), side=None):
    """caja: cara de arriba (depth px) y cara de frente (h px)"""
    t = R(cv, x0, yt, x1, yt + depth)
    put(cv, t, top[1])
    put(cv, R(cv, x0, yt, x1, yt + 1), top[0])
    f = R(cv, x0, yt + depth, x1, yt + depth + h)
    put(cv, f, front[0])
    put(cv, R(cv, x0, yt + depth + h - 1, x1, yt + depth + h), front[1])
    if side:
        put(cv, R(cv, x1 - 2, yt + depth, x1, yt + depth + h), side)
    return t, f


def cyl(cv, cx, yt, rx, ry, h, top=('mw0', 'mw1'), body=('mw2', 'mw3'), dark=None):
    """cilindro vertical: tapa eliptica (centro en yt) y cuerpo de alto h"""
    body_m = E(cv, cx, yt + h, rx, ry) | R(cv, cx - rx, yt, cx + rx, yt + h)
    put(cv, body_m, body[0])
    put(cv, body_m & (grid(cv.w, cv.h)[1] > cx + rx * 0.45), body[1])
    if dark:
        put(cv, rim(body_m, 0, -1) & body_m, dark)
    tm = E(cv, cx, yt, rx, ry)
    lit(cv, tm, top[1], top[0], None)
    return tm, body_m


def finish(cv, outline=True, pad=1, keep_w=False):
    """contorno de color y recorte (la base queda en la ultima fila)"""
    if outline:
        selout(cv)
    tidy(cv, passes=1)
    img = cv.img()
    a = np.asarray(img)[..., 3] > 0
    ys, xs = np.nonzero(a.any(1))[0], np.nonzero(a.any(0))[0]
    if keep_w:
        return img.crop((0, ys.min(), img.width, ys.max() + 1))
    return img.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))


def paste(dst, img, x, y):
    """pega una imagen terminada en un Canvas no se puede; se usa sobre imagenes PIL"""
    dst.alpha_composite(img, (x, y))
    return dst
