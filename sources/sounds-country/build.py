# Makes sounds/ambient/ from the Freesound previews. Usage: python3 build.py <folder of downloads> <output folder>
import sys;sys.path.insert(0,sys.path[0])
from lib import *
from on import onsets
from concurrent.futures import ThreadPoolExecutor
D,O=sys.argv[1:3];rng=np.random.default_rng(1690)
hp=lambda x,f,n=2:signal.sosfilt(signal.butter(n,f,'high',fs=SR,output='sos'),x,axis=0)
lp=lambda x,f,n=2:signal.sosfilt(signal.butter(n,f,'low',fs=SR,output='sos'),x,axis=0)
ld=lambda i,ch=1:load(f'{D}/{i}.mp3',ch)
rms=lambda x:float(np.sqrt((x**2).mean()))
def fade(x,a=.004,b=.06):
  x=x.copy();n=int(a*SR);m=min(len(x),int(b*SR));s=(-1,)+(1,)*(x.ndim-1);x[:n]*=np.linspace(0,1,n).reshape(s);x[-m:]*=(np.cos(np.linspace(0,np.pi/2,m))**2).reshape(s);return x
def cut(x,ts,pre,L,q=(35,97)):            # one grain per onset, all to the same strength, leaving out the faintest and the odd bang
  g=[x[int((t-pre)*SR):int((t-pre+L)*SR)] for t in ts if t>pre and (t+L)*SR<len(x)];e=np.array([rms(a) for a in g]);a,b=np.percentile(e,q);return [fade(k,.008,L*.45)/r for k,r in zip(g,e) if a<=r<=b]
def stretch(x,r):return np.interp(np.arange(0,len(x)-1,r),np.arange(len(x)),x)
def put(out,x,t,g):                        # round the end of the loop and on from the start
  k=int(t*SR)%len(out);n=len(out)-k;out[k:k+min(n,len(x))]+=x[:n]*g
  if len(x)>n:out[:len(x)-n]+=x[n:]*g
jobs=[]
def save(name,x,kb,loop=False):
  ch=1 if x.ndim==1 else x.shape[1]
  if loop:p=int(.25*SR);x=np.concatenate([x[-p:],x,x[:p]])   # the player loops the middle, so the encoder's padding is never heard
  x=x/max(1,abs(x).max()/.96);jobs.append((name,x,kb,ch));
  y=x if ch==1 else x.mean(1);f=np.abs(np.fft.rfft(y))**2;q=np.fft.rfftfreq(len(y),1/SR);print(f'{name:12s} {len(x)/SR:6.2f}s rms {rms(x):.3f} peak {abs(x).max():.2f} centre {int((f*q).sum()/f.sum())} Hz')
def norm(x,r,soft=.9):
  x=x*r/rms(x);return np.tanh(x/soft)*soft
# ---- feet on turf ----
A,B,C_,E_=ld(846017),ld(826239),ld(578453),ld(581437)
steps=cut(hp(A,120),onsets(A,300,8000,.3,70)[0],.06,.34)+cut(hp(B,350),onsets(B,400,8000,.35,75)[0],.06,.36)+cut(hp(E_,90),onsets(E_,60,2000,.3,70)[0],.06,.36)
dry=cut(hp(C_,900),onsets(C_,300,8000,.3,75)[0],.08,.42)+cut(hp(A,1500),onsets(A,300,8000,.3,70)[0],.08,.36)
tack=cut(hp(ld(870711),700),onsets(ld(870711),1500,9000,.1,80)[0],.01,.14,(20,95))
steps=[lp(g,3200,1) for g in steps]   # soft July turf; the crackle of standing corn is its own loop
print('steps',len(steps),'dry',len(dry),'tack',len(tack))
def thud(f=78,L=.16):                      # the weight of a loaded man, which small microphones lose; made, not recorded
  t=np.arange(int(L*SR))/SR;return np.sin(2*np.pi*(f*t+14*(1-np.exp(-t*40))/40*1.6))*np.exp(-t*34)*np.minimum(1,t/.006)
def gait(L,per,wander):                    # one man's footfalls round the loop: his own pace, which keeps changing, so no two men stay together
  n=max(3,round(L/(per*np.exp(rng.normal(0,.13)))));d=np.zeros(n);v=0
  for i in range(n):v=.7*v+rng.normal(0,wander);d[i]=np.exp(v)
  return rng.uniform(0,L)+np.cumsum(d)*L/d.sum()
def tramp(L,men,per,heavy,gear):           # nobody in step, and nobody much louder than the rest: one loud man alone gives the ear a beat
  o=np.zeros(int(L*SR))
  for m in range(men):
    w=np.exp(rng.normal(0,.35));r=rng.uniform(.84,1.16);s=[steps[k] for k in rng.integers(len(steps),size=5)];f=rng.uniform(62,96);kit=rng.random()<gear;lean=rng.normal(0,.03)
    for i,t in enumerate(gait(L,per,.07)):
      t+=lean*(i%2)+rng.normal(0,.03);g=w*np.exp(rng.normal(0,.45))
      put(o,stretch(s[rng.integers(5)],r*rng.uniform(.93,1.07)),t,g);put(o,thud(f*rng.uniform(.92,1.08)),t+.05,g*heavy)
      if kit and rng.random()<.3:put(o,stretch(tack[rng.integers(len(tack))],rng.uniform(.5,.9)),t+rng.uniform(.02,.4),w*.4)
  return o
for k,L in enumerate((15,17,19)):save(f'walk_{k}',norm(tramp(L,120,.78,1.3,.35),.12),64,True)
for k,L in enumerate((11,13)):save(f'run_{k}',norm(tramp(L,110,.36,2.2,.6),.14),64,True)
def swish(L,men,per):
  o=np.zeros(int(L*SR))
  for m in range(men):
    w=np.exp(rng.normal(0,.35));r=rng.uniform(.8,1.15)
    for t in gait(L,per,.14):put(o,stretch(dry[rng.integers(len(dry))],r*rng.uniform(.9,1.1)),t+rng.normal(0,.06),w*np.exp(rng.normal(0,.5)))
  return o
for k,L in enumerate((13,16)):save(f'wheat_{k}',norm(swish(L,100,.7),.1),64,True)
def sprite(L,xs,slot):
  o=np.zeros(int(L*SR))
  for k,x in enumerate(xs):x=x[:int((slot-.05)*SR)];x=x/abs(x).max()*.75;o[int((k*slot+.02)*SR):][:len(x)]+=x
  return o
one=[]
for k in range(12):
  s=stretch(steps[rng.integers(len(steps))],rng.uniform(.9,1.1));s=s/abs(s).max();h=thud(rng.uniform(66,92))*.55;s=np.pad(s,(0,2000));a=int(.05*SR);s[a:a+len(h)]+=h[:len(s)-a];one.append(s)
save('steps',sprite(6,one,.5),80)
# ---- hooves on turf ----
G,H=ld(479739)[int(1.9*SR):int(23*SR)],ld(479704)
hoof=cut(lp(hp(H,45),5000),onsets(H,40,300,.08,80)[0],.02,.15,(50,98))+cut(lp(hp(G,45),4500),onsets(G,40,300,.1,80)[0],.02,.17,(55,98))
print('hoof',len(hoof))
def horses(L,n,stride,beats,heavy,jing):
  o=np.zeros(int(L*SR))
  for h in range(n):
    w=np.exp(rng.normal(0,.3));S=[hoof[k] for k in rng.integers(len(hoof),size=6)];r=rng.uniform(.85,1.1);f=rng.uniform(52,74)
    T=gait(L,stride,.06);p=L/len(T)
    for t0 in T:
      for b,wt in beats:
        t=t0+b*p+rng.normal(0,.014);g=w*wt*np.exp(rng.normal(0,.2));put(o,stretch(S[rng.integers(6)],r*rng.uniform(.95,1.05)),t,g);put(o,thud(f,.2),t+.02,g*heavy)
      if rng.random()<jing:put(o,stretch(tack[rng.integers(len(tack))],rng.uniform(.75,1.1)),t0+rng.random()*p,w*.5)
  return o
save('hwalk',norm(horses(14,50,1.15,[(0,1),(.25,.8),(.5,1),(.75,.8)],.5,.5),.12),64,True)
save('trot',norm(horses(14,60,.72,[(0,1),(.5,1)],.9,.6),.14),64,True)
save('gallop',norm(horses(12,60,.5,[(0,.8),(.17,1),(.33,1.1),(.47,.7)],1.1,.4),.16),64,True)
def snort(i,a,b):return fade(hp(ld(i),90)[int(a*SR):int(b*SR)],.02,.15)
for k,(i,a,b) in enumerate([(538697,.05,.85),(538697,5.1,5.75),(538697,7.7,8.55),(392307,.98,1.6)]):x=snort(i,a,b);save(f'snort_{k}',x/abs(x).max()*.8,64)
# ---- hand to hand ----
Y,Z,W=hp(ld(480787),110)[int(.3*SR):int(14.2*SR)],hp(ld(483255),110)[int(.4*SR):int(13.9*SR)],hp(ld(481753),110)[int(.4*SR):int(37*SR)]
Q=hp(ld(255273),500);bl=cut(Q,onsets(Q,1500,9000,.15,70)[0],.01,.3,(40,97))
L=16;o=np.zeros(L*SR)
for k in range(46):                        # many short pieces at different pitches: a press of men, no words to make out
  s=(Y,Z,W,W)[rng.integers(4)];n=int(rng.uniform(1.2,3)*SR);a=rng.integers(len(s)-n);x=s[a:a+n];put(o,stretch(fade(x,.15,.3),rng.uniform(.8,1.08))/max(rms(x),.01),rng.uniform(0,L),np.exp(rng.normal(-.2,.5)))
v=o/rms(o);r=tramp(L,30,.6,1.6,.7);r/=rms(r);m=np.zeros(L*SR)
for k in range(44):put(m,stretch(bl[rng.integers(len(bl))],rng.uniform(.75,1.1)),rng.uniform(0,L),np.exp(rng.normal(0,.6)))
m/=rms(m);save('melee',norm(v+.45*r+.28*m,.16),80,True)
# ---- the country ----
def seam(x,L,f=2.5):                       # overlap the end with the start
  n,k=int(L*SR),int(f*SR);x=x[:n+k].copy();u=np.linspace(0,np.pi/2,k)[:,None];y=x[:n].copy();y[:k]=x[:k]*np.sin(u)+x[n:n+k]*np.cos(u);return y
wn=ld(38976,2);wn=wn[int(3*SR):];save('wind',norm(seam(lp(hp(wn,110),9000),40),.09),80,True)
gh=ld(529670,2)[int(5*SR):];save('hoppers',norm(seam(hp(gh,2600,4),36),.05),96,True)
def song(i,a,b,f,r,top=11500):return norm(fade(lp(hp(ld(i),f,4),top)[int(a*SR):int(b*SR)],.4,1.2),r)
save('lark_0',song(72752,4,46,1500,.11),64);save('lark_1',song(72752,62,104,1500,.11),64);save('lark_2',song(439532,3,40,1700,.11),64)
def calls(i,band,gap,L,pre,f,n,tag):
  x=hp(ld(i),f,4);y=signal.sosfiltfilt(signal.butter(3,band,'band',fs=SR,output='sos'),x);h=441;e=np.sqrt((y[:len(y)//h*h].reshape(-1,h)**2).mean(1));e=np.convolve(e,np.ones(15)/15,'same');on=e>e.max()*.12;t=[];last=-9
  runs=[];k=0
  while k<len(on):
    if on[k]:
      j=k
      while j<len(on) and on[j:j+int(gap*100)].any():j+=1
      runs.append((k/100,j/100));k=j
    k+=1
  print(tag,[(round(a,1),round(b,1)) for a,b in runs][:12]);k=0
  for a,b in runs:
    if a>pre and b-a>.5 and b+.3<len(x)/SR and k<n:
      c=x[int((a-pre)*SR):int((min(b,a+L)+.3)*SR)];c=fade(c,.05,.25);save(f'{tag}_{k}',c/abs(c).max()*.8,64);k+=1
calls(16834,[3000,9000],.5,3,.3,1800,3,'bunting');calls(152224,[4000,8000],.5,4,.3,2200,3,'hammer');calls(20529,[1500,4000],1.6,8,.2,1100,2,'quail')
def enc(j):
  n,x,kb,ch=j;subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac',str(ch),'-i','-','-c:a','libmp3lame','-b:a',f'{kb}k',f'{O}/{n}.mp3'],input=x.astype('f4').tobytes(),check=True)
with ThreadPoolExecutor(4) as p:list(p.map(enc,jobs))
