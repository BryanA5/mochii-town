"""Poses de saludar con la mano: solo cambia el brazo de la derecha de la imagen, como en lanzar.py.

python tools/comer/saludar.py assets/sprites
Escribe cuerpo/<pose>.png y cuerpo/partes/<pose>.png para saludar-1/2 (de parado), sentarse-saludar-1/2 (de sentarse-3)
y acostarse-saludar-1/2 (de acostarse-2). Las prendas de torso salen después con ropa_comer.py (ya conoce estas poses).

  -1: la mano arriba, junto a la cabeza      -2: la mano ladeada hacia afuera
Brazo y antebrazo: fila -> (x desde, x hasta) del relleno, en coordenadas de parado. La mano va dibujada: o contorno,
b piel, s sombra."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from brazo import BODY, SHIFT, N4, load_base, save

MANO = ['..o.o.o..',
        '.obobobo.',
        '.obobobo.',
        'oobbbbso.',
        'obbbbbso.',
        '.obbbsso.',
        '..obsso..']
BRAZO = {41: (45, 47), 42: (45, 50), 43: (46, 53), 44: (49, 54), 45: (52, 53)}
SALUDAR = {
    1: (BRAZO, {42: (52, 55), 41: (53, 55), 40: (53, 56), 39: (54, 56), 38: (54, 56), 37: (54, 56)}, (51, 30)),
    2: (BRAZO, {42: (52, 55), 41: (53, 56), 40: (54, 57), 39: (55, 58), 38: (56, 59), 37: (57, 60)}, (56, 31)),
}
OUT = {'parado': 'saludar', 'sentarse-3': 'sentarse-saludar', 'acostarse-2': 'acostarse-saludar'}


def build(sprites, base, step):
    pix, ch, parts = load_base(sprites, base)

    def put(x, y, c, p):
        if not (0 <= x < 80 and 0 <= y < 80): return
        ch[y][x] = c; parts[y][x] = p
        pix[y][x] = (0, 0, 0, 0) if c == '.' else BODY[c] + (255,)

    # el brazo de antes, fuera (la raya contra el torso queda: es el borde del pecho)
    for y in range(80):
        for x in range(80):
            if parts[y][x] in 'AHF':
                l = parts[y][x - 1]
                if ch[y][x] == 'o' and l in 'TL' and ch[y][x - 1] not in '.o': parts[y][x] = l
                else: put(x, y, '.', '.')
    for y in range(80):
        for x in range(80):
            if ch[y][x] not in '.o' and parts[y][x] in 'TL':
                if any(0 <= x + dx < 80 and 0 <= y + dy < 80 and ch[y + dy][x + dx] == '.' for dx, dy in N4): put(x, y, 'o', parts[y][x])
    dx0, dy0 = SHIFT[base]
    brazo, ante, (hx, hy) = SALUDAR[step]
    for p, sp in (('A', brazo), ('F', ante)):
        fill = {(x + dx0, y + dy0) for y, (a, b) in sp.items() for x in range(a, b + 1)}
        for x, y in {(x + a, y + b) for x, y in fill for a, b in N4} - fill:
            if parts[y][x] in 'AF' and ch[y][x] not in 'o.': continue        # sin raya en el codo
            if p == 'A' and parts[y][x] == 'T' and x < 45 + dx0: continue     # ni en el hombro
            put(x, y, 'o', p)
        for x, y in fill:
            row = [xx for xx, yy in fill if yy == y]; col = [yy for xx, yy in fill if xx == x]
            put(x, y, 's' if (y == max(col) if p == 'A' else x == max(row)) else 'b', p)
    for j, r in enumerate(MANO):
        for i, c in enumerate(r):
            if c != '.': put(hx + i + dx0, hy + j + dy0, c, 'H')
    return pix, parts


if __name__ == '__main__':
    sprites = sys.argv[1]
    for base, name in OUT.items():
        for step in (1, 2):
            pix, parts = build(sprites, base, step)
            save(pix, parts, os.path.join(sprites, 'cuerpo', f'{name}-{step}.png'), os.path.join(sprites, 'cuerpo', 'partes', f'{name}-{step}.png'))
    # de la cintura para abajo no cambia nada: sprites:import usa pantalones, medias y calzado de la pose base
