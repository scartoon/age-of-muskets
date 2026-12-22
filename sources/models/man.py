"""Builds the soldiers. Clothing is modelled as solid shapes (distance fields), turned into meshes, and thinned to three
levels of detail. Heads come from the MakeHuman base mesh and its shape targets (CC0). Output: models/men.json"""
import numpy as np, json, sys, os
from skimage.measure import marching_cubes
from scipy.spatial import cKDTree
import fast_simplification as fs
S=dict(coat=0,facing=1,breeches=2,stocking=3,skin=4,hair=5,hat=6,lace=7,leather=8,wood=9,steel=10,shoe=11,linen=12,horse=13,mane=14,bayonet=15,cloth=16,brass=17,mouth=18,pack=19)
# joints in the standing pose, arms hanging; limb bones run down their own -y
O={0:(0,.93,0),1:(0,1.07,0),2:(0,1.57,.01),3:(.185,1.44,0),4:(.185,1.15,0),5:(-.185,1.44,0),6:(-.185,1.15,0),7:(.095,.91,0),8:(.095,.48,0),9:(-.095,.91,0),10:(-.095,.48,0),11:(0,0,0),12:(0,0,0)}
O={k:np.array(v,float) for k,v in O.items()}
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def smin(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b*(1-h)+a*h-k*h*(1-h)
smax=lambda a,b,k:-smin(-a,-b,k)
def ell(p,c,r): q=(p-np.array(c))/np.array(r); k=np.linalg.norm(q,axis=-1); return (k-1)*min(r) if True else 0
def cap(p,a,b,ra,rb):
    a=np.array(a,float); b=np.array(b,float); pa=p-a; ba=b-a; h=np.clip((pa@ba)/(ba@ba),0,1); return np.linalg.norm(pa-h[...,None]*ba,axis=-1)-(ra+(rb-ra)*h)
def box(p,c,s,r=.005,R=None):
    q=p-np.array(c); 
    if R is not None: q=q@R
    q=np.abs(q)-(np.array(s)-r); return np.linalg.norm(np.maximum(q,0),axis=-1)+np.minimum(q.max(-1),0)-r
def rot(x=0,y=0,z=0):
    cx,sx,cy,sy,cz,sz=np.cos(x),np.sin(x),np.cos(y),np.sin(y),np.cos(z),np.sin(z)
    return np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]])@np.array([[1,0,0],[0,cx,-sx],[0,sx,cx]])@np.array([[cz,-sz,0],[sz,cz,0],[0,0,1]])
class Loft:
    """rings (y, rx, rz, cx, cz, squareness) interpolated smoothly; fold(theta,y) pushes the surface out"""
    def __init__(s,rings,fold=None,cap=.012):
        from scipy.interpolate import PchipInterpolator as P
        R=np.array(sorted([list(r)+[0]*(5-len(r)) if len(r)<6 else r for r in [tuple(r)+(0,)*(5-len(r))+(2.0,) if len(r)<6 else r for r in rings]]),float); s.y0,s.y1=R[0,0],R[-1,0]; s.f=P(R[:,0],R[:,1:],axis=0); s.fold=fold; s.cap=cap
    def __call__(s,p):
        y=np.clip(p[...,1],s.y0,s.y1); v=s.f(y); x=p[...,0]-v[...,2]; z=p[...,2]-v[...,3]; n=v[...,4]
        k=(np.abs(x/v[...,0])**n+np.abs(z/v[...,1])**n)**(1/n)+1e-9; rad=np.hypot(x,z)+1e-9; d=rad*(1-1/k)          # radial distance
        if s.fold is not None: d=d-s.fold(np.arctan2(x,z),p[...,1])
        d=d*.8; e=np.abs(p[...,1]-(s.y0+s.y1)/2)-(s.y1-s.y0)/2; return smax(d,e,s.cap)
def grid(f,lo,hi,h):
    n=[int(np.ceil((b-a)/h))+1 for a,b in zip(lo,hi)]; ax=[np.arange(k)*h+a for k,a in zip(n,lo)]
    out=np.empty(n,np.float32)
    for i in range(0,n[0],24):
        P=np.stack(np.meshgrid(ax[0][i:i+24],ax[1],ax[2],indexing='ij'),-1); out[i:i+24]=f(P)
    v,t,_,_=marching_cubes(out,0,spacing=(h,)*3); return v+np.array(lo),t[:,::-1].astype(np.int64)
def normals(f,v,h=.0025):
    n=np.stack([f(v+np.eye(3)[i]*h)-f(v-np.eye(3)[i]*h) for i in range(3)],-1); return n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-12)
def vnorm(v,t):
    n=np.zeros_like(v); c=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]])
    for k in range(3): np.add.at(n,t[:,k],c)
    return n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-12)
def thin(v,t,n):
    a,b=v.astype(np.float32),t.astype(np.int32)
    n=max(int(n),8)
    for g in(3,3,4,4,5,5,6,6,7):
        if len(b)<=max(n*1.05,n+2): break
        x,y=fs.simplify(a,b.astype(np.int32),target_count=n,agg=g)
        if len(y)<n*.8: break                                          # it has begun to fall apart
        a,b=x.astype(np.float32),y
    return a.astype(float),b.astype(np.int64)
class Part:
    O=O
    """one thing worn or carried. counts = triangles at near / middle / far; 0 leaves it out"""
    def __init__(s,slot,v,t,counts,bone,f=None,col=None,ao=None,nrm=None,keepn=False):
        s.far=int(counts[2]*.45); s.far=8 if 4<=s.far<8 else s.far; s.alt={}; s.slot=S[slot]; s.v,s.t,s.counts,s.bone,s.f,s.col,s.ao,s.keepn=v,t,counts,bone,f,col,ao,keepn
        if ((v[t[:,0]]*np.cross(v[t[:,1]],v[t[:,2]])).sum()<0): s.t=t[:,::-1]
    def lod(s,l,occ):
        n=s.counts[l] if l<3 else s.far
        if not n: return None
        v,t=s.alt[l] if l in s.alt else thin(s.v,s.t,n)
        nr=normals(s.f,v) if s.f is not None and l<2 else vnorm(v,t)
        if s.f is not None and l<2:                                    # a flipped or spiky normal shades worse than a plain one
            g=vnorm(v,t); bad=(nr*g).sum(1)<.35; nr[bad]=g[bad]
        c=np.ones((len(v),3)) if s.col is None else s.col(v,l)
        b,b2,w=s.bone(v) if callable(s.bone) else (np.full(len(v),s.bone),np.zeros(len(v),int),np.zeros(len(v)))
        a=np.ones(len(v)) if occ is None else occ(v,nr)
        if s.ao is not None: a=a*s.ao(v)
        L=v-np.array([s.O[int(k)] for k in b]); return dict(p=L,n=nr,b=b,b2=b2,w=w,s=np.full(len(v),s.slot),c=c,a=a,t=t)
def join(ps):
    o=0; R={k:[] for k in 'p n b b2 w s c a t'.split()}
    for q in ps:
        if q is None: continue
        for k in R: R[k].append(q[k]+o if k=='t' else q[k])
        o+=len(q['p'])
    return {k:np.concatenate(v) for k,v in R.items()}
