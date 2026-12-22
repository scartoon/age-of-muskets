import sys;sys.path.insert(0,sys.path[0])
from lib import *
for i in sys.argv[1:]:
  x=load(f'/root/amb/dl/{i}.mp3');h=441;e=np.sqrt((x[:len(x)//h*h].reshape(-1,h)**2).mean(1));m=e.max();on=e>m*.06;r=[];k=0
  while k<len(on):
    if on[k]:
      j=k
      while j<len(on) and on[j:j+12].any():j+=1
      s=x[k*h:j*h];F=np.abs(np.fft.rfft(s))**2;q=np.fft.rfftfreq(len(s),1/SR);r.append(f'{k/100:.2f}-{j/100:.2f}({20*np.log10(e[k:j].max()/m):.0f}dB,{int((F*q).sum()/F.sum())}Hz)');k=j
    k+=1
  print(i,f'{len(x)/SR:.1f}s',len(r),' '.join(r[:26]))
