"""Ropa de piernas (pantalones, shorts, faldas): dibuja las poses de SENTARSE y ACOSTARSE a partir de parado.png.

Uso:
    python tools/ropa_piernas.py assets/sprites/ropa/piernas/6-mi-pantalon          # crea las poses sentadas que falten
    python tools/ropa_piernas.py assets/sprites/ropa/piernas/6-mi-pantalon --todo   # las rehace todas

Necesita Pillow. Lee assets/sprites/cuerpo/<pose>.png, cuerpo/partes/<pose>.png y la prenda (parado.png).
Las poses de caminar se dibujan a mano (o se dejan al importador, que las hace automáticas).

Cómo funciona en cada pose sentada:
  1. La pierna de la pose se mide desde la cintura (donde empieza el short) hasta el pie, siguiendo la
     pierna aunque esté doblada o estirada en el suelo.
  2. Cada píxel toma el color que tiene la prenda en parado a la misma altura relativa de la pierna
     (pretina, bolsillos, basta...), y del lado correcto (pierna izquierda / derecha).
  3. La prenda termina donde termina en parado (un short a medio muslo, un pantalón largo sobre el pie).
  4. El contorno del cuerpo pasa a ser el contorno de la prenda; una falda ("tipo": "falda" en
     prenda.json) tapa las dos piernas como una sola pieza, sin la línea entre ellas.
  Las piernas y su ropa van DELANTE de la ropa de torso al sentarse, así que la parte de la prenda que
  en parado queda sobre la cintura (el cinturón) no se dibuja en estas poses.
"""
import os, sys, json
from collections import deque, Counter
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from esqueleto import Skeleton, geodesic

SEATED = ['sentarse-1', 'sentarse-2', 'sentarse-3', 'acostarse-1', 'acostarse-2']
PARTCOL = {(255, 0, 0): 'T', (0, 200, 0): 'L', (0, 0, 255): 'R', (255, 255, 0): 'HL',
           (0, 255, 255): 'HR', (255, 0, 255): 'G'}
OUTLINE = (0x64, 0x43, 0x5d)
SHORTS = {(255, 255, 255), (0xf0, 0xf0, 0xf0)}
NB4 = ((0, 1), (0, -1), (1, 0), (-1, 0))
# Dónde empiezan los pies en cada pose (lo que queda más allá del tobillo). La prenda llega al
# tobillo de cada pose igual que llega al tobillo en parado, así nunca tapa el pie.
FEET = {
    'parado': lambda y, x: y >= 71,
    'sentarse-1': lambda y, x: y >= 70,
    'sentarse-2': lambda y, x: y >= 70,
    'sentarse-3': lambda y, x: y >= 70,
    'acostarse-1': lambda y, x: y >= 70,
    'acostarse-2': lambda y, x: x >= 64,
}


def pixels(path):
    im = Image.open(path).convert('RGBA')
    w, h = im.size
    px = im.load()
    return {(y, x): px[x, y][:3] for y in range(h) for x in range(w) if px[x, y][3]}


def body(cuerpo, pose):
    """'O' contorno, 'W' short, 'b' resto."""
    return {p: ('O' if c == OUTLINE else 'W' if c in SHORTS else 'b') for p, c in pixels(os.path.join(cuerpo, pose + '.png')).items()}


def parts(cuerpo, pose):
    return {p: PARTCOL[c] for p, c in pixels(os.path.join(cuerpo, 'partes', pose + '.png')).items() if c in PARTCOL}


def region(B, P):
    """Las piernas y la cadera (short incluido), con su contorno."""
    R = {p for p, c in B.items() if (c == 'W' and P.get(p) in ('G', 'T')) or P.get(p) == 'G'}
    for (y, x) in list(R):
        if B[(y, x)] == 'O':
            continue
        for a in (-1, 0, 1):
            for b in (-1, 0, 1):
                q = (y + a, x + b)
                if B.get(q) == 'O' and P.get(q) not in ('L', 'R', 'HL', 'HR'):
                    R.add(q)
    return R


def comps(pts):
    pts = set(pts)
    out = []
    while pts:
        s = pts.pop()
        q, c = [s], {s}
        while q:
            y, x = q.pop()
            for a, b in NB4:
                n = (y + a, x + b)
                if n in pts:
                    pts.remove(n)
                    c.add(n)
                    q.append(n)
        out.append(c)
    return out


def outline_colour(G):
    edge = [c for (y, x), c in G.items() if any((y + a, x + b) not in G for a, b in NB4)]
    return Counter(edge).most_common(1)[0][0]


def waist(B, R, P):
    sh = [p for p in R if B[p] == 'W'] or [p for p in R if P.get(p) == 'G']
    return min(y for y, x in sh)


def legs_of(B, P, pose, together=False):
    """The legs of a pose: [(region, skeleton, half-widths)] ordered left/right (or bottom/top lying)."""
    R = region(B, P)
    # la cintura: donde las piernas/short tocan el torso
    seeds = [p for p in R if any(P.get((p[0] + a, p[1] + b)) == 'T' and (p[0] + a, p[1] + b) not in R for a, b in NB4)]
    if not seeds:
        wy = waist(B, R, P)
        seeds = [p for p in R if p[0] <= wy + 1]
    d = geodesic(R, seeds)
    inner = [p for p in R if B[p] != 'O' and p in d]
    dmax = max(d[p] for p in inner)
    legs = None
    for dc in range(2, dmax):
        cs = [c for c in comps([p for p in inner if d[p] >= dc]) if len(c) >= 10]
        if len(cs) >= 2:
            legs = sorted(cs, key=len, reverse=True)[:2]
            break
    if legs is not None and len(legs[1]) < 0.4 * len(legs[0]):
        legs = None          # las piernas se tapan una a la otra (acostada de lado): van juntas
    if legs is None or together:
        legs = [set(inner)]
    lie = max(x for y, x in R) - min(x for y, x in R) > max(y for y, x in R) - min(y for y, x in R)
    if lie:
        legs.sort(key=lambda c: -sum(p[0] for p in c) / len(c))
    else:
        legs.sort(key=lambda c: sum(p[1] for p in c) / len(c))
    # every pixel of the region goes to the nearest leg
    owner = {}
    for p in R:
        best, bd = 0, 1e9
        for i, c in enumerate(legs):
            if p in c:
                best, bd = i, -1
                break
        if bd >= 0:
            for i, c in enumerate(legs):
                dd = min((q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 for q in c)
                if dd < bd:
                    best, bd = i, dd
        owner[p] = best
    out = []
    for i in range(len(legs)):
        reg = {p for p in R if owner[p] == i}
        foot = FEET.get(pose, lambda y, x: False)
        sk = Skeleton(reg, [p for p in seeds if p in reg] or [min(reg)], [p for p in reg if foot(*p)])
        # half widths per level, each side
        ext = {}
        for p, k in sk.d.items():
            t, u, a = sk.local(p, k)
            lo, hi = ext.get(k, (0.0, 0.0))
            ext[k] = (min(lo, u), max(hi, u))
        out.append((reg, sk, ext))
    return R, out


SHADE = {(0xec, 0xd2, 0xcf), (0xd8, 0xb8, 0xbb), (0xf0, 0xf0, 0xf0), (0xf7, 0xdd, 0xd8), (0xe2, 0xc7, 0xc6)}


def lum(c):
    return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]


def leg_style(G, OL, reg, sk):
    """The colours of one trouser leg on parado: fill, shade, bands (waistband, cuffs...) and hem."""
    px = [(p, G[p]) for p in reg if p in G]
    if not px:
        return None
    cols = Counter(c for p, c in px if c != OL)
    if not cols:
        return None
    fill = cols.most_common(1)[0][0]
    darker = [c for c, n in cols.most_common() if lum(c) < lum(fill) - 8]
    shade = darker[0] if darker else fill
    levels = {}
    for p, c in px:
        k = sk.d.get(p)
        if k is not None:
            levels.setdefault(k, []).append(c)
    band = {}
    for k, cs in levels.items():
        m = Counter(c for c in cs if c != OL)
        if not m:
            continue
        c, n = m.most_common(1)[0]
        if c != fill and c != shade and n >= 0.6 * len(cs):
            band[k] = c
    hem = max(levels) / sk.L
    return dict(fill=fill, shade=shade, band=band, hem=hem)


def seated(G, cuerpo, pose, skirt=False):
    """La prenda se pinta sobre las piernas de la pose con el sombreado del propio cuerpo:
    piel -> tela, sombra de la piel -> sombra de la tela, contorno -> contorno de la prenda. La
    pretina, los puños y las rayas que cruzan la pierna en parado se ponen a la misma altura."""
    sB, sP = body(cuerpo, 'parado'), parts(cuerpo, 'parado')
    B, P = body(cuerpo, pose), parts(cuerpo, pose)
    shade = {p for p, c in pixels(os.path.join(cuerpo, pose + '.png')).items() if c in SHADE}
    R, legs = legs_of(B, P, pose)
    sR, slegs = legs_of(sB, sP, 'parado', together=len(legs) == 1)
    OL = outline_colour(G)
    styles = [leg_style(G, OL, reg, sk) for reg, sk, ext in slegs]
    out = {}
    for i, (reg, sk, ext) in enumerate(legs):
        j = min(i, len(slegs) - 1)
        st, ssk = styles[j], slegs[j][1]
        if st is None:
            continue
        for p in reg:
            k = sk.d.get(p)
            if k is None:
                continue
            t = k / sk.L
            if t > st['hem'] + 1e-9:
                continue
            if B[p] == 'O' and not skirt:
                out[p] = OL
                continue
            k0 = round(t * ssk.L)
            c = st['band'].get(k0)
            if c is None:
                c = st['shade'] if p in shade else st['fill']
            out[p] = c
    res = dict(out)
    for p in out:
        nbs = [(p[0] + a, p[1] + b) for a, b in NB4]
        if any(n not in B for n in nbs):
            res[p] = OL                       # silueta: siempre contorno
        elif out[p] != OL and any(n in R and n not in out and B[n] != 'O' for n in nbs) \
                and not any(out.get(n) == OL for n in nbs):
            res[p] = OL                       # basta sobre la piel (sin duplicar la línea)
    for _ in range(2):                        # púas de un píxel
        drop = [p for p in res if sum((p[0] + a, p[1] + b) in res for a, b in NB4) <= 1]
        for p in drop:
            del res[p]
    return res


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    if not args:
        print(__doc__)
        sys.exit(1)
    gdir = args[0]
    todo = '--todo' in sys.argv
    cuerpo = os.path.join(os.path.abspath(os.path.join(gdir, '..', '..', '..')), 'cuerpo')
    cfg = {}
    if os.path.exists(os.path.join(gdir, 'prenda.json')):
        with open(os.path.join(gdir, 'prenda.json'), encoding='utf-8') as f:
            cfg = json.load(f)
    G = pixels(os.path.join(gdir, 'parado.png'))
    size = Image.open(os.path.join(gdir, 'parado.png')).size
    for pose in SEATED:
        out = os.path.join(gdir, pose + '.png')
        if os.path.exists(out) and not todo:
            continue
        g = seated(G, cuerpo, pose, cfg.get('tipo') == 'falda')
        im = Image.new('RGBA', size, (0, 0, 0, 0))
        px = im.load()
        for (y, x), c in g.items():
            if 0 <= y < size[1] and 0 <= x < size[0]:
                px[x, y] = (*c, 255)
        im.save(out)
        print('escrito', out)


if __name__ == '__main__':
    main()
