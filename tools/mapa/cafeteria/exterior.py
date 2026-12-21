"""Fachada de la cafeteria para el mapa: la imagen de assets/Estructuras reducida a escala del juego
(0.28: la puerta queda del alto del personaje), con su sombra, choques, puerta y luces.
Uso: python exterior.py <imagen original> <carpeta objetos>"""
import json, os, sys
import numpy as np
from PIL import Image

SRC, OBJ = sys.argv[1], sys.argv[2]
S, NCOL = 0.28, 40
im = Image.open(SRC).convert('RGBA')
a0 = np.asarray(im)
ys, xs = np.nonzero(a0[..., 3] > 128)
im = im.crop((xs.min() - 8, ys.min() - 8, xs.max() + 9, ys.max() + 9))
a = np.asarray(im).astype(float)
W, H = round(im.width * S), round(im.height * S)
pm = a.copy(); pm[..., :3] *= a[..., 3:4] / 255
sm = np.asarray(Image.fromarray(pm.astype(np.uint8)).resize((W, H), Image.BOX)).astype(float)
alpha = sm[..., 3]
rgb = np.where(alpha[..., None] > 0, sm[..., :3] * 255 / np.maximum(alpha[..., None], 1), 0)
sh = np.asarray(im.resize((W, H), Image.LANCZOS)).astype(float)[..., :3]
rgb = np.clip(0.5 * rgb + 0.5 * sh, 0, 255)
mask = alpha > 140
src = a[a[..., 3] > 250][:, :3]
rs = np.random.RandomState(0)
samp = src[rs.choice(len(src), 30000, replace=False)]


def nearest(pts, cen):
    d = ((pts[:, None, :] - cen[None]) ** 2).sum(-1)
    return d.argmin(1)


pal = samp[rs.choice(len(samp), NCOL, replace=False)].copy()     # k-means simple (paleta de 40 colores)
for _ in range(25):
    l = nearest(samp, pal)
    for k in range(NCOL):
        if (l == k).any():
            pal[k] = samp[l == k].mean(0)
lab = nearest(rgb.reshape(-1, 3), pal).reshape(H, W)
lab[~mask] = -1
for _ in range(2):   # pixeles sueltos -> color de sus vecinos
    pad = np.pad(lab, 1, constant_values=-1)
    nb = np.stack([pad[:-2, 1:-1], pad[2:, 1:-1], pad[1:-1, :-2], pad[1:-1, 2:]])
    lone = (lab >= 0) & (nb != lab[None]).all(0)
    for y, x in zip(*np.nonzero(lone)):
        v = nb[:, y, x]; v = v[v >= 0]
        if len(v):
            vals, c = np.unique(v, return_counts=True)
            if c.max() >= 2: lab[y, x] = vals[np.argmax(c)]
out = np.zeros((H, W, 4), np.uint8)
out[lab >= 0, :3] = pal[lab[lab >= 0]].round()
out[lab >= 0, 3] = 255
img = Image.fromarray(out)
bb = img.getbbox()
img = img.crop(bb)
W, H = img.size
img.save(os.path.join(OBJ, 'cafeteria.png'))
# sombra: banda redondeada bajo la base, un poco mas ancha y que asoma adelante
sw, shh = W - 20, 22
yy, xx = np.mgrid[0:shh, 0:sw] + 0.5
r = 10
dx = np.maximum(0, np.maximum(r - xx, xx - (sw - r)))
dy = np.maximum(0, np.maximum(r - yy, yy - (shh - r)))
m = dx ** 2 + dy ** 2 <= r * r
s = np.zeros((shh, sw, 4), np.uint8); s[m] = (28, 36, 64, 255)
Image.fromarray(s).save(os.path.join(OBJ, 'cafeteria-sombra.png'))
print('cafeteria.png', W, H, 'bbox', bb)
