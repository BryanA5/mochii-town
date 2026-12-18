"""Casillas de suelo 32x32 con transiciones por esquinas (Wang 'corner', 16 combinaciones).
mask = TL*1 + TR*2 + BR*4 + BL*8  (1 = camino / hielo en esa esquina)."""
import numpy as np
from px import hx, hsh, vnoise, P
from PIL import Image

TS = 32
R = 32.0

G = dict(
    # nieve clara y camino mas oscuro (como la pared de la colina); e1: brillo de nieve en la orilla
    n0=hx('#e6edf8'), n1=hx('#dfe6f3'), n2=hx('#eef3fb'), nd=hx('#c9d3e6'), nd2=hx('#b6c0d7'), nsp=hx('#f7faff'),
    c0=hx('#c9d2e5'), c1=hx('#c1cadf'), c2=hx('#d1d9ea'), cd=hx('#b5bfd6'),
    e0=hx('#9ba6c4'), e1=hx('#f1f5fc'), e2=hx('#bcc6dc'), ein=hx('#b1bbd3'),
    i0=hx('#bfe2f6'), i1=hx('#e0f4ff'), i2=hx('#a9d3ef'), icr=hx('#8fbfe2'), iedge=hx('#7aa7d0'), iedge2=hx('#98c4e6'),
    bank0=hx('#8794b5'), bank1=hx('#bfc9de'), bank2=hx('#e6edf8'),
)


def kern(d):
    t = np.clip(1 - (d / R) ** 2, 0, None)
    return t * t


def tile_noise(x, y, s):
    """ruido periodico de periodo 32 (igual en todos los bordes)"""
    return (vnoise(x % 32, y % 32, 4, s) * 0.6 + vnoise((x % 32) * 2 % 32, (y % 32) * 2 % 32, 4, s + 1) * 0.4) if False else _pn(x, y, s)


def _pn(x, y, s):
    # suma de senos con periodo 32 -> continuo y periodico (parte comun a todas las casillas)
    a = 2 * np.pi / 32
    v = (np.sin(a * x + s) * np.cos(a * y + s * 1.3) * 0.6 +
         np.sin(a * 2 * x + a * y + s * 2.1) * 0.35 +
         np.cos(a * x - a * 2 * y + s * .7) * 0.35)
    return v


VAR = 0


def _vn(x, y):
    # ruido propio de cada variante, se anula en los bordes de la casilla
    if VAR == 0:
        return 0 * x
    r = np.random.RandomState(VAR * 97 + 5)
    v = 0 * x
    for k in range(5):
        fx, fy = r.uniform(.12, .45, 2) * r.choice([-1, 1], 2)
        v = v + np.sin(fx * x + fy * y + r.uniform(0, 6.28)) * r.uniform(.4, 1)
    win = np.sin(np.pi * np.clip(x, 0, 32) / 32) * np.sin(np.pi * np.clip(y, 0, 32) / 32)
    return v * win * 0.45


def field(mask, sub=1):
    """F (TS x TS) en centros de pixel; 1 = interior (camino/hielo)."""
    corners = [(0, 0, mask & 1), (32, 0, (mask >> 1) & 1), (32, 32, (mask >> 2) & 1), (0, 32, (mask >> 3) & 1)]
    ys, xs = np.mgrid[0:TS, 0:TS] + 0.5

    def F(px, py):
        num = np.zeros_like(px); den = np.zeros_like(px)
        for cx, cy, v in corners:
            k = kern(np.hypot(px - cx, py - cy))
            num += k * v; den += k
        return num / np.maximum(den, 1e-9)

    def Fn(px, py, amp):
        return F(px, py) + (_pn(px, py, 1.7) * 0.6 + _vn(px, py)) * amp
    return F, Fn, xs, ys


def sdist(mask, amp):
    F, Fn, xs, ys = field(mask)
    f = Fn(xs, ys, amp)
    gx = (Fn(xs + .5, ys, amp) - Fn(xs - .5, ys, amp))
    gy = (Fn(xs, ys + .5, amp) - Fn(xs, ys - .5, amp))
    g = np.maximum(np.hypot(gx, gy), 1e-4)
    d = (0.5 - f) / g   # >0 fuera (nieve), <0 dentro
    if mask == 0:
        d[:] = 99
    if mask == 15:
        d[:] = -99
    return d


# --------------------------------------------------------------- estampas de decoracion
DASH = [['dd'], ['ddd'], ['d.d'], ['.d', 'd.'], ['dd', '.D']]
BLOT_SIZES = [(5, 2), (7, 3), (4, 2), (9, 3)]


def decorate(img, d, inside_sign, seed, kind):
    """kind: 'n' nieve, 'c' camino, 'i' hielo. d en px. Solo en zonas lejos de bordes y del borde de casilla."""
    def zone_ok(x, y, need):
        if x < 2 or y < 2 or x > TS - 3 or y > TS - 3:
            return False
        dv = d[y, x] * inside_sign
        return dv < -need  # dentro de la zona 'kind' y alejado

    rnd = np.random.RandomState(seed)
    if kind in ('n', 'c'):
        base_b = G['n1'] if kind == 'n' else G['c1']
        lite_b = G['n2'] if kind == 'n' else G['c2']
        # manchas suaves
        for i in range(rnd.randint(1, 3)):
            bw, bh = BLOT_SIZES[rnd.randint(len(BLOT_SIZES))]
            x0, y0 = rnd.randint(2, TS - bw - 2), rnd.randint(2, TS - bh - 2)
            col = base_b if rnd.rand() < .6 else lite_b
            for yy in range(bh):
                inset = 1 if yy in (0, bh - 1) else 0
                for xx in range(inset, bw - inset):
                    x, y = x0 + xx, y0 + yy
                    if zone_ok(x, y, 3):
                        img[y, x] = col
        # rayitas
        for i in range(rnd.randint(2, 5)):
            st = DASH[rnd.randint(len(DASH))]
            x0, y0 = rnd.randint(2, TS - 5), rnd.randint(2, TS - 4)
            pts = [(x0 + xx, y0 + yy, ch) for yy, row in enumerate(st) for xx, ch in enumerate(row) if ch != '.']
            if all(zone_ok(x, y, 3) for x, y, _ in pts):
                for x, y, ch in pts:
                    img[y, x] = (G['nd'] if kind == 'n' else G['cd']) if ch == 'd' else G['nd2']
        # brillitos
        if kind == 'n':
            for i in range(rnd.randint(0, 3)):
                x, y = rnd.randint(3, TS - 3), rnd.randint(3, TS - 3)
                if zone_ok(x, y, 3):
                    img[y, x] = G['nsp']
    else:
        # hielo: pocas vetas de brillo, grietas y montoncitos de nieve
        if rnd.rand() < .55:
            x0, y0 = rnd.randint(3, TS - 16), rnd.randint(4, TS - 9)
            ln = rnd.randint(5, 13)
            for k in range(ln):
                x, y = x0 + k, y0 + k // 3
                if zone_ok(x, y, 3):
                    img[y, x] = G['i1']
            if rnd.rand() < .6:
                for k in range(ln // 2):
                    x, y = x0 + 3 + k, y0 + 2 + k // 3
                    if zone_ok(x, y, 3):
                        img[y, x] = G['i1']
        if rnd.rand() < .25:
            x, y = rnd.randint(6, TS - 10), rnd.randint(6, TS - 8)
            for k in range(rnd.randint(3, 7)):
                if zone_ok(x, y, 3):
                    img[y, x] = G['icr']
                x += 1; y += rnd.choice([-1, 0, 0, 1])
        if rnd.rand() < .2:
            x0, y0 = rnd.randint(4, TS - 10), rnd.randint(4, TS - 7)
            bw = rnd.randint(4, 7)
            for yy in range(3):
                for xx in range(bw):
                    if (yy == 0 and xx in (0, bw - 1)):
                        continue
                    x, y = x0 + xx, y0 + yy
                    if zone_ok(x, y, 3):
                        img[y, x] = G['n0'] if yy < 2 else G['bank1']


def tile(mask, inner, seed, var=0):
    """inner: 'c' camino o 'i' hielo"""
    global VAR
    VAR = var + (0 if inner == 'c' else 50)
    img = np.zeros((TS, TS, 4), np.uint8)
    amp = 0.16 if inner == 'c' else 0.12
    d = sdist(mask, amp)
    for y in range(TS):
        for x in range(TS):
            v = d[y, x]
            if inner == 'c':
                if v >= 2.0: c = G['n0']
                elif v >= 1.0: c = G['e1']
                elif v >= 0.0: c = G['e0']
                elif v >= -1.0: c = G['ein']
                elif v >= -2.0: c = G['e2']
                else: c = G['c0']
            else:
                if v >= 3.0: c = G['n0']
                elif v >= 2.0: c = G['bank2']
                elif v >= 1.0: c = G['bank1']
                elif v >= 0.0: c = G['bank0']
                elif v >= -1.0: c = G['iedge']
                elif v >= -2.5: c = G['iedge2']
                else:
                    c = G['i0']
                    # tono mas oscuro hacia el centro (profundo)

            img[y, x] = c
    decorate(img, d, -1, seed, 'n')          # nieve: d>0
    decorate(img, d, 1, seed + 500, inner)   # interior: d<0
    return img


def build():
    tiles = []   # (img, name, wang corners info)
    for v in range(4):
        tiles.append((tile(0, 'c', 1000 + v), ('nieve', v)))
    for v in range(4):
        tiles.append((tile(15, 'c', 2000 + v), ('camino', 15)))
    for var in range(3):
        for m in range(1, 15):
            tiles.append((tile(m, 'c', 3000 + m + var * 100, var), ('camino', m)))
    plain = tile(15, 'i', 0)
    s = 4000
    for v in range(3):
        while True:
            t = tile(15, 'i', s); s += 1
            if (t != plain).any(axis=2).sum() > 6 and not any((t == u[0]).all() for u in tiles[-v:] if v):
                break
        tiles.append((t, ('hielo', 15)))
    tiles.append((tile(15, 'i', 99999), ('hielo', 15)))
    for var in range(2):
        for m in range(1, 15):
            tiles.append((tile(m, 'i', 5000 + m + var * 100, var), ('hielo', m)))
    cols = 8
    rows = (len(tiles) + cols - 1) // cols
    sheet = np.zeros((rows * TS, cols * TS, 4), np.uint8)
    for i, (im, _) in enumerate(tiles):
        r, c = divmod(i, cols)
        sheet[r * TS:(r + 1) * TS, c * TS:(c + 1) * TS] = im
    return sheet, [t[1] for t in tiles], cols


if __name__ == '__main__':
    sheet, meta, cols = build()
    Image.fromarray(sheet, 'RGBA').save('suelo.png')
    from px import zoom
    zoom(Image.fromarray(sheet, 'RGBA'), 3).save('prev_suelo.png')
    print(len(meta))
