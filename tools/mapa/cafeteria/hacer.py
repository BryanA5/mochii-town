"""Rehace los muebles de la cafeteria (desde la raiz del proyecto):
    python tools/mapa/cafeteria/hacer.py           -> muebles al tileset 'objetos' (los generados por furn1/2/3.py y,
                                                      encima, los redibujados de objetos_referencia/cafeteria_referencia,
                                                      ver referencias.py). Si un mueble cambia de tamano, sus copias ya
                                                      puestas en los mapas se ajustan (si no las habias escalado a mano).
    python tools/mapa/cafeteria/hacer.py --todo    -> ademas el tileset del interior, la fachada y el interior.tmj
                                                      (OJO: --todo rehace interiores/cafeteria.tmj y pierde lo que
                                                      cambiaste a mano en Tiled)."""
import glob, json, os, shutil, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
MAPA = os.path.join(ROOT, 'assets', 'mapa')
OBJ = os.path.join(MAPA, 'objetos')
py = sys.executable
run = lambda *a: subprocess.run([py, *a], check=True, cwd=HERE)
TODO = '--todo' in sys.argv
if TODO:
    run('tiles.py', os.path.join(MAPA, 'interiores'))
sys.path.insert(0, HERE)
import furn1, furn2, furn3
tsp = os.path.join(OBJ, 'objetos.tsj')
antes = {t['image']: (t['imagewidth'], t['imageheight']) for t in json.load(open(tsp, encoding='utf8'))['tiles']}
tmp = tempfile.mkdtemp()
src = os.path.join(tmp, 'propios'); os.makedirs(src)
for mod in (furn1, furn2, furn3):
    for name, fn in mod.OBJS.items():
        img, cfg = fn()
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
if TODO:
    est = os.path.join(ROOT, 'assets', 'Estructuras')
    srcimg = next(os.path.join(est, f) for f in os.listdir(est) if f.lower().startswith('cafeter') and f.lower().endswith('.png'))
    run('exterior.py', srcimg, OBJ)
    run('colocar.py', MAPA)
    run('interior.py', MAPA)
print('listo: npm run map:import')
