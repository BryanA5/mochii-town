"""Poses de lanzar la bola de nieve: solo cambia el brazo de la derecha de la imagen (el que lleva la
comida / la bola), como las poses de comer.

python tools/comer/lanzar.py assets/sprites
Escribe cuerpo/<pose>.png y cuerpo/partes/<pose>.png para lanzar-1/2 (de parado),
sentarse-lanzar-1/2 (de sentarse-3) y acostarse-lanzar-1/2 (de acostarse-2), e imprime el centro de
la mano de cada una. Las prendas de torso salen después con ropa_comer.py (ya conoce estas poses).

  -1: el brazo atrás y arriba, la mano junto a la cabeza (cargando el tiro)
  -2: el brazo estirado hacia adelante (soltando la bola)
Cada pieza es fila -> (x desde, x hasta) del RELLENO (coordenadas de parado); el contorno se pone solo.
"""
import json, os, sys
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from brazo import BODY, PART, SHIFT, N4, load_base, save

LANZAR = {
    1: [
        ('brazo', {42: (45, 47), 41: (46, 49), 40: (48, 51), 39: (50, 52)}),
        ('antebrazo', {39: (51, 53), 38: (52, 54), 37: (52, 54), 36: (53, 55), 35: (53, 55)}),
        ('mano', {31: (54, 56), 32: (53, 56), 33: (53, 56), 34: (54, 56)}),
    ],
    2: [
        ('brazo', {42: (45, 48), 43: (46, 50), 44: (47, 51)}),
        ('antebrazo', {43: (50, 53), 44: (50, 54), 45: (52, 54)}),
        ('mano', {42: (55, 57), 43: (55, 58), 44: (55, 58), 45: (55, 57)}),
    ],
}
OUT = {'parado': 'lanzar', 'sentarse-3': 'sentarse-lanzar', 'acostarse-2': 'acostarse-lanzar'}


def build(sprites, base, step):
    pix, ch, parts = load_base(sprites, base)

    def put(x, y, c, p):
        ch[y][x] = c; parts[y][x] = p
        pix[y][x] = (0, 0, 0, 0) if c == '.' else BODY[c] + (255,)

    # 1) borrar el brazo y la mano de antes (la raya contra el torso queda: es el borde del pecho)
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
    # 2) brazo, antebrazo y mano, cada uno con su contorno
    dx0, dy0 = SHIFT[base]
    hand = []
    for name, sp in LANZAR[step]:
        fill = {(x + dx0, y + dy0) for y, (a, b) in sp.items() for x in range(a, b + 1)}
        p = 'H' if name == 'mano' else 'F' if name == 'antebrazo' else 'A'
        ring = {(x + a, y + b) for x, y in fill for a, b in N4} - fill
        for x, y in ring:
            if name == 'antebrazo' and parts[y][x] == 'A' and ch[y][x] != 'o':
                continue           # sin raya en el codo
            put(x, y, 'o', p)
        for x, y in fill:
            row = [xx for xx, yy in fill if yy == y]
            ys = sorted({yy for _, yy in fill})
            if name == 'mano':
                c = 's' if x == max(row) or y == ys[-1] else 'b'
                hand.append((x, y))
            else:
                c = 's' if y == max(yy for xx, yy in fill if xx == x) and len(ys) > 1 else 'b'
            put(x, y, c, p)
    hx = sum(x for x, _ in hand) / len(hand) + 0.5
    hy = sum(y for _, y in hand) / len(hand) + 0.5
    return pix, parts, (hx, hy)


if __name__ == '__main__':
    sprites = sys.argv[1]
    out = {}
    for base, name in OUT.items():
        for step in (1, 2):
            pix, parts, hand = build(sprites, base, step)
            save(pix, parts, os.path.join(sprites, 'cuerpo', f'{name}-{step}.png'),
                 os.path.join(sprites, 'cuerpo', 'partes', f'{name}-{step}.png'))
            out[f'{name}-{step}'] = hand
    print(json.dumps(out))
