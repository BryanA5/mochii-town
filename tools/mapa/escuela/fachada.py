"""La fachada de la escuela con el acabado del restaurante: python tools/mapa/escuela/fachada.py <escuela.png> [salida.png]
Reduce el dibujo grande, le quita el contorno grueso, pasa cada material a los colores de cafeteria.png y le pone un contorno
fino. Sale siempre de 412x258: así la puerta, los choques y las luces de escuela.tsj siguen en su sitio."""
import sys, numpy as np
from PIL import Image, ImageFilter
SRC=sys.argv[1]; OUT=sys.argv[2] if len(sys.argv)>2 else 'assets/mapa/objetos/escuela.png'; W,H=412,258
QUITA=6  # px del dibujo grande que se comen al contorno
rgb=lambda h: np.array([int(h[i:i+2],16) for i in (1,3,5)])
# de oscuro a claro, con la luz (0-255) hasta la que llega cada tono
RAMPA={
 'nieve':[('#303f56',58),('#526581',98),('#7c87be',140),('#909cd2',163),('#aeb8ea',192),('#c8d3f6',223),('#dde6f9',232),('#eef4fc',256)],
 'alero':[('#2b2f42',26),('#303f56',52),('#41526c',72),('#526581',256)],
 'vidrio':[('#303f56',62),('#41526c',92),('#5c7da3',128),('#86a9c6',165),('#c8d3f6',256)],
 'madera':[('#2b2126',36),('#542a26',62),('#6d362e',84),('#864233',104),('#9d4c36',122),('#bb5a3c',146),('#dd7b3e',256)],
 'piedra':[('#2b2126',36),('#433438',62),('#654f4c',92),('#806b64',116),('#9e8575',140),('#b9a089',172),('#cfb7a0',256)],
 'muro':[('#806b64',120),('#b9a089',165),('#d9c0a2',198),('#e6d1b2',222),('#fae7cf',256)],
 'rojo':[('#542a26',36),('#a22b2f',72),('#bf3a39',92),('#d54c44',256)],
 'oro':[('#864233',110),('#c98343',150),('#e9a953',178),('#fbc464',256)],
 'negro':[('#2b2126',48),('#433438',78),('#654f4c',256)],
}
im=Image.open(SRC).convert('RGBA'); m=im.getchannel('A').point(lambda v:255 if v>=128 else 0)
m=m.filter(ImageFilter.MinFilter(2*QUITA+1)); im.putalpha(m); im=im.crop(m.getbbox())
a=np.array(im).astype(float); pm=a.copy(); pm[...,:3]*=a[...,3:]/255
sm=np.array(Image.fromarray(pm.astype(np.uint8)).resize((W,H),Image.BOX)).astype(float); al=sm[...,3]; mask=al>140
box=np.where(al[...,None]>0,sm[...,:3]*255/np.maximum(al[...,None],1),0); fill=Image.new('RGB',im.size,'#8f9cd0'); fill.paste(im,(0,0),im.getchannel('A'))
c=np.clip(.45*box+.55*np.array(fill.resize((W,H),Image.LANCZOS)).astype(float),0,255)
r,g,b=c[...,0],c[...,1],c[...,2]; lum=.299*r+.587*g+.114*b; mx,mn=c.max(-1),c.min(-1); sat=(mx-mn)/np.maximum(mx,1); d=np.maximum(mx-mn,1)
hue=np.where(mx==r,((g-b)/d)%6,np.where(mx==g,(b-r)/d+2,(r-g)/d+4))*60
azul=(hue>190)&(hue<285); vid=azul&(sat>.52)&(b>150)
cl=np.full((H,W),'negro',object)
warm=~azul&(lum>=34)
cl[warm&(sat>=.55)]='madera'; cl[warm&(sat<.55)]='piedra'; cl[warm&(sat<.5)&(lum>178)]='muro'; cl[warm&(sat>=.24)&(sat<.5)&(lum>190)]='muro'
cl[warm&(sat>.72)&(hue>=33)&(hue<62)&(lum>120)]='oro'; cl[warm&(sat>.68)&((hue<9)|(hue>340))&(r>105)]='rojo'
cl[(cl=='madera')&(lum>132)&(sat<.63)]='piedra' # la mezcla de crema y madera, al achicar
cl[azul]='nieve'; cl[azul&(sat>.5)&(lum<112)]='alero'; cl[vid]='vidrio'
cl[azul&(lum<30)&(sat<.6)]='negro'
out=np.zeros((H,W,3),int)
for k,ra in RAMPA.items():
    q=cl==k; v=lum[q]; i=np.searchsorted([t for _,t in ra][:-1],v,side='right'); out[q]=np.array([rgb(h) for h,_ in ra])[i]
# píxeles sueltos: el color de sus vecinos
code=(out[...,0]<<16)|(out[...,1]<<8)|out[...,2]; code[~mask]=-1
for _ in range(2):
    p=np.pad(code,1,constant_values=-1); nb=np.stack([p[:-2,1:-1],p[2:,1:-1],p[1:-1,:-2],p[1:-1,2:]])
    for y,x in zip(*np.nonzero((code>=0)&(nb!=code[None]).all(0))):
        v=nb[:,y,x]; v=v[v>=0]
        if len(v):
            u,n=np.unique(v,return_counts=True)
            if n.max()>=2: code[y,x]=u[n.argmax()]
# contorno de 1 px: gris azulado en la nieve (más claro arriba), casi negro en la pared
p=np.pad(mask,1); up=mask&~p[:-2,1:-1]; edge=mask&~(p[:-2,1:-1]&p[2:,1:-1]&p[1:-1,:-2]&p[1:-1,2:]); inn=mask&~edge
hexi=lambda h:int(h[1:],16); osc={hexi(h) for h in('#303f56','#526581','#2b2f42','#41526c','#2b2126')}
for y,x in zip(*np.nonzero(edge)):
    code[y,x]=hexi('#2b2126') if y>184 else hexi('#526581') if up[y,x] else hexi('#303f56')
# lo que quedaba del contorno viejo por dentro, en la nieve: su color de al lado
p=np.pad(edge,1); near=inn&(p[:-2,1:-1]|p[2:,1:-1]|p[1:-1,:-2]|p[1:-1,2:]); yy=np.arange(H)[:,None]
code[near&(yy<172)&np.isin(code,list(osc))]=hexi('#909cd2')
o=np.zeros((H,W,4),np.uint8); o[mask]=np.stack([(code>>16)&255,(code>>8)&255,code&255,np.full_like(code,255)],-1)[mask]; Image.fromarray(o).save(OUT); print(W,H,'colores',len(np.unique(code[mask])))
