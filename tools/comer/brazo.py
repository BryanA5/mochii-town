"""Poses de comer: copia la pose base y solo redibuja un brazo, subiendo la mano a la boca.
Por defecto el brazo derecho de la imagen (azul/cian en el mapa de partes: la mano izquierda del
personaje, plantillas.py). Con --izq, el brazo grande de la izquierda (plantillas_izq.py).

python3 brazo.py <dir assets/sprites> [--izq]
Escribe cuerpo/<pose>.png y cuerpo/partes/<pose>.png para:
  comer-1/2 (de parado), sentarse-comer-1/2 (de sentarse-3), acostarse-comer-1/2 (de acostarse-2)
En el mapa de partes el antebrazo va en azul oscuro (#000080) o verde oscuro (#006400) para que el
juego sepa dónde está el codo aunque la mano esté arriba. Imprime el centro de la mano de cada pose.
"""
import json, sys, os
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import plantillas, plantillas_izq

BODY = {'o': (0x64, 0x43, 0x5d), 'b': (0xff, 0xe6, 0xdf), 's': (0xec, 0xd2, 0xcf), 'd': (0xd8, 0xb8, 0xbb)}
PART = {'T': (255, 0, 0), 'g': (0, 200, 0), 'f': (0, 100, 0), 'A': (0, 0, 255), 'y': (255, 255, 0),
        'H': (0, 255, 255), 'L': (255, 0, 255), 'F': (0, 0, 128)}
INV = {v: k for k, v in PART.items()}
# desplazamiento del hombro respecto a parado
SHIFT = {'parado': (0, 0), 'sentarse-3': (-2, 13), 'acostarse-2': (-2, 14)}
OUT = {'parado': 'comer', 'sentarse-3': 'sentarse-comer', 'acostarse-2': 'acostarse-comer'}
N4 = ((1, 0), (-1, 0), (0, 1), (0, -1))


def build_izq(sprites, base, step, comer=plantillas_izq.COMER):
    im = Image.open(os.path.join(sprites, 'cuerpo', base + '.png')).convert('RGBA')
    pm = Image.open(os.path.join(sprites, 'cuerpo', 'partes', base + '.png')).convert('RGBA')
    pix = [[im.getpixel((x, y)) for x in range(80)] for y in range(80)]
    key = {v: k for k, v in BODY.items()}
    ch = [[(key.get(pix[y][x][:3], '?') if pix[y][x][3] else '.') for x in range(80)] for y in range(80)]
    parts = [[(INV.get(pm.getpixel((x, y))[:3], '.') if pm.getpixel((x, y))[3] else '.') for x in range(80)]
             for y in range(80)]
    inside = lambda x, y: 0 <= x < 80 and 0 <= y < 80

    def put(x, y, c, p):
        ch[y][x] = c; parts[y][x] = p
        pix[y][x] = (0, 0, 0, 0) if c == '.' else BODY[c] + (255,)

    # 1) borrar el brazo y la mano viejos; la raya que separa el brazo del torso se queda (es el
    #    borde del pecho)
    for y in range(80):
        for x in range(80):
            if parts[y][x] in 'gfy':  # brazo grande
                r = parts[y][x + 1] if x < 79 else '.'
                if ch[y][x] == 'o' and r in 'TL' and ch[y][x + 1] not in '.o':
                    parts[y][x] = r
                else:
                    put(x, y, '.', '.')
    # lo que quedó al aire -> contorno
    for y in range(80):
        for x in range(80):
            if ch[y][x] not in '.o' and parts[y][x] in 'TL':
                if any(inside(x + dx, y + dy) and ch[y + dy][x + dx] == '.' for dx, dy in N4):
                    put(x, y, 'o', parts[y][x])
    # 2) las piezas nuevas
    dx0, dy0 = SHIFT[base]
    hand = []
    for name, sp in comer[step]:
        fill = {(x + dx0, y + dy0) for y, (a, b) in sp.items() for x in range(a, b + 1)}
        p = 'y' if name == 'mano' else 'f' if name == 'antebrazo' else 'g'
        ring = {(x + ddx, y + ddy) for x, y in fill for ddx, ddy in N4} - fill
        ybot = max(yy for _, yy in fill)
        for x, y in ring:
            # el contorno del antebrazo no corta el brazo en el codo (abajo)
            if name == 'antebrazo' and parts[y][x] == 'g' and ch[y][x] != 'o' and y >= ybot - 1:
                continue
            put(x, y, 'o', p)
        ys = sorted({y for _, y in fill})
        for x, y in fill:
            row = [xx for xx, yy in fill if yy == y]
            if name == 'mano':
                c = 's' if (x == max(row) and y >= ys[1]) or (y == ys[-1] and x > min(row)) else 'b'
                hand.append((x, y))
            elif name == 'antebrazo':
                c = 's' if x == max(row) and len(row) > 2 else 'b'
            else:
                c = 's'
            put(x, y, c, p)
    hx = sum(x for x, _ in hand) / len(hand) + 0.5
    hy = sum(y for _, y in hand) / len(hand) + 0.5
    return pix, parts, (hx, hy)


def load_base(sprites, base):
    im = Image.open(os.path.join(sprites, 'cuerpo', base + '.png')).convert('RGBA')
    pm = Image.open(os.path.join(sprites, 'cuerpo', 'partes', base + '.png')).convert('RGBA')
    pix = [[im.getpixel((x, y)) for x in range(80)] for y in range(80)]
    key = {v: k for k, v in BODY.items()}
    ch = [[(key.get(pix[y][x][:3], '?') if pix[y][x][3] else '.') for x in range(80)] for y in range(80)]
    parts = [[(INV.get(pm.getpixel((x, y))[:3], '.') if pm.getpixel((x, y))[3] else '.') for x in range(80)]
             for y in range(80)]
    return pix, ch, parts


def build(sprites, base, step):
    """Brazo derecho de la imagen (azul/cian)."""
    pix, ch, parts = load_base(sprites, base)

    def put(x, y, c, p):
        ch[y][x] = c; parts[y][x] = p
        pix[y][x] = (0, 0, 0, 0) if c == '.' else BODY[c] + (255,)

    # 1) borrar el brazo y la mano viejos; la raya que los separa del torso se queda (borde del pecho)
    for y in range(80):
        for x in range(80):
            if parts[y][x] in 'AHF':
                l = parts[y][x - 1]
                if ch[y][x] == 'o' and l in 'TL' and ch[y][x - 1] not in '.o':
                    parts[y][x] = l
                else:
                    put(x, y, '.', '.')
    for y in range(80):
        for x in range(80):
            if ch[y][x] not in '.o' and parts[y][x] in 'TL':
                if any(0 <= x + dx < 80 and 0 <= y + dy < 80 and ch[y + dy][x + dx] == '.' for dx, dy in N4):
                    put(x, y, 'o', parts[y][x])
    # 2) el brazo nuevo, tal cual la plantilla
    dx0, dy0 = SHIFT[base]
    x0, y0, rows, mask = plantillas.COMER[step]
    hand = []
    for j, row in enumerate(rows):
        for i, c in enumerate(row):
            if c == '.':
                continue
            x, y = x0 + i + dx0, y0 + j + dy0
            if c.isupper():
                put(x, y, c.lower(), 'H')
                if c in 'BS':
                    hand.append((x, y))
            else:
                put(x, y, c, 'F' if mask[j][i] == 'f' else 'A')
    hx = sum(x for x, _ in hand) / len(hand) + 0.5
    hy = sum(y for _, y in hand) / len(hand) + 0.5
    return pix, parts, (hx, hy)


def save(pix, parts, body_path, parts_path):
    a = Image.new('RGBA', (80, 80)); b = Image.new('RGBA', (80, 80))
    for y in range(80):
        for x in range(80):
            if pix[y][x][3]:
                a.putpixel((x, y), pix[y][x])
                if parts[y][x] != '.':
                    b.putpixel((x, y), PART[parts[y][x]] + (255,))
    a.save(body_path); b.save(parts_path)


if __name__ == '__main__':
    sprites = sys.argv[1]
    fn = build_izq if '--izq' in sys.argv else build
    out = {}
    for base, name in OUT.items():
        for step in (1, 2):
            pix, parts, hand = fn(sprites, base, step)
            save(pix, parts, os.path.join(sprites, 'cuerpo', f'{name}-{step}.png'),
                 os.path.join(sprites, 'cuerpo', 'partes', f'{name}-{step}.png'))
            out[f'{name}-{step}'] = hand
    print(json.dumps(out))
