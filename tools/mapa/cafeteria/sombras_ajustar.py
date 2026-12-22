"""Si la sombra de un mueble cambio de tamano, ajusta las copias ya puestas en la capa "sombras" de los mapas
(solo las que tenian el tamano viejo, sin escalar a mano), manteniendo su centro. Tambien mueve el tileset de
sombras a firstgid 1000 si estaba antes (para que no choque con objetos nuevos del tileset 'objetos').
Uso: python sombras_ajustar.py antes.json mapa.tmj [otros.tmj ...]   (antes.json: {imagen: [w, h]})"""
import json, os, sys

FIRST = 1000


def png_size(p):
    with open(p, 'rb') as f:
        b = f.read(24)
    return int.from_bytes(b[16:20], 'big'), int.from_bytes(b[20:24], 'big')


def main(antes_p, tmjs):
    antes = json.load(open(antes_p))
    for tmj in tmjs:
        d = os.path.dirname(os.path.abspath(tmj))
        m = json.load(open(tmj, encoding='utf8'))
        ref = next((t for t in m['tilesets'] if t['source'].endswith('sombras.tsj')), None)
        if not ref:
            continue
        cambios = 0
        if ref['firstgid'] < FIRST:
            old = ref['firstgid']
            for L in m['layers']:
                if L.get('name') != 'sombras':
                    continue
                for o in L.get('objects', []):
                    g = o.get('gid', 0)
                    flags, gid = g & ~0x0fffffff, g & 0x0fffffff
                    if gid >= old:
                        o['gid'] = flags | (gid - old + FIRST)
            ref['firstgid'] = FIRST
            cambios += 1
        ts = json.load(open(os.path.join(d, ref['source'])))
        img = {t['id'] + FIRST: t['image'] for t in ts['tiles']}
        objdir = os.path.dirname(os.path.join(d, ref['source']))
        for L in m['layers']:
            if L.get('name') != 'sombras':
                continue
            for o in L.get('objects', []):
                f = img.get(o.get('gid', 0) & 0x0fffffff)
                if not f or f not in antes:
                    continue
                ow, oh = antes[f]
                nw, nh = png_size(os.path.join(objdir, f))
                if (ow, oh) == (nw, nh) or (round(o.get('width', 0)), round(o.get('height', 0))) != (ow, oh):
                    continue
                o['x'] = round(o['x'] + (ow - nw) / 2); o['y'] = round(o['y'] + (oh - nh) / 2)
                o['width'], o['height'] = nw, nh
                cambios += 1
        if cambios:
            json.dump(m, open(tmj, 'w', encoding='utf8'), indent=1, ensure_ascii=False)
        print(os.path.basename(tmj), ':', cambios, 'sombras ajustadas')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2:])
