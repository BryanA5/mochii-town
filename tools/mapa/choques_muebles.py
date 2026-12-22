"""Choques de las mesas, la vitrina, los sofás de la cafetería y las paredes de la colina en objetos.tsj.
python tools/mapa/choques_muebles.py assets/mapa
Solo hace falta si se regenera el tileset (hacer.py, export.py). Después: npm run map:choques y npm run map:import."""
import json, sys
P=sys.argv[1]+'/objetos/objetos.tsj'; raw=open(P,encoding='utf8').read(); d=json.loads(raw)
by={}
for t in d['tiles']:
    p={q['name']:q['value'] for q in t['properties']}; by[p['nombre']]=t
def ch(n,*rs):
    t=by[n]; g=t.get('objectgroup')
    if not g: g=t['objectgroup']={"draworder":"index","name":"","objects":[],"opacity":1,"type":"objectgroup","visible":True,"x":0,"y":0}
    g['objects']=[{"height":h,"id":i+1,"name":"choque","rotation":0,"type":"","visible":True,"width":w,"x":x,"y":y} for i,(x,y,w,h) in enumerate(rs)]
def pr(n,**k):
    t=by[n]
    for a,v in k.items():
        t['properties']=[q for q in t['properties'] if q['name']!=a]
        if v is not None: t['properties'].append({"name":a,"type":"bool" if isinstance(v,bool) else "int","value":v})
    t['properties'].sort(key=lambda q:q['name'])
for n,t in by.items():
    if n.startswith('colina-pared') or n.startswith('colina-diagonal'):
        r=t['objectgroup']['objects'][0]; b=r['y']+r['height']; ch(n,(r['x'],1,r['width'],b-1))
ch('colina-escalera',(0,1,7,101),(57,1,7,101))
ch('mesa-redonda',(-1,1,64,52)); ch('mesa-redonda-mantel',(-1,1,66,51)); ch('mesa-ovalada',(-2,1,48,62))
for n in('mesa-redonda','mesa-redonda-mantel','mesa-ovalada'): pr(n,orden_y=None,mesa=True)
ch('vitrina-pasteles',(-3,2,108,66)); ch('mostrador',(-3,2,176,60)); ch('mesa-cocina',(-3,2,156,45))
ch('reservado-der',(0,2,8,86),(8,2,26,8),(8,78,26,10)); ch('reservado-izq',(26,2,8,86),(0,2,26,8),(0,78,26,10))
for n in('reservado-der','reservado-izq'): pr(n,orden_y=-78)
json.dump(d,open(P,'w',encoding='utf8'),indent=1,ensure_ascii=False)
