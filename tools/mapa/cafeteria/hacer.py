"""Hace todo lo de la cafeteria (desde la raiz del proyecto):
    python tools/mapa/cafeteria/hacer.py            -> tileset de interior, muebles, fachada e interior
    python tools/mapa/cafeteria/hacer.py --mapa     -> ademas pone la fachada en mapa.tmj (ya esta puesta: no hace falta)
1. tiles.py      -> assets/mapa/interiores/interior.png + interior.tsj (pisos y muros)
2. furn1/2/3.py  -> los muebles como objetos del tileset 'objetos' (via agregar_objeto.py, cada uno con su .json)
3. exterior.py   -> assets/mapa/objetos/cafeteria.png (de assets/Estructuras/Cafeteria nevada de estilo pixel art.png)
4. colocar.py    -> la fachada en objetos.tsj (choques, puerta, luces); con --mapa tambien en mapa.tmj
5. interior.py   -> assets/mapa/interiores/cafeteria.tmj (el salon y la cocina amueblados)"""
import json, os, shutil, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
MAPA = os.path.join(ROOT, 'assets', 'mapa')
py = sys.executable
run = lambda *a: subprocess.run([py, *a], check=True, cwd=HERE)
run('tiles.py', os.path.join(MAPA, 'interiores'))
sys.path.insert(0, HERE)
import furn1, furn2, furn3
tmp = tempfile.mkdtemp()
os.makedirs(os.path.join(tmp, 'propios'))
os.symlink(os.path.join(MAPA, 'objetos'), os.path.join(tmp, 'objetos'), target_is_directory=True) if os.name != 'nt' else None
for mod in (furn1, furn2, furn3):
    for name, fn in mod.OBJS.items():
        img, cfg = fn()
        img.save(os.path.join(tmp, 'propios', name + '.png'))
        json.dump(cfg, open(os.path.join(tmp, 'propios', name + '.json'), 'w'))
if os.name == 'nt':   # en Windows sin enlaces: se trabaja en una copia de objetos/ y se devuelve
    shutil.copytree(os.path.join(MAPA, 'objetos'), os.path.join(tmp, 'objetos'))
run(os.path.join(HERE, '..', 'agregar_objeto.py'), tmp)
if os.name == 'nt':
    for f in os.listdir(os.path.join(tmp, 'objetos')):
        shutil.copy2(os.path.join(tmp, 'objetos', f), os.path.join(MAPA, 'objetos', f))
shutil.rmtree(tmp, ignore_errors=True)
est = os.path.join(ROOT, 'assets', 'Estructuras')
src = next(os.path.join(est, f) for f in os.listdir(est) if f.lower().startswith('cafeter') and f.lower().endswith('.png'))
run('exterior.py', src, os.path.join(MAPA, 'objetos'))
run('colocar.py', MAPA, *(['--mapa'] if '--mapa' in sys.argv else []))
run('interior.py', MAPA)
print('listo: npm run map:import')
