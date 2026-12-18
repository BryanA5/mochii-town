"""Ropa automática: dibuja una prenda de torso en todas las poses a partir de UNA sola imagen (parado.png).

Uso:
    python tools/ropa_auto.py assets/sprites/ropa/torso/5-mi-prenda          # crea las poses que falten
    python tools/ropa_auto.py assets/sprites/ropa/torso/5-mi-prenda --todo   # rehace todas menos parado.png

Necesita Pillow (pip install pillow). Lee:
    assets/sprites/cuerpo/<pose>.png          el cuerpo de cada pose
    assets/sprites/cuerpo/partes/<pose>.png   el mapa de partes de cada pose (colores abajo)
    <carpeta de la prenda>/parado.png         la prenda dibujada sobre parado.png

Colores del mapa de partes:
    rojo     #ff0000  torso (y cuello)
    verde    #00c800  brazo izquierdo (el de la izquierda de la imagen)
    azul     #0000ff  brazo derecho
    amarillo #ffff00  mano izquierda
    celeste  #00ffff  mano derecha
    magenta  #ff00ff  piernas y cadera (shorts). Al sentarse van DELANTE de la ropa.

Cómo funciona, en cada pose:
  1. El torso de la prenda se copia entero, movido igual que el cuello de la pose (no se deforma).
  2. Cada manga se lleva por el esqueleto del brazo (tools/esqueleto.py): cada píxel conserva su
     distancia al hombro (en proporción al largo del brazo) y su distancia a la línea central del
     brazo (en píxeles). La manga se inclina y se dobla con el brazo sin bordes en sierra, conserva su
     ancho y el puño queda donde estaba respecto a la muñeca.
  3. Se quitan los píxeles sueltos que quedan fuera del cuerpo (púas) y se cierra el contorno.
  4. Donde el cuerpo tiene contorno en el borde de la prenda, la prenda pone su color de contorno.
  5. Las manos nunca se tapan. Al sentarse o acostarse las piernas quedan delante de la ropa.

Ropa holgada (opcional: prenda.json en la carpeta de la prenda):
    {"tipo": "holgada", "holgura": 4}
    tipo     "holgada" (por defecto): lo que dibujaste FUERA del cuerpo en parado (mangas anchas,
             capucha, bastas) se respeta en todas las poses: la manga conserva su ancho alrededor
             del brazo y la capucha se mueve entera con el cuello, sin aplastarse.
             "ajustada": todo se recorta a la silueta del cuerpo (como antes).
             "falda": la prenda entera se mueve rígida con la cadera/cuello, sin seguir cada pierna
             y sin crecer piernas abajo (faldas, vestidos).
    holgura  cuántos píxeles como máximo puede salir la prenda del cuerpo en otras poses.
             Por defecto se mide en parado.png (hasta 6).
"""
import os, sys, json
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from esqueleto import Skeleton, nearest_level

POSES = ['parado'] + [f'caminar-{i}' for i in range(1, 14)] + \
        ['sentarse-1', 'sentarse-2', 'sentarse-3', 'acostarse-1', 'acostarse-2']
SEATED = {'sentarse-1', 'sentarse-2', 'sentarse-3', 'acostarse-1', 'acostarse-2'}
PARTCOL = {(255, 0, 0): 'T', (0, 200, 0): 'L', (0, 0, 255): 'R', (255, 255, 0): 'HL',
           (0, 255, 255): 'HR', (255, 0, 255): 'G'}
BODY_OUTLINE = (0x64, 0x43, 0x5d)
NB4 = ((0, 1), (0, -1), (1, 0), (-1, 0))


def load(path):
    im = Image.open(path).convert('RGBA')
    return im.size, im.load()


def read_parts(path):
    (w, h), px = load(path)
    out = {}
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a and (r, g, b) in PARTCOL:
                out[(y, x)] = PARTCOL[(r, g, b)]
    return out


def read_body(path):
    (w, h), px = load(path)
    rows = []
    for y in range(h):
        row = ''
        for x in range(w):
            r, g, b, a = px[x, y]
            row += '.' if a == 0 else ('o' if (r, g, b) == BODY_OUTLINE else 'b')
        rows.append(row)
    return rows


def read_garment(path):
    (w, h), px = load(path)
    return {(y, x): px[x, y][:3] for y in range(h) for x in range(w) if px[x, y][3]}


def neck(parts):
    ys = [y for (y, x), v in parts.items() if v == 'T']
    ty = min(ys)
    xs = [x for (y, x), v in parts.items() if v == 'T' and y <= ty + 2]
    return ty, round(sum(xs) / len(xs))


def outline_colour(G):
    edge = [c for (y, x), c in G.items() if any((y + a, x + b) not in G for a, b in NB4)]
    return max(set(edge), key=edge.count)


def split(G, parts):
    body = list(parts.items())
    ty, _ = neck(parts)
    arm_top = min(y for (y, x), v in parts.items() if v in ('L', 'R'))
    lab = {}
    for (y, x) in G:
        if y <= ty + 4:
            lab[(y, x)] = 'T'
            continue
        v = parts.get((y, x))
        if v is None:
            v = min(body, key=lambda b: (b[0][0] - y) ** 2 + (b[0][1] - x) ** 2)[1]
            if v in ('L', 'R') and y <= arm_top + 2:
                v = 'T'          # capucha / cuello que cae sobre el hombro: se mueve con el cuello
        v = v[-1] if v[0] == 'H' else v
        lab[(y, x)] = 'T' if v == 'G' else v
    return lab


def arm_skeleton(parts, k):
    region = {p for p, v in parts.items() if v in (k, 'H' + k)}
    if not region:
        return None
    hands = {p for p in region if parts[p] == 'H' + k}
    top = min(y for y, x in region)
    seeds = [p for p in region if p[0] <= top + 1]          # el hombro
    try:
        return Skeleton(region, seeds, hands)
    except ValueError:
        return None


def sleeves(G, lab, sparts):
    """Per side: the sleeve pixels of the garment and the skeleton of the arm in parado."""
    out = {}
    for k in 'LR':
        px = {p: G[p] for p, v in lab.items() if v == k}
        sk = arm_skeleton(sparts, k)
        if sk:
            sk.parts = sparts
        if px and sk:
            lev = nearest_level(sk, px, 8)
            tmax = max([lev[p] / sk.L for p in px if p in lev] + [1.0])
            out[k] = (px, sk, tmax)
    return out


def map_sleeve(px, ssk, tmax, parts, k, loose):
    sk = arm_skeleton(parts, k)
    if sk is None or sum(v == k for v in parts.values()) < 0.3 * sum(v == k for v in ssk.parts.values()):
        return {}          # el brazo casi no se ve en esta pose (queda detrás): sin manga
    reach = loose + 1
    near = dist_to(sk.region, reach)
    area = list(near)
    lev = nearest_level(sk, area, reach)
    res = {}
    for p in area:
        if p not in lev:
            continue
        t, u, a = sk.local(p, lev[p])
        if t > tmax + 0.01:
            continue
        c = px.get(ssk.point(t, u, a))
        if c is not None:
            res[p] = c
    return res


def read_config(gdir):
    path = os.path.join(gdir, 'prenda.json')
    cfg = {}
    if os.path.exists(path):
        with open(path, encoding='utf-8') as f:
            cfg = json.load(f)
    return cfg


def dist_to(pts, maxd):
    """Chebyshev distance (up to maxd) from a set of pixels."""
    d = {p: 0 for p in pts}
    front = list(pts)
    for k in range(1, maxd + 1):
        nxt = []
        for (y, x) in front:
            for a in (-1, 0, 1):
                for b in (-1, 0, 1):
                    q = (y + a, x + b)
                    if q not in d:
                        d[q] = k
                        nxt.append(q)
        front = nxt
    return d


def looseness(G, sparts, cfg):
    """How far the garment may stick out of the body (0 = ajustada)."""
    if cfg.get('tipo') == 'ajustada':
        return 0
    if 'holgura' in cfg:
        return max(0, int(cfg['holgura']))
    d = dist_to(set(sparts), 6)
    return max([d.get(p, 6) for p in G] + [0])


def make_pose(G, lab, sl, sparts, parts, body, seated, loose=0, rigid=False):
    OL = outline_colour(G)
    sty, stx = neck(sparts)
    ty, tx = neck(parts)
    dy, dx = ty - sty, tx - stx
    # 1+2: candidate
    cand = {}
    for k, (px, ssk, tmax) in sl.items():
        cand.update(map_sleeve(px, ssk, tmax, parts, k, loose))
    sleeve = set(cand)
    hidden = set()          # brazo que casi no se ve (detrás del cuerpo): se cubre con la tela de al lado
    for k in sl:
        if not any(parts.get(p) == k for p in sleeve):
            hidden |= {p for p, v in parts.items() if v == k}
    for (y, x), v in lab.items():
        if v != 'T':
            continue
        q = (y + dy, x + dx)
        if parts.get(q) in ('L', 'R', 'HL', 'HR') and (q in cand or (not rigid and (y, x) not in sparts)):
            continue
        cand[q] = G[(y, x)]
    # 3: allowed area = the body of this pose
    hem = max(y for (y, x), v in lab.items() if v == 'T') + dy
    hood = ty + 4
    allowed = set()
    for p, v in parts.items():
        y = p[0]
        if y <= hood:
            continue
        if (v == 'T' and y <= hem) or (v == 'G' and not seated and y <= hem):
            allowed.add(p)
    for p in sleeve:
        if loose or p in parts:
            allowed.add(p)
    allowed |= hidden
    for p in cand:
        if p[0] <= hood and any((p[0] + a, p[1] + b) in parts for a in (-2, -1, 0, 1, 2) for b in (-2, -1, 0, 1, 2)):
            allowed.add(p)
    if loose:
        # ropa holgada: lo que en parado sale del cuerpo también sale aquí (hasta `loose` píxeles)
        near = dist_to(set(parts), loose)
        for p in cand:
            if p in parts or p not in near or p[0] <= hood:
                continue
            allowed.add(p)
        for p in list(allowed):
            v = parts.get(p)
            if (v in ('HL', 'HR') and p not in sleeve) or (seated and v == 'G'):
                allowed.discard(p)
    if rigid:
        # falda: solo sus propios píxeles (movidos), nunca crece piernas abajo
        near = dist_to(set(parts), max(loose, 1))
        allowed = {p for p in cand if parts.get(p) not in ('HL', 'HR', 'X') and p in near}
    g = {p: cand[p] for p in allowed if p in cand}
    # holes inside a sleeve (an arm pixel surrounded by sleeve)
    for p, v in parts.items():
        if v in ('L', 'R') and p not in g:
            nb = [g[(p[0] + a, p[1] + b)] for a, b in NB4 if (p[0] + a, p[1] + b) in g]
            if len(nb) >= 3:
                allowed.add(p)
    for _ in range(0 if rigid else 12):
        add = {}
        for p in allowed:
            if p in g:
                continue
            nb = [g[(p[0] + a, p[1] + b)] for a, b in NB4 if (p[0] + a, p[1] + b) in g]
            nb1 = [c for c in nb if c != OL]
            if nb1:
                add[p] = max(set(nb1), key=nb1.count)
            elif nb:
                add[p] = nb[0]
        if not add:
            break
        g.update(add)
    # agujeros de un píxel (rodeados de prenda)
    for _ in range(2):
        add = {}
        ys = [p[0] for p in g]
        for y in range(min(ys) - 1, max(ys) + 2) if ys else ():
            for x in range(len(body[0])):
                p = (y, x)
                if p in g or parts.get(p) in ('HL', 'HR') and p not in sleeve:
                    continue
                nb = [g[(y + a, x + b)] for a, b in NB4 if (y + a, x + b) in g]
                if len(nb) >= 3:
                    nb1 = [c for c in nb if c != OL] or nb
                    add[p] = max(set(nb1), key=nb1.count)
        if not add:
            break
        g.update(add)
    # púas: píxeles fuera del cuerpo que casi no tocan la prenda
    for _ in range(2):
        drop = [p for p in g if p not in parts and sum((p[0] + a, p[1] + b) in g for a, b in NB4) <= 1]
        for p in drop:
            del g[p]
    # 4: outline on the garment's edge where the body has outline
    H, W = len(body), len(body[0])
    res = dict(g)
    for p in g:
        if p not in parts:
            continue
        y, x = p
        edge = False
        for a, b in NB4:
            q = (y + a, x + b)
            if q in g:
                if body[y][x] == 'o' and parts.get(q, '')[-1:] in 'LR' and parts.get(p, '')[-1:] == 'T' and body[q[0]][q[1]] != 'o':
                    edge = True
                continue
            if not (0 <= q[0] < H and 0 <= q[1] < W) or body[q[0]][q[1]] == '.' or parts.get(q) in ('HL', 'HR', 'G'):
                edge = True
        if edge and (body[y][x] == 'o' or any(parts.get((y + a, x + b)) in ('HL', 'HR') for a, b in NB4)
                     or ((y + 1, x) in parts and (y + 1, x) not in g and parts.get((y + 1, x)) == 'G')):
            res[p] = OL
    # bordes de lo que sale del cuerpo (ropa holgada): contorno donde la prenda termina
    for p in g:
        if p in parts:
            continue
        y, x = p
        for a, b in NB4:
            q = (y + a, x + b)
            if q not in g and (not (0 <= q[0] < H and 0 <= q[1] < W) or body[q[0]][q[1]] == '.' or parts.get(q) in ('HL', 'HR')):
                res[p] = OL
                break
    return res


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    todo = '--todo' in sys.argv
    if not args:
        print(__doc__)
        sys.exit(1)
    gdir = args[0]
    root = os.path.abspath(os.path.join(gdir, '..', '..', '..'))      # assets/sprites
    cuerpo = os.path.join(root, 'cuerpo')
    G = read_garment(os.path.join(gdir, 'parado.png'))
    sparts = read_parts(os.path.join(cuerpo, 'partes', 'parado.png'))
    cfg = read_config(gdir)
    loose = looseness(G, sparts, cfg)
    lab = split(G, sparts)
    rigid = cfg.get('tipo') == 'falda'
    if rigid:
        lab = {p: 'T' for p in lab}
    sl = sleeves(G, lab, sparts)
    for pose in POSES[1:]:
        out = os.path.join(gdir, pose + '.png')
        if os.path.exists(out) and not todo:
            continue
        parts = read_parts(os.path.join(cuerpo, 'partes', pose + '.png'))
        body = read_body(os.path.join(cuerpo, pose + '.png'))
        g = make_pose(G, lab, sl, sparts, parts, body, pose in SEATED, loose, rigid)
        im = Image.new('RGBA', (len(body[0]), len(body)), (0, 0, 0, 0))
        px = im.load()
        for (y, x), c in g.items():
            if 0 <= y < im.size[1] and 0 <= x < im.size[0]:
                px[x, y] = (*c, 255)
        im.save(out)
        print('escrito', out)


if __name__ == '__main__':
    main()
