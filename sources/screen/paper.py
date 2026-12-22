# Seamless laid-paper tile, plus a sparse tile of bare specks that breaks up the ink. 2x pixels.
import random, math
from PIL import Image, ImageDraw, ImageFilter
random.seed(4); N=720
def wrapblur(im,r):
    big=Image.new(im.mode,(N*3,N*3)); [big.paste(im,(x*N,y*N)) for x in range(3) for y in range(3)]
    return big.filter(ImageFilter.GaussianBlur(r)).crop((N,N,2*N,2*N))
def noise(r,amp):
    n=wrapblur(Image.effect_noise((N,N),90),r); lo,hi=n.getextrema(); return n.point(lambda v:int(128+((v-lo)/(hi-lo)-.5)*2*amp))
clouds,grain=noise(38,13),noise(.8,18)
laid=Image.new('L',(N,N),128);d=ImageDraw.Draw(laid)
y=0
while y<N: d.line((0,y,N,y),fill=128-random.randint(13,24)); d.line((0,y+1,N,y+1),fill=128+9); y+=6          # laid lines
for x in range(60,N,180): d.line((x,0,x,N),fill=112,width=2)                                                 # chain lines
laid=wrapblur(laid,.7)
fib=Image.new('L',(N,N),128);d=ImageDraw.Draw(fib)
for i in range(150):
    x,y,a=random.random()*N,random.random()*N,random.random()*6.3; c=random.choice([92,100,150,158]); p=[(x,y)]
    for k in range(random.randint(4,12)): a+=random.uniform(-.5,.5); x+=math.cos(a)*3.5; y+=math.sin(a)*3.5; p.append((x,y))
    for ox in(-N,0,N):
        for oy in(-N,0,N): d.line([(q+ox,w+oy) for q,w in p],fill=c)
fib=wrapblur(fib,.6)
base=(236,227,205); L=[im.tobytes() for im in(clouds,grain,laid,fib)]
out=bytearray()
for a,b,c,e in zip(*L):
    v=a+b+c+e-512
    for ch in base: out.append(max(0,min(255,ch+v)))
im=Image.frombytes('RGB',(N,N),bytes(out)); im.save('/tmp/site/img/paper.webp',quality=88,method=4)
s=wrapblur(Image.effect_noise((N,N),90),.7); lo,hi=s.getextrema(); t=lo+(hi-lo)*.70
al=s.point(lambda v:int(max(0,min(1,(v-t)/((hi-lo)*.12)))*120)); sp=Image.new('RGBA',(N,N),(236,227,205,0)); sp.putalpha(al.resize((N,N))); sp.save('/tmp/site/img/specks.webp',quality=60,method=4)
