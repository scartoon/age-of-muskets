import numpy as np, cv2
from scipy import ndimage as N
im=cv2.imread('/tmp/f/dl/ferr4k.jpg');H,W=im.shape[:2];MPP=11340/ W
b,g,r=[im[...,i].astype(np.int16) for i in range(3)]
red=((r-g>75)&(r-b>65)&(r>140)).astype('uint8')
red=cv2.morphologyEx(red,cv2.MORPH_CLOSE,np.ones((2,2),'uint8'))
lab,n=N.label(red);sl=N.find_objects(lab)
dt=cv2.distanceTransform(red,cv2.DIST_L2,3)
out=[]
for i,s in enumerate(sl):
    m=lab[s]==i+1;a=m.sum()
    if a<14: continue
    t=dt[s][m].max()
    if t<1.9: continue     # thin strokes: numerals, boundary
    ys,xs=np.nonzero(m);rc=cv2.minAreaRect(np.c_[xs+s[1].start,ys+s[0].start].astype('float32'))
    out.append((*rc[0],*rc[1],rc[2],a,t))
o=np.array(out);print(len(o),'buildings; area m2 pct',np.percentile(o[:,5]*MPP**2,[5,50,90,99,100]))
np.save('/tmp/f/bld.npy',o)
hsv=cv2.cvtColor(cv2.GaussianBlur(im,(0,0),5),cv2.COLOR_BGR2HSV)
bl=cv2.GaussianBlur(im,(0,0),6).astype(int)
gr=(bl[...,1]-bl[...,2]); L=bl.sum(2)/3
green=((gr>4)&(L<172)).astype('uint8')
green=cv2.morphologyEx(green,cv2.MORPH_OPEN,cv2.getStructuringElement(2,(13,13)));green=cv2.morphologyEx(green,cv2.MORPH_CLOSE,cv2.getStructuringElement(2,(15,15)))
cv2.imwrite('/tmp/f/green.png',green*255)
v=(im*.45+140).clip(0,255).astype('uint8');v[green>0]=(v[green>0]*.5+np.array([40,140,40])*.5)
for q in o: cv2.drawContours(v,[cv2.boxPoints(((q[0],q[1]),(q[2],q[3]),q[4])).astype(int)],-1,(0,0,255),2)
cv2.imwrite('/tmp/f/seg.jpg',cv2.resize(v,(2000,1767),interpolation=3))
