"""Nagrywa kwestie modelem VoxCPM2 (Apache-2.0) przez llama-server; każde nagranie sprawdza rozpoznawaniem mowy i w razie błędu powtarza."""
import json,base64,urllib.request,io,wave,os,re,sys,difflib,hashlib,time
from ocena import *
K=json.load(open('kwestie.json'));ref=base64.b64encode(open('wzor.wav','rb').read()).decode();os.makedirs('kl',exist_ok=True)
n=lambda t:' '.join(re.findall(r'\w+',t.lower()))
def raz(t,s):
    r=urllib.request.Request('http://127.0.0.1:8099/tts',json.dumps({'input':t,'speaker_ref_b64':ref,'seed':s}).encode(),{'Content-Type':'application/json'});b=urllib.request.urlopen(r,timeout=600).read()
    w=wave.open(io.BytesIO(b));return np.frombuffer(w.readframes(10**9),'<i2')/32768,w.getframerate()
def przytnij(a,sr):
    e=np.convolve(np.abs(a),np.ones(480)/480,'same');k=np.where(e>max(.006,e.max()*.03))[0];return a[max(0,k[0]-int(.02*sr)):k[-1]+int(.06*sr)] if len(k) else a
L=json.load(open('kl/log.json')) if os.path.exists('kl/log.json') else {}
for i,(k,t) in enumerate(K):
    if len(n(t).split())==1:continue # slowka.py
    if k in L and L[k][0]>=.99 or k in L and L[k][2]>=4:continue
    c=re.sub('[„”]','',t).strip();c=c if c[-1] in '.?!,:' else c+'.';c=re.sub('[,:]$','.',c);c=c[0].upper()+c[1:]
    naj=L.get(k,[-1,0,0]);f='kl/'+hashlib.md5(k.encode()).hexdigest()[:12]+'.npy'
    for s in range(naj[2]+1,5):
        try:a,sr=raz(c,s)
        except Exception as e:print('!',k,e,flush=True);sys.exit(1)
        a=przytnij(a,sr);d=len(a)/sr;h=slowa(a,sr);p=difflib.SequenceMatcher(None,n(c),h).ratio();z=len(n(c));tempo=z/max(d,.1);zle=(tempo<5 and d>1.2) or tempo>26;p=p-(.5 if zle else 0)
        if p>naj[0]:np.save(f,(a*32767).astype('int16'));naj=[round(p,3),h,s,round(d,2),f]
        naj[2]=s
        if naj[0]>=.99:break
    L[k]=naj;json.dump(L,open('kl/log.json','w'),ensure_ascii=False)
    if i%20==0:print(i,k,naj,time.strftime('%H:%M'),flush=True)
print('KONIEC')
