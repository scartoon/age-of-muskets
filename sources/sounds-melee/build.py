# Makes sounds/melee/ from the Freesound downloads. Usage: python3 build.py <folder of downloads, named by number> <output folder>
import sys,os,subprocess,numpy as np
from scipy import signal
from concurrent.futures import ThreadPoolExecutor
D,O=sys.argv[1:3];SR=44100;rng=np.random.default_rng(1690);C={}
def ld(i):
  if i not in C:C[i]=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f'{D}/{i}.mp3','-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True).stdout,'f4').astype(float)
  return C[i]
def flt(x,f,kind,n=2):return signal.sosfilt(signal.butter(n,f,kind,fs=SR,output='sos'),x)
hp=lambda x,f,n=2:flt(x,f,'high',n);lp=lambda x,f,n=2:flt(x,f,'low',n);rms=lambda x:float(np.sqrt((x**2).mean()))
def fade(x,a=.004,b=.08):
  x=x.copy();n=max(1,int(a*SR));m=min(len(x),int(b*SR));x[:n]*=np.linspace(0,1,n);x[-m:]*=np.cos(np.linspace(0,np.pi/2,m))**2;return x
def rate(x,r):return np.interp(np.arange(0,len(x)-1,r),np.arange(len(x)),x)
def cut(i,a,b,r=1,low=90,top=None,f=(.004,.1)):
  x=hp(ld(i)[max(0,int(a*SR)):int(b*SR)],low);x=lp(x,top) if top else x;x=fade(x,*f);return rate(x,r) if r!=1 else x
def onsets(x,lo=150,hi=9000,gap=.25,rel=.12):
  y=signal.sosfiltfilt(signal.butter(3,[lo,hi],'band',fs=SR,output='sos'),x);h=220;e=np.sqrt((y[:len(y)//h*h].reshape(-1,h)**2).mean(1));p,_=signal.find_peaks(e,distance=max(1,int(gap*SR/h)),height=e.max()*rel);return p*h/SR
def hits(i,L,lo=150,hi=9000,gap=.25,rel=.15,low=60,pre=.012,frm=0,to=1e9):
  x=ld(i);o=[]
  for t in onsets(x,lo,hi,gap,rel):
    if frm<=t<=to and t>pre and (t+L)*SR<len(x):g=fade(hp(x[int((t-pre)*SR):int((t+L)*SR)],low),.003,L*.4);o.append(g/abs(g).max())
  return o
def thump(f,L=.2):t=np.arange(int(L*SR))/SR;return np.sin(2*np.pi*(f*t+.35*(1-np.exp(-t*40))))*np.exp(-t*22)*np.minimum(1,t/.005)
def mix(*p):                                  # (sound, gain, start)
  o=np.zeros(max(int(s*SR)+len(x) for x,_,s in p))
  for x,g,s in p:k=int(s*SR);o[k:k+len(x)]+=x*g
  return o
def lim(x,pk=.8):x=x/abs(x).max();return np.tanh(x*1.4)/np.tanh(1.4)*pk
def even(x,r):                              # voices to the same strength, not the same peak
  for _ in range(4):x=np.tanh(x*r/rms(x)/.85)*.85
  return x
jobs=[]
def save(n,x,loop=False):
  if loop:p=int(.25*SR);x=np.concatenate([x[-p:],x,x[:p]])          # the player loops the middle, so the encoder's padding is never heard
  jobs.append((n,x));F=np.abs(np.fft.rfft(x))**2;q=np.fft.rfftfreq(len(x),1/SR);print(f'{n:10s} {len(x)/SR:5.2f}s rms {rms(x):.3f} pk {abs(x).max():.2f} centre {int((F*q).sum()/F.sum())} Hz')
P=lambda v,k:[v[j] for j in rng.permutation(len(v))[:k]]
u=rng.uniform
# ---- wood: pike shafts and musket stocks. Sticks and boards, slowed so that they sound as thick as a pike or a stock ----
stick=hits(319213,.28)+hits(708769,.3)
knock=[lp(rate(s,u(.62,.82)),5200) for s in stick]
stock=[rate(s,u(.85,1.05)) for s in hits(784300,.3,rel=.3)]
body=[lp(s,2400) for s in hits(799644,.32,40,4000,.4,.2,45,frm=4,to=18.4)]+[s for s in hits(648516,.35,rel=.3,low=45)]
for k,s in enumerate(P(knock,8)):save(f'knock_{k}',lim(mix((s,1,0),(knock[rng.integers(len(knock))],u(.2,.5),u(.03,.09)))))   # shafts rattle: rarely one clean tap
for k in range(6):save(f'butt_{k}',lim(mix((stock[rng.integers(len(stock))],.8,0),(knock[rng.integers(len(knock))],.35,.002),(body[rng.integers(len(body))],.6,.006))))
for k,s in enumerate(P(body,8)):save(f'thud_{k}',lim(mix((s,1,0),(thump(u(75,105)),.35,.004))))
turf=hits(853591,.7,rel=.3,low=60)
fallen=[cut(73583,1.75,2.9,low=45),cut(504626,.1,1.3,low=45)]+[mix((s,.8,0),(t,.7,.03)) for s,t in zip(P(hits(648516,.45,rel=.3,low=45),4),P(turf,4))]
for k,s in enumerate(fallen):save(f'fall_{k}',lim(mix((s/abs(s).max(),1,0),(thump(u(58,72),.28),.4,.01)),.75))
# ---- steel ----
blade=hits(658736,.55,800,12000,1,.35,300)
clash=[lp(s,9000) for s in P(blade,30)]
for k,s in enumerate(clash[:8]):save(f'clash_{k}',lim(s,.7))
for k,t in enumerate((4.74,8.88,11.7,30.02)):save(f'scrape_{k}',lim(cut(802617,t-.12,t+.42,u(.7,.85),400,8000,(.03,.2)),.5))
# ---- voices ----
# Simon, 22 December 2026: nothing that could be taken for a woman. Grown men only, usual pitch below about 380 Hz. Check any new clip with tools/pitch.py.
V=lambda i,a,b,r=1,top=9500:cut(i,max(0,a-.03),b+.12,r,100,top,(.012,.14))
E=[(524558,35.36,35.77),(524558,37.23,37.76),(524558,9.31,9.69),(524558,29.59,29.9),(575815,15.6,15.83),(575815,19.45,19.72),(575815,22.91,23.25),(575815,30.89,31.26),(841313,6.27,6.51),(841313,9.7,9.95),(404327,1.55,2.18),(256603,.29,.89)]
G=[(344415,.14,.5),(344416,.22,.55),(344417,.1,.38),(271245,.03,.54),(677888,.09,.49),(85553,.88,1.35),(464486,.08,.4),(876075,1.73,2.35),(804618,.01,.47),(879735,.26,.52)]
H=[(695387,.02,.59),(695389,0,.81),(804615,0,.59),(804622,.01,.48),(804621,.03,.61),(533840,.08,.9),(163442,.03,1.11),(874593,.17,.52),(556976,7.93,8.35),(173126,.53,1.24),(610998,10.37,11.31),(610998,21.84,22.86),(396801,.05,1.3),(166944,0,.75),(695384,0,.56),(643670,3.2,3.66)]
SC=[(166943,3.77,4.63),(221544,.37,1.54),(556976,4.05,6.3),(876075,.56,1.22),(481751,10.43,11.12),(610998,1.11,2.28),(877934,30.34,31.45),(203594,.1,.83),(344680,.55,1.56),(344680,18.85,21.93),(567988,3.65,5.07),(567988,13.59,15.02),(567988,48.08,49.56),(688040,4.27,5.37),(688040,1.5,2.39),(644399,18.24,19.93),(344681,44.7,45.74),(344680,8.99,9.49),(249807,.47,1.79)]
CR=[(173944,13.75,15.89),(173944,21.43,23.08),(610998,4.88,6.12),(610998,7.13,8.47),(567988,19.88,21.16),(344681,36.8,37.55)]
Y=[(695377,.01,.53),(695381,.03,.9),(695382,.04,.6),(695383,.02,.9),(527737,.44,1.95),(527737,7.21,8.12)]
M=[(524558,42.55,43.44),(524558,45.3,46.11),(524558,46.64,47.62),(524558,49.8,50.78),(178673,10.87,12.55),(643671,.26,1.65),(643671,12.96,14.15),(643669,.35,5.73)]
sets={}
for n,L in(('effort',E),('gasp',G),('hit',H),('scream',SC),('cry',CR),('yell',Y),('moan',M)):
  sets[n]=[V(*a) for a in L]
  for k,x in enumerate(sets[n]):save(f'{n}_{k}',even(x,.17 if n not in('moan','cry') else .12))
# ---- horses ----
for k,(i,a,b) in enumerate([(437110,10.75,12.37),(437109,7.04,7.76),(479672,5.65,6.53),(675419,5.93,8.45),(675419,.73,2.34)]):save(f'squeal_{k}',lim(cut(i,a-.05,b+.15,1,150,9000,(.03,.2)),.75))
# ---- beds: many short pieces laid over one another round a loop, so nothing can be picked out and no words are left ----
def put(o,x,t,g):
  k=int(t*SR)%len(o);n=len(o)-k;o[k:k+min(n,len(x))]+=x[:n]*g
  if len(x)>n:o[:len(x)-n]+=x[n:]*g
def grains(L,src,n,a,b,lo,hi,spread=.45):
  o=np.zeros(int(L*SR))
  for k in range(n):
    s=src[rng.integers(len(src))];m=min(int(u(a,b)*SR),len(s)-1);at=rng.integers(len(s)-m);x=s[at:at+m];r=rms(x)
    if r<1e-4:continue
    put(o,rate(fade(x,.15,.35),u(lo,hi))/r,u(0,L),np.exp(rng.normal(0,spread)))
  return o/rms(o)
def scatter(L,xs,n,lo,hi,spread=.6):
  o=np.zeros(int(L*SR))
  for t in (np.arange(n)+u(0,1,n))*L/n:x=xs[rng.integers(len(xs))];put(o,rate(x,u(lo,hi))/abs(x).max(),t,np.exp(rng.normal(0,spread)))
  return o/rms(o)
def level(x,r=.16):
  x=x/rms(x)
  for _ in range(4):x=np.tanh(x*r/rms(x)/.85)*.85
  return x
voice=lambda i,a=.3,b=1e9:lp(hp(ld(i)[int(a*SR):int(min(b,len(ld(i))/SR-.2)*SR)],120),8500)
# Left out after Simon heard something animal-like: 483255 ("similar to apes in a fight"), 676002 (growling), 675091, 563011, 866008, 877934.
# Pitch stays within 8% of the real voices: slowed further, a shout turns into a growl.
men=[voice(480787),voice(486193),voice(480792),voice(438414,8),voice(866009)]
wild=[voice(866006),voice(866007),voice(866009)]
feet=hits(846017,.36,300,8000,.3,.2,120)
cloth=[hp(ld(427850)[int(a*SR):int(b*SR)],70) for a,b in((.3,17),(20,82),(121,150))]+[hp(ld(770050)[int(.3*SR):int(35*SR)],120)]
L=17;save('scuffle',level(grains(L,cloth,60,.8,2.5,.8,1.05)+.75*scatter(L,feet,330,.8,1.1)+.55*scatter(L,body,70,.8,1.1)+.5*scatter(L,[x/abs(x).max() for x in sets['effort']],34,.85,1.1),.14),True)
L=19;save('roar',level(grains(L,men,80,1.1,2.6,.92,1.02)+.4*scatter(L,sets['yell'],22,.93,1.02)),True)
L=18;save('panic',level(.8*grains(L,men,56,1,2.2,.92,1.02)+.6*grains(L,wild,36,.9,2.2,.92,1.02)+.5*scatter(L,sets['hit']+sets['scream']+sets['yell'],46,.93,1.02)),True)
L=27;save('scream',level(scatter(L,sets['scream']+sets['cry'],30,.93,1.02,.5),.13),True)   # single men, thin enough to tell apart
L=13;save('wood',level(scatter(L,knock,150,.8,1.15,.7)+.4*scatter(L,stock,40,.9,1.1),.13),True)
L=15;save('steel',level(scatter(L,clash,62,.88,1.1,.7),.11),True)
def enc(j):
  n,x=j;n='m_'+n if n in('scuffle','roar','panic','scream','wood','steel') else n;kb='80k' if n[1]=='_' else '64k';subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-c:a','libmp3lame','-b:a',kb,f'{O}/{n}.mp3'],input=x.astype('f4').tobytes(),check=True)
with ThreadPoolExecutor(4) as p:list(p.map(enc,jobs))
