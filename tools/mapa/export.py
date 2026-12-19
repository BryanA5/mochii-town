"""Exporta casillas, objetos y (con --mapa) el mapa en formato Tiled (JSON).
Uso (desde la raiz del proyecto):  python tools/mapa/export.py [assets/mapa] [--mapa]
Sin --mapa NO toca mapa.tmj (para no perder lo que edites en Tiled)."""
import json, os, shutil, sys
import numpy as np
from PIL import Image
import ground as GR
import mapgen as M
import catalog as CT
import place as PL

_args = [a for a in sys.argv[1:] if not a.startswith('--')]
OUT = _args[0] if _args else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'assets', 'mapa')
WRITE_MAP = '--mapa' in sys.argv
TS = 32


def block_mask(mask, var, inner):
    """4x4 celdas de 8px: '1' si mas de la mitad es hielo"""
    if inner != 'i':
        return None
    GR.VAR = var + 50
    d = GR.sdist(mask, 0.12)
    s = ''
    for cy in range(4):
        for cx in range(4):
            s += '1' if (d[cy * 8:(cy + 1) * 8, cx * 8:(cx + 1) * 8] < 0).mean() > 0.5 else '0'
    return s


def export():
    os.makedirs(OUT + '/suelo', exist_ok=True); os.makedirs(OUT + '/objetos', exist_ok=True)
    sheet, meta, cols = GR.build()
    Image.fromarray(sheet, 'RGBA').save(OUT + '/suelo/suelo.png')
    n = len(meta)
    # ------------------------------------------------ tileset de suelo
    tiles, wt = [], []
    COLOR = {'nieve': 1, 'camino': 2, 'hielo': 3}
    var_c = {}
    for i, (kind, m) in enumerate(meta):
        props = []
        if kind == 'nieve':
            corners = [1, 1, 1, 1]
            props.append({'name': 'suelo', 'type': 'string', 'value': 'nieve'})
            prob = [1.0, .45, .3, .2][m]
        else:
            k = COLOR[kind]
            corners = [k if (m >> b) & 1 else 1 for b in range(4)]  # TL TR BR BL
            full = m == 15
            props.append({'name': 'suelo', 'type': 'string', 'value': kind if full else 'nieve+' + kind})
            key = (kind, m)
            var = var_c.get(key, 0); var_c[key] = var + 1
            prob = 1.0
            if kind == 'hielo':
                # dónde hay hielo dentro de la casilla (4x4 cuadros de 8 px): ahí se patina (ya no bloquea)
                bm = '1' * 16 if full else block_mask(m, var, 'i')
                props.append({'name': 'hielo', 'type': 'string', 'value': bm})
        tl, tr, br, bl = corners
        wt.append({'tileid': i, 'wangid': [0, tr, 0, br, 0, bl, 0, tl]})
        t = {'id': i, 'properties': props}
        if prob != 1.0:
            t['probability'] = prob
        tiles.append(t)
    tsj = {
        'type': 'tileset', 'version': '1.10', 'tiledversion': '1.11.0', 'name': 'suelo',
        'tilewidth': TS, 'tileheight': TS, 'tilecount': n, 'columns': cols, 'margin': 0, 'spacing': 0,
        'image': 'suelo.png', 'imagewidth': sheet.shape[1], 'imageheight': sheet.shape[0],
        'tiles': tiles,
        'wangsets': [{
            'name': 'Terreno', 'type': 'corner', 'tile': -1,
            'colors': [
                {'name': 'Nieve', 'color': '#ffffff', 'tile': 0, 'probability': 1},
                {'name': 'Camino', 'color': '#5b7fc4', 'tile': 4, 'probability': 1},
                {'name': 'Hielo', 'color': '#53b8ee', 'tile': 50, 'probability': 1}],
            'wangtiles': wt}],
    }
    json.dump(tsj, open(OUT + '/suelo/suelo.tsj', 'w'), indent=1)

    # ------------------------------------------------ objetos (coleccion de imagenes)
    # Los numeros (id) de cada imagen se conservan entre exportaciones, asi el mapa que edites en Tiled
    # no se desordena. Las imagenes que no salen de este catalogo (las tiras diagonales de la colina y
    # los objetos propios agregados con agregar_objeto.py) se dejan tal cual.
    CT.build()
    tsj_path = OUT + '/objetos/objetos.tsj'
    old = json.load(open(tsj_path, encoding='utf8')) if os.path.exists(tsj_path) else {'tiles': []}
    old_id = {t['image']: t['id'] for t in old.get('tiles', [])}
    next_id = max(old_id.values(), default=-1) + 1
    made = set()
    otiles, idof = [], {}

    def take_id(img_name):
        nonlocal next_id
        if img_name in old_id:
            return old_id[img_name]
        next_id += 1
        return next_id - 1

    for name, e in CT.CAT.items():
        img = e['img']; w, h = img.size
        ax, ay = e['ancla']
        files = [name]
        if 'frames' in e:
            files = [f'{name}-{k + 1}' for k in range(len(e['frames']))]
        ids_ = [take_id(f + '.png') for f in files]
        for k, fname in enumerate(files):
            tid = ids_[k]
            made.add(fname + '.png')
            im = e['frames'][k] if 'frames' in e else img
            im.save(f'{OUT}/objetos/{fname}.png')
            props = [{'name': 'nombre', 'type': 'string', 'value': name},
                     {'name': 'capa', 'type': 'string', 'value': e['capa']}]
            if 'sombra' in e:
                sim, sx, sy = e['sombra']
                sim.save(f'{OUT}/objetos/{name}-sombra.png')
                # posicion de la sombra relativa al punto de apoyo de Tiled (centro de la base)
                props += [{'name': 'sombra', 'type': 'string', 'value': f'{name}-sombra.png'},
                          {'name': 'sombra_x', 'type': 'float', 'value': int(sx + ax) - w / 2},
                          {'name': 'sombra_y', 'type': 'int', 'value': int(sy + ay - h)}]
            for pk, pv in (e.get('props') or {}).items():
                props.append({'name': pk, 'type': 'int' if isinstance(pv, int) else 'string', 'value': pv})
            t = {'id': tid, 'image': f'{fname}.png', 'imagewidth': w, 'imageheight': h, 'properties': props}
            if e.get('luces'):
                # luces: "dx,dy,radio,#color,alto;..." relativo al punto de apoyo (centro de la base).
                # (dx, dy) es el centro del halo EN EL SUELO; alto = cuantos px mas arriba esta la llama/linterna
                props.append({'name': 'luces', 'type': 'string',
                              'value': ';'.join(','.join(str(v) for v in l) for l in e['luces'])})
            if e['choque']:
                t['objectgroup'] = {'type': 'objectgroup', 'draworder': 'index', 'name': '', 'opacity': 1,
                                    'visible': True, 'x': 0, 'y': 0,
                                    'objects': [{'id': j + 1, 'name': 'choque', 'type': '', 'x': cx, 'y': cy, 'width': cw,
                                                 'height': ch, 'rotation': 0, 'visible': True}
                                                for j, (cx, cy, cw, ch) in enumerate(e['choque'])]}
            if 'frames' in e and k == 0:
                t['animation'] = [{'tileid': ids_[j], 'duration': 140} for j in range(len(files))]
            otiles.append(t)
        idof[name] = ids_[0]
    # tiles ajenos al catalogo (diagonales de la colina, objetos propios): se conservan si su PNG existe
    for t in old.get('tiles', []):
        if t['image'] not in made and os.path.exists(f"{OUT}/objetos/{t['image']}"):
            otiles.append(t)
    otiles.sort(key=lambda t: t['id'])
    otsj = {'type': 'tileset', 'version': '1.10', 'tiledversion': '1.11.0', 'name': 'objetos',
            'tilewidth': max(t['imagewidth'] for t in otiles), 'tileheight': max(t['imageheight'] for t in otiles),
            'tilecount': len(otiles), 'columns': 0, 'margin': 0, 'spacing': 0,
            'objectalignment': 'bottom',
            'grid': {'orientation': 'orthogonal', 'width': 1, 'height': 1},
            'tiles': otiles}
    json.dump(otsj, open(tsj_path, 'w', encoding='utf8'), indent=1)

    # ------------------------------------------------ mapa
    sheet2, V, ids, cls, objs = PL.build()
    first_obj = n + 1
    data = [int(i) + 1 for i in ids.flatten()]
    oid = 1
    objects, decals = [], []
    for name, x, y, *_ in sorted(objs, key=lambda o: (o[2], o[1])):
        e = CT.CAT[name]
        w, h = e['img'].size
        ax, ay = e['ancla']
        ob = {'id': oid, 'gid': first_obj + idof[name], 'name': name, 'type': '',
              'x': x - ax + w / 2, 'y': y - ay + h, 'width': w, 'height': h, 'rotation': 0, 'visible': True}
        oid += 1
        (decals if e['capa'] == 'suelo' else objects).append(ob)
    sx, sy = PL.T(32, 29)
    tmj = {
        'type': 'map', 'version': '1.10', 'tiledversion': '1.11.0', 'orientation': 'orthogonal',
        'renderorder': 'right-down', 'width': M.MW, 'height': M.MH, 'tilewidth': TS, 'tileheight': TS,
        'infinite': False, 'compressionlevel': -1,
        'properties': [{'name': 'sombra_color', 'type': 'color', 'value': '#ff1c2440'},
                       {'name': 'sombra_opacidad', 'type': 'float', 'value': 0.22},
                       {'name': 'noche_color', 'type': 'color', 'value': '#ff2d3a5f'},
                       {'name': 'noche_oscuridad', 'type': 'float', 'value': 1.0}],
        'tilesets': [{'firstgid': 1, 'source': 'suelo/suelo.tsj'},
                     {'firstgid': first_obj, 'source': 'objetos/objetos.tsj'}],
        'layers': [
            {'id': 1, 'name': 'suelo', 'type': 'tilelayer', 'width': M.MW, 'height': M.MH, 'x': 0, 'y': 0,
             'opacity': 1, 'visible': True, 'data': data},
            {'id': 2, 'name': 'decoracion_suelo', 'type': 'objectgroup', 'draworder': 'topdown', 'x': 0, 'y': 0,
             'opacity': 1, 'visible': True, 'objects': decals},
            {'id': 3, 'name': 'objetos', 'type': 'objectgroup', 'draworder': 'topdown', 'x': 0, 'y': 0,
             'opacity': 1, 'visible': True, 'objects': objects},
            {'id': 4, 'name': 'marcas', 'type': 'objectgroup', 'draworder': 'topdown', 'x': 0, 'y': 0,
             'opacity': 1, 'visible': True,
             'objects': [{'id': oid, 'name': 'spawn', 'type': '', 'point': True, 'x': sx, 'y': sy,
                          'width': 0, 'height': 0, 'rotation': 0, 'visible': True}]},
        ],
        'nextlayerid': 5, 'nextobjectid': oid + 1,
    }
    if WRITE_MAP or not os.path.exists(OUT + '/mapa.tmj'):
        json.dump(tmj, open(OUT + '/mapa.tmj', 'w'), indent=1)
    else:
        print('mapa.tmj ya existe: no se sobrescribe (usa --mapa para regenerarlo)')
    return OUT, tmj, tsj, otsj


if __name__ == '__main__':
    out, tmj, tsj, otsj = export()
    print(out, len(tmj['layers'][2]['objects']), len(tmj['layers'][1]['objects']), otsj['tilecount'])
