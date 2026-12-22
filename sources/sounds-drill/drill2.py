# Makes sounds/drill/ (second version): a real flintlock musket being loaded, from a US National Park Service film, plus small foley for what the film does not have.
# Usage: python3 drill2.py <freesound downloads> <cowp-musket-firing-demonstration.wav> <output>
import sys;sys.path.insert(0,sys.path[0])
from lib import *
import json
D,FILM,O=sys.argv[1:4];rng=np.random.default_rng(81)
hp=lambda x,f,n=2:signal.sosfiltfilt(signal.butter(n,f,'high',fs=SR,output='sos'),x)
lp=lambda x,f,n=1:signal.sosfiltfilt(signal.butter(n,f,'low',fs=SR,output='sos'),x)
S={};ld=lambda i:S.setdefault(i,load(f'{D}/{i}.mp3'));N=hp(load(FILM),140)
def quiet(x):                               # take out the steady hiss of the camera, nothing else
  f,t,Z=signal.stft(x,SR,nperseg=1024);_,_,B=signal.stft(N[int(170.62*SR):int(170.92*SR)],SR,nperseg=1024);n=np.abs(B).mean(1)[:,None];m=np.clip(1-1.8*n/np.maximum(np.abs(Z),1e-9),.06,1);m=signal.convolve2d(m,np.ones((3,3))/9,mode='same');return signal.istft(Z*m,SR,nperseg=1024)[1][:len(x)]
def res(x,r):return np.interp(np.arange(0,len(x)-1,r),np.arange(len(x)),x)
def edge(x,a=.006,b=.05):
  x=x.copy();n,m=max(1,int(a*SR)),min(len(x),int(b*SR));x[:n]*=np.linspace(0,1,n);x[-m:]*=np.cos(np.linspace(0,np.pi/2,m))**2;return x
def film(a,b,r=1,wood=0,p=.006,q=.05):
  pad=.15;y=quiet(N[int((a-pad)*SR):int((b+pad)*SR)])[int(pad*SR):int((b-a+pad)*SR)];y=edge(y,p,q)
  if wood:y=.82*lp(y,2600)+.18*y          # the film's rammer is steel; in 1690 it was wood, which rings less
  return res(y,r)/abs(y).max()
def foley(i,a,b,f,r,t=6000,p=.01,q=.1):y=edge(lp(hp(ld(i),f)[int(a*SR):int(b*SR)],t),p,q);return res(y,r)/abs(y).max()
def mix(*p):
  n=max(int(t*SR)+len(x) for x,t,g in p);o=np.zeros(n)
  for x,t,g in p:k=int(t*SR);o[k:k+len(x)]+=x*g
  return o/abs(o).max()
rs=(.8,.9,1.0,1.1)
rust=[foley(460850,13.21,13.6,300,.8),foley(460850,17.28,17.63,300,.85),foley(559079,3,3.4,400,.9,5000,.05,.2),foley(559079,7,7.45,400,1,5000,.05,.2)]
hands=[(138.39,138.52),(204.05,204.38),(258.9,259.18),(284.07,284.2),(235.5,235.66),(152.47,152.64)]
pouch=[(241.3,241.45),(245.06,245.3),(252.54,252.68),(253.03,253.24),(237.88,238.0),(251.96,252.12)]
down=[(163.5,163.98),(164.1,164.47),(164.5,164.98),(163.72,164.2),(165.02,165.5),(164.02,164.45)]
dr=film(158.14,159.62,.95,1,.01,.12)
E={'gear':[mix((film(a,b,r),.02,1),(rust[k%4],0,.35)) for k,((a,b),r) in enumerate(zip(hands,(.9,.95,.9,1,.85,.95)))],
 'reach':[mix((rust[(k+1)%4],0,.8),(film(a,b,.9),.16,.6)) for k,(a,b) in enumerate(pouch)],
 'blow':[(lambda n,t:lp(hp(n,500),2200)*np.minimum(1,t/.09)*np.exp(-np.maximum(0,t-.15)*11))(rng.standard_normal(int(.45*SR)),np.arange(int(.45*SR))/SR) for _ in range(3)],
 'pour':[foley(26773,a,b,700,.62,4200,.05,.2) for a,b in((9.6,10.15),(11.0,11.6),(4.67,5.05))],
 'pan':[film(a,b,r) for a,b,r in((152.1,152.2,.95),(151.2,151.4,.95),(240.54,240.62,.85),(244.54,244.64,.9),(251.31,251.4,.88))],
 'cock':[film(a,b,r) for a,b,r in((268.22,268.38,.95),(141.03,141.2,.92),(178.2,178.32,.95),(295.5,295.62,.92),(268.22,268.38,.86))],
 'ball':[mix((foley(460850,a,a+.05,900,.6,5000,.002,.03),0,1),(film(160.94,161.05,.9,1),.05,.4)) for a in(5.355,7.395,9.095)],
 'draw':[dr,res(dr,1.12),res(dr,.9),mix((film(159.2,159.64,.85,1,.02,.12),0,.8),(film(160.94,161.08,.9,1),.62,.7))],
 'home':[mix((film(171.14,171.52,.8,1,.02,.12),0,.9),(film(168.35,168.5,.9,1),.5,.6)),mix((film(165.05,165.66,.85,1,.03,.12),0,.7),(film(167.44,167.52,.9,1),.75,.8)),mix((film(171.14,171.52,.9,1,.02,.12),0,.9),(film(160.94,161.08,.85,1),.48,.7))],
 'ram':[film(a,b,r,1,.03,.09) for a,b,r in((*down[0],.66),(*down[1],.6),(*down[2],.68),(*down[3],.62),(*down[4],.66),(*down[5],.58),(*down[0],.74),(*down[2],.6))],
 'pike':[mix((foley(319216,a,a+.09,45,.4,1800,.003,.04),0,1),(foley(481834,b,b+.09,80,.75,3000,.003,.04),.03,.35)) for a,b in((1.265,2.53),(9.155,.29),(7.86,1.78))],
 'clack':[mix((foley(481834,a,a+.1,150,.8,4500,.002,.05),0,1),(foley(481834,b,b+.1,150,.74,4000,.002,.05),.09,.4)) for a,b in((.29,1.78),(1.78,.6),(.6,.29))],
 'steel':[foley(696507,a,a+.42,900,1.35,9000,.05,.15) for a in(.5,1.9,3.2)],
 'plug':[mix((foley(559079,a,a+.35,250,.8,3500,.04,.1),0,.7),(film(b,b+.12,.7,1),.3,.5)) for a,b in((9.6,167.44),(10.4,160.94),(13.2,168.35))]}
def enc(n,x,kb):
  assert np.isfinite(x).all();subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-c:a','libmp3lame','-b:a',f'{kb}k',f'{O}/{n}.mp3'],input=x.astype('f4').tobytes(),check=True)
o=[];at={};t=.03
for n,v in E.items():
  for k,x in enumerate(v):
    e=np.convolve(x**2,np.ones(1323)/1323,'same');x=v[k]=x*min(.85/abs(x).max(),.2/e.max()**.5);peak=float(np.argmax(e)/SR);at.setdefault(n,[]).append([round(t,3),round(len(x)/SR+.03,3),round(peak,3)]);g=np.zeros(int((len(x)/SR+.12)*SR));g[:len(x)]=x;o.append(g);t+=len(g)/SR
enc('singles',np.concatenate([np.zeros(int(.03*SR))]+o),112);json.dump(at,open(f'{O}/singles.json','w'));print({n:[(round(a[1],2),a[2]) for a in v] for n,v in at.items()})
def bed(name,L,dens):                        # a second of about 100 men; dens: how many of each, and how loud
  x=np.zeros(int(L*SR))
  for n,(d,g) in dens.items():
    for u in rng.uniform(0,L,rng.poisson(d*L)):
      s=res(E[n][rng.integers(len(E[n]))],rng.uniform(.82,1.2))*np.exp(rng.normal(0,.5))*g;k=int(u*SR);j=min(len(s),len(x)-k);x[k:k+j]+=s[:j];x[:len(s)-j]+=s[j:]
  x=lp(x,7000);x=x*.12/x.std();x=np.tanh(x/.9)*.9;p=int(.25*SR);enc(name,np.concatenate([x[-p:],x,x[:p]]),64);F=np.abs(np.fft.rfft(x))**2;q=np.fft.rfftfreq(len(x),1/SR);print(name,'centre',int((F*q).sum()/F.sum()))
bed('d_prime',14,{'gear':(6,1),'reach':(6,1),'blow':(5,.15),'pour':(5,.12),'pan':(7,.9)});bed('d_charge',15,{'reach':(16,1),'pour':(8,.15),'ball':(6,.6),'gear':(5,1)});bed('d_ram',17,{'ram':(20,1),'draw':(6,.9),'home':(5,.9),'gear':(3,.8)});bed('d_arms',12,{'gear':(26,1),'pan':(2,.6),'cock':(3,.8)});bed('d_pike',12,{'pike':(9,1),'clack':(12,.8),'gear':(8,.8)})
