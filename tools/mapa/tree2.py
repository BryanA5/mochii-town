"""Arbol de copa redonda cubierto de nieve en 'cojines', con follaje verde azulado debajo,
tronco grueso con raices. variant: 'ancho', 'alto', 'hiedra'."""
import numpy as np
from px import C, hsh, vnoise, edge, shift, poly
from pal2 import S
from shade import *


def trunk(cv, cx, top, base, w_top, w_base, seed, roots=4, ivy=False):
    """tronco que se ensancha abajo y raices gruesas que se abren por el suelo"""
    w, h = cv.w, cv.h
    rnd = np.random.RandomState(seed)
    m = np.zeros((h, w), bool)
    fh = w_base * 0.6
    for y in range(top, base + 1):
        f = max(0.0, (y - (base - fh)) / fh)
        hw = w_top / 2 + (w_base - w_top) / 2 * f ** 2.2
        x0, x1 = int(round(cx - hw)), int(round(cx + hw))
        m[y, max(0, x0):min(w, x1 + 1)] = True
    # muescas entre raices
    xs_r = np.linspace(cx - w_base / 2, cx + w_base / 2, roots + 1)
    for i in range(roots):
        if i == 0:
            continue
        nx_ = xs_r[i] + rnd.uniform(-2, 2)
        nh = fh * rnd.uniform(0.2, 0.32)
        nw = w_base / roots * rnd.uniform(0.25, 0.38)
        m &= ~poly(w, h, [(nx_ - nw, base + 1), (nx_ + nw, base + 1), (nx_ + 0.5, base - nh)])
    for y, x in zip(*np.nonzero(m)):
        u = (x + .5 - cx) / max(1, w_base / 2)
        streak = vnoise(x * 3.0, y * 0.25, 1, seed) - .5
        v = 0.6 - 0.5 * u + streak * 0.45 + dither(x, y, seed, 0.1)
        if y < top + 8:
            v -= 0.3 * (1 - (y - top) / 8)          # sombra de la copa
        cv.a[y, x] = ramp(v, ['b4', 'b3', 'b2', 'b1', 'b0'])
    p = np.pad(m, 1)
    ol = m & (~p[2:, 1:-1] | ~p[1:-1, 2:] | ~p[1:-1, :-2])
    cv.a[ol] = S['bo']
    # nieve acumulada entre las raices y sobre ellas
    for y, x in zip(*np.nonzero(m)):
        if y >= base - 4 and not p[y, x + 1 - 1 + 1 - 1 + 1] if False else (y >= base - 3):
            r = vnoise(x, y, 2, seed + 5)
            if r > 0.55:
                cv.a[y, x] = S['n1'] if r > 0.7 else S['n3']
    for x in range(w):
        col = np.nonzero(m[:, x])[0]
        if len(col) and hsh(x // 3, 1, seed) < 0.45:
            yb = col.max() + 1
            for dy in range(0, 2):
                if 0 <= yb + dy - 1 < h and not m[yb + dy - 1, x]:
                    cv.a[yb + dy - 1, x] = S['n2']
    if ivy:
        for y, x in zip(*np.nonzero(m)):
            if y < top + 3 or y > base - 4:
                continue
            q = vnoise(x * 0.9, y * 0.9, 2.2, seed + 77)
            bandc = abs(((y - top) * 0.55 + (x - cx) * 0.9) % 14 - 7)
            if q > 0.42 and bandc < 5:
                v = q + dither(x, y, 5, .3) - 0.25 * (x - cx) / w_base
                cv.a[y, x] = ramp(v, ['h3', 'h2', 'h1', 'h0'])
    return m


def foliage(cv, mask, top, bottom, seed):
    w, h = cv.w, cv.h
    for y, x in zip(*np.nonzero(mask)):
        t = (y - top) / max(1, bottom - top)
        leaf = vnoise(x, y * 1.3, 2.3, seed) - .5
        v = 1.05 - 1.0 * t ** 0.8 + leaf * 0.55 + dither(x, y, seed, .12) - 0.12 * (x - w / 2) / (w / 2)
        cv.a[y, x] = ramp(v, FOL)
    E = edge(mask)
    p = np.pad(mask, 1)
    low = mask & ~p[2:, 1:-1]
    cv.a[low] = S['vo']
    side = E & ~low
    for y, x in zip(*np.nonzero(side)):
        if y > (top + bottom) / 2:
            cv.a[y, x] = S['vo'] if hsh(x, y, seed) < .7 else S['v5']


def make_round(variant='ancho', k=1.0, seed=1):
    if variant == 'alto':
        W, Hc, trunk_h, tw = 118, 112, 66, 13
    else:
        W, Hc, trunk_h, tw = 150, 128, 48, 19
    W = int(W * k); Hc = int(Hc * k); trunk_h = int(trunk_h * k); tw = max(8, int(tw * k))
    pad = 10
    w = W + 2 * pad; h = Hc + trunk_h + 20
    cv = C(w, h)
    cx = w / 2
    ccy = Hc * 0.52 + 10
    base = h - 6
    rnd = np.random.RandomState(seed)
    # tronco
    trunk(cv, cx, int(ccy), base, tw, tw * (2.6 if variant != 'alto' else 1.9), seed, roots=4 if variant != 'alto' else 3,
          ivy=(variant == 'hiedra'))
    # cojines (posiciones) -> la masa de follaje abraza a los cojines
    rows = [(0.1, [-0.05], 0.4, 0.12), (0.28, [-0.52, 0.0, 0.52], 0.28, 0.105),
            (0.47, [-0.7, -0.24, 0.24, 0.7], 0.25, 0.1), (0.65, [-0.5, 0.0, 0.5], 0.27, 0.095),
            (0.8, [-0.22, 0.28], 0.25, 0.075)]
    if variant == 'alto':
        rows = [(0.1, [0.0], 0.46, 0.12), (0.32, [-0.42, 0.38], 0.4, 0.11), (0.54, [-0.56, 0.0, 0.56], 0.3, 0.1),
                (0.74, [-0.32, 0.34], 0.34, 0.085), (0.88, [0.0], 0.3, 0.06)]
    blobs = []
    order = 0
    for ry_, xs_, rr, rv in rows:
        for xx in xs_:
            order += 1
            bx = cx + xx * W / 2 + rnd.uniform(-3, 3) * k
            by = ry_ * Hc + rnd.uniform(-2, 2) * k + 8
            rx = rr * W / 2 * rnd.uniform(0.95, 1.1) * 1.06
            ry = rv * Hc * rnd.uniform(0.95, 1.1) * 1.18
            blobs.append((ry_, bx, by, rx, ry, order))
    fm = np.zeros((h, w), bool)
    for ry_, bx, by, rx, ry, o in blobs:
        m, _, _ = blob_mask(w, h, bx + 1, by + ry * 0.55 + 3, rx + 3, ry + 5, o * 7, wob=0.12, freq=6)
        fm |= m
    # borde de abajo con hojas colgando
    jag = np.zeros((h, w), bool)
    for x in range(w):
        col = np.nonzero(fm[:, x])[0]
        if len(col):
            b = col.max()
            d = int(hsh(x // 2, 3, seed) * 4)
            jag[b:b + d, x] = True
    fm |= jag
    fy = np.nonzero(fm.any(1))[0]
    foliage(cv, fm, fy.min(), fy.max(), seed)
    snow_all = np.zeros((h, w), bool)
    for ry_, bx, by, rx, ry, order in blobs:
            m, nx, ny = blob_mask(w, h, bx, by, rx, ry, seed * 31 + order, wob=0.09, freq=5)
            ny = ny * 0.8 - 0.25
            # sombra del cojin sobre el follaje (abajo)
            sh = shift(m, 1, 3) & ~m & fm & ~snow_all
            for y, x in zip(*np.nonzero(sh)):
                cv.a[y, x] = S['v5'] if hsh(x, y, order) < .7 else S['vo']
            paint_snow(cv, m, nx, ny, seed + order, bright=0.05 - 0.07 * ry_, flat=0.15)
            p = np.pad(m, 1)
            low = m & ~p[2:, 1:-1]
            cv.a[low] = S['n5']
            low2 = m & shift(low, 0, -1) & ~low
            cv.a[low2 & (np.random.RandomState(order).rand(h, w) < .5)] = S['n4']
            up = m & ~p[:-2, 1:-1] & shift(snow_all, 0, 1)
            cv.a[up] = S['n3']
            snow_all |= m
    # contorno exterior frio
    allm = cv.a[..., 3] > 0
    p = np.pad(allm, 1)
    ext = allm & (~p[:-2, 1:-1] | ~p[1:-1, :-2] | ~p[1:-1, 2:]) & snow_all
    cv.a[ext] = S['no']
    return cv, base


if __name__ == '__main__':
    from PIL import Image
    ims = [make_round('ancho')[0].img(), make_round('alto', seed=4)[0].img(), make_round('hiedra', seed=7)[0].img()]
    W = sum(i.width for i in ims) + 40; H = max(i.height for i in ims) + 10
    bg = Image.new('RGBA', (W, H), (205, 214, 232, 255))
    x = 5
    for im in ims:
        bg.alpha_composite(im, (x, H - im.height - 5)); x += im.width + 15
    ch = Image.open('/home/claude/nm/out/cuerpo/parado.png').convert('RGBA')
    bg.alpha_composite(ch, (x - 60, H - 85))
    bg.resize((W * 3, H * 3), Image.NEAREST).save('t_round.png')
