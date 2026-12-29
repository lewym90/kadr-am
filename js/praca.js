// Wątek roboczy: analiza podglądu na żywo i obróbka zdjęć, żeby ekran nigdy nie zamarzał.
import * as OB from './obrobka-rdzen.js';
import { zmierz } from './analiza.js';
self.onmessage = async (e) => {
  const { nr, typ, img, ust } = e.data;
  try {
    if (typ === 'przygotuj') { await OB.model(); self.postMessage({ nr, w: {} }); return; }
    const w = typ === 'zmierz' ? zmierz(img, ust) : await OB.obrob(img, ust);
    self.postMessage({ nr, w }, w.data ? [w.data.buffer] : []);
  } catch (er) { self.postMessage({ nr, blad: er.message || String(er) }); }
};
