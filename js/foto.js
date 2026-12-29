// Prawdziwe zdjęcie zamiast klatki filmu: pełne przetwarzanie iPhone'a. Klatka filmu zostaje jako wzór i zapas.
import * as K from './kamera.js';
import { ostroscPelna } from './analiza.js';
import { obraz, zPlotna } from './obrobka.js';
import { dopasuj, maly, wycinek, wym } from './uklad.js';

let wpadki = 0; // po dwóch wpadkach z rzędu nie traćmy czasu, do końca pracy aparatu wystarczy film
export const odNowa = () => (wpadki = 0);
const limit = (p, ms) => Promise.race([p, new Promise((_, zle) => setTimeout(() => zle(new Error('Aparat nie odpowiedział')), ms))]);
const ostrosc = (i, rot = 0) => { const [w, h] = wym(i, rot), c = wycinek(i, rot, 0, 0, w, 1600, Math.round(1600 * h / w)), o = ostroscPelna(c.getContext('2d').getImageData(0, 0, c.width, c.height)); c.width = c.height = 0; return o; };
async function jedno(wzor, ostrWzoru) {
  const ic = new ImageCapture(K.kamera.tor); let blob;
  try { blob = await limit(ic.takePhoto({ fillLightMode: 'off' }), 6000); } catch (e) { if (!/^(NotSupported|Type|Constraint|Overconstrained)/.test(e.name)) throw e; blob = await limit(ic.takePhoto(), 6000); }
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
  if (wpadki < 2 && 'ImageCapture' in window && ImageCapture.prototype.takePhoto) {
    const f = K.klatka(1600), wzor = maly(f), o = ostrosc(f); f.width = f.height = 0;
    try {
      let z = await jedno(wzor, o); if (!z.ostre) { const d = await jedno(wzor, o); if (d.o > z.o) z = d; } // poruszone: jeszcze raz
      wpadki = 0; if (z.ostre) return { blob: z.blob, mini: z.mini, prawdziwe: true };
    } catch (e) { wpadki++; console.warn('zdjęcie z filmu:', e.message); }
  }
  const c = await K.zrob(), mini = document.createElement('canvas'); mini.width = 480; mini.height = Math.round(480 * c.height / c.width); mini.getContext('2d').drawImage(c, 0, 0, mini.width, mini.height);
  const blob = await zPlotna(c, 1e9, 0.96); c.width = c.height = 0; return { blob, mini, prawdziwe: false };
}
