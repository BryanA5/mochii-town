"""Mas objetos de relleno (estilo 3/4 cenital, bloques limpios, sombras frias, contorno selectivo):
piedras, rocas con musgo/hiedra, matas, arbustos, arbolitos, troncos, regalos y el pino de navidad."""
import numpy as np
from scipy import ndimage as ndi
from pt import *
from arbol import puff, shade_puff
from objetos import line_mask

STONE = ['p0', 'p1', 'p2', 'p3', 'p4']


def snow_area(cv, m, top_y=None, seed=0):
    """nieve sobre una mascara: claro arriba, medio abajo con borde de lobulos, borde frio"""
    h, w = m.shape
    ys, xs = grid(w, h)
    if not m.any():
        return
    yy, xx = np.nonzero(m)
    cy = (yy.min() + yy.max()) / 2
    cv.put(m, 'n1')
    lob = 2.0 * np.sin(xs * 0.55 + seed) + 1.2 * np.sin(xs * 0.23 + seed * 2)
    low = m & ~edge_top(m, 3) & (ys > cy + 1 + lob)
    # el medio va desde el borde de abajo hacia arriba
    acc = np.zeros(w)
    db = np.zeros((h, w))
    for y in range(h - 1, -1, -1):
        acc = np.where(m[y], acc + 1, 0)
        db[y] = acc
    cv.put(m & (db <= 2 + 1.5 * (np.sin(xs * 0.7 + seed) + 1)), 'n2')
    cv.put(m & (db <= 1), 'n3')
    cv.put(m & edge_side(m, 'der', 2) & ~edge_top(m, 2), 'n2')


def rock(cv, cx, cy, rx, ry, seed, snow=0.45, ramp=STONE, moss=False):
    """piedra redonda con tapa de nieve (snow = fraccion de alto cubierta)"""
    h, w = cv.h, cv.w
    ys, xs = grid(w, h)
    m = ellipse(w, h, cx, cy, rx, ry, 0.07, seed, (3, 4, 6))
    m &= ys < cy + ry * 0.85
    prev = cv.mask(ramp)
    ring = ndi.binary_dilation(m) & ~m & prev
    cv.put(m, ramp[2])
    cv.put(m & ellipse(w, h, cx - rx * 0.35, cy - ry * 0.1, rx * 0.62, ry * 0.6, 0.08, seed + 3), ramp[1])
    cv.put(m & ~ellipse(w, h, cx - rx * 0.18, cy - ry * 0.08, rx * 0.98, ry * 0.95, 0.06, seed + 4), ramp[3])
    cv.put(m & edge_bottom(m, 1), ramp[4])
    cv.put(ring, ramp[4])
    if snow > 0:
        uu = ((xs - cx + 50) / 8.0) % 1.0
        bump = np.sqrt(np.clip(1 - (2 * uu - 1) ** 2, 0, 1))
        edge = cy - ry + 2 * ry * snow + 2.2 * bump - 1.2 * np.abs(xs - cx) / rx
        sn = m & (ys < edge)
        sn = ndi.binary_opening(sn, np.ones((2, 2)))
        if moss:
            band = m & ~sn & (ys < edge + 3.5 + 1.5 * np.sin(xs * 0.9 + seed))
            cv.put(band, 'h1')
            cv.put(band & edge_bottom(band, 1), 'h2')
            cv.put(band & (((xs.astype(int) + seed) % 5) == 0), 'h0')
        snow_area(cv, sn, seed=seed)
    return m


def leaf(w, h, x0, y0, ang, L, wd):
    """hoja en punta (lente) desde (x0,y0) en direccion ang"""
    ys, xs = grid(w, h)
    dx, dy = np.cos(ang), np.sin(ang)
    t = (xs - x0) * dx + (ys - y0) * dy
    s = -(xs - x0) * dy + (ys - y0) * dx
    prof = wd * np.sin(np.pi * np.clip(t / L, 0, 1)) ** 0.8
    return (t >= 0) & (t <= L) & (np.abs(s) <= prof)


def leaves_ring(cv, cx, cy, rx, ry, n, L, wd, seed, ramp=('h0', 'h1', 'h2', 'h3'), below_only=True):
    """corona de hojas alrededor de (cx,cy) (las de abajo mas oscuras)"""
    h, w = cv.h, cv.w
    rs = np.random.RandomState(seed)
    ys, xs = grid(w, h)
    for i in range(n):
        a = (i + rs.uniform(-0.3, 0.3)) / n * 2 * np.pi
        if below_only and np.sin(a) < -0.25:
            continue
        x0 = cx + np.cos(a) * rx * 0.6
        y0 = cy + np.sin(a) * ry * 0.6
        lm = leaf(w, h, x0, y0, a, L + rs.uniform(-1, 2), wd)
        cv.put(lm, ramp[1])
        cv.put(lm & edge_top(lm, 1), ramp[0])
        cv.put(lm & edge_bottom(lm, 1), ramp[2])
        if np.sin(a) > 0.5:
            cv.put(lm & ~edge_top(lm, 1), ramp[2])


def finish(cv, passes=1):
    tidy(cv, passes=passes)
    selout(cv)
    return cv


def bbox_col(cv, frac=0.4, inset=2):
    """choque: toda la base del objeto (ancho real), alto = frac del alto"""
    a = cv.mask()
    xs = np.nonzero(a.any(0))[0]
    ys = np.nonzero(a.any(1))[0]
    hgt = ys.max() - ys.min() + 1
    ch = max(6, int(hgt * frac))
    return (int(xs.min()) + inset, int(ys.max()) - ch + 1, int(xs.max() - xs.min()) + 1 - 2 * inset, ch)


# ================================================================== piedras
def piedrita(seed=1):
    cv = Canvas(14, 10)
    rock(cv, 7, 5.5, 5, 3.6, seed, snow=0.55)
    return finish(cv)


def rocas(seed=2):
    cv = Canvas(40, 36)
    rock(cv, 21, 25, 16, 9, seed, snow=0.5)
    rock(cv, 19, 14, 9, 8, seed + 5, snow=0.6)
    return finish(cv)


def rocas_grandes(seed=3):
    cv = Canvas(60, 42)
    rock(cv, 34, 21, 14, 11, seed, snow=0.42)
    rock(cv, 16, 26, 13, 10, seed + 1, snow=0.4)
    rock(cv, 42, 30, 14, 9, seed + 2, snow=0.38)
    rock(cv, 27, 32, 11, 7, seed + 3, snow=0.36)
    return finish(cv)


def roca_musgo(seed=4):
    cv = Canvas(40, 32)
    rock(cv, 20, 17, 17, 12, seed, snow=0.5, moss=True)
    return finish(cv)


def roca_musgo_alta(seed=5):
    cv = Canvas(40, 42)
    rock(cv, 20, 30, 17, 10, seed, snow=0.45, moss=True)
    rock(cv, 15, 21, 10, 8, seed + 2, snow=0.5, moss=True)
    rock(cv, 25, 13, 9, 8, seed + 3, snow=0.55, moss=True)
    return finish(cv)


def roca_hiedra(seed=6):
    W, H = 44, 48
    cv = Canvas(W, H)
    rock(cv, 22, 34, 19, 12, seed, snow=0.35)
    rock(cv, 19, 21, 13, 11, seed + 1, snow=0.5)
    rock(cv, 25, 11, 9, 8, seed + 2, snow=0.65)
    # hiedra que cae por la roca
    rs = np.random.RandomState(seed)
    ys, xs = grid(W, H)
    for (x, y) in ((9, 24), (12, 31), (31, 20), (34, 28), (27, 36), (16, 40), (30, 14)):
        for k in range(3):
            a = rs.uniform(0, 2 * np.pi)
            lm = leaf(W, H, x, y, a, 4.5, 1.8) & cv.mask()
            cv.put(lm, 'h1'); cv.put(lm & edge_top(lm, 1), 'h0'); cv.put(lm & edge_bottom(lm, 1), 'h2')
        cv.put(ellipse(W, H, x, y, 0.8, 0.8) & cv.mask(), 'h3')
    return finish(cv)


# ================================================================== matas y arbustos
def petal_bush(W, H, cx, cy, n, R, pr, seed, base='f5', mid='f3', hi='f2', rings=1):
    """mata vista de arriba: bultos de nieve en rueda, entre ellos hojas teal y fondo azul marino"""
    cv = Canvas(W, H)
    ys, xs = grid(W, H)
    rs = np.random.RandomState(seed)
    body = ellipse(W, H, cx, cy + 1, R + pr * 0.7, (R + pr * 0.7) * 0.82, 0.06, seed, (5, 7))
    cv.put(body, base)
    cv.put(body & ~edge_bottom(body, 3), 'f4')
    for ring in range(rings):
        rr = R * (1 - 0.55 * ring)
        nn = n - 2 * ring
        for i in range(nn):
            a = (i + 0.5 * ring + rs.uniform(-0.15, 0.15)) / nn * 2 * np.pi - np.pi / 2
            x, y = cx + np.cos(a) * rr, cy + np.sin(a) * rr * 0.8
            # hoja teal debajo del bulto
            lm = ellipse(W, H, x + 0.5, y + 1.6, pr * 0.95, pr * 0.75, 0.1, i)
            cv.put(lm, mid); cv.put(lm & edge_top(lm, 1), hi)
            m = ellipse(W, H, x, y, pr * 0.85, pr * 0.66, 0.08, seed * 7 + i + ring * 20, (3, 5))
            cv.put(m, 'n1')
            cv.put(m & edge_bottom(m, 1), 'n3')
            cv.put(m & ~ellipse(W, H, x - pr * 0.2, y - pr * 0.2, pr * 0.8, pr * 0.6), 'n2')
            cv.put(m & edge_bottom(m, 1) & (xs > x), 'n4')
    # centro
    c = ellipse(W, H, cx, cy, pr * 0.8, pr * 0.62, 0.08, seed + 99)
    cv.put(c, 'n1'); cv.put(c & edge_bottom(c, 1), 'n2')
    return cv


def matita(seed=7):
    return finish(petal_bush(27, 24, 13.5, 11.5, 5, 6, 4.6, seed))


def arbusto_roseta(seed=8):
    return finish(petal_bush(42, 41, 21, 20, 8, 12, 6.5, seed, rings=2))


def planta_hojas(seed=9):
    W, H = 54, 46
    cv = Canvas(W, H)
    ys, xs = grid(W, H)
    cx, by = 27, 42
    cv.put(ellipse(W, H, cx, by - 1, 4.5, 2.6), 'f5')
    spec = [(-2.95, 17, 2.8), (-0.2, 17, 2.8), (-2.5, 23, 3.0), (-0.65, 23, 3.0), (-2.05, 29, 3.1), (-1.1, 29, 3.1),
            (-1.6, 32, 3.0)]
    for i, (a_, L, wd) in enumerate(spec):
        x0, y0 = cx + np.cos(a_) * 2.5, by - 1
        lm = leaf(W, H, x0, y0, a_, L, wd)
        # curva: la punta cae un poco hacia afuera
        cv.put(lm, 'n1')
        mid = leaf(W, H, x0, y0, a_, L * 0.92, 0.8)
        cv.put(lm & mid, 'n2')
        side = lm & ~leaf(W, H, x0 - np.sin(a_) * 1.3, y0 + np.cos(a_) * 1.3, a_, L, wd * 0.75)
        cv.put(side, 'n3')
        cv.put(lm & edge_bottom(lm, 1), 'n3')
        cv.put(lm & (ys > by - 4) & side, 'f3')
        cv.put(lm & (ys > by - 2), 'f4')
    return finish(cv)


def snow_dome_bush(W, H, cx, cy, rx, ry, seed, skirt=1.0):
    """arbusto: domo de nieve con faldon de hojas dentadas abajo"""
    cv = Canvas(W, H)
    ys, xs = grid(W, H)
    rs = np.random.RandomState(seed)
    sk = ellipse(W, H, cx, cy + ry * 0.62, rx * 0.98, ry * 0.5, 0.05, seed)
    # dientes de hojas
    bot = edge_bottom(sk, 1)
    for y, x in zip(*np.nonzero(bot)):
        if (x + seed) % 3 == 0:
            for d in range(1, 3 + rs.randint(0, 2)):
                if y + d < H:
                    sk[y + d, x] = True
                    if d < 2 and x + 1 < W:
                        sk[y + d, x + 1] = True
    cv.put(sk, 'f4')
    nz = smooth_noise(W, H, 3, seed)
    cv.put(sk & (nz > 0.55), 'f3')
    cv.put(sk & (nz > 0.75) & (xs < cx), 'f2')
    cv.put(sk & edge_bottom(sk, 2), 'f5')
    # domo hecho de bultos en filas (como la copa de los arboles), de atras hacia adelante
    lay = [(-0.2, -0.62, 0.4, 0.36), (0.3, -0.55, 0.36, 0.34), (-0.58, -0.2, 0.34, 0.34), (0.02, -0.18, 0.38, 0.36),
           (0.58, -0.15, 0.34, 0.33), (-0.38, 0.22, 0.36, 0.33), (0.3, 0.25, 0.38, 0.34), (-0.05, 0.55, 0.36, 0.3),
           (-0.6, 0.5, 0.26, 0.26), (0.62, 0.52, 0.26, 0.26)]
    for i, (fx, fy, frx, fry) in enumerate(lay):
        x, y = cx + fx * rx + rs.uniform(-0.8, 0.8), cy + fy * ry + rs.uniform(-0.5, 0.5)
        prx, pry = frx * rx * 1.15, fry * ry * 1.1
        m = puff(W, H, x, y, prx, pry, seed * 10 + i)
        shade_puff(cv, m, x, y, prx, pry, seed * 10 + i)
    return cv


def arbusto_redondo(seed=10):
    return finish(snow_dome_bush(40, 37, 20, 15, 15, 11, seed))


def arbusto_grande(seed=11):
    W, H = 62, 58
    cv = snow_dome_bush(W, H, 30, 24, 25, 19, seed)
    return finish(cv)


def arbusto_bajo(seed=12):
    W, H = 50, 36
    cv = Canvas(W, H)
    rs = np.random.RandomState(seed)
    leaves_ring(cv, 25, 20, 22, 12, 16, 7, 2.6, seed, below_only=False)
    ms = [(13, 16, 8, 6), (25, 12, 9, 6.5), (37, 16, 8, 6), (19, 22, 8, 5.5), (32, 22, 8, 5.5)]
    for i, (x, y, rx, ry) in enumerate(sorted(ms, key=lambda t: t[1])):
        m = puff(W, H, x, y, rx, ry, seed * 10 + i)
        shade_puff(cv, m, x, y, rx, ry, seed * 10 + i)
    return finish(cv)


def matorral(seed=13):
    W, H = 33, 30
    cv = Canvas(W, H)
    leaves_ring(cv, 16, 16, 13, 9, 12, 5.5, 2.2, seed, below_only=False)
    for i, (x, y, rx, ry) in enumerate([(11, 12, 5.5, 4.5), (20, 11, 6, 4.5), (15, 17, 6, 4.5), (22, 18, 4.5, 3.5)]):
        m = puff(W, H, x, y, rx, ry, seed * 10 + i)
        shade_puff(cv, m, x, y, rx, ry, seed * 10 + i)
    return finish(cv)


# ================================================================== arbolitos
def trunk_simple(cv, cx, y0, y1, wd, lean=0.0):
    w, h = cv.w, cv.h
    ys, xs = grid(w, h)
    t = np.clip((ys - y0) / max(1, y1 - y0), 0, 1)
    half = wd / 2 * (0.75 + 0.35 * t ** 2)
    x = cx + lean * (1 - t)
    m = (np.abs(xs - x) <= half) & (ys >= y0) & (ys <= y1)
    cv.put(m, 'b2')
    cv.put(m & (xs < x - half * 0.2), 'b1')
    cv.put(m & (xs > x + half * 0.35), 'b3')
    return m


def small_tree(W, H, puffs, trunk_h, seed, foliage=('h2', 'h3', 'f5')):
    cv = Canvas(W, H)
    ys, xs = grid(W, H)
    base = H - 3
    cx = W / 2
    trunk_simple(cv, cx, base - trunk_h - 6, base, 5)
    # follaje oscuro verde debajo de los bultos, con hojas dentadas
    f = np.zeros((H, W), bool)
    for (x, y, rx, ry) in puffs:
        f |= ellipse(W, H, x, y + 4, rx + 1.5, ry + 2.5, 0.08, int(x * 3 + y), (6, 9))
    bot = edge_bottom(f, 1)
    rs = np.random.RandomState(seed)
    for y, x in zip(*np.nonzero(bot)):
        if rs.rand() < 0.35:
            for d in range(1, rs.randint(2, 4)):
                if y + d < H:
                    f[y + d, x] = True
    cv.put(f, foliage[0])
    cv.put(f & edge_bottom(f, 2), foliage[1])
    cv.put(f & edge_bottom(f, 1), foliage[2])
    cv.put(f & (xs > W * 0.65) & ~edge_top(f, 2), foliage[1])
    for i, (x, y, rx, ry) in enumerate(sorted(puffs, key=lambda p: p[1])):
        m = puff(W, H, x, y, rx, ry, seed * 10 + i)
        shade_puff(cv, m, x, y, rx, ry, seed * 10 + i)
    # brillo menta bajo la nieve
    snow = cv.mask(['n0', 'n1', 'n2', 'n3', 'n4'])
    below = np.zeros_like(snow); below[1:] = snow[:-1]
    cv.put(f & ~snow & below & (xs < W * 0.6), 'h1')
    return cv, base


def arbolito(seed=14):
    W, H = 42, 56
    cv, base = small_tree(W, H, [(21, 12, 11, 8), (12, 22, 9, 7), (30, 22, 9, 7), (21, 27, 10, 7)], 14, seed)
    return finish(cv), base


def arbolito_grande(seed=15):
    W, H = 58, 70
    cv, base = small_tree(W, H, [(30, 13, 13, 9.5), (14, 27, 11, 8), (44, 27, 11, 8), (24, 33, 12, 8), (38, 34, 10, 7)], 18, seed)
    return finish(cv), base


def arbolito_joven(seed=16):
    W, H = 28, 48
    cv = Canvas(W, H)
    base = H - 3
    trunk_simple(cv, 14, 8, base, 3)
    clumps = [(14, 7, 6, 4), (8, 15, 6, 3.6), (20, 19, 6, 3.6), (8, 25, 5.5, 3.4), (19, 30, 6, 3.4), (12, 34, 5, 3)]
    for i, (x, y, rx, ry) in enumerate(clumps):
        f = ellipse(W, H, x, y + 2.5, rx + 1, ry + 1.5, 0.1, i, (5, 7))
        cv.put(f, 'f4'); cv.put(f & edge_bottom(f, 1), 'f5'); cv.put(f & edge_top(f, 2) & (np.arange(W)[None, :] < x), 'f3')
        m = puff(W, H, x, y, rx, ry, seed * 10 + i)
        shade_puff(cv, m, x, y, rx, ry, seed * 10 + i)
    return finish(cv), base


def arbolito_pelado(seed=17):
    W, H = 26, 40
    cv = Canvas(W, H)
    base = H - 3
    ys, xs = grid(W, H)
    br = line_mask(W, H, [(13, base), (13, 18), (12, 8)], 1.0)
    br |= line_mask(W, H, [(13, 24), (6, 15)], 0.6) | line_mask(W, H, [(13, 20), (20, 12)], 0.6)
    br |= line_mask(W, H, [(13, 30), (19, 24)], 0.6) | line_mask(W, H, [(12, 13), (8, 7)], 0.5)
    cv.put(br, 'b2'); cv.put(br & (xs < 13), 'b1'); cv.put(br & edge_bottom(br, 1), 'b3')
    for i, (x, y) in enumerate(((12, 7), (6, 14), (20, 11), (19, 23), (8, 6))):
        f = ellipse(W, H, x, y + 1.6, 3.2, 1.8)
        cv.put(f, 'f3'); cv.put(f & edge_bottom(f, 1), 'f4')
        m = ellipse(W, H, x, y, 3, 1.9, 0.1, i)
        cv.put(m, 'n1'); cv.put(m & edge_bottom(m, 1), 'n2')
    return finish(cv), base


def arbol_flaco(seed=18):
    W, H = 46, 80
    cv = Canvas(W, H)
    base = H - 4
    ys, xs = grid(W, H)
    tr = line_mask(W, H, [(23, base), (23, 40), (22, 28)], 2.4)
    tr |= line_mask(W, H, [(23, 44), (14, 32)], 1.3) | line_mask(W, H, [(23, 38), (32, 27)], 1.3)
    tr |= line_mask(W, H, [(22, 30), (12, 20)], 1.1) | line_mask(W, H, [(22, 30), (31, 15)], 1.1)
    # raices
    tr |= line_mask(W, H, [(21, base - 3), (16, base)], 1.2) | line_mask(W, H, [(25, base - 3), (30, base)], 1.2)
    cv.put(tr, 'b2'); cv.put(tr & (xs < 22.5), 'b1'); cv.put(tr & (xs > 24.2), 'b3')
    clumps = [(14, 33, 10, 7), (33, 28, 10, 7), (12, 20, 10, 7), (31, 14, 11, 7.5), (21, 10, 9, 6.5)]
    for i, (x, y, rx, ry) in enumerate(clumps):
        f = ellipse(W, H, x, y + 3, rx + 1, ry + 2, 0.1, i, (6, 9))
        cv.put(f, 'f3'); cv.put(f & edge_bottom(f, 2), 'f4'); cv.put(f & edge_bottom(f, 1), 'f5')
        m = puff(W, H, x, y, rx, ry, seed * 10 + i)
        shade_puff(cv, m, x, y, rx, ry, seed * 10 + i)
    return finish(cv), base


# ================================================================== troncos
def tronco_caido(seed=19):
    W, H = 98, 42
    cv = Canvas(W, H)
    ys, xs = grid(W, H)
    x0, x1, yc, r = 12, 92, 24, 11
    body = (xs >= x0) & (xs <= x1) & (np.abs(ys - yc) <= r * 0.95)
    body |= ellipse(W, H, x1, yc, 5, r * 0.95)
    # corteza
    cv.put(body, 'b2')
    cv.put(body & (ys < yc - r * 0.35), 'b1')
    cv.put(body & (ys > yc + r * 0.4), 'b3')
    cv.put(body & edge_bottom(body, 1), 'b4')
    for i in range(9):
        gx = 18 + i * 8
        cv.put(body & (np.abs(xs - gx - np.sin(ys * 0.6 + i)) < 0.6) & (ys > yc - 2), 'b3')
    # boca hueca a la izquierda (elipse vista de frente)
    end = ellipse(W, H, x0, yc, 6, r)
    cv.put(end, 'b1')
    hole = ellipse(W, H, x0 + 0.5, yc + 0.5, 4, r - 2.5)
    cv.put(hole, 'b4'); cv.put(hole & ~ellipse(W, H, x0 + 1.5, yc + 1.5, 3, r - 4), 'b3')
    # nudo arriba
    kn = ellipse(W, H, 70, yc - 6, 4.5, 2)
    cv.put(kn, 'b4'); cv.put(kn & edge_top(kn, 1), 'b1')
    # manta de nieve encima
    uu = ((xs + 3) / 11.0) % 1.0
    bump = np.sqrt(np.clip(1 - (2 * uu - 1) ** 2, 0, 1))
    sn = (body | end) & (ys < yc - 1 + 3 * bump) & ~kn & (xs > x0 - 3)
    sn |= ellipse(W, H, 50, yc - r + 1, 36, 4, 0.05, 2) & (xs > x0 + 2)
    sn &= ~(hole | kn)
    snow_area(cv, sn, seed=seed)
    sn2 = ellipse(W, H, 40, H - 4, 30, 2.4, 0.1, 5)
    cv.put(sn2 & (cv.k == 0), 'n1'); cv.put(sn2 & (cv.k == 0) & edge_bottom(sn2, 1), 'n2')
    return finish(cv)


def tronco_hueco(seed=20):
    """tronco tumbado que apunta hacia la camara (largo hacia arriba en pantalla)"""
    W, H = 42, 88
    cv = Canvas(W, H)
    ys, xs = grid(W, H)
    cx, y0, y1, r = 21, 8, 74, 13
    body = (np.abs(xs - cx) <= r) & (ys >= y0) & (ys <= y1)
    body |= ellipse(W, H, cx, y0, r, 6)
    cv.put(body, 'b2')
    cv.put(body & (xs < cx - r * 0.45), 'b1')
    cv.put(body & (xs > cx + r * 0.5), 'b3')
    for i in range(6):
        gx = cx - 9 + i * 3.6
        cv.put(body & (np.abs(xs - gx) < 0.6) & ((ys.astype(int) + i * 5) % 13 < 7), 'b3')
    # nieve encima (casi todo el largo)
    nz = smooth_noise(W, H, 5, seed)
    sn = body & (np.abs(xs - cx - 1) <= r * 0.72 + 2 * (nz - 0.5) * 2) & (ys < y1 - 6)
    snow_area(cv, sn, seed=seed)
    # boca (la cara de adelante, abajo)
    end = ellipse(W, H, cx, y1, r, 8)
    cv.put(end, 'b1'); cv.put(end & (xs > cx + 4), 'b2')
    hole = ellipse(W, H, cx, y1 + 0.5, r - 3, 5.5)
    cv.put(hole, 'b4'); cv.put(hole & edge_top(hole, 2), 'b3')
    # hiedra
    rs = np.random.RandomState(seed)
    for (x, y) in ((cx - r + 1, 24), (cx + r - 1, 36), (cx - r + 2, 50), (cx + r - 2, 18), (cx - 4, y1 - 2)):
        for k in range(3):
            lm = leaf(W, H, x, y, rs.uniform(0, 6.28), 4.5, 1.8)
            cv.put(lm, 'h1'); cv.put(lm & edge_top(lm, 1), 'h0'); cv.put(lm & edge_bottom(lm, 1), 'h2')
    return finish(cv)


# ================================================================== regalos
def regalo(v=1):
    """caja 3/4: tapa clara, dos caras (frente y lado en sombra), cinta y monio"""
    cols = {1: (('k0', 'k1', 'k2', 'k3'), ('w0', 'w1', 'w2')),       # rosado/rojo con cinta dorada
            2: (('q0', 'q1', 'q2', 'q3'), ('e0', 'e1', 'e2')),       # azul con cinta verde
            3: (('e0', 'e1', 'e2', 'e3'), ('k0', 'k1', 'k2'))}[v]    # verde con cinta roja
    body, rib = cols
    W, H = 30, 32
    cv = Canvas(W, H)
    ys, xs = grid(W, H)
    hgt = {1: 13, 2: 16, 3: 9}[v]
    wd = {1: 22, 2: 20, 3: 24}[v]
    x0 = (W - wd) / 2
    top_y = H - 3 - hgt - 8
    top = (xs >= x0) & (xs < x0 + wd) & (ys >= top_y) & (ys < top_y + 8)
    front = (xs >= x0) & (xs < x0 + wd) & (ys >= top_y + 8) & (ys < top_y + 8 + hgt)
    cv.put(top, body[0]); cv.put(top & edge_bottom(top, 1), body[1])
    cv.put(front, body[1]); cv.put(front & (xs >= x0 + wd * 0.62), body[2])
    cv.put(front & edge_bottom(front, 1), body[3])
    mx = x0 + wd / 2
    rv = (np.abs(xs - mx) < 2) & (top | front)
    rh = (np.abs(ys - (top_y + 4)) < 1.5) & top
    cv.put(rv | rh, rib[1]); cv.put((rv | rh) & (xs < mx), rib[0]); cv.put(rv & front & (xs > mx), rib[2])
    # monio: dos lazos y nudo
    for s in (-1, 1):
        lz = ellipse(W, H, mx + s * 4.6, top_y, 4.6, 3.4, 0.05, 3 + s)
        cv.put(lz, rib[1]); cv.put(lz & edge_top(lz, 1), rib[0]); cv.put(lz & ellipse(W, H, mx + s * 4.2, top_y + 1, 1.5, 1), rib[2])
    kn = ellipse(W, H, mx, top_y + 2, 1.8, 1.6)
    cv.put(kn, rib[2]); cv.put(kn & edge_top(kn, 1), rib[1])
    return finish(cv)


# ================================================================== pino de navidad con guirnaldas
def pino_navidad(k=1.15, seed=21):
    from pino import make_pine
    cv0, base = make_pine(k, seed, 5, False)
    cv = Canvas(cv0.w, cv0.h + 8)
    cv.k[8:] = cv0.k
    base += 8
    a = cv.k
    H, W = a.shape
    ys, xs = grid(W, H)
    mask = cv.mask()
    # guirnaldas doradas onduladas que cruzan cada piso
    from pino import TIERS
    for i, (yt, yb, hw) in enumerate(TIERS[5][1:]):
        yb, hw = yb * k + 8, hw * k
        y_mid = yb - 9 * k
        for x in range(W):
            if abs(x - W / 2) > hw * 0.98:
                continue
            u = (x - W / 2) / hw
            y = y_mid + 4 * u * u + 1.6 * np.sin(x * 0.45 + i)
            for d, key in ((0, 'w0'), (1, 'c1')):
                yy = int(round(y)) + d
                if 0 <= yy < H and mask[yy, x]:
                    a[yy, x] = KID[key]
    # bolas rojas y focos de colores
    rs = np.random.RandomState(seed)
    snow = cv.mask(['n0', 'n1', 'n2', 'n3'])
    fr = cv.mask(['f2', 'f3', 'f4', 'f5'])
    pts = list(zip(*np.nonzero(fr)))
    rs.shuffle(pts)
    used = []
    for (y, x) in pts:
        if all(abs(y - p) + abs(x - q) > 13 for p, q in used) and y + 2 < H and x + 2 < W:
            a[y:y + 3, x:x + 3][mask[y:y + 3, x:x + 3]] = KID['k1']
            a[y, x] = KID['k0']; a[y + 2, x + 2] = KID['k3'] if mask[y + 2, x + 2] else a[y + 2, x + 2]
            used.append((y, x))
        if len(used) > 22:
            break
    # colores que el juego enciende de noche: #c14240 (k1), #f9c957 (x1), #c9b27a (c0), #69a88c (e0)
    bulbs = ['k1', 'e0', 'c0', 'x1']
    pts = list(zip(*np.nonzero(snow)))
    rs.shuffle(pts)
    used2 = []
    for (y, x) in pts:
        if all(abs(y - p) + abs(x - q) > 15 for p, q in used2 + used) and y + 2 < H:
            c = bulbs[len(used2) % len(bulbs)]
            a[y, x] = KID[c]; a[y + 1, x] = KID[c]
            if x + 1 < W and mask[y, x + 1]:
                a[y, x + 1] = KID[c]
            used2.append((y, x))
        if len(used2) > 26:
            break
    # estrella dorada arriba
    top = np.nonzero(mask.any(1))[0].min()
    cx = int(W / 2)
    sy = top - 1
    star = [(0, -5), (0, -4), (-1, -3), (0, -3), (1, -3), (-1, -2), (0, -2), (1, -2),
            (-5, -1), (-4, -1), (-3, -1), (-2, -1), (-1, -1), (0, -1), (1, -1), (2, -1), (3, -1), (4, -1), (5, -1),
            (-3, 0), (-2, 0), (-1, 0), (0, 0), (1, 0), (2, 0), (3, 0), (-2, 1), (-1, 1), (0, 1), (1, 1), (2, 1),
            (-3, 2), (-2, 2), (2, 2), (3, 2), (-3, 3), (3, 3)]
    for dx, dy in star:
        yy, xx = sy + dy, cx + dx
        if 0 <= yy < H:
            a[yy, xx] = KID['x1']
    for dx, dy in ((0, -4), (0, -3), (-1, -1), (0, -1), (-1, 0), (-2, -1)):
        a[sy + dy, cx + dx] = KID['x0']
    for dx, dy in ((2, 1), (3, 2), (3, 3), (1, 1), (3, 0), (4, -1)):
        a[sy + dy, cx + dx] = KID['c1']
    selout(cv)
    return cv, base


CATALOGO = {
    'piedrita': piedrita, 'rocas': rocas, 'rocas-grandes': rocas_grandes, 'roca-musgo': roca_musgo,
    'roca-musgo-alta': roca_musgo_alta, 'roca-hiedra': roca_hiedra, 'matita': matita, 'arbusto-roseta': arbusto_roseta,
    'planta-hojas': planta_hojas, 'arbusto-redondo': arbusto_redondo, 'arbusto-grande': arbusto_grande,
    'arbusto-bajo': arbusto_bajo, 'matorral': matorral, 'tronco-caido': tronco_caido, 'tronco-hueco': tronco_hueco,
}

if __name__ == '__main__':
    from PIL import Image
    ims = [f().img() for f in CATALOGO.values()]
    ims += [arbolito()[0].img(), arbolito_grande()[0].img(), arbolito_joven()[0].img(), arbolito_pelado()[0].img(), arbol_flaco()[0].img()]
    ims += [regalo(1).img(), regalo(2).img(), regalo(3).img()]
    W = sum(i.width for i in ims) + 6 * len(ims)
    H = max(i.height for i in ims) + 4
    bg = Image.new('RGBA', (W, H), (205, 213, 233, 255))
    x = 0
    for im in ims:
        bg.alpha_composite(im, (x, H - im.height - 2)); x += im.width + 6
    zoom(bg, 2).save('/tmp/t_obj2.png')
    zoom(pino_navidad()[0].img(), 2).save('/tmp/t_pinonav.png')
    print(bg.size)


# ================================================================== farolito de piso (luz para rincones oscuros)
def farolito(frame=0):
    from objetos import linterna
    W, H = 26, 40
    cv = Canvas(W, H)
    ys, xs = grid(W, H)
    # piedra de base con nieve
    rock(cv, 13, 33, 11, 6.5, 31, snow=0.45)
    light = linterna(cv, 13, 6, frame)
    tidy(cv, passes=1)
    selout(cv, only=[k for k in KEYS if not k.startswith('x')])
    return cv, light
