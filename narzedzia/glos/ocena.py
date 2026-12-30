import vosk,json,re,wave,numpy as np,sys
from scipy.signal import resample_poly
vosk.SetLogLevel(-1);M=vosk.Model('/home/claude/glos/mod/vosk-model-small-pl-0.22')
def slowa(a,sr):
    x=resample_poly(a,16000,sr);x=np.concatenate([np.zeros(4000),x*.7/max(1e-6,np.abs(x).max()),np.zeros(8000)]);r=vosk.KaldiRecognizer(M,16000);r.AcceptWaveform((x*32000).astype('<i2').tobytes());return json.loads(r.FinalResult())['text']
