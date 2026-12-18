"""Pino nevado por pisos: cada piso es una capa de nieve abultada con agujas verdes azuladas
colgando debajo. Los pisos de arriba tapan a los de abajo. Luz de arriba a la izquierda."""
import numpy as np
from px import C, hsh, vnoise, edge, shift, poly
from pal2 import S
from shade import *


def make_pine(k=1.0, seed=3, tiers=4, slim=1.0, deco=False):
    W = int(124 * k * slim); Ht = int(190 * k)
    pad = 6
    w, h = W + 2 * pad, Ht + 16
    cv = C(w, h)
    cx = w / 2
    rnd = np.random.RandomState(seed)
    base = h - 6
    trunk_h = int(14 * k)
    # tronco corto
    tw = max(6, int(14 * k))
    tm = np.zeros((h, w), bool)
    tm[base - trunk_h - 10:base + 1, int(cx - tw / 2):int(cx + tw / 2) + 1] = True
    for y, x in zip(*np.nonzero(tm)):
        u = (x + .5 - cx) / (tw / 2)
        cv.a[y, x] = ramp(0.55 - 0.5 * u + dither(x, y, 2, .15), ['b4', 'b3', 'b2', 'b1'])
    cv.a[edge(tm)] = S['bo']
    top_y = 4
    bot_y = base - trunk_h
    # pisos: (y_apice, y_base, ancho)
    spans = []
    n = tiers
    for i in range(n):
        t0 = i / n; t1 = (i + 1) / n
        ya = top_y + (bot_y - top_y) * (t0 ** 1.05) - (0 if i == 0 else (bot_y - top_y) * 0.14)
        yb = top_y + (bot_y - top_y) * t1
        wd = W * (0.42 + 0.58 * t1 ** 0.9)
        spans.append((ya, yb, wd))
    for i in reversed(range(n)):
        ya, yb, wd = spans[i]
        Hh = yb - ya
        band = max(9, int(Hh * 0.36))          # agujas debajo de la nieve
        snow_bot = yb - band * 0.8
        # perfil: semiancho por fila, con bultos a los lados
        lumps_l = [rnd.uniform(-1, 1) for _ in range(12)]
        lumps_r = [rnd.uniform(-1, 1) for _ in range(12)]
        M = np.zeros((h, w), bool); SN = np.zeros((h, w), bool)
        hw_row = {}
        for y in range(int(ya), int(yb) + 1):
            t = max(0.0, (y - ya) / max(1, Hh))
            hw = wd / 2 * (0.1 + 0.9 * t ** 0.75)
            if i == 0:
                hw = wd / 2 * t ** 0.85
            ph = t * 6
            dl = 3.5 * k * abs(np.sin(ph * 2.2 + lumps_l[int(ph) % 12])) * t
            dr = 3.5 * k * abs(np.sin(ph * 2.0 + lumps_r[int(ph) % 12])) * t
            x0, x1 = int(round(cx - hw - dl)), int(round(cx + hw + dr))
            M[y, max(0, x0):min(w, x1 + 1)] = True
            hw_row[y] = (x0, x1)
        # borde inferior de la nieve: ondulado con goteos
        snow_line = np.zeros(w)
        seg = max(5, int(9 * k))
        for x in range(w):
            ph = (x / seg) + i * 0.37
            snow_line[x] = snow_bot + 4.0 * k * abs(np.sin(np.pi * ph)) + (hsh(x // 2, i, seed) * 2.5)
        # puntas de agujas colgando
        tips = np.zeros(w)
        for x in range(w):
            tips[x] = yb + (hsh(x // 2, i + 9, seed) ** 1.5) * 7 * k * (1 if (x // 2) % 2 else 0.35)
        ys = np.arange(h)[:, None]
        Mx = M | ((ys > yb) & (ys <= tips[None, :]) & shift(M, 0, 1)) | ((ys > yb) & (ys <= tips[None, :]) & shift(M, 0, 2))
        Mx &= ((ys <= tips[None, :]))
        # columnas dentro del ancho de la ultima fila
        SN = Mx & (ys <= snow_line[None, :])
        ND = Mx & ~SN
        # agujas: oscuro arriba (bajo la nieve), puntas claras
        for y, x in zip(*np.nonzero(ND)):
            dd = (y - snow_line[x]) / max(1.0, tips[x] - snow_line[x])
            u = (x + .5 - cx) / (wd / 2)
            v = 0.05 + 0.85 * dd ** 1.8 - 0.2 * u + 0.25 * (vnoise(x * 2, y, 2, seed + i) - .5) + dither(x, y, seed + i, 0.15)
            cv.a[y, x] = ramp(v, ['vo', 'v5', 'v4', 'v3', 'v2', 'v1'])
        p = np.pad(ND, 1)
        cv.a[ND & ~p[2:, 1:-1]] = S['v4']
        # nieve: volumen de cono + bultos
        for y, x in zip(*np.nonzero(SN)):
            x0, x1 = hw_row.get(y, (cx - 1, cx + 1))
            hw = max(1.0, (x1 - x0) / 2)
            u = (x + .5 - cx) / hw
            t = max(0.0, (y - ya) / max(1, snow_line[x] - ya))
            bump = np.sin(np.pi * ((x / seg) + i * 0.37))
            ny = -0.55 + 1.15 * t ** 1.3 - 0.0 * bump
            nx = u * 0.85
            v = lit(np.array(nx), np.array(ny), 0.2) * 1.1 + 0.05 * (vnoise(x, y, 3, seed + i) - .5) + dither(x, y, seed, .08)
            # sombra en la parte de abajo de cada bulto
            if y > snow_line[x] - 3 * k:
                v -= 0.18
            cv.a[y, x] = ramp(float(v), SNOW)
        p = np.pad(SN, 1)
        cv.a[SN & ~p[2:, 1:-1]] = S['n4']
        out = SN & (~p[1:-1, :-2] | ~p[1:-1, 2:] | ~p[:-2, 1:-1])
        cv.a[out] = S['no']
    # adornos (pino de navidad)
    return cv, base


if __name__ == '__main__':
    from PIL import Image
    ims = [make_pine(1.0, 3, 4)[0].img(), make_pine(1.15, 5, 5)[0].img(), make_pine(0.75, 8, 3, 0.95)[0].img()]
    W = sum(i.width for i in ims) + 100; H = max(i.height for i in ims) + 10
    bg = Image.new('RGBA', (W, H), (205, 214, 232, 255))
    x = 5
    for im in ims:
        bg.alpha_composite(im, (x, H - im.height - 5)); x += im.width + 15
    ch = Image.open('/home/claude/nm/out/cuerpo/parado.png').convert('RGBA')
    bg.alpha_composite(ch, (x - 10, H - 85))
    bg.resize((W * 3, H * 3), Image.NEAREST).save('t_pine.png')
