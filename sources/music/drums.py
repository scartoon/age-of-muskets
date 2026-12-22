"""Builds the 1690s drum marches from real field-drum strokes.
Strokes: The US Army Old Guard Fife and Drum Corps, "Celebrating 50 Years" (2010), public domain,
tracks 06 and 16 (06.mp3, 16.mp3 here). Rhythms: Philidor's collection of 1705 (see ../README.md).
Usage: python3 drums.py OUTDIR      needs numpy, scipy, ffmpeg"""
import subprocess,sys,os,numpy as np,scipy.signal as S
SR=44100
here=os.path.dirname(os.path.abspath(__file__))
def load(f): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',os.path.join(here,f),'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout,np.float32)
# Single snare strokes with silence before the next one (seconds). A high-pass removes the show's bass drum,
# which no army of 1690 had.
CUTS=[('06.mp3',[35.1463,35.6542,35.9387,36.2202,36.5134,36.8210,37.1345,37.4480,62.0495,112.0421]),('16.mp3',[57.5826,66.3771,66.8967,65.6863])]
def strokes():
    hp=S.butter(4,115,'hp',fs=SR,output='sos');out=[]
    for f,ts in CUTS:
        x=S.sosfiltfilt(hp,load(f))
        for t in ts:
            a=int(t*SR);seg=x[a-int(.012*SR):a+int(.25*SR)].copy()
            i=np.argmax(abs(seg)>.25*abs(seg).max());seg=seg[max(0,i-60):]
            seg/=np.sqrt(np.mean(seg[:2600]**2))
            n=len(seg);seg[:40]*=np.linspace(0,1,40)
            t0=int(.13*SR);seg[t0:]*=np.exp(-np.arange(n-t0)/(.045*SR))
            out.append(seg)
    return out
DEEP=.80   # strokes slowed to 80%: a bigger, deeper drum than the modern parade one. Judgement, not measured.
def resample(x,r): return np.interp(np.arange(0,len(x)-1,r),np.arange(len(x)),x)

# notation: list of (length in quarter notes, kind) kind 'x' stroke, 's' soft stroke in a run, 'r' rest, 'X' accented
q=[(1,'x')];Q4=[(1,'X'),(1,'x'),(1,'x'),(1,'x')];W=[(4,'X')]
E8=[(.5,'X')]+[(.5,'x')]*3+[(.5,'x')]*4
T=[(1,'X'),(1.25,'x')]+[(.25,'s')]*3+[(1,'x')]
E6=[(.5,'X')]+[(.5,'x')]*5+[(1,'x')]
S4=[(.25,'X')]+[(.25,'s')]*3+[(1,'x')]*3
R16=([(.25,'X')]+[(.25,'s')]*3)*4
R16w=[(.25,'X')]+[(.25,'s')]*15
def cat(*a): return [n for b in a for n in b]
FRENCH=cat(E8,W,E8,W,T,W,Q4,W, Q4,W,Q4,W,Q4,W,E6,S4, E6,S4,E8,W,T,W,E8, W,T,W,Q4,W,Q4,W,Q4,W, Q4,W,Q4,R16w,R16, R16w,R16,R16w,E6, S4,E8,W,T,W,E8,W, T,W,Q4,W,Q4,W, Q4,W,Q4,W,Q4,[(1.5,'X')]+[(1/6,'s')]*3+[(2,'X')])
t3=[(1/6,'s')]*3
m1=cat([(2,'X'),(1.5,'x')],t3);m6=cat([(1.5,'X')],t3,[(1,'x'),(1,'x')])
MUSA=cat(m1,Q4,W,m1,Q4,m6,m6,W)
MUSB=cat(m1,Q4,W,m1,Q4,m6,m6,W)
R14=cat(([(.25,'X')]+[(.25,'s')]*3)*2,[(1,'x'),(1,'x')])
MUSB2=cat(R16,R16,R16w,R16,R16,R14,m6,W)
g1=[(1.5,'X'),(.5,'x'),(1,'x')];g2=[(1,'X'),(1,'x'),(1,'x')];g3=[(1.5,'X'),(.25,'s'),(.25,'s'),(1,'x')]
r4=[(.25,'X')]+[(.25,'s')]*3
g4=r4+r4+[(1,'x')];g9=r4*3
GENA=cat(g1,g2,g3,g4,g4,g4,[(3,'X')]);GENB=cat(g9,g9,g9,g9,g9,g4,[(3,'X')])
p=[(.25,'r')]+[(.25,'s')]*3
dP=cat(p,[(1,'X'),(1,'x'),(1.5,'x'),(.5,'x')])
dA=cat([(3,'X')],p,[(2,'X')]);dB=[(4,'X'),(2,'x')]
dC=cat([(2,'X')],p,[(.25,'s'),(.25,'s'),(.5,'x'),(1.5,'X'),(.5,'x')])
dM=cat([(1.5,'X')],t3,[(1,'X'),(1,'x'),(1.5,'x'),(.5,'x')]);dM2=cat([(1,'X')],p,[(1,'X'),(1,'x'),(1.5,'x'),(.5,'x')])
DUTCH=cat(dP,dA,dB,dC,dM,dA,dB,dC, dA,dM2,dA,dB,dC,dA,[(6,'X')], dB,dB,dB,dB,dA,dM,dA,dB,dC,dM2,[(6,'X')])
# name: (parts played together, quarter notes a minute, bar length)
PIECES={'french_march':([FRENCH],126,4),'french_musketeers':([MUSA+MUSA+MUSB+MUSB,MUSA+MUSA+MUSB2+MUSB2],132,4),
        'french_general':([(GENA+GENA+GENB+GENB)],138,3),'dutch_march':([DUTCH],126,6)}
def check():
    for k,(ps,bpm,bar) in PIECES.items():
        tot=[round(sum(n[0] for n in p),4) for p in ps]
        print(k,[t/bar for t in tot],'bars',round(tot[0]*60/bpm,1),'s')
def play(name,men=4,seed=1):
    parts,bpm,bar=PIECES[name];rng=np.random.default_rng(seed);H=strokes();beat=60/bpm
    N=int((sum(n[0] for n in parts[0])*beat+1.2)*SR);out=np.zeros((N,2))
    # the shared pulse breathes a little; every man then strays from it in his own way
    grid=np.cumsum(rng.normal(0,.0035,4000));grid-=np.linspace(0,grid[-1],4000)
    for m in range(men):
        part=parts[min(m%len(parts),len(parts)-1)] if len(parts)>1 else parts[0]
        deep=DEEP*(1+rng.normal(0,.025));lean=rng.normal(0,.006);pan=.5+.32*((m+.5)/men*2-1);own=rng.permutation(len(H))[:9]
        y=np.zeros(N);t=0.;last=-1;prev=0
        drift=0.
        for (d,k) in part:
            if k!='r':
                drift=.8*drift+rng.normal(0,.0035)
                at=t*beat+.05+grid[int(t*4)%4000]+lean+drift+(rng.normal(0,.0045) if k!='s' else rng.normal(0,.003))
                c=own[rng.integers(len(own))]
                while c==last: c=own[rng.integers(len(own))]
                last=c
                lv={'X':0,'x':-2.8,'s':-8.5}[k]+rng.normal(0,.9)
                h=resample(H[c],deep*(1+rng.normal(0,.004)))*10**(lv/20)
                if k=='s': # light strokes are duller as well as quieter
                    h=S.lfilter([.55],[1,-.45],h)
                i=max(0,int(at*SR))
                if i>prev: y[i:i+4000]*=np.maximum(np.exp(-np.arange(len(y[i:i+4000]))/1300.),.15) # head restruck
                h=h[:max(0,N-i)];y[i:i+len(h)]+=h;prev=i
            t+=d
        out[:,0]+=y*np.cos(pan*np.pi/2);out[:,1]+=y*np.sin(pan*np.pi/2)
    out/=np.abs(out).max();out=np.tanh(out*1.5);return out/np.abs(out).max()*.84
def save(x,f):
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','2','-i','-','-codec:a','libmp3lame','-b:a','80k','-ac','1',f],input=x.astype('<f4').tobytes(),check=True)
if __name__=='__main__':
    check();o=sys.argv[1];os.makedirs(o,exist_ok=True)
    for i,k in enumerate(PIECES): save(play(k,seed=i+3),f'{o}/{k}.mp3')
