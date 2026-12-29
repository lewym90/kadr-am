// Wypisuje wszystkie kwestie, które może powiedzieć asystent. Każda dostaje własne nagranie; dłuższe zdania aplikacja składa z kawałków.
import fs from 'fs';
globalThis.document = { createElement: () => ({ getContext: () => null }) };
const { POKOJE } = await import('../../js/ujecia.js'), { RZECZY, POZA } = await import('../../js/rzeczy.js');
const src = (p) => fs.readFileSync(new URL(`../../js/${p}`, import.meta.url), 'utf8'), W = new Map(), czysc = (t) => t.replace(/\\'/g, "'").replace(/^[←→↑↓⇧⇩↻↺] /, '').trim();
const kl = (t) => (t.toLowerCase().match(/[\p{L}\d]+/gu) || []).join(' '), daj = (t) => { t = czysc(t); const k = kl(t); if (k && !W.has(k)) W.set(k, t); };
// pojedyncze zdania z kodu: wszystko w apostrofach, co wygląda jak polskie zdanie
for (const p of ['app.js', 'analiza.js', 'rzeczy.js', 'komplet.js', 'ujecia.js']) for (const m of src(p).matchAll(/'((?:[^'\\\n]|\\.){3,400})'/g)) {
  const t = m[1]; if (/[<>{}$=;#/\\_]|^\w+-|\.js|^[a-zżźćńółęąś]+$|dotknij złot|^\d/i.test(t.replace(/„[^”]*”/g, '')) || !/[A-ZŻŹĆŃÓŁĘĄŚ↑↓←→⇧⇩↻↺]/.test(t[0]) || !/ /.test(t)) continue;
  for (const z of t.match(/[^.?!]+(?:”?[.?!]+”?|$)/g) || []) daj(z);
}
for (const P of Object.values(POKOJE)) daj(`${P.nazwa}.`);
for (const l of [RZECZY, POZA]) for (const r of l) daj(`${r[2]},`);
for (const t of ['ręcznik z grzejnika,', 'ściereczkę z grzejnika,', 'ściereczkę,', 'ręcznik,', 'naczynia,', 'kosmetyki,', 'butelki,', 'papierowy ręcznik,', 'i inne drobiazgi.', 'i', 'Zabierz', 'Schowaj', 'Teraz:', 'Powtarzamy:', 'Kolejne zdjęcie:', 'Brakuje zdjęć:', 'na sto.', 'tego miejsca nie ma na liście.',
  'Usunąć ostatnie zdjęcie?', 'Usunąć ostatnie zdjęcie,', 'Powiedz „tak” albo „nie”.', 'Na dworze jest ciemno, więc za dnia dorób:', 'Zamykam aparat.', 'Zamykam aparat, ale jeszcze nie wychodź.', 'To już wszystkie miejsca z listy.', 'To ostatnie zdjęcie wyszło słabo.', 'Powiedz „jeszcze raz”, żeby je powtórzyć.',
  'Najlepsze ujęcie.', 'Drugie ujęcie.', 'Trzecie ujęcie.', 'Dodatkowe zdjęcie.', 'Dobrze,', 'sekunda.', 'sekundy.', 'sekund.', 'trzy sekundy.', 'pięć sekund.', 'dziesięć sekund.', 'Ustaw kadr i powiedz „zrób zdjęcie”.', 'Kadr jest dobry. Powiedz „zrób zdjęcie”.', 'Powiedz „zaczynaj”, a włączę podgląd.',
  'Powiedz „zaczynaj” i powoli obracaj telefon, a znajdę najlepszy kadr.', 'Jeśli wolisz sam, powiedz „włącz podgląd”.', 'Wróć tam, skąd pokazywałeś to miejsce.', 'Potem powiedz „zaczynaj”.', 'Na dworze jest ciemno, więc to zdjęcie zrób za dnia.', 'Powiedz „dalej”, żeby je pominąć.', 'Możesz coś dodać.', 'tam było lepiej.',
  'nie ma zdjęcia.', 'nie ma na liście, dodaj, jeśli jest.', 'zdjęcia pokazują to samo, zrób jedno z innej strony.', 'jest tylko jedno ujęcie, zrób drugie z innej strony.', 'są tylko dwa ujęcia, zrób jeszcze jedno.', 'jest ciemno, zrób to zdjęcie za dnia.', 'powtórz je.', 'Dobry kadr, rób zdjęcie.', 'Nie widzę nic, co by przeszkadzało.', 'Słucham.', 'Powiedz „Hej Kadr”, a potem, co mam zrobić.', 'Powiedz „Hej Kadr”, a potem mów swoimi słowami.', 'Patrzę.', 'Czekam.', 'Usunięte.', 'Mów swoimi słowami, na przykład „zrób zdjęcie”.', 'Słaby kadr, zmień miejsce.', 'Kadr jest słaby.']) daj(t);
for (const t of ['jest słabe', 'jest nieostre', 'jest za ciemne', 'ma słaby kadr', 'ma przepalone okna', 'jest krzywe', 'pokazuje bałagan']) daj(`zdjęcie ${t}, powtórz je.`);
for (const r of ['prawo', 'lewo']) { for (const j of ['mocno ', 'lekko ', '']) daj(`Obróć się ${j}w ${r}.`); daj(`Obróć się trochę w ${r}.`); }
for (const n of ['samochód', 'motocykl']) daj(`Poczekaj, aż ${n} odjedzie, albo stań tak, żeby go nie było widać.`);
const J = ['zero', 'jeden', 'dwa', 'trzy', 'cztery', 'pięć', 'sześć', 'siedem', 'osiem', 'dziewięć', 'dziesięć', 'jedenaście', 'dwanaście', 'trzynaście', 'czternaście', 'piętnaście', 'szesnaście', 'siedemnaście', 'osiemnaście', 'dziewiętnaście'], D = ['', '', 'dwadzieścia', 'trzydzieści', 'czterdzieści', 'pięćdziesiąt', 'sześćdziesiąt', 'siedemdziesiąt', 'osiemdziesiąt', 'dziewięćdziesiąt'];
const licz = (n) => (n === 100 ? 'sto' : n < 20 ? J[n] : [D[n / 10 | 0], n % 10 ? J[n % 10] : ''].filter(Boolean).join(' '));
for (let n = 0; n <= 100; n++) W.set(String(n), `${licz(n)}`), W.set(`${n} na 100`, `${licz(n)} na sto.`); W.set('dwie', 'dwie'); for (let n = 2; n <= 10; n++) for (const s of ['sekundy', 'sekund']) if ((s === 'sekundy') === (n < 5)) W.set(`${n === 2 ? 'dwie' : J[n]} ${s}`, `${n === 2 ? 'dwie' : J[n]} ${s}.`);
fs.writeFileSync(process.argv[2], JSON.stringify([...W], null, 0)); console.log(W.size);
