"""Colinas: pared de roca en capas (piedras alargadas y redondeadas), labio de nieve arriba,
lados y escalera. Las piezas miden 32 px de ancho y el dibujo se repite cada 32 px."""
import numpy as np
from scipy import ndimage as ndi
from pt import *

FACE = 88          # alto de la pared
LIP = 10           # nieve que asoma arriba
ROW = 15           # alto de cada capa de piedras


def stones_row(r, variant):
    """cortes entre piedras de la fila r (posiciones en 0..32, se repiten cada 32 px)"""
    rs = np.random.RandomState(r * 13 + 7)
    return [rs.randint(0, 32)]


def wall(w, h, top, face, xoff=0, variant=0):
    """mascara y llaves de una pared en capas (indexada)"""
    cv = Canvas(w, h)
    ys, xs = grid(w, h)
    m = (ys >= top) & (ys < top + face)
    xp = (xs.astype(int) + xoff) % 32
    yy = (ys - top)
    # capas onduladas (la onda tambien se repite cada 32 px)
    r0 = np.floor(yy / ROW).astype(int)
    wav = 1.8 * np.sin(2 * np.pi * xp / 32 + r0 * 1.3) + 0.8 * np.sin(2 * np.pi * xp / 16 + r0 * 0.7)
    yw = yy + wav
    row = np.floor(yw / ROW).astype(int)
    v = yw - row * ROW
    # cortes verticales de cada fila
    cut = np.zeros((h, w), bool)
    dcut = np.full((h, w), 99.0)
    for r in range(int(face / ROW) + 2):
        for c in stones_row(r, variant):
            d = np.minimum((xp - c) % 32, (c - xp) % 32)
            sel = (row == r)
            dcut = np.where(sel, np.minimum(dcut, d), dcut)
    # piedras redondeadas: las esquinas se comen cerca de los cortes
    round_ = (dcut < 2.2) & ((v < 2.2 - dcut) | (v > ROW - 3.2 + dcut))
    gap = (dcut < 0.6) | (v > ROW - 1.2) | round_
    stone = m & ~gap
    cv.put(m, 'a5')
    cv.put(stone, 'a2')
    cv.put(stone & (v < 3.5), 'a1')
    cv.put(stone & (v < 1.8) & (dcut > 2.5), 'a0')
    cv.put(stone & (v > ROW - 5), 'a3')
    cv.put(stone & (v > ROW - 3), 'a4')
    # sombra junto a cada corte (lado derecho de la piedra)
    rc = np.zeros((h, w), bool)
    for r in range(int(face / ROW) + 2):
        for c in stones_row(r, variant):
            rc |= (row == r) & (((c - xp) % 32) <= 2) & (((c - xp) % 32) >= 1)
    cv.put(stone & rc & (v >= 1.8), 'a3')
    # oscurece hacia abajo (la pared se mete en sombra al pie)
    cv.put(stone & (yy > face - 18) & (cv.k == KID['a2']), 'a3')
    cv.put(stone & (yy > face - 18) & (cv.k == KID['a1']), 'a2')
    return cv, m


def snow_lip(cv, top, w, xoff=0, variant=0):
    """labio de nieve que sobresale arriba, con carambanos"""
    h = cv.h
    ys, xs = grid(w, h)
    xp = ((xs + xoff) % 32) / 32
    edge_y = top + 2.5 + 1.6 * np.sin(2 * np.pi * xp * 2 + 0.6) + 1.0 * np.sin(2 * np.pi * xp * 3 + 2.0)
    sn = (ys >= 0) & (ys < edge_y) & (ys >= top - LIP + 2 + 1.2 * np.sin(2 * np.pi * xp * 4))
    cv.put(sn, 'n1')
    cv.put(sn & (ys > edge_y - 2.2), 'n2')
    cv.put(sn & (ys > edge_y - 1), 'n3')
    cv.put(sn & edge_top(sn, 1), 'n4')
    # carambanos (periodicos)
    for x in range(w):
        q = (x + xoff) % 32
        if q in (6, 7, 21):
            col = np.nonzero(sn[:, x])[0]
            if len(col):
                y0 = col.max() + 1
                L = {6: 3, 7: 2, 21: 3}[q]
                for d in range(L):
                    if y0 + d < h:
                        cv.k[y0 + d, x] = KID['n2' if d < L - 1 else 'n3']
    return sn


def snow_foot(cv, top, face, w, xoff=0):
    h = cv.h
    ys, xs = grid(w, h)
    xp = ((xs + xoff) % 32) / 32
    yb = top + face
    hh = 3.0 + 1.5 * np.sin(2 * np.pi * xp * 2 + 1.0) + 0.8 * np.sin(2 * np.pi * xp * 3)
    pile = (ys < yb) & (ys >= yb - hh)
    cv.put(pile, 'n2')
    cv.put(pile & edge_top(pile, 1), 'n1')
    cv.put(pile & (ys >= yb - 1), 'n3')


def face_module(variant=0, cap=None):
    w, h = 32, FACE + LIP + 4
    top = LIP
    cv, m = wall(w, h, top, FACE, 0, variant)
    rs = np.random.RandomState(variant * 7 + 1)
    ys, xs = grid(w, h)
    if variant % 3 == 1:
        # grieta vertical en el centro (no toca los bordes, no rompe el encaje)
        cx = rs.randint(10, 22)
        cr = line_cr(w, h, [(cx, top + 8), (cx + 2, top + 30), (cx - 1, top + 52)])
        cv.put(cr & m, 'a5')
    if variant % 3 == 2:
        # matojo seco con nieve
        bx, by = rs.randint(10, 22), top + rs.randint(30, 50)
        for k in range(9):
            a = rs.uniform(-2.5, -0.6)
            L = rs.randint(4, 9)
            for i in range(L):
                x, y = int(bx + np.cos(a) * i), int(by + np.sin(a) * i)
                if 0 <= x < w:
                    cv.k[y, x] = KID['b3' if i < L - 2 else 'b2']
            ex, ey = int(bx + np.cos(a) * (L - 1)), int(by + np.sin(a) * (L - 1))
            if 0 <= ex < w:
                cv.k[ey - 1, ex] = KID['n1']
    snow_lip(cv, top, w, 0, variant)
    snow_foot(cv, top, FACE, w, 0)
    if cap:
        # extremo redondeado
        keep = np.ones((h, w), bool)
        for y in range(h):
            t = (y - top) / FACE
            cut = int(round(3 + 4 * max(0, 1 - t) ** 2 + 1.2 * np.sin(y * 0.4))) if y >= top - LIP else w
            if cap == 'izq':
                keep[y, :cut] = False
            else:
                keep[y, w - cut:] = False
        cv.k[~keep] = 0
        ring = ndi.binary_dilation(cv.k > 0) & (cv.k == 0)
        side = ring & (ys > top)
        cv.put(side, 'a5')
    return cv


def line_cr(w, h, pts):
    ys, xs = grid(w, h)
    m = np.zeros((h, w), bool)
    for (ax, ay), (bx, by) in zip(pts[:-1], pts[1:]):
        for t in np.linspace(0, 1, 80):
            px, py = ax + (bx - ax) * t, ay + (by - ay) * t
            m |= (np.abs(xs - px) < 0.6) & (np.abs(ys - py) < 0.6)
    return m


def side_module(side='izq', bottom=False):
    """lado de la colina donde la pared baja un escalon: borde de roca con nieve del lado de arriba"""
    w = 14
    h = 32 + (FACE if bottom else 0)
    cv = Canvas(w, h)
    ys, xs = grid(w, h)
    xx = xs if side == 'der' else (w - xs)          # 0 = lado de la meseta
    rock = xx > 5 + 1.2 * np.sin(ys * 0.45)
    cv.put(rock, 'a2')
    cv.put(rock & (xx > 10), 'a3')
    cv.put(rock & ((ys.astype(int) % ROW) > ROW - 2), 'a4')
    cv.put(rock & (xx < 7.5 + 1.2 * np.sin(ys * 0.45)), 'a1')
    sn = ~rock
    cv.put(sn, 'n1')
    cv.put(sn & (xx > 3.2 + 1.2 * np.sin(ys * 0.45)), 'n2')
    ring = ndi.binary_dilation(cv.k > 0) & (cv.k == 0)
    edge_col = (xs > w - 1.5) if side == 'der' else (xs < 1.5)
    cv.put(edge_col, 'a5')
    if bottom:
        cv.put(ys > h - 4, 'n2')
    return cv


def escalera(width=64):
    """escalera de piedra con nieve (se dibuja en el suelo, se puede caminar)"""
    w, h = width, FACE + LIP + 4
    cv = Canvas(w, h)
    ys, xs = grid(w, h)
    top = LIP
    n = 7
    sh = FACE / n
    rs = np.random.RandomState(4)
    for i in range(n):
        y0, y1 = top + i * sh, top + (i + 1) * sh
        st = (ys >= y0) & (ys < y1) & (xs >= 5) & (xs < w - 5)
        v = ys - y0
        cv.put(st, 'a2')
        tread = st & (v < sh * 0.55)
        cv.put(tread, 'a1')
        cv.put(tread & (v < 1.5), 'a0')
        riser = st & (v >= sh * 0.55)
        cv.put(riser & (v > sh - 2.5), 'a4')
        cv.put(riser & (v > sh - 1.2), 'a5')
        # nieve en la huella del escalon (manchas en los costados, centro pisado)
        sn = tread & ((xs < 5 + 9 + 3 * np.sin(i * 1.7)) | (xs > w - 14 - 3 * np.cos(i * 1.3)))
        sn |= tread & ellipse(w, h, rs.uniform(18, w - 18), y0 + sh * 0.3, rs.uniform(3, 6), 1.6, 0.1, i)
        cv.put(sn, 'n1')
        cv.put(sn & edge_bottom(sn, 1), 'n2')
    # cachetes de roca a los lados
    for x0, x1, sd in ((0, 5, 'izq'), (w - 5, w, 'der')):
        ch = (xs >= x0) & (xs < x1) & (ys >= top - 3) & (ys < top + FACE)
        cv.put(ch, 'a2')
        cv.put(ch & ((ys.astype(int) - top) % ROW > ROW - 3), 'a4')
        cv.put(ch & (xs < x0 + 2 if sd == 'izq' else xs > x1 - 2), 'a1' if sd == 'izq' else 'a3')
        cv.put(ch & (ys < top + 1), 'n1')
    cv.put(((xs < 1) | (xs > w - 1)) & (ys >= top - 3) & (ys < top + FACE), 'a5')
    snow_foot(cv, top, FACE, w)
    return cv


if __name__ == '__main__':
    from PIL import Image
    row = [face_module(0, 'izq'), face_module(0), face_module(1), face_module(2), escalera(), face_module(3),
           face_module(4), face_module(5, 'der')]
    W = sum(c.w for c in row) + 60
    bg = Image.new('RGBA', (W, 140), tuple(P['g0']))
    x = 20
    for c in row:
        bg.alpha_composite(c.img(), (x, 20)); x += c.w
    s1 = side_module('izq')
    bg.alpha_composite(s1.img(), (6, 0))
    ch = Image.open('/mnt/user-data/uploads/Human_Town/assets/sprites/cuerpo/parado.png').convert('RGBA')
    bg.alpha_composite(ch, (x - 40, 20 + FACE + LIP - 74 + 4))
    zoom(bg, 3).save('/tmp/t_cliff.png')
