// Rozpoznawanie przedmiotów w telefonie (EfficientDet-Lite0, bez wysyłania zdjęć).
import { zB64 } from './obrobka-rdzen.js';
const NAZWY = { bottle: 'butelka', cup: 'kubek', backpack: 'plecak', handbag: 'torba', suitcase: 'walizka', laptop: 'laptop', 'cell phone': 'telefon', remote: 'pilot', toothbrush: 'szczoteczka',
  'hair drier': 'suszarka', 'teddy bear': 'maskotka', umbrella: 'parasol', scissors: 'nożyczki', 'sports ball': 'piłka', bicycle: 'rower', cat: 'kot', dog: 'pies', mouse: 'myszka', knife: 'nóż', fork: 'widelec', spoon: 'łyżka',
  skateboard: 'deskorolka', skis: 'narty', tie: 'krawat' };
let det = null, ladowanie = null;
export function wczytaj() {
  ladowanie ??= (async () => {
    const v = await import('../wykrywacz/vision_bundle.mjs'), a = (p) => new URL(`../wykrywacz/${p}`, import.meta.url).href;
    const mod = await (await fetch(a('model.json'))).json();
    det = await v.ObjectDetector.createFromOptions({ wasmLoaderPath: a('vision_wasm_internal.js'), wasmBinaryPath: a('vision_wasm_internal.wasm') },
      { baseOptions: { modelAssetBuffer: zB64(mod.b64) }, runningMode: 'IMAGE', scoreThreshold: 0.42, maxResults: 25 });
    return det;
  })().catch((e) => { console.warn('wykrywacz', e); return null; });
  return ladowanie;
}
export const gotowy = () => !!det;
// → [{ co, nazwa, schowaj, pewnosc, x, y, w, h }] w ułamkach kadru
export function wykryj(plotno, typ = '') {
  if (!det) return [];
  const W = plotno.width, H = plotno.height;
  let wynik; try { wynik = det.detect(plotno).detections; } catch (e) { console.warn('wykrywacz', e); det = null; return []; } // bez rozpoznawania reszta ma działać dalej
  return wynik.map(({ categories: [c], boundingBox: b }) => {
    const co = c.categoryName;
    const auto = ['car', 'truck', 'motorcycle'].includes(co) && ['elewacja', 'dzialka', 'garaz', 'ogrod'].includes(typ);
    return { co, nazwa: auto ? 'samochód' : NAZWY[co] || '', schowaj: (co in NAZWY && c.score > 0.5) || (auto && b.width * b.height > 0.03 * W * H), pewnosc: c.score, x: b.originX / W, y: b.originY / H, w: b.width / W, h: b.height / H };
  }).filter((x) => x.co !== 'person' || x.pewnosc > 0.6);
}
// jaki to pokój → typ albo null, gdy nie ma pewności
export function zgadnijPokoj(w) {
  const jest = (...n) => w.some((x) => n.includes(x.co) && x.pewnosc > 0.5);
  if (jest('toilet')) return 'lazienka';
  if (jest('bed')) return 'sypialnia';
  if (jest('oven', 'refrigerator', 'microwave')) return jest('couch') ? 'aneks' : 'kuchnia';
  if (jest('couch')) return 'salon';
  return null;
}
