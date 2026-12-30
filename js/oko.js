// „Oko” — nasz model, który ocenia kadr wnętrza jak fotograf. Liczy w telefonie: bez limitów i bez zasięgu.
let w = null, nr = 0, stan = 'brak', obietnica = null; const czeka = new Map(); export const oko = { postep: 0, ms: 0 };
const wyslij = (typ, obrazy) => new Promise((ok, zle) => { const n = ++nr; czeka.set(n, { ok, zle }); w.postMessage({ nr: n, typ, obrazy }, (obrazy || []).map((o) => o.buffer)); });
export function wczytaj() {
  if (stan === 'blad') obietnica = null;
  obietnica ??= (async () => {
    stan = 'laduje'; w?.terminate(); w = new Worker(new URL('./oko-praca.js', import.meta.url), { type: 'module' });
    w.onmessage = ({ data }) => { if (data.postep) { oko.postep = data.postep; return; } const c = czeka.get(data.nr); czeka.delete(data.nr); if (c) data.blad ? c.zle(new Error(data.blad)) : c.ok(data.w); };
    w.onerror = (e) => { stan = 'blad'; for (const c of czeka.values()) c.zle(new Error(e.message || 'Model nie działa.')); czeka.clear(); };
    await wyslij('wczytaj'); stan = 'gotowe'; oko.postep = 1; return true;
  })().catch((e) => { console.warn('oko', e); stan = 'blad'; return false; });
  return obietnica;
}
export const gotowe = () => stan === 'gotowe';
export const zepsute = () => stan === 'blad';
// surowe wyniki dla modułu rzeczy.js
export const zapytaj = wyslij;
const maly = document.createElement('canvas'); maly.width = maly.height = 224;
export function wytnij(c, x = 0, y = 0, b = 1, bh = b) { // wycinek ściśnięty do kwadratu, tak samo jak w nauce
  const g = maly.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high';
  g.drawImage(c, x * c.width, y * c.height, b * c.width, bh * c.height, 0, 0, 224, 224); return g.getImageData(0, 0, 224, 224).data;
}
// surowa ocena modelu → punkty 0–100; progi z 2448 ocenionych przykładów
const PROGI_WN = [[-9, 0], [-3.35, 12], [-0.76, 34], [0.89, 54], [2.49, 74], [4.04, 90], [7, 100]];
// budynek, balkon i ogród mają osobną skalę: 1 (źle) do 4 (bardzo dobrze)
const PROGI_ZEW = [[1.0, 5], [1.45, 22], [1.9, 40], [2.4, 56], [2.75, 70], [3.1, 82], [3.5, 92], [4.2, 100]];
export function punkty(y, zew = false) {
  const PROGI = zew ? PROGI_ZEW : PROGI_WN; if (y <= PROGI[0][0]) return PROGI[0][1];
  for (let i = 1; i < PROGI.length; i++) if (y <= PROGI[i][0]) { const [a, p] = PROGI[i - 1], [b, q] = PROGI[i]; return Math.round(Math.max(0, p + (q - p) * (y - a) / (b - a))); }
  return 100;
}
// model uczył się na zdjęciach poziomych i ten sam pokój w pionie ocenia o tyle niżej (zmierzone na 90 zdjęciach)
const PION = 0.7, zaPion = (c, zew) => (!zew && c.height > c.width ? PION : 0);
export async function ocen(c, zew = false) { const [y] = await wyslij(zew ? 'ocen-zew' : 'ocen', [wytnij(c)]); return y + zaPion(c, zew); }
// → { y, odcisk }: ocena i opis obrazu do porównywania zdjęć
export async function ocenZOdciskiem(c, zew = false) { const [r] = await wyslij(zew ? 'odcisk-zew' : 'odcisk', [wytnij(c)]); return { ...r, y: r.y + zaPion(c, zew) }; }
// → { y: ocena kadru, bok: dodatni, gdy lepsza jest prawa strona }
export async function ocenBoki(c, zew = false) {
  const t = performance.now(), [y, l, p] = await wyslij(zew ? 'ocen-zew' : 'ocen', [wytnij(c), wytnij(c, 0, 0.125, 0.75), wytnij(c, 0.25, 0.125, 0.75)]);
  oko.ms = (performance.now() - t) / 3; return { y: y + zaPion(c, zew), bok: p - l };
}
export const PEWNY_BOK = 1; // powyżej tej różnicy model w teście wskazywał dobrą stronę w ponad 90% przypadków

// Z klatek obchodu wybiera najlepsze ujęcie. Gdy inny kierunek jest prawie równie dobry, bierze też jego (najwyżej trzy),
// bo wtedy model nie ma pewności: w teście na nieznanych pokojach najlepszy kadr był wśród nich w ponad 90% przypadków.
export const roznicaKierunku = (a, b) => ((b - a + 540) % 360) - 180;
export function wybierz(klatki, zew = false) {
  const bl = zew ? 0.25 : 1.2, dl = zew ? 0.4 : 1.7;
  const l = klatki.filter((k) => Number.isFinite(k.y)).sort((a, b) => b.y - a.y), w = l.slice(0, 1);
  const dalej = (k, st, ile) => w.every((q) => (q.kier != null && k.kier != null ? Math.abs(roznicaKierunku(q.kier, k.kier)) >= st : Math.abs(q.i - k.i) >= ile));
  for (const k of l) if (w.length < 3 && ((k.y > l[0].y - bl && dalej(k, 25, 2)) || (k.y > l[0].y - dl && punkty(k.y, zew) >= 58 && dalej(k, 60, 5)))) w.push(k);
  return w;
}
