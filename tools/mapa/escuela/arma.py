"""Arma la escuela: python tools/mapa/escuela/arma.py  -> dibuja los muebles y escribe objetos/escuela.tsj e interiores/escuela-suelo.*.
Con --mapa también (re)hace interiores/escuela.tmj: se pierde lo que se haya cambiado a mano en Tiled."""
import json,sys,os
from base import *
import muebles
M='assets/mapa/'
def P(k): return [{'name':a,'type':'bool' if isinstance(v,bool) else 'string' if isinstance(v,str) else 'int' if isinstance(v,int) else 'float','value':v} for a,v in k.items()]
# ---------------- tileset de muebles
ID={}; tiles=[]
fw,fh=Image.open(D+'escuela.png').size
# la fachada: hueco de choque en la puerta, y su puerta lleva a la escuela
dx0,dx1=184,228
OUT['escuela']=dict(size=(fw,fh),fachada=1)
for n,o in OUT.items():
    w,h=o['size']; pr=dict(nombre=n,capa='suelo' if o.get('flat') else 'objeto'); i=len(tiles); ID[n]=i
    if 'sombra' in o: pr.update(sombra=n+'-sombra.png',sombra_x=-o['sombra'][0]/2,sombra_y=-(o['sombra'][1]//2+2))
    if o.get('orden') is not None: pr['orden_y']=o['orden']
    for k in('luces','uso','cosa','asiento','marcador'): 
        if o.get(k) is not None: pr[k]=o[k]
    for k in('mesa','pizarra'):
        if o.get(k): pr[k]=','.join(map(str,o[k]))
    if o.get('asientos'): pr['asientos']=o['asientos']
    if o.get('aro'): # medido en el lienzo entero: se pasa a la imagen recortada
        a=[float(v) for v in o['aro'].split(',')]; ox,oy=o['off']; pr['aro']=f"{a[0]-ox:g},{a[1]-oy:g},{a[2]-ox:g},{a[3]-oy:g}"
    ch=[o['choque']] if o.get('choque') else []
    if o.get('fachada'):
        pr.update(puerta=f'{dx0},{fh-20},{dx1-dx0},18',destino='escuela',luces='-52,8,70,#ffc978,64;52,8,70,#ffc978,64;-140,6,60,#8fc7ff,40;-92,6,60,#8fc7ff,40;92,6,60,#8fc7ff,40;140,6,60,#8fc7ff,40')
        ch=[(14,fh-108,dx0-14,108),(dx1,fh-108,fw-14-dx1,108),(dx0,fh-108,dx1-dx0,88)]
    t=dict(id=i,image=n+'.png',imagewidth=w,imageheight=h,properties=P(pr))
    if ch: t['objectgroup']=dict(draworder='index',id=2,name='',opacity=1,type='objectgroup',visible=True,x=0,y=0,objects=[dict(id=k+1,name='choque',type='',x=x,y=y,width=cw,height=c,rotation=0,visible=True) for k,(x,y,cw,c) in enumerate(ch)])
    tiles.append(t)
json.dump(dict(type='tileset',version='1.10',tiledversion='1.11.0',name='escuela',tilewidth=max(t['imagewidth'] for t in tiles),tileheight=max(t['imageheight'] for t in tiles),tilecount=len(tiles),columns=0,margin=0,spacing=0,objectalignment='bottom',grid=dict(orientation='orthogonal',width=1,height=1),tiles=tiles),open(M+'objetos/escuela.tsj','w'),ensure_ascii=False,indent=1)
# ---------------- pisos y muros
def tile(fn): a=Art(32,32,1.0); a.new(); fn(a); a.end(outline=False); return a.img()
def losa(c,li,sh): return lambda a:(a.f(R(0,0,32,32),c),a.on(R(0,0,32,1),li),a.on(R(0,0,1,32),li),a.on(R(0,31,32,32),sh),a.on(R(31,0,32,32),sh),a.on(R(4,4,10,5),li),a.on(R(4,5,5,8),li),a.on(R(20,24,27,25),sh))
def tablas(c,li,sh,k,alto=8):
    def g(a):
        a.f(R(0,0,32,32),c)
        for j,y in enumerate(range(0,32,alto)):
            if (j+k)%3==0: a.on(R(0,y,32,y+alto),mix(c,li,.35))
            a.on(R(0,y,32,y+1),mix(c,li,.6)).on(R(0,y+alto-1,32,y+alto),sh); x=(j*13+k*9)%32; a.on(R(x,y,x+1,y+alto-1),sh).on(R((x+9)%28,y+3,(x+9)%28+5,y+4),mix(c,sh,.5))
    return g
def espiga(c,li,sh,k):
    def g(a):
        a.f(R(0,0,32,32),c)
        for x in(0,16):
            for y in(0,16):
                if (x//16+y//16+k)%2: [a.on(R(x,y+q,x+16,y+q+1),sh) for q in(3,7,11,15)]; a.on(R(x,y,x+16,y+1),li)
                else: [a.on(R(x+q,y,x+q+1,y+16),sh) for q in(3,7,11,15)]; a.on(R(x,y,x+1,y+16),li)
    return g
def goma(k):
    def g(a):
        a.f(R(0,0,32,32),'#47566b')
        for i in range(9): x=(i*11+k*5)%31; y=(i*17+k*7)%31; a.on(R(x,y,x+1,y+1),'#5a6b82').on(R((x+13)%31,(y+9)%31,(x+13)%31+1,(y+9)%31+1),'#3a475a')
    return g
CAP,CAPL,CAPD='#8d5a44','#a87258','#4e2c30'
def muro(top,bot,c,raya,zoc,zl,zd,dib=None,zh=14):
    """cara de un muro: c el papel, raya sus franjas, zoc el zócalo (con su luz y su sombra)."""
    def g(a):
        a.f(R(0,0,32,32),c)
        if raya: [a.on(R(x,0,x+8,32),raya) for x in(0,16)]
        if dib: dib(a)
        if top: a.on(R(0,0,32,8),CAP).on(R(0,0,32,1),CAPL).on(R(0,7,32,8),CAPD).on(R(0,8,32,11),mix(c,'#ffffff',.55)).on(R(0,11,32,13),mix(c,'#3a1c18',.3))
        if bot:
            y=28-zh; a.on(R(0,y-3,32,y),zl).on(R(0,y,32,28),zoc).on(R(0,y,32,y+1),zd)
            for x in(0,16): a.on(R(x,y+1,x+1,28),zd).on(R(x+1,y+1,x+2,28),mix(zoc,zl,.5))
            a.on(R(0,28,32,32),zd).on(R(0,28,32,29),zl)
    return g
def ladrillo(top,bot):
    def g(a):
        a.f(R(0,0,32,32),'#c9836a')
        for y in range(0,32,8):
            a.on(R(0,y+7,32,y+8),'#a2604e'); [a.on(R(x,y,x+1,y+8),'#a2604e') for x in range(8*(y//8%2),32,16)]; a.on(R(1,y,32,y+1),'#d99a80')
        if top: a.on(R(0,0,32,8),CAP).on(R(0,0,32,1),CAPL).on(R(0,7,32,8),CAPD)
        if bot: a.on(R(0,4,32,29),'#3f6fb5').on(R(0,4,32,6),'#74a3e0').on(R(0,27,32,29),'#27477f').on(R(0,29,32,32),'#3a2a30'); [a.on(R(x,4,x+1,29),'#27477f').on(R(x+1,6,x+2,27),'#5b8ad0') for x in(0,16)]
    return g
damasco=lambda a:[a.on(P2([(x,y-4),(x+3,y),(x,y+4),(x-3,y)]),'#3a6a58') for x,y in((8,8),(24,24))]
from pix import P as P2
def cap(l,r,b,t=0):
    """remates vistos desde arriba: l, r, b, t = qué borde da al vacío o al piso."""
    def g(a):
        x0,x1,y1=(8 if l else 0),(24 if r else 32),(20 if b else 32); a.f(R(x0,0,x1,y1),CAP)
        if l: a.on(R(x0,0,x0+1,y1),CAPL)
        a.on(R(x1-1,0,x1,y1),CAPD) if r else None
        if b: a.on(R(x0,y1-2,x1,y1),CAPD).on(R(x0,0,x1,1),CAPL)
    return g
def vert(a): a.f(R(0,0,32,32),CAP).on(R(0,0,1,32),CAPD).on(R(1,0,3,32),CAPL).on(R(29,0,32,32),mix(CAP,CAPD,.45)).on(R(31,0,32,32),CAPD)
T=[('piso-pasillo-1','piedra',tile(losa('#eee3cf','#fbf4e6','#d3c4a8'))),('piso-pasillo-2','piedra',tile(losa('#a9c4d6','#c3d8e6','#86a5ba'))),
 ('piso-aula-1','madera',tile(tablas('#d6a066','#efc48d','#b27c44',0))),('piso-aula-2','madera',tile(tablas('#d6a066','#efc48d','#b27c44',1))),
 ('piso-arte-1','piedra',tile(losa('#e8e4ee','#f8f6fb','#cbc4d8'))),('piso-arte-2','piedra',tile(losa('#d9d2e6','#ece7f4','#bbb1cf'))),
 ('piso-biblioteca-1','madera',tile(espiga('#8a5236','#a86a48','#6d3d28',0))),('piso-biblioteca-2','madera',tile(espiga('#8a5236','#a86a48','#6d3d28',1))),
 ('piso-gimnasio-1','piedra',tile(goma(0))),('piso-gimnasio-2','piedra',tile(goma(1)))]
B='1'*16
for n,args in(('pasillo',('#f6e3b8','#f1d9a6','#3f8f8a','#e9f3ec','#2a6663')),('aula',('#cfe6ee','#c3dde8','#b5733f','#f3cb8c','#844b28')),('arte',('#f3d3df','#edc6d5','#f6efe6','#ffffff','#c9b7c4')),('biblioteca',('#2f5a4c','#2b5346','#7a4630','#b5733f','#4a2620',damasco,20))):
    for k,(t,b) in(('arriba',(1,0)),('medio',(0,0)),('abajo',(0,1))): T.append((f'muro-{n}-{k}',None,tile(muro(t,b,*args[:5],**(dict(dib=args[5],zh=args[6]) if len(args)>5 else {}))),B))
for k,(t,b) in(('arriba',(1,0)),('medio',(0,0)),('abajo',(0,1))): T.append((f'muro-cancha-{k}',None,tile(ladrillo(t,b)),B))
T+=[('remate-izq',None,tile(cap(1,0,0)),'0111011101110111'),('remate-der',None,tile(cap(0,1,0)),'1110111011101110'),('remate-abajo',None,tile(cap(0,0,1)),'1111111111110000'),('esquina-abajo-izq',None,tile(cap(1,0,1)),'0111011101110000'),('esquina-abajo-der',None,tile(cap(0,1,1)),'1110111011100000'),('muro-vertical',None,tile(vert),B)]
I={t[0]:i for i,t in enumerate(T)}; rows=-(-len(T)//8); sheet=Image.new('RGBA',(256,rows*32))
for i,t in enumerate(T): sheet.paste(t[2],(i%8*32,i//8*32))
sheet.save(M+'interiores/escuela-suelo.png')
json.dump(dict(type='tileset',version='1.10',tiledversion='1.10.2',name='escuela-suelo',tilewidth=32,tileheight=32,tilecount=rows*8,columns=8,margin=0,spacing=0,image='escuela-suelo.png',imagewidth=256,imageheight=rows*32,
 tiles=[dict(id=i,properties=P(dict(nombre=t[0],**(dict(suelo=t[1]) if t[1] else dict(bloqueo=t[3]))))) for i,t in enumerate(T)]),open(M+'interiores/escuela-suelo.tsj','w'),ensure_ascii=False,indent=1)
print(len(OUT),'muebles;',len(T),'casillas')
if '--mapa' not in sys.argv: sys.exit()
# ---------------- el mapa
W_,H_=51,44; g=[[0]*W_ for _ in range(H_)]
def s(x,y,n): g[y][x]=I[n]+1
def piso(x0,x1,y0,y1,n):
    for y in range(y0,y1):
        for x in range(x0,x1): s(x,y,f'piso-{n}-{(x+y)%2+1}')
def cara(x0,x1,y,n):
    for x in range(x0,x1):
        for k,q in enumerate(('arriba','medio','medio','abajo')): s(x,y+k,f'muro-{n}-{q}')
L0,R0=2,49
cara(L0,R0,0,'pasillo'); piso(L0,R0,4,8,'pasillo')
SAL=(('aula',2,17),('arte',18,33),('biblioteca',34,49))
for n,x0,x1 in SAL: cara(x0,x1,8,n); piso(x0,x1,12,23,n)
cara(L0,R0,23,'cancha'); piso(L0,R0,27,42,'gimnasio')
for x in(17,33):
    for y in range(8,23): s(x,y,'muro-vertical')
for y in range(0,42): s(1,y,'remate-izq'); s(49,y,'remate-der')
for x in range(L0,R0): s(x,42,'remate-abajo')
s(1,42,'esquina-abajo-izq'); s(49,42,'esquina-abajo-der')
# pasos: pasillo -> salones y salones -> cancha (3 casillas)
PASO_N=((13,'pasillo'),(29,'pasillo'),(35,'pasillo')); PASO_S=((4,'gimnasio'),(19,'gimnasio'),(44,'gimnasio'))
for x,n in PASO_N: piso(x,x+3,8,12,n)
for x,n in PASO_S: piso(x,x+3,23,27,n)
F1,F2,F3=1,101,1001
oj={(next(p['value'] for p in t['properties'] if p['name']=='nombre')):t for t in json.load(open(M+'objetos/objetos.tsj'))['tiles'] if any(p['name']=='nombre' for p in t.get('properties',[]))}
flat=[];objs=[];nid=[1]
def ob(n,x,y):
    if n in ID: t=tiles[ID[n]]; gid=F3+ID[n]
    else: t=oj[n]; gid=F2+t['id']
    lay=flat if any(p['name']=='capa' and p['value']=='suelo' for p in t['properties']) else objs
    lay.append(dict(gid=gid,height=t['imageheight'],width=t['imagewidth'],id=nid[0],name='',opacity=1,rotation=0,type='',visible=True,x=x,y=y)); nid[0]+=1
CX=816
# ---- pasillo (piso 128-256)
ob('esc-puerta',CX,129); ob('esc-escalon',CX,160); ob('esc-tapete',CX,214)
ob('esc-estandarte',CX-100,98); ob('esc-estandarte',CX+100,98); ob('esc-reloj',CX+146,64)
for i,x in enumerate((110,186,262)): ob(('esc-casilleros-azul','esc-casilleros-rojo','esc-casilleros-amarillo')[i],x,138)
ob('esc-mural',386,104); ob('esc-banca',386,158); ob('esc-ventana',500,104); ob('esc-vitrina',612,136)
ob('planta-maceta',688,140); ob('planta-maceta',CX+200,140)
ob('esc-ventana',CX+264,104); ob('esc-bebedero',CX+330,140); ob('esc-mural',CX+436,104); ob('esc-banca',CX+436,158)
for i,x in enumerate((1370,1446,1522)): ob(('esc-casilleros-amarillo','esc-casilleros-rojo','esc-casilleros-azul')[i],x,138)
# marcos y carteles de los pasos
for (x,_),m,c in zip(PASO_N,('claro','claro','oscuro'),('clases','arte','biblioteca')): ob('esc-marco-'+m,x*32+48,386); ob('esc-cartel-'+c,x*32+48,268+22)
for x,_ in PASO_S: ob('esc-marco-claro',x*32+48,866); ob('esc-cartel-cancha',x*32+48,770)
# ---- salón de clases: x 64-544, piso 384-736
ob('esc-abecedario',204,298); ob('esc-pizarra',204,374); ob('esc-mapamundi',346,362); ob('esc-reloj',346,296)
ob('esc-varita',302,390); ob('esc-escritorio',204,446); ob('esc-silla-profe',204,410); ob('esc-globo',172,411); ob('manzana',232,416)

SI=('esc-silla-azul','esc-silla-roja','esc-silla-verde'); CU=('esc-cuaderno-rosa','esc-cuaderno-celeste','esc-cuaderno-verde')
for f in range(3):
    for c in range(4):
        x,y=112+c*104,528+f*78; ob(SI[(f+c)%3],x,y-28); ob('esc-pupitre',x,y); ob(CU[(f*2+c)%3],x-2,y-25)
ob('esc-repisa',500,560); ob('planta-maceta',516,712)
# ---- salón de arte: x 576-1056, piso 384-736
ob('esc-tendedero',664,304); ob('esc-telon',CX,408); ob('esc-tarima',CX,470); ob('esc-rueda-color',610,366); ob('esc-cuadro-noche',668,366)
ob('esc-manchas',760,650); ob('esc-manchas',930,700)
for n,x,y in(('flor',690,520),('blanco',752,566),('paisaje',880,566),('retrato',942,520),('blanco',816,590)): ob('esc-caballete-'+n,x,y)
ob('esc-busto',606,470); ob('esc-lavadero-arte',1010,480); ob('esc-mesa-pinturas',648,640); ob('esc-mesa-pinturas',984,640)
for x,y in((628,676),(672,676),(964,676),(1008,676)): ob('esc-banquito-arte',x,y)
ob('esc-lienzos',1016,722); ob('planta-maceta',594,560)
# ---- biblioteca: x 1088-1568, piso 384-736
for i,x in enumerate((1268,1352,1436,1520)): ob(f'esc-librero-{i%3+1}',x,402)
ob('esc-escalera-libros',1394,412); ob('esc-alfombra',1328,640)
ob('esc-mesa-lectura',1328,560); ob('esc-lampara-verde',1290,532); ob('esc-lampara-verde',1366,532); ob('esc-pila-libros',1330,534)
for x in(1284,1328,1372): ob('esc-silla-verde',x,530-6)
ob('esc-mesa-lectura',1328,660); ob('esc-lampara-verde',1328,632); ob('esc-pila-libros-2',1282,634); ob('esc-pila-libros',1376,634)
for x in(1284,1328,1372): ob('esc-silla-roja',x,624)
ob('esc-mostrador',1166,470); ob('esc-globo',1206,437); ob('esc-pila-libros-2',1124,442); ob('esc-silla-profe',1166,430)
ob('esc-librero-bajo',1130,560); ob('esc-librero-bajo',1130,640); ob('esc-sillon-verde',1492,520) ; ob('esc-sillon-rojo',1492,600); ob('lampara-pie',1540,560); ob('planta-maceta',1552,470); ob('planta-maceta',1106,712)
# ---- cancha: x 64-1568, piso 864-1344
ob('esc-cancha',CX,1318)
for x in(416,850,1212): ob('esc-gradas',x,968)
ob('esc-marcador',850,832); ob('esc-banderines',416,800); ob('esc-banderines',1212,800)
ob('esc-estandarte',560,850); ob('esc-estandarte',1376,850); ob('esc-reloj',740,818)
ob('esc-aro-rojo',274,1164); ob('esc-aro-azul',1358,1164)
ob('esc-cesta-balones',1540,930); ob('esc-cesta-balones',98,930); ob('esc-banca',150,1010); ob('esc-banca',1490,1010); ob('esc-banca',150,1300); ob('esc-banca',1490,1300)
marks=[dict(height=0,width=0,id=nid[0],name='spawn',opacity=1,point=True,rotation=0,type='',visible=True,x=CX,y=190),dict(height=12,width=64,id=nid[0]+1,name='salida',opacity=1,rotation=0,type='',visible=True,x=CX-32,y=126,properties=P(dict(destino='mapa',puerta='escuela'))),
 dict(height=0,width=0,id=nid[0]+2,name='balon',opacity=1,point=True,rotation=0,type='',visible=True,x=CX,y=1160)]; nid[0]+=3
L=lambda n,i,o,**k:dict(draworder='topdown',id=i,name=n,opacity=1,type='objectgroup',visible=True,x=0,y=0,objects=o,**k)
color=lambda n,v:dict(name=n,type='color',value=v)
m=dict(compressionlevel=-1,height=H_,infinite=False,nextlayerid=8,nextobjectid=nid[0],orientation='orthogonal',properties=[color('fondo','#ff0b0910'),dict(name='noche_oscuridad',type='float',value=0),dict(name='nombre',type='string',value='Escuela'),color('sombra_color','#ff2a1c24'),dict(name='sombra_opacidad',type='float',value=.2)],renderorder='right-down',tiledversion='1.12.2',tileheight=32,tilewidth=32,type='map',version='1.10',width=W_,
 tilesets=[dict(firstgid=F1,source='escuela-suelo.tsj'),dict(firstgid=F2,source='../objetos/objetos.tsj'),dict(firstgid=F3,source='../objetos/escuela.tsj')],
 layers=[dict(data=[v for r in g for v in r],height=H_,id=1,name='suelo',opacity=1,type='tilelayer',visible=True,width=W_,x=0,y=0),L('decoracion_suelo',2,flat),L('objetos',3,objs),L('marcas',5,marks),L('choques',6,[],properties=P(dict(ayuda='Rectangulos (R) = zonas de choque extra')))])
json.dump(m,open(M+'interiores/escuela.tmj','w'),ensure_ascii=False,indent=1)
print(len(objs),'objetos,',len(flat),'en el suelo')
