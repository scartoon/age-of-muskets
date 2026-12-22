# Usage: python3 build.py <folder of Freesound downloads, named id.mp3>. Writes set/<name>/*.mp3 here; the game uses "heavy".
import sys,json,os;[os.makedirs(f'set/{s}',exist_ok=True) for s in ('natural','heavy','harsh')]
from lib import *
rng=np.random.default_rng(1690)
D=sys.argv[1]+'/'
hp=lambda x,f,n=2:signal.sosfilt(signal.butter(n,f,'high',fs=SR,output='sos'),x)
lp=lambda x,f,n=2:signal.sosfilt(signal.butter(n,f,'low',fs=SR,output='sos'),x)
# id: (report starts, lock start, lock end) in seconds
T={538795:(.276,.160,.272),234869:(.708,None,None),347647:(.062,None,None),648750:(.064,None,None),648751:(.054,None,None),648752:(.044,None,None),
   128977:(.198,.055,.150),128978:(.154,.035,.130),128979:(.174,.005,.100),128980:(.186,.075,.140)}
src={i:hp(load(f'{D}{i}.mp3'),32) for i in T}
def fade(x,a=.0008,b=.25):
  x=x.copy();n=max(1,int(a*SR));x[:n]*=np.linspace(0,1,n);m=min(len(x),int(b*SR));x[-m:]*=np.cos(np.linspace(0,np.pi/2,m))**2;return x
def loud(x): # loudest 50 ms, rms
  e=np.convolve(x**2,np.ones(2205)/2205,'valid');return np.sqrt(e.max())
def norm(x,r=.2,pk=.97):
  x=x*r/loud(x);p=abs(x).max()
  if p>pk:x=np.tanh(x/pk*.9)*pk/np.tanh(max(p/pk*.9,1e-9)) if p<pk*2.5 else x
  return x/max(1,abs(x).max()/pk)
def report(i,L=1.5):
  a=int(T[i][0]*SR);x=src[i][a:a+int(L*SR)];x=np.pad(x,(0,max(0,int(L*SR)-len(x))));return fade(x)
def body(L,k):   # the low pressure pulse that small microphones lose
  t=np.arange(L)/SR;f0=205-9*(k%4);f=78+(f0-78)*np.exp(-t*16);ph=2*np.pi*np.cumsum(f)/SR
  n=hp(lp(rng.standard_normal(L),260,2),70,2);n/=n.std()
  return np.tanh(1.6*np.sin(ph))*np.exp(-t*(15+k%3))*np.minimum(1,t/.0012)+n*np.exp(-t*7)*.22*np.minimum(1,t/.006)
def fly(x,d,seed): # what d metres of July air and rough ground do to it
  r=np.random.default_rng(seed);n=len(x)+int(.6*SR);X=np.fft.rfft(x,n);f=np.fft.rfftfreq(n,1/SR)
  air=np.interp(f,[0,125,250,500,1000,2000,4000,8000,16000,22050],[0,.4,1.1,2.8,5,9,23,77,220,300])*d/1000   # ISO 9613-1, about 20 C and 70 %, dB per km
  grass=np.interp(np.log2(np.maximum(f,30)),np.log2([30,150,300,600,1200,4000,22050]),[0,0,3,5,3.5,3,4])*min(1.6,d/220)
  y=np.fft.irfft(X*10**(-(air+grass)/20),n)
  w=.004+d*.00007;taps=np.zeros(int(w*5*SR));taps[0]=1;m=int(10+d/12)
  for t in r.exponential(w,m):
    if t*SR<len(taps):taps[int(t*SR)]+=r.normal(0,.5)*np.exp(-t/w/1.5)*min(1,d/200)
  y=signal.fftconvolve(y,taps)[:n]
  for t,g in ((r.uniform(.22,.34),.10),(r.uniform(.42,.6),.07)):  # hedge and wood throwing it back
    k=int(t*SR);y[k:]+=lp(y,700)[:len(y)-k]*g*min(2,d/200)
  return y[:n]
out={}
def save(x,p):
  subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-c:a','libmp3lame','-b:a','96k',p],input=x.astype('f4').tobytes(),check=True)
nat=[538795,234869,648750,648751,648752,347647]
sets={'natural':nat,'heavy':nat+[128977,128980],'harsh':[128977,128978,128979,128980,347647,648752]}
for s,ids in sets.items():
  for k,i in enumerate(ids):
    x=norm(report(i));L=len(x)
    if s=='heavy':
      if i<200000:x=norm(x*np.exp(-np.arange(L)/SR*5))       # the two produced recordings are squashed: give them a natural decay
      x=norm(lp(x,11000,1)*.85+body(L,k)*.36,.22);
    if s=='harsh':x=norm(np.tanh((x+.6*hp(x,1500))*2.2),.24)
    save(x,f'set/{s}/near_{k}.mp3')
    for nm,d in(('mid',190),('far',620)):
      y=fly(x,d,100*k+d);y=fade(y[:int((1.7 if nm=='mid' else 2.0)*SR)],.0015,.5);save(norm(hp(y,75,2),.2),f'set/{s}/{nm}_{k}.mp3')
k=0
for i in T:
  a,b,c=T[i]
  if b is None:continue
  x=hp(src[i],350)[int(b*SR):int(c*SR)];x=fade(x,.001,.02);x=x/abs(x).max()*.8
  for s in sets:save(np.pad(x,(0,2000)),f'set/{s}/lock_{k}.mp3')
  k+=1
for k in range(3): # priming powder: a soft, brief rush of flame. Made, not recorded.
  L=int(.34*SR);t=np.arange(L)/SR;n=rng.standard_normal(L);x=(hp(lp(n,6500,1),900,1))*(1-np.exp(-t*90))*np.exp(-t*(13+2*k))*(1+.5*lp(rng.standard_normal(L),45,1)*12)
  x=fade(x,.002,.08);x=x/abs(x).max()*.7
  for s in sets:save(x,f'set/{s}/pan_{k}.mp3')
