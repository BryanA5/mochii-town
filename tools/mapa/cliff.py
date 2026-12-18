"""Colinas: paredes de roca con nieve arriba. Piezas de 32 px de ancho que encajan entre si
(el dibujo de las rocas se repite cada 32 px), lados (bordes estrechos) y escaleras."""
import numpy as np
from px import C, hsh, vnoise, edge, shift, poly
from pal2 import S
from shade import *

FACE = 88          # alto de la pared (casi 3 casillas: mas alta que el personaje)
LIP = 10           # labio de nieve que asoma arriba
ROCK = ['po', 'p4', 'p3', 'p2', 'p1']
COLD = ['vo', 'v5', 'p4', 'p3', 'p2']


def pnoise(x, y, period, scale, seed):
    """ruido periodico en x (periodo en px)"""
    a = 2 * np.pi * x / period
    return vnoise(np.cos(a) * period / (2 * np.pi * scale) + 40, y / scale, 1, seed) if False else \
        (vnoise(np.cos(a) * 3 + 10, y / scale + np.sin(a) * 3, 1, seed))


def strata(x, y, seed):
    """capas de roca horizontales con borde dentado (periodicas cada 32 px)"""
    xp = x % 32
    off = 2.2 * np.sin(2 * np.pi * xp / 32 * 2 + seed) + 1.3 * np.sin(2 * np.pi * xp / 32 * 3 + seed * 2)
    return (y + off) / 11.0


def face_module(variant=0, cap=None):
    """cap: None | 'izq' | 'der' (extremo redondeado de la pared)"""
    w, h = 32, FACE + LIP + 4
    cv = C(w, h)
    top = LIP
    m = np.zeros((h, w), bool)
    m[top:top + FACE, :] = True
    if cap:
        for y in range(top, top + FACE):
            t = (y - top) / FACE
            cut = int(4 + 6 * (1 - t) ** 2 + 2 * np.sin(y * 0.5))
            if cap == 'izq':
                m[y, :cut] = False
            else:
                m[y, w - cut:] = False
    LH = 12.0
    for y, x in zip(*np.nonzero(m)):
        xp = x % 32
        yy = y - top
        layer0 = int(yy // LH)
        off = 1.6 * np.sin(2 * np.pi * xp / 32 + layer0 * 1.7) + 0.8 * np.sin(2 * np.pi * xp / 16 + layer0)
        s_ = (yy + off) / LH
        layer = int(np.floor(s_)); band = s_ - layer
        # bloques dentro de la capa: grietas verticales (periodicas)
        cracks = [(7 + layer * 11) % 32, (23 + layer * 7) % 32]
        dxc = min(min((xp - c) % 32, (c - xp) % 32) for c in cracks)
        inblock = min((xp - c) % 32 for c in cracks) / 32
        v = 0.78 - 0.6 * band ** 1.3 + 0.12 * np.sin(layer * 2.3) + 0.15 * (pnoise(x, y, 32, 3, layer) - .5)
        v += 0.12 * (0.5 - inblock)
        v -= 0.28 * yy / FACE
        if band < 0.13:
            v += 0.3
        if band > 0.9:
            v -= 0.25
        if dxc == 0 and band > 0.15:
            v = 0.02
        cv.a[y, x] = ramp(v + dither(x, y, 3, .05), ROCK)
    # grietas y detalles solo en el centro (no rompen el encaje)
    rnd = np.random.RandomState(variant * 7 + 1)
    if variant % 3 == 1:
        cxk = rnd.randint(9, 23)
        for y in range(top + 6, top + FACE - 8):
            xx = cxk + int(2 * np.sin(y * 0.3 + variant))
            if m[y, xx]: cv.a[y, xx] = S['po']
    if variant % 3 == 2:
        # matojo seco
        bx, by = rnd.randint(8, 22), top + rnd.randint(20, 40)
        for k in range(14):
            a = rnd.uniform(-2.4, -0.7)
            for i in range(rnd.randint(3, 7)):
                cv.put(int(bx + np.cos(a) * i), int(by + np.sin(a) * i), S['b3'])
    # labio de nieve encima, con carambanos
    sn = np.zeros((h, w), bool)
    for x in range(w):
        xp = x % 32
        t0 = 2 + 2 * np.sin(2 * np.pi * xp / 32 * 2) + 1.2 * np.sin(2 * np.pi * xp / 32 * 5 + 1)
        b0 = top + 3 + 2.5 * abs(np.sin(2 * np.pi * xp / 32 * 1.5 + 0.7)) + (2 if hsh(xp // 2, variant, 5) < .25 else 0)
        sn[int(t0):int(b0) + 1, x] = True
    if cap:
        sn &= shift(m, 0, -int(top)) | (np.arange(h)[:, None] < top + 6) & (m.any(0)[None, :])
    for y, x in zip(*np.nonzero(sn)):
        v = 1.0 - 0.7 * (y / (top + 6)) + dither(x, y, 2, .08)
        cv.a[y, x] = ramp(v, SNOW)
    p = np.pad(sn, 1)
    cv.a[sn & ~p[2:, 1:-1]] = S['n4']
    cv.a[sn & ~p[:-2, 1:-1]] = S['n2']
    for x in range(2, w - 2):
        if hsh(x, variant, 9) < 0.18:
            col = np.nonzero(sn[:, x])[0]
            if len(col):
                for y in range(col.max() + 1, col.max() + 2 + int(hsh(x, 2, 9) * 5)):
                    cv.put(x, y, S['n2'] if y < col.max() + 3 else S['n4'])
    # pie: nieve amontonada abajo
    for x in range(w):
        if m[:, x].any():
            yb = top + FACE - 1
            for y in range(yb - int(2.5 + 1.5 * np.sin(x * 2 * np.pi / 32 * 2 + 1.0) * np.cos(x * 2 * np.pi / 32)), yb + 1):
                cv.a[y, x] = S['n2'] if y < yb else S['n3']
    # contorno de los extremos
    if cap:
        o = edge(m) & ~sn
        p2 = np.pad(m, 1)
        side = m & (~p2[1:-1, :-2] | ~p2[1:-1, 2:])
        cv.a[side & ~sn] = S['po']
    # sombra que cae al pie (dibujada como sombra aparte)
    return cv


def side_module(side='izq', bottom=False):
    """borde lateral de la colina (32 px de alto); bottom: el tramo que baja hasta el pie de la pared"""
    w = 14
    h = 32 + (FACE if bottom else 0)
    cv = C(w, h)
    m = np.ones((h, w), bool)
    for y, x in zip(*np.nonzero(m)):
        xx = x if side == 'der' else w - 1 - x          # 0 = lado de la colina
        v = 0.5 + 0.35 * (vnoise(x * 0.5, y * 0.35, 1, 3 if side == 'izq' else 4) - .5) - 0.25 * xx / w
        cv.a[y, x] = ramp(v + dither(x, y, 1, .1), ROCK)
    # nieve sobre el lado de la colina
    for y in range(h - (FACE if bottom else 0)):
        dpt = 5 + int(2 * vnoise(0, y, 4, 2))
        for k in range(dpt):
            x = k if side == 'der' else w - 1 - k
            cv.a[y, x] = ramp(0.9 - 0.12 * k, SNOW)
        x = dpt if side == 'der' else w - 1 - dpt
        cv.a[y, x] = S['n4']
    # contorno exterior
    xo = w - 1 if side == 'der' else 0
    cv.a[:, xo] = S['po']
    if bottom:
        cv.a[h - 3:h, :] = S['n3']
    return cv


def escalera(width=64):
    """escalera tallada en la pared (se dibuja en el suelo, se puede caminar)"""
    w, h = width, FACE + LIP + 4
    cv = C(w, h)
    top = LIP
    n = 6
    sh = FACE / n
    for i in range(n):
        y0 = int(top + i * sh); y1 = int(top + (i + 1) * sh)
        for y in range(y0, y1):
            for x in range(4, w - 4):
                tread = (y - y0) < sh * 0.55
                if tread:
                    sn = vnoise(x * .4, y * .4 + i * 5, 1, 4) > 0.45
                    v = 0.85 - 0.15 * (y - y0) / sh
                    c = ramp(v + dither(x, y, i, .06), SNOW) if sn else ramp(v - 0.15 + 0.2 * (vnoise(x * .5, y, 1, i) - .5), ROCK)
                else:
                    v = 0.55 - 0.3 * (y - y0 - sh * .55) / (sh * .45)
                    c = ramp(v + 0.2 * (vnoise(x * .5, y, 1, i) - .5), ROCK)
                cv.a[y, x] = c
        cv.a[y0, 4:w - 4] = S['n3']
    # cachetes de roca a los lados
    for x in list(range(0, 4)) + list(range(w - 4, w)):
        for y in range(top - 2, top + FACE):
            cv.a[y, x] = ramp(0.5 + 0.3 * (vnoise(x, y * .4, 1, 2) - .5), ROCK)
        cv.a[top - 3:top, x] = S['n1']
    cv.a[top - 2:top + FACE, 0] = S['po']; cv.a[top - 2:top + FACE, w - 1] = S['po']
    return cv


if __name__ == '__main__':
    from PIL import Image
    row = [face_module(0, 'izq'), face_module(0), face_module(1), face_module(2), escalera(), face_module(3),
           face_module(4), face_module(5, 'der')]
    W = sum(c.w for c in row) + 40
    bg = Image.new('RGBA', (W + 60, 220), (205, 214, 232, 255))
    x = 20
    for c in row:
        bg.alpha_composite(c.img(), (x, 100)); x += c.w
    s1 = side_module('izq'); s2 = side_module('izq', True)
    bg.alpha_composite(s1.img(), (20 + 0, 100 - 32 - 0 + 10 - 64 + 64 - 32 + 0))
    ch = Image.open('/home/claude/nm/out/cuerpo/parado.png').convert('RGBA')
    bg.alpha_composite(ch, (x - 5, 100 + FACE + LIP - 74 + 4 + 2))
    bg.alpha_composite(ch, (120, 100 - 74 + LIP + 2))
    bg.resize((bg.width * 3, bg.height * 3), Image.NEAREST).save('t_cliff.png')
