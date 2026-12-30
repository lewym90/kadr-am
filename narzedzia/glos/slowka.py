"""Pojedyncze słowa model nagrywa źle, więc wypowiada je w środku zdania, a stąd są wycinane po czasach słów z rozpoznawania mowy."""
import vosk,json,re,hashlib,sys,os,time,numpy as np
from scipy.signal import resample_poly
exec(open('nagraj_vox.py').read().split('L=json.load')[0])
from ocena import M
def czasy(a,sr):
    x=resample_poly(a,16000,sr);x=np.concatenate([np.zeros(4000),x*.7/np.abs(x).max(),np.zeros(8000)]);r=vosk.KaldiRecognizer(M,16000);r.SetWords(True);r.AcceptWaveform((x*32000).astype('<i2').tobytes());return [(w['word'],w['start']-.25,w['end']-.25) for w in json.loads(r.FinalResult()).get('result',[])]
def cicho(a,sr,t0,t1):
    e=np.convolve(a*a,np.ones(480)/480,'same');i,j=int(max(0,t0)*sr),int(t1*sr);j=min(len(a),max(j,i+10));return i+int(np.argmin(e[i:j]))
def zrob(k,t,od=1):
    c=re.sub('[„”]','',t).strip().rstrip('.,:!');liczba=re.fullmatch(r'\d+|dwie',k)
    for s in range(od,od+8):
        if liczba:N=[('Uwaga, ',', zaczynamy.'),('Zostało, ',', jeszcze chwila.')]
        elif t.endswith(','):N=[('Zabierz miskę, ',', a potem zrób zdjęcie.'),('Zabierz stąd ',', a potem zrób zdjęcie.')]
        else:N=[('Dobrze. ',', a potem zrób zdjęcie.'),('',', a potem zrób zdjęcie.')]
        p,q=N[(s-1)%2];x=c[0].upper()+c[1:] if (not p or p.endswith('. ')) else c[0].lower()+c[1:]
        a,sr=raz(p+x+q,s);w=czasy(a,sr);cel=n(c).split();P=n(p).split();ok=[v[0] for v in w[len(P):len(P)+len(cel)]]
        print(k,'|',' '.join(v[0] for v in w),flush=True)
        if ok!=cel or [v[0] for v in w[len(P)+len(cel):]]!=n(q).split():continue
        i,j=len(P),len(P)+len(cel);A=cicho(a,sr,(w[i-1][2]-.03) if i else 0,w[i][1]+.03) if i else 0;B=cicho(a,sr,w[j-1][2]-.03,w[j][1]+.05)
        return przytnij(a[A:B],sr),sr,s
    return None
if __name__=='__main__':
    L=json.load(open('kl/log.json'));S=json.load(open('kl/slowka.json')) if os.path.exists('kl/slowka.json') else {}
    for k,t in K:
        if k in S or not(len(n(t).split())==1 or (k in L and L[k][0]<.95)):continue
        r=zrob(k,t)
        if not r:S[k]=None;print('NIE',k)
        else:
            f='kl/s'+hashlib.md5(k.encode()).hexdigest()[:12]+'.npy';np.save(f,(r[0]*32767).astype('int16'));S[k]=[f,round(len(r[0])/r[1],2),r[2]]
        json.dump(S,open('kl/slowka.json','w'),ensure_ascii=False)
    print('KONIEC SLOWEK',len(S),[k for k in S if not S[k]])
