"""Pixel art from flat shapes: drawn 8x bigger without soft edges, then each pixel takes its commonest color."""
import numpy as np, math
from PIL import Image, ImageDraw
K=8
def rgb(h):
    h=h.lstrip('#'); h=h if len(h)==6 else ''.join(c*2 for c in h); return tuple(int(h[i:i+2],16) for i in (0,2,4))
def mix(a,b,t): a,b=rgb(a) if isinstance(a,str) else a, rgb(b) if isinstance(b,str) else b; return tuple(round(x+(y-x)*t) for x,y in zip(a,b))
def dark(c,t=.62): return mix(c,'#2a1226',t)
class Part:
    """A piece: shapes in the art's units (u of them = 1 output px / s)."""
    def __init__(s,w,h,scale): s.w,s.h,s.sc=w,h,scale; s.im=np.zeros((h*K,w*K,4),np.uint8)
    def mask(s,fn):
        m=Image.new('L',(s.w*K,s.h*K)); d=ImageDraw.Draw(m); f=s.sc*K
        fn(d,f); return np.array(m)>0
    def put(s,m,c): s.im[m]=(*(rgb(c) if isinstance(c,str) else c),255)
def E(cx,cy,rx,ry,rot=0):
    if not rot: return lambda d,f: d.ellipse([(cx-rx)*f,(cy-ry)*f,(cx+rx)*f,(cy+ry)*f],fill=255)
    pts=[(cx+rx*math.cos(t)*math.cos(rot)-ry*math.sin(t)*math.sin(rot),cy+rx*math.cos(t)*math.sin(rot)+ry*math.sin(t)*math.cos(rot)) for t in np.linspace(0,2*math.pi,60)]
    return P(pts)
def P(pts): return lambda d,f: d.polygon([(x*f,y*f) for x,y in pts],fill=255)
def R(x0,y0,x1,y1,r=0): return lambda d,f: d.rounded_rectangle([x0*f,y0*f,x1*f-1,y1*f-1],r*f,fill=255)
def L(pts,w):
    def g(d,f):
        d.line([(x*f,y*f) for x,y in pts],fill=255,width=max(1,int(w*f)),joint='curve')
        for x,y in (pts[0],pts[-1]): d.ellipse([(x-w/2)*f,(y-w/2)*f,(x+w/2)*f,(y+w/2)*f],fill=255)
    return g
def shift(m,dx,dy):
    o=np.zeros_like(m); h,w=m.shape; dx,dy=int(dx),int(dy)
    o[max(0,dy):h+min(0,dy),max(0,dx):w+min(0,dx)]=m[max(0,-dy):h+min(0,-dy),max(0,-dx):w+min(0,-dx)]; return o
class Art:
    def __init__(s,w,h,scale=1.0,inner=True):
        s.w,s.h,s.sc,s.inner=w,h,scale,inner; s.out=np.zeros((h,w,4),np.uint8); s.cur=None
    def new(s): s.cur=Part(s.w,s.h,s.sc); return s
    def f(s,fn,c,light=None,shade=None,n=2.2):
        """fills a shape; shade: darker rim down-right; light: lighter rim up-left; n: how thick (units)."""
        if s.cur is None: s.new()
        m=s.cur.mask(fn); s.cur.put(m,c); q=n*s.sc*K
        if shade: s.cur.put(m&~shift(m,-q*.8,-q),shade)
        if light: s.cur.put(m&~shift(m,q*.7,q*.8)&~(m&~shift(m,-q*.8,-q) if shade else np.zeros_like(m)),light)
        s.last=m; return s
    def on(s,fn,c):
        """only over what the current piece already has."""
        m=s.cur.mask(fn)&(s.cur.im[...,3]>0); s.cur.put(m,c); return s
    def cut(s,fn): m=s.cur.mask(fn); s.cur.im[m]=0; return s
    def end(s,line=None,outline=True):
        """the piece goes over the picture, with a line around it."""
        a=s.cur.im; h,w=s.h,s.w; b=a.reshape(h,K,w,K,4).transpose(0,2,1,3,4).reshape(h,w,K*K,4)
        code=(b[...,0].astype(np.int64)<<16)|(b[...,1].astype(np.int64)<<8)|b[...,2]
        full=(b[...,3]>0).sum(-1)>=K*K*.45
        o=np.zeros((h,w,4),np.uint8)
        same=full&(code.min(-1)==code.max(-1)); k0=code[...,0]; o[same]=np.stack([(k0>>16)&255,(k0>>8)&255,k0&255,np.full_like(k0,255)],-1)[same].astype(np.uint8)
        for y,x in zip(*np.nonzero(full&~same)):
            v=code[y,x][b[y,x,:,3]>0]; u,c=np.unique(v,return_counts=True); k=int(u[c.argmax()]); o[y,x]=((k>>16)&255,(k>>8)&255,k&255,255)
        if outline and s.inner is not False or outline=='si': o=ring(o,line)
        q=o[...,3]>0; s.out[q]=o[q]; s.cur=None; return s
    def img(s,ringed=False):
        o=ring(s.out,None) if ringed else s.out; return Image.fromarray(o.copy()).copy()
def ring(o,line):
    h,w=o.shape[:2]; r=o.copy(); full=o[...,3]>0
    for y in range(h):
        for x in range(w):
            if full[y,x]: continue
            near=[o[yy,xx,:3] for yy,xx in ((y-1,x),(y+1,x),(y,x-1),(y,x+1)) if 0<=yy<h and 0<=xx<w and full[yy,xx]]
            if near: r[y,x]=(*(rgb(line) if line else dark(tuple(int(v) for v in np.mean(near,0)),.66)),255)
    return r
def crop(im,pad=0):
    b=im.getbbox(); return im.crop((b[0]-pad,b[1]-pad,b[2]+pad,b[3]+pad)) if pad else im.crop(b)
