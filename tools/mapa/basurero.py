"""El basurero de la cocina del restaurante: python tools/mapa/basurero.py
Escribe assets/mapa/objetos/coc-basurero.png, su sombra y el tileset cocina-extra.tsj (no toca los mapas)."""
import json, os
from PIL import Image, ImageDraw

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'mapa', 'objetos')
W, H = 28, 40
LINE, DEEP = '#3a2b44', '#2b2136'
im = Image.new('RGBA', (W, H)); d = ImageDraw.Draw(im)

# cuerpo: un poco mas angosto abajo; luz a la izquierda, sombra a la derecha
for y in range(16, 39):
    k = (y - 16) // 9
    x0, x1 = 3 + k, 24 - k
    d.line([(x0, y), (x1, y)], fill=LINE)
    d.line([(x0 + 1, y), (x1 - 1, y)], fill='#6fa396')
    d.line([(x0 + 2, y), (x0 + 4, y)], fill='#9ccabb')
    d.line([(x1 - 5, y), (x1 - 1, y)], fill='#4f7f78')
for x in (10, 14, 18):  # canaletas
    d.line([(x, 20), (x, 33)], fill='#548a80')
d.line([(5, 18), (22, 18)], fill='#4f7f78')  # sombra de la tapa
d.line([(5, 35), (22, 35)], fill='#4f7f78')
d.line([(6, 38), (21, 38)], fill=DEEP); d.line([(6, 37), (21, 37)], fill='#3f655f')
d.rectangle([10, 36, 17, 38], fill=LINE); d.line([(11, 37), (16, 37)], fill='#f0a24a')  # pedal
# tapa abombada con la boca oscura
rows = [(9, 18), (6, 21), (4, 23), (3, 24), (2, 25), (2, 25), (2, 25), (2, 25), (2, 25), (1, 26), (1, 26), (1, 26)]
for i, (a, b) in enumerate(rows):
    y = 5 + i
    d.line([(a, y), (b, y)], fill=LINE)
    if 0 < i < 11:
        d.line([(a + 1, y), (b - 1, y)], fill='#d9824a' if i < 9 else '#b8603a')
        d.line([(b - 4, y), (b - 1, y)], fill='#b8603a' if i < 9 else '#94482f')
d.line([(8, 6), (17, 6)], fill='#ffc98a'); d.line([(5, 8), (7, 8)], fill='#ffc98a'); d.line([(4, 9), (4, 12)], fill='#f0a673')
d.line([(2, 14), (21, 14)], fill='#f0a673')
d.rectangle([8, 9, 19, 12], fill=DEEP); d.line([(9, 9), (18, 9)], fill='#1c1526'); d.line([(9, 12), (18, 12)], fill='#5a4a66')
d.rectangle([11, 2, 16, 4], fill=LINE); d.line([(12, 3), (15, 3)], fill='#ffc98a')  # asa
im.save(os.path.join(OUT, 'coc-basurero.png'))

sh = Image.new('RGBA', (30, 9)); ImageDraw.Draw(sh).ellipse([0, 0, 29, 8], fill=(28, 36, 64, 255))
sh.save(os.path.join(OUT, 'coc-basurero-sombra.png'))

prop = lambda n, t, v: {'name': n, 'type': t, 'value': v}
json.dump({
    'type': 'tileset', 'version': '1.10', 'tiledversion': '1.12.2', 'name': 'cocina-extra', 'objectalignment': 'bottom',
    'columns': 0, 'margin': 0, 'spacing': 0, 'tilewidth': W, 'tileheight': H, 'tilecount': 1,
    'grid': {'height': 1, 'orientation': 'orthogonal', 'width': 1},
    'tiles': [{'id': 0, 'image': 'coc-basurero.png', 'imagewidth': W, 'imageheight': H,
               'properties': [prop('nombre', 'string', 'coc-basurero'), prop('capa', 'string', 'objeto'), prop('uso', 'string', 'basurero'),
                              prop('sombra', 'string', 'coc-basurero-sombra.png'), prop('sombra_x', 'float', -14.0), prop('sombra_y', 'int', -6)],
               'objectgroup': {'type': 'objectgroup', 'draworder': 'index', 'name': '', 'opacity': 1, 'visible': True, 'x': 0, 'y': 0,
                               'objects': [{'id': 1, 'name': 'choque', 'type': '', 'x': 2, 'y': 26, 'width': 24, 'height': 14, 'rotation': 0, 'visible': True}]}}],
}, open(os.path.join(OUT, 'cocina-extra.tsj'), 'w', encoding='utf8'), indent=1)
