// Praca bez internetu. Aplikacja startuje zawsze z kompletnej, zapisanej wersji, a nowa pobiera się w tle.
// Po zmianie aplikacji podbij WERSJA, po zmianie modeli podbij MODELE (ok. 100 MB pobierania).
const WERSJA = 'kadr-31', MODELE = 'kadr-modele-2';
const APLIKACJA = ["./", "kadr.css", "manifest.json", "ikony/180.png", "ikony/192.png", "fonty/fonty.css", "fonty/archivo-latin-400-normal.woff2", "fonty/archivo-latin-500-normal.woff2", "fonty/archivo-latin-600-normal.woff2", "fonty/archivo-latin-700-normal.woff2", "fonty/archivo-latin-ext-400-normal.woff2", "fonty/archivo-latin-ext-500-normal.woff2", "fonty/archivo-latin-ext-600-normal.woff2", "fonty/archivo-latin-ext-700-normal.woff2", "fonty/cormorant-latin-600-normal.woff2", "fonty/cormorant-latin-700-normal.woff2", "fonty/cormorant-latin-ext-600-normal.woff2", "fonty/cormorant-latin-ext-700-normal.woff2", "js/app.js", "js/dane.js", "js/ujecia.js", "js/analiza.js", "js/obrobka.js", "js/obrobka-rdzen.js", "js/praca.js", "js/kamera.js", "js/wykryj.js", "js/mistrz.js", "js/oko.js", "js/oko-praca.js", "js/test.js", "js/foto.js", "js/uklad.js", "js/wysokosc.js", "js/zip.js", "js/wybor.js", "js/asystent.js", "js/mowa.js", "glos/kwestie.json", "js/mikrofon.js", "js/rozumie.js", "js/wzorce.js", "js/rzeczy.js", "js/komplet.js", "js/biel.js", "js/okno.js", "js/kadry.js", "js/mapka.js", "oko/glowy.json", "am/hybryda.js", "am/korekta.js", "am/obrobkaAM.js", "am/obrobkaSiec.js", "am/piony.js"];
const DUZE = ["modele/am1.json", "modele/am1-wagi.json", "wykrywacz/vision_bundle.mjs", "wykrywacz/vision_wasm_internal.js", "wykrywacz/vision_wasm_internal.wasm", "wykrywacz/model.json", "oko/ort.mjs", "oko/ort.wasm", "oko/model-1.json", "oko/model-2.json", "oko/model-3.json", "glos/vosk.js", "glos/kadr-pl-4.tar.gz", "oko/rzeczy.onnx"];
const pelny = (p) => new URL(p, self.registration.scope).href, zDuzych = new Set(DUZE.map(pelny));
self.addEventListener('install', (e) => e.waitUntil((async () => {
  const c = await caches.open(WERSJA); await c.addAll(APLIKACJA.map((p) => new Request(pelny(p), { cache: 'reload' }))); await self.skipWaiting();
})()));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  const m = await caches.open(MODELE); for (const q of await m.keys()) if (!zDuzych.has(q.url)) await m.delete(q); // stare modele zwalniają miejsce
  for (const n of await caches.keys()) if (n.startsWith('kadr-') && n !== WERSJA && n !== MODELE) await caches.delete(n);
  await self.clients.claim();
})()));
// modele dociąga strona, pokazując postęp; po zerwaniu sieci zaczyna od brakujących
self.addEventListener('message', (e) => { if (e.data !== 'modele') return; e.waitUntil((async () => {
  const c = await caches.open(MODELE), daj = (x) => e.source?.postMessage(x); let n = 0;
  try { for (const p of DUZE) { if (!(await c.match(pelny(p)))) await c.add(pelny(p)); daj({ modele: ++n / DUZE.length }); } } catch { daj({ modele: -1 }); }
})()); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  const adres = e.request.url.split(/[?#]/)[0], duzy = zDuzych.has(adres);
  e.respondWith((async () => {
    const c = await caches.open(duzy ? MODELE : WERSJA), m = await c.match(e.request.mode === 'navigate' ? pelny('./') : adres); if (m) return m;
    const r = await fetch(e.request); if (r.ok && duzy) e.waitUntil(c.put(adres, r.clone())); return r;
  })());
});
