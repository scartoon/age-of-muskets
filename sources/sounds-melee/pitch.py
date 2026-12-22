# pitch (YIN) and female/child labels of voice clips
import sys,os,numpy as np;sys.path.insert(0,'/home/user/w/tools')
from tag import S,I,feat,L,load
K=[int(k) for k,v in L.items() if any(w in v for w in('Female','Woman','Child','child','Baby','Girl','Boy','Whimper')) and 'dog' not in v]
def f0(x,sr=16000,W=800,lo=70,hi=1100):
  o=[];top=np.sqrt((x**2).mean())
  for a in range(0,len(x)-2*W,160):
    s=x[a:a+2*W]
    if np.sqrt((s**2).mean())<top*.5:continue
    M=sr//lo;w=s[:W];F=np.fft.rfft(s,4096);c=np.fft.irfft(F*np.conj(np.fft.rfft(w,4096)))[:M+1]
    e=np.concatenate([[0],np.cumsum(s**2)]);d=(w**2).sum()+e[W:W+M+1]-e[:M+1]-2*c
    q=np.ones(M+1);q[1:]=d[1:]*np.arange(1,M+1)/np.maximum(np.cumsum(d[1:]),1e-9)
    m=sr//hi;t=next((i for i in range(m,M) if q[i]<.25 and q[i]<=q[i+1]),None)
    if t:o.append(sr/t)
  return o
if __name__=='__main__':
  for f in sys.argv[1:]:
    x=load(f);v=f0(x);p=1/(1+np.exp(-S.run(None,{I:feat(x[:64000])[None].astype('f4')})[0][0]));k=max(K,key=lambda i:p[i])
    q=np.percentile(v,[50,90]) if len(v)>4 else (0,0)
    print(f'{os.path.basename(f)[:-4]:10s} med {q[0]:4.0f} p90 {q[1]:4.0f} voiced {len(v)*.01:.2f}s {L[str(k)][:22]}:{p[k]:.2f}',flush=True)
