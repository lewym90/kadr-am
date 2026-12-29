// Po stronie ekranu: odczyt plików, kolejka do wątku roboczego, zapis JPEG.
import * as OB from './obrobka-rdzen.js';
import { zmierz } from './analiza.js';

export class Watek {
  constructor() {
    this.nr = 0; this.czeka = new Map(); this.w = null;
    try {
      this.w = new Worker(new URL('./praca.js', import.meta.url), { type: 'module' });
      this.w.onmessage = ({ data }) => { const c = this.czeka.get(data.nr); this.czeka.delete(data.nr); if (c) data.blad ? c.zle(new Error(data.blad)) : c.ok(data.w); };
      this.w.onerror = () => { const cz = [...this.czeka.values()]; this.w = null; this.czeka.clear(); cz.forEach((c) => c.zapas()); };
    } catch { this.w = null; }
  }
  zrob(typ, img, ust) {
    const lokalnie = async (i) => (typ === 'przygotuj' ? (await OB.model(), {}) : typ === 'zmierz' ? zmierz(i, ust) : OB.obrob(i, ust));
    if (!this.w) return lokalnie(img);
    return new Promise((ok, zle) => { const nr = ++this.nr; this.czeka.set(nr, { ok, zle, zapas: () => lokalnie(img).then(ok, zle) }); this.w.postMessage({ nr, typ, img, ust }); });
  }
}
const plotno = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export async function obraz(blob) {
  try { return await createImageBitmap(blob); } catch { /* starsze Safari i część plików HEIC */ }
  const i = new Image(), url = URL.createObjectURL(blob);
  try { await new Promise((ok, zle) => { i.onload = ok; i.onerror = () => zle(new Error('Nie mogę odczytać tego zdjęcia.')); i.src = url; }); return i; } finally { setTimeout(() => URL.revokeObjectURL(url), 3e4); }
}
export async function rozkoduj(blob, maks) {
  const z = await obraz(blob), W = z.width || z.naturalWidth, H = z.height || z.naturalHeight, sk = Math.min(1, maks / Math.max(W, H));
  const w = Math.round(W * sk), h = Math.round(H * sk);
  let src = z, cw = W, ch = H;
  while (cw / 2 >= w * 1.05) { // po połowie, inaczej Safari robi schodki na krawędziach
    const t = plotno(Math.round(cw / 2), Math.round(ch / 2)), g = t.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, t.width, t.height);
    if (src !== z) src.width = src.height = 0; src = t; cw = t.width; ch = t.height;
  }
  const c = plotno(w, h), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, w, h);
  if (src !== z) src.width = src.height = 0; z.close?.();
  const d = g.getImageData(0, 0, w, h); c.width = c.height = 0;
  return { data: d.data, width: w, height: h, W, H };
}
export async function jpeg(img, maks = 1e9, q = 0.92) {
  const c = plotno(img.width, img.height); c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(img.data.buffer), img.width, img.height), 0, 0);
  const b = await zPlotna(c, maks, q); c.width = c.height = 0; return b;
}
export async function zPlotna(c, maks = 1e9, q = 0.92) {
  let z = c; const sk = Math.min(1, maks / Math.max(c.width, c.height));
  if (sk < 1) { z = plotno(Math.round(c.width * sk), Math.round(c.height * sk)); const g = z.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, z.width, z.height); }
  const b = await new Promise((ok) => z.toBlob(ok, 'image/jpeg', q));
  if (!b) throw new Error('Nie udało się zapisać zdjęcia. Zamknij inne karty i spróbuj ponownie.');
  return b;
}
export async function zmniejszBlob(blob, maks, q, limit = 1e12) {
  const i = await rozkoduj(blob, maks);
  for (let j = q; ; j -= 0.07) { const b = await jpeg({ data: new Uint8ClampedArray(i.data), width: i.width, height: i.height }, 1e9, j); if (b.size <= limit || j < 0.5) return b; }
}
