"""Lo que comparten los dibujos de la escuela: paletas, veta de la madera, letras y el registro de cada pieza."""
import os,random,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from pix import *
D='assets/mapa/objetos/'
rnd=random.Random(7); OUT={}
def A(w,h): return Art(w,h,1.0)
# (base, luz, sombra)
W=('#b5733f','#dba066','#844b28'); WG='#9f6236'      # madera
T=('#d9a05c','#f3cb8c','#b47c40'); TG='#c98f4e'      # madera clara
DK=('#7a4630','#a3674a','#53291f'); DKG='#683a28'    # madera oscura
RO=('#b8323f','#e2606a','#7f2036'); BL=('#3f6fb5','#74a3e0','#27477f'); GN=('#3f8f66','#74c295','#256046')
YE=('#eeb13a','#ffdc80','#c58420'); PU=('#7a4fa8','#a982d3','#4f2f78'); OR=('#e0752f','#f9a766','#a84c1c')
CR=('#c5ccd9','#f4f7fc','#8a92a8'); NG=('#4a4d60','#767b94','#33354a'); PA=('#f6efd6','#ffffff','#cdb794'); OLD=('#d9a441','#ffe08a','#a06a24')
def veta(a,x0,y0,x1,y1,c,n,mn=4,mx=12):
    for _ in range(n):
        y=rnd.randint(int(y0),int(y1)-1); x=rnd.randint(int(x0),max(int(x0),int(x1)-3)); a.on(R(x,y,max(x+1,min(x1,x+rnd.randint(mn,mx))),y+1),c)
def reg(n,a,**p):
    """guarda la pieza recortada. choque=[x,y,w,h], orden, mesa, uso, cosa, asientos, luces, flat, pizarra: propiedades del tileset."""
    im=a.img() if isinstance(a,Art) else a; b=im.getbbox(); im=im.crop(b); im.save(D+n+'.png'); OUT[n]=dict(size=im.size,off=b[:2],**p); return im
def sombra(n,w,h=9):
    a=A(w+2,h+2); a.new().f(E((w+2)/2,(h+2)/2,w/2,h/2),'#000000').end(outline=False); a.img().save(D+n+'-sombra.png'); OUT[n]['sombra']=(w+2,h+2)
def paste(a,im,x,y):
    o=Image.fromarray(a.out); o.alpha_composite(im,(int(x),int(y))); a.out=np.array(o); return a
F={'A':'111 101 111 101 101','B':'110 101 110 101 110','C':'111 100 100 100 111','D':'110 101 101 101 110','E':'111 100 110 100 111','F':'111 100 110 100 100','G':'1111 1000 1011 1001 1111','H':'101 101 111 101 101','I':'1 1 1 1 1','J':'011 001 001 101 111','L':'100 100 100 100 111','M':'10001 11011 10101 10001 10001','N':'1001 1101 1011 1001 1001','O':'111 101 101 101 111','P':'111 101 111 100 100','Q':'1111 1001 1001 1011 1111','R':'110 101 110 101 101','S':'111 100 111 001 111','T':'111 010 010 010 010','U':'101 101 101 101 111','V':'101 101 101 101 010','X':'101 101 010 101 101','Y':'101 101 010 010 010','Z':'111 001 010 100 111',
 '0':'111 101 101 101 111','1':'01 11 01 01 01','2':'111 001 111 100 111','3':'111 001 111 001 111','4':'101 101 111 001 001','+':'000 010 111 010 000','=':'000 111 000 111 000',' ':'00 00 00 00 00','!':'1 1 1 0 1','.':'0 0 0 0 1','a':'000 011 101 101 011','b':'100 110 101 101 110','c':'000 011 100 100 011'}
def ancho(t,s=1): return sum((len(F[c].split()[0])+1)*s for c in t)-s
def letras(a,t,x,y,c,s=1):
    """x None: centradas en el ancho de la pieza."""
    if x is None: x=(a.w-ancho(t,s))//2
    a.new()
    for ch in t:
        g=F[ch].split()
        for j,r in enumerate(g):
            for i,v in enumerate(r):
                if v=='1': a.f(R(x+i*s,y+j*s,x+i*s+s,y+j*s+s),c)
        x+=(len(g[0])+1)*s
    a.end(outline=False); return x
