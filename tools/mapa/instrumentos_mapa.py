"""Objetos de mapa de los instrumentos nuevos (flauta y piano chico) y sus sombras.
python tools/mapa/instrumentos_mapa.py assets/mapa/objetos"""
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from arte3 import Art, shadow


def flauta():
    a = Art(34, 10)
    top = np.zeros((10, 34), bool); bot = np.zeros((10, 34), bool)
    for x in range(2, 32):
        y = int(round(6.4 - (x - 2) * 3.0 / 29))
        top[y, x] = True; bot[y + 1, x] = True
    a.fill(top, 'metal', 1); a.fill(bot, 'metal', 3)
    for x in (3, 4, 5):                                                                 # brillo
        a.setl(top & (a.xs == x), 0)
    for x in (9, 12, 15, 17, 20, 22):                                                   # llaves
        a.setl(top & (a.xs == x), 4)
    a.setl((top | bot) & ((a.xs == 25) | (a.xs == 31)), 2)                              # uniones
    a.fill(a.pix([(27, 2), (28, 2)]), 'metal', 2); a.setl(a.pix([(28, 2)]), 4)          # placa de la boca
    return a.img(out_mat='hierro')


def piano():
    a = Art(36, 26)
    # patas en X
    for p in ([(6, 25), (28, 14)], [(29, 25), (7, 14)]):
        a.fill(a.line(p, 2), 'hierro', 2)
    a.fill(a.rect(17, 18, 19, 21), 'hierro', 3)
    # caja: cara de arriba (teclas) y frente
    top = a.rrect(1, 3, 35, 11, 1)
    a.fill(top, 'rojo', 1)
    a.fill(a.rect(2, 3, 34, 5), 'rojo', 1); a.setl(a.rect(2, 3, 34, 4), 0)
    keys = a.rect(3, 5, 33, 10)
    a.fill(keys, 'blanco', 1)
    for x in range(4, 33, 2):
        a.setl(keys & (a.xs == x) & (a.ys >= 6), 3)
    for i, x in enumerate(range(4, 33, 2)):
        if i % 7 not in (2, 6):
            a.fill(a.rect(x, 5, x + 1, 8), 'negro', 2)
    a.setl(a.edge(keys, 'b'), 2)
    fr = a.rect(1, 11, 35, 16)
    a.fill(fr, 'rojo', 2)
    a.setl(a.rect(1, 15, 35, 16), 3)
    a.setl(a.rect(1, 11, 35, 12), 1)
    for x in (4, 7):
        a.fill(a.rect(x, 13, x + 2, 15), 'oro', 1)
    for x in range(24, 33, 2):
        a.setl(a.rect(x, 13, x + 1, 14), 4)
    return a.img()


if __name__ == '__main__':
    out = sys.argv[1]
    for name, fn, sw in (('flauta', flauta, 28), ('piano', piano, 34)):
        im = fn(); im.save(os.path.join(out, name + '.png'))
        shadow(sw, 6).save(os.path.join(out, name + '-sombra.png'))
        print(name, im.size)
