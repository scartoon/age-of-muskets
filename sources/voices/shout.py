import json,sys,numpy as np,pyworld as pw,soundfile as sf
from scipy.signal import butter,sosfilt
from piper_tts import PiperVoice,SynthesisConfig
M='/tmp/tts/models/'
V=set('aeiouyæøœɐɑɒɔəɛɜɪʊʌʏɵɶ')
def shout(x,fs,al,target,rng,hold=1.6):
    x=x.astype(float);f0,t=pw.harvest(x,fs,f0_floor=60,f0_ceil=400);sp=pw.cheaptrick(x,f0,t,fs);ap=pw.d4c(x,f0,t,fs)
    n=len(f0);rate=np.ones(n)
    # lengthen vowels, most of all the last one
    # hold the last vowel: voiced, periodic, loud frames near the end
    en=10*np.log10(sp.sum(1)+1e-12);per=ap[:,:int(ap.shape[1]*.25)].mean(1)
    ok=(f0>0)&(en>en.max()-14)&(per<.45);j=np.flatnonzero(ok)
    if len(j):
        e=j[-1];b=e
        while b>0 and ok[b-1] and e-b<36: b-=1
        c=(b+e)/2;w=max((e-b)/2,4);rate+=hold*np.exp(-((np.arange(n)-c)/w)**2)
    pos=np.cumsum(rate);m=int(pos[-1]);src=np.interp(np.arange(m),pos,np.arange(n));i0=np.clip(np.round(src).astype(int),0,n-1)
    f=f0[i0];s=sp[i0].copy();a=ap[i0].copy()
    v=f>0;med=np.median(f0[f0>0]);u=np.linspace(0,1,m)
    # keep some melody, lift into shouting register, arc then fall
    arc=1+0.12*np.sin(np.pi*np.clip(u*1.15,0,1))-0.18*np.clip((u-.8)/.2,0,1)
    w=np.convolve(rng.standard_normal(m),np.ones(3)/3,'same')
    f=np.where(v,target*(np.maximum(f,1)/med)**0.7*arc*(1+0.012*w),0)
    k=s.shape[1];hz=np.linspace(0,fs/2,k)
    # formants up below 1.5k (open jaw), flatter tilt
    warp=np.where(hz<1500,hz/1.14,hz-(1500-1500/1.14)*np.clip((3500-hz)/2000,0,1))
    s=np.array([np.exp(np.interp(warp,hz,np.log(r+1e-16))) for r in s])
    tilt=np.interp(hz,[0,250,900,1500,3500,5500,fs/2],[-14,-8,2,7,9,3,-4]);s*=10**(tilt/10)
    a=np.clip(a+0.06*np.interp(hz,[0,1000,4000],[0,.6,1]),0,1)
    y=pw.synthesize(f,np.ascontiguousarray(s),np.ascontiguousarray(a),fs)
    # rasp: subharmonic-ish amplitude modulation
    ph=np.cumsum(np.interp(np.arange(len(y)),np.arange(m)*fs/200,f))/fs*np.pi
    y*=1+0.18*np.cos(ph)
    y/=np.abs(y).max()+1e-9
    e=np.sqrt(sosfilt(butter(1,12,fs=fs,output='sos'),y**2).clip(1e-6));y*=(e/e.max())**-0.35
    y=np.tanh(2.2*y/np.abs(y).max())
    y=sosfilt(butter(2,180,'high',fs=fs,output='sos'),y)
    return .89*y/np.abs(y).max()
def field(y,fs):
    out=np.concatenate([y,np.zeros(int(.7*fs))]);r=np.random.default_rng(1)
    L=int(.6*fs);ir=np.zeros(L);ir[0]=1
    for d,g in((.021,.22),(.083,.10),(.19,.07),(.31,.045)): ir[int(d*fs)]+=g
    ir+=r.standard_normal(L)*np.exp(-np.arange(L)/(.13*fs))*.006
    z=np.convolve(out,ir)[:len(out)];z=sosfilt(butter(1,5500,fs=fs,output='sos'),z);return .89*z/np.abs(z).max()
if __name__=='__main__':
    J=json.load(open('lines.json'));tg={'fr':285,'nl':265,'nl2':290,'de':275}
    for lang in (sys.argv[1:] or J):
        c=J[lang];vc=PiperVoice.load(f"{M}{c['voice']}/{c['voice']}.onnx",include_alignments=False);rng=np.random.default_rng(7)
        for k,txt in c['lines'].items():
            ch=list(vc.synthesize(txt,SynthesisConfig(speaker_id=c['speaker'],length_scale=c.get('len',1.1))))
            x=np.concatenate([q.audio_float_array for q in ch]);fs=ch[0].sample_rate
            al=[];T=0;sil=int(.06*ch[0].sample_rate)
            for q in ch:
                for p in []: 
                    d=p.num_samples/fs;al.append((p.phoneme,T,T+d));T+=d
            sf.write(f'../out/{lang}_{k}_plain.wav',x,fs)
            y=shout(x,fs,al,tg[lang],rng);sf.write(f'../out/{lang}_{k}_shout.wav',y,fs);sf.write(f'../out/{lang}_{k}_field.wav',field(y,fs),fs)
            print(lang,k,''.join(''.join(p) for q in ch for p in q.phonemes),'align',len(al),round(len(x)/fs,2),round(len(y)/fs,2))
