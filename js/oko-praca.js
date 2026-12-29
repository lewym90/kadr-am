// Wątek z wbudowanym modelem oceny kadru (onnxruntime-web, bez sieci po pierwszym wczytaniu).
import * as ort from '../oko/ort.mjs';
const adres = (p) => new URL(`../oko/${p}`, import.meta.url).href, CZESCI = 3;
let sesja = null;
// Model ma w środku opis obrazu („odcisk”). Dopisek na końcu pliku ONNX każe go też oddać: protobuf dokleja go do listy wyjść.
const ODCISK = '/d/Div_output_0', DOPISEK = (() => { const n = new TextEncoder().encode(ODCISK), v = [0x0a, n.length, ...n], g = [0x62, v.length, ...v]; return Uint8Array.from([0x3a, g.length, ...g]); })();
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
}
self.onmessage = async ({ data: { nr, typ, obrazy } }) => {
  try {
    if (typ === 'wczytaj') { await wczytaj(); self.postMessage({ nr, w: true }); return; }
    const w = [], N = 224 * 224;
    for (const d of obrazy) {
      const x = new Float32Array(3 * N);
      for (let p = 0, i = 0; p < N; p++, i += 4) { x[p] = d[i] / 255; x[p + N] = d[i + 1] / 255; x[p + 2 * N] = d[i + 2] / 255; }
      const r = await sesja.run({ x: new ort.Tensor('float32', x, [1, 3, 224, 224]) }), y = r.y.data[0];
      w.push(typ === 'odcisk' ? { y, odcisk: Int8Array.from(r[ODCISK].data, (v) => Math.max(-127, Math.min(127, Math.round(v * 16)))) } : y);
    }
    self.postMessage({ nr, w });
  } catch (e) { self.postMessage({ nr, blad: e.message || String(e) }); }
};
