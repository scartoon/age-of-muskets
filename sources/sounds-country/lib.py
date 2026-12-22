import numpy as np,subprocess
from scipy import signal
SR=44100
def load(p,ch=1):
  x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',p,'-ac',str(ch),'-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout,'f4')
  return x.reshape(-1,ch).copy() if ch>1 else x.copy()
