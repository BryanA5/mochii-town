"""Prendas de torso para las poses de comer.

La prenda dibujada de la pose base (parado / sentarse-3 / acostarse-2) se copia tal cual, se le
quita la manga del brazo que sube y se le dibuja una manga nueva siguiendo el brazo de comer
(con los mismos grises de la manga original). Así cada prenda conserva su dibujo en el torso.

python3 ropa_comer.py <dir assets/sprites> [carpeta de prenda ...]
Sin carpetas: todas las de ropa/torso/. No toca una pose que la prenda ya tenga dibujada a mano
salvo con --forzar.
"""
import os, sys
from collections import Counter
from PIL import Image

BASES = {'comer': 'parado', 'sentarse-comer': 'sentarse-3', 'acostarse-comer': 'acostarse-2',
         'lanzar': 'parado', 'sentarse-lanzar': 'sentarse-3', 'acostarse-lanzar': 'acostarse-2',
         'saludar': 'parado', 'sentarse-saludar': 'sentarse-3', 'acostarse-saludar': 'acostarse-2'}
BODY = {(0x64, 0x43, 0x5d): 'o', (0xff, 0xe6, 0xdf): 'b', (0xec, 0xd2, 0xcf): 's', (0xd8, 0xb8, 0xbb): 'd'}
ARM = {(0, 0, 255): 'A', (0, 0, 128): 'A', (0, 255, 255): 'H'}
N4 = ((1, 0), (-1, 0), (0, 1), (0, -1))
N8 = N4 + ((1, 1), (1, -1), (-1, 1), (-1, -1))


def rgba(path):
    im = Image.open(path).convert('RGBA')
    return {(x, y): im.getpixel((x, y)) for y in range(80) for x in range(80) if im.getpixel((x, y))[3]}


def body(sprites, pose):
    px = rgba(os.path.join(sprites, 'cuerpo', pose + '.png'))
    pm = rgba(os.path.join(sprites, 'cuerpo', 'partes', pose + '.png'))
    ch = {k: BODY.get(v[:3], 'b') for k, v in px.items()}
    part = {k: ARM.get(v[:3], 'X') for k, v in pm.items() if k in ch}
    return ch, part


def nearest_part(p, part, r=3):
    best, bd = None, 99
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            q = (p[0] + dx, p[1] + dy)
            if q in part and dx * dx + dy * dy < bd:
                best, bd = part[q], dx * dx + dy * dy
    return best


def lum(c):
    return c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11


def make(sprites, gdir, name, step):
    base = BASES[name]
    g = rgba(os.path.join(gdir, base + '.png'))
    bch, bpart = body(sprites, base)
    nch, npart = body(sprites, f'{name}-{step}')
    # 1) la manga vieja: píxeles de la prenda sobre (o junto a) el brazo/mano viejos que ya no
    #    son brazo en la pose nueva
    old = {p for p in g if nearest_part(p, bpart) in ('A', 'H')}
    sleeve_cols = Counter(g[p] for p in old)
    out = {p: c for p, c in g.items() if p not in old}
    # la prenda no tapa la mano nueva ni sobresale donde ya no hay cuerpo ni prenda vieja
    for p in list(out):
        if npart.get(p) == 'H':
            del out[p]
    # 2) grises de la manga: contorno = el más oscuro frecuente, relleno = el más frecuente
    allc = Counter(g.values())
    dark = min(allc, key=lambda c: lum(c) - allc[c] * 0.01)
    # relleno con luz = el gris principal de la prenda; sombra = el de la manga vieja (el brazo
    # de atrás va en sombra) o el siguiente más oscuro
    top = max(n for c, n in allc.items() if c != dark)
    main = max((c for c in allc if c != dark and allc[c] >= 0.3 * top), key=lum)
    darker = sorted([c for c in allc if c != dark and lum(c) < lum(main) - 4], key=lambda c: -lum(c))
    sl = [c for c, n in sleeve_cols.most_common() if c != dark and lum(c) < lum(main) - 4 and n >= 3]
    shade = sl[0] if sl else (darker[0] if darker else main)
    rest = [c for c in darker if lum(c) < lum(shade) - 4]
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
    im = Image.new('RGBA', (80, 80))
    for p, c in out.items():
        im.putpixel(p, c)
    return im


if __name__ == '__main__':
    sprites = sys.argv[1]
    force = '--forzar' in sys.argv
    root = os.path.join(sprites, 'ropa', 'torso')
    dirs = [a for a in sys.argv[2:] if not a.startswith('--')] or sorted(
        d for d in os.listdir(root) if os.path.isdir(os.path.join(root, d)))
    for d in dirs:
        gdir = os.path.join(root, d)
        for name in BASES:
            for step in (1, 2):
                dst = os.path.join(gdir, f'{name}-{step}.png')
                if os.path.exists(dst) and not force:
                    continue
                make(sprites, gdir, name, step).save(dst)
                print('escrita', os.path.relpath(dst, sprites))
