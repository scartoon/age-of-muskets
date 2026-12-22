# cut a recording at its silences; describe each piece
import sys,os,numpy as np;sys.path.insert(0,'/home/user/w/tools')
import contextlib
from tag import load,tag
def runs(x,sr,thr=-26,gap=.18,mn=.15):
  h=sr//100;e=np.sqrt((x[:len(x)//h*h].reshape(-1,h)**2).mean(1));e=np.convolve(e,np.ones(4)/4,'same');on=e>np.percentile(e,99)*10**(thr/20);R=[];k=0
  while k<len(on):
    if on[k]:
      j=k
      while j<len(on) and on[j:j+int(gap*100)].any(): j+=1
      if (j-k)/100>=mn: R.append((k/100,j/100))
      k=j
    k+=1
  return R
if __name__=='__main__':
  for f in sys.argv[1:]:
    x=load(f);o=[]
    for a,b in runs(x,16000)[:36]:
      s=x[int(a*16000):int(b*16000)];F=abs(np.fft.rfft(s))**2;q=np.fft.rfftfreq(len(s),1/16000);c=(F*q).sum()/F.sum()
      o.append(f'{os.path.basename(f)[:-4]} {a:6.2f}-{b:6.2f} {20*np.log10(abs(s).max()+1e-6):4.0f}pk {c:5.0f}Hz {tag(s,3)}')
    print('\n'.join(o),flush=True)
