"""Cuchillas de patín (solo el metal: soporte y hoja) bajo cada pie, para las poses de pie.

python tools/patines.py assets/sprites
Escribe assets/sprites/patines/<pose>.png (80x80, colores fijos, no se tiñen). En el hielo el juego
sube al personaje ALTO px y dibuja esto debajo del cuerpo, así la hoja queda apoyada en el suelo.
La punta curva va hacia la derecha (adonde mira el personaje); al voltear el frame se voltea igual.
"""
import os, sys
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ropa_piernas as RP

RP.FEET = {}
ALTO = 3
POSES = (['parado'] + ['caminar-%d' % i for i in range(1, 14)] +
         ['patinar-1', 'patinar-2', 'comer-1', 'comer-2', 'lanzar-1', 'lanzar-2'])
SOPORTE = (58, 62, 78)
HOJA = (214, 222, 236)
BRILLO = (240, 244, 250)
SOMBRA = (48, 52, 68)


def blades(cuerpo, pose):
    B, P = RP.body(cuerpo, pose), RP.parts(cuerpo, pose)
    R, L = RP.legs_of(B, P, pose, False)
    out = {}
    for reg, sk, ext in L:
        ymax = max(y for y, x in reg)
        sole = [x for y, x in reg if y == ymax]
        x0, x1 = min(sole), max(sole)
        if x1 - x0 < 3:                    # una pierna tapada casi entera: la suela se busca un poco más arriba
            sole = [x for y, x in reg if y >= ymax - 1]
            x0, x1 = min(sole), max(sole)
        y = ymax
        for x in (x0 + 1, x1 - 1):
            out[(x, y + 1)] = SOPORTE
        for x in range(x0 - 1, x1 + 2):
            out[(x, y + 2)] = HOJA
        out[(x0, y + 2)] = BRILLO
        out[(x0 + 1, y + 2)] = BRILLO
        out[(x1 + 2, y + 1)] = HOJA          # la punta curva hacia adelante
        for x in range(x0, x1 + 2):
            out[(x, y + 3)] = SOMBRA
    return out


def main():
    sprites = sys.argv[1]
    cuerpo = os.path.join(sprites, 'cuerpo')
    dst = os.path.join(sprites, 'patines')
    os.makedirs(dst, exist_ok=True)
    for pose in POSES:
        im = Image.new('RGBA', (80, 80))
        for (x, y), c in blades(cuerpo, pose).items():
            if 0 <= x < 80 and 0 <= y < 80:
                im.putpixel((x, y), c + (255,))
        im.save(os.path.join(dst, pose + '.png'))
    print(len(POSES), 'poses en', dst)


if __name__ == '__main__':
    main()
