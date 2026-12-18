"""Tus dibujos de assets/MiscreacionesLibreSprites (pixel art grande, hecho por IA) llevados a la escala del juego:
se reduce cada bloque a su color del centro, se limpia la paleta y se quitan pixeles sueltos."""
import os
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
SRC = os.environ.get('MIS_CREACIONES', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'MiscreacionesLibreSprites')) + os.sep
ARBOL = 'Árbol nevado pixel art con raíces.png'
PINO = 'Pino nevado pixelado en capas.png'
TRINEO = 'Trineo nevado de madera en pixel art.png'
NAVIDAD = 'Árbol de Navidad nevado en píxeles.png'


def disponible(*files):
    return all(os.path.exists(SRC + f) for f in (files or (ARBOL, PINO, TRINEO)))


def convert(fn, height=None, width=None, ncol=28):
    im = Image.open(SRC + fn).convert('RGBA')
    a = np.array(im)
    m = a[..., 3] > 127
    ys, xs = np.nonzero(m)
    im = im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    w0, h0 = im.size
    if height:
        W, H = round(w0 * height / h0), height
    else:
        W, H = width, round(h0 * width / w0)
    # promedio por bloque (solo pixeles opacos) y alfa por mayoria
    a = np.array(im).astype(np.float32)
    al = (a[..., 3] > 127).astype(np.float32)
    rgb = a[..., :3] * al[..., None]
    out = np.zeros((H, W, 4), np.uint8)
    yb = np.linspace(0, h0, H + 1).astype(int); xb = np.linspace(0, w0, W + 1).astype(int)
    for j in range(H):
        for i in range(W):
            blk = al[yb[j]:yb[j + 1], xb[i]:xb[i + 1]]
            if blk.mean() < 0.5:
                continue
            # color mas comun del centro del bloque (evita bordes mezclados)
            cy0, cy1 = yb[j] + (yb[j + 1] - yb[j]) // 4, yb[j + 1] - (yb[j + 1] - yb[j]) // 4
            cx0, cx1 = xb[i] + (xb[i + 1] - xb[i]) // 4, xb[i + 1] - (xb[i + 1] - xb[i]) // 4
            sub = a[cy0:max(cy1, cy0 + 1), cx0:max(cx1, cx0 + 1)]
            sub = sub[sub[..., 3] > 127][:, :3]
            if len(sub) == 0:
                continue
            out[j, i, :3] = np.median(sub, axis=0)
            out[j, i, 3] = 255
    img = Image.fromarray(out, 'RGBA')
    # paleta limitada para limpiar el ruido de la IA
    q = img.convert('RGB').quantize(ncol, method=Image.Quantize.MEDIANCUT).convert('RGB')
    o = np.array(q); res = np.zeros((H, W, 4), np.uint8); res[..., :3] = o; res[..., 3] = out[..., 3]
    # quitar pixeles sueltos de alfa
    al = res[..., 3] > 0
    lone = al & (ndi.convolve(al.astype(int), np.ones((3, 3)), mode='constant') <= 2)
    res[lone] = 0
    return Image.fromarray(res, 'RGBA')


def espejo(img):
    return img.transpose(Image.FLIP_LEFT_RIGHT)


def recolor(img, mapa):
    a = np.array(img)
    for src, dst in mapa.items():
        s = [int(src[i:i + 2], 16) for i in (1, 3, 5)]
        d = [int(dst[i:i + 2], 16) for i in (1, 3, 5)]
        sel = (a[..., :3] == s).all(2) & (a[..., 3] > 0)
        a[sel, :3] = d
    return Image.fromarray(a, 'RGBA')
