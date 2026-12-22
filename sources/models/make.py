from soldier import *
import sys,time
t0=time.time()
P={}                                                     # shared parts
def add(name,slot,f,lo,hi,h,counts,bone,occ=None,**k): v,t=grid(f,lo,hi,h); P[name]=(Part(slot,v,t,counts,bone,f,**k),occ); print(name,len(t),round(time.time()-t0)); sys.stdout.flush()
add('coat','coat',torso,(-.3,.49,-.26),(.3,1.52,.24),.0042,(3000,560,110),b_torso,occl([torso,WC]))
add('waist','facing',WC,(-.24,.59,-.21),(.24,1.06,.21),.006,(420,60,0),b_torso,occl([torso,WC],(.02,.05),(.5,.6)))
for s,U,L,T,C,n in((1,3,4,7,8,'l'),(-1,5,6,9,10,'r')):
    x=.185*s; add('sl'+n,'coat',sleeve(s),(x-.09,.97,-.09),(x+.09,1.48,.09),.0045,(760,130,20),two(L,U,1.09,1.21),occl([sleeve(s)],(.015,.04),(.5,.4)))
    add('cu'+n,'facing',cuff(s),(x-.1,.93,-.1),(x+.1,1.1,.11),.0045,(420,64,12),L,occl([cuff(s)],(.015,.04),(.5,.4)))
    add('sh'+n,'linen',shirt(s),(x-.07,.9,-.07),(x+.07,1.03,.08),.0045,(200,24,0),L,occl([cuff(s),shirt(s)],(.015,.04),(.5,.4)))
    add('ha'+n,'skin',hand(s),(x-.075,.79,-.065),(x+.075,1.0,.08),.0032,(700,70,8),L,occl([hand(s)],(.008,.02),(.6,.5)))
    x=.095*s; add('br'+n,'breeches',breech(s),(x-.12,.405,-.13),(x+.12,.96,.13),.0055,(420,72,14),two(C,T,.42,.54),occl([breech(s)],(.015,.04),(.5,.4)),ao=under)
    add('st'+n,'stocking',stock(s),(x-.08,.035,-.09),(x+.08,.47,.08),.0045,(380,60,14),C,occl([stock(s),breech(s)],(.015,.04),(.4,.5)))
    add('fo'+n,'shoe',shoe(s),(x-.07,-.01,-.1),(x+.07,.14,.19),.0042,(420,56,12),C,occl([shoe(s)],(.01,.03),(.5,.5)))
add('crav','linen',cravat,(-.09,1.33,-.09),(.09,1.54,.14),.0035,(520,56,0),1,occl([cravat],(.01,.03),(.6,.5)))
for k in('long','bob','tail'): add('hair_'+k,'hair',hairf(k),(-.13,1.38,-.15),(.13,1.83,.15),.0042,(1700,230,30),2,occl([hairf(k),brim,torso],(.01,.04,.09),(.6,.4,.4)))
belt=sheet(base,strip((0,1,.0),(0,.985,0),.046),.006,.0042); add('belt','leather',belt,(-.19,.94,-.16),(.19,1.04,.16),.0036,(420,60,0),b_torso)
ban=strip((.49,-.27,0),(-.02,1.215,0),.06,lambda p:np.maximum(1.0-p[...,1],-1e9)); bd=sheet(base,ban,.0065,.0042); add('band','leather',bd,(-.21,.98,-.17),(.21,1.5,.17),.0038,(900,110,0),b_torso)
pst=strip((-.45,-.3,0),(.02,1.215,0),.036,lambda p:1.02-p[...,1]); add('pstrap','pack',sheet(base,pst,.0055,.0034),(-.21,1.0,-.17),(.21,1.5,.17),.0036,(420,0,0),b_torso)
for s in(1,-1):
    fl=lambda p,s=s: np.maximum(np.abs(np.arctan2(p[...,0]*s,p[...,2])-.98)-.36,np.abs(p[...,1]-.80-.012*np.cos((np.arctan2(p[...,0]*s,p[...,2])-.98)*12))-.034)
    add('fl%d'%s,'coat',sheet(TR,lambda p,fl=fl: fl(p)*.12 if False else np.maximum((np.abs(np.arctan2(p[...,0]*s,p[...,2])-.98)-.36)*.17,np.abs(p[...,1]-.80)-.034),.006,.004),(-.24,.74,-.05),(.24,.86,.24),.0038,(220,24,0),b_torso)
add('pack','pack',packf,(-.15,1.04,-.28),(.16,1.36,-.1),.006,(420,60,14),1,occl([packf,torso],(.02,.05),(.5,.4)))
add('pouch','leather',pouch,(-.27,.84,-.09),(-.12,1.03,.16),.004,(300,40,8),0,occl([pouch,torso],(.015,.04),(.4,.4)))
# small hard things
def hard(name,slot,vt,counts,bone,**k): P[name]=(Part(slot,*vt,counts,bone,**k),None)
bt=[]
for y in np.arange(1.415,.985,-.0365): z=surf(torso,.014,y); bt.append(stud(np.array([.016,y,z+.003]),(0.02,.05,1)))
hard('butt','brass',merge(bt),(9999,0,0),b_torso)
sl=[(-.004,y,surf(torso,-.004,y)+.0012) for y in np.linspace(1.445,.97,26)]; V=[];T=[]
for i,(x,y,z) in enumerate(sl):
    V+=[(x-.002,y,z),(x+.002,y,z)]
    if i: a=2*i-2; T+=[(a,a+2,a+1),(a+1,a+2,a+3)]
hard('seam','coat',(np.array(V),np.array(T)),(9999,0,0),b_torso,col=lambda v,l:np.full((len(v),3),.12)); P['seam'][0].t=np.array(T)
bc=[]
for s,L in((1,4),(-1,6)):
    q=[stud(np.array([.185*s+(.081)*s*np.cos(a),1.03,.003+.085*np.sin(a)]),(s*np.cos(a),0,np.sin(a)),.007) for a in(.35,.75,1.15)]; hard('bc%d'%s,'brass',merge(q),(9999,0,0),L)
bot=[];cord=[]
for k in range(12):
    u=k/11; back=k>7; x,y=(lambda q:(.095-.245*q,1.42-.445*q))(min(1,.06+k*.135) if not back else (k-8+.6)*.24); z=surf(base,x,y,.3,-1 if back else 1); o=(-.018 if back else .018); m=np.array([x,y-.03,z+o]); bot.append(tube([m+[0,.02,0],m+[0,.012,0],m+[0,-.028,0],m+[0,-.044,0],m+[0,-.05,0]],[.007,.0125,.0145,.012,.006],7)); cord.append(tube([[x,y+.012,z+o*.4],m+[0,.02,0]],.0022,3))
hard('bott','wood',merge(bot),(9999,150,0),b_torso); hard('cord','leather',merge(cord),(9999,0,0),b_torso)
sw=[tube([(.205,.985,.045),(.222,.80,-.06),(.24,.56,-.2),(.246,.47,-.255)],[.017,.0165,.013,.006],6,.5)]; hard('scab','shoe',merge(sw),(9999,14,0),0)
hl=[tube([(.2,1.0,.055),(.194,1.06,.09)],[.011,.012],6),tube([(.193,1.066,.094),(.191,1.085,.105)],[.012,.015],6),tube([(.15,1.0,.05),(.25,1.0,.05)],[.006,.006],5),tube([(.232,1.0,.055),(.24,1.04,.085),(.2,1.075,.1)],.0045,5)]; hard('hilt','brass',merge(hl),(9999,16,0),0)
for s,C in((1,8),(-1,10)):
    x=.095*s; q=[tube([(x-.022,.082,.066),(x+.022,.082,.066),(x+.022,.064,.079),(x-.022,.064,.079),(x-.022,.082,.066)],.0032,4)]; hard('bk%d'%s,'brass',merge(q),(9999,0,0),C)
# musket, pike and ramrod, in the weapon's own axes: z to the muzzle, y up
zl=lambda R,**k:(lambda L:(lambda p:L(p[...,[0,2,1]])))(Loft(R,**k))
stk=zl([(-.425,.018,.058,0,-.082,2.6),(-.40,.0225,.064,0,-.079,2.6),(-.30,.0215,.05,0,-.055,2.5),(-.19,.0195,.031,0,-.026),(-.1,.0185,.0235,0,-.012),(-.02,.0215,.027,0,-.006,2.6),(.08,.0225,.028,0,-.008,2.6),(.18,.0195,.0215,0,-.006),(.6,.0165,.0185,0,-.007),(1.02,.0135,.0145,0,-.005),(1.05,.011,.011,0,-.003)],cap=.004)
v,t=grid(stk,(-.03,-.16,-.44),(.03,.03,1.07),.0042); hard('stock','wood',(v,t),(900,150,18),11,f=stk)
def ztube(R,seg): return tube([(cx,cy,z) for z,r,cx,cy in R],[r for z,r,cx,cy in R],seg)
hard('barrel','steel',ztube([(-.04,.0145,0,.0145),(.12,.0142,0,.0145),(.125,.0128,0,.0145),(.6,.0112,0,.0135),(1.085,.0098,0,.0125),(1.09,.0112,0,.0125),(1.12,.0108,0,.0125)],8),(9999,48,8),11)
def bx(c,s,R=None):
    V=np.array([[i,j,k] for i in(-1,1) for j in(-1,1) for k in(-1,1)],float)*s; V=(V if R is None else V@R.T)+np.array(c); T=np.array([(0,1,3),(0,3,2),(4,6,7),(4,7,5),(0,4,5),(0,5,1),(2,3,7),(2,7,6),(0,2,6),(0,6,4),(1,5,7),(1,7,3)]); return V[T].reshape(-1,3),np.arange(36).reshape(-1,3)
lock=merge([bx((-.0225,.0,.005),(.0035,.0145,.068)),tube([(-.028,.005,-.028),(-.03,.03,-.04),(-.03,.055,-.03),(-.03,.066,-.008)],[.006,.0052,.005,.0065],6),bx((-.027,.017,.022),(.0085,.006,.013)),bx((-.027,.036,.034),(.007,.016,.0032),rot(-.25)),tube([(-.029,.063,-.006),(-.029,.06,.012)],[.005,.004],5)]); hard('lock','steel',lock,(9999,24,0),11)
guard=merge([tube([(0,-.032,-.1),(0,-.05,-.075),(0,-.056,-.04),(0,-.05,-.008),(0,-.031,.02)],.0045,5),tube([(0,-.03,-.045),(0,-.046,-.05)],.003,4)]+[ztube([(z,.0205-k*.002,0,.002),(z+.022,.0205-k*.002,0,.002)],10) for k,z in((0,.42),(1,.72),(2.6,.99))]+[bx((0,-.082,-.424),(.019,.059,.003))]); hard('fitt','brass',guard,(9999,40,0),11)
plug=ztube([(1.105,.0098,0,.0125),(1.125,.0135,0,.0125),(1.165,.016,0,.0125),(1.18,.013,0,.0125)],8); hard('plug','bayonet',plug,(9999,16,8),11); P['plug'][0].slot=115
bl=[(1.18,.018,.0045),(1.2,.021,.0045),(1.36,.018,.004),(1.47,.010,.003),(1.5,.001,.001)]; V=[];T=[]
for z,a,b in bl: V+=[(a,.0125,z),(0,.0125+b,z),(-a,.0125,z),(0,.0125-b,z)]
for r in range(4):
    for k in range(4): a,b=r*4+k,r*4+(k+1)%4; T+=[(a,b,a+4),(b,b+4,a+4)]
hard('blade','bayonet',(np.array(V),np.array(T)),(9999,32,8),11)
hard('rod','wood',tube([(0,0,0),(0,0,1.0),(0,0,1.03)],[.0052,.0055,.0075],5),(9999,12,6),12)
hard('shaft','wood',tube([(0,0,-1.3),(0,0,1),(0,0,2.75)],[.017,.0175,.013],7),(9999,20,8),11)
hard('phead','steel',merge([tube([(0,0,2.2),(0,0,2.78)],[.015,.0145],5),tube([(0,0,2.76),(0,0,2.80),(0,0,2.88),(0,0,3.1)],[.014,.012,.026,.001],6,.35)]),(9999,24,8),11)
# heads
import soldier as SO; _y=SO._y; _F=SO._F; b0=place(BASE+_y)
LM=dict(chin=1.565,mouth=1.6,nose=1.64,eye=1.68,brow=1.703)
def paint(k):
    F=FACES[k]; p=b0; x,y,z=p[:,0],p[:,1],p[:,2]; c=np.ones((len(p),3))*np.array(F['skin'])
    def dab(cx,cy,rx,ry,col,a,zmin=.03):
        m=(1-sm(.55,1.1,np.hypot((np.abs(x)-cx)/rx,(y-cy)/ry)))*(z>zmin)*a; c[:]=c*(1-m[:,None])+c*np.array(col)*m[:,None]
    m=LM; b=F['beard']
    dab(0,m['chin']+.02,.075,.05,(.55,.53,.56),.8*b,-.05); dab(.045,m['mouth']-.005,.03,.045,(.58,.56,.6),.7*b,0); dab(0,m['mouth']+.014,.034,.009,(.6,.57,.58),.6*b)     # stubble
    dab(.036,m['nose']+.004,.024,.02,(1.06,.74,.68),.5); dab(0,m['nose'],.017,.013,(1.05,.76,.7),.5)                                                      # weathered cheeks and nose
    dab(0,m['mouth'],.024,.0085,(.82,.5,.46),.75); dab(0,m['mouth'],.024,.0018,(.3,.16,.14),.8)
    dab(.03,m['eye'],.021,.0135,(.66,.5,.46),.75); dab(.03,m['eye']+.0065,.017,.0035,(.35,.26,.22),.7); dab(.032,m['brow'],.021,.0052,(.32,.24,.18),.85)
    if F.get('moust'): dab(.012,m['mouth']+.0125,.024,.0065,(.3,.22,.17),.95)
    return np.clip(c,0,1.4)

for k in('long','bob','tail'):
    v,t=grid(hairfar(k),(-.14,1.36,-.16),(.14,1.84,.1),.008); P['hair_'+k][0].alt={2:thin(v,t,40),3:thin(v,t,18)}
VAR=[('cocked','long'),('oneside','bob'),('slouch','tail'),('front','bob'),('cocked','tail')]
for k,(H,h) in enumerate(VAR):
    v,t=head(k); c=paint(k); u,i=np.unique(t,return_inverse=True); V=v[u]; T=i.reshape(t.shape); Cv=c[u]; tr=cKDTree(V); N0=vnorm(V,T)
    q=Part('skin',V,T,(3600,420,44),b_head,None,col=lambda a,l,tr=tr,Cv=Cv: Cv[tr.query(a)[1]] if l==0 else np.mean(Cv[tr.query(a,8)[1]],1))
    P['head%d'%k]=(q,occl([hairf(h),brim],(.012,.035,.08),(.25,.3,.35)))
    E=[];Ec=[]
    for n,sg in(('helper-l-eye',1),('helper-r-eye',-1)):
        w=v[np.unique(tris([n]))]; ce=(w.min(0)+w.max(0))/2; R=(w.max(0)-w.min(0)).max()/2+.0003; iris=[(.30,.36,.40),(.22,.13,.07),(.3,.34,.28),(.18,.11,.06),(.26,.33,.42)][k]; V=[];C=[];T=[]; prof=[(0,(.01,)*3),(.0024,(.01,)*3),(.0026,iris),(.0052,np.array(iris)*.6),(.0056,(.5,.46,.43)),(.009,(.52,.47,.44)),(.0135,(.42,.32,.29))]; N=14
        for i,(q,c0) in enumerate(prof):
            for j in range(N): a_=2*np.pi*j/N; V.append(ce+[q*np.cos(a_)-sg*.0006,q*np.sin(a_)-.0004,np.sqrt(max(R*R-q*q,0))]); C.append(c0)
        for i in range(len(prof)-1):
            for j in range(N): p_,q_=i*N+j,i*N+(j+1)%N; T+=[(p_,p_+N,q_),(q_,p_+N,q_+N)]
        E.append((np.array(V),np.array(T))); Ec+=C
    ev,et=merge(E); Ec=np.array(Ec,float)
    def ec(a,l,tr=cKDTree(ev),Ec=Ec): return Ec[tr.query(a+1e-9)[1]]
    e=Part('mouth',ev,et,(9999,0,0),2,None,col=ec); e.slot=20; e.t=et; P['eyes%d'%k]=(e,occl([brim],(.03,),(.3,)))
for H in HATS:
    v,t,rim=hat(H); p=Part('hat',v,t,(9999,300,60),2,None); p.far=48; p.alt={1:hat(H,20,lean=0)[:2],2:hat(H,9,lean=1)[:2],3:hat(H,7,lean=1)[:2]}; P['hat_'+H]=(p,None); lv,lt=ribbon(rim); p=Part('lace',lv,lt,(9999,0,0),2); p.t=lt; P['lace_'+H]=(p,None)
    p.v=lv
from horse import build; HORSEKIT=build(add,hard,P,tube,bx,merge,ztube); P['h_hide'][0].far=130; P['h_tail'][0].far=8; P['h_rcoat'][0].far=130
out=bytearray(); idx={}
def put(a): 
    global out
    while len(out)%4: out+=b'\0'
    o=len(out); out+=a.tobytes(); return o
tot=[0]*4
for n,(q,occ) in P.items():
    r=[]
    for l in range(4):
        d=q.lod(l,occ if l<2 else occ)
        if d is None: r.append(0); continue
        c=np.concatenate([np.sqrt(np.clip(d['c']/2,0,1)),d['a'][:,None]],1); w=np.where(d['w']<.004,0,d['w'])
        r.append([len(d['p']),len(d['t'])*3,put(d['p'].astype('<f4')),put(np.round(np.concatenate([d['n'],np.zeros((len(d['n']),1))],1)*127).astype('i1')),put(np.stack([d['b'],d['b2'],np.round(w*255),d['s']],1).astype('u1')),put(np.round(c*255).astype('u1')),put(d['t'].astype('<u2'))]); tot[l]+=len(d['t'])
    idx[n]=r
body='coat waist'.split()+[a+b for b in 'lr' for a in 'sl cu sh ha br st fo'.split()]+'crav belt fl1 fl-1 seam pack pstrap butt bc1 bc-1 bk1 bk-1 scab hilt'.split()
kit=dict(musket=body+'band pouch bott cord stock barrel lock fitt plug blade rod'.split(),pike=body+'shaft phead'.split())
from horse import OH
J=dict(origins=[O[k].tolist() if k in O else [0,0,0] for k in range(19)],horseOrigins=[OH[k].tolist() for k in range(19)],kit=kit,rider='sll slr cul cur shl shr hal har crav bc1 bc-1'.split(),horse=HORSEKIT,variants=[['head%d'%k,'eyes%d'%k,'hat_'+H,'lace_'+H,'hair_'+h] for k,(H,h) in enumerate(VAR)],parts=idx)
import base64; OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../game/models/men.json'); J['data']=base64.b64encode(bytes(out)).decode(); json.dump(J,open(OUT,'w'),separators=(',',':'))
for ty in kit: print(ty,[sum(idx[n][l][1]//3 for n in kit[ty]+J['variants'][0] if idx[n][l]) for l in range(4)])
print('bytes',len(out),time.time()-t0)
