"""Składa nagrania w mowa.bin (klipy MP3) i mowa.json (ich położenie). Kolejność: nagraj_vox.py, slowka.py, rowno.py, zloz.py kwestie.json katalog_glos"""
import json,sys,subprocess,numpy as np
from ton import f0
C=208;K=json.load(open(sys.argv[1]));L=json.load(open('kl/log.json'));S=json.load(open('kl/slowka.json'));R=json.load(open('kl/rowno.json'));SR=48000;B=b'';I={};s=0
def ff(a,*o):return subprocess.run(['ffmpeg','-v','error','-f','s16le','-ar',str(SR),'-ac','1','-i','-',*o,'-'],input=(a*32767).astype('<i2').tobytes(),capture_output=True,check=True).stdout
for k,t in K:
    a=np.load(R.get(k) or (S.get(k) or [None])[0] or L[k][4]).astype(float)/32768;f=f0(a,SR);r=np.clip((C/f)**.65,.87,1.15) if f else 1
    if abs(r-1)>.02:a=np.frombuffer(ff(np.concatenate([a,np.zeros(4800)]),'-af',f'rubberband=pitch={r:.4f}:formant=preserved:pitchq=quality','-f','s16le'),'<i2')/32768;z=np.where(np.abs(a)>.008)[0];a=a[max(0,z[0]-400):z[-1]+1500]
    g=np.abs(a);l=np.sqrt(np.mean(a[g>.02]**2)) if (g>.02).any() else .1
    a=np.tanh(a*(.16/l)*1.15)*.93;n=400;a[:n]*=np.linspace(0,1,n);a[-n:]*=np.linspace(1,0,n);s+=len(a)/SR
    p=ff(a,'-ar','24000','-b:a','48k','-f','mp3','-write_xing','0','-id3v2_version','0');I[k]=[len(B),len(p)];B+=p
open(sys.argv[2]+'/mowa.bin','wb').write(B);json.dump(I,open(sys.argv[2]+'/mowa.json','w'),ensure_ascii=False,separators=(',',':'));print(len(I),'kwestii',round(s),'s',len(B)//1000,'kB')
