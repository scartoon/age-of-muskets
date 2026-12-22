# what is in each stretch of a recording: AudioSet tags, loudness, brightness
import sys,json,numpy as np,subprocess,onnxruntime as ort,kaldi_native_fbank as knf,os
M='/home/user/w/model/'; L=json.load(open(M+'config.json'))['id2label']
o=ort.SessionOptions(); o.intra_op_num_threads=1; S=ort.InferenceSession(M+'ast.onnx',o); I=S.get_inputs()[0].name
def feat(x):
  op=knf.FbankOptions(); op.frame_opts.samp_freq=16000; op.frame_opts.window_type='hanning'; op.frame_opts.dither=0; op.mel_opts.num_bins=128; op.htk_compat=True; op.use_energy=False
  f=knf.OnlineFbank(op); f.accept_waveform(16000,(x).tolist()); f.input_finished(); a=np.array([f.get_frame(i) for i in range(f.num_frames_ready)],'f4')[:1024]
  a=np.pad(a,((0,1024-len(a)),(0,0))); return (a+4.2677393)/(2*4.5689974)
def tag(x,k=5):
  y=S.run(None,{I:feat(x)[None].astype('f4')})[0][0]; p=1/(1+np.exp(-y)); q=np.argsort(-p)[:k]; return ' '.join(f'{L[str(i)].split(",")[0]}:{p[i]:.2f}' for i in q)
def load(f,sr=16000): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-t','150','-i',f,'-ac','1','-ar',str(sr),'-f','f32le','-'],capture_output=True).stdout,'f4')
if __name__=='__main__':
  W=6
  for f in sys.argv[1:]:
    x=load(f); n=os.path.basename(f); out=[]
    for a in range(0,max(1,len(x)-16000),W*16000):
      s=x[a:a+W*16000]; db=20*np.log10(np.sqrt((s**2).mean())+1e-6)
      out.append(f'{n} {a//16000:4d}s {db:5.0f}dB {tag(s)}')
    print('\n'.join(out),flush=True)
