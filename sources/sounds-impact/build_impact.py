# Makes sounds/impact/ from Freesound downloads: horses and men running into one another.
# Usage: python3 build_impact.py <folder of downloads, named by number> <output folder>.  Uses the tools at the top of build.py.
import os,sys
top=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'build.py')).read().split('# ---- wood')[0];exec(top)
pick=lambda v:v[rng.integers(len(v))]
norm=lambda x:x/abs(x).max()
# Deep blows on heavy soft things: boxing bags, sacks and bodies dropped
blow=[norm(hp(cut(369323,t-.02,t+.5,1,45,5000,(.004,.2)),40)) for t in (.61,2.45,4.32,5.96,7.26,8.63,9.74,12.81,14.65,16.78,18,19.36,20.56)]
sack=[norm(cut(547583,t-.02,t+.45,1,40,4500,(.004,.2))) for t in (3.4,5.2)]+[norm(cut(395025,0,.7,1,40,4500,(.002,.3)))]+[norm(cut(392008,t-.02,t+.35,1,50,5000,(.004,.15))) for t in (12.86,26.65,34.99)]+[norm(cut(734629,t-.02,t+.5,1,40,3000,(.004,.2))) for t in (2.99,4.27)]
cloth=[norm(cut(852049,t,t+.5,1,200,8000,(.02,.25))) for t in (1.5,3.5,6,8.5,11)]
# Tack: bits, buckles, leather. Scabbards knock against it.
tack=[norm(cut(870711,t-.05,t+.6,1,350,9000,(.02,.3))) for t in (3.18,3.71,4.11,4.79,5.27,6.75,7.49,8.22,9.65)]+[norm(cut(481830,t-.05,t+.6,1,300,8000,(.02,.3))) for t in (2.44,7.34,12.31,15.87)]
leather=[norm(cut(481831,t,t+.7,1,250,7000,(.03,.3))) for t in (1.3,2.2,2.9)]
slide=[norm(cut(813533,a,a+1.4,1,120,6000,(.05,.7))) for a in (.4,1.6,2.8,4)]+[norm(cut(623692,a,a+1.4,1,90,6000,(.05,.7))) for a in (1,2.7,4.5)]
snort=[cut(475483,.02,.75,1,120,9000),cut(397236,.6,1.3,1,120,9000),cut(397236,1.95,2.8,1,120,9000),cut(628978,1.35,2.1,1,150,9000),cut(437111,4.4,5.2,1,150,9000),cut(538697,7.85,8.6,1,150,9000)]
low=lambda f,L=.3:thump(f,L)
r=lambda v,a,b:rate(pick(v),u(a,b))
slap=lambda:norm(hp(r(blow,1,1.25),260))   # the part of a blow that small laptop speakers can play
def man():      # a horse's chest against a man: one deep blow, then cloth and kit
  return mix((r(blow,.72,.9),1,0),(r(sack,.8,1),.7,u(.005,.02)),(low(u(52,66)),.7,.004),(slap(),.4,.002),(r(cloth,.9,1.1),.3,.03),(r(tack,.9,1.05),.1,u(.03,.08)))
def horse():    # two animals of half a tonne: slower, deeper, two blows close together, and everything they carry rattles
  return mix((r(blow,.5,.62),1,0),(r(sack,.55,.7),.9,u(.02,.05)),(r(blow,.6,.75),.6,u(.09,.16)),(slap(),.35,.004),(low(u(38,48),.45),.9,.005),(r(tack,.85,1),.3,u(.02,.06)),(r(tack,.85,1),.2,u(.15,.3)),(r(leather,.8,1),.2,.05))
def down():     # a horse going down at speed: shoulder, body, then a long slide
  p=[(r(sack,.5,.62),1,0),(low(u(34,42),.5),1,.005)];t=0
  for g in (.75,.5,.35):t+=u(.12,.26);p.append((r(blow,.5,.7),g,t))
  return mix(*p,(r(slide,.68,.8),.5,.08),(r(slide,.75,.9),.3,.45),(r(tack,.85,1),.25,.1),(r(tack,.85,1),.15,.5))
def barge():    # men on foot
  return mix((r(blow,.95,1.15),.8,0),(r(sack,1,1.2),.5,u(.005,.03)),(low(u(80,105),.2),.35,.004),(r(cloth,.9,1.15),.4,.01))
def skid():     # four feet braced, sliding on dry ground
  p=[];t=0
  for k in range(4):p+=[(r(slide,.95,1.2)[:int(u(.25,.45)*SR)],u(.5,.8),t),(low(u(70,90),.15),.3,t+.01),(r(sack,.9,1.1),.25,t)];t+=u(.07,.2)
  p=[(fade(x,.01,.12),g,s) for x,g,s in p]
  return mix(*p,(r(tack,.95,1.1),.45,u(.05,.12)),(r(tack,.95,1.1),.3,u(.35,.6)))
def crush(L):   # a squadron going in: many blows in a short time, thick at first and thinning out
  p=[]
  for k in range(46):
    t=min(rng.exponential(L/3.2),L-.8);p.append((man() if u()<.7 else horse(),np.exp(rng.normal(-.5,.5)),t))
  return mix(*p)
def out(n,x,pk=.85):x=hp(x,32);save(n,lim(fade(x,.002,.12),pk))
for name,make,n in (('man',man,8),('horse',horse,7),('down',down,5),('barge',barge,7),('skid',skid,5)):
  for k in range(n):out(f'{name}_{k}',make())
for k,s in enumerate(snort):out(f'snort_{k}',fade(s,.02,.15),.7)
for k in range(3):out(f'crush_{k}',crush(3))
def enc(j):
  n,x=j;subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-c:a','libmp3lame','-b:a','80k',f'{O}/{n}.mp3'],input=x.astype('f4').tobytes(),check=True)
os.makedirs(O,exist_ok=True)
with ThreadPoolExecutor(4) as p:list(p.map(enc,jobs))
