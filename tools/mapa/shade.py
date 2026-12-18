"""Ayudas de sombreado para los objetos nuevos (volumen con luz de arriba a la izquierda)."""
import numpy as np
from px import C, hsh, vnoise, edge, shift
from pal2 import S

L = np.array([-0.55, -0.75, 0.62]); L = L / np.linalg.norm(L)


def blob_mask(w, h, cx, cy, rx, ry, seed=0, wob=0.12, freq=5):
    """elipse con borde ondulado (bultos)"""
    ys, xs = np.mgrid[0:h, 0:w] + .5
    dx = (xs - cx) / rx; dy = (ys - cy) / ry
    ang = np.arctan2(dy, dx)
    r = np.ones_like(dx)
    rnd = np.random.RandomState(seed)
    for k in range(2, freq + 1):
        r += wob / k * np.sin(k * ang + rnd.uniform(0, 6.28))
    d = np.sqrt(dx * dx + dy * dy)
    return d <= r, dx / r, dy / r


def lit(nx, ny, flat=0.0):
    """intensidad de luz de un elipsoide (nx, ny en [-1,1])"""
    nz = np.sqrt(np.clip(1 - nx * nx - ny * ny, 0, 1))
    n = np.stack([nx * (1 - flat), ny * (1 - flat), nz + flat], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return np.clip(n @ L, 0, 1)


def dither(x, y, seed=0, amt=0.06):
    return (hsh(x, y, seed) - .5) * amt


def ramp(v, names):
    v = min(max(v, 0.0), 0.999)
    return S[names[int(v * len(names))]]


SNOW = ['n5', 'n4', 'n3', 'n2', 'n1', 'n0']
FOL = ['v5', 'v4', 'v3', 'v2', 'v1']


def paint_snow(cv, mask, nx, ny, seed, bright=0.0, flat=0.25, keep=None):
    l = lit(nx, ny, flat)
    ys, xs = np.nonzero(mask)
    for y, x in zip(ys, xs):
        if keep is not None and not keep[y, x]:
            continue
        v = l[y, x] * 1.08 + bright + dither(x, y, seed, 0.1) + 0.04 * (vnoise(x, y, 3, seed) - .5)
        cv.a[y, x] = ramp(v, SNOW)


def outline(cv, mask, col, sides='all'):
    p = np.pad(mask, 1)
    out = np.zeros_like(mask)
    if sides in ('all', 'bottom'):
        out |= ~p[2:, 1:-1]
    if sides in ('all',):
        out |= ~p[:-2, 1:-1] | ~p[1:-1, :-2] | ~p[1:-1, 2:]
    out &= mask
    cv.a[out] = col
    return out
