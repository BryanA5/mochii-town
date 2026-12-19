"""Medias pegadas a la pierna: de cada dibujo de assets/sprites/ropa/medias/<media>/ queda solo lo que cae
dentro de la silueta del cuerpo (assets/sprites/cuerpo/<pose>.png), y donde el cuerpo tiene su contorno
la media pone su color de contorno. Asi el borde de la media es el mismo de la pierna y el pie.
Uso: python tools/medias_ajustadas.py 2-medias-sueltas 3-medias-largas"""
import os, sys
import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'sprites')
OUTLINE_BODY = (0x64, 0x43, 0x5d)


def fit(sock, body):
    s = np.array(sock.convert('RGBA')); b = np.array(body.convert('RGBA'))
    son = s[..., 3] > 0
    if not son.any():
        return sock
    # the sock's outline color: the darkest one it uses
    cols = s[son][:, :3]
    dark = cols[cols.sum(1).argmin()]
    bon = b[..., 3] > 0
    body_line = bon & (np.abs(b[..., :3].astype(int) - OUTLINE_BODY).sum(2) < 12)
    out = np.zeros_like(s)
    keep = son & bon
    out[keep] = s[keep]
    edge = keep & body_line
    out[edge, :3] = dark; out[edge, 3] = 255
    return Image.fromarray(out, 'RGBA')


for name in sys.argv[1:]:
    d = os.path.join(ROOT, 'ropa', 'medias', name)
    n = 0
    for f in sorted(os.listdir(d)):
        if not f.endswith('.png'):
            continue
        body = os.path.join(ROOT, 'cuerpo', f)
        if not os.path.exists(body):
            print('  sin cuerpo para', f); continue
        fit(Image.open(os.path.join(d, f)), Image.open(body)).save(os.path.join(d, f)); n += 1
    print(f'{name}: {n} dibujos ajustados')
