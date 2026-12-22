# Positions read off the 1692 plan (pixels in a 4x crop of its battle area) and pulled onto the real ground through the villages both maps share.
import json,numpy as np
from scipy.interpolate import RBFInterpolator
m=json.load(open('/tmp/f/out/fleurus.json'));pl={p['name']:p['at'] for p in m['places']}
C={'Heppignies':(235,1050),'Wangenies':(730,1030),'Fleurus':(985,1130),'Saint-Amand':(1190,690),'Ligny':(1660,480),'Bry':(1175,370),'Marbais':(750,90),'Mellet':(200,560),'Velaine':(1960,1190)}
A=np.array([C[k] for k in C],float);B=np.array([pl[k] for k in C],float)
f=RBFInterpolator(A,B,kernel='thin_plate_spline',smoothing=0)
err=[]
for i in range(len(A)):
    k=np.arange(len(A))!=i;err.append(np.hypot(*(RBFInterpolator(A[k],B[k],kernel='thin_plate_spline')(A[i:i+1])[0]-B[i])))
print('leave-one-out error m',dict(zip(C,np.round(err).astype(int))))
L=[('Allied first line','allied','T',[(415,1070),(490,1010),(590,930),(680,855),(780,780),(885,710),(1005,635),(1125,575),(1240,515),(1340,465),(1430,420)]),
('Allied second line','allied','V',[(440,935),(510,850),(575,780),(650,700),(735,645),(820,575),(905,520),(985,455),(1080,410)]),
('Allied line after being outflanked','allied late','X',[(400,870),(440,755),(500,645),(545,530),(590,425),(635,325),(680,240),(720,170)]),
('Allied second line after being outflanked','allied late','Y',[(345,820),(375,700),(420,600),(465,495),(510,390),(565,275),(600,190),(625,120)]),
('French left under Gournay','french','1 2 I L',[(425,1135),(510,1150),(600,1170),(690,1185),(760,1200),(850,1210)]),
('French right after the march, first line','french','R',[(930,110),(1050,165),(1165,215),(1265,265),(1365,320),(1470,385)]),
('French right after the march, second line','french','S',[(995,55),(1100,105),(1200,155),(1340,235),(1460,310),(1535,360)]),
("Luxembourg's march with the right wing",'march','N O H P Q',[(1900,850),(1760,805),(1630,785),(1570,740),(1530,690),(1508,635),(1580,540),(1640,440),(1625,330),(1560,230),(1470,130),(1380,60)])]
o=dict(source='Plan de la Bataille de Fleurus, surveyed by the chevalier de Grandmont Vedeau, De Fer, Paris, 1692. Gallica btv1b84067522',
 confidence='Schematic. Order and shape from the plan; ground position is our fit through nine villages, so expect errors of several hundred metres to over a kilometre.',
 lines=[dict(name=n,side=s,key=k,pts=np.round(f(np.array(p,float))).astype(int).tolist()) for n,s,k,p in L],points=[dict(name='Enemy battery',side='allied',at=np.round(f(np.array([(1060,890)],float))[0]).astype(int).tolist())])
json.dump(o,open('/tmp/f/out/troops-1692.json','w'),indent=1)
for l in o['lines']: print(l['name'],l['pts'][0],l['pts'][-1])
