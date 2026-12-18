"""Diseño de las medias y el calzado sobre parado.png (en grises, el juego los tiñe).

python tools/pies_diseno.py assets/sprites      escribe ropa/medias/*/parado.png y ropa/calzado/*/parado.png
Luego `python tools/ropa_pies.py <carpeta> --todo` pasa cada uno a todas las poses.

Cada prenda se describe por filas sobre la pierna de parado: desde qué fila empieza, si es suelta
(sobresale 1 px hacia afuera) y el color de cada fila (con detalles: cordones, rayas, pliegues...).
"""
import os, sys
from PIL import Image

OL = (60, 60, 60)
W, L1, L2, M, D = (255, 255, 255), (232, 232, 232), (200, 200, 200), (160, 160, 160), (112, 112, 112)
SOLE = 73


def legs_spans(cuerpo):
    """Por fila, el tramo [x0, x1] (con contorno) de cada pierna en parado."""
    im = Image.open(os.path.join(cuerpo, 'parado.png')).convert('RGBA')
    pm = Image.open(os.path.join(cuerpo, 'partes', 'parado.png')).convert('RGBA')
    spans = {}
    for y in range(55, SOLE + 1):
        xs = [x for x in range(80) if im.getpixel((x, y))[3] and (pm.getpixel((x, y))[:3] == (255, 0, 255) or y == SOLE)]
        if not xs:
            continue
        left = [x for x in xs if x <= 40]
        right = [x for x in xs if x >= 41]
        spans[y] = [(min(left), max(left)) if left else None, (min(right), max(right)) if right else None]
    return spans


def build(spans, top, row, suelta=0, abierta_hasta=None):
    """row(y, i, x, x0, x1) -> color del relleno. i: 0 pierna izquierda, 1 derecha."""
    G = {}
    for y in range(top, SOLE + 1):
        for i, sp in enumerate(spans.get(y, [])):
            if sp is None:
                continue
            x0, x1 = sp
            if suelta and y < SOLE:
                if i == 0:
                    x0 -= suelta
                else:
                    x1 += suelta
            for x in range(x0, x1 + 1):
                edge = x in (x0, x1) or y in (top, SOLE)
                c = OL if edge else row(y, i, x, x0, x1)
                if c is not None:
                    G[(y, x)] = c
    return G


def mid(x0, x1):
    return (x0 + x1) // 2


# ------------------------------------------------------------------ calzado
def zapatillas(y, i, x, x0, x1):
    m = mid(x0, x1)
    if y == 68:
        return {m - 1: L2, m: M, m + 1: L2}.get(x, W)
    if y == 69:
        return {m - 1: L2, m: M, m + 1: L2}.get(x, W if x < x1 - 1 else L1)
    if y == 72:
        return M if x > x0 + 1 else L2
    return L1 if x == x1 - 1 else W


def cana_alta(y, i, x, x0, x1):
    m = mid(x0, x1)
    if 64 <= y <= 69 and x in (m, m + 1):
        return M if (y + x) % 2 else L2           # cordones cruzados
    if y == 66 and (x == x0 + 1 if i == 0 else x == x1 - 1):
        return M                                  # el círculo del costado
    if y == 71:
        return L2
    if y == 72:
        return M
    return L1 if x == x1 - 1 else W


def rayas(y, i, x, x0, x1):
    if y == 68:
        return D
    if y == 70:
        return D if (x < mid(x0, x1) if i == 0 else x > mid(x0, x1)) else W
    if y == 72:
        return L2
    return L1 if x == x1 - 1 else W


def planas(y, i, x, x0, x1):
    if y == 69:
        return L1 if (x == x0 + 1 if i == 0 else x == x1 - 1) else None   # el talón, del lado de afuera
    if y == 70:
        return OL                                                          # la abertura sobre el empeine
    if y == 71 and x in (mid(x0, x1), mid(x0, x1) + 1):
        return M                                                           # moñito
    return L1 if x == x1 - 1 else W


# ------------------------------------------------------------------ medias
def tobilleras(y, i, x, x0, x1):
    if y == 67:
        return L2 if x % 2 else L1                # puño acanalado
    if y == 72:
        return L1
    return L1 if x == x1 - 1 else W


def sueltas(y, i, x, x0, x1):
    if y in (62, 65, 68):
        return L2 if (x + y) % 3 else M           # pliegues
    if y in (63, 66):
        return W if (x + y) % 3 else L2
    return L1 if x == x1 - 1 else W


def largas(y, i, x, x0, x1):
    if y == 58:
        return L2
    if y in (61, 65, 68):
        return L2 if (x + y) % 3 else M
    if y in (62, 66):
        return W if (x + y) % 4 else L2
    return L1 if x == x1 - 1 else W


CALZADO = {
    '1-zapatillas': (67, zapatillas, 0),
    '2-zapatillas-cana-alta': (63, cana_alta, 0),
    '3-zapatillas-rayas': (66, rayas, 0),
    '4-balerinas': (70, planas, 0),
}
MEDIAS = {
    '1-tobilleras': (66, tobilleras, 0),
    '2-medias-sueltas': (61, sueltas, 1),
    '3-medias-largas': (57, largas, 1),
}


def main():
    sprites = sys.argv[1]
    spans = legs_spans(os.path.join(sprites, 'cuerpo'))
    for folder, items in (('calzado', CALZADO), ('medias', MEDIAS)):
        for name, (top, fn, suelta) in items.items():
            d = os.path.join(sprites, 'ropa', folder, name)
            os.makedirs(d, exist_ok=True)
            G = build(spans, top, fn, suelta)
            im = Image.new('RGBA', (80, 80))
            for (y, x), c in G.items():
                im.putpixel((x, y), c + (255,))
            im.save(os.path.join(d, 'parado.png'))
            if suelta:
                # ropa_pies.py: la media sobresale 1 px de la pierna en todas las poses
                with open(os.path.join(d, 'prenda.json'), 'w', encoding='utf-8') as f:
                    f.write('{"suelta": true}\n')
            print(d)


if __name__ == '__main__':
    main()
