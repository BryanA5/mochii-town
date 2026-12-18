import numpy as np
from px import *
from obj_tree import snow_clump


def shade_fill(cv, M, cols, lightx=-1.0, lighty=-0.6, outline=None, seed=0, dith=0.0):
    """rellena mask con 3-4 tonos segun luz desde arriba-izquierda"""
    ys, xs = np.nonzero(M)
    if len(xs) == 0:
        return
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    cx, cy = (x0 + x1 + 1) / 2, (y0 + y1 + 1) / 2
    rx, ry = max(1, (x1 - x0 + 1) / 2), max(1, (y1 - y0 + 1) / 2)
    E = edge(M)
    for y, x in zip(ys, xs):
        if outline is not None and E[y, x]:
            cv.a[y, x] = outline
            continue
        l = lightx * (x + .5 - cx) / rx + lighty * (y + .5 - cy) / ry
        l += (hsh(x, y, seed) - .5) * dith
        n = len(cols)
        k = int(np.clip((0.9 - l) / 1.8 * n, 0, n - 1))
        cv.a[y, x] = cols[k]


def snow_cap(cv, M, depth=3, seed=0, frac=None):
    """pone nieve sobre la parte de arriba de una forma ya pintada"""
    h, w = M.shape
    for x in range(w):
        col = np.nonzero(M[:, x])[0]
        if len(col) == 0:
            continue
        top = col[0]
        d = depth + int(hsh(x, seed, 5) * 2) if frac is None else max(1, int((col[-1] - top + 1) * frac))
        for i in range(d + 1):
            y = top + i
            if y < h and M[y, x]:
                if i == d:
                    c = P['sn3']
                elif i == d - 1:
                    c = P['sn2']
                else:
                    c = P['sn1'] if hsh(x, y, seed) > .3 else P['sn0']
                cv.a[y, x] = c
        # contorno superior
        cv.a[top, x] = P['sn4']
    # bordes laterales de la nieve
    for y in range(h):
        for x in range(w):
            if M[y, x] and tuple(cv.a[y, x]) in (P['sn1'], P['sn0'], P['sn2']):
                if (x == 0 or not M[y, x - 1]) or (x == w - 1 or not M[y, x + 1]):
                    cv.a[y, x] = P['sn4']


# --------------------------------------------------------------------- farol
def farol():
    w, h = 16, 62
    cv = C(w, h)
    cx = 8
    # base
    for y in range(h - 6, h):
        hw = 4 if y >= h - 3 else 3
        if y == h - 6: hw = 2
        for x in range(cx - hw, cx + hw):
            e = x in (cx - hw, cx + hw - 1) or y == h - 1 or y == h - 6
            cv.put(x, y, P['mo'] if e else (P['m0'] if x < cx - hw + 2 else P['m1']))
    # poste
    for y in range(18, h - 6):
        for x in range(cx - 2, cx + 1):
            c = P['mo'] if x in (cx - 2, cx) else P['m1']
            cv.put(x, y, c)
        if y % 11 == 0:
            for x in range(cx - 3, cx + 2):
                cv.put(x, y, P['mo'] if x in (cx - 3, cx + 1) else P['m0'])
    # cabeza: techo
    for i, (y, hw) in enumerate([(3, 2), (4, 4), (5, 6), (6, 7)]):
        for x in range(cx - hw, cx + hw - 1):
            cv.put(x, y, P['mo'] if x in (cx - hw, cx + hw - 2) or y == 6 else P['m1'])
    cv.put(cx - 1, 2, P['mo']); cv.put(cx - 1, 1, P['mo'])
    # nieve sobre el techo
    for y, xs in [(1, range(cx - 2, cx + 1)), (2, range(cx - 4, cx + 3)), (3, range(cx - 5, cx + 4))]:
        for x in xs:
            cv.put(x, y, P['sn4'] if x in (xs[0], xs[-1]) or y == 1 else P['sn1'])
    for x in range(cx - 6, cx + 5):
        if x in (cx - 6, cx + 4):
            cv.put(x, 4, P['sn4'])
    # vidrio
    for y in range(7, 16):
        for x in range(cx - 5, cx + 4):
            if x in (cx - 5, cx + 3):
                c = P['mo']
            elif x == cx - 1:
                c = P['m2']
            else:
                c = P['l0'] if (y < 11 and x < cx - 1) else (P['l1'] if y < 14 else P['l2'])
            cv.put(x, y, c)
    for x in range(cx - 5, cx + 4):
        cv.put(x, 16, P['mo'])
    for x in range(cx - 3, cx + 2):
        cv.put(x, 17, P['mo'] if x in (cx - 3, cx + 1) else P['m1'])
    return cv


# --------------------------------------------------------------------- rocas
def rock_shape(cv, cx, cy, rx, ry, seed, cap=0.4):
    M = ell(cv.w, cv.h, cx, cy, rx, ry, wob=0.25, seed=seed, wscale=3)
    # base plana
    M &= np.mgrid[0:cv.h, 0:cv.w][0] < cy + ry * 0.7
    shade_fill(cv, M, [P['r1'], P['r2'], P['r3'], P['r4']], outline=P['ro'], seed=seed, dith=0.25)
    snow_cap(cv, M, seed=seed, frac=cap)
    return M


def roca(v):
    if v == 1:
        cv = C(40, 30)
        rock_shape(cv, 15, 17, 13, 12, 3, cap=.45)
        rock_shape(cv, 28, 22, 10, 8, 5, cap=.4)
    elif v == 2:
        cv = C(20, 14)
        rock_shape(cv, 10, 8, 8, 7, 11, cap=.45)
    else:
        cv = C(30, 14)
        rock_shape(cv, 6, 8, 5, 4, 21, cap=.5)
        rock_shape(cv, 17, 9, 6, 5, 22, cap=.45)
        rock_shape(cv, 25, 10, 4, 3, 23, cap=.5)
    return cv


# --------------------------------------------------------------------- fogata
def fogata(frame):
    w, h = 40, 40
    cv = C(w, h)
    cx, cy = 20, 31
    # piedras del anillo de atras
    stones = []
    for i in range(10):
        a = np.pi * 2 * i / 10 + 0.2
        sx, sy = cx + np.cos(a) * 14, cy + np.sin(a) * 6
        stones.append((sy, sx, i))
    stones.sort()
    back = [s for s in stones if s[0] <= cy]
    front = [s for s in stones if s[0] > cy]
    for sy, sx, i in back:
        rock_shape(cv, sx, sy, 5, 4, 40 + i, cap=.35)
    # ceniza / brasas
    M = ell(w, h, cx, cy, 10, 4)
    for y, x in zip(*np.nonzero(M)):
        cv.a[y, x] = P['l5'] if hsh(x, y, frame) < .3 else P['ro']
    # troncos cruzados
    for (x0, y0, x1, y1) in [(12, 33, 27, 27), (28, 33, 13, 27)]:
        L = poly(w, h, [(x0, y0 - 2), (x1, y1 - 2), (x1, y1 + 1), (x0, y0 + 1)])
        shade_fill(cv, L, [P['w2'], P['w3']], lightx=0, lighty=-1.5, outline=P['wo'])
    # llamas
    rnd = np.random.RandomState(frame * 7 + 1)
    F = empty(w, h)
    heat = np.zeros((h, w))
    for y in range(h):
        for x in range(w):
            t = (cy - 1 - y) / 22.0  # 0 en la base, 1 arriba
            if t < 0 or t > 1.1:
                continue
            dx = (x + .5 - cx) / (8.5 * (1 - t) ** 0.8 + 0.6)
            wav = np.sin(y * 0.55 + frame * 1.6) * 0.25 + (vnoise(x, y - frame * 4, 3, 99) - .5) * 0.9
            v = 1 - abs(dx + wav * t) - t * 0.62 + (vnoise(x, y + frame * 5, 2.5, 7) - .5) * .5
            if v > 0.05:
                F[y, x] = True
                heat[y, x] = v
    for y, x in zip(*np.nonzero(F)):
        v = heat[y, x]
        c = P['l0'] if v > .62 else P['l1'] if v > .45 else P['l2'] if v > .28 else P['l3'] if v > .14 else P['l4']
        cv.a[y, x] = c
    # chispas
    for i in range(3):
        sx = int(cx + (hsh(i, frame, 3) - .5) * 14)
        sy = int(cy - 18 - hsh(i, frame, 4) * 12)
        cv.put(sx, sy, P['l2'] if i % 2 else P['l3'])
    for sy, sx, i in front:
        rock_shape(cv, sx, sy, 5, 4, 40 + i, cap=.35)
    return cv


# --------------------------------------------------------------------- poste caramelo
def caramelo():
    w, h = 28, 82
    cv = C(w, h)
    cx = 12
    # monticulo de nieve base
    B = ell(w, h, 13, h - 5, 12, 5)
    shade_fill(cv, B, [P['sn1'], P['sn2'], P['sn3']], outline=P['sn5'], lighty=-1.2)
    # baston: eje vertical + gancho
    M = empty(w, h)
    for y in range(12, h - 6):
        for x in range(cx - 3, cx + 3):
            M[y, x] = True
    # gancho: arco de radio 7 centrado (cx+7, 12)
    ys, xs = np.mgrid[0:h, 0:w]
    d = np.sqrt((xs + .5 - (cx + 7)) ** 2 + (ys + .5 - 12) ** 2)
    M |= (d >= 4) & (d <= 10) & (ys + .5 <= 12)
    M |= (xs >= cx + 7 + 4) & (xs < cx + 7 + 10) & (ys >= 12) & (ys < 20)
    E = edge(M)
    for y, x in zip(*np.nonzero(M)):
        # rayas diagonales
        if E[y, x]:
            c = P['rd3']
        else:
            s = ((x + y) // 4) % 2
            if y < 12:
                ang = np.arctan2(y + .5 - 12, x + .5 - (cx + 7))
                s = int((ang * 3.5) % 2)
            hl = (not M[y, x - 2]) if x >= 2 else True
            if s == 0:
                c = P['rd1'] if not hl else P['rd0']
            else:
                c = P['wh'] if hl else P['pk0']
            if x + 1 < w and not M[y, x + 2 if x + 2 < w else x]:
                c = P['rd2'] if s == 0 else P['pk1']
        cv.a[y, x] = c
    # moño con hojas
    by = 40
    leaves = [(cx - 9, by), (cx - 7, by - 2), (cx + 6, by), (cx + 8, by - 2), (cx - 5, by + 2), (cx + 4, by + 2)]
    for (lx, ly) in leaves:
        L = ell(w, h, lx + .5, ly + .5, 3, 2)
        shade_fill(cv, L, [P['g1'], P['g2']], outline=P['g3'])
    for (bx, byy) in [(cx - 4, by - 1), (cx + 3, by - 1)]:
        L = ell(w, h, bx + .5, byy + .5, 3.5, 3)
        shade_fill(cv, L, [P['pk1'], P['pk2'], P['pk3']], outline=P['rd3'])
    K = ell(w, h, cx + .5, by, 2, 2)
    shade_fill(cv, K, [P['pk2']], outline=P['rd3'])
    for i, (x, y) in enumerate([(cx - 2, by + 2), (cx - 3, by + 3), (cx - 3, by + 4), (cx + 2, by + 2), (cx + 3, by + 3), (cx + 3, by + 4)]):
        cv.put(x, y, P['pk2'] if i % 3 != 2 else P['rd3'])
    for (x, y) in [(cx - 8, by - 1), (cx + 8, by + 1)]:
        cv.put(x, y, P['rd1'])
    # nieve sobre el gancho
    top = M & ~shift(M, 0, 1)
    for y, x in zip(*np.nonzero(top)):
        if y < 6:
            cv.put(x, y, P['sn4']); cv.put(x, y + 1, P['sn1'])
    return cv


# --------------------------------------------------------------------- cartel
def cartel():
    w, h = 28, 30
    cv = C(w, h)
    for px0 in (6, 19):
        M = empty(w, h); M[10:h, px0:px0 + 3] = True
        shade_fill(cv, M, [P['w2'], P['w3']], outline=P['wo'])
    M = empty(w, h); M[5:19, 1:27] = True
    shade_fill(cv, M, [P['w0'], P['w1'], P['w2']], lighty=-1.5, outline=P['wo'])
    for y in (9, 14):
        for x in range(2, 26):
            if hsh(x, y, 1) > 0.15:
                cv.put(x, y, P['w2'])
    # letras simuladas
    for x in range(6, 22):
        if hsh(x, 3, 2) > .35:
            cv.put(x, 11, P['w3'])
    snow_cap(cv, M, depth=2, seed=4)
    for x in range(1, 27):
        if hsh(x, 7, 9) > .5:
            cv.put(x, 4, P['sn4'])
    return cv


# --------------------------------------------------------------------- regalos
REG = {1: ('rd', 'g'), 2: ('g', 'rd'), 3: ('blue', 'y')}


def regalo(v):
    w, h = 16, 16
    cv = C(w, h)
    blue = [hx('#7fb2ff'), hx('#4a7fe0'), hx('#2f56a8'), hx('#1c3170')]
    box = {'rd': [P['rd0'], P['rd1'], P['rd2'], P['rd3']], 'g': [P['g0'], P['g1'], P['g2'], P['g3']], 'blue': blue}
    rib = {'g': (P['g0'], P['g2']), 'rd': (P['rd0'], P['rd2']), 'y': (P['y0'], P['y2'])}
    b, r = REG[v]
    bc = box[b]
    M = empty(w, h); M[6:16, 2:14] = True
    shade_fill(cv, M, bc[:3], outline=bc[3], lightx=-1.4, lighty=0)
    L = empty(w, h); L[4:7, 1:15] = True  # tapa
    shade_fill(cv, L, bc[:2], outline=bc[3], lighty=-2)
    for y in range(4, 15):
        cv.put(7, y, rib[r][0]); cv.put(8, y, rib[r][1])
    for x in range(2, 14):
        if x not in (7, 8):
            cv.put(x, 10, rib[r][0])
    # lazo
    for (x, y, c) in [(5, 2, 0), (6, 3, 0), (4, 3, 1), (5, 3, 1), (10, 2, 0), (9, 3, 0), (11, 3, 1), (10, 3, 1), (7, 3, 0), (8, 3, 1)]:
        cv.put(x, y, rib[r][c])
    return cv


# --------------------------------------------------------------------- muñeco de nieve
def muneco():
    w, h = 28, 44
    cv = C(w, h)
    for (cx, cy, rx, ry) in [(14, 33, 11, 10), (14, 19, 8, 7)]:
        M = ell(w, h, cx, cy, rx, ry)
        shade_fill(cv, M, [P['sn0'], P['sn1'], P['sn2'], P['sn3']], outline=P['sn5'], lightx=-1, lighty=-1)
    # bufanda
    for x in range(7, 22):
        cv.put(x, 24, P['rd2'] if x in (7, 21) else P['rd1'])
        cv.put(x, 25, P['rd3'] if x in (7, 21) else P['rd2'])
    for y in range(25, 31):
        cv.put(18, y, P['rd1']); cv.put(19, y, P['rd2'])
    cv.put(18, 31, P['rd3']); cv.put(19, 31, P['rd3'])
    # ojos, nariz, botones
    cv.put(11, 17, P['k']); cv.put(16, 17, P['k'])
    cv.put(13, 19, P['l3']); cv.put(14, 19, P['l3']); cv.put(15, 20, P['l4']); cv.put(14, 20, P['l3'])
    for y in (29, 33, 37):
        cv.put(14, y, P['ro'])
    # gorro
    M = empty(w, h); M[6:12, 9:20] = True
    shade_fill(cv, M, [P['t1'], P['t2']], outline=P['to'])
    M = empty(w, h); M[11:13, 6:23] = True
    shade_fill(cv, M, [P['t2']], outline=P['to'])
    for x in range(10, 19):
        cv.put(x, 10, P['rd1'])
    for x in range(9, 20):
        cv.put(x, 5, P['sn4'] if x in (9, 19) else P['sn1'])
    # brazos rama
    for i in range(6):
        cv.put(5 - i // 2 + 1, 22 - i, P['t2']); cv.put(22 + i // 2, 22 - i, P['t2'])
    return cv


# --------------------------------------------------------------------- arbusto nevado
def arbusto(v):
    w, h = (32, 22) if v == 1 else (24, 18)
    cv = C(w, h)
    if v == 1:
        for i, (cx, cy, rx, ry) in enumerate([(10, 12, 9, 7), (22, 11, 9, 7), (16, 14, 10, 7)]):
            snow_clump(cv, cx, cy, rx, ry, seed=300 + i, snow_frac=.5)
    else:
        for i, (cx, cy, rx, ry) in enumerate([(9, 10, 8, 6), (15, 11, 8, 6)]):
            snow_clump(cv, cx, cy, rx, ry, seed=320 + i, snow_frac=.5)
    return cv


# --------------------------------------------------------------------- tocon
def tocon():
    w, h = 24, 18
    cv = C(w, h)
    M = empty(w, h)
    M[6:16, 4:20] = True
    M[14:17, 2:22] = True
    M[16, 3:9] = True; M[16, 15:21] = True
    shade_fill(cv, M, [P['t0'], P['t1'], P['t2'], P['t3']], outline=P['to'], lighty=0)
    top = ell(w, h, 12, 6.5, 8, 3.5)
    shade_fill(cv, top, [P['w1'], P['w2']], outline=P['to'])
    for (x, y) in [(10, 6), (11, 6), (12, 6), (13, 7), (11, 7)]:
        cv.put(x, y, P['w3'])
    # nieve parcial encima
    sn = top & (np.mgrid[0:h, 0:w][1] < 16)
    for y, x in zip(*np.nonzero(sn)):
        if y <= 6 or x < 9:
            cv.a[y, x] = P['sn1'] if not edge(top)[y, x] else P['sn4']
    return cv


# --------------------------------------------------------------------- banca
def banca():
    w, h = 42, 26
    cv = C(w, h)
    for lx in (5, 34):
        M = empty(w, h); M[14:26, lx:lx + 3] = True
        shade_fill(cv, M, [P['m1']], outline=P['mo'])
    for (y0, y1) in [(2, 6), (7, 11)]:  # respaldo
        M = empty(w, h); M[y0:y1, 2:40] = True
        shade_fill(cv, M, [P['w0'], P['w1'], P['w2']], lighty=-1.5, outline=P['wo'])
    for lx in (6, 35):
        M = empty(w, h); M[2:16, lx:lx + 2] = True
        shade_fill(cv, M, [P['m0'], P['m1']], outline=P['mo'])
    M = empty(w, h); M[13:19, 1:41] = True  # asiento
    shade_fill(cv, M, [P['w0'], P['w1'], P['w2']], lighty=-1.6, outline=P['wo'])
    for x in range(2, 40):
        cv.put(x, 16, P['w2'])
    # nieve en respaldo y asiento
    for (y, x0, x1) in [(1, 3, 39), (2, 2, 40), (12, 2, 23), (13, 1, 25)]:
        for x in range(x0, x1):
            if hsh(x, y, 2) > .12:
                cv.put(x, y, P['sn4'] if y in (1, 12) else P['sn1'])
    return cv


# --------------------------------------------------------------------- manta de picnic (suelo)
def manta():
    w, h = 64, 40
    cv = C(w, h)
    M = empty(w, h); M[2:38, 1:63] = True
    E = edge(M)
    for y, x in zip(*np.nonzero(M)):
        a = (x // 6) % 2
        b = (y // 5) % 2
        if E[y, x]:
            c = P['rd3']
        elif a and b:
            c = P['rd2']
        elif a or b:
            c = P['rd1'] if (a and not b) or (b and not a) else P['wh']
            c = P['pk0'] if c == P['rd1'] and ((x // 6) + (y // 5)) % 2 == 0 and False else c
            c = P['rd0'] if (b and not a) else P['pk1']
        else:
            c = P['wh']
        cv.a[y, x] = c
    # flecos
    for x in range(1, 63, 2):
        cv.put(x, 38, P['rd2'])
    return cv


def canasta():
    w, h = 20, 18
    cv = C(w, h)
    M = empty(w, h); M[8:17, 2:18] = True; M[16, 2] = M[16, 17] = False
    for y, x in zip(*np.nonzero(M)):
        cv.a[y, x] = P['w1'] if (x + y) % 3 else P['w2']
    for y, x in zip(*np.nonzero(edge(M))):
        cv.a[y, x] = P['wo']
    for x in range(3, 17):
        cv.put(x, 8, P['w0'])
    # asa
    for i, (x, y) in enumerate([(4, 7), (4, 6), (5, 4), (5, 5), (6, 3), (7, 2), (8, 2), (9, 2), (10, 2), (11, 2), (12, 2), (13, 3), (14, 4), (14, 5), (15, 6), (15, 7)]):
        cv.put(x, y, P['w3'])
    # pan y fruta
    for (x, y, c) in [(6, 7, 'y1'), (7, 7, 'y1'), (8, 6, 'y0'), (9, 7, 'y2'), (11, 7, 'rd1'), (12, 7, 'rd1'), (12, 6, 'rd0'), (13, 7, 'g1')]:
        cv.put(x, y, P[c])
    return cv


def taza():
    w, h = 8, 7
    cv = C(w, h)
    M = empty(w, h); M[1:7, 0:6] = True
    shade_fill(cv, M, [P['wh'], P['sn2']], outline=P['r3'], lightx=-1.5, lighty=0)
    for x in range(1, 5):
        cv.put(x, 1, P['w3'])
    cv.put(6, 3, P['r3']); cv.put(6, 4, P['r3']); cv.put(7, 3, P['r3'])
    return cv


# --------------------------------------------------------------------- pino de navidad
def pino_navidad():
    from obj_pine import pine
    base = pine(1)
    w, h = base.w, base.h + 6
    cv = C(w, h)
    cv.a[6:] = base.a
    cols = [P['rd1'], P['y1'], hx('#5fb8ff'), P['g0'], P['pk1'], hx('#c592ff')]
    # guirnalda de luces en diagonal + bolas
    k = 0
    for y in range(14, h - 14, 2):
        for x in range(w):
            if cv.a[y, x, 3] and abs(((x * 0.55 + y) % 17) - 8.5) < 0.6 and hsh(x, y, 3) < .55:
                ok = all(cv.a[y + dy, x + dx, 3] for dx, dy in [(-1, 0), (1, 0), (0, -1), (0, 1), (1, 1), (1, -1)])
                if ok:
                    c = cols[k % len(cols)]
                    cv.put(x, y, P['wh']); cv.put(x + 1, y, c); cv.put(x, y + 1, c); cv.put(x + 1, y + 1, c); k += 1
    for (x, y, c) in [(24, 40, 'rd1'), (40, 56, 'y1'), (20, 72, 'pk1'), (44, 86, 'rd1'), (30, 96, 'y1'), (34, 30, 'pk2'), (14, 94, 'rd1'), (50, 100, 'pk1')]:
        if not all(cv.a[y + dy, x + dx, 3] for dx in (-1, 0, 1, 2) for dy in (-1, 0, 1, 2)):
            continue
        cv.put(x, y, P['wh']); cv.put(x + 1, y, P[c]); cv.put(x, y + 1, P[c]); cv.put(x + 1, y + 1, P[c[:-1] + str(int(c[-1]) + 1)])
    # estrella
    sx = w // 2 - 1
    for (x, y, c) in [(sx, 0, 'y1'), (sx, 1, 'y0'), (sx - 1, 2, 'y1'), (sx, 2, 'y0'), (sx + 1, 2, 'y1'), (sx - 2, 3, 'y2'),
                      (sx - 1, 3, 'y1'), (sx, 3, 'y0'), (sx + 1, 3, 'y1'), (sx + 2, 3, 'y2'), (sx - 1, 4, 'y1'), (sx, 4, 'y1'), (sx + 1, 4, 'y1'),
                      (sx - 1, 5, 'y2'), (sx + 1, 5, 'y2'), (sx, 5, 'y1'), (sx, 6, 'y1')]:
        cv.put(x, y, P[c])
    return cv
