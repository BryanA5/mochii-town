"""Prendas de torso para las poses de tocar la guitarra (tocar.py): como ropa_comer.py, pero se rehacen
las DOS mangas (primero la del brazo chico, luego la del grande), conservando el dibujo del torso.

python3 tools/comer/ropa_tocar.py <dir assets/sprites> [--forzar]"""
import os, sys
from collections import Counter
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ropa_comer as rc
N4 = rc.N4
BASES = {'tocar': 'parado', 'sentarse-tocar': 'sentarse-3', 'acostarse-tocar': 'acostarse-2'}
CHICO = {(0, 0, 255): 'A', (0, 0, 128): 'A', (0, 255, 255): 'H'}
GRANDE = {(0, 200, 0): 'A', (0, 100, 0): 'A', (255, 255, 0): 'H'}


def make_arm(sprites, g, base, pose, arm):
    rc.ARM = arm
    bch, bpart = rc.body(sprites, base)
    nch, npart = rc.body(sprites, pose)
    # 1) la manga vieja: píxeles de la prenda sobre (o junto a) el brazo/mano viejos que ya no
    #    son brazo en la pose nueva
    old = {p for p in g if rc.nearest_part(p, bpart) in ('A', 'H')}
    sleeve_cols = Counter(g[p] for p in old)
    out = {p: c for p, c in g.items() if p not in old}
    # la prenda no tapa la mano nueva ni sobresale donde ya no hay cuerpo ni prenda vieja
    for p in list(out):
        if npart.get(p) == 'H':
            del out[p]
    # 2) grises de la manga: contorno = el más oscuro frecuente, relleno = el más frecuente
    allc = Counter(g.values())
    dark = min(allc, key=lambda c: rc.lum(c) - allc[c] * 0.01)
    # relleno con luz = el gris principal de la prenda; sombra = el de la manga vieja (el brazo
    # de atrás va en sombra) o el siguiente más oscuro
    top = max(n for c, n in allc.items() if c != dark)
    main = max((c for c in allc if c != dark and allc[c] >= 0.3 * top), key=rc.lum)
    darker = sorted([c for c in allc if c != dark and rc.lum(c) < rc.lum(main) - 4], key=lambda c: -rc.lum(c))
    sl = [c for c, n in sleeve_cols.most_common() if c != dark and rc.lum(c) < rc.lum(main) - 4 and n >= 3]
    shade = sl[0] if sl else (darker[0] if darker else main)
    rest = [c for c in darker if rc.lum(c) < rc.lum(shade) - 4]
    deep = rest[0] if rest else shade
    fill = main
    # 3) manga nueva: el brazo de comer (sin la mano). Holgada si la manga vieja era más ancha
    #    que el brazo
    arm_new = {p for p, v in npart.items() if v == 'A'}
    arm_old = {p for p, v in bpart.items() if v == 'A'}
    loose = len(old) > 1.35 * (len(arm_old) + sum(1 for p, v in bpart.items() if v == 'H'))
    sleeve = set(arm_new)
    if loose:
        grow = {(p[0] + dx, p[1] + dy) for p in arm_new for dx, dy in N4}
        sleeve |= {q for q in grow if npart.get(q) != 'H' and q not in nch}
    hand = {p for p, v in npart.items() if v == 'H'}
    ring = sleeve - arm_new
    for p in sleeve:
        c = nch.get(p, 'o')
        cuff = any((p[0] + dx, p[1] + dy) in hand for dx, dy in N4)
        if p in ring or cuff or (c == 'o' and not loose):
            col = dark
        else:
            # el juego ya oscurece la ropa según la sombra del cuerpo de abajo (s, d)
            col = fill
        out[p] = col
    # el contorno de la manga contra el torso de la prenda
    for p in list(out):
        if p in sleeve or out[p] == dark:
            continue
        if any(q in sleeve and out[q] != dark for q in ((p[0] + dx, p[1] + dy) for dx, dy in N4)):
            if nch.get(p) == 'o' or p not in nch:
                out[p] = dark
    # 4) un píxel de la prenda que quedó colgando sin cuerpo debajo ni vecinos, fuera
    for p in list(out):
        if p not in nch and sum((p[0] + dx, p[1] + dy) in out for dx, dy in N4) <= 1:
            del out[p]
    return out




def make(sprites, gdir, name, step):
    base = BASES[name]
    g = rc.rgba(os.path.join(gdir, base + '.png'))
    g = make_arm(sprites, g, base, f'{name}-{step}', CHICO)
    g = make_arm(sprites, g, base, f'{name}-{step}', GRANDE)
    im = Image.new('RGBA', (80, 80))
    for p, c in g.items():
        im.putpixel(p, c)
    return im


if __name__ == '__main__':
    sprites = sys.argv[1]
    force = '--forzar' in sys.argv
    root = os.path.join(sprites, 'ropa', 'torso')
    for d in sorted(x for x in os.listdir(root) if os.path.isdir(os.path.join(root, x))):
        for name in BASES:
            for step in (1, 2):
                dst = os.path.join(root, d, f'{name}-{step}.png')
                if os.path.exists(dst) and not force:
                    continue
                make(sprites, os.path.join(root, d), name, step).save(dst)
                print('escrita', os.path.relpath(dst, sprites))
