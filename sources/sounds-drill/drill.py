# Makes sounds/drill/: single sounds of loading and handling arms, and a unit's worth of each stage. Usage: python3 drill.py <downloads> <output>
import sys;sys.path.insert(0,sys.path[0])
from lib import *
import json
D,O=sys.argv[1:3];rng=np.random.default_rng(44)
hp=lambda x,f,n=2:signal.sosfilt(signal.butter(n,f,'high',fs=SR,output='sos'),x)
lp=lambda x,f,n=2:signal.sosfilt(signal.butter(n,f,'low',fs=SR,output='sos'),x)
S={};ld=lambda i:S.setdefault(i,load(f'{D}/{i}.mp3'))
def cut(i,a,b,f=150,r=1,t=16000,top=.004,tail=.04):
  x=hp(ld(i),f)[int(a*SR):int(b*SR)].copy();n,m=int(top*SR),min(len(x),int(tail*SR));x[:n]*=np.linspace(0,1,n);x[-m:]*=np.cos(np.linspace(0,np.pi/2,m))**2
  if t<16000:x=lp(x,t)
  if r!=1:x=np.interp(np.arange(0,len(x)-1,r),np.arange(len(x)),x)
  return x/abs(x).max()
def mix(L,*p):
  o=np.zeros(int(L*SR))
  for x,t,g in p:k=int(t*SR);x=x[:len(o)-k];o[k:k+len(x)]+=x*g
  return o/abs(o).max()
def thud(f,L=.22,q=22):t=np.arange(int(L*SR))/SR;return np.sin(2*np.pi*(f*t+.5*(1-np.exp(-t*40))))*np.exp(-t*q)*np.minimum(1,t/.004)
def barrel(x,L):                            # an iron tube a little over a metre long, open at the muzzle and stopped by the charge
  t=np.arange(int(.12*SR))/SR;h=np.zeros(len(t));h[0]=1
  for k in range(9):f=344/4/L*(2*k+1);h+=.05*np.sin(2*np.pi*f*t)*np.exp(-t*(30+14*k))
  return signal.fftconvolve(x,h)[:len(x)+len(t)]
def breath(L=.38):
  n=rng.standard_normal(int(L*SR));t=np.arange(len(n))/SR;x=lp(hp(n,700),4200)*np.minimum(1,t/.05)*np.exp(-np.maximum(0,t-.12)*14);return x/abs(x).max()
G=460850;hand=[(4.17,4.29,.8),(.94,1.07,.75),(1.68,1.82,.8),(15.52,15.69,.8),(16.98,17.06,.75)]
slap=[mix(.3,(cut(G,a,b,120,r,5000),.0,1),(thud(130+15*k,.1,45),.0,.35)) for k,(a,b,r) in enumerate(hand)]
rust=[cut(G,13.21,13.6,300,.8,7000),cut(G,17.28,17.63,300,.85,7000),cut(559079,3,3.4,400,.9,5000,.05,.2),cut(559079,7,7.45,400,1,5000,.05,.2)]
W=481834;wood=[cut(W,.29,.38,150,.8,5000),cut(W,1.78,1.89,150,.8,5000),cut(W,.6,.88,150,.9,5000)]
E={'gear':[mix(.5,(rust[k%4],0,.8),(slap[k],.03,.7)) for k in range(4)],
 'reach':[mix(.55,(rust[(k+1)%4],0,1),(wood[k%3],.24,.18)) for k in range(4)],
 'blow':[breath() for _ in range(3)],
 'pour':[cut(26773,a,b,900,.75,9000,.02,.15) for a,b in((2.65,2.95),(4.67,5.05),(9.6,10.15),(11.0,11.6))],
 'pan':[mix(.2,(cut(656397,a,a+.06,500,.85),0,1)) for a in(6.575,12.76,18.235,21.785)],
 'cock':[mix(.42,(cut(656397,a,a+.05,400,.72),0,.7),(cut(656397,b,b+.06,400,.68),.17+.03*k,1)) for k,(a,b) in enumerate(((13.055,4.945),(18.465,17.515),(24.255,22.755)))],
 'ball':[mix(.4,(cut(G,a,a+.03,900,.8),0,1),(cut(G,a,a+.03,900,.9),.05,.35),(barrel(cut(26773,4.7,4.95,600,.5,3000),1.0)*.3,.03,.6)) for a in(5.355,7.395,9.095)],
 'draw':[mix(.75,(cut(817931,.38,.7,250,r,6000,.03,.1),0,1),(cut(400651,a,a+.45,350,1.1,4500,.05,.2),.1,.35),(wood[k],.5,.35)) for k,(r,a) in enumerate(((.6,17.5),(.68,18.4),(.55,19.3)))],
 'ram':[mix(.5,(barrel(cut(400651,a,a+.2,300,1.1,4000,.03,.06),.9)*.5,0,.45),(barrel(cut(319216,b,b+.05,60,.6,2600),.85),.17,1),(thud(95+8*k,.12,40),.17,.5),(wood[k%3]*.6,.19,.25)) for k,(a,b) in enumerate(((17.2,1.265),(18.0,9.155),(18.9,14.145),(19.6,.205)))],
 'pike':[mix(.6,(cut(W,2.53,2.62,80,.7,3500),0,.7),(thud(75+9*k,.2,20),.0,.8),(wood[k%3],.09+.05*k,.4)) for k in range(4)],
 'clack':[mix(.5,(wood[k%3],0,1),(wood[(k+1)%3],.08+.04*k,.5)) for k in range(4)],
 'steel':[cut(696507,a,a+.42,900,1.35,11000,.05,.15) for a in(.5,1.9,3.2)],
 'plug':[mix(.5,(cut(559079,a,a+.35,250,.8,3500,.04,.1),0,.7),(wood[k]*.8,.3,.6)) for k,a in enumerate((9.6,10.4,13.2))]}
def enc(n,x,kb):
  assert np.isfinite(x).all();subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-c:a','libmp3lame','-b:a',f'{kb}k',f'{O}/{n}.mp3'],input=x.astype('f4').tobytes(),check=True)
SLOT=.8;flat=[(n,x) for n,v in E.items() for x in v];o=np.zeros(int(SLOT*len(flat)*SR));at={}
for k,(n,x) in enumerate(flat):
  x=x[:int((SLOT-.08)*SR)];e=np.convolve(x**2,np.ones(1323)/1323,'same').max()**.5;x=x*min(.9/abs(x).max(),.22/e);p=int((k*SLOT+.03)*SR);o[p:p+len(x)]+=x;at.setdefault(n,[]).append(k)
enc('singles',o,96);json.dump({'slot':SLOT,'at':at},open(f'{O}/singles.json','w'))
def bed(name,L,per,dens):                   # dens: how many of each sound a second from 100 men
  x=np.zeros(int(L*SR))
  for n,d in dens.items():
    for t in rng.uniform(0,L,rng.poisson(d*L)):
      s=E[n][rng.integers(len(E[n]))];r=rng.uniform(.85,1.18);s=np.interp(np.arange(0,len(s)-1,r),np.arange(len(s)),s)*np.exp(rng.normal(0,.45));k=int(t*SR);j=min(len(s),len(x)-k);x[k:k+j]+=s[:j];x[:len(s)-j]+=s[j:]
  x=x*.12/x.std();x=np.tanh(x/.9)*.9;p=int(.25*SR);enc(name,np.concatenate([x[-p:],x,x[:p]]),64);F=np.abs(np.fft.rfft(x))**2;q=np.fft.rfftfreq(len(x),1/SR);print(name,'centre',int((F*q).sum()/F.sum()),'peak',round(float(abs(x).max()),2))
# rates follow the loading steps in anim.js: 100 men, a minute a load, each stage's own share of that minute
bed('d_prime',12,1,{'gear':6,'reach':6,'blow':9,'pour':5,'pan':7});bed('d_charge',13,1,{'reach':17,'pour':9,'ball':7,'gear':4});bed('d_ram',14,1,{'ram':24,'draw':12,'gear':3});bed('d_arms',11,1,{'gear':26,'pan':4,'cock':3});bed('d_pike',11,1,{'pike':9,'clack':14,'gear':8})
for n,v in E.items():print(n,len(v),[round(len(x)/SR,2) for x in v],[int((np.abs(np.fft.rfft(x))**2*np.fft.rfftfreq(len(x),1/SR)).sum()/(np.abs(np.fft.rfft(x))**2).sum()) for x in v])
