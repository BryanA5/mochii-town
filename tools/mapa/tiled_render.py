"""Lee SOLO los archivos de Tiled exportados y dibuja el mapa (como lo haria el juego).
Uso: python tiled_render.py <assets/mapa> <salida.png> [--debug] [--noche] [--personaje parado.png] [--mapa interiores/cafeteria.tmj]
--mapa: otro mapa (un interior), relativo a <assets/mapa>; sus tilesets se buscan junto a ese .tmj. Si el mapa tiene
la propiedad 'fondo' (color), lo que no tiene suelo se pinta de ese color (lo oscuro alrededor de un interior).
--noche: vista de noche como referencia para el juego: la escena se multiplica por el mapa de luz
(ambiente indigo + halos suaves de la propiedad 'luces') y encima va un resplandor tenue en modo screen."""
import json, sys, os
import numpy as np
from PIL import Image


def load_tsj(path):
    d = json.load(open(path))
    d['_dir'] = os.path.dirname(path)
    return d


def main(root, out, debug=False, noche=False, char=None, mapa='mapa.tmj'):
    tmj_path = os.path.join(root, mapa)
    tmj = json.load(open(tmj_path))
    tss = []
    for ts in tmj['tilesets']:
        d = load_tsj(os.path.join(os.path.dirname(tmj_path), ts['source']))
        tss.append((ts['firstgid'], d))
    tss.sort(key=lambda t: t[0])

    def find(gid):
        for fg, d in reversed(tss):
            if gid >= fg:
                return d, gid - fg

    TW, TH = tmj['tilewidth'], tmj['tileheight']
    W, H = tmj['width'] * TW, tmj['height'] * TH
    props = {p['name']: p['value'] for p in tmj.get('properties', [])}
    fondo = props.get('fondo')
    canvas = Image.new('RGBA', (W, H), tuple(int(fondo.lstrip('#')[-6:][i:i + 2], 16) for i in (0, 2, 4)) + (255,) if fondo else (0, 0, 0, 0))
    alpha = int(props.get('sombra_opacidad', 0.22) * 255)
    sheets = {}
    tileinfo = lambda d, lid: next((t for t in d.get('tiles', []) if t['id'] == lid), {})
    block = np.zeros((H, W), bool)
    for L in tmj['layers']:
        if L['type'] == 'tilelayer':
            for i, gid in enumerate(L['data']):
                if not gid:
                    continue
                d, lid = find(gid)
                if d['name'] not in sheets:
                    sheets[d['name']] = Image.open(os.path.join(d['_dir'], d['image'])).convert('RGBA')
                sh = sheets[d['name']]
                c, r = lid % d['columns'], lid // d['columns']
                tx, ty = (i % L['width']) * TW, (i // L['width']) * TH
                canvas.alpha_composite(sh.crop((c * TW, r * TH, (c + 1) * TW, (r + 1) * TH)), (tx, ty))
                tp = {p['name']: p['value'] for p in tileinfo(d, lid).get('properties', [])}
                if 'bloqueo' in tp:
                    for k, ch in enumerate(tp['bloqueo']):
                        if ch == '1':
                            cy, cx = divmod(k, 4)
                            block[ty + cy * 8:ty + cy * 8 + 8, tx + cx * 8:tx + cx * 8 + 8] = True
    shadows = Image.new('RGBA', (W, H))
    sprites = []
    rects = []
    lights = []
    capa_sombras = any(L['type'] == 'objectgroup' and L['name'] == 'sombras' for L in tmj['layers'])
    for L in tmj['layers']:
        if L['type'] != 'objectgroup':
            continue
        if L['name'] == 'choques':          # rectangulos de choque extra dibujados en Tiled
            for o in L['objects']:
                if 'gid' not in o and o.get('width') and o.get('height') and not o.get('polyline'):
                    rects.append((o['x'], o['y'], o['width'], o['height']))
            continue
        if L['name'] == 'sombras':          # sombras sueltas (por su esquina de arriba a la izquierda)
            for o in L['objects']:
                if 'gid' not in o:
                    continue
                d, lid = find(o['gid'] & 0x0fffffff)
                s = Image.open(os.path.join(d['_dir'], tileinfo(d, lid)['image'])).convert('RGBA')
                s = s.resize((max(1, round(o.get('width') or s.width)), max(1, round(o.get('height') or s.height))), Image.NEAREST)
                a = np.array(s); a[..., 3] = (a[..., 3] > 0) * 255
                shadows.paste(Image.fromarray(a), (round(o['x']), round(o['y'])), Image.fromarray(a))
            continue
        for o in L['objects']:
            if 'gid' not in o:
                continue
            d, lid = find(o['gid'])
            t = tileinfo(d, lid)
            img = Image.open(os.path.join(d['_dir'], t['image'])).convert('RGBA')
            tp = {p['name']: p['value'] for p in t.get('properties', [])}
            x0, y0 = round(o['x'] - img.width / 2), round(o['y'] - img.height)   # alineacion 'bottom'
            if 'sombra' in tp and not capa_sombras:
                s = Image.open(os.path.join(d['_dir'], tp['sombra'])).convert('RGBA')
                a = np.array(s); a[..., 3] = (a[..., 3] > 0) * 255
                sxp, syp = round(o['x'] + tp['sombra_x']), round(o['y'] + tp['sombra_y'])
                shadows.paste(Image.fromarray(a), (sxp, syp), Image.fromarray(a))
            if 'objectgroup' in t:
                for c in t['objectgroup']['objects']:
                    rects.append((x0 + c['x'], y0 + c['y'], c['width'], c['height']))
            sprites.append((tp.get('capa') == 'suelo', o['y'] + tp.get('orden_y', 0), x0, y0, img))
            if tp.get('luces'):
                for l in tp['luces'].split(';'):
                    f = l.split(',')
                    dx, dy, r, col = f[:4]
                    alto = float(f[4]) if len(f) > 4 else 0.0
                    lights.append((o['x'] + float(dx), o['y'] + float(dy), float(r), col, alto))
    a = np.array(shadows); a[..., 3] = (a[..., 3] > 0) * alpha
    canvas.alpha_composite(Image.fromarray(a))
    if char is not None:
        cimg, cx, cy = char
        sprites.append((False, cy, cx - 40, cy - 73, cimg))
    for flat, ysort, x0, y0, img in sorted(sprites, key=lambda s: (not s[0], s[1])):
        if x0 < 0 or y0 < 0:
            img = img.crop((max(0, -x0), max(0, -y0), img.width, img.height)); x0, y0 = max(0, x0), max(0, y0)
        canvas.alpha_composite(img, (x0, y0))
    if debug:
        from PIL import ImageDraw
        dr = ImageDraw.Draw(canvas)
        for (x, y, w, h) in rects:
            dr.rectangle((x, y, x + w - 1, y + h - 1), outline=(255, 0, 0, 255))
        b = np.zeros((H, W, 4), np.uint8); b[block] = (255, 0, 0, 70)
        canvas.alpha_composite(Image.fromarray(b))
    if noche:
        canvas = night(canvas, lights, props)
    canvas.save(out)


def night(canvas, lights, props, flat_y=0.7):
    """noche (referencia para el juego):
    1) mapa de luz a resolucion completa = color ambiente (indigo) + halos suaves (gaussianos, sin bandas)
       aplastados en Y (x0.7) y centrados EN EL SUELO bajo la linterna/llama;
    2) escena * mapa de luz (multiply);
    3) encima, en modo screen y muy tenue: un resplandor amplio (bloom) y un brillo chico en cada linterna/llama."""
    nc = props.get('noche_color', '#ff2d3a5f')
    amb = np.array([int(nc[i:i + 2], 16) for i in (3, 5, 7)], np.float32) / 255
    dark = float(props.get('noche_oscuridad', 1.0))
    W, H = canvas.size
    amb = 1 - dark * (1 - amb)
    lm = np.zeros((H, W, 3), np.float32)
    bloom = np.zeros((H, W, 3), np.float32)
    for x, y, r, col, alto in lights:
        c = np.array([int(col[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255
        R = r * 1.6
        x0, x1 = int(max(0, x - R)), int(min(W, x + R + 1))
        y0, y1 = int(max(0, y - alto - R)), int(min(H, y + R + 1))
        if x1 <= x0 or y1 <= y0:
            continue
        yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
        d2 = ((xx - x) ** 2 + ((yy - y) / flat_y) ** 2) / (r * r)
        # gaussiana con corte suave (smoothstep) para que llegue a 0 sin borde
        f = 0.95 * np.exp(-d2 * 2.6) * (1 - np.clip((np.sqrt(d2) - 0.75) / 0.5, 0, 1) ** 2 * (3 - 2 * np.clip((np.sqrt(d2) - 0.75) / 0.5, 0, 1)))
        lm[y0:y1, x0:x1] += f[..., None] * c
        # bloom amplio y brillo en la linterna (alto px por encima del suelo)
        b = np.exp(-d2 * 0.9) * 0.5
        g2 = ((xx - x) ** 2 + (yy - (y - alto)) ** 2) / (12.0 ** 2)
        b += np.exp(-g2) * 0.9
        bloom[y0:y1, x0:x1] += b[..., None] * c
    light = np.clip(amb[None, None, :] + lm, 0, 1)
    a = np.array(canvas).astype(np.float32) / 255
    rgb = a[..., :3] * light
    bl = np.clip(bloom, 0, 1) * 0.12
    rgb = 1 - (1 - rgb) * (1 - bl)            # screen
    a[..., :3] = np.clip(rgb, 0, 1)
    return Image.fromarray((a * 255 + 0.5).astype(np.uint8))


if __name__ == '__main__':
    char = None
    mapa = sys.argv[sys.argv.index('--mapa') + 1] if '--mapa' in sys.argv else 'mapa.tmj'
    if '--personaje' in sys.argv:
        p = sys.argv[sys.argv.index('--personaje') + 1]
        tmj = json.load(open(os.path.join(sys.argv[1], mapa)))
        sp = next(o for L in tmj['layers'] if L['type'] == 'objectgroup' for o in L['objects'] if o.get('name') == 'spawn')
        char = (Image.open(p).convert('RGBA'), round(sp['x']), round(sp['y']))
    main(sys.argv[1], sys.argv[2], '--debug' in sys.argv, '--noche' in sys.argv, char, mapa)
