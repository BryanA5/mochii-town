"""Accesorios de cuello, de cara y lentes, dibujados sobre parado.png (en grises: el juego los tiñe).

python tools/accesorios_diseno.py assets/sprites
Escribe ropa/cuello/*.png, ropa/cara/*.png y ropa/lentes/*.png (un PNG de 80x80 cada uno).
Caracteres: o contorno, W blanco, L gris muy claro, l gris claro, M gris medio, D gris oscuro,
K casi negro (lentes de sol), . vacío.
"""
import os, sys, math
from PIL import Image

COL = {'o': (60, 60, 60), 'W': (255, 255, 255), 'L': (232, 232, 232), 'l': (200, 200, 200),
       'M': (160, 160, 160), 'D': (112, 112, 112), 'K': (44, 44, 44)}


def grid(x0, y0, rows):
    return {(x0 + i, y0 + j): c for j, r in enumerate(rows) for i, c in enumerate(r) if c != '.'}


# ------------------------------------------------------------------ cuello (alrededor del cuello de parado)
BUFANDA = grid(33, 36, [
    "..oooooooooooo..",
    ".oWWLWWWLWWWLlo.",
    "oWWLlWWLlWWLlLlo",
    "oLWWLlWWLlWWLlMo",
    ".oolLWWLlWWLWLMo",
    "...ooooooooWWLlo",
    "..........oWLlMo",
    "..........oWWLlo",
    "..........oWLlMo",
    "..........oWWLlo",
    "..........oLlMlo",
    "..........oMoMoo",
])
COLLAR_ARGOLLA = grid(36, 37, [
    "..l.....l..",
    "...M...M...",
    "....l.l....",
    ".....M.....",
    "....oWo....",
    "...oW.Mo...",
    "...oL.Mo...",
    "....oMo....",
])
CORBATA = grid(39, 37, [
    ".ooo..",
    "oWWLo.",
    ".oLo..",
    ".oWLo.",
    ".oWLo.",
    "oWWLo.",
    "oWWLlo",
    "oWWLlo",
    "oWWlMo",
    ".oWlo.",
    "..oo..",
])
GARGANTILLA = grid(37, 36, [
    ".oDDDDDo",
    ".oDDDDDo",
    "...oWo..",
    "....o...",
])

# ------------------------------------------------------------------ cara
MASCARILLA = grid(29, 31, [
    "MM..................",
    ".MoooooooooooooooooM",
    "..oWWWWWWLWWWWWWLLo.",
    "...oWWWWWLWWWWWLLo..",
    ".....oWWWLWWWWLlo...",
    ".......oooooooooo...",
])
CORAZON = grid(48, 31, [
    "oo.oo",
    "oWoDo",
    ".oDo.",
    "..o..",
])
CHISPA = grid(44, 21, [
    "..o..",
    ".oWo.",
    "oWLWo",
    ".oWo.",
    "..o..",
])
CURITA = grid(29, 32, [
    ".oooooo",
    "oLlWlLo",
    ".oooooo",
])


# ------------------------------------------------------------------ lentes (ojos de parado: izq. x35-42, der. x46-52, filas 27-31)
def rect_frame(x0, y0, x1, y1, fill=None, glint=None):
    g = {}
    for x in range(x0, x1 + 1):
        g[(x, y0)] = 'o'
        g[(x, y1)] = 'o'
    for y in range(y0, y1 + 1):
        g[(x0, y)] = 'o'
        g[(x1, y)] = 'o'
    if fill:
        for x in range(x0 + 1, x1):
            for y in range(y0 + 1, y1):
                g[(x, y)] = fill
    for p in glint or ():
        g[p] = 'W'
    return g


def ring(cx, cy, r, fill=None):
    g = {}
    for y in range(int(cy - r - 1), int(cy + r + 2)):
        for x in range(int(cx - r - 1), int(cx + r + 2)):
            d = math.hypot(x - cx, y - cy)
            if r - 0.6 <= d <= r + 0.5:
                g[(x, y)] = 'o'
            elif fill and d < r - 0.6:
                g[(x, y)] = fill
    return g


def arm(y=28, x0=29, x1=34):
    return {(x, y): 'o' for x in range(x0, x1 + 1)}


def bridge(x0, x1, y=28):
    return {(x, y): 'o' for x in range(x0, x1 + 1)}


LENTES = {
    '1-lentes-rectangulares': {**arm(), **rect_frame(34, 27, 43, 31, glint=[(41, 28)]), **bridge(43, 45),
                               **rect_frame(45, 27, 53, 31, glint=[(51, 28)])},
    '2-lentes-redondos': {**arm(29, 29, 34), **ring(38.5, 29, 3.6), **bridge(42, 45, 28), **ring(49.2, 29, 3.6)},
    '3-lentes-de-sol': {**arm(), **rect_frame(34, 27, 43, 31, 'K', [(36, 28), (37, 29)]), **bridge(43, 45),
                        **rect_frame(45, 27, 53, 31, 'K', [(47, 28), (48, 29)])},
    '4-lentes-pixel': {**arm(28, 29, 34), **{(x, 28): 'o' for x in range(34, 54)},
                       **{(x, y): 'K' for x in range(34, 43) for y in (29, 30)}, **{(x, 31): 'K' for x in range(35, 42)},
                       **{(x, y): 'K' for x in range(45, 54) for y in (29, 30)}, **{(x, 31): 'K' for x in range(46, 53)},
                       **{p: 'W' for p in [(35, 29), (37, 29), (36, 30), (46, 29), (48, 29), (47, 30)]}},
    '5-monoculo': {**ring(49.2, 29, 3.6), (52, 31): 'o', (53, 32): 'M', (53, 33): 'l', (53, 34): 'M', (52, 35): 'l', (52, 36): 'M'},
}
CUELLO = {'1-bufanda': BUFANDA, '2-collar-argolla': COLLAR_ARGOLLA, '3-corbata': CORBATA, '4-gargantilla': GARGANTILLA}
CARA = {'1-mascarilla': MASCARILLA, '2-corazon': CORAZON, '3-chispa': CHISPA, '4-curita': CURITA}


def save(g, path):
    im = Image.new('RGBA', (80, 80))
    for (x, y), c in g.items():
        if 0 <= x < 80 and 0 <= y < 80:
            im.putpixel((x, y), COL[c] + (255,))
    im.save(path)


def main():
    sprites = sys.argv[1]
    # los lentes ahora salen de tools/accesorios/lentes.py (rediseñados); aquí ya no se escriben
    for folder, items in (('cuello', CUELLO), ('cara', CARA)):
        d = os.path.join(sprites, 'ropa', folder)
        os.makedirs(d, exist_ok=True)
        for name, g in items.items():
            save(g, os.path.join(d, name + '.png'))
            print(os.path.join(d, name + '.png'))


if __name__ == '__main__':
    main()
