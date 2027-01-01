"""Los muebles de la escuela, cada uno por separado. Los usa arma.py (python tools/mapa/escuela/arma.py)."""
from base import *
def patas(a,xs,y0,y1,c=W,w=3):
    for x in xs: a.new().f(R(x,y0,x+w,y1),*c,1).end()
# ================ salón de clases
# la pizarra: marco de madera, fondo verde con restos de tiza, y la repisa con tizas y borrador
a=A(172,86); a.new().f(R(3,3,169,76,3),*W,3); veta(a,4,4,168,75,WG,40); a.end()
a.new().f(R(9,9,163,69,1),'#2f6b4f',None,None); m=np.array(a.cur.im); a.on(R(9,9,163,11),'#24543f').on(R(9,9,11,69),'#24543f').on(R(9,68,163,69),'#3f8062')
for i in range(46): x=rnd.randint(12,150); y=rnd.randint(13,66); a.on(R(x,y,x+rnd.randint(4,13),y+1),'#35745a')
a.end(); a.new().f(R(1,75,171,82,2),*T,2).end()
for x,c in((20,'#ffffff'),(29,'#ffe28a'),(38,'#ffb3c7'),(47,'#a9dcff')): a.new().f(R(x,73,x+7,76),c).end()
a.new().f(R(140,69,157,73,1),*DK,1).f(R(140,73,157,76),'#e9e4da').end()
reg('esc-pizarra',a,uso='pizarra',pizarra=(8,8,152,58),orden=-4)
a=A(50,46); patas(a,(5,41),20,43); a.new().f(R(4,18,46,32),*W,2); veta(a,6,21,44,31,WG,7); a.on(R(8,21,42,23),W[2]).end(); a.new().f(R(2,4,48,20,3),*T,2.4); veta(a,4,6,46,18,TG,9); a.on(R(30,6,43,7),'#b47c40').end()
reg('esc-pupitre',a,choque=(0,14,46,25),mesa=(2,2,42,14)); sombra('esc-pupitre',44,9)
def silla(n,c):
    a=A(34,48); patas(a,(7,24),30,45,CR,3); a.new().f(R(6,3,28,27,5),*c,2.6).cut(R(12,9,22,14,2)).end(); a.new().f(R(9,24,12,32),*CR,1).f(R(22,24,25,32),*CR,1).end(); a.new().f(P([(6,28),(28,28),(31,37),(3,37)]),*c,2.4).end(); reg(n,a,orden=-24,asiento=8); sombra(n,24,7)
silla('esc-silla-azul',BL); silla('esc-silla-roja',RO); silla('esc-silla-verde',GN)
a=A(100,62); a.new().f(R(5,26,95,58),*DK,2.4); veta(a,7,29,93,56,DKG,22); a.end()
for x in(10,66): 
    for y in(32,44): a.new().f(R(x,y,x+24,y+10,1),*W,1.6).end(); a.new().f(R(x+10,y+4,x+14,y+6),OLD[0]).end(outline=False)
a.new().f(R(38,30,62,58),'#53291f').end(); a.new().f(R(2,4,98,29,3),*W,3); veta(a,4,7,96,27,WG,26); a.on(R(34,8,66,25),'#3f8f66').on(R(34,8,66,9),'#74c295').on(R(34,24,66,25),'#256046').end(); reg('esc-escritorio',a,choque=(0,18,96,38),mesa=(2,2,92,24)); sombra('esc-escritorio',92,11)
a=A(38,58); a.new().f(E(19,51,13,4),*NG,1.4).end(); a.new().f(R(17,38,21,50),*NG,1).end(); a.new().f(R(6,3,32,34,7),*DK,3).f(R(10,7,28,30,4),*RO,2).end(); a.new().f(P([(5,33),(33,33),(35,42),(3,42)]),*RO,2.6).end(); reg('esc-silla-profe',a,orden=-28,asiento=11); sombra('esc-silla-profe',26,8)
def globo(a,cx,y):
    a.new().f(E(cx,y+34,9,3.4),*DK,1.4).f(R(cx-1.5,y+26,cx+1.5,y+34),*DK,1).end(); a.new().f(L([(cx-11,y+4),(cx-13,y+14),(cx-9,y+23),(cx,y+27),(cx+9,y+24)],2),OLD[0]).end()
    a.new().f(E(cx,y+13,11,11),'#4aa3dc','#a5dcf7','#2a6fae',2.6)
    for s in([(-7,-5),(-2,-8),(1,-4),(-3,1),(-6,0)],[(3,-7),(8,-3),(7,3),(3,1)],[(-3,4),(2,4),(1,9),(-2,8)]): a.on(P([(cx+x,y+13+k) for x,k in s]),'#5cb75f')
    a.end()
a=A(34,42); globo(a,17,3); reg('esc-globo',a)
a=A(96,62); a.new().f(R(2,2,94,8,2),*DK,1.6).end(); a.new().f(R(5,7,91,54),'#bfe3f2','#d9f1fa','#8fbfd8',2)
for s in([(12,16),(24,13),(33,17),(28,24),(22,28),(18,25),(13,22)],[(25,30),(33,31),(35,37),(29,48),(26,42)],[(44,15),(54,13),(56,20),(49,24),(44,21)],[(45,26),(58,26),(61,33),(54,45),(49,38)],[(58,13),(78,12),(85,19),(80,28),(72,31),(66,26),(59,22)],[(74,38),(83,37),(84,44),(76,45)]): a.on(P(s),'#7cc06b')
a.on(P([(25,30),(33,31),(35,37),(29,48),(26,42)]),'#f0b85a').on(P([(45,26),(58,26),(61,33),(54,45),(49,38)]),'#e98a5e').on(P([(58,13),(78,12),(85,19),(80,28),(72,31),(66,26),(59,22)]),'#d98ac0'); a.end(); a.new().f(R(3,53,93,58,2),*DK,1.4).end(); reg('esc-mapamundi',a)
a=A(168,22); a.new()
for i,c in enumerate('ABCDEFGHIJ'):
    a.new().f(R(2+i*16.5,3,17+i*16.5,19,1),['#ffd9de','#d9ecff','#fff0c2','#d8f3dc'][i%4],'#ffffff',['#d99aa5','#94b8dc','#d6b768','#93c39c'][i%4],1.6).end(); letras(a,c,int(2+i*16.5+(15-ancho(c,2))//2),6,['#b8323f','#27477f','#a06a24','#256046'][i%4],2)
reg('esc-abecedario',a)
a=A(66,74); a.new().f(R(3,3,63,68,3),*W,3); veta(a,4,4,62,67,WG,14); a.end(); a.new().f(R(9,9,57,61),'#9fd4ea').on(P([(9,48),(40,9),(52,9),(12,61),(9,61)]),'#d9f1fa').on(P([(9,50),(22,45),(36,52),(57,44),(57,61),(9,61)]),'#f4fbff').end(); a.new().f(R(32,9,34,61),W[2]).f(R(9,33,57,35),W[2]).end(outline=False); a.new().f(R(1,64,65,72,2),*T,2).end()
for x0,x1,q in((5,20,15),(46,61,51)): a.new().f(P([(x0,6),(x1,6),(x1-(3 if x0<20 else 0),40),(x0+(0 if x0<20 else 3),40)]),*YE,2).on(R((x0+x1)/2,7,(x0+x1)/2+1,40),YE[2]).end()
reg('esc-ventana',a)
a=A(30,30); a.new().f(E(15,15,13,13),*W,2.4).end(); a.new().f(E(15,15,9.6,9.6),'#fff8e6').end(outline=False); a.new().f(L([(15,15),(15,8)],1.6),NG[2]).f(L([(15,15),(20,18)],1.6),NG[2]).f(E(15,15,1.4,1.4),RO[0])
for t in range(12): a.f(E(15+8.2*math.cos(t*math.pi/6),15+8.2*math.sin(t*math.pi/6),.7,.7),NG[0])
a.end(outline=False); reg('esc-reloj',a)
# repisa baja con útiles
a=A(86,60); a.new().f(R(3,20,83,56,2),*W,3); veta(a,4,22,82,55,WG,16); a.end(); a.new().f(R(8,27,78,51),'#5a3322').end()
for i,(x,c) in enumerate(((10,RO),(15,BL),(20,YE),(25,GN),(30,PU))): a.new().f(R(x,30-(i%2)*1,x+5,50),*c,1).on(R(x,35,x+5,36),'#fff0c2').end()
a.new().f(R(41,38,58,50,1),*BL,1.6).f(R(46,42,53,45),'#fff').end(); a.new().f(R(61,38,76,50,1),*YE,1.6).f(R(65,42,72,45),'#fff').end()
a.new().f(R(1,16,85,24,2),*T,2).end(); a.new().f(R(12,8,22,18,1),*RO,1.4).end()
for x,c in((13,'#ffd117'),(16,'#4dc3ff'),(19,'#74c947')): a.new().f(R(x,3,x+2,9),c).end()
a.new().f(P([(60,18),(62,11),(72,11),(74,18)]),*OR,1.6).end(); a.new().f(E(63,8,4,4),*GN,1).f(E(70,7,4.4,4.6),*GN,1).f(E(67,4,3.6,3.4),*GN,1).end(); reg('esc-repisa',a,choque=(0,32,82,22),mesa=(2,13,78,8)); sombra('esc-repisa',80,9)
# cuadernos abiertos sobre la mesa: tapa de color, hojas rayadas, espiral y un lápiz
def cuaderno(n,c,l):
    a=A(36,24); a.new().f(P([(4,8),(32,8),(35,21),(1,21)]),*c,2).end(); a.new().f(P([(6,6),(17,7),(17,18),(3.5,18)]),'#fffdf4','#ffffff','#e2dac8',1.2).f(P([(19,7),(30,6),(32.5,18),(19,18)]),'#fffdf4','#ffffff','#e2dac8',1.2).end(outline=False); a.new()
    for y in(9,12,15): a.f(R(6.5-(y-9)*.2,y,15,y+1),'#a9c4e8').f(R(21,y,29+(y-9)*.2,y+1),'#a9c4e8')
    for y in(8,11,14,17): a.f(R(17,y,19,y+1.4),'#8a92a8')
    a.end(outline=False); a.new().f(L([(23,16),(31,9)],2),l).f(L([(22.4,16.6),(23,16)],1.4),'#2a1226').end(); reg(n,a,cosa=n[4:])
cuaderno('esc-cuaderno-rosa',('#e0508c','#ff8fbd','#a02f62'),'#ffd117'); cuaderno('esc-cuaderno-celeste',('#27a3c4','#7fdcf0','#176f8a'),'#e5383b'); cuaderno('esc-cuaderno-verde',('#4cae4f','#9be08f','#2c7a3a'),'#ffb020')
# ================ salón de arte
a=A(172,64); a.new().f(R(3,30,169,60,16),*W,2.4)
for x in range(10,168,14): a.on(R(x,40,x+1,62),W[2])
a.on(R(3,45,169,46),W[2]).end(); a.new().f(R(3,3,169,48,20),*T,3)
for y in range(10,48,8): a.on(R(3,y,169,y+1),TG)
veta(a,8,6,164,46,'#e7b878',34); a.end(); a.new().f(R(34,10,138,41,12),*PU,2.4).on(R(38,14,134,15),PU[1]).end(outline=False); a.new().f(R(40,14,132,37,9),'#8b61b8').end(outline=False); reg('esc-tarima',a,flat=1)
# telón detrás de la musa
a=A(150,104); 
for x in(5,142): a.new().f(R(x,8,x+3,100),*DK,1).end(); a.new().f(E(x+1.5,99,6,3),*DK,1).end()
a.new().f(R(2,4,148,9,2),*OLD,1.6).end(); a.new().f(P([(9,8),(141,8),(141,84),(128,92),(112,86),(94,93),(76,87),(58,93),(40,86),(22,92),(9,84)]),'#e9b7c6','#ffdbe5','#bd7f95',3)
for x in range(18,141,14): a.on(P([(x,9),(x+4,9),(x+3,90),(x+1,90)]),'#d59db0').on(P([(x+5,9),(x+7,9),(x+7,88),(x+6,88)]),'#f8cfdb')
a.end(); reg('esc-telon',a,choque=(0,88,146,10))
# caballetes para los alumnos: al tocarlos se abre el dibujo
# (el mismo caballete que usa quien dibuja: assets/pintar/caballete.png, con algo en la hoja)
def caballete(n,pinta):
    a=A(26,26); a.new().f(R(0,0,26,26),'#fffdf4'); pinta(a); a.end(outline=False)
    im=Image.open('assets/pintar/caballete.png').convert('RGBA'); im.alpha_composite(a.img(),(6,6)); reg(n,im,uso='caballete',choque=(6,46,24,10)); sombra(n,30,7)
caballete('esc-caballete-flor',lambda a:[a.on(L([(13,24),(13,13)],1.6),'#2f8f56'),a.on(E(9.5,19,3,1.6),'#2f8f56'),*[a.on(E(13+4*math.cos(t),9+4*math.sin(t),2.8,2.8),'#e05a9b') for t in np.linspace(0,5.03,5)],a.on(E(13,9,2.2,2.2),'#ffd117')])
caballete('esc-caballete-paisaje',lambda a:[a.on(R(0,0,26,26),'#bfe3f7'),a.on(P([(0,18),(7,8),(14,17),(19,6),(26,16),(26,26),(0,26)]),'#7f8fc0'),a.on(R(0,19,26,26),'#6cb85f'),a.on(E(4,4,2.6,2.6),'#ffd117')])
caballete('esc-caballete-retrato',lambda a:[a.on(R(0,0,26,26),'#f4d9b8'),a.on(E(13,25,8,6),'#3f6fb5'),a.on(E(13,11,7.4,8.4),'#6b3a1e'),a.on(E(13,13,5.4,6.2),'#ffe3cf'),a.on(R(10,12,11,14),'#2a1226'),a.on(R(15,12,16,14),'#2a1226'),a.on(R(12,17,15,18),'#c0504f')])
caballete('esc-caballete-blanco',lambda a:[a.on(L([(4,8),(9,4),(15,10),(22,5)],1.2),'#b9b4c6'),a.on(L([(4,14),(9,20)],1.2),'#b9b4c6')])
a=A(30,34); patas(a,(6,21),14,31,W,3); a.new().f(R(7,21,23,23),W[2]).end(); a.new().f(E(15,12,12.5,6),'#8f5529').f(E(15,9,12.5,6),*T,2.4).end(); a.new().f(R(9,8,12,10),'#e5383b').f(R(17,10,20,11),'#4aa8ee').end(outline=False); reg('esc-banquito-arte',a,orden=-8,asiento=11); sombra('esc-banquito-arte',20,7)
# mesa de pinturas
a=A(118,60); patas(a,(7,106),30,57,W,4); a.new().f(R(5,26,113,36),*W,2).end(); a.new().f(R(2,8,116,29,3),*T,2.6); veta(a,4,10,114,27,TG,22)
for x,y,c,r in((20,22,'#4aa8ee',3),(24,24,'#4aa8ee',1.4),(70,24,'#e05a9b',2.6),(75,22,'#e05a9b',1.2),(98,23,'#74c947',2.6),(50,25,'#ffd117',2)): a.on(E(x,y,r,r*.6),c)
a.end()
for x,c in((10,RO),(21,YE),(32,GN),(43,BL),(54,PU)): a.new().f(R(x,9,x+9,19,1),'#dfe8f2','#ffffff','#a9b7c9',1).on(R(x,12,x+9,19),c[0]).on(R(x,12,x+9,13),c[1]).end()
a.new().f(P([(70,20),(72,11),(82,11),(84,20)]),*W,1.4).end()
for x,c,t in((71,'#e5383b',3),(75,'#ffd117',1),(79,'#4aa8ee',2),(83,'#74c947',4)): a.new().f(L([(x+1,12),(x+(x-77)*.3,t+3)],1.6),T[0]).end(); a.new().f(E(x+(x-77)*.35,t+2,1.6,2),c).end()
a.new().f(E(100,17,10,6),*T,1.6)
for x,y,c in((94,16,'#e5383b'),(98,13.5,'#ffd117'),(103,14,'#4aa8ee'),(106,18,'#74c947'),(100,20,'#7a4fa8')): a.on(E(x,y,1.8,1.4),c)
a.end(); reg('esc-mesa-pinturas',a,choque=(0,28,112,28),mesa=(3,6,108,20)); sombra('esc-mesa-pinturas',110,10)
# busto de yeso sobre su columna
a=A(38,86); a.new().f(R(6,48,32,82,1),'#cfd3de','#f2f4f9','#9aa1b5',3).on(R(13,54,14,76),'#aab0c2').on(R(19,54,20,76),'#aab0c2').on(R(25,54,26,76),'#aab0c2').end(); a.new().f(R(3,76,35,83,1),'#cfd3de','#f2f4f9','#9aa1b5',2).f(R(3,44,35,50,1),'#cfd3de','#f2f4f9','#9aa1b5',2).end()
a.new().f(P([(7,44),(9,35),(15,31),(23,31),(29,35),(31,44)]),'#e6e8f0','#ffffff','#b0b6c8',2.4).end(); a.new().f(R(15,24,23,33),'#d5d9e5').end(); a.new().f(E(19,17,8.6,10),'#e9ebf2','#ffffff','#b4bacb',2.4).end(); a.new().f(P([(9,18),(10,8),(16,3),(24,3),(29,9),(29,18),(26,11),(20,9),(13,11)]),'#c9cede','#f2f4f9','#9aa1b5',1.8).end(); a.new().f(R(14,16,17,17),'#9aa1b5').f(R(21,16,24,17),'#9aa1b5').f(R(18.5,17,19.5,21),'#c3c8d6').f(R(17,23,21,24),'#a4aabd').end(outline=False); reg('esc-busto',a,choque=(0,66,32,14)); sombra('esc-busto',32,8)
# maniquí de madera
a=A(26,44); a.new().f(E(13,39,8,3),*DK,1.2).end(); a.new().f(R(12.3,26,13.7,38),DK[0]).end(outline=False); a.new().f(E(13,7,4,5),*T,1.6).end(); a.new().f(P([(8,13),(18,13),(16,22),(10,22)]),*T,1.6).end(); a.new().f(E(13,25,4,3),*T,1.2).end()
for s in([(8,14),(4,19),(7,24)],[(18,14),(22,10),(21,4)],[(11,27),(8,32),(10,38)],[(15,27),(18,32),(16,38)]): a.new().f(L(s,2.6),T[0]).end(); 
reg('esc-maniqui',a)
# lienzos apoyados
a=A(74,60)
def marco(x,y,w,h,c): a.new().f(R(x,y,x+w,y+h),*W,1.6).end(); a.new().f(R(x+3,y+3,x+w-3,y+h-3),*c,1.6).end(outline=False)
# primero el de atrás con su pintura; el de adelante le tapa un lado
marco(28,4,40,48,('#f4d9b8','#fff0dc','#c9a882')); a.new().f(P([(32,40),(41,27),(48,36),(56,22),(63,37),(63,47),(32,47)]),'#d98a5e').f(E(55,14,4,4),'#e5383b').end(outline=False)
marco(4,14,38,40,('#dfe8f2','#ffffff','#a9b7c9')); a.new().f(E(16,30,5,5),'#4aa8ee').f(E(26,33,6,6),'#ffd117').f(E(20,42,5,5),'#e05a9b').end(outline=False); reg('esc-lienzos',a,choque=(0,38,66,15)); sombra('esc-lienzos',64,8)
def cuadro(n,w,h,p,m=OLD):
    a=A(w,h); a.new().f(R(2,2,w-2,h-2,1),*m,2.4).end(); a.new().f(R(6,6,w-6,h-6),'#fff6e0'); p(a); a.end(); reg(n,a)
cuadro('esc-cuadro-noche',58,46,lambda a:[a.on(R(6,6,52,40),'#27407f'),*[a.on(E(x,y,r,r),'#ffe28a') for x,y,r in((14,13,2),(26,10,1.4),(35,17,1.6),(20,20,1.2))],a.on(E(44,14,4.6,4.6),'#fff3b0'),a.on(E(42,13,4,4),'#27407f'),a.on(P([(6,34),(16,26),(28,33),(40,27),(52,33),(52,40),(6,40)]),'#1b2a55'),*[a.on(R(x,34,x+2,36),'#ffb84d') for x in(14,22,33,44)]])
cuadro('esc-cuadro-formas',46,54,lambda a:[a.on(R(6,6,40,48),'#fdf3dc'),a.on(R(6,6,22,26),'#e5383b'),a.on(R(25,30,40,48),'#3f6fb5'),a.on(R(6,40,18,48),'#ffd117'),a.on(R(22,6,24,48),'#2a1226'),a.on(R(6,27,40,29),'#2a1226')],DK)
cuadro('esc-cuadro-gato',46,46,lambda a:[a.on(R(6,6,40,40),'#ffd9a8'),a.on(E(23,30,11,12),'#e0752f'),a.on(P([(14,20),(15,10),(21,16)]),'#e0752f'),a.on(P([(32,20),(31,10),(25,16)]),'#e0752f'),a.on(E(23,22,9,8),'#f59a4e'),a.on(R(18,21,20,24),'#2a1226'),a.on(R(26,21,28,24),'#2a1226'),a.on(R(22,25,24,26),'#b8323f')],GN)
# tendedero con dibujos de los alumnos
a=A(170,48); a.new().f(L([(2,4),(45,9),(85,10),(125,9),(168,4)],1.2),NG[0]).end(outline=False)
for i,(x,c,k) in enumerate(((10,'#fffdf4','sol'),(44,'#e8f5ff','casa'),(78,'#fffdf4','flor'),(112,'#fff0f3','cor'),(142,'#f0ffe8','nube'))):
    y=9 if 30<x<130 else 7; a.new().f(R(x,y,x+22,y+30),c,'#ffffff','#cfc9ba',1.4); X,Y=x+11,y+15
    if k=='sol': a.on(E(X,Y,5,5),'#ffb020'); [a.on(L([(X+7*math.cos(t),Y+7*math.sin(t)),(X+9*math.cos(t),Y+9*math.sin(t))],1.4),'#ff7b54') for t in np.linspace(0,5.5,8)]
    if k=='casa': a.on(R(X-6,Y,X+6,Y+9),'#e98a5e').on(P([(X-8,Y),(X,Y-8),(X+8,Y)]),'#b8323f').on(R(X-2,Y+4,X+2,Y+9),'#6b3a1e')
    if k=='flor': a.on(L([(X,Y+11),(X,Y)],1.4),'#2f9e44'); [a.on(E(X+4*math.cos(t),Y-2+4*math.sin(t),2.6,2.6),'#9c4de0') for t in np.linspace(0,5.03,5)]; a.on(E(X,Y-2,2,2),'#ffd117')
    if k=='cor': a.on(E(X-3,Y-1,3.8,3.8),'#e5484d').on(E(X+3,Y-1,3.8,3.8),'#e5484d').on(P([(X-6.6,Y),(X+6.6,Y),(X,Y+8)]),'#e5484d')
    if k=='nube': a.on(E(X-3,Y,4,3.4),'#4dc3ff').on(E(X+3,Y-1,4.6,4),'#4dc3ff').on(R(X-5,Y,X+6,Y+3.4),'#4dc3ff'); [a.on(R(X+q,Y+6,X+q+1,Y+9),'#1c7ed6') for q in(-4,0,4)]
    a.end(); a.new().f(R(x+9,y-4,x+12,y+4,1),*T,1).end()
reg('esc-tendedero',a)
a=A(46,46); a.new().f(R(2,2,44,44,2),'#fffdf4','#ffffff','#d2c9b4',2)
import colorsys
for i in range(12):
    t0,t1=(i-.5)*math.pi/6-math.pi/2,(i+.5)*math.pi/6-math.pi/2; c='#%02x%02x%02x'%tuple(int(v*255) for v in colorsys.hsv_to_rgb(i/12,.72,.95)); a.on(P([(23+7*math.cos(t0),23+7*math.sin(t0)),(23+17*math.cos(t0),23+17*math.sin(t0)),(23+17*math.cos(t1),23+17*math.sin(t1)),(23+7*math.cos(t1),23+7*math.sin(t1))]),c)
a.end(); reg('esc-rueda-color',a)
a=A(70,34); a.new()
for x,y,r,c in((14,12,8,'#4aa8ee'),(24,17,4,'#4aa8ee'),(8,20,2,'#4aa8ee'),(40,21,9,'#e05a9b'),(52,15,3.4,'#e05a9b'),(32,28,2.4,'#e05a9b'),(60,25,6,'#ffd117'),(66,18,2,'#ffd117')): a.f(E(x,y,r,r*.62),c)
a.on(E(11,10,3,1.4),'#8ccbf8').on(E(37,18,3.4,1.5),'#f190bd').on(E(58,23,2,1),'#ffe98a').end(outline=False); reg('esc-manchas',a,flat=1)
a=A(76,64); a.new().f(R(4,26,72,60,2),*W,2.6); veta(a,6,30,70,58,WG,12); a.on(R(37,30,39,60),W[2]).end(); a.new().f(R(30,42,34,46),OLD[0]).f(R(42,42,46,46),OLD[0]).end(); a.new().f(R(2,14,74,32,3),*CR,2.6).on(R(10,18,54,28),'#8a92a8').on(R(12,20,52,28),'#a9b1c4').on(E(26,25,5,1.6),'#4aa8ee').on(E(38,23,4,1.4),'#e05a9b').end(); a.new().f(L([(60,20),(60,7),(48,6),(48,13)],3),*CR,1).end(); reg('esc-lavadero-arte',a,choque=(0,36,70,22)); sombra('esc-lavadero-arte',68,9)
# ================ biblioteca
LC=[RO,BL,GN,YE,PU,OR,('#d9668f','#f59ab8','#9a3c62'),('#4aa3b8','#86d0df','#2b6d80')]
def libros(a,x0,x1,y,h,s):
    r=random.Random(s); x=x0
    while x<x1-3:
        w=r.choice((3,4,4,5)); k=h-r.randint(0,4); c=r.choice(LC)
        if x+w>x1: break
        a.new().f(R(x,y-k,x+w,y),*c,.9).on(R(x,y-k+3,x+w,y-k+4),'#ffe9b0')
        if w>3: a.on(R(x,y-4,x+w,y-3),'#ffe9b0')
        a.end(); x+=w+(4 if r.random()<.1 else 0)
def librero(n,s):
    a=A(84,112); a.new().f(R(3,6,81,108,2),*DK,3); veta(a,4,8,80,106,DKG,20); a.end(); a.new().f(R(9,14,75,98),'#3a1c18').end()
    for i,y in enumerate((36,58,80,98)): libros(a,11,74,y,17,s*10+i); a.new().f(R(8,y,76,y+4),*W,1.2).end()
    a.new().f(R(1,2,83,10,2),*W,2).end(); a.new().f(R(1,100,83,109,1),*DK,2).end(); reg(n,a,uso='librero',choque=(0,84,80,22)); sombra(n,80,10)
librero('esc-librero-1',1); librero('esc-librero-2',2); librero('esc-librero-3',3)
a=A(84,62); a.new().f(R(3,10,81,58,2),*DK,3); veta(a,4,12,80,56,DKG,12); a.end(); a.new().f(R(9,17,75,52),'#3a1c18').end()
for i,y in enumerate((32,50)): libros(a,11,74,y,13,70+i); a.new().f(R(8,y,76,y+3),*W,1).end()
a.new().f(R(1,5,83,14,2),*W,2.4).end(); reg('esc-librero-bajo',a,uso='librero',choque=(0,34,80,20),mesa=(2,1,78,8)); sombra('esc-librero-bajo',80,9)
a=A(144,62); patas(a,(8,132),32,59,DK,5); a.new().f(R(6,28,138,39),*DK,2).end(); a.new().f(R(2,6,142,32,4),*W,3); veta(a,4,9,140,30,WG,40); a.on(R(8,18,136,19),W[2]).end(); reg('esc-mesa-lectura',a,choque=(0,24,140,33),mesa=(3,2,134,24)); sombra('esc-mesa-lectura',136,12)
a=A(38,36); a.new().f(E(19,31,8,3),*OLD,1.2).end(); a.new().f(R(18,16,20,30),*OLD,.8).end(); a.new().f(P([(8,6),(30,6),(35,17),(3,17)]),*GN,2.4).end(); a.new().f(R(5,17,33,19),'#fff3b0').end(outline=False); reg('esc-lampara-verde',a,luces='0,6,58,#ffe6a0,14')
def sillon(n,c):
    a=A(58,60); a.new().f(R(8,3,50,40,10),*c,3.4)
    for x,y in((20,14),(29,14),(38,14),(24,23),(34,23)): a.on(E(x,y,1.2,1.2),c[2])
    a.end(); a.new().f(R(10,30,48,46,4),*c,2.6).end(); a.new().f(R(3,22,14,54,5),*c,2.6).f(R(44,22,55,54,5),*c,2.6).end(); a.new().f(R(13,45,45,54,1),*c,2).end(); patas(a,(6,49),53,57,DK,3); reg(n,a,orden=-24,asiento=12); sombra(n,48,9)
sillon('esc-sillon-verde',GN); sillon('esc-sillon-rojo',RO)
a=A(240,140); a.new().f(R(2,2,238,138,4),'#4b2f6b').end(); a.new().f(R(6,6,234,134,3),'#d9a441').f(R(9,9,231,131,2),'#5a3a80').f(R(18,18,222,122,2),'#d9a441').f(R(20,20,220,120,2),'#6b4794').end(outline=False); a.new()
for x in range(36,220,28):
    for y in range(36,116,28): a.f(P([(x,y-6),(x+6,y),(x,y+6),(x-6,y)]),'#8a63b5').f(P([(x,y-2.5),(x+2.5,y),(x,y+2.5),(x-2.5,y)]),'#f3c65a')
a.end(outline=False); reg('esc-alfombra',a,flat=1)
a=A(38,122); 
for x in(5,29): a.new().f(L([(x+ (2 if x<20 else -2),4),(x,118)],3.4),*T,1.2).end()
for y in range(14,116,13): a.new().f(R(6,y,31,y+3),*T,1).end()
reg('esc-escalera-libros',a,choque=(0,104,28,12))
a=A(150,66); a.new().f(R(5,28,145,62),*DK,2.4); veta(a,7,31,143,60,DKG,26); a.end()
for x in(12,56,100): a.new().f(R(x,35,x+38,57,1),*W,1.8); veta(a,x+2,37,x+36,56,WG,4); a.end()
a.new().f(R(2,8,148,31,3),*W,3); veta(a,4,11,146,29,WG,34); a.end(); reg('esc-mostrador',a,choque=(0,24,146,38),mesa=(3,2,140,22)); sombra('esc-mostrador',142,11)
def pila(n,cs,w=26):
    a=A(w+8,8+len(cs)*6); y=len(cs)*6+3
    for i,c in enumerate(cs): d=(i*3)%5; a.new().f(R(3+d,y-6,3+d+w-4,y,1),*c,1.2).on(R(3+d+w-7,y-5,3+d+w-4,y-1),'#fff6dd').end(); y-=6
    reg(n,a)
pila('esc-pila-libros',[BL,RO,YE,GN]); pila('esc-pila-libros-2',[PU,OR,BL],24)
# ================ pasillo
a=A(120,118); a.new().f(R(2,6,118,116,3),'#d8c7a4','#f3e6c8','#a8916a',3)
for y in range(14,116,14): a.on(R(2,y,12,y+1),'#a8916a').on(R(108,y,118,y+1),'#a8916a')
a.end(); a.new().f(R(12,20,108,116),'#3c2018').end()
for x in(13,61):
    a.new().f(R(x,21,x+46,116),*BL,2.4).end(); a.new().f(R(x+8,29,x+38,66,2),'#9fd4ea').on(P([(x+8,58),(x+30,29),(x+38,29),(x+38,34),(x+14,66),(x+8,66)]),'#d9f1fa').end(); a.new().f(R(x+22,29,x+24,66),BL[2]).end(outline=False); a.new().f(R(x+8,74,x+38,106,1),'#386399',BL[1],BL[2],1.4).end()
for x in(53,63): a.new().f(R(x,68,x+4,90,1),*OLD,1.2).end()
a.new().f(R(38,2,82,17,3),'#2f7f63','#5fb58f','#1f5a49',2).end(); letras(a,'SALIDA',None,7,'#eafff2'); reg('esc-puerta',a,orden=-6)
a=A(154,34); a.new().f(R(2,2,152,16,1),'#cfd3de','#f2f4f9','#9aa1b5',2).end(); a.new().f(R(2,16,152,24),'#a4aabd').end(); a.new().f(R(2,22,152,30),'#858ca3').end(); reg('esc-escalon',a,flat=1)
a=A(130,46); a.new().f(R(2,2,128,44,3),'#27477f').f(R(5,5,125,41,2),'#3f6fb5').f(R(8,8,122,38,1),'#5b8ad0').f(R(11,11,119,35,1),'#3f6fb5').end(); letras(a,'BIENVENIDOS',None,18,'#fff6dd',2); reg('esc-tapete',a,flat=1)
def casillero(n,c):
    a=A(78,104); a.new().f(R(3,4,75,96,2),*c,3).end()
    for i in range(3):
        x=6+i*23; a.new().f(R(x,9,x+21,92,1),*c,1.8).end(); a.new()
        for y in(16,20,24): a.f(R(x+5,y,x+16,y+1.4),c[2])
        a.f(R(x+15,50,x+18,58),CR[0]).f(R(x+7,34,x+14,40),'#fff6dd').end(outline=False)
    patas(a,(6,68),95,100,NG,4); reg(n,a,choque=(0,74,72,22)); sombra(n,72,9)
casillero('esc-casilleros-azul',BL); casillero('esc-casilleros-rojo',RO); casillero('esc-casilleros-amarillo',YE)
a=A(98,44); patas(a,(10,82),20,40,NG,4); a.new().f(R(3,16,95,26,2),W[2]).end(); a.new().f(R(3,8,95,20,3),*T,2.4).on(R(4,13,94,14),TG).end(); reg('esc-banca',a,orden=-14,asientos='-26,-8,10;0,-8,10;26,-8,10'); sombra('esc-banca',86,8)
a=A(104,100); a.new().f(R(3,4,101,92,2),*DK,3); veta(a,4,6,100,90,DKG,16); a.end(); a.new().f(R(9,11,95,76),'#cfe9f4','#e9f8ff','#9fcbe0',2).end(); a.new().f(R(9,42,95,45),*W,1).end(outline=False)
def copa(x,y,c,k=1): a.new().f(P([(x-7*k,y),(x+7*k,y),(x+5*k,y+10*k),(x+1.6,y+13*k),(x+1.6,y+17*k),(x-1.6,y+17*k),(x-1.6,y+13*k),(x-5*k,y+10*k)]),*c,1.6).end(); a.new().f(R(x-6*k,y+17*k,x+6*k,y+21*k),*DK,1).end()
copa(26,19,OLD); copa(52,17,OLD,1.15); copa(78,19,CR); copa(24,52,('#c98a5a','#eab98f','#8f5a34')); a.new().f(R(40,54,64,74,1),*OLD,1.6).f(R(43,57,61,71),'#bfe3f7').on(E(52,71,6,6),'#3f6fb5').on(E(52,62,3.4,3.6),'#ffe3cf').end(); a.new().f(E(80,66,8,8),*OR,1.8).on(R(79.4,58,80.4,74),'#7a3414').on(R(72,65.4,88,66.4),'#7a3414').end(); a.new().f(P([(14,76),(30,11),(38,11),(22,76)]),'#ffffff').end(outline=False) if 0 else None
reg('esc-vitrina',a,choque=(0,68,98,22)); sombra('esc-vitrina',96,10)
a=A(48,66); a.new().f(R(6,24,42,60,3),*CR,2.6).on(R(11,42,37,43),CR[2]).on(R(11,48,37,49),CR[2]).end(); a.new().f(R(3,14,45,28,4),*CR,2.6).on(E(23,20,14,4),'#8a92a8').on(E(23,21,12,3),'#9fd4ea').end(); a.new().f(L([(36,18),(36,9),(28,8)],2.6),*CR,1).end(); a.new().f(R(27,9,29,19),'#bfe8fb').end(outline=False); reg('esc-bebedero',a,choque=(2,38,38,20)); sombra('esc-bebedero',38,8)
a=A(112,68); a.new().f(R(2,2,110,66,2),*W,3).end(); a.new().f(R(7,7,105,61),'#d9a76c')
for i in range(70): x=rnd.randint(8,102);y=rnd.randint(8,59);a.on(R(x,y,x+2,y+1),'#c08c52')
a.end(outline=False)
for x,y,w,h,c,p in((12,12,24,18,'#fffdf4','#e5383b'),(40,11,18,24,'#d9ecff','#ffd117'),(62,13,20,15,'#ffd9de','#3f6fb5'),(86,11,15,20,'#fff0c2','#e5383b'),(14,35,18,20,'#d8f3dc','#ffd117'),(38,40,26,16,'#fffdf4','#3f6fb5'),(68,33,16,22,'#fff0c2','#e5383b'),(87,37,14,17,'#e9dcf7','#ffd117')):
    a.new().f(R(x,y,x+w,y+h),c).end(); a.new(); [a.f(R(x+3,y+5+q*3,x+w-3-(q%2)*3,y+6+q*3),'#b9a98f') for q in range(int((h-7)//3))]; a.f(E(x+w/2,y+1,1.6,1.6),p).end(outline=False)
reg('esc-mural',a)
def cartel(n,t,c,s=1):
    w=ancho(t,s)+18; a=A(w,12+7*s+2); a.new().f(R(2,2,w-2,11+7*s,3),*W,2).end(); a.new().f(R(5,5,w-5,8+7*s,2),'#f6efd6').end(outline=False); letras(a,t,None,5+int(2.2*s),c,s); reg(n,a,orden=150)
cartel('esc-cartel-clases','CLASES','#27477f',2); cartel('esc-cartel-arte','ARTE','#8d2c66',2); cartel('esc-cartel-biblioteca','BIBLIOTECA','#256046',2); cartel('esc-cartel-cancha','CANCHA','#a84c1c',2)
def marco(n,c,q):
    """marco de un paso de 3 casillas (96 px) en un muro: se pasa por debajo."""
    a=A(124,132); a.new().f(P([(3,130),(3,24),(8,10),(20,3),(104,3),(116,10),(121,24),(121,130)]),*c,3); veta(a,4,6,120,128,q,26); a.cut(P([(14,132),(14,28),(18,18),(27,14),(97,14),(106,18),(110,28),(110,132)])).end()
    for x in(1,109): a.new().f(R(x,120,x+14,131,1),*c,1.6).end()
    reg(n,a)
marco('esc-marco-claro',W,WG); marco('esc-marco-oscuro',DK,DKG)
a=A(38,78); a.new().f(R(2,3,36,8,2),*OLD,1.4).end(); a.new().f(P([(5,8),(33,8),(33,60),(19,72),(5,60)]),*OLD,1).f(P([(8,9),(30,9),(30,58),(19,68),(8,58)]),*RO,2).end(); a.new().f(P([(19+(9 if i%2==0 else 3.8)*math.sin(i*math.pi/5),32-(9 if i%2==0 else 3.8)*math.cos(i*math.pi/5)) for i in range(10)]),OLD[1]).end(outline=False); reg('esc-estandarte',a)
# ================ cancha
def cancha():
  a=A(1090,330); a.new()
  _cancha(a)
LN='#fff4dc'
def _cancha(a):

    Z=1088; H=328
    def linea(p,w=3): a.f(L(p,w),LN)
    # mitades: roja y azul; zonas pintadas
    a.f(P([(4,4),(544,4),(544,324),(4,324)]),'#e3a868').f(P([(544,4),(1084,4),(1084,324),(544,324)]),'#e3a868')
    for x in range(4,1086,24):
        for y in range(4,324,8):
            k=(x//24*5+y//8*3)%7
            if k<2: a.on(R(x,y,x+24,y+7),'#dd9f5d')
            if k==5: a.on(R(x,y,x+24,y+7),'#e9b277')
    for y in range(11,324,8): a.on(R(4,y,1084,y+1),'#d0914f')
    for y in range(4,324,8):
        o=(y//8*37)%72
        for x in range(4+o,1084,72): a.on(R(x,y,x+1,y+7),'#c98a49')
    a.f(R(4,94,184,234),'#c8434d').f(R(904,94,1084,234),'#3f6fb5')
    for s,c in((184,'#c8434d'),(904,'#3f6fb5')): a.f(E(s,164,46,46),LN).f(E(s,164,43,43),c if 0 else '#e3a868')
    a.f(R(4,94,184,234),'#c8434d').f(R(904,94,1084,234),'#3f6fb5')
    for p in([(4,94),(184,94),(184,234),(4,234)],[(1084,94),(904,94),(904,234),(1084,234)]): linea(p)
    a.f(E(544,164,56,56),LN).f(E(544,164,53,53),'#d98a4a').f(E(544,164,30,30),'#eeb13a').f(E(544,164,27,27),'#d98a4a')
    linea([(544,4),(544,324)])
    for sg,x0 in((1,34),(-1,1054)):
        pts=[(x0+sg*250*math.cos(t),164+140*math.sin(t)) for t in np.linspace(-math.pi/2,math.pi/2,50)]; linea([(4 if sg>0 else 1084,24)]+pts+[(4 if sg>0 else 1084,304)])
    linea([(4,4),(1084,4),(1084,324),(4,324),(4,4)],4)
    a.end(outline=False); reg('esc-cancha',a,flat=1)
if '--todo' in sys.argv or not os.path.exists(D+'esc-cancha.png'): cancha()
else: OUT['esc-cancha']=dict(size=Image.open(D+'esc-cancha.png').size,flat=1)
# aro visto de lado: poste atrás de la línea, brazo, tablero y red. El de la izquierda mira a la derecha.
def aro(n,c,flip):
    a=A(92,150); a.new().f(R(4,132,40,146,3),*NG,2.4).end(); a.new().f(R(14,30,22,136,1),*NG,2).end(); a.new().f(R(11,84,25,130,3),*c,2.4).end(); a.new().f(L([(18,34),(46,44)],5),*NG,1.4).f(L([(18,62),(46,50)],4),*NG,1.2).end()
    a.new().f(P([(44,10),(56,4),(56,66),(44,72)]),'#f4f7fc','#ffffff','#b9c2d4',2).end(); a.new().f(P([(47,38),(53,35),(53,52),(47,55)]),c[0]).f(P([(48.5,41),(51.5,39.5),(51.5,49),(48.5,50.5)]),'#f4f7fc').end(outline=False)
    a.new().f(R(53,55,60,60),*OR,1).end()
    a.new()
    for i in range(7): x=60+i*4; a.f(L([(x,61),(66+i*2,82)],1),'#f4f7fc').f(L([(x+3,61),(64+i*2,82)],1),'#dfe5ef')
    a.f(L([(64,72),(80,72)],1),'#dfe5ef').end(outline=False)
    im=a.img(); b=A(92,150); b.new().f(E(72,59,15,5.4),*OR,1.6).cut(E(72,58.6,11.6,3.2)).end(); im.alpha_composite(b.img()); im=im.transpose(0) if flip else im; reg(n,im,choque=(1,118,36,16) if not flip else (50,118,36,16),orden=-8,aro='72,59,72,138' if not flip else '19,59,19,138'); sombra(n,54,10)
aro('esc-aro-rojo',RO,False); aro('esc-aro-azul',BL,True)
# el tablero de puntos: los números los pone el juego
a=A(150,72); a.new().f(R(3,3,147,69,4),*NG,3).end(); a.new().f(R(9,9,141,63,2),'#1d2033').end(outline=False); a.new().f(R(12,12,70,24,1),*RO,1.4).f(R(80,12,138,24,1),*BL,1.4).end(outline=False); letras(a,'ROJO',None if 0 else 33,16,'#ffe9e9'); letras(a,'AZUL',101,16,'#e6f0ff'); a.new().f(R(16,28,66,59,1),'#10121f').f(R(84,28,134,59,1),'#10121f').f(R(73,36,77,40),'#ffd117').f(R(73,47,77,51),'#ffd117').end(outline=False); reg('esc-marcador',a,marcador='13,25,50,31;81,25,50,31')
# gradas: tres escalones; se camina y se sienta sobre ellas
a=A(260,108); a.new()
for i in range(3):
    y=4+i*33; c=(BL,RO,BL)[i]; a.f(R(3,y,257,y+22),*T,2.4)
    for k in(7,14): a.on(R(3,y+k,257,y+k+1),TG)
    a.f(R(3,y+22,257,y+33),'#8a5a34'); 
    for x in range(20,257,40): a.on(R(x,y+22,x+3,y+33),'#6d4326')
    for x in range(12,250,30): a.f(R(x,y+4,x+20,y+14,2),*c,1.6)
a.end(); reg('esc-gradas',a,flat=1)
a=A(56,56); a.new().f(P([(6,16),(50,16),(45,50),(11,50)]),'#5b6178').end(); 
def bola(x,y,r=7.5): a.new().f(E(x,y,r,r),*OR,2).on(L([(x-r,y),(x+r,y)],1),'#7a3414').on(L([(x,y-r),(x,y+r)],1),'#7a3414').end()
for x,y in((17,14),(38,15),(28,9),(23,20),(35,21)): bola(x,y)
a.new().f(R(3,20,53,26,2),*BL,1.6).end(); a.new()
for x in range(8,50,6): a.f(L([(x,26),(x+(28-x)*.16,49)],1.4),BL[0])
for y in(33,41): a.f(R(8,y,48,y+1.6),BL[0])
a.end(); a.new().f(R(9,46,47,52,2),*BL,1.6).end(); reg('esc-cesta-balones',a,uso='cesta-balones',choque=(1,30,46,18)); sombra('esc-cesta-balones',40,9)
a=A(160,40); a.new().f(L([(2,4),(40,10),(80,12),(120,10),(158,4)],1.4),NG[0]).end(outline=False)
for i,x in enumerate(range(6,152,18)): y=5+7*math.sin((x+8)/160*math.pi); c=(RO,YE,BL)[i%3]; a.new().f(P([(x,y),(x+14,y),(x+7,y+20)]),*c,1.6).end()
reg('esc-banderines',a)
# la varita del maestro, apoyada
a=A(12,46); a.new().f(L([(6,34),(6,5)],2.2),*T,.8).end(); a.new().f(R(4,30,8,43,1),*RO,1).end(); a.new().f(E(6,4,2,2),*OLD,1).end(); reg('esc-varita',a,cosa='varita')
if __name__=='__main__':
    # hoja para mirar
    im=Image.new('RGBA',(1500,1250),'#8fa0a8'); x=y=8; hh=0
    for n in OUT:
        if n=='esc-cancha': continue
        p=Image.open(D+n+'.png')
        if x+p.width>1490: x=8;y+=hh+8;hh=0
        im.alpha_composite(p,(x,y)); x+=p.width+10; hh=max(hh,p.height)
    im=im.crop((0,0,1500,y+hh+8)); im.save('/tmp/hoja.png'); print(im.size,len(OUT))
