"""Składa js/wzorce.js: przykłady zdań dla każdego polecenia (z szablonów i ręcznych list). Aplikacja porównuje z nimi zdania, których nie złapały reguły."""
import sys,json,random,zdania as z,collections
K=['zdjecie','za','powtorz','kolejne','dalej','wstecz','pokoj','szeroki','zwykly','ocen','rzeczy','obchod','wystarczy','start','podglad','cicho','mow','powiedz','koniec','pomoc','auto1','auto0','zostalo','stop','usun','gdzie','ustaw','obchod','dlaczego','wysokosc','widac']
D=collections.defaultdict(set)
for k,(w,L) in zip(K,z.R):
    if k in('za','pokoj'):continue
    L=sorted(set(L));random.Random(1).shuffle(L);D[k]|=set(L[:90])
D['usun']-=set('tak/tak usuń/tak skasuj/potwierdzam/dokładnie/jasne/pewnie'.split('/'))
for f in sys.argv[2:]:
    for l in open(f):
        if '|' not in l:continue
        k,t=[q.strip() for q in l.split('|')]
        if k.startswith('za') and k!='zapisz' and k[2:].isdigit() or k.startswith('pokoj'):continue
        D[k]|={q.strip() for q in t.split(';')}
bez=lambda t:__import__('unicodedata').normalize('NFD',t.lower().replace('ł','l')).encode('ascii','ignore').decode()
open(sys.argv[1],'w').write('// Wygenerowane przez narzedzia/glos/wzorce.py — przykłady zdań dla poleceń. NIC = zwykła rozmowa.\nexport const WZORCE = '+json.dumps({k:sorted({bez(q) for q in v if q}) for k,v in D.items()},separators=(',',':'))+';\n')
print({k:len(v) for k,v in D.items()})
