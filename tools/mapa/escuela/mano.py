"""Lo que se lleva en la mano en la escuela (assets/sprites/escuela/): python tools/mapa/escuela/mano.py"""
from base import *
S='assets/sprites/escuela/'; os.makedirs(S,exist_ok=True)
def sv(n,a): im=a.img() if isinstance(a,Art) else a; im=im.crop(im.getbbox()); im.save(S+n+'.png'); return im
def abierto(n,c,det=None):
    """abierto y visto desde afuera (las tapas): así lo ven los demás cuando alguien lee."""
    a=A(30,22); a.new().f(P([(3,3),(14,5.5),(14,17.5),(3,15)]),'#fffdf4').f(P([(27,3),(16,5.5),(16,17.5),(27,15)]),'#fffdf4').end()
    a.new().f(P([(2.6,5),(14.4,7.4),(14.4,19),(2.6,16.4)]),*c,1.4).f(P([(27.4,5),(15.6,7.4),(15.6,19),(27.4,16.4)]),*c,1.4).f(R(14,7,16,19.4),c[2]).end()
    if det: det(a)
    sv('abierto-'+n,a)
BC={'rojo':RO,'azul':BL,'verde':GN,'amarillo':YE,'morado':PU,'naranja':OR,'rosado':('#d9668f','#f59ab8','#9a3c62'),'celeste':('#4aa3b8','#86d0df','#2b6d80')}
for n,c in BC.items():
    a=A(20,22); a.new().f(R(3,2,17,19,1),*c,1.6).end(); a.new().f(R(3,16,17,19),'#fff6dd').on(R(3,17,17,18),'#d8c9a4').end(outline=False); a.new().f(R(3,2,5,16),c[2]).f(R(8,5,15,6),OLD[1]).f(R(8,8,15,9),OLD[1]).end(outline=False); sv('libro-'+n,a)
    abierto('libro-'+n,c,lambda a:a.new().f(P([(5,9),(12,10.5),(12,11.6),(5,10.1)]),OLD[1]).f(P([(25,9),(18,10.5),(18,11.6),(25,10.1)]),OLD[1]).end(outline=False))
CC={'rosa':('#e0508c','#ff8fbd','#a02f62'),'celeste':('#27a3c4','#7fdcf0','#176f8a'),'verde':('#4cae4f','#9be08f','#2c7a3a')}
star=lambda x,y,r:P([(x+(r if i%2==0 else r*.42)*math.sin(i*math.pi/5),y-(r if i%2==0 else r*.42)*math.cos(i*math.pi/5)) for i in range(10)])
for n,c in CC.items():
    for f in(0,1):
        a=A(22,24); a.new().f(R(4,2,19,21,2),*c,1.8).end()
        a.new(); [a.f(R(3,y,6,y+1.2),'#e8ecf4') for y in(4,7,10,13,16,19)]; a.end(outline=False)
        if f: # firmado: esquinas y lazo dorados, y su sello
            a.new().f(P([(14,2),(19,2),(19,7)]),OLD[1]).f(P([(14,21),(19,21),(19,16)]),OLD[1]).end(outline=False); a.new().f(P([(9,14),(11,14),(12,21),(10,19.6),(8,21)]),'#b8323f').end(outline=False); a.new().f(E(11.6,11,3.6,3.6),*OLD,1).end()
        else: a.new().f(R(8,5,17,11,1),'#fff6dd').f(R(9,7,16,8),c[0]).f(R(9,9,14,10),'#c9b29a').end(outline=False)
        k=('firmado-' if f else 'cuaderno-')+n; sv(k,a)
        abierto(k,c,(lambda a:a.new().f(E(21.6,13,2.6,2.8),*OLD,1).end()) if f else (lambda a:a.new().f(P([(5,9),(12,10.5),(12,14),(5,12.5)]),'#fff6dd').end(outline=False)))
# cerrados en la mano: más chicos que en la mochila
for n,c in CC.items():
    for f in(0,1):
        a=A(16,19); a.new().f(R(3,2,13,16,1),*c,1.2).end(); a.new(); [a.f(R(2,y,4,y+1),'#e8ecf4') for y in(4,6,8,10,12,14)]; a.end(outline=False)
        if f: a.new().f(P([(10,2),(13,2),(13,5)]),OLD[1]).f(P([(10,16),(13,16),(13,13)]),OLD[1]).f(R(7,10,10,14),'#b8323f').f(E(8.5,8,2.5,2.5),OLD[0]).f(R(7,6,9,8),OLD[1]).end(outline=False)
        else: a.new().f(R(6,4,12,9),'#fff6dd').f(R(7,5,11,6),c[0]).f(R(7,7,10,8),'#c9b29a').end(outline=False)
        sv('mano-'+('firmado-' if f else 'cuaderno-')+n,a)
for k in range(4):
    a=A(17,17); t=k*math.pi/4; ro=lambda x,y:(8.5+x*math.cos(t)-y*math.sin(t),8.5+x*math.sin(t)+y*math.cos(t))
    a.new().f(E(8.5,8.5,6.4,6.4),*OR,2)
    for s in([(-7,0),(7,0)],[(0,-7),(0,7)],[(-4.6,-5),(-2.6,0),(-4.6,5)],[(4.6,-5),(2.6,0),(4.6,5)]): a.on(L([ro(*p) for p in s],1),'#7a3414')
    a.end(); im=a.img(); im.crop((1,1,16,16)).save(S+f'balon-{k+1}.png')
Image.open(S+'balon-1.png').save(S+'balon.png')
a=A(12,34); a.new().f(L([(6,24),(6,4)],2),*T,.8).end(); a.new().f(R(4,22,8,32,1),*RO,1).end(); a.new().f(E(6,3.4,2,2),*OLD,1).end(); sv('varita',a)
# la varita en la mano: inclinada hacia arriba y adelante; se agarra por (3, 21)
a=A(28,28); a.new().f(L([(5,23),(23,5)],2),*T,.6).end(); a.new().f(L([(3.5,24.5),(8,20)],3.4),*RO,1).end(); a.new().f(E(24,4,2,2),*OLD,1).end(); sv('varita-mano',a)
a=A(16,8); a.new().f(R(1,2,15,6,1),'#ffffff','#ffffff','#cfd6dd',1).end(); sv('tiza',a)
a=A(66,40); a.new().f(R(3,22,63,37,3),'#e9e4da','#ffffff','#b8b0a2',2.6); [a.on(R(x,24,x+1,37),'#c9c2b4') for x in range(8,62,5)]; a.end(); a.new().f(R(3,4,63,25,4),*DK,3); veta(a,6,8,60,23,DKG,10); a.end(); a.new().f(R(14,9,52,17,2),'#f6efd6').f(R(18,12,48,14),'#b8323f').end(outline=False); sv('borrador',a)
# robar el balón: una mano que se lo lleva, sobre morado
a=A(38,34); a.new().f(E(24,12,8,8),*OR,2).on(L([(16,12),(32,12)],1),'#7a3414').on(L([(24,4),(24,20)],1),'#7a3414').on(L([(19,5),(21,12),(19,19)],1),'#7a3414').on(L([(29,5),(27,12),(29,19)],1),'#7a3414').end()
a.new().f(P([(4,33),(4,24),(9,17),(13,12),(16,13),(15,17),(23,16),(26,18),(25,20),(28,21),(27,24),(28,26),(25,28),(24,31),(17,33)]),'#ffe3cf','#ffffff','#e0b49c',1.8).on(R(17,20,25,21),'#d9a58c').on(R(18,24,27,25),'#d9a58c').on(R(18,28,25,29),'#d9a58c').end()
a.new(); [a.f(L(p,1.6),'#ffffff') for p in([(33,20),(36,22)],[(31,24),(34,28)],[(8,12),(5,9)],[(12,8),(11,4)])]; a.end(); sv('robar',a)
if __name__=='__main__':
    im=Image.new('RGBA',(620,130),'#8fa0a8'); x=y=4
    for f in sorted(os.listdir(S)):
        if not f.endswith('.png'): continue
        p=Image.open(S+f); 
        if x+p.width>610: x=4;y+=42
        im.alpha_composite(p,(x,y)); x+=p.width+6
    # leyendo, de pie y sentado
    b='assets/sprites/cuerpo/'; 
    for i,(q,cx,cy,n) in enumerate((('piano-1',40.5,44,'libro-rojo'),('sentarse-piano-1',38.5,56,'firmado-celeste'),('acostarse-piano-1',38.5,56,'libro-morado'),('parado',0,0,'cuaderno-rosa'),('lanzar-2',0,0,'varita-mano'))):
        c=Image.new('RGBA',(80,80)); c.alpha_composite(Image.open(b+q+'.png').convert('RGBA'))
        o=Image.open(S+('abierto-' if cx else '')+n+'.png'); at=(round(cx-o.width/2),round(cy-o.height/2)) if cx else (51-o.width//2,53) if 'cuad' in n else (58-3,43-21); c.alpha_composite(o,at)
        im.alpha_composite(c.crop((10,8,80,80)),(250+i*72,54))
    im.resize((im.width*2,im.height*2),0).save('/tmp/mano.png')
