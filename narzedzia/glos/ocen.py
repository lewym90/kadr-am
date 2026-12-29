import json,sys,os,pickle,subprocess,numpy as np,vosk
from ocen import scena,slysz
import ocen
from scipy.signal import resample_poly
L=[(k.strip(),q.strip()) for l in open(sys.argv[2] if len(sys.argv)>2 else 'rozumie.txt') if '|' in l for k,t in [l.strip().split('|',1)] for q in t.split(';')]
def tts():
    f='tts2.pkl';D=pickle.load(open(f,'rb')) if os.path.exists(f) else {}
    from piper import PiperVoice;from piper.config import SynthesisConfig
    for vi,n in enumerate(('gosia','darkman','mc_speech')):
        T=[(i,q) for i,(k,q) in enumerate(L) if (len(sys.argv)>2 or i%3==vi or k=='NIC') and (n,q) not in D]
        if not T:continue
        v=PiperVoice.load(f'gl/pl_PL-{n}-medium.onnx')
        for i,q in T:
            a=np.concatenate([c.audio_int16_array for c in v.synthesize(q+'.',SynthesisConfig(length_scale=[.85,1.0,1.15][(i//3)%3]))]).astype(float);D[n,q]=resample_poly(a,16000,v.config.sample_rate)
    pickle.dump(D,open(f,'wb'));return D
D=tts();m=vosk.Model(sys.argv[1]);K=dict((q,k) for k,q in L);W=[]
for rt,snr in((.6,20),(1.0,8)):
    ocen.R=np.random.default_rng(4)
    for (n,q),a in D.items():
        if q not in K:continue
        W.append([rt,K[q],q,slysz(m,scena(a,rt,snr))])
json.dump(W,open('/tmp/w2.json','w'),ensure_ascii=False)
print(subprocess.run(['node','--input-type=module','-e','''
import {rozumie} from '/home/claude/kadr/js/rozumie.js';import fs from 'fs';const W=JSON.parse(fs.readFileSync('/tmp/w2.json'));
for(const rt of [.6,1]){let n=0,ok=0,zle=0,nic=0,f=0,B=[];for(const [r,k,q,s] of W){if(r!==rt)continue;const o=s.filter(x=>x[1]>=Number(process.env.PROG||.45)).map(x=>rozumie(x[0])).filter(Boolean).map(o=>o.co==='za'?'za'+o.arg:o.co==='pokoj'?'pokoj:'+o.arg:o.co);
if(k==='NIC'){nic++;if(o.length){f++;B.push('FAŁSZ '+q.slice(0,50)+' → '+o+' '+JSON.stringify(s))}}else{n++;if(o.length===1&&o[0]===k)ok++;else if(o.length){zle++;B.push(q+' → '+o+' '+JSON.stringify(s.map(x=>x[0])))}else B.push(q+' ∅ '+JSON.stringify(s))}}
console.log('pogłos',rt,'dobrze',ok+'/'+n,(ok/n*100).toFixed(0)+'%','źle',zle,'| fałszywe',f+'/'+nic);console.log(B.slice(0,Number(process.env.ILE||22)).join('\\n'))}
''' ],capture_output=True,text=True).stdout)
