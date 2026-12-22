"""Pasa las referencias de Imagenes_referencia/ (capturas a escala 5 del modelo pelado sobre fondo verde) al juego:
peinados 11 a 18 (paleta de pelo), audifonos, orejas/cuernos y la boina. Las coletas y las colas ya no salen de
aqui: son dibujos propios (coletas.py y colas.py). Despues de correrlo, corre relleno_peinados.py.
python tools/accesorios/referencias.py            (escribe en assets/sprites/)"""
import sys, glob, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image
from extraer import extract, clean, to_hair, ROOT
R = os.path.join(ROOT, 'Imagenes_referencia') + os.sep
SP = os.path.join(ROOT, 'assets', 'sprites')
def hairs():
    fs=sorted(glob.glob(R+'Cabellos_referencia/*.png'))
    names=['11-despeinado-antena','12-largo-ondulado-antena','13-dos-monos','14-corto-puntas','15-largo-raya-al-lado','16-corto-de-lado','17-dos-colitas-bajas','18-mediano-de-lado']
    os.makedirs(os.path.join(SP, 'peinados'),exist_ok=True)
    for f,n in zip(fs,names):
        fr,info=extract(f); to_hair(clean(fr)).save(os.path.join(SP, 'peinados', n + '.png'))
def otros():
    """audifonos, orejas de gato esponjosas (con su rosado fijo), cuernos largos (acortados para entrar en el cuadro) y boina"""
    for d in ('ropa/audifonos', 'ropa/cuernos/fijo', 'ropa/cabeza'):
        os.makedirs(os.path.join(SP, d), exist_ok=True)
    for f, n in zip(sorted(glob.glob(R + 'Audifonos_referencia/*.png')), ['1-audifonos', '2-audifonos-grandes', '3-audifonos-gato']):
        fr, _ = extract(f); Image.fromarray(clean(fr, keep_pink=True)).save(os.path.join(SP, 'ropa', 'audifonos', n + '.png'))
    fs = sorted(glob.glob(R + 'orejas_cuernos-referencia/*.png'))
    fr, _ = extract(fs[0]); a = clean(fr, keep_pink=True)
    Image.fromarray(a).save(os.path.join(SP, 'ropa', 'cuernos', '5-orejas-gato-esponjosas.png'))
    pink = (a[:, :, 3] > 0) & (a[:, :, 0].astype(int) > a[:, :, 1].astype(int) + 40)
    f2 = np.zeros_like(a); f2[pink] = a[pink]
    Image.fromarray(f2).save(os.path.join(SP, 'ropa', 'cuernos', 'fijo', '5-orejas-gato-esponjosas.png'))
    fr, _ = extract(fs[1]); a = clean(fr, keep_pink=True); a[75:] = 0
    b = np.zeros_like(a)
    for i, y in enumerate([y for y in range(80) if not 11 <= y <= 15]):
        b[i + 5] = a[y]
    O, W = (50, 50, 50, 255), (255, 255, 255, 255)
    for x0, dx in ((34, -1), (51, 1)):                   # puntas nuevas arriba (la referencia se sale del cuadro)
        b[4, x0 + dx] = O; b[4, x0 + dx + 1] = W; b[4, x0 + dx + 2] = O
        b[3, x0 + 2 * dx] = O; b[3, x0 + 2 * dx + 1] = W; b[3, x0 + 2 * dx + 2] = O
        b[2, x0 + 2 * dx + 1] = O; b[2, x0 + 2 * dx + (0 if dx < 0 else 2)] = O
    b[5, 52] = W
    Image.fromarray(b).save(os.path.join(SP, 'ropa', 'cuernos', '6-cuernos-largos.png'))
    boina = os.path.join(R, 'accesorio_cabeza_referencia', 'boina.png')
    if os.path.exists(boina):
        fr, _ = extract(boina); Image.fromarray(clean(fr)).save(os.path.join(SP, 'ropa', 'cabeza', '5-boina.png'))


if __name__ == '__main__':
    hairs(); otros()
