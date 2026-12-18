"""Coloca objetos en el mapa y hace la vista previa."""
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, zoom as ndzoom
from px import hsh
import mapgen as M
import catalog as CT

TS = 32
W, H = M.MW * TS, M.MH * TS


def class_map(V):
    """0 nieve, 1 camino, 2 hielo, por pixel (aprox. bilineal de las esquinas)"""
    out = np.zeros((H, W), np.int8)
    for k in (1, 2):
        g = (V == k).astype(float)
        up = ndzoom(g, ((H + TS) / V.shape[0], (W + TS) / V.shape[1]), order=1)[:H, :W]
        out[up > 0.5] = k
    return out


def T(x, y):
    """coordenadas de esquina (casillas) -> pixeles"""
    return int(round(x * TS)), int(round(y * TS))


def A_(o, n, x, y):
    o.append((n, *T(x, y)))


def hill_objects():
    """paredes, bordes y escaleras de la colina (posiciones del punto de apoyo en px)"""
    import cliff as CL
    e = M.hill_edge()
    stairs = set()
    for s in M.STAIRS:
        stairs |= {s, s + 1}
    o = []
    FH = CL.FACE + CL.LIP + 4
    for tx in range(M.MW):
        if e[tx] == 0:
            continue
        top = e[tx] * TS - CL.LIP
        if tx in stairs:
            if tx in M.STAIRS:
                o.append(('colina-escalera', tx * TS + 32, top + FH - 1))
            continue
        el = e[tx - 1] if tx > 0 else 0
        er = e[tx + 1] if tx + 1 < M.MW else 0
        if el < e[tx] and el != 0 or (el == 0 and False):
            n = 'colina-pared-fin-izq'
        elif er < e[tx] and er != 0:
            n = 'colina-pared-fin-der'
        else:
            n = 'colina-pared-%d' % (1 + int(hsh(tx, 3, 11) * 3))
        o.append((n, tx * TS + 16, top + FH - 1))
    # bordes laterales donde la colina cambia de fondo
    for tx in range(1, M.MW):
        e1, e2 = e[tx - 1], e[tx]
        if e1 == e2:
            continue
        if e1 > e2:      # la colina de la izquierda baja mas: su lado este mira a la derecha
            for r in range(e2, e1):
                o.append(('colina-borde-der', tx * TS - 7, (r + 1) * TS - 1))
        else:            # la de la derecha baja mas: su lado oeste mira a la izquierda
            for r in range(e1, e2):
                o.append(('colina-borde-izq', tx * TS + 7, (r + 1) * TS - 1))
    return o


def handmade():
    o = []
    A = lambda n, x, y: A_(o, n, x, y)
    # ---------------- plaza central
    A('pino-navidad', 32, 25.0)
    for (n, x, y) in [('regalo-1', 31.0, 25.25), ('regalo-2', 33.1, 25.3), ('regalo-3', 31.6, 25.6), ('regalo-2', 32.6, 25.7),
                      ('regalo-1', 30.6, 25.8), ('regalo-3', 33.5, 25.9)]:
        A(n, x, y)
    for (x, y) in [(26.6, 22.2), (37.4, 22.2), (26.6, 30.6), (37.4, 30.6)]:
        A('poste-caramelo', x, y)
    A('farol-doble', 28.0, 21.0); A('farol-doble', 36.0, 21.0)
    A('banca', 28.2, 30.9); A('banca', 35.8, 30.9)
    A('cartel', 35.0, 19.6)
    # ---------------- mirador arriba de la colina (oeste)
    A('farol-doble', 20.0, 4.2)
    A('banca', 17.0, 8.4); A('banca', 22.5, 8.6)
    A('cojin-rojo', 14.6, 7.2); A('cojin-verde', 15.4, 6.2)
    A('antorcha', 13.5, 8.6); A('antorcha', 25.0, 8.8)
    A('farol', 29.2, 9.4); A('farol', 34.8, 9.3)
    # ---------------- claro noroeste: picnic con cojines y antorchas
    A('manta-picnic', 9.6, 18.4)
    A('canasta', 9.0, 17.9)
    for (x, y, n) in [(6.6, 17.0, 'cojin-rojo'), (7.0, 19.9, 'cojin-verde'), (12.3, 17.3, 'cojin-verde'), (12.0, 20.2, 'cojin-rojo')]:
        A(n, x, y)
    for (x, y) in [(5.2, 15.8), (14.0, 15.6), (5.0, 21.6), (14.2, 21.6)]:
        A('antorcha', x, y)
    A('fogata', 9.6, 21.2)
    A('cartel', 11.2, 23.0)
    # ---------------- claro de la fogata (suroeste)
    A('fogata', 20.5, 43.4)
    A('banca', 20.6, 40.8)
    A('tocon', 17.6, 43.8); A('tocon', 23.4, 44.2); A('tocon', 20.4, 46.0)
    A('antorcha', 16.6, 41.0); A('antorcha', 24.6, 41.2)
    A('muneco-nieve', 25.6, 45.2)
    A('farol', 15.4, 37.2)
    # ---------------- laguna
    A('banca', 52.0, 34.4)
    A('farol-doble', 47.0, 34.6)
    A('roca-nevada', 45.2, 41.5); A('roca-nevada-chica', 59.4, 38.4); A('piedras-nevadas', 58.0, 43.0)
    A('muneco-nieve', 46.4, 38.6)
    A('antorcha', 57.6, 35.0)
    # ---------------- cercas junto a los caminos
    A('cerca', 41.6, 29.3); A('cerca-rota', 45.9, 29.3)
    A('cerca', 19.0, 23.3); A('cerca-corta', 22.4, 23.3)
    A('cerca', 26.6, 36.0)
    # ---------------- faroles a lo largo de los caminos
    for (x, y) in [(34.6, 16.2), (29.6, 18.0), (4.5, 23.4), (17.0, 28.6), (24.0, 23.6), (41.0, 23.9), (58.0, 23.4),
                   (62.0, 27.8), (35.0, 34.4), (27.0, 40.2), (32.2, 47.0), (51.8, 16.2), (46.6, 18.4), (56.8, 29.0)]:
        A('farol', x, y)
    A('cartel', 29.4, 15.4)
    A('cartel', 46.0, 9.8)
    return o


def collide_rect(name, x, y):
    """rectangulo que envuelve todas las zonas de choque del objeto"""
    e = CT.CAT[name]
    if not e['choque']:
        return None
    ax, ay = e['ancla']
    xs0 = min(c[0] for c in e['choque']); ys0 = min(c[1] for c in e['choque'])
    xs1 = max(c[0] + c[2] for c in e['choque']); ys1 = max(c[1] + c[3] for c in e['choque'])
    return (x - ax + xs0, y - ay + ys0, xs1 - xs0, ys1 - ys0)


def _rect(name, x, y, grow=0):
    r = collide_rect(name, x, y)
    if r is None:
        return None
    rx, ry, rw, rh = r
    return (rx - grow, ry - grow, rw + 2 * grow, rh + 2 * grow)


def _hit(a, b):
    return a[0] < b[0] + b[2] and b[0] < a[0] + a[2] and a[1] < b[1] + b[3] and b[1] < a[1] + a[3]


GAP = 30   # espacio libre minimo entre zonas de choque (para que el personaje pase)


def forest(cls, used, wall_block):
    """relleno de bosque: muestreo al azar con reglas de espacio.
    - la zona de choque (ancho de la copa) nunca toca camino, hielo ni paredes de la colina
    - entre zonas de choque queda al menos GAP px para pasar
    - las copas se pueden solapar un poco (mas en el borde del mapa)"""
    rnd = np.random.RandomState(11)
    blocked = (cls != 0) | wall_block
    out = []
    placed = []   # (x, y, ancho_img, rect, hecho_a_mano)
    for n, x, y, _ in used:
        e = CT.CAT[n]
        placed.append((x, y, max(e['img'].width, 40) if not n.startswith('colina') else 10, _rect(n, x, y), not n.startswith('colina')))
    clear = [(*T(32, 26), 300), (*T(9.6, 18.6), 200), (*T(20.5, 43), 190), (*T(52, 39), 300), (*T(19, 6.5), 190),
             (*T(32, 30), 160)]
    kinds = [('pino', .13), ('pino-alto', .07), ('pino-mediano', .09), ('pino-grande', .05), ('pino-chico', .07),
             ('arbol-ancho', .11), ('arbol-alto', .09), ('arbol-hiedra', .05),
             ('arbolito', .05), ('arbolito-grande', .05), ('arbol-flaco', .04),
             ('arbusto-nevado', .04), ('arbusto-nevado-chico', .03), ('arbusto-grande', .03), ('roca-nevada', .02),
             ('roca-nevada-chica', .02), ('piedras-nevadas', .02), ('tocon', .02), ('tronco-caido', .015), ('tronco-hueco', .01)]
    names = [k for k, _ in kinds]; probs = np.array([p for _, p in kinds]); probs /= probs.sum()
    for it in range(30000):
        x, y = rnd.randint(0, W), rnd.randint(40, H + 90)
        border = min(x, W - x, y, H - y) < 3 * TS
        if y > H - 4 and not border:
            continue
        n = names[rnd.choice(len(names), p=probs)]
        if n in ('arbol-ancho', 'arbol-alto', 'arbol-hiedra'):
            r = rnd.rand()
            n += '-chico' if r < .3 else '' if r < .72 else '-grande'
        e = CT.CAT[n]
        wimg = e['img'].width
        rect = _rect(n, x, y)
        if any((x - cx) ** 2 + (y - cy) ** 2 < r * r for cx, cy, r in clear):
            continue
        if rect is not None:
            gx, gy, gw, gh = _rect(n, x, y, 12)
            x0, x1 = max(0, gx), min(W, gx + gw)
            y0, y1 = max(0, gy), min(H, gy + gh)
            if x1 > x0 and y1 > y0 and blocked[y0:y1, x0:x1].any():
                continue
            g = _rect(n, x, y, GAP // 2)
            if any(pr is not None and _hit(g, (pr[0] - GAP // 2, pr[1] - GAP // 2, pr[2] + GAP, pr[3] + GAP)) for _, _, _, pr, _ in placed):
                continue
        else:
            if blocked[min(y, H - 1), min(max(x, 0), W - 1)]:
                continue
        f = 0.6 if border else 0.86
        ok = True
        hh = e['img'].height
        for px_, py_, pw_, _, hand in placed:
            # un objeto hecho a mano nunca queda tapado por la copa de un arbol nuevo
            if hand and abs(px_ - x) < wimg / 2 + 16 and y - hh - 10 < py_ <= y + 6:
                ok = False; break
        if not ok:
            continue
        for px_, py_, pw_, _, hand in placed:
            need = (1.0 if hand else f) * (wimg + pw_) / 2 * (1.2 if hand else 0.6)
            if (x - px_) ** 2 + ((y - py_) * 1.7) ** 2 < need * need:
                ok = False; break
        if not ok:
            continue
        placed.append((x, y, wimg, rect, False))
        out.append((n, x, y, 0))
    return out


DETALLES = [('piedrita', .10), ('piedrita-2', .08), ('matita', .10), ('matorral', .09), ('arbolito-pelado', .06),
            ('arbolito-joven', .05), ('planta-hojas', .06), ('arbusto-roseta', .06), ('arbusto-bajo', .06),
            ('arbusto-redondo', .07), ('rocas', .05), ('rocas-grandes', .03), ('roca-musgo', .05), ('roca-musgo-alta', .04),
            ('roca-hiedra', .03), ('tocon', .02)]
CLEAR = [(32, 26, 250), (9.6, 18.6, 150), (20.5, 43, 140), (19, 6.5, 150), (32, 30, 130)]


def detalles(cls, objs, wall_block, n_max=520):
    """relleno chico: piedritas, matas, arbustos y arbolitos alrededor de los arboles y a la orilla de los caminos.
    Nunca encima del camino, del hielo ni de la colina; los que chocan dejan paso (GAP) entre zonas de choque."""
    rnd = np.random.RandomState(23)
    blocked = (cls != 0) | wall_block
    # el camino un poco mas ancho: los detalles quedan a la orilla, no encima
    from scipy.ndimage import binary_dilation
    near_path = binary_dilation(cls != 0, iterations=4)
    rects = [r for r in (_rect(n, x, y) for n, x, y, *_ in objs) if r is not None]
    bases = [(x, y) for n, x, y, *_ in objs]
    anchors = [(x, y) for n, x, y, *_ in objs if not n.startswith('colina') and CT.CAT[n]['img'].width > 40]
    clear = [(*T(cx, cy), r) for cx, cy, r in CLEAR]
    names = [k for k, _ in DETALLES]; probs = np.array([p for _, p in DETALLES]); probs /= probs.sum()
    out = []
    for it in range(20000):
        if len(out) >= n_max:
            break
        if rnd.rand() < 0.6 and anchors:
            ax_, ay_ = anchors[rnd.randint(len(anchors))]
            a = rnd.uniform(0, 2 * np.pi); d = rnd.uniform(26, 80)
            x, y = int(ax_ + np.cos(a) * d), int(ay_ + np.sin(a) * d * 0.6)
        else:
            x, y = rnd.randint(8, W - 8), rnd.randint(30, H - 4)
        if not (4 <= x < W - 4 and 8 <= y < H - 2):
            continue
        n = names[rnd.choice(len(names), p=probs)]
        e = CT.CAT[n]
        w, h = e['img'].size
        # huella en el suelo (fila de abajo del dibujo)
        x0, x1 = max(0, x - w // 3), min(W, x + w // 3 + 1)
        y0, y1 = max(0, y - 6), min(H, y + 2)
        if blocked[y0:y1, x0:x1].any() or near_path[y0:y1, x0:x1].any():
            continue
        if any((x - cx) ** 2 + (y - cy) ** 2 < (r * 0.75) ** 2 for cx, cy, r in clear):
            continue
        rect = _rect(n, x, y)
        if rect is not None:
            g = (rect[0] - GAP // 2, rect[1] - GAP // 2, rect[2] + GAP, rect[3] + GAP)
            if any(_hit(g, r) for r in rects):
                continue
        else:
            if any(_hit((x - 4, y - 4, 8, 8), r) for r in rects):
                continue
        # no apilar: distancia minima entre puntos de apoyo
        dmin = max(14, w * 0.6)
        if any((x - bx) ** 2 + ((y - by) * 1.6) ** 2 < dmin * dmin for bx, by in bases):
            continue
        out.append((n, x, y, 0))
        bases.append((x, y))
        if rect is not None:
            rects.append(rect)
    return out


def fix_handmade(cls, objs):
    """un objeto puesto a mano no puede quedar encima del camino: si lo toca, se corre al lugar libre mas cercano"""
    out = []
    path = cls != 0
    for n, x, y in objs:
        if n.startswith('colina') or n.startswith('regalo') or n == 'pino-navidad':
            out.append((n, x, y)); continue
        e = CT.CAT[n]

        def bad(px, py):
            r = _rect(n, px, py)
            if r is None:
                w, h = e['img'].size
                r = (px - w // 3, py - 6, 2 * (w // 3), 6)
            x0, x1 = max(0, r[0]), min(W, r[0] + r[2])
            y0, y1 = max(0, r[1]), min(H, r[1] + r[3])
            return x1 > x0 and y1 > y0 and path[y0:y1, x0:x1].any()
        if bad(x, y):
            best = None
            for d in range(4, 140, 4):
                for a in np.linspace(0, 2 * np.pi, 16, endpoint=False):
                    px, py = int(x + np.cos(a) * d), int(y + np.sin(a) * d)
                    if 0 < px < W and 0 < py < H and not bad(px, py):
                        best = (px, py); break
                if best:
                    break
            print(f'  {n} en ({x},{y}) tocaba el camino -> movido a {best}')
            x, y = best or (x, y)
        out.append((n, x, y))
    return out


def wall_mask(hill):
    """zonas donde no van arboles: las paredes, su pie y el borde de arriba"""
    m = np.zeros((H, W), bool)
    for n, x, y in hill:
        r = _rect(n, x, y)
        if r is None:
            e = CT.CAT[n]; ax, ay = e['ancla']; w, h = e['img'].size
            r = (x - ax, y - ay, w, h)
        rx, ry, rw, rh = r
        m[max(0, ry - 26):min(H, ry + rh + 56), max(0, rx - 14):min(W, rx + rw + 14)] = True
    return m


def build():
    CT.build()
    sheet, meta, cols = __import__('ground').build()
    V = M.corner_grid()
    ids = M.tile_ids(V)
    cls = class_map(V)
    hill = hill_objects()
    wm = wall_mask(hill)
    objs = [(n, int(x), int(y), 40) for n, x, y in hill + fix_handmade(cls, handmade())]
    objs += forest(cls, objs, wm)
    objs += detalles(cls, objs, wm)
    return sheet, V, ids, cls, objs


def render(sheet, ids, objs, char=None, spawn=None):
    g = Image.fromarray(M.render_ground(ids, sheet), 'RGBA')
    # sombras
    sh = Image.new('RGBA', g.size, (0, 0, 0, 0))
    for n, x, y, *_ in objs:
        e = CT.CAT[n]
        if 'sombra' in e:
            im, sx, sy = e['sombra']
            sh.alpha_composite(im, (x + sx, y + sy)) if x + sx >= 0 and y + sy >= 0 else sh.paste(im, (x + sx, y + sy), im)
    a = np.array(sh)
    a[..., 3] = (a[..., 3] > 0) * 56
    g.alpha_composite(Image.fromarray(a, 'RGBA'))
    # decalcos de suelo
    for n, x, y, *_ in objs:
        e = CT.CAT[n]
        if e['capa'] == 'suelo':
            ax, ay = e['ancla']
            g.alpha_composite(e['img'], (x - ax, y - ay))
    items = [(y, n, x) for n, x, y, *_ in objs if CT.CAT[n]['capa'] != 'suelo']
    if char is not None:
        items.append((spawn[1], '__char', spawn[0]))
    for y, n, x in sorted(items):
        if n == '__char':
            g.paste(char, (x - 40, y - 73), char) if False else g.alpha_composite(char, (x - 40, y - 73))
            continue
        e = CT.CAT[n]
        ax, ay = e['ancla']
        px, py = x - ax, y - ay
        im = e['img']
        if px < 0 or py < 0:
            cx0, cy0 = max(0, -px), max(0, -py)
            im = im.crop((cx0, cy0, im.width, im.height)); px += cx0; py += cy0
        g.alpha_composite(im, (px, py))
    return g


if __name__ == '__main__':
    sheet, V, ids, cls, objs = build()
    import os
    char = Image.open(os.environ.get('PERSONAJE', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'sprites', 'cuerpo', 'parado.png'))).convert('RGBA')
    spawn = T(32, 29)
    g = render(sheet, ids, objs, char, spawn)
    g.save('mapa_full.png')
    g.resize((g.width // 2, g.height // 2), Image.NEAREST).save('mapa_half.png')
    print(len(objs))
