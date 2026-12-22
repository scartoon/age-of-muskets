import sys;sys.path.insert(0,sys.path[0])
from lib import *
D=sys.argv[1]
def onsets(x,lo,hi,gap,thr):
  y=signal.sosfiltfilt(signal.butter(3,[lo,hi],'band',fs=SR,output='sos'),x);h=int(.005*SR)
  e=np.sqrt(np.convolve(y**2,np.ones(int(.02*SR))/int(.02*SR),'same'))[::h];p,_=signal.find_peaks(e,distance=int(gap/.005),height=np.percentile(e,thr),prominence=e.max()*.06);return p*.005,e
if __name__=='__main__':
  for i,lo,hi,g,t in((846017,300,8000,.3,70),(826239,400,8000,.35,75),(578453,300,8000,.3,75),(581437,60,2000,.3,70),(479739,40,300,.1,80),(479704,40,300,.08,80),(564626,40,400,.06,70),(675421,40,2000,.2,70),(870711,1500,9000,.1,80),(538697,150,3000,.6,80),(571365,150,3000,.6,85),(255273,1500,9000,.15,70)):
    x=load(f'{D}/{i}.mp3');p,e=onsets(x,lo,hi,g,t);print(i,len(p),'floor',round(float(np.percentile(e,20)/e.max()),3),[round(float(q),2) for q in p[:45]])
