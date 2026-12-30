// Obróbka zdjęcia: „Obróbka AM” (własny model z Mojej Agencji) + proste ściany + kadr 4:3.
import * as KZ from '../am/korekta.js';
import * as AM from '../am/obrobkaAM.js';
import * as HY from '../am/hybryda.js';
import * as SN from '../am/obrobkaSiec.js';
import { wyrownanie } from '../am/piony.js';
import * as OKNO from './okno.js';
import { odcien, odzolc, przesun, zafarb } from './biel.js';

export const zB64 = (t) => Uint8Array.from(atob(t), (z) => z.charCodeAt(0));
let wagi = null;
export async function model() {
  if (!wagi) {
    const [j, b] = await Promise.all(['am1.json', 'am1-wagi.json'].map((p) => fetch(new URL(`../modele/${p}`, import.meta.url)).then((r) => { if (!r.ok) throw new Error('Brak modelu obróbki. Połącz się raz z internetem.'); return r.json(); })));
    wagi = SN.wczytajWagi(j, zB64(b.b64).buffer);
  }
  return wagi;
}
const MIN_KADR = 0.62; // tyle oryginału musi zostać po prostowaniu
export function geometria(img) {
  const g = wyrownanie(HY.zmniejsz(img, 1024)), par = { obrot: g.obrot, piony: g.piony, proporcje: '4:3' }, W = img.width, H = img.height;
  const pelny = KZ.pokrycie(W, H, { ...par, obrot: 0, piony: 0 });
  if (KZ.pokrycie(W, H, par) < MIN_KADR * pelny) {
    let lo = 0, hi = 1;
    for (let i = 0; i < 16; i++) { const s = (lo + hi) / 2; if (KZ.pokrycie(W, H, { ...par, obrot: g.obrot * s, piony: g.piony * s }) >= MIN_KADR * pelny) lo = s; else hi = s; }
    par.obrot *= lo; par.piony *= lo;
  }
  return par;
}
export async function obrob(img, { wnetrze = true, sila = 1, jasnosc = 0, barwa = 0, prostuj = true, ton = null } = {}) {
  const par = prostuj ? geometria(img) : { obrot: 0, piony: 0, proporcje: '4:3' };
  let baza = img, odc = null;
  // model AM uczył się na wnętrzach; na zewnątrz ocieplałby niebo, więc tam działa korekta naturalna
  const okno = wnetrze ? OKNO.znajdz(HY.zmniejsz(img, 256)) : null;
  if (wnetrze) { // żółte światło lamp ściągamy przed modelem, bo on uczył się na zdjęciach dziennych; suwak barwy działa po nim
    const z = zafarb(HY.zmniejsz(img, 256)); img = odzolc(img, { a: z.a * sila, b: z.b * sila }); const p = AM.przygotujAM(await model(), img); baza = OKNO.zachowaj(img, AM.nalozAM(img, p.pre, p, { sila, jasnosc }), okno); }
  else { const n = KZ.autoObrobka(HY.zmniejsz(img, 1000)).naturalna; for (const k in n) if (typeof n[k] === 'number') n[k] *= sila; n.ev += jasnosc * 0.6; Object.assign(par, n); }
  if (wnetrze) { odc = odcien(HY.zmniejsz(baza, 256)); if (ton) baza = przesun(baza, { a: ton.a * sila, b: ton.b * sila }); } // odcień mierzymy przed wyrównaniem, więc drugi raz wychodzi taki sam
  if (barwa) baza = odzolc(baza, { a: 0, b: -barwa * 14, dol: -12 }); // na plus cieplej, na minus chłodniej
  const [w, h] = KZ.rozmiarWyniku(img.width, img.height, par, 4096);
  const o = KZ.obrob(baza, par, w, h);
  return { data: o.data, width: w, height: h, par, odcien: odc };
}
