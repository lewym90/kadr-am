"""Składa mały model poleceń dla Kadr AM: z vosk-model-small-pl-0.22 zostaje model dźwięku, a zamiast słownika całego języka jest gotowy graf samych poleceń."""
TEKSTY='/home/claude/test/rozumie[2345].txt'
import kaldifst as kf,glob,sys,os,shutil,math,re,struct
S='mod/vosk-model-small-pl-0.22';OUT=sys.argv[1] if len(sys.argv)>1 else 'kadr-pl';UNK=float(sys.argv[2]) if len(sys.argv)>2 else 3.0;SK=float(os.environ.get('SK','.6'));ILE=int(sys.argv[3]) if len(sys.argv)>3 else 3000
POK={'salon':'salon;salonu','aneks':'aneks;aneks kuchenny;aneksu','kuchnia':'kuchnia;kuchni;kuchnię','sypialnia':'sypialnia;sypialni;sypialnię','dzieciecy':'pokój dziecka;pokoju dziecka','gabinet':'gabinet;gabinetu','lazienka':'łazienka;łazienki;łazienkę','wc':'toaleta;toalety;toaletę','przedpokoj':'przedpokój;przedpokoju;korytarz;korytarza','garderoba':'garderoba;garderoby;garderobę','balkon':'balkon;balkonu;taras;tarasu','widok':'widok z okna','elewacja':'budynek;budynku;elewacja;elewacji','ogrod':'ogród;ogrodu','dzialka':'działka;działki;działkę','lokal':'lokal;lokalu','klatka':'klatka schodowa;klatki schodowej','garaz':'garaż;garażu'}
P={}
for l in open('polecenia.txt'):
    k,z=[x.strip() for x in l.split('|')]
    for q in z.split(';'): P[q]=k
for k,z in POK.items():
    f=z.split(';')
    for q in f:
        dop=q!=f[0] and q[-1] in 'uiy'
        for pre in(('idź do ','przejdź do ','idziemy do ') if dop else ('teraz ',)): P[pre+q]='pokoj:'+k
def bezdis(V,D):
    N=kf.StdVectorFst()
    for q in range(V.num_states):N.add_state()
    N.start=V.start
    for q in range(V.num_states):
        f=V.final(q);f=float(getattr(f,'value',f))
        if f!=float('inf'):N.set_final(q,f)
        for r in kf.ArcIterator(V,q):N.add_arc(q,kf.StdArc(0 if r.ilabel in D else r.ilabel,0 if r.olabel==244434 else r.olabel,r.weight,r.nextstate))
    return N
def tylko(V,ok): # bez słów spoza poleceń; zostają też symbole pomocnicze gramatyki
    N=kf.StdVectorFst()
    for q in range(V.num_states):N.add_state()
    N.start=V.start
    for q in range(V.num_states):
        f=V.final(q);f=float(getattr(f,'value',f))
        if f!=float('inf'):N.set_final(q,f)
        for r in kf.ArcIterator(V,q):
            if r.olabel==0 or r.olabel in ok:N.add_arc(q,kf.StdArc(r.ilabel,r.olabel,r.weight,r.nextstate))
    kf.connect(N);return N
def main():
    g0=kf.StdFst.read(S+'/graph/Gr.fst') if hasattr(kf.StdFst,'read') else None
    sym=g0.output_symbols; zna=lambda w:sym.find(w)
    brak={w for q in P for w in q.split() if zna(w)<0}
    if brak: print('model nie zna:',sorted(brak))
    zw={q:k for q,k in P.items() if not brak&set(q.split())}
    G=kf.StdVectorFst();s=G.add_state();G.start=s;e=G.add_state();G.set_final(e,0.0);A=lambda a,i,w,b:G.add_arc(a,kf.StdArc(i,i,w,b))
    unk=zna('[unk]');slowa={}
    pre=[w for w in('kadr','dobra','no','okej','to','proszę') if zna(w)>=0]
    # język poleceń: z jakim słowem najczęściej łączy się dane słowo (trójki → dwójki → tło)
    from zdania import zdania,trzony,ZAM;from collections import Counter,defaultdict
    WZ=[q.strip().lower().replace(',','') for f in glob.glob(TEKSTY) for l in open(f) if '|' in l and not l.startswith('NIC') for q in l.split('|')[1].split(';')]
    Z=[('<s> '+q).split()+['</s>'] for q in zdania()+[x for x in WZ for _ in range(6)]+[q for q in zw for _ in range(30)]];Z+=[[y for w in q for y in ZAM.get(w,w).split()] for q in Z if set(ZAM)&set(q)];nz={w for q in Z for w in q[1:-1] if zna(w)<0};print('model nie zna:',sorted(nz));Z=[q for q in Z if not nz&set(q)]
    B=defaultdict(Counter);PMIN=int(os.environ.get('PMIN','20'));TRI=int(os.environ.get('TRI','1'))
    for q in Z:
        for i in range(1,len(q)):
            B[q[i-1],][q[i]]+=1
            if TRI and i>1:B[q[i-2],q[i-1]][q[i]]+=1
    B={h:c for h,c in B.items() if len(h)==1 or (sum(c.values())>=PMIN and h[0]!='')};print('historie',len(B));COF=244434;stan={('<s>',):s}
    for h in B:
        if h not in stan:stan[h]=G.add_state()
    u=G.add_state()
    for h,c in B.items():
        t=sum(c.values());d=len(c);luz=max(.02,min(.4,d/(t+d)))
        for w,k in c.items():
            koszt=-math.log(k/t*(1-luz))*SK
            if w=='</s>':G.set_final(stan[h],koszt);continue
            slowa[w]=zna(w);n=h[-1:]+(w,) if h!=('<s>',) else ('<s>',w);A(stan[h],zna(w),koszt,stan[n if n in stan else (w,)])
        if len(h)==2:A(stan[h],COF,-math.log(luz)*SK,stan[h[1:]])
        elif h!=('<s>',):A(stan[h],COF,-math.log(luz)*SK+1.5,u)
    A(s,unk,UNK,u);A(u,unk,UNK*.5,u);G.set_final(u,0.0);slowa['[unk]']=unk
    # słowa, które rozumie aplikacja (bez polskich znaków → wszystkie formy ze słownika modelu)
    import json as _j,unicodedata as _u
    bez=lambda t:_u.normalize('NFD',t.lower().replace('ł','l')).encode('ascii','ignore').decode()
    R=set(_j.load(open('slowa.json')));from wordfreq import word_frequency as _wf
    sl=[l.rsplit(' ',1)[0] for l in open('wszystkie.txt').read().split('\n') if l] if os.path.exists('wszystkie.txt') else []
    MOJE=[w for w in sl if bez(w) in R and (_wf(w,'pl')>2e-8 or w==bez(w))]
    # tło: zwykłe polskie słowa, żeby rozmowa nie była na siłę wciskana w polecenia
    from wordfreq import top_n_list,word_frequency
    tl=[w for w in top_n_list('pl',ILE*2) if zna(w)>=0 and w.isalpha()][:ILE]
    print('słowa poleceń',len(MOJE));LATWE=set(MOJE)
    for w in dict.fromkeys(tl+MOJE+list(slowa)):
        if w=='[unk]':continue
        if w in tl and w in slowa and slowa.get('*'+w):continue
        slowa.setdefault(w,zna(w));k=UNK+(.35*-math.log(max(word_frequency(w,'pl'),1e-7)) if w not in LATWE else 1.6+.12*-math.log(max(word_frequency(w,'pl'),1e-6)))
        A(s,zna(w),k,u);A(u,zna(w),k*.8,u)
    kf.arcsort(G,sort_type='ilabel')
    H=kf.StdVectorFst.read(S+'/graph/HCLr.fst');dis=[int(x) for x in open(S+'/graph/disambig_tid.int').read().split()]
    H=tylko(H,set(slowa.values())|{COF});print('leksykon',H.num_states);kf.arcsort(H,sort_type='olabel');HG=kf.compose(H,G)
    kf.connect(HG);D=set(dis)
    HG=bezdis(HG,D);print('stany',HG.num_states)
    shutil.rmtree(OUT,ignore_errors=True)
    for d in('am','conf','ivector'):shutil.copytree(f'{S}/{d}',f'{OUT}/{d}')
    os.makedirs(OUT+'/graph/phones');shutil.copy(S+'/graph/phones/word_boundary.int',OUT+'/graph/phones/')
    HG.write(OUT+'/graph/HCLG.fst')
    n=max(slowa.values());open(OUT+'/graph/words.txt','w').write('<eps> 0\n'+''.join(f'{w} {i}\n' for w,i in sorted(slowa.items(),key=lambda x:x[1])))
    import json;json.dump(zw,open('polecenia.json','w'),ensure_ascii=False,indent=0);print(len(tl),'słów tła',len(zw),'zwrotów',[ (f,os.path.getsize(OUT+'/graph/'+f)) for f in os.listdir(OUT+'/graph') if f!='phones'])
if __name__=='__main__':main()
