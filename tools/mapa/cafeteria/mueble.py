"""Piezas comunes de muebles en 3/4 (cara de arriba + frente) sobre arte3.Art."""
import os, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from arte3 import Art, ramp, MAT, shadow, sheet  # noqa


def top_face(a, m, mat='madera', seed=0, horiz=True, planks=None, lvl=1):
    """tablero visto desde arriba: claro, con veta y el canto delantero iluminado"""
    a.fill(m, mat, lvl)
    a.grain(m, seed=seed, horiz=horiz, dens=0.28, planks=planks)
    a.setl(a.edge(m, 't') & m, lvl + 1)              # el canto de atras queda un poco en sombra
    return m


def front_face(a, m, mat='madera', seed=0, lvl=2, grain=False):
    a.fill(m, mat, lvl)
    if grain:
        a.grain(m, seed=seed + 7, horiz=True, dens=0.2, knots=False)
    a.setl(a.edge(m, 't') & m, lvl - 1)              # el labio de arriba toma luz
    a.setl(a.edge(m, 'b') & m, lvl + 1)
    return m


def panel(a, x0, y0, x1, y1, lvl=2):
    """panel hundido: arriba e izquierda en sombra, abajo y derecha con luz (luz de arriba)"""
    r = a.rect(x0, y0, x1, y1)
    a.setl(r, lvl)
    a.setl(a.rect(x0, y0, x1, y0 + 1), lvl + 2)
    a.setl(a.rect(x0, y0, x0 + 1, y1), lvl + 1)
    a.setl(a.rect(x0 + 1, y1 - 1, x1, y1), lvl - 1)
    a.setl(a.rect(x1 - 1, y0 + 1, x1, y1), lvl - 1)


def drawer(a, x0, y0, x1, y1, lvl=2, handle='hierro'):
    a.setl(a.rect(x0, y0, x1, y1), lvl)
    a.setl(a.rect(x0, y0, x1, y0 + 1), lvl + 2)
    a.setl(a.rect(x0, y1 - 1, x1, y1), lvl + 1)
    a.setl(a.rect(x0, y0, x0 + 1, y1), lvl + 2)
    cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
    a.fill(a.rect(cx - 2, cy, cx + 2, cy + 1), handle, 3)
    a.fill(a.rect(cx - 1, cy, cx + 1, cy + 1), handle, 1)


def legs(a, xs_, y0, y1, w=3, mat='madera_osc'):
    for x in xs_:
        m = a.rect(x, y0, x + w, y1)
        a.fill(m, mat, 2)
        a.setl(m & (a.xs == x), 1); a.setl(m & (a.xs == x + w - 1), 3)
        a.setl(m & (a.ys == y1 - 1), 4)


def lights(a, x0, x1, y, seed=0, sag=2):
    """guirnalda con hojas y lucecitas de colores colgando en curva"""
    rs = np.random.RandomState(seed)
    cols = ['rojo', 'amarillo', 'azul', 'verde', 'rosa']
    xs = np.arange(x0, x1)
    span = max(1, x1 - x0)
    n = max(1, span // 24)
    for x in xs:
        t = ((x - x0) % (span / n)) / (span / n)
        yy = int(round(y + sag * np.sin(np.pi * t)))
        a.fill(a.rect(x, yy, x + 1, yy + 2), 'pino', 2 + (x % 3 == 0))
        if x % 4 == 1:
            a.fill(a.rect(x, yy - 1, x + 1, yy), 'hoja', 1)
        if x % 5 == 2:
            c = cols[(x // 5) % len(cols)]
            a.fill(a.rect(x, yy + 2, x + 1, yy + 3), c, 0)


def bake(fn):
    """decorador: fn(a) dibuja; devuelve (img, cfg)"""
    return fn
