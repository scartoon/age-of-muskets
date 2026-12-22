import math,urllib.request,io,numpy as np
from PIL import Image
from concurrent.futures import ThreadPoolExecutor as T
z=13;n=2**z
W,E_,S,N=4.46,4.62,50.455,50.545
fx=lambda lon:(lon+180)/360*n
fy=lambda lat:(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n
x0,x1,y0,y1=int(fx(W)),int(fx(E_)),int(fy(N)),int(fy(S))
def g(a):
    r=urllib.request.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{a[0]}/{a[1]}.png',timeout=20)
    if a==(x0,y0): print(dict(r.headers))
    return a,np.array(Image.open(io.BytesIO(r.read())).convert('RGB')).astype(float)
big=np.zeros(((y1-y0+1)*256,(x1-x0+1)*256))
for (x,y),d in T(8).map(g,[(x,y) for x in range(x0,x1+1) for y in range(y0,y1+1)]):
    big[(y-y0)*256:(y-y0+1)*256,(x-x0)*256:(x-x0+1)*256]=d[...,0]*256+d[...,1]+d[...,2]/256-32768
c=big[int((fy(N)-y0)*256):int((fy(S)-y0)*256),int((fx(W)-x0)*256):int((fx(E_)-x0)*256)]
np.save('/tmp/f/terr.npy',c);print(c.shape,c.min(),c.max())
Image.fromarray(((c-c.min())/(c.max()-c.min())*255).astype('uint8')).save('/tmp/f/terr.png')
