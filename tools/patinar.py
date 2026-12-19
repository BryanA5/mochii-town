"""Poses de patinaje: parado con una pierna estirada hacia atrás y afuera (el empujón del patín).

python tools/patinar.py assets/sprites

Escribe:
  cuerpo/patinar-1.png  (+ partes)  empuja con la pierna de la derecha de la imagen
  cuerpo/patinar-2.png  (+ partes)  empuja con la pierna de la izquierda de la imagen
  ropa/torso/*/patinar-N.png        = la de parado (el torso no cambia)
  ropa/piernas/*/patinar-N.png      = la de parado con la pierna girada igual que el cuerpo
El deslizamiento (las dos piernas juntas) es parado. Las medias y el calzado salen de
tools/ropa_pies.py, que también conoce estas poses.

La pierna se gira como en RotSprite: se agranda 8 veces, se gira y se vuelve a achicar tomando el
color que más se repite, así no se deshace el pixel art. Luego se le arregla el contorno.
"""
import os, sys, shutil
from collections import Counter
from PIL import Image

HIP_Y = 57                      # desde esta fila es pierna (arriba están las caderas / el calzón)
POSES = {
    # pose: (pierna, pivote (cadera), ángulo en grados; + = el pie se va a la derecha)
    'patinar-1': ('der', (45.0, 56.5), 24),
    'patinar-2': ('izq', (37.5, 56.5), -22),
}
OUTLINE = (0x64, 0x43, 0x5d)
S = 8


def leg_mask(parts, side):
    """Píxeles de una pierna en parado (desde la cadera). La raya del medio (x=41) va en las dos."""
    out = set()
    for y in range(HIP_Y, 80):
        for x in range(80):
            p = parts.getpixel((x, y))
            if p[3] and p[:3] == (255, 0, 255):
                if (side == 'der' and x >= 41) or (side == 'izq' and x <= 41):
                    out.add((x, y))
    return out


def rotate_pixels(img, pix, pivot, ang):
    """Gira los píxeles `pix` de `img` alrededor de `pivot`. Devuelve {(x,y): rgba}."""
    src = Image.new('RGBA', (80, 80))
    for (x, y) in pix:
        src.putpixel((x, y), img.getpixel((x, y)))
    big = src.resize((80 * S, 80 * S), Image.NEAREST)
    big = big.rotate(ang, resample=Image.NEAREST, center=(pivot[0] * S + S / 2, pivot[1] * S + S / 2))
    out = {}
    px = big.load()
    for y in range(80):
        for x in range(80):
            cnt = Counter()
            filled = 0
            for yy in range(y * S, y * S + S):
                for xx in range(x * S, x * S + S):
                    c = px[xx, yy]
                    if c[3]:
                        filled += 1
                        cnt[c] += 1
            if filled * 2 >= S * S:
                out[(x, y)] = cnt.most_common(1)[0][0]
    return out


def make(sprites, name, side, pivot, ang):
    cu = os.path.join(sprites, 'cuerpo')
    body = Image.open(os.path.join(cu, 'parado.png')).convert('RGBA')
    parts = Image.open(os.path.join(cu, 'partes', 'parado.png')).convert('RGBA')
    leg = leg_mask(parts, side)
    keep_mid = {(x, y) for (x, y) in leg if x == 41}       # la raya del medio queda para la otra pierna
    rot_b = rotate_pixels(body, leg, pivot, ang)
    rot_p = rotate_pixels(parts, leg, pivot, ang)
    nb, npm = body.copy(), parts.copy()
    for p in leg - keep_mid:
        nb.putpixel(p, (0, 0, 0, 0))
        npm.putpixel(p, (0, 0, 0, 0))
    for p, c in rot_b.items():
        if p[1] < HIP_Y - 1:
            continue
        nb.putpixel(p, c)
        npm.putpixel(p, rot_p.get(p, (255, 0, 255, 255)))
    # huecos en la unión con la cadera: se rellenan con piel
    SKIN = (0xff, 0xe6, 0xdf, 255)
    pb = nb.load()
    for _ in range(2):
        for y in range(HIP_Y - 1, HIP_Y + 6):
            for x in range(1, 79):
                if not pb[x, y][3]:
                    n = sum(1 for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)) if pb[x + dx, y + dy][3])
                    if n >= 3:
                        nb.putpixel((x, y), SKIN)
                        npm.putpixel((x, y), (255, 0, 255, 255))
    # contorno: el borde de la pierna girada contra lo vacío es contorno; y lo que quedó de piel
    # suelta en la cadera (donde estaba la pierna) se cierra con contorno
    pb = nb.load()
    for y in range(HIP_Y - 1, 80):
        for x in range(80):
            if not pb[x, y][3]:
                continue
            edge = any(not (0 <= x + dx < 80 and 0 <= y + dy < 80) or not pb[x + dx, y + dy][3]
                       for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
            if edge and pb[x, y][:3] != OUTLINE:
                nb.putpixel((x, y), OUTLINE + (255,))
    # contorno doble (dos rayas juntas sin piel al lado): sobra una
    for _ in range(2):
        for y in range(HIP_Y, 80):
            for x in range(1, 79):
                if pb[x, y][3] and pb[x, y][:3] == OUTLINE:
                    nbs = [pb[x + dx, y + dy] for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))]
                    if not any(c[3] and c[:3] != OUTLINE for c in nbs):
                        nb.putpixel((x, y), (0, 0, 0, 0))
                        npm.putpixel((x, y), (0, 0, 0, 0))
    for y in range(HIP_Y - 1, 80):
        for x in range(80):
            if not pb[x, y][3]:
                continue
            edge = any(not (0 <= x + dx < 80 and 0 <= y + dy < 80) or not pb[x + dx, y + dy][3]
                       for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
            if edge and pb[x, y][:3] != OUTLINE:
                nb.putpixel((x, y), OUTLINE + (255,))
    # píxeles sueltos fuera
    for y in range(HIP_Y, 80):
        for x in range(1, 79):
            if pb[x, y][3] and sum(1 for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)) if pb[x + dx, y + dy][3]) <= 1:
                nb.putpixel((x, y), (0, 0, 0, 0))
                npm.putpixel((x, y), (0, 0, 0, 0))
    nb.save(os.path.join(cu, name + '.png'))
    npm.save(os.path.join(cu, 'partes', name + '.png'))
    return leg, keep_mid


def garment_leg(gpath, out, sprites, side, pivot, ang):
    """Prenda de piernas: lo que cubre la pierna que se mueve se gira igual que el cuerpo."""
    g = Image.open(gpath).convert('RGBA')
    parts = Image.open(os.path.join(sprites, 'cuerpo', 'partes', 'parado.png')).convert('RGBA')
    leg = leg_mask(parts, side)
    # la prenda sobre (o pegada a) esa pierna, bajo la cadera
    gp = {(x, y) for y in range(HIP_Y, 80) for x in range(80) if g.getpixel((x, y))[3]}
    mine = set()
    for (x, y) in gp:
        if (x, y) in leg or any((x + dx, y + dy) in leg for dx in (-2, -1, 0, 1, 2) for dy in (-1, 0, 1)):
            if (side == 'der' and x >= 41) or (side == 'izq' and x <= 41):
                mine.add((x, y))
    rot = rotate_pixels(g, mine, pivot, ang)
    ng = g.copy()
    for p in mine:
        if p[0] != 41:
            ng.putpixel(p, (0, 0, 0, 0))
    for p, c in rot.items():
        if p[1] >= HIP_Y - 1:
            ng.putpixel(p, c)
    ng.save(out)


def main():
    sprites = sys.argv[1]
    for name, (side, pivot, ang) in POSES.items():
        make(sprites, name, side, pivot, ang)
        for d in sorted(os.listdir(os.path.join(sprites, 'ropa', 'torso'))):
            src = os.path.join(sprites, 'ropa', 'torso', d, 'parado.png')
            if os.path.exists(src):
                shutil.copyfile(src, os.path.join(sprites, 'ropa', 'torso', d, name + '.png'))
        for d in sorted(os.listdir(os.path.join(sprites, 'ropa', 'piernas'))):
            src = os.path.join(sprites, 'ropa', 'piernas', d, 'parado.png')
            if os.path.exists(src):
                garment_leg(src, os.path.join(sprites, 'ropa', 'piernas', d, name + '.png'), sprites, side, pivot, ang)
        print(name)


if __name__ == '__main__':
    main()
