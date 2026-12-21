"""Poses de tocar la guitarra: se redibujan LOS DOS brazos (el resto del cuerpo queda igual que la base).

python tools/comer/tocar.py assets/sprites
Escribe cuerpo/<pose>.png y cuerpo/partes/<pose>.png para tocar-1/2 (de parado), sentarse-tocar-1/2
(de sentarse-3) y acostarse-tocar-1/2 (de acostarse-2), y la guitarra de cada una en guitarra/<pose>.png
(se dibuja encima del torso y su ropa, con hueco donde van los brazos: los brazos quedan delante).
  brazo grande (izquierda de la imagen): rasguea sobre la boca de la guitarra; -1 arriba, -2 abajo.
  brazo chico (derecha de la imagen): estirado hasta el mastil, la mano lo agarra.
Cada pieza es fila -> (x desde, x hasta) del RELLENO (coordenadas de parado); el contorno se pone solo.
"""
import json, math, os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from brazo import BODY, PART, SHIFT, N4, load_base, save

BRAZO_GRANDE = {   # partes g (brazo), f (antebrazo), y (mano)
    1: [('g', {42: (34, 38), 43: (33, 38), 44: (33, 38), 45: (33, 38), 46: (33, 38), 47: (34, 38)}),
        ('f', {48: (35, 39), 49: (36, 40), 50: (37, 41)}),
        ('y', {49: (41, 43), 50: (41, 44), 51: (41, 43)})],
    2: [('g', {42: (34, 38), 43: (33, 38), 44: (33, 38), 45: (33, 38), 46: (33, 38), 47: (34, 38)}),
        ('f', {48: (35, 39), 49: (35, 39), 50: (36, 40), 51: (37, 41)}),
        ('y', {52: (40, 43), 53: (40, 43), 54: (41, 43)})],
}
BRAZO_CHICO = {    # partes A (brazo), F (antebrazo), H (mano): sube hasta agarrar el mastil por abajo
    1: [('A', {42: (44, 47), 43: (45, 48), 44: (46, 49)}),
        ('F', {40: (51, 52), 41: (50, 52), 42: (49, 51), 43: (49, 50)}),
        ('H', {37: (53, 55), 38: (52, 55), 39: (52, 55), 40: (53, 54)})],
    2: [('A', {42: (44, 47), 43: (45, 48), 44: (46, 49)}),
        ('F', {41: (51, 52), 42: (50, 52), 43: (49, 51)}),
        ('H', {38: (53, 55), 39: (52, 55), 40: (52, 55), 41: (53, 54)})],
}
OUT = {'parado': 'tocar', 'sentarse-3': 'sentarse-tocar', 'acostarse-2': 'acostarse-tocar'}
HAND = {'y', 'H'}


def build(sprites, base, step):
    pix, ch, parts = load_base(sprites, base)

    def put(x, y, c, p):
        ch[y][x] = c; parts[y][x] = p
        pix[y][x] = (0, 0, 0, 0) if c == '.' else BODY[c] + (255,)

    # 1) borrar los dos brazos (la raya contra el torso queda: es el borde del pecho)
    for y in range(80):
        for x in range(80):
            if parts[y][x] in 'AHFgfy':
                side = parts[y][x - 1] if parts[y][x] in 'AHF' else parts[y][x + 1]
                nb = ch[y][x - 1] if parts[y][x] in 'AHF' else ch[y][x + 1]
                if ch[y][x] == 'o' and side in 'TL' and nb not in '.o':
                    parts[y][x] = side
                else:
                    put(x, y, '.', '.')
    for y in range(80):
        for x in range(80):
            if ch[y][x] not in '.o' and parts[y][x] in 'TL':
                if any(0 <= x + dx < 80 and 0 <= y + dy < 80 and ch[y + dy][x + dx] == '.' for dx, dy in N4):
                    put(x, y, 'o', parts[y][x])
    # 2) los brazos nuevos: primero el chico (atras), luego el grande (adelante)
    dx0, dy0 = SHIFT[base]
    hands = {}
    for arm in (BRAZO_CHICO[step], BRAZO_GRANDE[step]):
        upper = arm[0][0]
        for p, sp in arm:
            fill = {(x + dx0, y + dy0) for y, (a, b) in sp.items() for x in range(a, b + 1)}
            ring = {(x + a, y + b) for x, y in fill for a, b in N4} - fill
            for x, y in ring:
                if p != upper and parts[y][x] in (upper, 'f', 'F') and ch[y][x] != 'o':
                    continue           # sin raya en el codo ni en la muneca
                put(x, y, 'o', p)
            ys = sorted({yy for _, yy in fill})
            for x, y in fill:
                row = [xx for xx, yy in fill if yy == y]
                if p in HAND:
                    c = 's' if x == max(row) or y == ys[-1] else 'b'
                    hands.setdefault(p, []).append((x, y))
                else:
                    c = 's' if y == max(yy for xx, yy in fill if xx == x) and len(ys) > 1 else 'b'
                put(x, y, c, p)
    centro = {k: (sum(x for x, _ in v) / len(v) + 0.5, sum(y for _, y in v) / len(v) + 0.5) for k, v in hands.items()}
    return pix, parts, centro


# ---------------------------------------------------------------- la guitarra
WOOD = {'c0': (246, 196, 110), 'c1': (228, 160, 74), 'c2': (196, 122, 56), 'c3': (150, 84, 48), 'c4': (98, 52, 42),
        'n0': (122, 74, 58), 'n1': (88, 50, 46), 'n2': (58, 32, 40), 'h0': (40, 26, 36),
        'm0': (232, 232, 240), 'm1': (164, 166, 186), 'k': (70, 40, 40)}
# eje: del centro del cuerpo hacia el clavijero (coordenadas de parado)
C_BODY = (39.5, 53.0)
TIP = (59.5, 29.0)


def guitarra(dx0, dy0, mask_arms):
    """dibuja la guitarra en 80x80 (sin los pixeles de los brazos, que van delante)"""
    S = 4                                     # se dibuja en grande y se reduce por moda: bordes limpios
    W = 80 * S
    ys, xs = np.mgrid[0:W, 0:W] / S + 0.5 / S
    cx, cy = C_BODY[0] + dx0, C_BODY[1] + dy0
    tx, ty = TIP[0] + dx0, TIP[1] + dy0
    L = math.hypot(tx - cx, ty - cy)
    ux, uy = (tx - cx) / L, (ty - cy) / L     # a lo largo del mastil
    vx, vy = -uy, ux                          # a lo ancho
    u = (xs - cx) * ux + (ys - cy) * uy
    v = (xs - cx) * vx + (ys - cy) * vy
    key = np.full((W, W), '', object)
    lower = (u / 6.2) ** 2 + (v / 7.4) ** 2 <= 1          # caja grande
    upper = ((u - 7.5) / 4.6) ** 2 + (v / 5.6) ** 2 <= 1  # caja chica
    waist = (u > 0) & (u < 7.5) & (np.abs(v) < 5.2)
    body = lower | upper | waist
    key[body] = 'c1'
    key[body & (v < -3.0)] = 'c0'                          # luz arriba (lado de la luz)
    key[body & (v > 4.2)] = 'c2'
    edge = body & ~(((u / 5.4) ** 2 + (v / 6.6) ** 2 <= 1) | (((u - 7.5) / 3.8) ** 2 + (v / 4.8) ** 2 <= 1) | ((u > 0) & (u < 7.5) & (np.abs(v) < 4.4)))
    key[edge] = 'c3'
    hole = ((u - 4.0) ** 2 + v ** 2) <= 2.1 ** 2
    key[hole] = 'h0'
    key[(((u - 4.0) ** 2 + v ** 2) <= 2.9 ** 2) & ~hole & body] = 'c2'
    bridge = (np.abs(u + 2.6) < 0.7) & (np.abs(v) < 2.6)
    key[bridge] = 'k'
    neck = (u >= 11.0) & (u <= L - 3.5) & (np.abs(v) <= 1.25)
    key[neck] = 'n0'
    key[neck & (v > 0.4)] = 'n1'
    head = (u > L - 3.8) & (u <= L + 1.2) & (np.abs(v) <= 1.9)
    key[head] = 'c3'
    key[head & (v < -0.5)] = 'c2'
    for pu in (L - 2.6, L - 0.6):                          # clavijas
        for pv in (-2.4, 2.4):
            key[((u - pu) ** 2 + (v - pv) ** 2) <= 0.7 ** 2] = 'm0'
    strings = (u > -2.6) & (u < 11.0) & (np.abs(v) < 0.9) & ((np.abs(v - 0.45) < 0.12) | (np.abs(v + 0.45) < 0.12))
    key[strings & ~hole] = 'm1'
    key[strings & hole] = 'm1'
    # reducir: color mas frecuente de cada bloque (solo si el bloque esta mas de la mitad pintado)
    out = {}
    for y in range(80):
        for x in range(80):
            blk = key[y * S:(y + 1) * S, x * S:(x + 1) * S].ravel()
            blk = [b for b in blk if b]
            if len(blk) * 2 < S * S:
                continue
            vals, cnt = np.unique(blk, return_counts=True)
            # las cuerdas y trastes son finos: ganan si aparecen
            if 'm1' in vals and dict(zip(vals, cnt))['m1'] >= 3:
                out[(x, y)] = 'm1'
            else:
                out[(x, y)] = vals[np.argmax(cnt)]
    # contorno de color (sel-out): marron oscuro alrededor
    ring = {(x + a, y + b) for (x, y) in out for a, b in N4} - set(out)
    img = Image.new('RGBA', (80, 80))
    for (x, y), k in out.items():
        img.putpixel((x, y), WOOD[k] + (255,))
    for (x, y) in ring:
        if 0 <= x < 80 and 0 <= y < 80:
            inner = [out[(x - a, y - b)] for a, b in N4 if (x - a, y - b) in out]
            img.putpixel((x, y), WOOD['n2'] + (255,) if all(k.startswith(('n', 'm', 'h')) for k in inner) else WOOD['c4'] + (255,))
    # hueco de los brazos (los brazos van delante de la guitarra)
    for (x, y) in mask_arms:
        img.putpixel((x, y), (0, 0, 0, 0))
    return img


if __name__ == '__main__':
    sprites = sys.argv[1]
    os.makedirs(os.path.join(sprites, 'guitarra'), exist_ok=True)
    out = {}
    for base, name in OUT.items():
        for step in (1, 2):
            pix, parts, hands = build(sprites, base, step)
            save(pix, parts, os.path.join(sprites, 'cuerpo', f'{name}-{step}.png'),
                 os.path.join(sprites, 'cuerpo', 'partes', f'{name}-{step}.png'))
            arms = {(x, y) for y in range(80) for x in range(80) if parts[y][x] in 'AHFgfy'}
            dx0, dy0 = SHIFT[base]
            guitarra(dx0, dy0, arms).save(os.path.join(sprites, 'guitarra', f'{name}-{step}.png'))
            out[f'{name}-{step}'] = hands
    print(json.dumps(out))
