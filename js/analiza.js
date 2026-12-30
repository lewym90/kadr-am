// Analiza kadru: światło, okna, ostrość, piony, poruszenie. Czyste funkcje na { data, width, height }.
import * as PI from '../am/piony.js';

export function zmierz(img, { piony = true } = {}) {
  const { data: d, width: W, height: H } = img, N = W * H, Y = new Float32Array(N), hist = new Uint32Array(256);
  let biale = 0, czarne = 0, bx = 0;
  for (let p = 0, i = 0; p < N; p++, i += 4) {
    const y = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    Y[p] = y; hist[y | 0]++;
    if (d[i] > 249 && d[i + 1] > 249 && d[i + 2] > 249) { biale++; bx += p % W; }
    if (y < 14) czarne++;
  }
  let s = 0, med = 0; while (s < N / 2) s += hist[med++];
  // ostrość: najostrzejsze miejsca kadru (gładka ściana nie ma prawa zaniżać wyniku)
  const pola = [], bw = W / 8, bh = H / 6;
  for (let by = 0; by < 6; by++) for (let bxk = 0; bxk < 8; bxk++) {
    let l = 0, n = 0;
    for (let y = Math.max(1, by * bh | 0); y < Math.min(H - 1, (by + 1) * bh | 0); y++) for (let x = Math.max(1, bxk * bw | 0); x < Math.min(W - 1, (bxk + 1) * bw | 0); x++) {
      const p = y * W + x, v = 4 * Y[p] - Y[p - 1] - Y[p + 1] - Y[p - W] - Y[p + W]; l += v * v; n++;
    }
    pola.push(n ? Math.sqrt(l / n) : 0);
  }
  pola.sort((a, b) => b - a);
  const ostrosc = (pola[0] + pola[1] + pola[2] + pola[3] + pola[4] + pola[5]) / 6;
  const w = piony ? PI.wyrownanie(img) : { obrot: 0, piony: 0 };
  const mini = new Uint8Array(192);
  for (let y = 0; y < 12; y++) for (let x = 0; x < 16; x++) mini[y * 16 + x] = Y[((y + 0.5) * H / 12 | 0) * W + ((x + 0.5) * W / 16 | 0)];
  return { jasnosc: med, biale: biale / N, bialeX: biale ? bx / biale / W : 0.5, czarne: czarne / N, ostrosc, obrot: w.obrot, piony: w.piony,
    pewne: !w.zapasowe && (w.zgodne || 0) >= 3, mini, pionowe: H > W };
}
// ostrość w skali 1:1 — 24 wycinki pełnego zdjęcia, liczy się najostrzejsza szóstka
export function ostroscPelna({ data: d, width: W, height: H }) {
  const b = Math.min(160, W >> 2, H >> 2), pola = [];
  for (let r = 0; r < 4; r++) for (let k = 0; k < 6; k++) {
    const x0 = 1 + Math.round((W - b - 2) * k / 5), y0 = 1 + Math.round((H - b - 2) * r / 3); let l = 0;
    const Y = (x, y) => { const i = (y * W + x) * 4; return 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; };
    for (let y = y0; y < y0 + b; y += 2) for (let x = x0; x < x0 + b; x += 2) { const v = 4 * Y(x, y) - Y(x - 1, y) - Y(x + 1, y) - Y(x, y - 1) - Y(x, y + 1); l += v * v; }
    pola.push(Math.sqrt(l / (b * b / 4)));
  }
  return pola.sort((a, c) => c - a).slice(0, 6).reduce((a, c) => a + c, 0) / 6;
}
export function rozne(a, b) { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; }

// zbieżność pionów → przybliżone pochylenie aparatu w stopniach (dodatnie = patrzy w górę)
export function pochylenie(piony, W, H, ob = 1) {
  if (!piony) return 0;
  const f = (ob <= 0.6 ? 0.375 : 0.69) * Math.max(W, H);
  return Math.atan(f / (H / piony - H / 2)) * 180 / Math.PI;
}

const lin = (v, zle, dobrze) => Math.max(0, Math.min(1, (v - zle) / (dobrze - zle)));
// ocena gotowego zdjęcia 0–100 z rozbiciem i radami od najważniejszej
export function ocen(m, { wykryte = [], porzadek = null, wnetrze = true, ob = 1, W = 4, H = 3, wysokosc = 0 } = {}) {
  const poch = Math.abs(pochylenie(m.piony, W, H, ob)), obr = Math.abs(m.obrot);
  const balagan = [...new Map(wykryte.filter((x) => x.schowaj && x.co !== 'person').map((x) => [x.nazwa, x])).values()], ludzie = wykryte.some((x) => x.co === 'person');
  const cz = {
    'Światło': lin(m.jasnosc, 45, 105) * (m.jasnosc > 215 ? lin(m.jasnosc, 250, 215) : 1),
    'Okna i jasne miejsca': lin(m.biale, wnetrze ? 0.16 : 0.2, 0.025),
    'Proste ściany': Math.min(lin(obr, 5, 0.7), lin(poch, 14, 2)),
    'Ostrość': lin(m.ostrosc, 2.6, 6.5),
    'Porządek': ludzie ? 0 : Math.max(0, 1 - balagan.length * 0.22),
  };
  const wagi = { 'Światło': 25, 'Okna i jasne miejsca': 20, 'Proste ściany': 20, 'Ostrość': 20, 'Porządek': 15 };
  let pkt = 0; for (const k in cz) pkt += cz[k] * wagi[k];
  const rady = [];
  if (ludzie) rady.push([0.95, 'W kadrze jest człowiek albo jego odbicie.']);
  if (cz['Ostrość'] < 0.45) rady.push([0.9, 'Zdjęcie wygląda na nieostre. Powtórz, opierając łokcie o tułów albo telefon o statyw.']);
  if (cz['Światło'] < 0.5 && m.jasnosc < 150) rady.push([0.8, wnetrze ? 'Jest ciemno. Zapal wszystkie lampy i odsłoń okna.' : 'Jest ciemno. Wróć przy lepszym świetle.']);
  if (cz['Okna i jasne miejsca'] < 0.5) rady.push([0.7, wnetrze ? 'Okna są przepalone na biało. Stań tak, żeby okno było z boku kadru, albo zrób to ujęcie zwykłym Aparatem.' : 'Niebo jest przepalone. Stań tak, żeby mieć słońce za plecami.']);
  if (porzadek) porzadek.forEach((t, i) => rady.push([0.6 - i / 100, t])); else if (balagan.length) rady.push([0.6, `Schowaj: ${balagan.map((x) => x.nazwa).join(', ')}.`]);
  if (poch > 8) rady.push([0.5, 'Aparat był mocno pochylony. Ściany wyprostowałem, ale zdjęcie straciło brzegi.']);
  if (wysokosc && wysokosc < 1500) rady.push([0.85, 'Plik jest mały. Przy wgrywaniu wybierz rozmiar „Rzeczywisty”.']);
  rady.sort((a, b) => b[0] - a[0]);
  return { pkt: Math.round(Math.max(0, Math.min(100, pkt))), czesci: Object.fromEntries(Object.entries(cz).map(([k, v]) => [k, Math.round(v * 100)])), rady: rady.map((r) => r[1]) };
}

// jedna skala wszędzie: na żywo i na gotowym zdjęciu. Kompozycja (ocena modelu) waży 60%, technika 40%
export const razem = (kompozycja, technika) => Math.round(0.6 * kompozycja + 0.4 * technika);
// technika na żywo: liczy się tylko to, czego obróbka już nie uratuje
export const technika = (m, rzeczy, czlowiek) => Math.round(25 * lin(m.jasnosc, 20, 60) + 20 * lin(m.biale, 0.3, 0.06) + 40 + 15 * (czlowiek ? 0 : Math.max(0, 1 - rzeczy * 0.22)));

// Trener na żywo: jedna, najważniejsza podpowiedź. { t: tekst, ok: można robić, st: waga }
export function trener(s) {
  const { m, czujnik, wykryte = [], ludzie = '', sprawdzam = false, porzadek = null, ob = 1, wnetrze = true, ruch = 0, wys = null } = s;
  const zObrazu = !czujnik && m.pewne;
  const roll = czujnik ? czujnik.roll : zObrazu ? -m.obrot : 0;
  const pitch = czujnik ? czujnik.pitch : zObrazu ? pochylenie(m.piony, m.W || 4, m.H || 3, ob) : 0;
  if (Math.abs(pitch) > (czujnik ? 2.5 : 5)) return { t: pitch > 0 ? '↓ Celuj trochę niżej' : '↑ Celuj trochę wyżej', co: 'pion', roll, pitch };
  if (Math.abs(roll) > (czujnik ? 1.5 : 1.5)) return { t: roll > 0 ? '↻ Przechyl telefon w prawo' : '↺ Przechyl telefon w lewo', co: 'poziom', roll, pitch };
  if (wys === 'wysoko') return { t: '⇩ Trzymaj telefon niżej', co: 'wysokosc', roll, pitch };
  if (wys === 'nisko') return { t: '⇧ Trzymaj telefon wyżej', co: 'wysokosc', roll, pitch };
  if (wykryte.some((x) => x.co === 'person')) return { t: ludzie || 'Ktoś jest w kadrze albo w lustrze', co: 'ludzie', roll, pitch };
  if (m.jasnosc < 55) return { t: wnetrze ? 'Za ciemno, zapal wszystkie lampy' : 'Za ciemno na dobre zdjęcie', co: 'ciemno', roll, pitch };
  const rzeczy = [...new Set(wykryte.filter((x) => x.schowaj).map((x) => x.nazwa))];
  const uwaga = porzadek?.length ? porzadek[0] : rzeczy.length ? `Schowaj: ${rzeczy.slice(0, 3).join(', ')}`
    : m.biale > 0.1 ? (wnetrze ? (m.bialeX < 0.4 ? 'Okno wypala lewą stronę, obróć się lekko w prawo' : m.bialeX > 0.6 ? 'Okno wypala prawą stronę, obróć się lekko w lewo' : 'Okno wypala środek, stań do niego bokiem') : 'Niebo jest przepalone, ustaw się tyłem do słońca') : '';
  if (ruch > 7) return { t: 'Trzymaj nieruchomo', co: 'ruch', roll, pitch };
  if (uwaga) return { t: uwaga, co: 'uwaga', roll, pitch, mozna: true };
  if (sprawdzam) return { t: 'Chwila, oglądam kadr', co: 'sprawdzam', roll, pitch, mozna: true };
  return { t: 'Świetnie, nie ruszaj się', co: 'ok', ok: true, mozna: true, roll, pitch };
}

// położenie telefonu z deviceorientation: wektor „w górę” w układzie telefonu
export function polozenie(beta, gamma) {
  const b = beta * Math.PI / 180, g = gamma * Math.PI / 180;
  const x = -Math.cos(b) * Math.sin(g), y = Math.sin(b), z = Math.cos(b) * Math.cos(g);
  const phi = Math.atan2(x, y) * 180 / Math.PI, cw = Math.round(phi / 90);
  return { roll: phi - cw * 90, pitch: -Math.asin(Math.max(-1, Math.min(1, z))) * 180 / Math.PI, poziomo: Math.abs(cw) === 1, strona: cw };
}
