"""Agrega al tileset los objetos del teleferico y de la cima, y pone la estacion de abajo en mapa.tmj (una sola vez).
Uso: python poner.py <carpeta con los PNG de telesilla.py> <assets/mapa> [--mapa]
No cambia el numero de ningun objeto que ya exista."""
import json, os, shutil, sys
import numpy as np
from PIL import Image, ImageDraw

SRC, ROOT = sys.argv[1:3]
# nombre: (choque [(x0,y0,x1,y1) en px desde el centro de la base; None = sin choque], sombra (ancho, alto, dx, dy) o None, otras propiedades)
D = {
    'telesilla': ([(-17, -12, 17, 0)], (96, 18, 8, -4), dict(puerta='BASE:-28,5,56,12', destino='cima')),
    'telesilla-cima': ([(-17, -12, 17, 0)], (96, 18, 8, -4), {}),
    'telesilla-poste': ([(-12, -9, 12, 0)], (64, 13, 8, -3), {}),
    'telesilla-plataforma': (None, None, dict(capa='suelo')),
    'letrero-cima': ([(-30, -7, 30, 0)], (72, 9, 5, -3), {}), 'letrero-pueblo': ([(-34, -7, 34, 0)], (80, 9, 5, -3), {}),
    'caseta-trineos': ([(-44, -26, 44, 0)], (112, 22, 9, -8), dict(luces='0,14,85,#ffc978,44')),
    'trineos-apilados': ([(-44, -22, 44, 0)], (104, 20, 6, -10), {}),
    'poste-salida': (None, None, {}),
    # las ventanas del pueblo a lo lejos, encendidas de noche (cima.py dice donde quedan)
    'cima-fondo': (None, None, dict(capa='suelo', luces='-726,-420,22,#ffc070,4;-696,-408,22,#ffc070,4;-664,-422,22,#ffc070,4;-636,-404,22,#ffc070,4;-608,-418,22,#ffc070,4;-673,-386,22,#ffc070,4;-630,-380,22,#ffc070,4;-715,-382,22,#ffc070,4')),
}
for n in range(1, 5): D[f'cartel-carrera-{n}'] = ([(-9, -6, 9, 0)], (32, 8, 4, -3), {})
IMG = {'telesilla-cima': 'telesilla'}
E = f'{ROOT}/objetos/'


def cargar(p): return json.load(open(p, encoding='utf8'))
def escribir(p, d): open(p, 'w', encoding='utf8', newline='').write(json.dumps(d, ensure_ascii=False, indent=1))


def main():
    O, S = cargar(E + 'objetos.tsj'), cargar(E + 'sombras.tsj')
    nombre = lambda t: next((p['value'] for p in t.get('properties', []) if p['name'] == 'nombre'), '')
    ya = {nombre(t): t for t in O['tiles']}; yas = {t['image']: t for t in S['tiles']}
    for n, (ch, so, ex) in D.items():
        img = IMG.get(n, n)
        if os.path.exists(f'{SRC}/{img}.png'): shutil.copyfile(f'{SRC}/{img}.png', E + img + '.png')
        w, h = Image.open(E + img + '.png').size
        pr = [('nombre', 'string', n), ('capa', 'string', ex.get('capa', 'objeto'))]
        if so:
            sw, sh, dx, dy = so; f = f'{n}-sombra.png'
            im = Image.new('RGBA', (sw, sh)); ImageDraw.Draw(im).ellipse((0, 0, sw - 1, sh - 1), fill=(28, 36, 64, 255)); im.save(E + f)
            pr += [('sombra', 'string', f), ('sombra_x', 'float', dx - sw / 2), ('sombra_y', 'int', dy - sh // 2 + 2)]
            if f not in yas:
                t = {'id': max(x['id'] for x in S['tiles']) + 1, 'image': f}; S['tiles'].append(t); yas[f] = t
            yas[f].update(imagewidth=sw, imageheight=sh)
        for k in ('luces', 'puerta', 'destino'):
            if k in ex:
                v = ex[k]
                if v.startswith('BASE:'):
                    x, y, ww, hh = map(int, v[5:].split(',')); v = f'{w / 2 + x:g},{h + y},{ww},{hh}'
                pr.append((k, 'string', v))
        if n not in ya:
            t = {'id': max(x['id'] for x in O['tiles']) + 1}; O['tiles'].append(t); ya[n] = t
        t = ya[n]; t.update(image=img + '.png', imagewidth=w, imageheight=h, properties=[{'name': a, 'type': b, 'value': c} for a, b, c in pr])
        if ch:
            t['objectgroup'] = {'type': 'objectgroup', 'draworder': 'index', 'name': '', 'opacity': 1, 'visible': True, 'x': 0, 'y': 0,
                                'objects': [{'id': i + 1, 'name': 'choque', 'type': '', 'x': w / 2 + a, 'y': h + b, 'width': c - a, 'height': d - b, 'rotation': 0, 'visible': True} for i, (a, b, c, d) in enumerate(ch)]}
    for T in (O, S):
        T['tilecount'] = len(T['tiles']); T['tilewidth'] = max(t['imagewidth'] for t in T['tiles']); T['tileheight'] = max(t['imageheight'] for t in T['tiles'])
    escribir(E + 'objetos.tsj', O); escribir(E + 'sombras.tsj', S)
    print(len(D), 'objetos en el tileset')
    if '--mapa' in sys.argv: abajo(O, S, nombre)


QUITA = [420 + 0, 436, 422, 441, 440, 456, 447, 1047, 363, 1072, 383, 400, 452, 1083, 1137, 1138]
def abajo(O, S, nombre):
    """la estacion en mapa.tmj: quita lo que estorbaba (con su sombra) y pone la telesilla, el poste, la plataforma y el letrero"""
    p = f'{ROOT}/mapa.tmj'; m = cargar(p); L = {l['name']: l for l in m['layers']}
    if 'telesilla' in L: return print('mapa.tmj ya tiene la telesilla: no se toca')
    g0, gs = [t['firstgid'] for t in m['tilesets'] if 'objetos.tsj' in t['source']][0], [t['firstgid'] for t in m['tilesets'] if 'sombras' in t['source']][0]
    porid = {t['id']: t for t in O['tiles']}; porn = {nombre(t): t for t in O['tiles']}; sid = {t['id']: t['image'] for t in S['tiles']}; sn = {t['image']: t['id'] for t in S['tiles']}
    quita = set(QUITA) - {420}
    for o in [o for l in ('objetos', 'guirnaldas') for o in L[l]['objects'] if o['id'] in quita]:
        for l in ('objetos', 'guirnaldas'): L[l]['objects'] = [q for q in L[l]['objects'] if q['id'] != o['id']]
        if 'gid' not in o: print('  quita guirnalda', o['id']); continue
        t = porid[o['gid'] - g0]; pr = {q['name']: q['value'] for q in t['properties']}
        cerca = [(abs(q['x'] - o['x'] - pr['sombra_x']) + abs(q['y'] - o['y'] - pr['sombra_y']), q['id']) for q in L['sombras']['objects'] if sid[q['gid'] - gs] == pr.get('sombra')]
        d = min(cerca) if cerca else (999, 0)
        if d[0] < 20: L['sombras']['objects'] = [q for q in L['sombras']['objects'] if q['id'] != d[1]]
        print('  quita', nombre(t), (o['x'], o['y']), 'y su sombra' if d[0] < 20 else '(sin sombra cerca)')
    def base(**k):
        i = m['nextobjectid']; m['nextobjectid'] += 1
        return {'id': i, 'name': '', 'type': '', 'opacity': 1, 'rotation': 0, 'visible': True, **k}
    def pon(n, x, y):
        t = porn[n]; pr = {q['name']: q['value'] for q in t['properties']}
        L['decoracion_suelo' if pr['capa'] == 'suelo' else 'objetos']['objects'].append(base(gid=g0 + t['id'], x=x, y=y, width=t['imagewidth'], height=t['imageheight']))
        if 'sombra' in pr:
            s = next(q for q in S['tiles'] if q['image'] == pr['sombra'])
            L['sombras']['objects'].append(base(gid=gs + s['id'], x=x + pr['sombra_x'], y=y + pr['sombra_y'], width=s['imagewidth'], height=s['imageheight']))
    x, y = 122, 744
    pon('telesilla-plataforma', x, y + 46); pon('telesilla', x, y); pon('telesilla-poste', 34, 628); pon('letrero-cima', 226, 768); pon('farol', 26, 752)
    capa = {'draworder': 'topdown', 'id': m['nextlayerid'], 'name': 'telesilla', 'opacity': 1, 'type': 'objectgroup', 'visible': True, 'x': 0, 'y': 0,
            'objects': [base(name='telesilla', x=x, y=y - 104, width=0, height=0, polyline=[{'x': 0, 'y': 0}, {'x': 34 - x, 'y': 628 - 118 - (y - 104)}, {'x': -190, 'y': -330}], properties=[{'name': 'altos', 'type': 'string', 'value': '104,118,118'}])]}
    m['nextlayerid'] += 1; m['layers'].insert([l['name'] for l in m['layers']].index('marcas'), capa)
    escribir(p, m); print('mapa.tmj: estacion en', (x, y))


main()
