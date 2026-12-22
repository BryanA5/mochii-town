"""Pose del jugador sentado en el trineo (cuerpo/acostarse-trineo.png) y su ropa.
Uso: python tools/trineos/pose.py assets/sprites

Sale de `acostarse-2`: el torso, los brazos y la cabeza quedan igual y las piernas bajan en diagonal 2:1 (cada 2 px a la
derecha, 1 px abajo), la misma inclinacion de la pista. Los mismos pixeles se corren igual en cada pantalon, media y
calzado, asi que toda la ropa (tambien la que agregues) queda adaptada: vuelve a correrlo si agregas prendas.
Todo sube SUBE px, para que los pies no se salgan del cuadro de 80x80."""
import os, sys
import numpy as np
from PIL import Image

SUBE = 15          # cuanto sube el cuadro entero
X0 = 42            # desde esta columna las piernas empiezan a bajar
BASE, POSE = 'acostarse-2', 'acostarse-trineo'
baja = lambda x: max(0, (x - X0 + 1) // 2)


def leer(p):
    return np.array(Image.open(p).convert('RGBA'))


def guardar(p, a):
    Image.fromarray(a).save(p)


def sube(a):
    out = np.zeros_like(a); out[:-SUBE] = a[SUBE:]
    return out


def corre(a, mask=None):
    """baja cada columna de la mascara `baja(x)` px; donde al bajar queda un hueco contra lo de arriba, estira la fila de arriba"""
    h, w = a.shape[:2]
    m = a[..., 3] > 0 if mask is None else mask
    out = np.where(m[..., None], 0, a) if mask is not None else np.zeros_like(a)
    for x in range(w):
        ys = np.nonzero(m[:, x])[0]
        d = baja(x)
        for y in ys:
            if 0 <= y + d < h:
                out[y + d, x] = a[y, x]
    return out


def main(root):
    c = os.path.join(root, 'cuerpo')
    body, parts = sube(leer(f'{c}/{BASE}.png')), sube(leer(f'{c}/partes/{BASE}.png'))
    legs = (parts[..., 0] == 255) & (parts[..., 1] == 0) & (parts[..., 2] == 255) & (parts[..., 3] > 0)
    # la pierna: lo magenta del mapa y su contorno
    legs &= body[..., 3] > 0
    ys, xs = np.mgrid[0:80, 0:80]
    legs &= xs >= 34
    b2, p2 = corre(body, legs), corre(parts, legs)
    # hueco entre la panza y el muslo que bajo (1 a 3 px): piel
    for x in range(X0, X0 + 8):
        for y in range(38, 78):
            if b2[y, x, 3] or not b2[y - 1, x, 3]:
                continue
            k = next((k for k in range(1, 4) if b2[min(79, y + k), x, 3]), 0)
            if k and y > 30:
                b2[y:y + k, x] = (0xff, 0xe6, 0xdf, 255); p2[y:y + k, x] = (255, 0, 255, 255)
    guardar(f'{c}/{POSE}.png', b2); guardar(f'{c}/partes/{POSE}.png', p2)
    n = 0
    for kind in ('torso', 'piernas', 'medias', 'calzado'):
        base = os.path.join(root, 'ropa', kind)
        for g in sorted(os.listdir(base)):
            f = os.path.join(base, g, BASE + '.png')
            if not os.path.exists(f):
                continue
            a = sube(leer(f))
            guardar(os.path.join(base, g, POSE + '.png'), a if kind == 'torso' else corre(a)); n += 1
    print(f'{POSE}: cuerpo, mapa de partes y {n} prendas')


if __name__ == '__main__':
    main(sys.argv[1])
