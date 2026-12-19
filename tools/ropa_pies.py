"""Medias y calzado: pasa el dibujo de parado.png a todas las poses (caminar, sentarse, acostarse, comer).

Uso:
    python tools/ropa_pies.py assets/sprites/ropa/calzado/5-mis-zapatos          # crea las poses que falten
    python tools/ropa_pies.py assets/sprites/ropa/calzado/5-mis-zapatos --todo   # las rehace todas
    (igual con assets/sprites/ropa/medias/...)

Necesita Pillow. Lee assets/sprites/cuerpo/<pose>.png, cuerpo/partes/<pose>.png y la prenda (parado.png).

Cómo funciona: cada pierna se mide desde la cintura hasta la punta del pie, siguiendo la pierna aunque
camine, se doble o esté estirada en el suelo. Cada píxel de la pose toma el color que tiene la prenda en
parado a la MISMA distancia de la planta del pie (en píxeles) y del mismo lado de la pierna. Así un
zapato mide lo mismo en todas las poses y una media llega siempre a la misma altura. Lo que en parado
sobresale de la pierna (medias sueltas, zapatos gruesos) también se pasa, pero nunca tapa otra parte del
cuerpo. La silueta de la prenda queda siempre con su contorno.
"""
import os, sys
from collections import Counter
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ropa_piernas as RP

RP.FEET = {}          # el largo de la pierna llega hasta la punta del pie
NB4 = RP.NB4
POSES = (['parado'] + ['caminar-%d' % i for i in range(1, 14)] +
         ['sentarse-1', 'sentarse-2', 'sentarse-3', 'acostarse-1', 'acostarse-2',
          'comer-1', 'comer-2', 'sentarse-comer-1', 'sentarse-comer-2', 'acostarse-comer-1', 'acostarse-comer-2',
          'patinar-1', 'patinar-2', 'lanzar-1', 'lanzar-2', 'sentarse-lanzar-1', 'sentarse-lanzar-2',
          'acostarse-lanzar-1', 'acostarse-lanzar-2'])


def lum(c):
    return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]


def legs(cuerpo, pose, together=False):
    B, P = RP.body(cuerpo, pose), RP.parts(cuerpo, pose)
    R, L = RP.legs_of(B, P, pose, together)
    return B, R, L


TUMBADO = {'acostarse-2', 'acostarse-comer-1', 'acostarse-comer-2', 'acostarse-lanzar-1', 'acostarse-lanzar-2'}   # piernas estiradas hacia la derecha


def design_rows(G):
    """La prenda en parado por fila y pierna: (fila de arriba, {(y, pierna): [colores de adentro]})."""
    OL = Counter(c for p, c in G.items() if any(q not in G for q in ((p[0] + a, p[1] + b) for a, b in NB4))).most_common(1)[0][0]
    top = min(y for y, x in G)
    rows = {}
    for (y, x), c in sorted(G.items()):
        leg = 0 if x <= 40 else 1
        rows.setdefault((y, leg), []).append((x, c))
    inner = {}
    for k, v in rows.items():
        cs = [c for x, c in v[1:-1]] if len(v) > 2 else []
        inner[k] = cs
    return OL, top, inner


def transfer(G, cuerpo, pose, suelta=False):
    """G: {(y,x): color} dibujado sobre parado -> lo mismo en `pose`.
    Cada píxel de la pierna se mide por su distancia (en píxeles, a lo largo de la pierna) a la planta
    del pie; toma el color de la fila de parado que está a esa misma distancia de la planta."""
    B, R, L = legs(cuerpo, pose)
    OL, top, inner = design_rows(G)
    SOLE_Y = max(y for y, x in G)
    flat = pose in TUMBADO
    out = {}
    for i, (reg, sk, ext) in enumerate(L):
        leg = min(i, 1)
        if flat:
            mx = max(x for y, x in reg)
            seeds = [p for p in reg if p[1] >= mx]
        else:
            my = max(y for y, x in reg)
            seeds = [p for p in reg if p[0] >= my]
        d = RP.geodesic(reg, seeds)
        for q, dq in d.items():
            y0 = SOLE_Y - dq
            if y0 < top:
                continue
            if B[q] == 'O' and not suelta:
                out[q] = OL
                continue
            if y0 == top or y0 == SOLE_Y:
                out[q] = OL
                continue
            cs = inner.get((y0, leg)) or inner.get((y0, 1 - leg))
            if not cs:
                continue
            # posición a lo ancho de la pierna (0 un borde, 1 el otro)
            if flat:
                col = [p[0] for p in reg if p[1] == q[1] and B[p] != 'O']
                v = (q[0] - min(col)) / max(1, max(col) - min(col)) if col else 0.5
            else:
                row = [p[1] for p in reg if p[0] == q[0] and B[p] != 'O']
                v = (q[1] - min(row)) / max(1, max(row) - min(row)) if row else 0.5
            v = min(1.0, max(0.0, v))
            out[q] = cs[round(v * (len(cs) - 1))]
    if suelta:
        # la media suelta sobresale 1 px alrededor (sin tapar otras partes del cuerpo) y ese borde es su contorno
        ring = set()
        for (y, x) in out:
            for a, b in NB4:
                n = (y + a, x + b)
                if n not in B and n not in out:
                    ring.add(n)
        for n in ring:
            out[n] = OL
    res = dict(out)
    for p, c in out.items():
        nbs = [(p[0] + a, p[1] + b) for a, b in NB4]
        if any(n not in B and n not in out for n in nbs):
            res[p] = OL
    for _ in range(2):
        drop = [p for p in res if sum((p[0] + a, p[1] + b) in res for a, b in NB4) <= 1]
        for p in drop:
            del res[p]
    return res


def pixels(path):
    im = Image.open(path).convert('RGBA')
    px = im.load()
    return {(y, x): px[x, y][:3] for y in range(im.height) for x in range(im.width) if px[x, y][3]}


def save(res, path):
    im = Image.new('RGBA', (80, 80))
    for (y, x), c in res.items():
        if 0 <= x < 80 and 0 <= y < 80:
            im.putpixel((x, y), c + (255,))
    im.save(path)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    if not args:
        print(__doc__)
        sys.exit(1)
    todo = '--todo' in sys.argv
    for gdir in args:
        cuerpo = os.path.join(os.path.abspath(os.path.join(gdir, '..', '..', '..')), 'cuerpo')
        G = pixels(os.path.join(gdir, 'parado.png'))
        cfg = {}
        if os.path.exists(os.path.join(gdir, 'prenda.json')):
            import json
            cfg = json.load(open(os.path.join(gdir, 'prenda.json'), encoding='utf-8'))
        for pose in POSES[1:]:
            dst = os.path.join(gdir, pose + '.png')
            if os.path.exists(dst) and not todo:
                continue
            save(transfer(G, cuerpo, pose, bool(cfg.get('suelta'))), dst)
        print('listo', gdir)


if __name__ == '__main__':
    main()
