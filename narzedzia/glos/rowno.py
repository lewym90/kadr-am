"""Nagrania, których wysokość głosu odbiega od wzoru o ponad 18%, powtarza i zostawia najbliższe."""
import slowka as S,json,difflib,numpy as np,re,os
from ton import f0
from ocena import slowa
C=208;L=json.load(open('kl/log.json'));W=json.load(open('kl/slowka.json'));P=json.load(open('kl/ton.json'));R=json.load(open('kl/rowno.json')) if os.path.exists('kl/rowno.json') else {}
zle=lambda f:abs(np.log(f/C)) if f else 9
for k,t in S.K:
    if k in R or (k in P and zle(P[k])<.166):continue
    naj=[zle(P.get(k,0)),None]
    if W.get(k):
        od=W[k][2]+1
        for _ in range(4):
            r=S.zrob(k,t,od)
            if not r:break
            od=r[2]+1;z=zle(f0(r[0],r[1]))
            if z<naj[0]:naj=[z,r[0]]
            if z<.12:break
    else:
        c=re.sub('[„”]','',t).strip();c=c if c[-1] in '.?!,:' else c+'.';c=re.sub('[,:]$','.',c);c=c[0].upper()+c[1:]
        for s in range(11,17):
            a,sr=S.raz(c,s);a=S.przytnij(a,sr);z=zle(f0(a,sr))
            if z<naj[0] and difflib.SequenceMatcher(None,S.n(c),slowa(a,sr)).ratio()>=min(.99,L[k][0] if k in L else .99) and 5<len(S.n(c))/(len(a)/sr)<24:
                naj=[z,a]
                if z<.12:break
    if naj[1] is not None:f='kl/r'+S.hashlib.md5(k.encode()).hexdigest()[:12]+'.npy';np.save(f,(naj[1]*32767).astype('int16'));R[k]=f
    else:R[k]=None
    json.dump(R,open('kl/rowno.json','w'),ensure_ascii=False);print('ROWNO',k,round(naj[0],3),bool(R[k]),flush=True)
print('KONIEC ROWNO',len(R))
