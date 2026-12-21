"""Muebles redibujados por el usuario (assets/mapa/objetos_referencia/cafeteria_referencia/): se reducen a la
escala del juego (paleta propia de cada imagen, sin pixeles sueltos) y reemplazan a los generados.
Uso: python referencias.py <carpeta de referencias> <carpeta propios temporal>"""
import json, os, sys
import numpy as np
from PIL import Image

# archivo -> (nombre del objeto, medida, 'w' o 'h', colores)
REFS = {
    'Gemini_Generated_Image_1def0b1561e14e18.png': ('sofa-rojo-lado', 104, 'h', 24),
    'Gemini_Generated_Image_22ef6dc9b2abaf45.png': ('mesa-ovalada', 44, 'w', 18),
    'Gemini_Generated_Image_34546b929b1c61ac.png': ('puf-rojo', 32, 'w', 14),
    'Gemini_Generated_Image_490027761735cdfa.png': ('horno-piedra', 124, 'h', 28),
    'Gemini_Generated_Image_5372f1149b5a137a.png': ('florero-rosas', 26, 'h', 16),
    'Gemini_Generated_Image_6040489378509f4a.png': ('fregadero', 68, 'w', 24),
    'Gemini_Generated_Image_7726545cb8537345.png': ('encimera', 66, 'w', 18),
    'Gemini_Generated_Image_7c05ddd823ebab73.png': ('planta-maceta', 56, 'h', 20),
    'Gemini_Generated_Image_7da43787f0b27db5.png': ('sofa-rojo', 106, 'w', 22),
    'Gemini_Generated_Image_a25ba79f0a78767a.png': ('flor-pascua', 32, 'w', 18),
    'Gemini_Generated_Image_d02572bd5f8e5da7.png': ('mesa-cocina', 150, 'w', 18),
    'Gemini_Generated_Image_f60eccf1d96ee65d.png': ('mesa-redonda', 62, 'w', 18),
    'Gemini_Generated_Image_fc42afe3c0431b03.png': ('planta-corazon', 30, 'w', 18),
}


def nearest(pts, cen):
    return ((pts[:, None, :] - cen[None]) ** 2).sum(-1).argmin(1)


def reducir(path, size, axis, ncol):
    im = Image.open(path).convert('RGBA')
    bb = Image.fromarray((np.asarray(im)[..., 3] > 128).astype(np.uint8) * 255).getbbox()
    im = im.crop(bb)
    s = size / (im.width if axis == 'w' else im.height)
    W, H = max(1, round(im.width * s)), max(1, round(im.height * s))
    a = np.asarray(im).astype(float)
    pm = a.copy(); pm[..., :3] *= a[..., 3:4] / 255
    sm = np.asarray(Image.fromarray(pm.astype(np.uint8)).resize((W, H), Image.BOX)).astype(float)
    al = sm[..., 3]
    rgb = np.where(al[..., None] > 0, sm[..., :3] * 255 / np.maximum(al[..., None], 1), 0)
    sh = np.asarray(im.resize((W, H), Image.LANCZOS)).astype(float)[..., :3]
    rgb = np.clip(0.5 * rgb + 0.5 * sh, 0, 255)
    mask = al > 128
    src = a[a[..., 3] > 250][:, :3]
    rs = np.random.RandomState(0)
    samp = src[rs.choice(len(src), min(20000, len(src)), replace=False)]
    pal = samp[rs.choice(len(samp), ncol, replace=False)].copy()
    for _ in range(20):
        l = nearest(samp, pal)
        for k in range(ncol):
            if (l == k).any():
                pal[k] = samp[l == k].mean(0)
    lab = nearest(rgb.reshape(-1, 3), pal).reshape(H, W)
    lab[~mask] = -1
    for _ in range(2):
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
    return img.crop(img.getbbox())


def cfg_de(name, w, h):
    """choque y orden segun el tipo de mueble (en px de la imagen)"""
    if name in ('mesa-redonda', 'mesa-ovalada', 'mesa-cocina', 'encimera', 'fregadero'):
        return {'choque': [3, 4, w - 6, h - 4], 'orden_y': -(h - 8)}
    if name == 'sofa-rojo':
        return {'choque': [3, 2, w - 6, int(h * 0.42)], 'orden_y': -int(h * 0.5)}
    if name == 'sofa-rojo-lado':
        return {'choque': [0, 2, int(w * 0.3), h - 4], 'orden_y': -(h - 16)}
    if name == 'horno-piedra':
        return {'choque': [4, h - 52, w - 8, 52], 'luces': '0,-8,120,#ff9a4a,50'}
    if name == 'puf-rojo':
        return {'capa': 'suelo', 'sombra': True}
    if name == 'florero-rosas':
        return {'choque': None, 'sombra': False}
    return {'choque': [w // 4, h - 8, w - w // 2, 8]}       # plantas


if __name__ == '__main__':
    ref, out = sys.argv[1], sys.argv[2]
    os.makedirs(out, exist_ok=True)
    for f, (name, size, axis, ncol) in REFS.items():
        img = reducir(os.path.join(ref, f), size, axis, ncol)
        img.save(os.path.join(out, name + '.png'))
        json.dump(cfg_de(name, *img.size), open(os.path.join(out, name + '.json'), 'w'))
        print(name, img.size)
