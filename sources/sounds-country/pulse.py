# Is there a beat? Envelope of the footfalls: autocorrelation peak at a step's spacing (0 none, 1 perfect), and the strongest line at 0.9-3.2 Hz against its neighbours (dB).
import sys;sys.path.insert(0,sys.path[0])
from lib import *
def pulse(x):
  y=signal.sosfiltfilt(signal.butter(3,[150,5000],'band',fs=SR,output='sos'),x);h=441;e=np.sqrt((y[:len(y)//h*h].reshape(-1,h)**2).mean(1));e=np.log(e+1e-5);e=signal.sosfiltfilt(signal.butter(2,[.6,12],'band',fs=100,output='sos'),e);e-=e.mean()
  a=np.correlate(e,e,'full')[len(e)-1:];a=a/a[0]/(1-np.arange(len(a))/len(e)*.999);k=30+int(np.argmax(a[30:110]));f,p=signal.welch(e,100,nperseg=min(len(e),800));s=(f>.9)&(f<3.2);j=np.argmax(np.where(s,p,0));r=p[(f>.6)&(f<5)];return round(float(a[k]),2),k/100,round(10*np.log10(p[j]/np.median(r)),1),round(float(f[j]),2),round(float(e.std()),2)
if __name__=='__main__':
  for a in sys.argv[1:]:
    f,*c=a.split('@');x=(np.fromfile(f,'<i2').reshape(-1,2).mean(1)/32768) if f.endswith('s16') else load(f)
    if c:x=x[int(float(c[0])*SR):int(float(c[1])*SR)]
    print(f.split('/')[-1],'autocorr %s at %ss, line %s dB at %s Hz, roughness %s'%pulse(x))
