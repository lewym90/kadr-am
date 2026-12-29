// Prawdziwe zdjęcie zamiast klatki filmu: pełne przetwarzanie iPhone'a. Klatka filmu zostaje jako wzór i zapas.
import * as K from './kamera.js';
import { ostroscPelna } from './analiza.js';
import { obraz, zPlotna } from './obrobka.js';
import { dopasuj, maly, wycinek, wym } from './uklad.js';

let wpadki = 0; // po dwóch wpadkach z rzędu nie traćmy czasu, do końca pracy aparatu wystarczy film
export const odNowa = () => (wpadki = 0);
const limit = (p, ms) => Promise.race([p, new Promise((_, zle) => setTimeout(() => zle(new Error('Aparat nie odpowiedział')), ms))]);
// Bez podanego rozmiaru Safari może wybrać mniejsze zdjęcie, więc zawsze prosimy o największe, jakie daje dany obiektyw.
const rozmiary = new WeakMap();
async function najwieksze(tor, ic) {
  if (!rozmiary.has(tor)) { const c = await limit((async () => ic.getPhotoCapabilities())(), 2500).catch(() => null); if (!c?.imageWidth?.max || !c?.imageHeight?.max) return {}; rozmiary.set(tor, { imageWidth: c.imageWidth.max, imageHeight: c.imageHeight.max }); }
  return rozmiary.get(tor);
}
const ostrosc = (i, rot = 0) => { const [w, h] = wym(i, rot), c = wycinek(i, rot, 0, 0, w, 1600, Math.round(1600 * h / w)), o = ostroscPelna(c.getContext('2d').getImageData(0, 0, c.width, c.height)); c.width = c.height = 0; return o; };
async function jedno(wzor, ostrWzoru) {
  const tor = K.kamera.tor, ic = new ImageCapture(tor), rozmiar = await najwieksze(tor, ic), nieZna = (e) => /^(NotSupported|Type|Constraint|Overconstrained)/.test(e.name); let blob;
  try { blob = await limit(ic.takePhoto({ ...rozmiar, fillLightMode: 'off' }), 6000); } catch (e) { if (!nieZna(e)) throw e; blob = await limit(ic.takePhoto(rozmiar), 6000).catch((e2) => { if (!nieZna(e2)) throw e2; return limit(ic.takePhoto(), 6000); }); }
  const i = await obraz(blob);
  try {
    // zdjęcie musi pokazywać to samo co podgląd: ten sam obiektyw i dobrze obrócone
    const bok = (i.width > i.height) !== (wzor.W > wzor.H), [rot, d] = (bok ? [1, 3] : [0, 2]).map((r) => [r, dopasuj(wzor, maly(i, r))]).sort((a, b) => b[1].r - a[1].r)[0];
    if (d.r < 0.45 || d.s < 0.8 || d.s > 1.25) throw new Error('Zdjęcie pokazuje inny kadr niż podgląd');
    const o = ostrosc(i, rot), w = { ostre: o > ostrWzoru * 0.6, o, mini: wycinek(i, rot, 0, 0, wym(i, rot)[0], 480, Math.round(480 * wym(i, rot)[1] / wym(i, rot)[0])) };
    if (rot) { const [W, H] = wym(i, rot), c = wycinek(i, rot, 0, 0, W, W, H); w.blob = await zPlotna(c, 1e9, 0.96); c.width = c.height = 0; } else w.blob = blob;
    return w;
  } finally { i.close?.(); }
}
// → { blob, mini (płótno), prawdziwe }
export async function foto() {
  await K.ustalony();
  if (wpadki < 2 && 'ImageCapture' in window && ImageCapture.prototype.takePhoto) {
    const f = K.klatka(1600), wzor = maly(f), o = ostrosc(f); f.width = f.height = 0;
    try {
      let z = await jedno(wzor, o); { const d = await jedno(wzor, o).catch(() => null); if (d && d.o > z.o) z = d; } // dwa zdjęcia po ok. 0,4 s, zostaje ostrzejsze; ważne z ręki i wieczorem
      wpadki = 0; if (z.ostre) return { blob: z.blob, mini: z.mini, prawdziwe: true };
    } catch (e) { wpadki++; console.warn('zdjęcie z filmu:', e.message); }
  }
  const c = await K.zrob(), mini = document.createElement('canvas'); mini.width = 480; mini.height = Math.round(480 * c.height / c.width); mini.getContext('2d').drawImage(c, 0, 0, mini.width, mini.height);
  const blob = await zPlotna(c, 1e9, 0.96); c.width = c.height = 0; return { blob, mini, prawdziwe: false };
}
