"""Agrega tus propios objetos (PNG) al tileset del mapa, sin tocar mapa.tmj.

1. Pon el PNG en assets/mapa/propios/  (fondo transparente, 1 pixel del dibujo = 1 pixel del PNG,
   el objeto apoyado en la fila de abajo del PNG, sin margen vacio debajo).
   - Animado: nombre-1.png, nombre-2.png, ... (mismo tamano todos; 140 ms por cuadro).
2. (Opcional) nombre.json al lado, para cambiar lo automatico:
     {"choque": [x, y, ancho, alto]   (en px dentro del PNG; o null = sin choque; por defecto: toda la base),
      "capa": "objeto" | "suelo",      ("suelo" = plano, se pisa y va debajo de todo)
      "sombra": true | false,
      "luces": "0,-4,110,#ffd296,40",  (dx,dy,radio,#color,alto; ver LEEME_MAPA.md)
      "orden_y": -20}                   (si el personaje debe poder pararse "encima", ej. una banca)
3. Corre:  python tools/mapa/agregar_objeto.py
4. Abre assets/mapa/mapa.tmj en Tiled y pon el objeto (tileset "objetos") en la capa "objetos"
   (o en "decoracion_suelo" si es de capa suelo). Guarda y corre: npm run map:import
Se puede correr las veces que quieras: si el objeto ya existe, se actualiza con el mismo numero (id)."""
import json, os, re, sys
import numpy as np
from PIL import Image

ROOT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'mapa')
SRC = os.path.join(ROOT, 'propios')
OBJ = os.path.join(ROOT, 'objetos')
SHADOW = (28, 36, 64, 255)


def auto_choque(img):
    a = np.array(img)[..., 3] > 0
    ys = np.nonzero(a.any(1))[0]; xs = np.nonzero(a.any(0))[0]
    hgt = ys.max() - ys.min() + 1
    ch = max(6, int(hgt * 0.35))
    inset = 2 if xs.max() - xs.min() > 12 else 0
    return [int(xs.min()) + inset, int(ys.max()) - ch + 1, int(xs.max() - xs.min()) + 1 - 2 * inset, ch]


def shadow_png(img):
    """elipse plana debajo de la base, del ancho del objeto"""
    a = np.array(img)[..., 3] > 0
    xs = np.nonzero(a.any(0))[0]
    rx = max(4, (xs.max() - xs.min() + 1) * 0.46)
    ry = max(2, rx * 0.22)
    W, H = int(rx * 2 + 4), int(ry * 2 + 4)
    yy, xx = np.mgrid[0:H, 0:W] + 0.5
    m = ((xx - W / 2) / rx) ** 2 + ((yy - H / 2) / ry) ** 2 <= 1
    out = np.zeros((H, W, 4), np.uint8)
    out[m] = SHADOW
    return Image.fromarray(out, 'RGBA'), W, H


def main():
    if not os.path.isdir(SRC):
        os.makedirs(SRC)
        print(f'cree la carpeta {SRC}: pon ahi tus PNG y vuelve a correr')
        return
    tsp = os.path.join(OBJ, 'objetos.tsj')
    ts = json.load(open(tsp, encoding='utf8'))
    by_img = {t['image']: t for t in ts['tiles']}
    next_id = max((t['id'] for t in ts['tiles']), default=-1) + 1
    groups = {}
    for f in sorted(os.listdir(SRC)):
        if not f.lower().endswith('.png'):
            continue
        base = f[:-4]
        m = re.match(r'^(.*)-(\d+)$', base)
        name = m.group(1) if m and os.path.exists(os.path.join(SRC, f'{m.group(1)}-1.png')) else base
        groups.setdefault(name, []).append(f)
    if not groups:
        print('no hay PNG en', SRC)
    for name, files in groups.items():
        files.sort(key=lambda f: int(re.findall(r'-(\d+)\.png$', f)[0]) if len(files) > 1 else 0)
        cfg_p = os.path.join(SRC, name + '.json')
        cfg = json.load(open(cfg_p, encoding='utf8')) if os.path.exists(cfg_p) else {}
        imgs = [Image.open(os.path.join(SRC, f)).convert('RGBA') for f in files]
        w, h = imgs[0].size
        if any(im.size != (w, h) for im in imgs):
            print(f'{name}: los cuadros deben medir lo mismo; se salta'); continue
        capa = cfg.get('capa', 'objeto')
        choque = cfg['choque'] if 'choque' in cfg else (None if capa == 'suelo' else auto_choque(imgs[0]))
        props = [{'name': 'nombre', 'type': 'string', 'value': name}, {'name': 'capa', 'type': 'string', 'value': capa}]
        if cfg.get('sombra', capa != 'suelo'):
            sim, sw, shh = shadow_png(imgs[0])
            sim.save(os.path.join(OBJ, f'{name}-sombra.png'))
            props += [{'name': 'sombra', 'type': 'string', 'value': f'{name}-sombra.png'},
                      {'name': 'sombra_x', 'type': 'float', 'value': -sw / 2 + 2},
                      {'name': 'sombra_y', 'type': 'int', 'value': -shh + 2}]
        if cfg.get('luces'):
            props.append({'name': 'luces', 'type': 'string', 'value': cfg['luces']})
        if 'orden_y' in cfg:
            props.append({'name': 'orden_y', 'type': 'int', 'value': int(cfg['orden_y'])})
        out_names = [name + '.png'] if len(files) == 1 else [f'{name}-{k + 1}.png' for k in range(len(files))]
        ids = []
        for on in out_names:
            if on in by_img:
                ids.append(by_img[on]['id'])
            else:
                ids.append(next_id); next_id += 1
        for k, (on, im) in enumerate(zip(out_names, imgs)):
            im.save(os.path.join(OBJ, on))
            t = {'id': ids[k], 'image': on, 'imagewidth': w, 'imageheight': h, 'properties': props}
            if choque:
                t['objectgroup'] = {'type': 'objectgroup', 'draworder': 'index', 'name': '', 'opacity': 1, 'visible': True,
                                    'x': 0, 'y': 0, 'objects': [{'id': 1, 'name': 'choque', 'type': '', 'x': choque[0], 'y': choque[1],
                                                                 'width': choque[2], 'height': choque[3], 'rotation': 0, 'visible': True}]}
            if len(out_names) > 1 and k == 0:
                t['animation'] = [{'tileid': i, 'duration': 140} for i in ids]
            if on in by_img:
                ts['tiles'][ts['tiles'].index(by_img[on])] = t
            else:
                ts['tiles'].append(t)
            by_img[on] = t
        print(f'{name}: {w}x{h} px, {len(files)} cuadro(s), choque {choque}, id {ids[0]}')
    ts['tiles'].sort(key=lambda t: t['id'])
    ts['tilecount'] = len(ts['tiles'])
    ts['tilewidth'] = max(t['imagewidth'] for t in ts['tiles'])
    ts['tileheight'] = max(t['imageheight'] for t in ts['tiles'])
    json.dump(ts, open(tsp, 'w', encoding='utf8'), indent=1)
    print('listo. Abre mapa.tmj en Tiled, pon el objeto y luego: npm run map:import')


if __name__ == '__main__':
    main()
