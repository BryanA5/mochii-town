"""Rehace los muebles de la cafeteria (desde la raiz del proyecto):
    python tools/mapa/cafeteria/hacer.py           -> muebles al tileset 'objetos' (los generados por furn1..6.py: los de
                                                      furn4/5/6 son la version 2 y reemplazan a los de igual nombre; y,
                                                      encima, los redibujados de objetos_referencia/cafeteria_referencia,
                                                      ver referencias.py). Si un mueble cambia de tamano, sus copias ya
                                                      puestas en los mapas se ajustan (si no las habias escalado a mano).
    python tools/mapa/cafeteria/hacer.py --todo    -> ademas el tileset del interior, la fachada y el interior.tmj
                                                      (OJO: --todo rehace interiores/cafeteria.tmj y pierde lo que
                                                      cambiaste a mano en Tiled).
Siempre redibuja las caras de muro de interior.png (muros.py) y ajusta las sombras ya puestas en la capa "sombras"
de los mapas si la sombra de un mueble cambio de tamano (sombras_ajustar.py)."""
import glob, json, os, shutil, subprocess, sys, tempfile
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
MAPA = os.path.join(ROOT, 'assets', 'mapa')
OBJ = os.path.join(MAPA, 'objetos')
py = sys.executable
run = lambda *a: subprocess.run([py, *a], check=True, cwd=HERE)
TODO = '--todo' in sys.argv
if TODO:
    run('tiles.py', os.path.join(MAPA, 'interiores'))
run('muros.py', os.path.join(MAPA, 'interiores', 'interior.png'))
sys.path.insert(0, HERE)
import furn1, furn2, furn3, furn4, furn5, furn6
tsp = os.path.join(OBJ, 'objetos.tsj')
antes = {t['image']: (t['imagewidth'], t['imageheight']) for t in json.load(open(tsp, encoding='utf8'))['tiles']}
antes_sombra = {f: Image.open(os.path.join(OBJ, f)).size for f in os.listdir(OBJ) if f.endswith('-sombra.png')}
tmp = tempfile.mkdtemp()
src = os.path.join(tmp, 'propios'); os.makedirs(src)
for mod in (furn1, furn2, furn3, furn4, furn5, furn6):
    for name, fn in mod.OBJS.items():
        img, cfg = fn()
        for old in glob.glob(os.path.join(src, name + '.png')) + glob.glob(os.path.join(src, name + '-[0-9].png')):
            os.remove(old)
        if isinstance(img, list):                          # animado: nombre-1.png, nombre-2.png, ...
            for k, im in enumerate(img):
                im.save(os.path.join(src, f'{name}-{k + 1}.png'))
        else:
            img.save(os.path.join(src, name + '.png'))
        json.dump(cfg, open(os.path.join(src, name + '.json'), 'w'))
ref = os.path.join(MAPA, 'objetos_referencia', 'cafeteria_referencia')
if os.path.isdir(ref):
    run('referencias.py', ref, src)                        # los dibujos del usuario reemplazan a los generados
shutil.copytree(OBJ, os.path.join(tmp, 'objetos'))
run(os.path.join(HERE, '..', 'agregar_objeto.py'), tmp)
for f in os.listdir(os.path.join(tmp, 'objetos')):
    shutil.copy2(os.path.join(tmp, 'objetos', f), os.path.join(OBJ, f))
shutil.rmtree(tmp, ignore_errors=True)
# copias ya puestas: si tenian el tamano viejo (sin escalar), toman el nuevo
ts = json.load(open(tsp, encoding='utf8'))
nuevo = {t['id']: (t['image'], t['imagewidth'], t['imageheight']) for t in ts['tiles']}
for tmj in [os.path.join(MAPA, 'mapa.tmj')] + glob.glob(os.path.join(MAPA, 'interiores', '*.tmj')):
    m = json.load(open(tmj, encoding='utf8'))
    ref_ts = next((t for t in m['tilesets'] if t['source'].endswith('objetos.tsj')), None)
    if not ref_ts:
        continue
    n = 0
    for L in m['layers']:
        for o in L.get('objects', []):
            g = (o.get('gid', 0) & 0x0fffffff) - ref_ts['firstgid']
            if g not in nuevo:
                continue
            img, w, h = nuevo[g]
            if img in antes and (round(o.get('width', 0)), round(o.get('height', 0))) == antes[img] and antes[img] != (w, h):
                o['width'], o['height'] = w, h; n += 1
    if n:
        json.dump(m, open(tmj, 'w', encoding='utf8'), indent=1, ensure_ascii=False)
    print(os.path.basename(tmj), ':', n, 'copias ajustadas al tamano nuevo')
sys.path.insert(0, os.path.join(HERE, '..'))
import sombras_a_capa
sombras_a_capa.tileset_sombras(OBJ)                        # sombras nuevas al tileset 'sombras'
json.dump(antes_sombra, open(os.path.join(tmp_s := tempfile.mkdtemp(), 'antes.json'), 'w'))
run('sombras_ajustar.py', os.path.join(tmp_s, 'antes.json'), os.path.join(MAPA, 'mapa.tmj'),
    *glob.glob(os.path.join(MAPA, 'interiores', '*.tmj')))
if TODO:
    est = os.path.join(ROOT, 'assets', 'Estructuras')
    srcimg = next(os.path.join(est, f) for f in os.listdir(est) if f.lower().startswith('cafeter') and f.lower().endswith('.png'))
    run('exterior.py', srcimg, OBJ)
    run('colocar.py', MAPA)
    run('interior.py', MAPA)
print('listo: npm run map:import')
