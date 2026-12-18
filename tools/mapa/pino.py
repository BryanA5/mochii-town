"""Pinos nevados por pisos: cada piso es una capa de nieve con lobulos colgando y un fleco de agujas debajo."""
import numpy as np
from scipy import ndimage as ndi
from pt import *


from arbol import puff, shade_puff


def needles(cv, body, seed, light_left=True):
    """fleco de agujas: cuerpo azul marino con puntas en triangulo de largo variado"""
    h, w = cv.h, cv.w
    rs = np.random.RandomState(seed)
    bot = edge_bottom(body, 1)
    tips = np.zeros_like(body)
    tipc = np.zeros_like(body)
    xs_b = {}
    for y, x in zip(*np.nonzero(bot)):
        xs_b.setdefault(x, []).append(y)
    x = min(xs_b) if xs_b else 0
    while xs_b and x <= max(xs_b):
        if x in xs_b:
            y0 = max(xs_b[x])
            L = rs.randint(3, 9)
            wd = rs.choice([2, 3, 3, 4])
            for d in range(L):
                ww = max(1, int(round(wd * (1 - d / L))))
                for j in range(ww):
                    xx = x + j - ww // 2
                    if 0 <= xx < w and y0 + 1 + d < h:
                        tips[y0 + 1 + d, xx] = True
        x += rs.randint(2, 5)
    cv.put(body, 'f5')
    cv.put(tips, 'f3')
    ys, xs = grid(w, h)
    # la parte de abajo del cuerpo deja ver agujas medias
    nz = smooth_noise(w, h, 3, seed)
    cv.put(body & edge_bottom(body, 3) & (nz > 0.5), 'f4')
    cv.put(tips & edge_side(tips, 'izq', 1), 'f2')
    cv.put(tips & edge_bottom(tips, 1), 'f4')


def tier(cv, cx, yt, yb, hw, seed, lobe=11, apex=False):
    h, w = cv.h, cv.w
    ys, xs = grid(w, h)
    rs = np.random.RandomState(seed)
    # manto de nieve continuo con bordes organicos
    t = np.clip((ys - yt) / max(1, (yb - 4 - yt)), 0, 1)
    nz = smooth_noise(w, h, 6, seed + 1)
    half = hw * 0.92 * (np.sqrt(t) * 0.95 if apex else 0.48 + 0.52 * t ** 0.9) + (nz - 0.5) * 4
    sheet = (ys >= yt) & (ys <= yb - 3) & (np.abs(xs - cx) <= half)
    if apex:
        sheet &= ellipse(w, h, cx, yt + 7, 7, 9, 0.0) | (ys > yt + 6)
    sheet = ndi.binary_opening(sheet, np.ones((2, 2)))
    # fila de bultos en el borde de abajo
    items = []
    span = hw * 0.97
    n = max(2, int(round(2 * span / (lobe * 1.55))))
    for i in range(n):
        tt = (i + 0.5) / n
        x = cx - span + tt * 2 * span + rs.uniform(-1.2, 1.2)
        s = abs(x - cx) / max(span, 1)
        rx = (lobe * 0.9 + rs.uniform(-1, 1.2)) * (1 - 0.4 * s ** 2)
        ry = rx * 0.66
        y = yb - 4 + 1.0 * (1 - s ** 2) + 1.5 * s ** 3 + rs.uniform(-0.8, 0.8)
        items.append((x, y, rx, ry))
    masks = [puff(w, h, x, y, rx, ry, seed * 50 + j) for j, (x, y, rx, ry) in enumerate(items)]
    body = np.zeros((h, w), bool)
    for (x, y, rx, ry) in items:
        body |= ellipse(w, h, x, y + 3.5, rx * 0.98, ry + 2.5, 0.06, int(x * 7 + y), (5, 9))
    snow = sheet.copy()
    for m in masks:
        snow |= m
    needles(cv, body & ~snow | (body & edge_bottom(body, 2)), seed)
    # manto
    cv.put(sheet, 'n1')
    dx = xs - cx
    cv.put(sheet & (dx > half * 0.5), 'n2')
    cv.put(sheet & (dx > half * 0.82) & (ys > yt + 4), 'n3')
    if not apex:
        cv.put(sheet & (ys < yt + 6), 'n2')
        cv.put(sheet & (ys < yt + 3), 'n3')
    # brillos sueltos arriba a la izquierda (bloques de 2x1)
    hl = sheet & (dx < -half * 0.2) & (dx > -half * 0.7) & (ys > yt + (4 if apex else 8)) & (ys < yb - 10)
    cv.put(hl & (((ys.astype(int) // 2) * 3 + (xs.astype(int) // 3)) % 4 == 0), 'n0')
    for j in sorted(range(len(items)), key=lambda j: items[j][1]):
        x, y, rx, ry = items[j]
        shade_puff(cv, masks[j], x, y, rx, ry, seed * 50 + j)
    return snow | body


TIERS = {
    5: [(2, 36, 22), (26, 64, 36), (54, 94, 48), (84, 126, 58), (116, 160, 67)],
    4: [(2, 38, 24), (28, 70, 40), (60, 104, 53), (94, 140, 64)],
    3: [(2, 42, 26), (32, 78, 44), (68, 116, 58)],
}


def make_pine(k=1.0, seed=3, tiers=5, deco=False):
    lay = TIERS[tiers]
    W = int(2 * max(t[2] for t in lay) * k + 8) // 2 * 2
    bottom = lay[-1][1] * k
    base = int(bottom + 24 * k)
    H = base + 4
    cv = Canvas(W, H)
    cx = W / 2
    ys, xs = grid(W, H)
    # tronco
    tm = (np.abs(xs - cx - 0.5) <= 5 * k) & (ys > bottom - 10) & (ys <= base - 1)
    cv.put(tm, 'b2')
    cv.put(tm & (xs < cx - 1.5 * k), 'b1')
    cv.put(tm & (xs > cx + 2 * k), 'b3')
    for i in range(len(lay) - 1, -1, -1):
        yt, yb, hw = lay[i]
        tier(cv, cx, yt * k, yb * k, hw * k, seed * 10 + i, lobe=(10 + i) * k, apex=(i == 0))
    # sombra del follaje sobre el tronco
    cv.put(tm & (ys < bottom + 8 * k) & (cv.k == KID['b1']) | (tm & (ys < bottom + 8 * k) & (cv.k == KID['b2'])), 'b4')
    # nieve al pie
    for (sx, r) in ((cx - 9 * k, 3.4), (cx + 8 * k, 2.6)):
        sn = ellipse(W, H, sx, base - 1, r * 1.8, r * 0.8, 0.1, int(sx))
        cv.put(sn, 'n1'); cv.put(sn & edge_bottom(sn, 1), 'n2')
    if deco:
        add_deco(cv, seed)
    tidy(cv, passes=2)
    selout(cv)
    return cv, base


def add_deco(cv, seed):
    rs = np.random.RandomState(seed)
    snow = cv.mask(['n0', 'n1', 'n2', 'n3'])
    fr = cv.mask(['f2', 'f3', 'f4', 'f5'])
    cols = [('k1', 'k0'), ('x1', 'x0'), ('e0', 'n0'), ('k1', 'k0'), ('c0', 'x0')]
    ys, xs = np.nonzero(fr)
    order = rs.permutation(len(ys))
    used = []
    for j in order:
        y, x = ys[j], xs[j]
        if any(abs(y - a) + abs(x - b) < 11 for a, b in used):
            continue
        if not (fr[y, x] and y + 2 < cv.h and fr[y + 1, x]):
            continue
        c, hl = cols[len(used) % len(cols)]
        cv.k[y:y + 3, x:x + 3][cv.k[y:y + 3, x:x + 3] > 0] = KID[c]
        cv.k[y, x] = KID[hl]
        used.append((y, x))
        if len(used) > 26:
            break
    # estrella
    h, w = cv.k.shape
    cx = w // 2
    for dy, dx in ((0, 0), (-1, 0), (1, 0), (0, -1), (0, 1), (-2, 0), (0, -2), (0, 2), (2, 0), (-3, 0)):
        yy, xx = 4 + dy, cx + dx
        if 0 <= yy:
            cv.k[yy, xx] = KID['x1' if abs(dx) + abs(dy) > 1 else 'x0']


if __name__ == '__main__':
    from PIL import Image
    imgs = [make_pine(1, 3, 5)[0].img(), make_pine(0.8, 5, 4)[0].img(), make_pine(1.1, 7, 5, True)[0].img()]
    ref = Image.open('/home/claude/ref/pino.png').convert('RGBA')
    W = sum(i.width for i in imgs) + ref.width + 40
    H = max(i.height for i in imgs + [ref])
    bg = Image.new('RGBA', (W, H), tuple(P['g0']))
    x = 0
    for im in [ref] + imgs:
        bg.alpha_composite(im, (x, H - im.height)); x += im.width + 10
    zoom(bg, 2).save('/tmp/t_pino.png')
