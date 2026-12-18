"""Objetos del mapa en 3/4 cenital: tocon, banca, faroles, antorcha, rocas, arbustos, cojines y cercas."""
import numpy as np
from scipy import ndimage as ndi
from pt import *
from arbol import puff, shade_puff

WOOD = ['w0', 'w1', 'w2', 'w3', 'w4']


def cyl(cv, x0, x1, y0, y1, ramp=WOOD, cap=True, grain=0):
    """palo/cilindro vertical: luz a la izquierda, sombra a la derecha, tapa eliptica arriba"""
    h, w = cv.h, cv.w
    ys, xs = grid(w, h)
    wd = x1 - x0
    m = (xs >= x0) & (xs < x1) & (ys >= y0) & (ys < y1)
    u = (xs - x0) / max(wd, 1)
    cv.put(m, ramp[2])
    cv.put(m & (u < 0.38), ramp[1])
    cv.put(m & (u < 0.15) & (wd > 5), ramp[2])
    cv.put(m & (u > 0.68), ramp[3])
    cv.put(m & (u > 0.86), ramp[4])
    if grain:
        rs = np.random.RandomState(grain)
        for i in range(int((y1 - y0) / 7)):
            gx = int(x0 + wd * rs.uniform(0.3, 0.7))
            gy = int(y0 + rs.uniform(2, y1 - y0 - 5))
            L = rs.randint(3, 6)
            sl = (slice(gy, gy + L), slice(gx, gx + 1))
            cv.k[sl][m[sl]] = KID[ramp[3]]
    if cap:
        ce = ellipse(w, h, x0 + wd / 2, y0, wd / 2, max(1.5, wd / 4))
        cv.put(ce, ramp[1])
        cv.put(ce & edge_top(ce, 1), ramp[0])
    return m


def snowcap(cv, cx, cy, rx, ry, seed=0, drip=0):
    """montoncito de nieve (bulto) con gotas colgando opcionales"""
    m = puff(cv.w, cv.h, cx, cy, rx, ry, seed)
    shade_puff(cv, m, cx, cy, rx, ry, seed)
    if drip:
        rs = np.random.RandomState(seed)
        bot = edge_bottom(m, 1)
        yy, xx = np.nonzero(bot)
        for _ in range(drip):
            j = rs.randint(len(yy))
            y, x = yy[j], xx[j]
            L = rs.randint(2, 4)
            for d in range(1, L + 1):
                if y + d < cv.h and cv.k[y + d, x] == 0 or True:
                    cv.k[y + d, x] = KID['n2' if d < L else 'n3']
    return m


def bar(cv, x0, x1, y, th, ramp=WOOD):
    """viga horizontal vista desde arriba: cara de arriba clara, canto de abajo oscuro"""
    h, w = cv.h, cv.w
    ys, xs = grid(w, h)
    m = (xs >= x0) & (xs < x1) & (ys >= y) & (ys < y + th)
    cv.put(m, ramp[2])
    cv.put(m & (ys < y + th * 0.45), ramp[1])
    cv.put(m & (ys >= y + th - 2), ramp[3])
    cv.put(m & (ys >= y + th - 1), ramp[4])
    return m


def line_mask(w, h, pts, r):
    ys, xs = grid(w, h)
    m = np.zeros((h, w), bool)
    for (ax, ay), (bx, by) in zip(pts[:-1], pts[1:]):
        for t in np.linspace(0, 1, int(np.hypot(bx - ax, by - ay) * 2) + 2):
            px, py = ax + (bx - ax) * t, ay + (by - ay) * t
            m |= (xs - px) ** 2 + (ys - py) ** 2 <= r * r
    return m


# ---------------------------------------------------------------- tocon
def tocon(seed=2):
    W, H = 54, 42
    cv = Canvas(W, H)
    ys, xs = grid(W, H)
    cx, top, bot = 27, 10, 29
    rx = 11.5
    body = (np.abs(xs - cx) <= rx) & (ys >= top) & (ys <= bot)
    body |= ellipse(W, H, cx, bot, rx, 3.5)
    rs = np.random.RandomState(seed)
    # raices
    for a, L, dy in ((-1, 13, 4), (-0.35, 6, 7), (0.35, 7, 7), (1, 14, 3)):
        sx = cx + a * rx * 0.75
        ex = sx + np.sign(a) * L
        ey = bot + dy + rs.uniform(-0.5, 1)
        for t in np.linspace(0, 1, 30):
            px = sx + (ex - sx) * t ** 1.2
            py = bot - 8 + (ey - bot + 8) * t ** 0.6
            r = 4.2 * (1 - t) ** 0.9 + 1.0
            body |= (xs - px) ** 2 + (ys - py) ** 2 <= r * r
    cv.put(body, 't4')
    u = (xs - (cx - rx)) / (2 * rx)
    cv.put(body & (u < 0.35), 't3')
    cv.put(body & (u > 0.7), 't5')
    cv.put(body & edge_bottom(body, 1), 't6')
    # vetas de corteza (bloques verticales)
    for i in range(7):
        gx = int(cx - rx + 2 + i * 3.3)
        gy = top + 3 + (i * 5) % 7
        sl = (slice(gy, gy + 5 + i % 3), slice(gx, gx + 1))
        cv.k[sl][body[sl]] = KID['t5' if gx > cx else 't4']
    # cara de arriba con anillos
    face = ellipse(W, H, cx, top, rx, 6)
    cv.put(face, 't1')
    for r, c in ((0.78, 't2'), (0.5, 't1'), (0.3, 't2')):
        ring = ellipse(W, H, cx + 0.5, top + 0.3, rx * r, 6.5 * r) & ~ellipse(W, H, cx + 0.5, top + 0.3, rx * r - 1, 6.5 * r - 0.8)
        cv.put(ring & face, c)
    cv.put(face & edge_top(face, 1), 't0')
    cv.put(face & edge_bottom(face, 1), 't3')
    cv.put(face & (xs > cx + rx * 0.75), 't2')
    # nieve en la base
    for (sx, sy, r) in ((cx - 7, bot + 6, 2.4), (cx + 8, bot + 6, 2.2)):
        sn = ellipse(W, H, sx, sy, r * 1.7, r * 0.75, 0.1, int(sx))
        cv.put(sn, 'n1'); cv.put(sn & edge_bottom(sn, 1), 'n2')
    tidy(cv); selout(cv)
    return cv, (cx - 14, bot - 6, 28, 10)


# ---------------------------------------------------------------- banca
def banca(seed=3):
    W, H = 86, 52
    cv = Canvas(W, H)
    ys, xs = grid(W, H)
    rs = np.random.RandomState(seed)
    # sombra/hueco oscuro entre respaldo y asiento, y patas
    cv.put((xs >= 6) & (xs < 80) & (ys >= 19) & (ys < 26), 'r7')
    for lx in (9, 72):
        cv.put((xs >= lx) & (xs < lx + 5) & (ys >= 18) & (ys < 28), 'r6')
        cv.put((xs >= lx) & (xs < lx + 5) & (ys >= 44) & (ys < 49), 'r6')
    planks = [(6, 6, 'r'), (13, 6, 'r'), (25, 9, 's'), (35, 9, 's')]
    for (py, th, kind) in planks:
        x0, x1 = 3, 83
        m = (xs >= x0) & (xs < x1) & (ys >= py) & (ys < py + th)
        m &= ~(((xs < x0 + 1) | (xs >= x1 - 1)) & ((ys < py + 1) | (ys >= py + th - 1)))
        if kind == 's':
            cv.put(m, 'r1')
            cv.put(m & (ys < py + 2), 'r0')
            cv.put(m & (ys >= py + th - 3), 'r3')
            cv.put(m & (ys >= py + th - 2), 'r4')
            cv.put(m & (ys >= py + th - 1), 'r5')
        else:
            cv.put(m, 'r2')
            cv.put(m & (ys < py + 2), 'r1')
            cv.put(m & (ys >= py + th - 2), 'r4')
            cv.put(m & (ys >= py + th - 1), 'r5')
        cv.put(m & (xs >= x1 - 3), 'r3' if kind == 's' else 'r4')
        for i in range(3 if kind == 's' else 2):
            gy = int(py + 2 + rs.randint(0, max(1, th - 4)))
            gx = int(rs.uniform(8, 58))
            cv.put((ys.astype(int) == gy) & (xs >= gx) & (xs < gx + rs.randint(8, 20)) & m, 'r2' if kind == 's' else 'r3')
        for nx in (11, 74):
            cv.k[py + th // 2 - 1, nx] = KID['r6']
    # nieve sobre el respaldo con carambanos
    for i, x in enumerate(range(8, 82, 12)):
        snowcap(cv, x + rs.uniform(-1, 1), 6.2, 7.5 + rs.uniform(-1, 1.5), 3.3, seed * 9 + i, drip=1)
    # nieve sobre el asiento (montoncitos)
    for i, x in enumerate((16, 58)):
        snowcap(cv, x, 25.5, 6 + i, 2.6, seed * 5 + i)
    sn = np.zeros((H, W), bool)
    for x in range(6, 82, 9):
        sn |= ellipse(W, H, x + rs.uniform(-1, 1), 47.5, 5 + rs.uniform(0, 1.5), 2.2, 0.1, x)
    cv.put(sn & (cv.k == 0) | (sn & (ys > 45)), 'n1')
    cv.put(sn & edge_bottom(sn, 1), 'n2')
    tidy(cv); selout(cv)
    return cv, (3, 24, 80, 24)


# ---------------------------------------------------------------- linterna
def linterna(cv, cx, top, frame=0):
    """linterna de metal oscuro colgando: argolla, techo, vidrio con llama, base"""
    h, w = cv.h, cv.w
    ys, xs = grid(w, h)
    M = ['m1', 'm2', 'm3', 'm4']
    # argolla
    ring = ellipse(w, h, cx, top + 3, 3.2, 3.2) & ~ellipse(w, h, cx, top + 3, 1.6, 1.6)
    cv.put(ring, 'm2'); cv.put(ring & (xs > cx), 'm3')
    # techo
    roof = ellipse(w, h, cx, top + 9, 7, 3.2) | ((np.abs(xs - cx) <= 7 - (top + 9 - ys) * 0.0) & (ys >= top + 8) & (ys < top + 11) & (np.abs(xs - cx) <= 7))
    cv.put(roof, 'm2'); cv.put(roof & (xs < cx - 2), 'm1'); cv.put(roof & (xs > cx + 3), 'm3')
    cv.put(roof & edge_top(roof, 1) & (xs < cx + 2), 'm0')
    # cuerpo: marco + vidrio
    body = (np.abs(xs - cx) <= 6) & (ys >= top + 11) & (ys < top + 23)
    cv.put(body, 'm3')
    glass = (np.abs(xs - cx) <= 4) & (ys >= top + 12) & (ys < top + 22)
    cv.put(glass, 'x3')
    flick = [0, 1, 0, -1][frame % 4]
    fl = ellipse(w, h, cx, top + 17.5 - flick * 0.3, 2.4, 3.4)
    cv.put(glass & fl, 'x2')
    cv.put(glass & ellipse(w, h, cx, top + 18, 1.3, 2.2 + 0.3 * flick), 'x1')
    cv.put(glass & ellipse(w, h, cx, top + 18.5, 0.8, 1.2), 'x0')
    cv.put(glass & (ys >= top + 21), 'x4')
    cv.put(body & (np.abs(xs - cx) <= 0.6) & ~(glass & fl), 'm4')            # barrita del medio
    cv.put(body & (xs > cx + 5), 'm4')
    cv.put(body & (xs < cx - 5), 'm2')
    # reflejo en el vidrio
    cv.put(glass & (xs < cx - 2.5) & (ys < top + 16) & (ys > top + 12), 'x1')
    # base
    base = (np.abs(xs - cx) <= 6) & (ys >= top + 23) & (ys < top + 26)
    cv.put(base, 'm2'); cv.put(base & (xs > cx + 2), 'm3'); cv.put(base & edge_bottom(base, 1), 'm4')
    cv.put(base & edge_top(base, 1) & (xs < cx), 'c1')
    return (cx, top + 18)


def cuerda(cv, x, y0, y1):
    ys, xs = grid(cv.w, cv.h)
    m = (np.abs(xs - x) <= 0.6) & (ys >= y0) & (ys < y1)
    cv.put(m, 'c1')
    cv.put(m & (ys.astype(int) % 3 == 0), 'c2')


def farol(frame=0):
    W, H = 56, 92
    cv = Canvas(W, H)
    ys, xs = grid(W, H)
    px0, px1 = 30, 39
    # base de piedra (bloque con cara de arriba)
    st = ellipse(W, H, 34.5, 81, 10, 9, 0.08, 4, (3, 5)) & (ys > 70)
    st |= (np.abs(xs - 34.5) <= 9.5) & (ys >= 70) & (ys < 86)
    st &= ~(((xs < 26) | (xs > 43)) & (ys > 84))
    cv.put(st, 'p2')
    cv.put(st & (xs < 31), 'p1')
    cv.put(st & (xs > 39), 'p3')
    cv.put(st & edge_bottom(st, 2), 'p4')
    # grietas de la piedra (bloques)
    for (a, b) in (((28, 77), (33, 81)), ((37, 74), (40, 79)), ((33, 81), (36, 85))):
        cv.put(line_mask(W, H, [a, b], 0.5) & st, 'p4')
    # palo
    cyl(cv, px0, px1, 14, 76, grain=5)
    # nieve en la base y en la punta
    snowcap(cv, 34.5, 70, 11, 3.6, 7)
    sn = ellipse(W, H, 33, 87.5, 13, 2.5, 0.1, 2)
    cv.put(sn & (cv.k == 0) | (sn & (ys > 86)), 'n1'); cv.put(sn & edge_bottom(sn, 1), 'n2')
    # travesano a la izquierda con nieve
    bar(cv, 4, 42, 16, 6)
    brace = line_mask(W, H, [(31, 34), (17, 22)], 1.6)
    cv.put(brace & (cv.k == 0) | brace, 'w2'); cv.put(brace & edge_bottom(brace, 1), 'w4')
    cv.put(brace & edge_top(brace, 1), 'w1')
    # amarre de cuerda
    for yy in (17, 19, 21):
        cv.put((xs >= px0 - 1) & (xs < px1 + 1) & (ys.astype(int) == yy), 'c1')
    snowcap(cv, 22, 15.5, 19, 4.2, 11, drip=2)
    snowcap(cv, 34.5, 11, 5.8, 3.6, 12)
    cuerda(cv, 13, 21, 28)
    light = linterna(cv, 13, 26, frame)
    tidy(cv, passes=1); selout(cv)
    # choque: el palo y la base, algo mas grueso
    return cv, (22, 74, 25, 13), [light]


def farol_doble(frame=0):
    W, H = 84, 98
    cv = Canvas(W, H)
    ys, xs = grid(W, H)
    cx = 42
    cyl(cv, cx - 5, cx + 5, 14, 94, grain=8)
    # anillo de nieve a media altura
    snowcap(cv, cx, 63, 7.5, 3.2, 4)
    bar(cv, 6, 78, 16, 6)
    for s in (-1, 1):
        br = line_mask(W, H, [(cx + s * 3, 40), (cx + s * 16, 22)], 1.7)
        cv.put(br, 'w2'); cv.put(br & edge_bottom(br, 1), 'w4'); cv.put(br & edge_top(br, 1), 'w1')
    for yy in (17, 19, 21):
        cv.put((xs >= cx - 6) & (xs < cx + 6) & (ys.astype(int) == yy), 'c1')
    snowcap(cv, 22, 15.5, 18, 4.2, 21, drip=2)
    snowcap(cv, 62, 15.5, 18, 4.2, 22, drip=2)
    snowcap(cv, cx, 11, 6.5, 3.8, 23)
    sn = ellipse(W, H, cx, 94.5, 9, 2.2, 0.1, 3)
    cv.put(sn & (cv.k == 0) | (sn & (ys > 93)), 'n1'); cv.put(sn & edge_bottom(sn, 1), 'n2')
    lights = []
    for lx in (14, 70):
        cuerda(cv, lx, 21, 28)
        lights.append(linterna(cv, lx, 26, frame))
    tidy(cv, passes=1); selout(cv)
    return cv, (cx - 8, H - 14, 16, 12), lights


# ---------------------------------------------------------------- antorcha
def antorcha(frame=0):
    W, H = 20, 42
    cv = Canvas(W, H)
    ys, xs = grid(W, H)
    cx = 10
    cyl(cv, cx - 2, cx + 3, 12, 40, ramp=['c0', 'w1', 'w2', 'w3', 'w4'], cap=False)
    # vendas
    for yy in (16, 22, 28):
        cv.put((np.abs(xs - cx - 0.5) <= 3) & (ys >= yy) & (ys < yy + 2), 'w3')
        cv.put((np.abs(xs - cx - 0.5) <= 3) & (ys.astype(int) == yy) & (xs < cx), 'w2')
    # copa
    cup = (np.abs(xs - cx - 0.5) <= 3.5) & (ys >= 10) & (ys < 14)
    cv.put(cup, 'm2'); cv.put(cup & (xs > cx + 1), 'm3'); cv.put(cup & edge_top(cup, 1), 'm1')
    # llama (4 cuadros, se mece)
    sway = [0, 0.8, 0.2, -0.7][frame % 4]
    hgt = [9, 10, 8.5, 9.5][frame % 4]
    fl = np.zeros((H, W), bool)
    for t in np.linspace(0, 1, 30):
        y = 11 - t * hgt
        r = 3.4 * (1 - t) ** 0.8 + 0.3
        x = cx + 0.5 + sway * t ** 1.5 * 2
        fl |= (xs - x) ** 2 + ((ys - y) * 0.9) ** 2 <= r * r
    cv.put(fl, 'x3')
    inner = ndi.binary_erosion(fl, iterations=1)
    cv.put(inner, 'x2')
    cv.put(ndi.binary_erosion(fl, iterations=2) & (ys > 11 - hgt * 0.7), 'x1')
    cv.put(ndi.binary_erosion(fl, iterations=3) & (ys > 11 - hgt * 0.45), 'x0')
    # chispa
    sy = [2, 1, 3, 0][frame % 4]
    cv.k[max(0, sy), int(cx + 1 + sway * 2)] = KID['x1']
    tidy(cv, passes=1)
    selout(cv, only=[k for k in KEYS if not k.startswith('x')])
    return cv


# ---------------------------------------------------------------- roca nevada
def roca(seed=5, W=78, H=58):
    cv = Canvas(W, H)
    ys, xs = grid(W, H)
    rs = np.random.RandomState(seed)
    # bloques de piedra (de atras hacia adelante)
    chunks = [(0.52, 0.42, 0.28, 0.3), (0.26, 0.6, 0.2, 0.26), (0.74, 0.6, 0.21, 0.27), (0.48, 0.72, 0.2, 0.2)]
    allm = np.zeros((H, W), bool)
    for i, (fx, fy, frx, fry) in enumerate(chunks):
        cx, cy, rx, ry = fx * W, fy * H, frx * W, fry * H
        m = ellipse(W, H, cx, cy, rx, ry, 0.07, seed + i, (3, 4))
        m &= ys < cy + ry * 0.78
        ring = ndi.binary_dilation(m) & ~m & allm
        cv.put(m, 'p2')
        cv.put(ring, 'p4')
        # caras: arriba-izquierda clara, derecha y abajo oscura (con quiebre diagonal)
        cv.put(m & ellipse(W, H, cx - rx * 0.35, cy - ry * 0.2, rx * 0.6, ry * 0.55, 0.08, i + 20), 'p1')
        cv.put(m & ~ellipse(W, H, cx - rx * 0.2, cy - ry * 0.1, rx * 1.0, ry * 0.95, 0.06, i + 30), 'p3')
        cv.put(m & edge_bottom(m, 2), 'p3')
        cv.put(m & edge_bottom(m, 1), 'p4')
        cv.put(m & edge_top(m, 1), 'p4' if i else 'p1')
        # nieve encima del bloque
        uu = ((xs - cx + 50) / 9.0) % 1.0
        bump = np.sqrt(np.clip(1 - (2 * uu - 1) ** 2, 0, 1))
        sn = m & (ys < cy - ry * 0.42 + 3.0 * bump - 1.5 * np.abs(xs - cx) / rx)
        sn = ndi.binary_opening(sn, np.ones((2, 2)))
        cv.put(sn, 'n1')
        cv.put(sn & (ys > cy - ry * 0.42 + 3.0 * bump - 1.5 * np.abs(xs - cx) / rx - 2.5), 'n2')
        cv.put(sn & edge_bottom(sn, 1), 'n3')
        cv.put(sn & (xs - cx > rx * 0.5) & ~edge_top(sn, 2), 'n2')
        allm |= m
    # nieve amontonada al pie
    for x in np.linspace(W * 0.15, W * 0.85, 5):
        sn = ellipse(W, H, x + rs.uniform(-2, 2), H - 5, 7 + rs.uniform(0, 3), 2.6, 0.1, int(x))
        cv.put(sn & (cv.k == 0) | (sn & (ys > H - 6)), 'n1')
        cv.put(sn & edge_bottom(sn, 1), 'n2')
    tidy(cv); selout(cv)
    a = cv.mask()
    xs_ = np.nonzero(a.any(0))[0]
    return cv, (int(xs_.min()) + 3, int(H * 0.55), int(xs_.max() - xs_.min()) - 6, int(H * 0.36))


# ---------------------------------------------------------------- arbusto nevado
def arbusto(seed=6, W=64, H=58):
    cv = Canvas(W, H)
    ys, xs = grid(W, H)
    rs = np.random.RandomState(seed)
    mound = ellipse(W, H, W / 2, H * 0.56, W * 0.44, H * 0.38, 0.05, seed, (5, 8))
    cv.put(mound, 'f4')
    # hojas: racimos redondos (de atras hacia adelante)
    clumps = []
    for _ in range(170):
        x = rs.uniform(4, W - 4); y = rs.uniform(H * 0.25, H - 5)
        if mound[int(y), int(x)]:
            clumps.append((y, x))
    for y, x in sorted(clumps):
        c = ellipse(W, H, x, y, 4.2, 3.4, 0.1, int(x * 3 + y))
        cv.put(c, 'f3')
        cv.put(c & edge_bottom(c, 2), 'f4')
        cv.put(c & edge_top(c, 2) & (xs < x + 1), 'f2')
        cv.put(c & edge_top(c, 1) & (xs < x - 1), 'f1')
    body = cv.mask()
    cv.put(body & edge_bottom(body, 2), 'f5')
    cv.put(body & (xs > W * 0.74) & ~edge_top(body, 2), 'f4')
    # nieve encima
    items = [(0.43, 0.32, 0.27, 0.17), (0.70, 0.37, 0.2, 0.15), (0.25, 0.47, 0.19, 0.14), (0.52, 0.5, 0.22, 0.15), (0.78, 0.55, 0.13, 0.11), (0.35, 0.64, 0.15, 0.1)]
    ms = []
    for i, (fx, fy, frx, fry) in enumerate(items):
        cx, cy, rx, ry = fx * W, fy * H, frx * W, fry * H
        ms.append((puff(W, H, cx, cy, rx, ry, seed * 10 + i), cx, cy, rx, ry))
    for i, (m, cx, cy, rx, ry) in enumerate(sorted(ms, key=lambda t: t[2])):
        shade_puff(cv, m, cx, cy, rx, ry, seed * 10 + i)
    tidy(cv); selout(cv)
    return cv, (6, int(H * 0.5), W - 12, int(H * 0.4))


# ---------------------------------------------------------------- montoncito de piedras frias
def piedras(seed=7):
    W, H = 46, 42
    cv = Canvas(W, H)
    ys, xs = grid(W, H)
    rs = np.random.RandomState(seed)
    stones = [(23, 13, 8, 6), (12, 21, 8, 6.5), (33, 21, 8.5, 6.5), (22, 25, 9, 7), (11, 32, 7, 5.5), (25, 34, 8, 6), (36, 32, 6.5, 5)]
    for i, (cx, cy, rx, ry) in enumerate(stones):
        m = ellipse(W, H, cx, cy, rx, ry, 0.08, seed + i, (3, 5))
        cv.put(m, 'q1')
        cv.put(m & ((xs - cx) + (ys - cy) < -rx * 0.2), 'q0')
        cv.put(m & ((xs - cx) - (ys - cy) * 0.3 > rx * 0.35), 'q2')
        cv.put(m & edge_bottom(m, 2), 'q2')
        cv.put(m & edge_bottom(m, 1), 'q3')
        cv.put(m & edge_top(m, 1), 'q3')
        sn = m & (ys < cy - ry * 0.05 + 1.5 * np.sin(xs * 0.6 + i))
        sn = ndi.binary_opening(sn, np.ones((2, 2)))
        cv.put(sn, 'n1'); cv.put(sn & edge_bottom(sn, 1), 'n2')
        cv.put(sn & (xs - cx > rx * 0.45), 'n2')
    tidy(cv); selout(cv)
    return cv, (4, 18, W - 8, 20)


# ---------------------------------------------------------------- cojin
def cojin(color='rojo', seed=8):
    W, H = 46, 32
    cv = Canvas(W, H)
    ys, xs = grid(W, H)
    R = ['k0', 'k1', 'k2', 'k3', 'k4'] if color == 'rojo' else ['e0', 'e1', 'e2', 'e3', 'e4']
    cx, cy = 23, 13.5
    def shape(dy):
        u, v = (xs - cx) / 20.5, (ys - cy - dy) / 11.5
        # lados abombados y esquinas apenas en punta
        m = (np.abs(u) ** 3 + np.abs(v) ** 3) <= 1
        m |= (np.abs(u) ** 1.2 + np.abs(v) ** 1.2 <= 1.5) & (np.abs(u) < 1.04) & (np.abs(v) < 1.07) & \
             (np.abs(np.abs(u) - np.abs(v) * 0.95) < 0.07)
        return m
    m = shape(0)
    front = shape(3) & ~m & (ys > cy)
    cv.put(front, R[3]); cv.put(front & edge_bottom(front, 1), R[4])
    cv.put(m, R[1])
    u, v = (xs - cx) / 20.5, (ys - cy) / 11.5
    cv.put(m & (u * 0.8 + v > 0.45), R[2])
    cv.put(m & (u * 0.8 + v > 0.95), R[3])
    cv.put(m & (u * 0.8 + v < -0.6) & (np.hypot(u, v) > 0.4), R[0])
    # pliegues en X desde el boton (cuñas de 2 px)
    for ang in (0.55, 2.6, 3.7, 5.7):
        L = 10
        pts = [(cx + np.cos(ang) * 1.5, cy + np.sin(ang) * 1), (cx + np.cos(ang) * L, cy + np.sin(ang) * L * 0.55)]
        f = line_mask(W, H, pts, 0.9) & m
        cv.put(f, R[2])
        cv.put(line_mask(W, H, pts, 0.45) & m, R[3])
    btn = ellipse(W, H, cx, cy, 2.4, 1.8)
    cv.put(btn, R[3]); cv.put(btn & edge_top(btn, 1), R[2]); cv.put(btn & edge_bottom(btn, 1), R[4])
    tidy(cv); selout(cv)
    return cv


# ---------------------------------------------------------------- cerca
def cerca(rota=False, n=4, seed=9):
    step = 34
    W, H = step * (n - 1) + 14, 40
    cv = Canvas(W, H)
    ys, xs = grid(W, H)
    rs = np.random.RandomState(seed)
    posts = [7 + i * step for i in range(n)]
    # rieles (detras de los postes)
    for ry_ in (13, 24):
        for i in range(n - 1):
            x0, x1 = posts[i] + 3, posts[i + 1] - 3
            if rota and i == n - 2 and ry_ == 24:
                # riel roto: un pedazo caido en diagonal y una astilla
                br = line_mask(W, H, [(x0 + 2, ry_ + 1), (x0 + 15, ry_ + 9)], 2.0)
                cv.put(br, 'w2'); cv.put(br & edge_top(br, 1), 'w1'); cv.put(br & edge_bottom(br, 1), 'w4')
                st = bar(cv, x1 - 6, x1 + 1, ry_, 5)
                cv.put((xs >= x1 - 8) & (xs < x1 - 5) & (ys >= ry_ + 1) & (ys < ry_ + 3), 'w2')
                continue
            bar(cv, x0, x1, ry_, 5)
            # nieve encima del riel
            for x in range(x0 + 2, x1 - 2, 9):
                if rs.rand() < 0.75:
                    sn = ellipse(W, H, x + 3, ry_ - 0.2, 4.5 + rs.uniform(0, 1.5), 1.6, 0.1, x)
                    cv.put(sn, 'n1'); cv.put(sn & edge_bottom(sn, 1), 'n2')
    for i, px in enumerate(posts):
        cyl(cv, px - 4, px + 4, 7, 36, grain=seed + i)
        snowcap(cv, px, 6.5, 5.2, 3.2, seed * 7 + i)
        sn = ellipse(W, H, px + 1, 36.5, 7, 2, 0.1, i)
        cv.put(sn & (cv.k == 0) | (sn & (ys > 35)), 'n1'); cv.put(sn & edge_bottom(sn, 1), 'n2')
    tidy(cv, passes=1); selout(cv)
    return cv, (2, H - 14, W - 4, 11)


if __name__ == '__main__':
    from PIL import Image
    ims = [tocon()[0].img(), banca()[0].img(), farol()[0].img(), farol_doble()[0].img(), antorcha(0).img(), antorcha(2).img(),
           roca()[0].img(), arbusto()[0].img(), piedras()[0].img(), cojin().img(), cojin('verde').img(), cerca()[0].img(), cerca(True)[0].img()]
    W = sum(i.width for i in ims) + 6 * len(ims)
    H = max(i.height for i in ims) + 4
    bg = Image.new('RGBA', (W, H), tuple(P['g0']))
    x = 0
    for im in ims:
        bg.alpha_composite(im, (x, H - im.height - 2)); x += im.width + 6
    zoom(bg, 2).save('/tmp/t_obj.png')
    print(bg.size)


# ================================================================ objetos pequenos (mismo estilo)
def fogata(frame=0):
    W, H = 44, 40
    cv = Canvas(W, H)
    ys, xs = grid(W, H)
    cx, cy = 22, 31
    # anillo de piedras
    rs = np.random.RandomState(3)
    ring = []
    for i in range(10):
        a = i / 10 * 2 * np.pi
        ring.append((cx + np.cos(a) * 15, cy + np.sin(a) * 6.5, a))
    back = [r for r in ring if np.sin(r[2]) < 0]
    front = [r for r in ring if np.sin(r[2]) >= 0]
    def stone(x, y, i):
        m = ellipse(W, H, x, y, 4.2, 3, 0.1, i)
        cv.put(m, 'p2'); cv.put(m & edge_top(m, 2) & (xs < x + 1), 'p1'); cv.put(m & edge_bottom(m, 1), 'p4')
        sn = m & edge_top(m, 1) & (xs < x + 1.5)
        cv.put(sn, 'n1')
    for i, (x, y, a) in enumerate(back):
        stone(x, y, i)
    # brasas
    em = ellipse(W, H, cx, cy, 10, 4)
    cv.put(em, 'x5'); cv.put(em & ellipse(W, H, cx, cy - 0.5, 6, 2.5), 'x4')
    # lenos cruzados
    for (a, b) in (((cx - 10, cy + 2), (cx + 7, cy - 4)), ((cx + 10, cy + 2), (cx - 7, cy - 4))):
        lg = line_mask(W, H, [a, b], 2.1)
        cv.put(lg, 'b2'); cv.put(lg & edge_top(lg, 1), 'b1'); cv.put(lg & edge_bottom(lg, 1), 'b4')
    # llama
    sway = [0, 0.7, -0.2, -0.6][frame % 4]
    hgt = [17, 19, 16, 18][frame % 4]
    fl = np.zeros((H, W), bool)
    for t in np.linspace(0, 1, 40):
        y = cy - 2 - t * hgt
        r = 6.5 * (1 - t) ** 0.9 + 0.4
        x = cx + sway * t ** 1.5 * 4 + np.sin(t * 6 + frame) * 1.2 * t
        fl |= (xs - x) ** 2 + ((ys - y) * 0.85) ** 2 <= r * r
    for (ox, hh, ph) in ((-5, 9, 1), (5, 10, 2)):
        for t in np.linspace(0, 1, 20):
            y = cy - 1 - t * hh
            r = 3 * (1 - t) + 0.3
            x = cx + ox + np.sin(t * 5 + frame + ph) * 1.2
            fl |= (xs - x) ** 2 + ((ys - y) * 0.85) ** 2 <= r * r
    cv.put(fl, 'x3')
    cv.put(ndi.binary_erosion(fl, iterations=1), 'x2')
    cv.put(ndi.binary_erosion(fl, iterations=2) & (ys > cy - hgt * 0.75), 'x1')
    cv.put(ndi.binary_erosion(fl, iterations=4) & (ys > cy - hgt * 0.5), 'x0')
    for i, (x, y, a) in enumerate(front):
        stone(x, y, i + 20)
    sp = [(cx - 3, 6), (cx + 4, 3), (cx + 1, 8), (cx - 5, 2)][frame % 4]
    cv.k[sp[1], int(sp[0])] = KID['x1']
    tidy(cv, passes=1)
    selout(cv, only=[k for k in KEYS if not k.startswith('x')])
    return cv


def muneco(seed=4):
    W, H = 34, 50
    cv = Canvas(W, H)
    ys, xs = grid(W, H)
    from arbol import puff as pf, shade_puff as sp
    parts = [(17, 37, 12, 9), (17, 24, 9, 7.5), (17, 13, 7, 6.5)]
    for i, (cx, cy, rx, ry) in enumerate(parts):
        m = ellipse(W, H, cx, cy, rx, ry, 0.04, seed + i, (3, 5))
        cv.put(m, 'n2')
        cv.put(m & ellipse(W, H, cx - rx * 0.2, cy - ry * 0.25, rx * 0.78, ry * 0.7, 0.05, i), 'n1')
        cv.put(m & edge_bottom(m, 2), 'n3')
        cv.put(m & (xs > cx + rx * 0.6) & (ys > cy - ry * 0.2), 'n3')
    # bufanda
    sc = (np.abs(ys - 18.5) < 1.6) & ellipse(W, H, 17, 18.5, 8.5, 3)
    cv.put(sc, 'k1'); cv.put(sc & (xs > 21), 'k2'); cv.put(sc & edge_bottom(sc, 1), 'k3')
    tail = (xs >= 20) & (xs < 23) & (ys >= 19) & (ys < 26)
    cv.put(tail, 'k2'); cv.put(tail & (xs > 21), 'k3')
    # cara
    for (x, y) in ((14, 11), (19, 11)):
        cv.k[y, x] = KID['m5']
    cv.put((xs >= 17) & (xs < 21) & (np.abs(ys - 13.5) < 0.6), 'x2')
    cv.k[13, 20] = KID['x3']
    for (x, y) in ((17, 22), (17, 26), (17, 31)):
        cv.k[y, x] = KID['m4']
    # brazos de rama
    for (a, b) in (((9, 24), (2, 19)), ((25, 24), (32, 18))):
        br = line_mask(W, H, [a, b], 0.6)
        cv.put(br & (cv.k == 0), 'b2')
    # gorro
    hat = (xs >= 12) & (xs < 23) & (ys >= 3) & (ys < 8)
    brim = (xs >= 10) & (xs < 25) & (ys >= 7) & (ys < 9)
    cv.put(hat | brim, 'm4'); cv.put(hat & (xs < 15), 'm3'); cv.put(brim & edge_top(brim | hat, 1), 'm3')
    cv.put(hat & (ys >= 6) & (ys < 7), 'k2')
    tidy(cv, passes=1); selout(cv)
    return cv


def regalo(v=1):
    W, H = 18, 18
    cv = Canvas(W, H)
    ys, xs = grid(W, H)
    body = [('k1', 'k2', 'k3', 'x1'), ('e1', 'e2', 'e3', 'k0'), ('q0', 'q1', 'q2', 'x1')][(v - 1) % 3]
    top = (xs >= 2) & (xs < 16) & (ys >= 5) & (ys < 10)
    front = (xs >= 2) & (xs < 16) & (ys >= 10) & (ys < 17)
    cv.put(top, body[0]); cv.put(front, body[1]); cv.put(front & (xs > 12), body[2])
    cv.put(front & edge_bottom(front, 1), body[2])
    rib = (np.abs(xs - 9) < 1.2) & (top | front)
    rib |= (np.abs(ys - 7.5) < 1) & top
    cv.put(rib, body[3])
    bow = ellipse(W, H, 7, 4, 2.2, 1.6) | ellipse(W, H, 11, 4, 2.2, 1.6)
    cv.put(bow, body[3])
    cv.k[4, 9] = KID['x0']
    tidy(cv, passes=1); selout(cv)
    return cv


def caramelo():
    W, H = 22, 70
    cv = Canvas(W, H)
    ys, xs = grid(W, H)
    pole = (np.abs(xs - 8) <= 3) & (ys >= 12) & (ys < 68)
    hook = ellipse(W, H, 13, 12, 6.5, 6.5) & ~ellipse(W, H, 13, 12, 2.8, 2.8) & (ys < 13)
    hook |= (np.abs(xs - 18) <= 3) & (ys >= 12) & (ys < 17)
    m = pole | hook
    stripe = (np.floor((ys + xs * 0.9) / 5).astype(int) % 2 == 0)
    cv.put(m, 'n1'); cv.put(m & stripe, 'k1')
    cv.put(m & (xs > 9.5) & pole, 'n2'); cv.put(m & stripe & (xs > 9.5) & pole, 'k2')
    cv.put(m & (xs < 6.5) & pole & ~stripe, 'n0')
    sn = ellipse(W, H, 9, 67, 7, 2)
    cv.put(sn, 'n1'); cv.put(sn & edge_bottom(sn, 1), 'n2')
    tidy(cv, passes=1); selout(cv)
    return cv


def cartel():
    W, H = 34, 36
    cv = Canvas(W, H)
    ys, xs = grid(W, H)
    cyl(cv, 15, 19, 14, 34, grain=0, cap=False)
    board = (xs >= 3) & (xs < 31) & (ys >= 5) & (ys < 18)
    cv.put(board, 'w1'); cv.put(board & (ys >= 15), 'w3'); cv.put(board & (ys >= 17), 'w4')
    cv.put(board & (np.abs(ys - 11) < 0.6), 'w2')
    cv.put(board & edge_top(board, 1), 'w0')
    for (y0, x0, x1) in ((8, 7, 24), (13, 9, 20)):
        cv.put((ys.astype(int) == y0) & (xs >= x0) & (xs < x1), 'w4')
    snowcap(cv, 17, 4.5, 14, 2.8, 5, drip=2)
    sn = ellipse(W, H, 17, 34, 7, 1.8)
    cv.put(sn, 'n1'); cv.put(sn & edge_bottom(sn, 1), 'n2')
    tidy(cv, passes=1); selout(cv)
    return cv


def manta():
    W, H = 64, 40
    cv = Canvas(W, H)
    ys, xs = grid(W, H)
    m = ellipse(W, H, 32, 20, 30, 17.5, 0.03, 2, (4,)) & (np.abs(xs - 32) < 29) & (np.abs(ys - 20) < 16)
    chk = ((np.floor(xs / 6) + np.floor(ys / 5)) % 2 == 0)
    cv.put(m, 'n1'); cv.put(m & chk, 'k1')
    cv.put(m & ((np.floor(xs / 6) % 2 == 0) ^ (np.floor(ys / 5) % 2 == 0)) & ~chk, 'k0')
    cv.put(m & edge_bottom(m, 2), 'k3')
    cv.put(m & edge_bottom(m, 2) & ~chk, 'n3')
    tidy(cv, passes=1); selout(cv)
    return cv


def canasta():
    W, H = 22, 20
    cv = Canvas(W, H)
    ys, xs = grid(W, H)
    body = ellipse(W, H, 11, 13, 9, 6) & (ys > 10)
    rim = ellipse(W, H, 11, 10.5, 9, 3)
    handle = ellipse(W, H, 11, 10, 7, 8) & ~ellipse(W, H, 11, 10, 5.5, 6.5) & (ys < 10)
    cv.put(handle, 'w2')
    cv.put(body, 'w2'); cv.put(body & ((xs.astype(int) + ys.astype(int)) % 4 < 2), 'w1'); cv.put(body & (xs > 16), 'w3')
    cv.put(rim, 'w1'); cv.put(rim & ellipse(W, H, 11, 10.5, 7, 2), 'w4')
    cv.put(ellipse(W, H, 9, 10, 2.2, 1.5), 'k1'); cv.put(ellipse(W, H, 13, 9.6, 2, 1.4), 'e1')
    tidy(cv, passes=1); selout(cv)
    return cv
