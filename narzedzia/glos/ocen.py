import json,sys,os,pickle,numpy as np,vosk
from scipy.signal import resample_poly,fftconvolve
vosk.SetLogLevel(-1)
POL=json.load(open('polecenia.json'))
ROZ=["dzień dobry, proszę wejść dalej, tu mamy salon z oknami na południe","a ile kosztuje czynsz w tym mieszkaniu, bo sąsiad mówił, że sporo","myślę, że zdjęcie wyszło całkiem dobrze, ale zobaczymy później","kuchnia była remontowana w zeszłym roku, blaty są nowe","proszę nie stawiać tu kawy, bo potem widać to na każdym zdjęciu","dalej jest sypialnia i mała garderoba, a za nią balkon","no i wtedy powiedziałem mu, że to koniec rozmowy","zaraz skończymy, jeszcze tylko łazienka i korytarz","czy może pani przesunąć ten kosz, bo wchodzi mi w kadr","to jest szeroki temat, porozmawiamy o tym jutro przy umowie","cisza tu jest wieczorem, naprawdę spokojna okolica","mów mi po prostu Michał, będzie prościej","dobra, to ja teraz przestawię statyw i zobaczymy","halo, tak, jestem u klienta, oddzwonię za godzinę","jak skończę robić zdjęcia, to pojedziemy do biura","tramwaj jeździ co pięć minut, a do centrum jest dziesięć minut","muszę jeszcze raz sprawdzić księgę wieczystą","wystarczy podpisać na ostatniej stronie i gotowe","proszę poczekać na mnie na dole","światło jest dziś słabe, ale damy radę"]
def tts():
    if os.path.exists('tts.pkl'):
        D=pickle.load(open('tts.pkl','rb'))
        if all((n,q) in D for n in('gosia','darkman','mc_speech') for q in list(POL)+ROZ):return D
    from piper import PiperVoice;from piper.config import SynthesisConfig;D={}
    for n in('gosia','darkman','mc_speech'):
        v=PiperVoice.load(f'gl/pl_PL-{n}-medium.onnx')
        for i,q in enumerate(list(POL)+ROZ):
            a=np.concatenate([c.audio_int16_array for c in v.synthesize(q+'.',SynthesisConfig(length_scale=[.85,1.0,1.15][i%3]))]).astype(float);D[n,q]=resample_poly(a,16000,v.config.sample_rate)
    pickle.dump(D,open('tts.pkl','wb'));return D
R=np.random.default_rng(4)
def poglos(rt): # pusty pokój
    n=int(16000*rt);h=R.normal(size=n)*np.exp(-6.9*np.arange(n)/n);h[:int(.004*16000)]=0;h*=.55/np.sqrt((h**2).sum());h[0]=1;return h
def scena(a,rt,snr,vol=2500):
    if rt:a=fftconvolve(a,poglos(rt))
    a=a/np.sqrt(np.mean(a**2))*vol;x=np.concatenate([np.zeros(9600),a,np.zeros(16000)]);w=R.normal(size=len(x));f=np.fft.rfft(w);f/=np.maximum(np.fft.rfftfreq(len(x),1/16000),80)**.6;w=np.fft.irfft(f,len(x));w*=vol*10**(-snr/20)/w.std();return np.clip(x+w,-32768,32767).astype('int16')
def slysz(m,x,gr=None):
    r=vosk.KaldiRecognizer(m,16000,gr) if gr else vosk.KaldiRecognizer(m,16000);r.SetWords(True);o=[]
    for i in range(0,len(x),2048):
        if r.AcceptWaveform(x[i:i+2048].tobytes()):o.append(json.loads(r.Result()))
    o.append(json.loads(r.FinalResult()));return [(q['text'],min((w['conf'] for w in q.get('result',[])),default=0)) for q in o if q.get('text')]
PRE=('kadr','dobra','no','okej','to','proszę')
def pol(t):
    w=t.split()
    while w and w[0] in PRE:w=w[1:]
    return POL.get(' '.join(w))
if __name__=='__main__':
    D=tts();m=vosk.Model(sys.argv[1]);gr=json.dumps(list(POL)+['[unk]'],ensure_ascii=False) if len(sys.argv)>2 else None
    for rt,snr in((.6,20),(1.0,8)):
        ok=zle=0;L=[]
        for n in('gosia','darkman','mc_speech'):
            for q,k in POL.items():
                o=[pol(t) for t,c in slysz(m,scena(D[n,q],rt,snr),gr) if c>=.6 and pol(t)]
                if o==[k]:ok+=1
                elif o:zle+=1;L.append((q,o))
        fa=[]
        for n in('gosia','darkman','mc_speech'):
            for q in ROZ:fa+=[(t,round(c,2),q[:40]) for t,c in slysz(m,scena(D[n,q],rt,snr),gr) if pol(t) and c>=.6]
        N=3*len(POL);print(f'pogłos {rt}s szum {snr}dB: dobrze {ok}/{N} ({ok/N:.0%}), źle zrozumiane {zle}, bez reakcji {N-ok-zle}; fałszywe w rozmowie {len(fa)}/60',L[:6],fa[:8])
