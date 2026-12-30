// Co w kadrze szkodzi zdjęciu: model rozpoznaje przedmioty, a zasady poniżej zamieniają je na jedno zdanie dla człowieka.
import * as OKO from './oko.js';
let stan = 'brak'; export const gotowe = () => stan === 'gotowe';
export async function wczytaj() { if (stan !== 'brak') return stan === 'gotowe'; stan = 'laduje'; try { await OKO.zapytaj('rzeczy'); stan = 'gotowe'; } catch (e) { console.warn('rzeczy', e); stan = 'brak'; } return stan === 'gotowe'; }
const zbior = (...a) => new Set(a);
const K = { osoba: 1, tv: 38, obraz: 17, lustro: 80, grzejnik: 176, recznik: 70, sedes: 154, lozko: 76, lodowka: 134, kabel: 1001, magnes: 1002 };
// [numery, nazwa na ekranie, co zabrać, próg pewności, waga, gdzie to nie przeszkadza]
export const RZECZY = [
  [zbior(2, 4, 23, 30, 46, 52, 58, 149), 'buty', 'buty', 0.45, 9, 'garderoba'],
  [zbior(45), 'kosz', 'kosz na śmieci', 0.45, 9], [zbior(49), 'wiadro', 'wiadro', 0.55, 8, 'ogrod'],
  [zbior(162), 'środki czystości', 'środki czystości', 0.5, 9], [zbior(270), 'miotła', 'miotłę', 0.45, 9], [zbior(336), 'mop', 'mop', 0.45, 9],
  [zbior(203), 'przedłużacz', 'przedłużacz', 0.45, 8], [zbior(101), 'wieszak', 'wieszaki', 0.5, 6, 'garderoba'], [zbior(173), 'drabina', 'drabinę', 0.5, 8],
  [zbior(14, 195), 'torba', 'torbę', 0.58, 8], [zbior(39), 'plecak', 'plecak', 0.45, 8], [zbior(121), 'walizka', 'walizkę', 0.5, 8], [zbior(239), 'portfel', 'portfel', 0.5, 6],
  [zbior(5, 18), 'czapka', 'czapkę', 0.55, 6], [zbior(20, 37, 44), 'ubranie', 'części ubrania', 0.55, 6], [zbior(40), 'parasol', 'parasol', 0.5, 6, 'balkon ogrod'],
  [zbior(62), 'telefon', 'telefon', 0.5, 6], [zbior(133), 'pilot', 'pilota', 0.45, 6], [zbior(74, 244), 'laptop', 'laptopa', 0.5, 6, 'gabinet'], [zbior(126, 208), 'słuchawki', 'słuchawki', 0.5, 5], [zbior(107, 116), 'klawiatura', 'klawiaturę i myszkę', 0.5, 5, 'gabinet'],
  [zbior(8), 'okulary', 'okulary', 0.55, 4], [zbior(252), 'klucze', 'klucze', 0.45, 5], [zbior(197, 333), 'papierosy', 'papierosy', 0.5, 8], [zbior(282, 206), 'papiery', 'papiery', 0.5, 5], [zbior(55, 171), 'długopisy', 'długopisy', 0.5, 3, 'gabinet dzieciecy'],
  [zbior(71), 'pluszaki', 'pluszaki', 0.5, 5, 'dzieciecy'], [zbior(157, 119, 178), 'piłka', 'piłkę', 0.5, 6], [zbior(131), 'wózek', 'wózek', 0.5, 9], [zbior(47), 'rower', 'rower', 0.5, 9], [zbior(130), 'hulajnoga', 'hulajnogę', 0.5, 8],
  [zbior(232), 'waga', 'wagę', 0.45, 6], [zbior(227), 'szczoteczki', 'szczoteczki do zębów', 0.4, 8], [zbior(329), 'suszarka', 'suszarkę do włosów', 0.45, 7], [zbior(245, 362, 356, 352, 257), 'kosmetyki', 'kosmetyki', 0.45, 7], [zbior(106), 'kosmetyki', 'kosmetyki', 0.5, 7],
  [zbior(287, 293, 284, 328, 357, 158, 300), 'narzędzia', 'narzędzia', 0.5, 8], [zbior(193), 'wózek inwalidzki', 'wózek inwalidzki', 0.6, 5],
  [zbior(93), 'pies', 'psa', 0.5, 10], [zbior(140), 'kot', 'kota', 0.5, 10],
];
export const POZA = [[zbior(6, 35, 50, 127, 88, 66), 'samochód', 'samochód', 0.55, 7], [zbior(59), 'motocykl', 'motocykl', 0.55, 7], [zbior(67), 'pachołek', 'pachołek', 0.55, 6], [zbior(70), 'pranie', 'pranie', 0.45, 8]];
const NACZYNIA = zbior(11, 16, 27, 89, 94, 85), BUTELKI = zbior(9, 65), SPRZETY = zbior(210, 214, 236, 278, 315, 123, 96);
const pole = (q) => q.w * q.h, wSrodku = (q, r, l = 0) => { const x = q.x + q.w / 2, y = q.y + q.h / 2; return x > r.x - l && x < r.x + r.w + l && y > r.y - l && y < r.y + r.h + l; };
const pokrycie = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)) / (pole(a) || 1);
// wykryte przedmioty + rodzaj miejsca → [{ co, nazwa, rada, zabierz, waga, x, y, w, h }]
export function zasady(l, typ, { klapa = null, lozko = null, ekrany = [] } = {}) {
  const w = [], jest = (k, p = 0.45) => l.filter((q) => (k instanceof Set ? k.has(q.k) : q.k === k) && q.p > p), obrazy = [...jest(K.obraz), ...jest(K.tv), ...ekrany], kuch = ['kuchnia', 'aneks'].includes(typ), lazn = ['lazienka', 'wc'].includes(typ), zew = ['elewacja', 'ogrod', 'dzialka', 'balkon', 'widok', 'garaz'].includes(typ);
  const daj = (q, x) => w.push({ p: q.p, x: q.x, y: q.y, w: q.w, h: q.h, ...x });
  for (const q of jest(K.osoba, 0.6)) {
    if ([...obrazy, ...jest(K.tv, 0.3)].some((o) => pokrycie(q, o) > 0.6) || q.h < (zew ? 0.12 : 0.1)) continue; // portret na ścianie i przechodzień w oddali to nie człowiek w kadrze
    const lu = jest(K.lustro).find((o) => pokrycie(q, o) > 0.6); daj(q, lu ? { co: 'lustro', nazwa: 'odbicie', rada: 'Widać Cię w lustrze. Przesuń się o krok w bok', waga: 11 } : { co: 'osoba', nazwa: 'człowiek', rada: 'Ktoś jest w kadrze', waga: 12 });
  }
  if (!zew) for (const q of ekrany) daj(q, { co: 'telewizor', nazwa: 'telewizor', rada: 'Wyłącz telewizor', waga: 8 });
  if (klapa) daj(klapa, { co: 'klapa', nazwa: 'klapa', rada: 'Opuść klapę sedesu', waga: 11 });
  if (lozko) daj(lozko, { co: 'lozko', nazwa: 'łóżko', rada: 'Wygładź pościel i zabierz rzeczy z łóżka', waga: 9 });
  for (const [k, nazwa, zabierz, p, waga, wolno = ''] of [...RZECZY, ...(zew ? POZA : [])]) {
    if (wolno.split(' ').includes(typ) || (typ === 'garaz' && nazwa === 'samochód')) continue;
    for (const q of jest(k, p)) { if (Math.max(q.w, q.h) < 0.018 || obrazy.some((o) => pokrycie(q, o) > 0.8) || (nazwa === 'samochód' && pole(q) < 0.02)) continue; daj(q, { co: nazwa, nazwa, ...(['samochód', 'motocykl'].includes(nazwa) ? { rada: `Poczekaj, aż ${nazwa} odjedzie, albo stań tak, żeby go nie było widać` } : { zabierz }), waga: waga + Math.min(3, pole(q) * 60) }); }
  }
  if (!zew) {
    const kable = []; for (const q of jest(K.kabel, KABEL).sort((a, b) => b.p - a.p)) if (!kable.some((r) => iou(q, r) > 0.2 || pokrycie(q, r) > 0.5) && !obrazy.some((o) => pokrycie(q, o) > 0.8)) kable.push(q);
    for (const q of kable.slice(0, 3)) daj(q, { co: 'kable', nazwa: 'kable', rada: 'Schowaj kable', waga: 8 });
    // jedna plamka na lodówce to może być logo, dlatego muszą być przynajmniej dwie małe rzeczy na jej drzwiach
    for (const g of jest(K.lodowka, 0.5)) { const m = jest(K.magnes, MAGNES).filter((q) => wSrodku(q, g) && q.w < g.w * 0.5 && q.h < g.h * 0.35), osobne = m.filter((q, i) => !m.slice(0, i).some((r) => iou(q, r) > 0.4)); if (osobne.length > 1) daj(g, { co: 'magnesy', nazwa: 'magnesy', rada: 'Zdejmij wszystko z drzwi lodówki', waga: 8 }); }
  }
  const reczniki = jest(K.recznik), grz = jest(K.grzejnik, 0.35);
  if (!zew) for (const q of reczniki) {
    if (grz.some((g) => pokrycie(q, g) > 0.25 || wSrodku(q, g, 0.02))) daj(q, { co: 'recznik', nazwa: 'ręcznik', zabierz: `${kuch ? 'ściereczkę' : 'ręcznik'} z grzejnika`, waga: 10 });
    else if (kuch) daj(q, { co: 'recznik', nazwa: 'ściereczka', zabierz: 'ściereczkę', waga: 7 });
    else if (lazn && reczniki.length > 2) daj(q, { co: 'recznik', nazwa: 'ręcznik', rada: 'Zostaw najwyżej dwa równo złożone ręczniki', waga: 7 });
    else if (!lazn && typ !== 'sypialnia') daj(q, { co: 'recznik', nazwa: 'ręcznik', zabierz: 'ręcznik', waga: 7 });
  }
  const wiele = (k, p, ile, nazwa, x) => { const m = jest(k, p).filter((q) => !obrazy.some((o) => pokrycie(q, o) > 0.8)); if (m.length > ile) for (const q of m) daj(q, { co: nazwa, nazwa, ...x }); };
  if (!zew) {
    wiele(NACZYNIA, 0.45, kuch ? 3 : 2, 'naczynia', { zabierz: 'naczynia', waga: 7 }); wiele(BUTELKI, 0.45, lazn ? 0 : kuch ? 2 : 1, lazn ? 'kosmetyki' : 'butelki', { zabierz: lazn ? 'kosmetyki' : 'butelki', waga: 7 });
    if (kuch) { wiele(SPRZETY, 0.45, 3, 'sprzęty', { rada: 'Zostaw na blacie najwyżej dwa sprzęty', waga: 6 }); wiele(new Set([161, 226]), 0.45, 0, 'papier', { zabierz: 'papierowy ręcznik', waga: 5 }); }
    if (typ !== 'gabinet') wiele(zbior(19), 0.5, 6, 'książki', { rada: 'Ułóż książki równo albo schowaj część', waga: 3 });
  }
  return w.sort((a, b) => b.waga - a.waga);
}
// co można dodać, gdy nic nie przeszkadza
export function dodatki(l, typ) {
  const jest = (...k) => l.some((q) => k.includes(q.k) && q.p > 0.4);
  if (typ === 'salon' && jest(51) && !jest(29)) return 'Połóż na kanapie dwie poduszki';
  if (['salon', 'aneks', 'kuchnia', 'lokal'].includes(typ) && jest(10, 99, 168) && !jest(24, 26, 31, 27, 83, 105)) return 'Postaw na stole wazon z zielenią albo misę z owocami';
  if (typ === 'sypialnia' && jest(76) && !jest(29)) return 'Ułóż na łóżku dwie poduszki'; if (typ === 'sypialnia' && !jest(24, 26, 31, 17)) return 'Na szafce nocnej dobrze wygląda mała roślina';
  if (typ === 'lazienka' && !jest(70)) return 'Powieś jeden świeży, równo złożony ręcznik'; if (typ === 'balkon' && !jest(24, 26)) return 'Postaw roślinę albo krzesło, żeby było widać, że da się tu usiąść'; return '';
}
const lacz = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} i ${l.at(-1)}`);
// → ['Opuść klapę sedesu', 'Zabierz buty, kosz na śmieci i kubki']; najważniejsze pierwsze
export function zdania(w, ile = 4) {
  const rady = [...new Set(w.filter((x) => x.rada).map((x) => x.rada))], z = [...new Set(w.filter((x) => x.zabierz).map((x) => x.zabierz))], naj = w[0];
  const zab = z.length ? `Zabierz ${z.length > ile ? `${z.slice(0, ile).join(', ')} i inne drobiazgi` : lacz(z)}` : ''; return naj?.zabierz ? [zab, ...rady] : [...rady.slice(0, 1), zab, ...rady.slice(1)].filter(Boolean);
}
const pl = document.createElement('canvas'); pl.width = 512; pl.height = 384;
async function szukaj(c, x = 0, y = 0, b = 1, h = 1) {
  const g = pl.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(c, x * c.width, y * c.height, b * c.width, h * c.height, 0, 0, 512, 384);
  return (await OKO.zapytaj('rzeczy', [g.getImageData(0, 0, 512, 384).data])).map((q) => ({ ...q, x: x + q.x * b, y: y + q.y * h, w: q.w * b, h: q.h * h }));
}
const KABEL = 0.924, MAGNES = 0.88, iou = (a, b) => { const c = pokrycie(a, b) * pole(a); return c / (pole(a) + pole(b) - c); };
const KLAPA = 0.4, ROZSCIELONE = 0.9; // progi z testu: ponad 95% wskazań trafnych
// świecący ekran jest naraz jasny i kolorowy; zgaszony odbija pokój i jest ciemny albo szary
const pr = document.createElement('canvas'); pr.width = 64; pr.height = 48;
function swieci(c, q) {
  const g = pr.getContext('2d', { willReadFrequently: true }); g.drawImage(c, (q.x + q.w * 0.15) * c.width, (q.y + q.h * 0.15) * c.height, q.w * 0.7 * c.width, q.h * 0.7 * c.height, 0, 0, 64, 48);
  const d = g.getImageData(0, 0, 64, 48).data, y = []; let s = 0; for (let i = 0; i < d.length; i += 4) { y.push(d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114); s += Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]); }
  y.sort((a, b) => a - b); return y[2304] > 100 && s / 3072 > 24;
}
const wycinek = (c, q, m) => { const x = Math.max(0, q.x - q.w * m), y = Math.max(0, q.y - q.h * m); return OKO.wytnij(c, x, y, Math.min(1, q.x + q.w * (1 + m)) - x, Math.min(1, q.y + q.h * (1 + m)) - y); };
// dokladnie: drugi raz ogląda lewą i prawą część z bliska, więc widzi też małe rzeczy
export async function obejrzyj(c, typ = '', dokladnie = false) {
  let l = await szukaj(c);
  // pionowe zdjęcie model dostaje ściśnięte i gubi co trzecią rzecz, więc ogląda je jeszcze w trzech poziomych pasach
  const pion = c.height > c.width, pas = 0.75 * c.width / c.height, wycinki = pion ? [0, (1 - pas) / 2, 1 - pas].map((y) => [0, y, 1, pas]) : dokladnie ? [[0, 0.2, 0.6, 0.8], [0.4, 0.2, 0.6, 0.8]] : [];
  for (const [x, y, b, h] of wycinki) for (const q of await szukaj(c, x, y, b, h)) { // brzegi wycinka tną przedmioty, więc takie pomijamy
    if ((x && q.x < x + 0.01) || (x + b < 0.99 && q.x + q.w > x + b - 0.01) || (y && q.y < y + 0.01) || (y + h < 0.99 && q.y + q.h > y + h - 0.01)) continue; const s = l.find((r) => ((r.k < 1000 && q.k < 1000) || r.k === q.k) && iou(r, q) > 0.45 || (r.k === q.k && pokrycie(q, r) > 0.7)); if (!s) l.push(q); else if (q.p > s.p + 0.1) Object.assign(s, { k: q.k, p: q.p });
  }
  const stanem = {}, sedes = l.filter((q) => q.k === K.sedes && q.p > 0.6 && pole(q) > 0.008).sort((a, b) => pole(b) - pole(a))[0], loz = l.filter((q) => q.k === K.lozko && q.p > 0.6 && pole(q) > 0.05).sort((a, b) => pole(b) - pole(a))[0];
  // człowiek w pokoju sięga poniżej linii wzroku; „człowiek” w całości powyżej niej, poza lustrem, to ekran albo plakat
  const lustra = l.filter((q) => q.k === K.lustro && q.p > 0.35), wysoko = ['elewacja', 'ogrod', 'dzialka', 'balkon', 'widok'].includes(typ) ? [] : l.filter((q) => q.k === K.osoba && q.y + q.h < 0.56 && !lustra.some((o) => pokrycie(q, o) > 0.5));
  l = l.filter((q) => !wysoko.includes(q)); const tv = l.filter((q) => q.k === K.tv && q.p > 0.5 && pole(q) > 0.006 && swieci(c, q));
  stanem.ekrany = [...tv, ...wysoko.filter((q) => q.p > 0.5 && pole(q) > 0.01 && swieci(c, q) && !tv.some((t) => pokrycie(q, t) > 0.5))];
  if (sedes && (await OKO.zapytaj('wc', [wycinek(c, sedes, 0.15)]))[0] > KLAPA) stanem.klapa = sedes;
  if (loz && (await OKO.zapytaj('loz', [wycinek(c, loz, 0.05)]))[0] > ROZSCIELONE) stanem.lozko = loz;
  return { l, stanem, w: zasady(l, typ, stanem), dodaj: dodatki(l, typ) };
}
// Co w samej kompozycji widać gołym okiem: ucięte główne meble i rzeczy tuż przed obiektywem. Tylko fakty z ramek, bez domysłów.
const GLOWNE = { 51: ['Kanapa', 'ucięta'], 76: ['Łóżko', 'ucięte'], 192: ['Wanna', 'ucięta'] }, BLISKIE = { 10: 'Stół', 99: 'Stół', 168: 'Stolik', 3: 'Krzesło', 61: 'Fotel' };
export function kompozycja(l) {
  const w = [], g = l.filter((q) => GLOWNE[q.k] && q.p > 0.6 && pole(q) > 0.04).sort((a, b) => pole(b) - pole(a))[0];
  if (g) { const [n, u] = GLOWNE[g.k], lewo = g.x < 0.012, prawo = g.x + g.w > 0.988; if (lewo && prawo) w.push({ co: 'uciete', strona: 0, t: `${n} nie mieści się w kadrze` }); else if (lewo || prawo) w.push({ co: 'uciete', strona: lewo ? -1 : 1, t: `${n} jest ${u} z ${lewo ? 'lewej' : 'prawej'} strony` }); }
  const b = l.filter((q) => BLISKIE[q.k] && q.p > 0.5 && q.y + q.h > 0.985 && pole(q) > 0.1 && q.h > 0.22).sort((x, y) => pole(y) - pole(x))[0]; if (b) w.push({ co: 'blisko', t: `${BLISKIE[b.k]} stoi tuż przed obiektywem i zasłania dół kadru` });
  return w;
}
// jaki to pokój → typ albo null, gdy nie ma pewności
export function zgadnijPokoj(l) {
  const n = (k, p = 0.5) => l.filter((q) => q.k === k && q.p > p).length, kuch = n(135) + n(150) + n(202) + n(134) + n(269) + n(311) + n(164), laz = n(154) * 2 + n(192) * 2 + n(302) + n(82) * 0.6 + n(77) * 0.4 + n(80) * 0.3;
  if (kuch >= 1 && n(51)) return 'aneks'; if (kuch >= 2 || (kuch >= 1 && n(82))) return 'kuchnia'; if (n(76)) return 'sypialnia'; if (n(154) && !n(192) && !n(302) && !n(82)) return 'wc'; if (laz >= 1.2) return 'lazienka'; if (n(51)) return 'salon'; return null;
}
