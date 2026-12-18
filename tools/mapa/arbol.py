"""Arboles redondos nevados (estilo 3/4 cenital): filas de bultos de nieve sobre follaje."""
import numpy as np
from scipy import ndimage as ndi
from pt import *


def puff(w, h, cx, cy, rx, ry, seed):
    """mascara de un bulto de nieve (algo achatado abajo)"""
    m = ellipse(w, h, cx, cy, rx, ry, 0.035, seed, (4, 7))
    ys, xs = grid(w, h)
    # base un poco mas plana
    m &= ys < cy + ry * 0.82
    return m


def shade_puff(cv, m, cx, cy, rx, ry, seed, front=True):
    """sombreado por bloques: arriba claro en lobulos redondos, la mitad de abajo en tono medio,
    borde inferior en sombra fria"""
    h, w = m.shape
    ys, xs = grid(w, h)
    rs = np.random.RandomState(seed)
    cv.put(m, 'n2')
    n = max(2, int(round(rx * 2 / 12)))
    light = np.zeros_like(m)
    for i in range(n):
        t = (i + 0.5) / n
        sx = cx - rx + t * 2 * rx + rs.uniform(-1, 1)
        mid = 1 - abs(t - 0.5) * 2
        srx = rx / n * 0.95 + 1.2
        sry = ry * (0.36 + 0.12 * mid)
        sy = cy - ry * 0.28 + rs.uniform(-1, 1)
        light |= ellipse(w, h, sx, sy, srx, sry, 0.05, seed * 7 + i, (3, 5))
    light |= ellipse(w, h, cx - rx * 0.12, cy - ry * 0.5, rx * 0.74, ry * 0.42, 0.03, seed + 5, (3,))
    light &= m
    light = ndi.binary_opening(light, np.ones((2, 2))) & m
    cv.put(light, 'n1')
    # lado derecho en sombra (la luz viene de arriba a la izquierda)
    rside = m & (xs - cx > rx * 0.5 - (ys - cy) * 0.6) & (ys > cy - ry * 0.35)
    cv.put(rside & light, 'n2')
    # pliegue: arco medio dentro de la luz en bultos grandes
    if rx > 20:
        k2 = ellipse(w, h, cx + rx * 0.25, cy - ry * 0.55, rx * 0.42, ry * 0.36, 0.05, seed + 11, (3,))
        crease = edge_bottom(k2, 2) & light & (xs > cx - rx * 0.1) & ~edge_bottom(m, 4)
        cv.put(crease, 'n2')
    # sombra fria abajo y a la derecha
    sh = (edge_bottom(m, 3) | (edge_side(m, 'der', 3) & (ys > cy - ry * 0.2))) & ~light
    cv.put(sh, 'n3')
    cv.put(edge_bottom(m, 1) & (xs > cx - rx * 0.75), 'n4')


def foliage(cv, masks, seed=0):
    h, w = cv.h, cv.w
    ys, xs = grid(w, h)
    f = np.zeros((h, w), bool)
    for (m, cx, cy, rx, ry) in masks:
        f |= ellipse(w, h, cx, cy + 5, rx + 2, ry + 3.5, 0.05, int(cx * 13 + cy), (6, 11))
    # rellenar huecos interiores
    f = ndi.binary_fill_holes(ndi.binary_closing(f, np.ones((5, 5))))
    # puntitas de hojas abajo (1-2 px, cada 4-6 px)
    bot = edge_bottom(f, 1)
    yy, xx = np.nonzero(bot)
    rs = np.random.RandomState(seed)
    for y, x in zip(yy, xx):
        if rs.rand() < 0.22:
            for d in range(1, 1 + rs.randint(1, 3)):
                if y + d < h:
                    f[y + d, x] = True
    cv.put(f, 'f3')
    acc = np.zeros(w)
    dist_b = np.zeros((h, w))
    for y in range(h - 1, -1, -1):
        acc = np.where(f[y], acc + 1, 0)
        dist_b[y] = acc
    nz = smooth_noise(w, h, 4, seed + 2)
    cv.put(f & (dist_b <= 5 + 3 * nz), 'f4')
    cv.put(f & (dist_b <= 2), 'f5')
    cv.put(f & (xs > w * 0.7) & (dist_b <= 9 + 3 * nz), 'f4')
    return f


def menta(cv, snow_masks, f):
    """brillo menta justo debajo del borde de cada bulto (la luz que pasa entre la nieve)"""
    h, w = cv.h, cv.w
    ys, xs = grid(w, h)
    snow = np.zeros((h, w), bool)
    for m in snow_masks:
        snow |= m
    below1 = np.zeros_like(snow); below1[1:] = snow[:-1]
    below2 = np.zeros_like(snow); below2[2:] = snow[:-2]
    below3 = np.zeros_like(snow); below3[3:] = snow[:-3]
    band = f & ~snow & (below1 | below2 | below3)
    nz = smooth_noise(w, h, 5, 3)
    cv.put(band & (xs < w * 0.75), 'f2')
    cv.put(band & below1 & (nz > 0.45) & (xs < w * 0.7), 'f1')
    cv.put(band & (xs >= w * 0.75), 'f3')


def half_at(y, top, base, wtop, wbase):
    t = np.clip((y - top) / max(1, base - top), 0, 1)
    return wtop / 2 + (wbase / 2 - wtop / 2) * t ** 4


def trunk(cv, cx, top, base, wtop, wbase, seed, hiedra=False, roots=4):
    h, w = cv.h, cv.w
    ys, xs = grid(w, h)
    t = np.clip((ys - top) / max(1, base - top), 0, 1)
    half = half_at(ys, top, base, wtop, wbase)
    bend = 1.2 * np.sin(t * 3.0 + seed)
    m = (np.abs(xs - cx - bend) <= half) & (ys >= top) & (ys <= base - 3)
    rs = np.random.RandomState(seed)
    # raices: cunas que se abren hacia los lados
    m &= ys <= base - 7
    hb = half_at(base - 8, top, base, wtop, wbase)
    angs = np.linspace(-1, 1, roots) + rs.uniform(-0.08, 0.08, roots)
    for a in angs:
        sx0, sy0 = cx + a * hb * 0.7, base - 12
        L = 5 + 14 * abs(a) + rs.uniform(0, 3)
        ex, ey = sx0 + np.sign(a) * L, base - rs.uniform(0, 2.5)
        for s in np.linspace(0, 1, 40):
            px = sx0 + (ex - sx0) * s ** 1.4
            py = sy0 + (ey - sy0) * s ** 0.6
            r = 2.2 * (1 - s) ** 0.8 + 0.5
            m |= (xs - px) ** 2 + (ys - py) ** 2 <= r * r
    cv.put(m, 'b2')
    # luz de la izquierda, sombra a la derecha
    rel = (xs - cx) / np.maximum(half, 1)
    cv.put(m & (rel < -0.3) & (ys < base - 6), 'b1')
    cv.put(m & (rel > 0.15), 'b3')
    cv.put(m & (rel > 0.65) & (ys < base - 8), 'b4')
    cv.put(m & (xs < cx) & (ys >= base - 8) & edge_top(m, 2), 'b1')
    # vetas verticales (bloques de 3-5 px)
    for i in range(int((base - top) / 6)):
        vx = int(cx + rs.uniform(-0.4, 0.4) * wtop)
        vy = int(top + rs.uniform(0, base - top - 8))
        L = rs.randint(3, 6)
        sl = (slice(vy, vy + L), slice(vx, vx + 1))
        sub = m[sl]
        cv.k[sl][sub] = KID['b3']
    # sombra bajo la copa
    cv.put(m & (ys < top + 5), 'b4')
    cv.put(m & (ys >= top + 5) & (ys < top + 8) & (rel > -0.3), 'b3')
    if hiedra:
        # hojitas en espiral alrededor del tronco (racimos de 3x3 con luz arriba a la izquierda)
        iv = np.zeros_like(m)
        for sp in (0, 3.1):
            for i in range(int((base - top) / 1.6)):
                yy = top + 2 + i * 1.6
                ph = (yy - top) * 0.22 + seed + sp
                xx = cx + np.sin(ph) * (half_at(yy, top, base, wtop, wbase) + 0.5)
                if np.cos(ph) < -0.35 or rs.rand() < 0.25:
                    continue
                iv |= ellipse(w, h, xx + rs.uniform(-1, 1), yy, 2.0, 1.6, 0.1, i)
        iv &= ys < base - 2
        cv.put(iv, 'h1')
        cv.put(iv & edge_top(iv, 1), 'h0')
        cv.put(iv & edge_bottom(iv, 1), 'h2')
        cv.put(iv & edge_bottom(iv, 1) & (xs > cx), 'h3')
    # nieve en las raices
    for (sx, sy, r) in ((cx - wbase * 0.95, base - 2, 2.8), (cx + wbase * 0.75, base - 1, 2.4)):
        sn = ellipse(w, h, sx, sy, r * 1.6, r * 0.8, 0.1, int(sx))
        cv.put(sn & ~m | (sn & m & (ys > sy - 1)), 'n1')
        cv.put(sn & edge_bottom(sn, 1), 'n2')
    return m


LAYOUT = {
    # filas de bultos (dx desde el centro, y, rx, ry) en px
    'ancho': (140, [
        [(-6, 20, 30, 18), (22, 27, 17, 12)],
        [(-34, 44, 19, 13), (-4, 45, 21, 14), (28, 45, 20, 13)],
        [(-46, 68, 15, 13), (-18, 68, 19, 14), (14, 69, 20, 14), (44, 70, 16, 12)],
        [(-36, 92, 18, 13), (-3, 93, 20, 14), (31, 92, 18, 13)],
        [(-18, 113, 17, 11), (14, 114, 16, 11)],
    ]),
    'alto': (104, [
        [(0, 18, 24, 15)],
        [(-17, 38, 18, 13), (16, 39, 18, 13)],
        [(-30, 60, 14, 12), (-2, 59, 19, 13), (28, 61, 15, 12)],
        [(-20, 82, 18, 13), (16, 83, 19, 13)],
        [(-28, 103, 14, 11), (0, 104, 17, 12), (27, 104, 14, 11)],
        [(-12, 123, 15, 10), (14, 124, 13, 9)],
    ]),
}


def make_tree(kind='ancho', k=1.0, seed=1, hiedra=False):
    """devuelve (Canvas, y de la base)"""
    W0, lay = LAYOUT[kind]
    W = int(round(W0 * k)) // 2 * 2
    canopy_bottom = max(r[1] + r[3] for row in lay for r in row) * k
    trunk_len = (46 if kind == 'ancho' else 44) * k
    base = int(canopy_bottom + trunk_len)
    H = base + 6
    cv = Canvas(W, H)
    rs = np.random.RandomState(seed)
    items = []
    for ri, row in enumerate(lay):
        for (dx, cy, rx, ry) in row:
            cx = W / 2 + dx * k + rs.uniform(-1, 1)
            cy = cy * k + 4 + rs.uniform(-1, 1)
            rx = rx * k + rs.uniform(-0.8, 0.8)
            ry = ry * k
            items.append((ri, cx, cy, rx, ry))
    masks = [(puff(W, H, cx, cy, rx, ry, int(cx * 31 + cy)), cx, cy, rx, ry) for _, cx, cy, rx, ry in items]
    # tronco (debajo de la copa)
    tr = Canvas(W, H)
    trunk(tr, W / 2, int(canopy_bottom * 0.9), base, 12 * k, 17 * k, seed, hiedra, 5 if kind == 'ancho' else 4)
    f = foliage(cv, masks, seed=seed)
    menta(cv, [m for m, *_ in masks], f)
    # nieve: de atras (arriba) hacia adelante (abajo)
    order = sorted(range(len(items)), key=lambda i: items[i][2])
    for i in order:
        m, cx, cy, rx, ry = masks[i]
        shade_puff(cv, m, cx, cy, rx, ry, seed * 100 + i)
    # el tronco va detras del follaje
    tk = tr.k.copy()
    tk[cv.k > 0] = 0
    cv.k[tk > 0] = tk[tk > 0]
    tidy(cv, passes=2)
    selout(cv)
    return cv, base


if __name__ == '__main__':
    from PIL import Image
    imgs = [make_tree('ancho', 1, 1)[0].img(), make_tree('alto', 1, 4)[0].img(), make_tree('ancho', 1, 7, True)[0].img()]
    ref = Image.open('/home/claude/ref/arbol_redondo.png').convert('RGBA')
    W = sum(i.width for i in imgs) + ref.width + 40
    H = max(i.height for i in imgs + [ref])
    bg = Image.new('RGBA', (W, H), tuple(P['g0']))
    x = 0
    for im in [ref] + imgs:
        bg.alpha_composite(im, (x, H - im.height)); x += im.width + 10
    zoom(bg, 3).save('/tmp/t_arbol.png')
