// Wysokość aparatu z obrazu. Linia horyzontu leży na wysokości aparatu, więc dla mebla stojącego na podłodze:
// wysokość aparatu = wysokość mebla × (dół − horyzont) / (dół − góra). Odległość się skraca, liczy się tylko typowa wysokość mebla.
const TYPOWE = { chair: [88, 1], couch: [84, 0.5] };
// czy stół stojący bliżej zasłania nogi krzesła
const zasloniete = (q, w) => w.some((t) => t.co === 'dining table' && t.y + t.h > q.y + q.h + 0.01 && t.x < q.x + q.w && t.x + t.w > q.x && t.y < q.y + q.h);
// wykryte: ułamki kadru; hor: położenie horyzontu w ułamku wysokości kadru.
// → { cm, pewna } — pewna tylko, gdy zgadzają się co najmniej dwa meble
export function zMebli(wykryte, hor = 0.5, pion = false) {
  const l = [];
  for (const q of wykryte) {
    const t = TYPOWE[q.co], dol = q.y + q.h; if (!t || q.pewnosc < 0.5) continue;
    if (dol > 0.97 || q.y < 0.02 || q.x < 0.01 || q.x + q.w > 0.99 || q.h < 0.09 || dol < hor + 0.08) continue; // ucięty, za mały albo nad horyzontem
    if (q.co === 'chair' && (pion ? (q.h * 4) / (q.w * 3) : (q.h * 3) / (q.w * 4)) < 1.2) continue; // samo oparcie, fotel albo grupa krzeseł
    if (zasloniete(q, wykryte)) continue;
    const cm = t[0] * (dol - hor) / q.h; if (cm >= 50 && cm <= 220) l.push({ co: q.co, cm, waga: t[1] * q.pewnosc });
  }
  // największa grupa mebli, które mówią to samo (różnica do 12%)
  let naj = []; for (const x of l) { const g = l.filter((y) => Math.abs(y.cm - x.cm) < 0.12 * x.cm); if (g.length > naj.length) naj = g; }
  if (!naj.length) return null;
  const s = naj.reduce((q, x) => q + x.waga, 0);
  return { cm: Math.round(naj.reduce((q, x) => q + x.cm * x.waga, 0) / s), pewna: naj.length >= 2, lista: l };
}
// ocena względem celu → 'wysoko' | 'nisko' | 'ok'; tolerancja obejmuje niedokładność samego pomiaru
export const TOLERANCJA = 20;
export const ocenWysokosc = (cm, cel) => (cm > cel + TOLERANCJA ? 'wysoko' : cm < cel - TOLERANCJA ? 'nisko' : 'ok');
// ogniskowa w wysokościach kadru; pionowy kadr jest wyższy, więc ta sama ogniskowa to mniejsza jego część
export const ogniskowa = (ob, pion) => (ob <= 0.6 ? 0.5 : 0.92 * ob) * (pion ? 0.75 : 1);
export const horyzont = (pitch, ob, pion = false) => 0.5 + Math.tan(pitch * Math.PI / 180) * ogniskowa(ob, pion);
