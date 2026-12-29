// Pilnuje kompletu przed wyjściem: czego brakuje, gdzie jest za mało ujęć i które zdjęcia są za słabe.
import { listaUjec, POKOJE, ciemnoNaDworze, naDworze } from './ujecia.js';
import { podobne, TO_SAMO } from './wybor.js';
// ile różnych ujęć potrzebuje ogłoszenie; w pozostałych miejscach wystarczy jedno
const POTRZEBA = { salon: 2, aneks: 2, kuchnia: 2, lokal: 2, dzialka: 3 }, SLABE = 58;
const MUSI = { mieszkanie: [['kuchnia', 'aneks'], ['lazienka'], ['salon', 'aneks', 'sypialnia']], dom: [['kuchnia', 'aneks'], ['lazienka'], ['elewacja']], dzialka: [], lokal: [] };
const powod = (z) => { const c = z.ocena?.czesci || {}, [k, v] = Object.entries(c).sort((a, b) => a[1] - b[1])[0] || ['', 100]; return v > 60 ? 'jest słabe' : { 'Ostrość': 'jest nieostre', 'Światło': 'jest za ciemne', Kompozycja: 'ma słaby kadr', 'Okna i jasne miejsca': 'ma przepalone okna', 'Proste ściany': 'jest krzywe', 'Porządek': 'pokazuje bałagan' }[k] || 'jest słabe'; };
// → [{ id, rodzaj: 'brak' | 'slabe' | 'malo' | 'lista', kp, klucz, pokoj, t }] od najważniejszego
export function braki(s, zdjecia) {
  const w = [], pok = new Map(), pom = new Set(s.pominiete || []);
  for (const x of listaUjec(s)) { if (!pok.has(x.kp)) pok.set(x.kp, { typ: x.typ, pokoj: x.pokoj, u: [] }); pok.get(x.kp).u.push(x); }
  const noc = ciemnoNaDworze();
  for (const [kp, { typ, pokoj, u }] of pok) {
    const z = zdjecia.filter((q) => u.some((x) => x.klucz === q.klucz) && q.stan !== 'blad'), got = z.filter((q) => q.stan === 'gotowe');
    if (!z.length && noc && naDworze(typ)) { w.push({ id: `noc-${kp}`, rodzaj: 'noc', kp, klucz: u[0].klucz, pokoj, t: 'jest ciemno, zrób to zdjęcie za dnia' }); continue; }
    if (!z.length) { w.push({ id: `brak-${kp}`, rodzaj: 'brak', kp, klucz: u[0].klucz, pokoj, t: 'nie ma zdjęcia' }); continue; }
    if (got.length < z.length) continue; // jeszcze się obrabia, więc nie straszymy
    const pkt = (q) => q.mistrz?.ocena ?? q.ocena?.pkt ?? 100, naj = got.reduce((a, b) => (pkt(b) > pkt(a) ? b : a));
    if (pkt(naj) < SLABE) { w.push({ id: `slabe-${kp}-${naj.id}`, rodzaj: 'slabe', kp, klucz: naj.klucz, pokoj, t: `zdjęcie ${powod(naj)}` }); continue; }
    const rozne = []; for (const q of [...got].sort((a, b) => pkt(b) - pkt(a))) if (pkt(q) >= SLABE && !rozne.some((r) => !q.odcisk || !r.odcisk || podobne(q.odcisk, r.odcisk) >= TO_SAMO)) rozne.push(q);
    const trzeba = typ === 'elewacja' && s.rodzaj === 'dom' ? 2 : POTRZEBA[typ] || 1;
    if (rozne.length < trzeba) w.push({ id: `malo-${kp}-${rozne.length}`, rodzaj: 'malo', kp, klucz: null, pokoj, t: got.length > 1 && rozne.length === 1 ? 'zdjęcia pokazują to samo, zrób jedno z innej strony' : rozne.length === 1 ? 'jest tylko jedno ujęcie, zrób drugie z innej strony' : `są tylko ${rozne.length} ujęcia, zrób jeszcze jedno` });
  }
  for (const typy of MUSI[s.rodzaj] || []) if (!typy.some((t) => s.pokoje[t])) w.push({ id: `lista-${typy[0]}`, rodzaj: 'lista', kp: null, klucz: null, pokoj: POKOJE[typy[0]].nazwa, t: 'nie ma na liście, dodaj, jeśli jest' });
  const K = { brak: 0, slabe: 1, lista: 2, malo: 3, noc: 4 }; return w.filter((x) => !pom.has(x.id)).sort((a, b) => K[a.rodzaj] - K[b.rodzaj]);
}
// jedno, dwa zdania do powiedzenia na głos
export function brakiSlowami(b) {
  if (!b.length) return ''; const n = (r) => b.filter((x) => x.rodzaj === r), l = (a) => a.map((x) => x.pokoj).join(', '), w = [];
  if (n('brak').length) w.push(`Brakuje zdjęć: ${l(n('brak'))}`); for (const x of n('slabe').slice(0, 2)) w.push(`${x.pokoj}: ${x.t}, powtórz je`); for (const x of n('malo').slice(0, 2)) w.push(`${x.pokoj}: ${x.t}`); if (!w.length) for (const x of n('lista')) w.push(`${x.pokoj}: ${x.t}`);
  if (n('noc').length) w.push(`Na dworze jest ciemno, więc za dnia dorób: ${l(n('noc'))}`);
  return `${w.join('. ')}.`;
}
