// Wątek z wbudowanym modelem oceny kadru (onnxruntime-web, bez sieci po pierwszym wczytaniu).
import * as ort from '../oko/ort.mjs';
const adres = (p) => new URL(`../oko/${p}`, import.meta.url).href, CZESCI = 3;
let sesja = null;
// Model ma w środku opis obrazu („odcisk”) i cechy drugiego modelu. Dopisek na końcu pliku ONNX każe je też oddać: protobuf dokleja go do listy wyjść.
const ODCISK = '/d/Div_output_0', CLIP = '/c/Div_output_0', CECHY = '/m/model/decoder/layers.2/final_layer_norm/LayerNormalization_output_0';
const dopisek = (...nazwy) => Uint8Array.from(nazwy.flatMap((t) => { const n = new TextEncoder().encode(t), v = [0x0a, n.length, ...n], g = [0x62, v.length, ...v]; return [0x3a, g.length, ...g]; })), DOPISEK = dopisek(ODCISK, CLIP), DOPISEK2 = dopisek(CECHY);
let glowy = null, rzeczy = null;
const pobierz = async (p) => { const r = await fetch(adres(p)); if (!r.ok) throw new Error(`Brak pliku ${p}`); return r; };
async function wczytaj() {
  const kaw = []; let n = 0;
  for (let i = 1; i <= CZESCI; i++) { // po kolei, żeby telefon nie trzymał całości dwa razy
    const { b64 } = await (await pobierz(`model-${i}.json`)).json(), s = atob(b64), u = new Uint8Array(s.length);
    for (let k = 0; k < s.length; k++) u[k] = s.charCodeAt(k);
    kaw.push(u); n += u.length; self.postMessage({ postep: i / (CZESCI + 1) });
  }
  const m = new Uint8Array(n + DOPISEK.length); let o = 0; for (const u of kaw) { m.set(u, o); o += u.length; } kaw.length = 0; m.set(DOPISEK, o);
  ort.env.wasm.numThreads = 1; ort.env.logLevel = 'error'; ort.env.wasm.wasmBinary = await (await pobierz('ort.wasm')).arrayBuffer();
  sesja = await ort.InferenceSession.create(m, { executionProviders: ['wasm'] });
  const g = await (await pobierz('glowy.json')).json(); glowy = {};
  for (const k of ['zew', 'wc', 'loz', 'kabel', 'magnes']) { const s = atob(g[k].b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); glowy[k] = { c: g[k].c, w: new Float32Array(u.buffer) }; }
}
const glowa = (k, r) => { const { w, c } = glowy[k], a = r[ODCISK].data, b = r[CLIP].data; let s = c; for (let i = 0; i < a.length; i++) s += w[i] * a[i]; for (let i = 0; i < b.length; i++) s += w[a.length + i] * b[i]; return s; };
// wykrywanie przedmiotów (D-FINE-S, 365 klas) w tym samym wątku, żeby dwa modele nie biły się o procesor; wczytuje się osobno, po ocenie kadru
async function znajdz(d) {
  if (!rzeczy) { const u = new Uint8Array(await (await pobierz('rzeczy.onnx')).arrayBuffer()), m = new Uint8Array(u.length + DOPISEK2.length); m.set(u); m.set(DOPISEK2, u.length); rzeczy = await ort.InferenceSession.create(m, { executionProviders: ['wasm'] }); }
  if (!d) return true; const W = 512, H = 384, N = W * H, x = new Float32Array(3 * N); for (let p = 0, i = 0; p < N; p++, i += 4) { x[p] = d[i] / 255; x[p + N] = d[i + 1] / 255; x[p + 2 * N] = d[i + 2] / 255; }
  const r = await rzeczy.run({ x: new ort.Tensor('float32', x, [1, 3, H, W]) }), { v, c, b } = r, h = r[CECHY].data, w = [], ramka = (i) => { const [q, r, s, t] = b.data.subarray(i * 4, i * 4 + 4); return { x: q - s / 2, y: r - t / 2, w: s, h: t }; };
  for (let i = 0; i < v.data.length; i++) {
    if (v.data[i] > 0.35) w.push({ k: Number(c.data[i]), p: v.data[i], ...ramka(i) });
    for (const [k, nr] of [['kabel', 1001], ['magnes', 1002]]) { const { w: a, c: o } = glowy[k]; let s = o; for (let j = 0; j < 256; j++) s += a[j] * h[i * 256 + j]; if (s > 1) w.push({ k: nr, p: 1 / (1 + Math.exp(-s)), ...ramka(i) }); } // numery spoza 365 klas wykrywacza
  }
  return w;
}
self.onmessage = async ({ data: { nr, typ, obrazy } }) => {
  try {
    if (typ === 'wczytaj') { await wczytaj(); self.postMessage({ nr, w: true }); return; }
    if (typ === 'rzeczy') { self.postMessage({ nr, w: await znajdz(obrazy?.[0]) }); return; }
    const w = [], N = 224 * 224, zew = typ.endsWith('-zew');
    for (const d of obrazy) {
      const x = new Float32Array(3 * N);
      for (let p = 0, i = 0; p < N; p++, i += 4) { x[p] = d[i] / 255; x[p + N] = d[i + 1] / 255; x[p + 2 * N] = d[i + 2] / 255; }
      const r = await sesja.run({ x: new ort.Tensor('float32', x, [1, 3, 224, 224]) }), y = typ === 'wc' || typ === 'loz' ? glowa(typ, r) : zew ? glowa('zew', r) : r.y.data[0];
      w.push(typ.startsWith('odcisk') ? { y, odcisk: Int8Array.from(r[ODCISK].data, (v) => Math.max(-127, Math.min(127, Math.round(v * 16)))) } : y);
    }
    self.postMessage({ nr, w });
  } catch (e) { self.postMessage({ nr, blad: e.message || String(e) }); }
};
