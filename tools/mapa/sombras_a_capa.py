"""Pasa las sombras de los objetos a una capa de Tiled ("sombras") para moverlas, escalarlas o borrarlas a mano,
y agrega una capa "choques" vacia para dibujar rectangulos de choque extra.
- Crea/actualiza objetos/sombras.tsj: un tileset con TODAS las imagenes *-sombra.png (se colocan por su esquina
  de arriba a la izquierda).
- Por cada objeto del mapa que tenga sombra (propiedad "sombra" de su casilla) pone esa sombra en la capa "sombras"
  donde se dibujaba. Desde ahi la sombra es independiente: el juego ya no usa la propiedad de la casilla en ese mapa.
- Si el mapa ya tiene la capa "sombras", no vuelve a pasar nada (solo actualiza el tileset).
Uso: python tools/mapa/sombras_a_capa.py assets/mapa/mapa.tmj [assets/mapa/interiores/cafeteria.tmj ...]"""
import json, os, sys

FIRST_SOMBRAS = 1000
SHADOW_ALPHA = 0.45


def png_size(p):
    with open(p, 'rb') as f:
        b = f.read(24)
    return int.from_bytes(b[16:20], 'big'), int.from_bytes(b[20:24], 'big')


def tileset_sombras(objdir):
    files = sorted(f for f in os.listdir(objdir) if f.endswith('-sombra.png'))
    tsp = os.path.join(objdir, 'sombras.tsj')
    old = json.load(open(tsp)) if os.path.exists(tsp) else {'tiles': []}
    ids = {t['image']: t['id'] for t in old['tiles']}
    nid = max(ids.values(), default=-1) + 1
    tiles = []
    for f in files:
        if f not in ids:
            ids[f] = nid; nid += 1
        w, h = png_size(os.path.join(objdir, f))
        tiles.append({'id': ids[f], 'image': f, 'imagewidth': w, 'imageheight': h})
    tiles.sort(key=lambda t: t['id'])
    ts = {'type': 'tileset', 'version': '1.10', 'tiledversion': '1.10.2', 'name': 'sombras', 'columns': 0,
          'grid': {'orientation': 'orthogonal', 'width': 1, 'height': 1}, 'margin': 0, 'spacing': 0,
          'objectalignment': 'topleft', 'tilecount': len(tiles),
          'tilewidth': max(t['imagewidth'] for t in tiles), 'tileheight': max(t['imageheight'] for t in tiles), 'tiles': tiles}
    json.dump(ts, open(tsp, 'w'), indent=1)
    return ids


def migrar(tmj_path):
    d = os.path.dirname(os.path.abspath(tmj_path))
    m = json.load(open(tmj_path, encoding='utf8'))
    obj_ref = next(t for t in m['tilesets'] if t['source'].endswith('objetos.tsj'))
    objdir = os.path.dirname(os.path.join(d, obj_ref['source']))
    ids = tileset_sombras(objdir)
    rel = os.path.relpath(os.path.join(objdir, 'sombras.tsj'), d).replace('\\', '/')
    if not any(t['source'].endswith('sombras.tsj') for t in m['tilesets']):
        m['tilesets'].append({'firstgid': FIRST_SOMBRAS, 'source': rel})
    names = [L['name'] for L in m['layers']]
    nxt = max([L['id'] for L in m['layers']] + [0]) + 1
    if 'choques' not in names:
        m['layers'].append({'id': nxt, 'name': 'choques', 'type': 'objectgroup', 'draworder': 'topdown', 'opacity': 0.6,
                            'visible': True, 'x': 0, 'y': 0, 'color': '#ff3030', 'objects': [],
                            'properties': [{'name': 'ayuda', 'type': 'string', 'value': 'Rectangulos (R) = zonas de choque extra'}]})
        nxt += 1
    if 'sombras' in names:
        json.dump(m, open(tmj_path, 'w', encoding='utf8'), indent=1, ensure_ascii=False)
        print(tmj_path, ': ya tenia capa sombras (solo se actualizo el tileset)')
        return
    ots = json.load(open(os.path.join(d, obj_ref['source']), encoding='utf8'))
    info = {t['id'] + obj_ref['firstgid']: t for t in ots['tiles']}
    nid = m.get('nextobjectid', 1)
    sh = []
    for L in m['layers']:
        if L['type'] != 'objectgroup':
            continue
        for o in L.get('objects', []):
            t = info.get(o.get('gid', 0) & 0x0fffffff)
            if not t:
                continue
            tp = {p['name']: p['value'] for p in t.get('properties', [])}
            if not tp.get('sombra') or tp['sombra'] not in ids:
                continue
            sx = o['width'] / t['imagewidth'] if o.get('width') else 1
            sy = o['height'] / t['imageheight'] if o.get('height') else 1
            w, h = png_size(os.path.join(objdir, tp['sombra']))
            sh.append({'id': nid, 'gid': FIRST_SOMBRAS + ids[tp['sombra']], 'name': '', 'type': '',
                       'x': round(o['x'] + float(tp.get('sombra_x', 0)) * sx), 'y': round(o['y'] + float(tp.get('sombra_y', 0)) * sy),
                       'width': round(w * sx), 'height': round(h * sy), 'rotation': 0, 'visible': True})
            nid += 1
    m['nextobjectid'] = nid
    layer = {'id': nxt, 'name': 'sombras', 'type': 'objectgroup', 'draworder': 'topdown', 'opacity': SHADOW_ALPHA,
             'visible': True, 'x': 0, 'y': 0, 'objects': sh}
    # justo encima del suelo (debajo de decoracion_suelo y objetos)
    pos = next(i for i, L in enumerate(m['layers']) if L['type'] == 'tilelayer') + 1
    m['layers'].insert(pos, layer)
    m['nextlayerid'] = max(L['id'] for L in m['layers']) + 1
    json.dump(m, open(tmj_path, 'w', encoding='utf8'), indent=1, ensure_ascii=False)
    print(tmj_path, ':', len(sh), 'sombras pasadas a la capa "sombras"')


if __name__ == '__main__':
    for p in sys.argv[1:]:
        migrar(p)
