"""Varia el tamano de los arboles y pinos ya puestos en mapa.tmj, sin tocar nada mas del mapa.

Cada arbol-ancho/alto/hiedra pasa a su version -chico, normal o -grande (las dibuja catalog.py).
La eleccion depende del id del objeto, asi que correrlo otra vez da el mismo resultado.
Los objetos quedan en el mismo lugar (el centro de la base no cambia).

Uso: python tools/mapa/variar_tamanos.py --forzar [--todo-normal]
  --todo-normal: vuelve todos a su tamano normal.

OJO: desde que los arboles crecieron y chocan con todo el ancho de la copa, export.py --mapa
ya elige el tamano de cada arbol al ponerlo (los pinos tienen sus propios modelos:
pino-chico, pino-mediano, pino, pino-alto, pino-grande; no los cambia este script), cuidando que su zona de choque no toque caminos
ni otros arboles. Este script cambia tamanos sin revisar eso, por eso pide --forzar.
"""
import json, os, sys, hashlib

ROOT = os.path.join(os.path.dirname(__file__), '..', '..', 'assets', 'mapa')
BASES = ['arbol-ancho', 'arbol-alto', 'arbol-hiedra']
# reparto: 30% chico, 40% normal, 30% grande
CHOICES = [(0.30, '-chico'), (0.70, ''), (1.00, '-grande')]


def base_of(name):
    for b in BASES:
        if name in (b, b + '-chico', b + '-grande'):
            return b
    return None


def main(normal=False):
    tmj_path = os.path.join(ROOT, 'mapa.tmj')
    tmj = json.load(open(tmj_path))
    ref = next(t for t in tmj['tilesets'] if t['source'].endswith('objetos.tsj'))
    tsj = json.load(open(os.path.join(ROOT, ref['source'])))
    by_name = {}
    for t in tsj['tiles']:
        nm = t['image'][:-4]
        by_name[nm] = t
    changed, count = 0, {}
    for L in tmj['layers']:
        if L['type'] != 'objectgroup':
            continue
        for o in L['objects']:
            b = base_of(o.get('name', ''))
            if not b:
                continue
            if normal:
                suf = ''
            else:
                r = int(hashlib.md5(f"{o['id']}".encode()).hexdigest()[:8], 16) / 0xffffffff
                suf = next(s for p, s in CHOICES if r <= p)
            nm = b + suf
            t = by_name.get(nm)
            if not t:
                sys.exit(f'Falta {nm} en objetos.tsj: corre primero python tools/mapa/export.py')
            new = dict(gid=ref['firstgid'] + t['id'], name=nm, width=t['imagewidth'], height=t['imageheight'])
            if any(o.get(k) != v for k, v in new.items()):
                o.update(new)
                changed += 1
            count[nm] = count.get(nm, 0) + 1
    json.dump(tmj, open(tmj_path, 'w'), indent=1)
    print(f'{changed} objetos cambiados:', ', '.join(f'{k} {v}' for k, v in sorted(count.items())))


if __name__ == '__main__':
    if '--forzar' not in sys.argv:
        sys.exit('Los tamanos ya los elige export.py --mapa sin tapar caminos. '
                 'Si igual quieres repartirlos de nuevo, usa --forzar.')
    main('--todo-normal' in sys.argv)
