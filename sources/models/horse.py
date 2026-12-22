from soldier import *
c6,s6=np.cos(.6),np.sin(.6)
OH={0:(0,1.2,0),1:(0,1.4,.62),3:(0,1.4,-.78),4:(.17,1.12,.55),5:(.17,.57,.55),6:(-.17,1.12,.55),7:(-.17,.57,.55),8:(.17,1.12,-.58),9:(.17,.57,-.58),10:(-.17,1.12,-.58),11:(-.17,.57,-.58),12:(0,.95,0)}
OH[2]=(0,1.4+.74*c6-.05*s6,.62+.74*s6+.05*c6)
for k in(13,14,15,16,17,18): OH[k]=(0,0,0)
OH={k:np.array(v,float) for k,v in OH.items()}
hd=np.array([0,-.78,.6258]); hu=np.array([0,.6258,.78]); P2=OH[2]                 # along the face, and square to it
def at(a,b,x=0): return P2+hd*a+hu*b+[x,0,0]
sc=lambda p,k: p*np.array([k,1,1])
zl=lambda R,**k:(lambda L:(lambda p:L(p[...,[0,2,1]])))(Loft(R,**k))
BAR=zl([(-.9,.07,.12,0,1.27),(-.8,.19,.225,0,1.265),(-.62,.265,.285,0,1.245),(-.38,.272,.285,0,1.21),(-.05,.285,.31,0,1.165),(.25,.262,.318,0,1.175),(.5,.225,.305,0,1.2),(.68,.165,.24,0,1.21),(.79,.07,.12,0,1.2)],cap=.03)
def legs(p):
    d=np.full(p.shape[:-1],9.)
    for s in(1,-1):
        x=.17*s
        f=smin(cap(p,(x*.82,1.24,.5),(x,.93,.535),.135,.09),cap(p,(x,.93,.535),(x,.6,.55),.088,.05),.05); f=smin(f,ell(p,(x,.565,.553),(.05,.062,.054)),.02)
        f=smin(f,cap(p,(x,.55,.548),(x,.17,.545),.037,.032),.02); f=smin(f,ell(p,(x,.158,.545),(.04,.042,.046)),.015); f=smin(f,cap(p,(x,.14,.55),(x,.07,.59),.034,.04),.015)
        h=smin(cap(sc(p,1.35),(x*.8*1.35,1.24,-.56),(x*1.35,.95,-.48),.235,.17),cap(p,(x,.97,-.47),(x,.62,-.615),.115,.048),.07); h=smin(h,ell(p,(x,.585,-.625),(.043,.075,.058)),.03)
        h=smin(h,cap(p,(x,.57,-.61),(x,.17,-.585),.04,.034),.02); h=smin(h,ell(p,(x,.158,-.585),(.04,.042,.046)),.015); h=smin(h,cap(p,(x,.14,-.58),(x,.07,-.54),.034,.04),.015)
        d=np.minimum(d,np.minimum(f,h))
    return d
def skull(p):
    q=sc(p,1.45); k=lambda v:np.array(v)*[1.45,1,1]
    d=smin(cap(q,k(at(.02,-.035)),k(at(.2,-.06)),.105,.128),cap(q,k(at(.18,-.045)),k(at(.5,-.055)),.115,.068),.05); d=smin(d,ell(p,at(.545,-.06),(.056,.062,.06)),.03)
    for s in(1,-1):
        d=smin(d,ell(p,at(.17,.02,.062*s),(.025,.035,.035)),.02)                                     # brow above the eye
        d=smax(d,-ell(p,at(.56,-.03,.05*s),(.014,.02,.017)),.01)                                      # nostril
        e=cap(p,at(-.03,.03,.045*s),at(-.17,.075,.062*s),.03,.007); d=smin(d,e,.02)
    return smax(d,-(np.abs((p-at(.52,-.105))@hu)-.003+np.maximum(0,.0-(p-at(.47,-.1))@hd)),.004) if False else d
def neck(p):
    q=sc(p,1.75); a,b=np.array([0,1.27,.5]),np.array([0,1.93,1.0]); d=smin(cap(q,a,(a+b)/2+[0,.02,-.02],.27,.2),cap(q,(a+b)/2+[0,.02,-.02],b,.2,.125),.06); return d
def hide(p):
    d=smin(BAR(p),cap(sc(p,1.6),(0,1.36,.33),(0,1.36,.1),.165,.12),.08); d=smin(d,neck(p),.09); d=smin(d,skull(p),.05); return smin(d,legs(p),.05)
def b_hide(v):
    x,y,z=v.T; u=(v-OH[1])@np.array([0,c6,s6]); w1=sm(-.14,.24,u)*(y>1.25)*(z>.35); w2=np.maximum(sm(.62,.74,u),sm(1.1,1.2,z))
    fr=z>0; leg=sm(1.2,.95,y)*np.where(y<.82,1,np.where(fr,sm(.34,.17,np.abs(z-.54)),sm(.36,.2,np.abs(z+.56))))*np.where(y<.82,1,sm(.02,.09,np.abs(x))); lo=sm(.63,.5,y)
    U=np.where(fr,np.where(x>=0,4,6),np.where(x>=0,8,10)); b=np.zeros(len(v),int); b2=np.zeros(len(v),int); w=np.zeros(len(v))
    m=w1>0; b2[m]=1; w[m]=w1[m]; m=(w1>.98); b[m]=1; b2[m]=2; w[m]=w2[m]; m=(leg>0)&(w1<=0); b2[m]=U[m]; w[m]=leg[m]; m=(leg>.98)&(w1<=0); b[m]=U[m]; b2[m]=U[m]+1; w[m]=lo[m]; return b,b2,w
def mane(p):
    y=(p-OH[1])@np.array([0,c6,s6]); off=(p-OH[1])@np.array([0,-s6,c6]); st=.006*np.sin(70*y+20*off)
    a,b=np.array([.02,1.52,.4]),np.array([.02,2.03,.99]); d=cap(sc(p,1.6),(.0,1.56,.42),(0,2.04,.985),.045,.05)-st
    s=np.maximum(np.abs(neck(p)-.006)-.012-st*.7,np.maximum(np.maximum(p[...,0]*-1+.0,-off-.21),np.maximum(off+.0-.03*np.sin(40*y),np.maximum(-y+.06,y-.72)))); return smin(smin(d,s,.02),cap(p,at(-.03,.05),at(.13,.045),.03,.012)-st*.5,.02)
def tail(p): return Loft([(.62,.03,.03,0,-1.0),(.8,.065,.06,0,-1.0),(1.05,.068,.06,0,-.98),(1.25,.05,.05,0,-.94),(1.36,.035,.04,0,-.88),(1.41,.03,.03,0,-.83)],lambda th,y:.007*np.sin(9*th+4*np.sin(5*y))*sm(1.35,1.1,y),.02)(p)
def hoof(p):
    d=np.full(p.shape[:-1],9.)
    for x in(.17,-.17):
        for z in(.60,-.53): d=np.minimum(d,Loft([(.0,.066,.076,x,z),(.075,.05,.056,x,z-.012)],None,.006)(p))
    return d
def hosta(p): # what the harness lies on
    return hide(p)
def saddle(p):
    d=smax(np.abs(BAR(p)-.035)-.03,np.maximum(np.abs(p[...,2]+.01)-.26,1.4-p[...,1]),.02); d=smin(d,box(p,(0,1.555,.2),(.1,.055,.028),.025,rot(-.3)),.05); return smin(d,box(p,(0,1.55,-.23),(.15,.06,.03),.028,rot(.35)),.05)
def housing(p): z=p[...,2]; e=np.where(z<-.2,1.13+.05*np.cos(z*14),1.2); return smax(np.abs(BAR(p)-.014)-.007,np.maximum(np.maximum(z-.22,-.7-z),e-p[...,1]),.004)
def edge(p): z=p[...,2]; e=np.where(z<-.2,1.13+.05*np.cos(z*14),1.2); r=np.maximum(np.maximum(z-.22,-.7-z),e-p[...,1]); return smax(np.abs(BAR(p)-.0165)-.008,np.maximum(r+.002,-.032-r),.003)
def holster(p): return np.minimum(*[smin(cap(p,(.2*s,1.47,.34),(.27*s,1.2,.43),.062,.038),ell(p,(.2*s,1.5,.33),(.075,.06,.085)),.02) for s in(1,-1)])
# the rider, in a foot soldier's space (his waist at .95)
RL=lambda s:dict(hip=(.1*s,.90,.0),kn=(.265*s,.775,.36),an=(.325*s,.335,.2),toe=(.345*s,.285,.36))
def rbreech(p): return np.minimum(*[cap(p,RL(s)['hip'],RL(s)['kn'],.1,.075)-.004*np.sin(p[...,2]*60) for s in(1,-1)])
def boot(p):
    d=np.full(p.shape[:-1],9.)
    for s in(1,-1):
        L=RL(s); k,a=np.array(L['kn'])+[.004*s,-.05,-.012],np.array(L['an']); e=cap(p,k,(k+a)/2+[0,.0,-.015],.082,.072); e=smin(e,cap(p,(k+a)/2+[0,0,-.015],a,.07,.05),.04); ax=(a-k)/np.linalg.norm(a-k); h=(p-k)@ax
        top=np.maximum(np.linalg.norm(np.cross(p-k,ax),axis=-1)-(.105-.22*np.abs(h+.02)*(h>-.02)-.0*h),np.abs(h+.01)-.085); e=smin(e,top,.012); e=smin(e,cap(p,a+[0,-.03,.0],L['toe'],.045,.036),.03); e=np.minimum(e,box(p,a+[0,-.082,-.02],(.03,.02,.03),.006)); d=np.minimum(d,e)
    return d
def rcoat(p):
    f=.012*np.sin(26*np.arctan2(p[...,0],p[...,2]+.05)); d=smax(torso(p),.93-p[...,1],.02)
    for s in(1,-1): h,k=np.array(RL(s)['hip']),np.array(RL(s)['kn']); d=smin(d,smax(cap(p,h+[.01*s,.005,0],h+(k-h)*.72+[.012*s,-.01,0],.128,.115)-f*.5,.35*0+p[...,2]-.27,.02),.04)
    return smax(smin(d,ell(p,(0,.84,-.16),(.27,.1,.2))-f,.06),-(ell(p,(0,.8,.32),(.075,.2,.2))),.02)
def b12(v): return np.full(len(v),12),np.full(len(v),12),np.zeros(len(v))
def build(add,hard,P,tube,bx,merge,ztube):
    oc=lambda *f: occl(list(f),(.02,.06,.14),(.45,.4,.4)); K=[]
    def A(n,*a,**k): add('h_'+n,*a,**k); P['h_'+n][0].O=OH; K.append('h_'+n)
    def H(n,*a,**k): hard('h_'+n,*a,**k); P['h_'+n][0].O=OH; K.append('h_'+n)
    A('hide','horse',hide,(-.36,.03,-.98),(.36,2.24,1.62),.013,(5200,950,190),b_hide,oc(hide,housing))
    A('mane','mane',mane,(-.14,1.4,.3),(.2,2.2,1.24),.009,(1100,140,20),b_hide,oc(mane)); A('tail','mane',tail,(-.1,.6,-1.1),(.1,1.43,-.78),.008,(700,90,16),3,oc(tail))
    A('hoof','mane',hoof,(-.25,-.01,-.63),(.25,.09,.7),.009,(480,96,0),b_hide)
    A('hous','cloth',housing,(-.34,1.05,-.72),(.34,1.56,.24),.009,(1500,220,44),0,oc(housing,saddle,rcoat_w)); A('edge','lace',edge,(-.34,1.05,-.73),(.34,1.56,.25),.008,(1400,0,0),0)
    A('sadl','shoe',saddle,(-.34,1.36,-.32),(.34,1.66,.3),.009,(800,90,0),0); A('hols','cloth',holster,(-.35,1.14,.22),(.35,1.58,.49),.009,(700,80,16),0)
    for n,r,lo,hi in(('girt',lambda p:np.maximum(np.abs(p[...,2]-.06)-.035,p[...,1]-1.42),(-.34,.82,0),(.34,1.44,.12)),('brst',lambda p:np.maximum(np.abs(p[...,1]-1.27-.1*(.72-p[...,2]))-.02,.24-p[...,2]),(-.34,1.2,.22),(.34,1.45,.95)),('crup',lambda p:np.maximum(np.abs(p[...,0])-.014,np.maximum(p[...,2]+.25,1.38-p[...,1])),(-.03,1.36,-.92),(.03,1.58,-.24))):
        A(n,'leather',sheet(hide,r,.005,.004),lo,hi,.008,(420,40 if n!='crup' else 0,0),0 if n!='brst' else b_hide)
    def st(p):
        q=p-P2; a=q@hd; b=q@hu; r=np.minimum(np.abs(a-.40)-.011,np.abs(a-.02+b*.12)-.011); return np.minimum(r,np.maximum(np.abs(b+.045+a*.02)-.01,np.maximum(-a+.02,a-.5)))
    A('brid','leather',sheet(skull,st,.004,.0035),(-.13,1.42,1.0),(.13,2.12,1.56),.007,(1300,90,0),2)
    ey=[]; re=[]
    for s in(1,-1):
        c=at(.175,.0,.074*s); a=np.arange(8)*np.pi/4; V=[c+[.012*s,0,0]]+[c+hd*.021*np.cos(q)+hu*.015*np.sin(q) for q in a]; T=[(0,1+i,1+(i+1)%8) if s<0 else (0,1+(i+1)%8,1+i) for i in range(8)]; ey.append((np.array(V),np.array(T)))
        b=at(.49,-.06,.06*s); re.append(tube([b,b+np.array([.05*s,-.0,-.18]),(.13*s,1.62,.75),(.08*s,1.68,.42),(.06*s,1.71,.33)],.0065,4))
    v,t=merge(ey); H('eye','mouth',(v,t),(9999,16,0),2,col=lambda v,l:np.full((len(v),3),.012)); P['h_eye'][0].slot=20; P['h_eye'][0].t=t
    def br(v): w=sm(1.35,.5,v[:,2]); return np.full(len(v),2),np.zeros(len(v),int),w
    H('rein','leather',merge(re),(9999,24,0),br)
    A('rcoat','coat',rcoat,(-.42,.66,-.4),(.42,1.52,.36),.009,(2600,420,170),b12,oc(rcoat)); A('rbre','breeches',rbreech,(-.37,.66,-.12),(.37,1.02,.46),.009,(500,70,14),b12)
    A('boot','shoe',boot,(-.42,.21,.05),(.42,.86,.48),.0085,(1300,190,36),b12,oc(boot))
    A('rbel','leather',sheet(base,strip((-.49,-.27,0),(.02,1.215,0),.06,lambda p:.99-p[...,1]),.0065,.0042),(-.21,.96,-.17),(.21,1.5,.17),.0045,(620,70,0),b12)
    V=[];T=[]
    for z,a,b in((.06,.017,.0035),(.12,.0165,.0035),(.7,.0135,.003),(.88,.009,.002),(.94,.001,.001)): V+=[(0,a,z),(b,0,z),(0,-a,z),(-b,0,z)]
    for r in range(4):
        for k in range(4): a,b=r*4+k,r*4+(k+1)%4; T+=[(a,b,a+4),(b,b+4,a+4)]
    H('blad','steel',(np.array(V,float),np.array(T)),(9999,32,8),18)
    H('hilt','brass',merge([tube([(0,0,-.09),(0,0,-.07),(0,0,-.05)],[.012,.016,.01],6),tube([(0,0,-.05),(0,0,.05)],.0125,6),tube([(0,-.05,.05),(0,.05,.05)],.006,5),tube([(0,-.05,.05),(0,-.062,0),(0,-.03,-.06)],.005,5),ztube([(.045,.03,0,0),(.052,.034,0,0)],10)]),(9999,30,0),18)
    return K
rcoat_w=lambda p: rcoat(p-np.array([0,.67,-.02]))
