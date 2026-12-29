"""Nagrywa kwestie asystenta: jeden plik mowa.bin z klipami MP3 i mowa.json z ich położeniem."""
import json,sys,subprocess,numpy as np,re
from piper import PiperVoice;from piper.config import SynthesisConfig
def lufs(a):return np.sqrt(np.mean(a[np.abs(a)>.02]**2)) if (np.abs(a)>.02).any() else .1
def glos(v,t,l=1.0):
    t=t.strip();t=t if t[-1] in '.?!,:' else t+'.'
    a=np.concatenate([c.audio_int16_array for c in v.synthesize(re.sub('[„”]','',t),SynthesisConfig(length_scale=l))]).astype(float)/32768
    k=np.where(np.abs(a)>.012)[0];a=a[max(0,k[0]-300):k[-1]+900];a=a*(.16/lufs(a));a=np.tanh(a*1.15)*.93;n=200;a[:n]*=np.linspace(0,1,n);a[-n:]*=np.linspace(1,0,n);return a
if __name__=='__main__':
    K=json.load(open(sys.argv[1]));v=PiperVoice.load(sys.argv[2]);sr=v.config.sample_rate;B=b'';I={};s=0
    for k,t in K:
        a=glos(v,t);s+=len(a)/sr;p=subprocess.run(['ffmpeg','-v','error','-f','s16le','-ar',str(sr),'-ac','1','-i','-','-b:a','48k','-f','mp3','-write_xing','0','-id3v2_version','0','-'],input=(a*32767).astype('int16').tobytes(),capture_output=True).stdout
        I[k]=[len(B),len(p)];B+=p
    open(sys.argv[3]+'/mowa.bin','wb').write(B);json.dump(I,open(sys.argv[3]+'/mowa.json','w'),ensure_ascii=False,separators=(',',':'));print(len(I),'kwestii',round(s),'s',len(B)//1000,'kB')
