import numpy as np, cv2, json, math
from scipy import ndimage as N
from skimage.graph import route_through_array
from skimage.morphology import skeletonize
D='/tmp/f/';im=cv2.imread(D+'dl/ferr4k.jpg');H,W=im.shape[:2]
WM=(4.62-4.46)*math.cos(math.radians(50.5))*111319.49; HM=WM*H/W; M=WM/W
print('extent m',WM,HM,'m/px',M)
def P(d): return np.array(d,float)*W/2000          # 2000px working coords -> map px
def loc(q): return [round((q[0]/W-.5)*WM,1),round((q[1]/H-.5)*HM,1)]
# ---- heights: EU-DEM, modern earthworks removed, smoothed
z0=np.load(D+'terr.npy'); nx=int(WM//20)+1; ny=int(HM//20)+1
z=cv2.resize(z0.astype('float32'),(nx,ny),interpolation=cv2.INTER_AREA)
s=N.gaussian_filter(z,2); rough=N.gaussian_filter(np.abs(z-N.median_filter(z,25)),1.5)
hp=np.abs(z-N.gaussian_filter(z,4)); bad=N.gaussian_filter(hp,1)>1.25
bad=N.binary_opening(bad,iterations=1); lab,n=N.label(bad); sz=N.sum(bad,lab,range(1,n+1))
bad=np.isin(lab,1+np.nonzero(sz>=8)[0]); 
def box(a,b,c,d): bad[int(b/1767*ny):int(d/1767*ny)+1,int(a/2000*nx):int(c/2000*nx)+1]=1
for b in [(1225,640,1345,725),(860,1095,945,1185),(785,980,880,1045),(1150,885,1215,975),(540,1460,1140,1510)]: box(*b)
# deep SE valley edge is real: do not treat it as an artefact
bad[int(.86*ny):,int(.8*nx):]=0
bad=N.binary_dilation(bad,iterations=2); print('repaired %.1f%%'%(bad.mean()*100))
f=z.copy(); idx=N.distance_transform_edt(bad,return_indices=True)[1]; f[bad]=z[tuple(i[bad] for i in idx)]
for _ in range(1500):
    a=(np.roll(f,1,0)+np.roll(f,-1,0)+np.roll(f,1,1)+np.roll(f,-1,1))/4; f[bad]=a[bad]
h=N.gaussian_filter(f,1.6)
# ---- streams, snapped to the valley floor and the blue line on the map
S=4; hb=cv2.resize(h,(W//S,H//S),interpolation=cv2.INTER_CUBIC); low=hb-N.minimum_filter(hb,60//2)
sm=cv2.GaussianBlur(im,(0,0),1.2).astype(int); blue=((sm[...,0]-sm[...,2]>12)).astype('float32'); blue=N.maximum_filter(cv2.resize(blue,(W//S,H//S),interpolation=cv2.INTER_AREA),3)
cost=.25+np.clip(low,0,6)*.35+(1-np.clip(blue*2,0,1))*1.0
ST=[('Orme west arm',[(720,1280),(760,1235),(850,1190),(886,1150),(901,1092),(914,1050),(947,996),(986,947),(1030,917),(1058,900),(1130,850),(1190,800)]),
('Orme town arm',[(1114,1114),(1097,1089),(1092,1039),(1047,992),(1028,950),(1043,925)]),
('East arm',[(1283,1160),(1285,1080),(1255,1020),(1230,960),(1215,870),(1190,800)]),
('Ligny brook',[(870,300),(780,390),(800,440),(870,455),(940,480),(985,510),(1010,540),(1040,590),(1045,650),(1050,700),(1070,740),(1120,770),(1190,800),(1240,765),(1330,710),(1400,650),(1460,605),(1530,560),(1580,520),(1650,500),(1690,540),(1760,560),(1860,550),(1920,560),(1990,500)]),
('Heppignies brook',[(400,1200),(385,1130),(340,1070),(330,1000),(325,900),(300,830),(270,780),(200,830),(100,900),(5,930)]),
('Baulet brook',[(1370,1180),(1330,1300),(1290,1380),(1240,1450),(1190,1530),(1150,1620),(1120,1720)]),
('Martinroux brook',[(1100,1270),(1040,1380),(960,1480),(920,1560),(880,1640)])]
rngs=np.random.default_rng(3);streams=[];wat=np.zeros((H,W),'uint8')
for nm,w in ST:
    pts=[]
    for a,b in zip(w,w[1:]):
        a,b=(P(a)/S).astype(int),(P(b)/S).astype(int); c=lambda q:(min(max(q[1],0),H//S-1),min(max(q[0],0),W//S-1))
        r,_=route_through_array(cost,c(a),c(b),geometric=True); pts+=r
    q=np.array(pts,float)[:,::-1]*S+S/2; q=np.c_[N.gaussian_filter1d(q[:,0],3),N.gaussian_filter1d(q[:,1],3)][::4]
    tn=np.gradient(q,axis=0); tn/=np.hypot(*tn.T)[:,None]+1e-6; wb=N.gaussian_filter1d(rngs.normal(0,1,len(q)),2.2)*5/M; q=q+np.c_[-tn[:,1],tn[:,0]]*wb[:,None]
    streams.append(dict(name=nm,src='map1770s',pts=[loc(p) for p in q])); cv2.polylines(wat,[q.astype('int32')],False,255,1)
# ---- roads
RD=[('Mons to Namur road',[(230,1125),(290,1125),(370,1125),(430,1135),(500,1125),(570,1100),(640,1088),(700,1092),(760,1105),(840,1130),(900,1138),(960,1130),(1040,1125),(1115,1127),(1160,1128),(1200,1125),(1250,1118),(1330,1105),(1430,1080),(1590,1060),(1700,1052),(1850,1060),(2000,1030)]),
('Nivelles to Fleurus road',[(340,800),(390,850),(440,920),(520,960),(590,990),(640,1020),(720,1055),(800,1100),(845,1135),(900,1160),(965,1180),(1030,1215),(1090,1215)]),
('Heppignies to Fleurus',[(490,1170),(560,1240),(620,1250),(700,1240),(750,1260),(830,1240),(925,1230),(1000,1230),(1085,1230)]),
('Fleurus to Saint-Amand',[(1135,1200),(1130,1130),(1126,1092),(1122,1039),(1105,992),(1084,930),(1062,900),(1085,850),(1095,800)]),
('Fleurus to Ligny',[(1186,1128),(1203,1092),(1225,1067),(1250,1036),(1310,975),(1380,890),(1400,800),(1440,700),(1450,660)]),
('Roman road (Brunehaut)',[(0,660),(270,540),(540,430),(860,293),(1100,205),(1220,168),(1580,30)]),
('Sombreffe road',[(1640,330),(1530,290),(1440,260),(1220,205),(1100,170),(960,140),(900,110)]),
('Wagnelee hollow way',[(905,390),(870,310),(850,230),(880,170),(905,120)]),
('Village street, Wagnelee to Saint-Amand',[(905,390),(940,455),(985,500),(1030,590),(1060,620),(1045,690),(1080,760),(1130,810)]),
('Castle road',[(1036,467),(1092,522),(1156,594)]),('Saint-Amand to Ligny',[(1083,617),(1114,650),(1150,692),(1211,767)]),
('Fleurus to Velaine',[(1150,1235),(1240,1230),(1380,1275),(1500,1330),(1600,1310),(1750,1230)]),
('Fleurus to Charleroi',[(1110,1270),(1060,1370),(1010,1450),(950,1530),(870,1650),(830,1765)]),
('Fleurus to Lambusart',[(1140,1270),(1160,1350),(1180,1450),(1170,1620)]),
('Heppignies street',[(370,1125),(420,1180),(415,1260),(390,1320)])]
rmask=np.zeros((H,W),'uint8');roads=[]
for nm,w in RD:
    q=np.array([P(p) for p in w]); t=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))]; u=np.arange(0,t[-1],8); k=2 if 'Roman' not in nm else 0
    q=np.c_[np.interp(u,t,q[:,0]),np.interp(u,t,q[:,1])]
    if k: q=np.c_[N.gaussian_filter1d(q[:,0],k*2,mode='nearest'),N.gaussian_filter1d(q[:,1],k*2,mode='nearest')]
    roads.append(dict(name=nm,src='map1770s',pts=[loc(p) for p in q[::2]])); cv2.polylines(rmask,[q.astype('int32')],False,255,3)
# ---- land cover
bl=cv2.GaussianBlur(im,(0,0),7).astype(int); L=bl.sum(2)/3; g=((bl[...,1]-bl[...,2]>0)&(L<180)).astype('uint8')
g=cv2.morphologyEx(cv2.morphologyEx(g,cv2.MORPH_OPEN,cv2.getStructuringElement(2,(15,15))),cv2.MORPH_CLOSE,cv2.getStructuringElement(2,(19,19)))
B=np.load(D+'bld.npy'); near=np.ones((H//4,W//4),'uint8')
for b in B: near[min(int(b[1]/4),H//4-1),min(int(b[0]/4),W//4-1)]=0
dn=cv2.resize(cv2.distanceTransform(near,cv2.DIST_L2,5)*4*M,(W,H))
wood=np.zeros((H,W),'uint8')
WP=[[(0,0),(440,0),(410,130),(330,215),(280,170),(170,220),(165,330),(60,360),(0,310)],[(940,200),(1010,205),(1005,245),(970,262),(945,240)],[(585,320),(610,305),(632,320),(622,345),(595,342)],
[(480,1767),(500,1690),(640,1600),(760,1610),(840,1700),(835,1767)],[(1320,1490),(1420,1430),(1440,1470),(1370,1540),(1390,1600),(1600,1680),(1640,1767),(1200,1767),(1320,1680)],[(1690,1650),(2000,1560),(2000,1767),(1650,1767)],[(1450,440),(1375,450),(1380,480)],[(510,645),(560,645),(570,680),(530,705)]]
for w in WP: cv2.fillPoly(wood,[P(w).astype('int32')],1)
wood&=cv2.dilate(g,np.ones((25,25)))
yy,xx=np.mgrid[0:H,0:W]; X=(xx-W/2)*M; Y=(yy-H/2)*M; rg=np.random.default_rng(1690)
def cells(step):                                             # irregular blocks: nearest of jittered points
    nx_,ny_=int(WM/step)+3,int(HM/step)+3; pt=np.array([[(i-1+rg.random()*.8+.1)*step-WM/2,(j-1+rg.random()*.8+.1)*step-HM/2] for j in range(ny_) for i in range(nx_)])
    from scipy.spatial import cKDTree
    wx=X+18*np.sin(Y/210); wy=Y+18*np.sin(X/190); return cKDTree(pt).query(np.stack([wx[::2,::2],wy[::2,::2]],-1).astype('float32'),workers=4)[1],pt
sole,sp=cells(1100); blk,bp=cells(300)                       # three-field rotation in great fields, split into blocks of strips
sole=np.repeat(np.repeat(sole,2,0),2,1)[:H,:W]; blk=np.repeat(np.repeat(blk,2,0),2,1)[:H,:W]
ks=rg.permutation(np.arange(len(sp))%3); ks[(sp[:,0]>700)&(sp[:,0]<3000)&(sp[:,1]>-3500)&(sp[:,1]<-900)]=0  # tall corn hid the French flank march
kind=ks[sole]; gy_,gx_=np.gradient(N.gaussian_filter(h,4))
bi=((bp[:,1]/HM+.5)*ny).clip(0,ny-1).astype(int),((bp[:,0]/WM+.5)*nx).clip(0,nx-1).astype(int); ang=np.arctan2(gy_[bi],gx_[bi])+rg.normal(0,.25,len(bp))  # strips run up and down the slope
wdt=rg.uniform(16,34,len(bp)); st=np.floor((-X*np.sin(ang[blk])+Y*np.cos(ang[blk]))/wdt[blk]).astype(int)
rnd=((np.sin(st*12.9898+blk*78.233)*43758.5453)%1)
br=rg.random(len(bp))[blk]; cls=np.select([rnd<.025,(kind==0)&(br<.65),(kind==0),(kind==1)],[4,0,1,3],2).astype('uint8')
cls[(g>0)]=4; cls[(g>0)&(dn<120)]=5; cls[wood>0]=6
cls[cv2.dilate(rmask,np.ones((2,2)))>0]=7; cls[wat>0]=8
pond=np.zeros((H,W),'uint8'); cv2.ellipse(pond,tuple(int(v) for v in P((905,277))),(70,18),-22,0,360,1,-1); cls[pond>0]=8
print('cover %',np.round(np.bincount(cls.ravel(),minlength=9)/cls.size*100,1))
# ---- hedges: long dark lines round the enclosures
gray=cv2.cvtColor(im,cv2.COLOR_BGR2GRAY).astype('float32'); loc_=cv2.GaussianBlur(gray,(0,0),12)
dk=((loc_-gray>46)&(gray<88)).astype('uint8'); dk=cv2.morphologyEx(dk,cv2.MORPH_CLOSE,np.ones((5,5),'uint8')); dk&=(cv2.dilate(g,np.ones((31,31)))>0).astype('uint8'); dk&=(wood==0)
lab,n=N.label(dk,np.ones((3,3))); o=N.find_objects(lab); keep=np.zeros(n+1,bool)
for i,s in enumerate(o): keep[i+1]=math.hypot(s[0].stop-s[0].start,s[1].stop-s[1].start)>70
sk=skeletonize(keep[lab]); sk&=(cls!=7)&(cls!=8); ys,xs=np.nonzero(sk); rng=np.random.default_rng(1); used=set(); hedge=[]
for i in rng.permutation(len(xs)):
    k=(xs[i]//2,ys[i]//2)
    if k in used: continue
    used.add(k); hedge.append(loc((xs[i],ys[i])))
print('hedge shrubs',len(hedge),'km ~',round(sk.sum()*M/1000))
# ---- buildings
bld=[]
for x,y,w,l,a,area,t in B:
    w,l=w*M,l*M
    if area*M*M>5500 or max(w,l)>78 or (max(w,l)>26 and math.hypot(x-1128*W/2000,y-1222*W/2000)*M<520):                                     # merged town block: split into house plots on the drawn red
        red=((im[...,2].astype(int)-im[...,1]>75)&(im[...,2]>140)); x0,x1=int(x-max(w,l)/M/2),int(x+max(w,l)/M/2);y0,y1=int(y-max(w,l)/M/2),int(y+max(w,l)/M/2)
        for yy_ in range(y0,y1,6):
            for xx_ in range(x0,x1,6):
                if red[yy_:yy_+6,xx_:xx_+6].mean()>.5: bld.append([*loc((xx_+3,yy_+3)),round(8+rng.random()*3,1),round(11+rng.random()*4,1),round(math.radians(a)+(rng.random()<.5)*math.pi/2,2),0])
        continue
    if w<l: w,l,a=l,w,a+90
    kind=1 if l>26 else 0                                   # 1 courtyard farm
    if not kind: l=min(max(l*.72,6.5),10); w=min(max(w*.85,9),34)
    bld.append([*loc((x,y)),round(l,1),round(w,1),round(-math.radians(a),2),kind])
seen={};out=[]
for b in bld:
    k=(round(b[0]/9),round(b[1]/9))
    if b[5]==0 and k in seen: continue
    seen[k]=1; out.append(b)
print('buildings',len(out),'courtyards',sum(b[5] for b in out))
VL=[('Fleurus',1128,1222),('Saint-Amand',1098,800),('Saint-Amand-Longpré',1040,590),('Wagnelée',915,430),('Ligny',1450,650),('Bry',1200,420),('Heppignies',415,1210),('Wangenies',735,1300),('Mellet',290,750),('Sombreffe',1705,370),('Villers-Perwin',225,370),('Wanfercée',1680,1330),('Velaine',1865,1430),('Lambusart',1165,1690),('Tongrinne',1890,620),('Chessart farm',552,592),('Martinroux',945,1550),('Marbais',890,20),('Ransart',200,1630)]
places=[dict(name=n,at=loc(P((a,b))),church=n not in('Chessart farm','Martinroux','Saint-Amand-Longpré')) for n,a,b in VL]
cs=loc(P((1096,547))); mills=[dict(name='Naveau mill, Fleurus',at=loc((1393*W/2400,1363*W/2400)))]
# ---- cut the streams a little into the ground (Orme banks)
wd=cv2.distanceTransform(255-cv2.resize(cv2.dilate(wat,np.ones((5,5))),(nx*2,ny*2),interpolation=cv2.INTER_AREA).clip(0,1)*255,cv2.DIST_L2,5)*10; wd=cv2.resize(wd,(nx,ny))
h=h-1.6*np.exp(-(wd/22)**2)
q=np.round((h-80)*400).astype(int); print('height',h.min(),h.max(),nx,ny)
cv2.imwrite(D+'out/height.png',np.dstack([np.zeros_like(q),q&255,q>>8]).astype('uint8'))
sh=cv2.GaussianBlur(gray,(0,0),3); sh=((sh-cv2.GaussianBlur(gray,(0,0),40))*3+128).clip(0,255).astype('uint8')
C=cv2.resize(cls,(2835,int(2835*H/W)),interpolation=cv2.INTER_NEAREST); SH=cv2.resize((np.abs(rnd)*15.9).astype('uint8'),(C.shape[1],C.shape[0]),interpolation=cv2.INTER_NEAREST); cv2.imwrite(D+'out/cover.png',C*16+np.where(C<5,SH,8))
json.dump(dict(origin=dict(lon=4.54,lat=50.5,note='metres; x east, z south; centre of the square'),size=[round(WM,1),round(HM,1)],height=dict(file='height.png',cols=nx,rows=ny,decode='(R*256+G)/400+80 metres'),cover=dict(file='cover.png',classes=['wheat or spelt','rye','fallow','spring corn','meadow','orchard and garden','wood','road','water'],decode='class = grey>>4, strip shade = grey&15'),places=places,castle=cs,mills=mills,ponds=[dict(name='Wagnelée pond',at=loc(P((905,277))),rx=round(70*M),rz=round(18*M),turn=22,src='map1770s')],streams=streams,roads=roads,
 buildings_note='x, z, width, length, turn, 1=courtyard farm',buildings=out),open(D+'out/fleurus.json','w'),separators=(',',':'))
open(D+'out/hedges.json','w').write('[\n'+',\n'.join('[%.1f,%.1f]'%tuple(q) for q in hedge)+'\n]')
# preview
gy,gx=np.gradient(h); s=(.62+(-gx-gy)*.35).clip(.2,1.15); s=cv2.resize(s.astype('float32'),(1600,int(1600*H/W)))
pal=np.array([[70,165,205],[85,185,215],[95,130,165],[90,170,140],[70,150,95],[60,125,75],[35,75,40],[190,215,230],[200,120,40]],'float32')
v=pal[cv2.resize(cls,s.shape[::-1],interpolation=0)]*s[...,None]
for x,zz in hedge[::2]: cv2.circle(v,(int((x/WM+.5)*1600),int((zz/HM+.5)*s.shape[0])),0,(20,50,20),1)
for b in out: cv2.circle(v,(int((b[0]/WM+.5)*1600),int((b[1]/HM+.5)*s.shape[0])),1+b[5],(30,30,210),-1)
cv2.imwrite(D+'prev.jpg',v.clip(0,255).astype('uint8'))
