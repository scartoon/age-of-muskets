from man import *
MH=os.environ.get('MAKEHUMAN','makehuman')+'/'   # base.obj, and the shape targets in t/
# ---------- heads ----------
_v=[];_g=None;_F={}
for l in open(MH+'base.obj'):
    if l.startswith('v '): _v.append([float(x) for x in l.split()[1:4]])
    elif l.startswith('g '): _g=l.split()[1]
    elif l.startswith('f '): _F.setdefault(_g,[]).append([int(x.split('/')[0])-1 for x in l.split()[1:]])
BASE=np.array(_v)
def target(n):
    d=np.zeros_like(BASE)
    for l in open(MH+'t/'+n+'.target'):
        if l[0]!='#' and l.strip(): a=l.split(); d[int(a[0])]+=[float(x) for x in a[1:4]]
    return d
K=.1025; TOP=1.876/.1074-8.17
def place(v): return np.stack([v[:,0]*K,(v[:,1]-TOP)*K+1.79,v[:,2]*K-.035],1)
FACES=[ # each man's face: shape targets and how far to push them, and his colouring
 dict(old=.15,t={'head-oval':.5,'nose-hump-incr':.6,'l-cheek-volume-decr':.5,'r-cheek-volume-decr':.5},beard=.35,skin=(1,1,1)),
 dict(old=.45,t={'head-square':.7,'chin-width-incr':.7,'nose-scale-horiz-incr':.6,'eyebrows-trans-down':.5},beard=.75,skin=(.96,.9,.86)),
 dict(old=.0,t={'head-round':.6,'nose-point-up':.5,'chin-height-incr':.2},beard=.08,skin=(1.05,1.02,1.0)),
 dict(old=.7,t={'head-rectangular':.7,'nose-scale-vert-incr':.7,'nose-point-down':.6,'l-cheek-volume-decr':1,'r-cheek-volume-decr':1,'l-cheek-bones-incr':.6,'r-cheek-bones-incr':.6},beard=.6,moust=1,skin=(.92,.86,.8)),
 dict(old=.3,t={'head-invertedtriangular':.6,'nose-scale-depth-incr':.6,'chin-prominent-incr':.7,'eyebrows-trans-forward':.5},beard=.5,skin=(1,.95,.92))]
_y=target('caucasian-male-young')+target('universal-male-young-averagemuscle-averageweight'); _o=target('caucasian-male-old')+target('universal-male-old-averagemuscle-averageweight')
def tris(names): return np.array([[f[0],f[i],f[i+1]] for n in names for f in _F[n] for i in range(1,len(f)-1)])
def head(k,cut=1.462):
    F=FACES[k]; v=BASE+_y*(1-F['old'])+_o*F['old']
    for n,a in F['t'].items(): v=v+target(n)*a
    v=place(v); t=tris(['body']); q=v[t]; keep=((q[...,1]>1.535)|((q[...,1]>cut)&(np.hypot(q[...,0],q[...,2])<.074))).all(1)&(np.abs(q[...,0])<.13).all(1); t=t[keep]; return v,t
def sub(v,t): u,i=np.unique(t,return_inverse=True); return v[u],i.reshape(t.shape),u
# ---------- clothing: distance fields in the standing pose ----------
def pleats(th,y):
    a=np.abs(th); A=sm(.98,.58,y); side=np.exp(-((a-1.72)/.42)**2); back=sm(2.2,3.1,a)
    f=A*(.022*side*np.sin(26*th+1.5*np.sin(y*9))+.012*(1-side)*np.sin(9*th+2.2*np.sin(y*5+th))+.009*back*np.cos(18*th))
    w=np.exp(-((y-1.0)/.075)**2)*.006*np.sin(62*y+2.6*np.sin(2*th+.6)+th)          # cloth gathered at the belt
    c=sm(1.08,1.2,y)*sm(1.45,1.32,y)*.005*np.sin(30*y-7*a+1.2*np.sin(3*th))           # pull across chest and back
    return f+w+c
TR=Loft([(.505,.262,.225,0,-.012),(.62,.243,.205,0,-.01),(.76,.212,.176,0,-.006),(.88,.186,.152,0,-.004),(.99,.157,.126,0,0),(1.08,.155,.121,0,.004),(1.2,.168,.129,0,.006,2.2),(1.3,.178,.128,0,.002,2.3),(1.375,.172,.112,0,-.006,2.3),(1.435,.132,.09,0,-.012),(1.48,.082,.074,0,-.01),(1.5,.066,.064,0,-.008)],pleats,.01)
def slit(p): w=.004+np.maximum(0,.965-p[...,1])*.34; return np.maximum(np.abs(p[...,0])-w,.03-p[...,2])
def torso(p):
    d=TR(p)
    for s in(1,-1): d=smin(d,cap(p,(.06*s,1.452,-.012),(.165*s,1.412,-.004),.044,.056),.035)
    return smax(d,-np.maximum(slit(p),p[...,1]-.965),.006)
def base(p):                                          # what belts lie on: no slit, no pleats
    d=BT(p)
    for s in(1,-1): d=smin(d,cap(p,(.06*s,1.452,-.012),(.165*s,1.412,-.004),.044,.056),.035)
    return d
BT=Loft([(y,)+tuple(TR.f(y)) for y in np.linspace(.51,1.499,24)],None,.01)
WC=Loft([(.6,.2,.176,0,-.006),(.72,.2,.168),(.86,.172,.142),(.97,.14,.112),(1.05,.12,.09)],lambda th,y:.006*sm(.95,.6,y)*np.sin(12*th),.008)
def sheet(b,region,lift=.004,th=.003): return lambda p: smax(np.abs(b(p)-lift)-th,region(p),.0025)
def strip(n,c,w,extra=None):
    n=np.array(n,float); n/=np.linalg.norm(n); c=np.array(c,float)
    def r(p):
        d=np.abs((p-c)@n)-w/2; return d if extra is None else np.maximum(d,extra(p))
    return r
def sleeve(s):
    x=.185*s
    def fold(th,y):
        e=np.exp(-((y-1.15)/.075)**2); u=sm(1.2,1.36,y)
        return .0065*e*np.sin(95*y+2*np.sin(th*1+s))+.0045*(1-e)*np.sin(44*y+3*np.cos(th+s)+1)*(1-.4*u)
    L=Loft([(.985,.05,.052,x,.004),(1.06,.055,.058,x,.002),(1.15,.057,.062,x,-.004),(1.26,.06,.066,x,-.002),(1.36,.063,.07,x-.003*s,-.002),(1.415,.06,.066,x-.009*s,-.004),(1.456,.044,.05,x-.02*s,-.006)],fold,.02); return L
def cuff(s):
    x=.185*s; out=Loft([(.945,.083,.088,x,.004),(1.0,.079,.084,x,.003),(1.055,.073,.078,x,.002),(1.085,.069,.074,x,.001)],lambda th,y:.003*np.sin(3*th+20*y),.006)
    return lambda p: smax(out(p),-Loft([(.9,.071,.076,x,.004),(.99,.066,.07,x,.004),(1.0,.03,.03,x,.004)])(p),.004)
def shirt(s): x=.185*s; return Loft([(.915,.047,.05,x,.004),(.945,.052,.055,x,.004),(.98,.045,.05,x,.004),(1.02,.04,.045,x,.004)],lambda th,y:.004*np.sin(11*th)*sm(.98,.93,y),.004)
def hand(s):
    X=.185*s; q=lambda x,y,z:(X-x*s,1.15+y,z)
    def f(p):
        d=cap(p,q(0,-.17,.0),q(0,-.225,.0),.027,.026); pal=ell(p,q(.003,-.262,.0),(.0185,.05,.043)); d=smin(d,pal,.02)
        for k in range(4):
            z=.031-.0205*k; L=(.95,1.05,1,.85)[k]; r=.0098-.0008*(k==3); a,b,c,e=q(-.004,-.287-.006*(k in(1,2)),z),q(.006,-.318*(.985+.015*L),z),q(.036,-.318,z*.95),q(.044,-.29,z*.92)
            fi=np.minimum(np.minimum(cap(p,a,b,r+.001,r),cap(p,b,c,r,r-.0006)),cap(p,c,e,r-.0006,r-.0015)); d=smin(d,fi,.0045)
        th=np.minimum(cap(p,q(.006,-.228,.03),q(.022,-.262,.05),.014,.0115),cap(p,q(.022,-.262,.05),q(.04,-.288,.04),.0115,.0095)); return smin(d,th,.008)
    return f
def breech(s):
    x=.095*s
    def fold(th,y): return .005*np.sin(6*th+18*y)*sm(.42,.6,y)+.006*np.exp(-((y-.475)/.035)**2)*np.sin(120*y+2*th)
    return Loft([(.415,.05,.053,x,.0),(.435,.058,.062,x,.002),(.48,.066,.071,x,.004),(.56,.074,.08,x,.004),(.7,.086,.094,x,.002),(.86,.092,.108,x*.95,-.004),(.95,.085,.1,x*.8,-.004)],fold,.008)
def stock(s):
    x=.095*s; return Loft([(.045,.03,.036,x,-.004),(.09,.031,.037,x,-.006),(.16,.036,.043,x,-.008),(.26,.05,.056,x,-.015),(.33,.055,.061,x,-.016),(.4,.05,.055,x,-.006),(.46,.053,.057,x,.004)],lambda th,y:.0016*np.sin(150*y+3*th)*(sm(.17,.08,y)+.4),.006)
def shoe(s):
    x=.095*s
    def f(p):
        q=p.copy(); d=smin(cap(p,(x,.042,-.035),(x*1.03,.034,.06),.043,.042),box(p,(x*1.06,.028,.125),(.041,.024,.045),.02),.035); d=smin(d,cap(p,(x,.05,-.02),(x,.085,-.008),.038,.036),.02)
        d=smin(d,box(p,(x,.098,.042),(.026,.03,.006),.005,rot(-.45)),.008); sole=box(p,(x*1.04,.006,.06),(.044,.007,.112),.006); heel=box(p,(x,.016,-.045),(.034,.018,.03),.006); return smax(np.minimum(np.minimum(d,sole),heel),-p[...,1],.002)
    return f
SK=lambda p: ell(p,(0,1.688,-.012),(.079,.108,.1))
def hairf(kind):
    g=hairf_(kind); return lambda p: g(p-np.array([0,0,.03]))
def hairf_(kind):
    def strands(th,y): return .0045*np.sin(24*th+5*np.sin(y*22))+.006*np.sin(7*th+3*np.sin(y*14+1))
    long=dict(long=1.425,bob=1.505,tail=1.56)[kind]; wd=dict(long=1.0,bob=.94,tail=.82)[kind]
    L=Loft([(long,.098*wd,.05,0,-.062),(long+.05,.122*wd,.072,0,-.052),(1.62,.112*wd,.08,0,-.045),(1.7,.1*wd+.004,.088,0,-.036),(1.77,.09,.088,0,-.024),(1.8,.06,.06,0,-.02)],strands,.02)
    def f(p):
        th=np.arctan2(p[...,0],p[...,2]+.02); q=p.copy(); q[...,1]+=.012*np.sin(9*th+1)+.008*np.sin(23*th); d=smin(ell(p,(0,1.69,-.016),(.09,.118,.112))-strands(th,p[...,1])*.6,L(q),.02); d=smax(d,p[...,1]-1.745,.01)
        face=np.maximum(np.abs(p[...,0])-(.071-.014*sm(1.66,1.5,p[...,1])),np.maximum(.004-p[...,2],p[...,1]-1.765)); d=smax(d,-face,.012)                           # open at the face
        inner=ell(p,(0,1.66,.0),(.066,.13,.09)); d=smax(d,-inner,.004)
        if kind=='tail': d=smin(d,cap(p,(0,1.58,-.1),(0,1.40,-.13),.017,.012)-.002*np.sin(p[...,1]*90),.01)
        return d
    return f
def hairfar(kind):
    g=hairf_(kind); long=dict(long=1.43,bob=1.51,tail=1.55)[kind]; return lambda p: smax(smin(ell(p,(0,1.69,.01),(.098,.12,.11)),cap(p*np.array([.75,1,1]),(0,1.66,-.02),(0,long+.05,-.03),.078,.07),.03),p[...,2]-.055,.01)
def cravat(p):
    d=Loft([(1.455,.08,.078,0,-.006),(1.49,.077,.077,0,-.002),(1.532,.068,.072,0,0)],lambda th,y:.0035*np.sin(230*y+3*th),.01)(p)
    d=smin(d,ell(p,(0,1.463,.074),(.022,.018,.018)),.01)
    for s in(1,-1): d=smin(d,box(p,(.015*s,1.405,.108),(.02,.058,.006),.005,rot(.2,0,.1*s))-.0025*np.sin(p[...,0]*330),.01)
    return d
def packf(p): return smin(box(p,(.01,1.2,-.185),(.125,.12,.062),.05),box(p,(.01,1.27,-.205),(.128,.055,.055),.03),.01)-.004*np.sin(p[...,1]*48+np.sin(p[...,0]*30)*1.5)
def pouch(p): c=(-.187,.93,.035); R=rot(0,-1.35,0); return smin(box(p,c,(.085,.062,.034),.015,R),box(p,(-.192,.95,.038),(.09,.05,.036),.012,R),.003)
# ---------- hats: a felt disc, blocked in the middle, its brim pinned up ----------
HATS=dict(
 cocked=(.125,lambda t:.012+.098*(.5-.5*np.cos(3*t))**.8),              # three sides up, a corner to the front
 oneside=(.135,lambda t:.004+.12*np.clip(np.cos(t-1.62),0,1)**.8-.012*np.cos(2*t)),   # left side up, clear of the musket
 front=(.12,lambda t:.0+.095*np.clip(np.cos(t+.35),0,1)**1.0+.05*np.clip(-np.cos(t),0,1)),
 slouch=(.135,lambda t:-.008-.02*np.cos(2*t+.5)+.022*np.sin(3*t+1)))
def hat(kind,nt=44,y0=1.727,lean=0):
    W,lift=HATS[kind]; th=np.linspace(0,2*np.pi,nt,endpoint=False); rx,rz=.0965,.112; prof=[]
    crown=[(0,.112),(.35,.1115),(.62,.107),(.83,.095),(.95,.07),(1.0,.035),(1.012,.008)]
    for a,h in crown: prof.append(('c',a,h))
    for a in(.0,.18,.45,.75,1.0): prof.append(('b',a,0))
    for a in(1.0,.75,.45,.1): prof.append(('u',a,0))
    if lean: prof=[('c',.03,.112),('c',.88,.1),('c',1.0,.004),('b',1,0),('u',.05,0)]
    V=[]
    for k,a,h in prof:
        for t in th:
            if k=='c': x,z,y=np.sin(t)*rx*a,np.cos(t)*rz*a,h+.004*np.sin(2*t+1)*a-(.012*np.exp(-(np.sin(t)*a/.25)**2) if h>.09 else 0)
            else:
                L=lift(t); up=max(L,0)/W; ang=np.arcsin(min(.97,up*1.05)); r=W*a; c=1.4*ang*min(1,a*1.7)*.72; x=np.sin(t)*(rx+r*np.cos(c)); z=np.cos(t)*(rz+r*np.cos(c)); y=r*np.sin(c) if L>0 else L*a**1.5; y+=-.005 if k=='u' else 0; 
                if k=='u' and up>.2: x-=0; x+=np.sin(t)*.004; z+=np.cos(t)*.004
            V.append((x,y,z))
    V=np.array(V); T=[]
    for r in range(len(prof)-1):
        for s in range(nt): a,b=r*nt+s,r*nt+(s+1)%nt; T+=[(a,b,a+nt),(b,b+nt,a+nt)]
    R=rot(-.07); V=V@R.T; V[:,1]+=y0; V[:,2]+=.018; T=np.array(T)
    n=vnorm(V,T); 
    if (n[:nt*1][:,1]).mean()<0: T=T[:,::-1]
    return V,T,V[(len(crown)+4)*nt:(len(crown)+5)*nt]
def ribbon(rim,w=.009):                                # edge lace
    n=len(rim); c=rim.mean(0); d=rim-c; d/=np.linalg.norm(d,axis=1,keepdims=True); A=rim+d*.002+[0,.003,0]; B=rim-d*w+[0,.0045,0]; C=rim-d*w-[0,.006,0]; V=np.concatenate([B,A,C]); T=[]
    for r in(0,1):
        for s in range(n): a,b=r*n+s,r*n+(s+1)%n; T+=[(a,a+n,b),(b,a+n,b+n)]
    return V,np.array(T)
def tube(pts,r,seg=6,flat=1.0):
    pts=np.array(pts,float); r=np.broadcast_to(r,(len(pts),)); V=[]; T=[]
    for i,p in enumerate(pts):
        d=pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)]; d/=np.linalg.norm(d); u=np.cross(d,[0,1,0] if abs(d[1])<.9 else [1,0,0]); u/=np.linalg.norm(u); w=np.cross(d,u)
        for k in range(seg): a=2*np.pi*k/seg; V.append(p+r[i]*(np.cos(a)*u+np.sin(a)*w*flat))
    for i in range(len(pts)-1):
        for k in range(seg): a,b=i*seg+k,i*seg+(k+1)%seg; T+=[(a,b,a+seg),(b,b+seg,a+seg)]
    for i,f in((0,1),(len(pts)-1,0)):
        V.append(pts[i]); c=len(V)-1
        for k in range(seg): a,b=i*seg+k,i*seg+(k+1)%seg; T.append((c,b,a) if f else (c,a,b))
    return np.array(V),np.array(T)
def merge(L):
    o=0;V=[];T=[]
    for v,t in L: V.append(v);T.append(np.asarray(t)+o);o+=len(v)
    return np.concatenate(V),np.concatenate(T)
def surf(f,x,y,z0=.3,sgn=1):                             # first surface met from the front (or back) at x, y
    z=np.linspace(z0*sgn,0,500); d=f(np.stack([np.full(500,x),np.full(500,y),z],-1)); i=np.argmax(d<0); return z[i]
def stud(p,n,r=.0072,h=.004):
    n=np.array(n)/np.linalg.norm(n); u=np.cross(n,[0,1,0]); u/=np.linalg.norm(u); w=np.cross(n,u); a=np.arange(6)*np.pi/3; ring=[p+r*(np.cos(q)*u+np.sin(q)*w) for q in a]; V=np.array(ring+[p+n*h]); T=[(i,(i+1)%6,6) for i in range(6)]
    if np.dot(np.cross(V[1]-V[0],V[6]-V[0]),n)<0: T=[t[::-1] for t in T]
    return V,np.array(T)
# ---------- who moves with what ----------
def b_torso(v):
    y,x=v[:,1],v[:,0]; up=y>.93; b=np.where(up,0,0); b2=np.where(up,1,np.where(x>=0,7,9)); w=np.where(up,sm(.97,1.16,y),np.clip((.90-y)*1.75,0,.62)*sm(0,.05,np.abs(x))); sw=up&(w>.999); b=np.where(sw,1,b); w=np.where(sw,0,w); return b,b2,w
def two(a,b,y0,y1):
    def f(v): w=sm(y0,y1,v[:,1]); return np.full(len(v),a),np.full(len(v),b),w
    return f
def b_head(v): return np.full(len(v),2),np.full(len(v),1),1-sm(1.472,1.55,v[:,1])
def occl(fs,hs=(.018,.05,.11),k=(.55,.5,.5)):
    def f(v,n):
        a=np.ones(len(v))
        for h,q in zip(hs,k): d=np.min([g(v+n*h) for g in fs],axis=0); a*=1-q*np.clip((h-d)/h,0,1)
        return a
    return f
brim=lambda p: ell(p,(0,1.742,.018),(.2,.02,.21))*1.0
skirtdark=lambda v:.45+.55*sm(.42,.6,v[:,1]) 
def under(v): return .5+.5*sm(.62,.5,v[:,1])            # thighs lie in the shadow of the skirts
