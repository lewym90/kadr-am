// Głos asystenta: Marek albo Zofia z serwera właściciela (ten sam, co w Nawigacji). Każde zdanie pobiera się raz i zostaje w telefonie, więc potem działa bez internetu.
// Mowa systemowa iPhone'a (speechSynthesis) wycisza w Safari aparat i mikrofon, dlatego jej tu nie ma.
const SERWER = 'https://188-68-247-201.sslip.io/nav-tts', SKLAD = 'glosy-1', CZEKAJ = 5000;
export const LEKTORZY = { marek: 'Marek', zofia: 'Zofia' };
let lektor = 'marek'; try { const z = localStorage.getItem('kadr-lektor'); if (z in LEKTORZY) lektor = z; } catch { /* bez pamięci zostaje Marek */ }
export const jaki = () => lektor;
export function wybierz(l) { if (!(l in LEKTORZY)) return; lektor = l; try { localStorage.setItem('kadr-lektor', l); } catch { /* wybór tylko do zamknięcia */ } }
const klucz = (t) => [...t.toLowerCase().matchAll(/[\p{L}\d]+/gu)].map((m) => m[0]).join(' '), adres = (l, k) => new URL(`../glosy/${l}/${encodeURIComponent(k)}.mp3`, import.meta.url).href;
const rodzaj = (t, l) => (l === 'zofia' ? t.replace(/mówiłem/g, 'mówiłam') : t);
const mam = {}, gotowe = new Map(), wDrodze = new Map(); let sklad = null, graja = [];
const otworz = () => (sklad ??= caches.open(SKLAD).catch((e) => { sklad = null; throw e; }));
// lista nagrań, które już są w telefonie
const spis = (l) => (mam[l] ??= (async () => { const pre = adres(l, '').slice(0, -4); return new Set((await (await otworz()).keys()).filter((q) => q.url.startsWith(pre)).map((q) => decodeURIComponent(q.url.slice(pre.length, -4)))); })().catch((e) => { delete mam[l]; throw e; }));
function pobierz(l, t) {
  const k = klucz(t), id = `${l}/${k}`; if (!wDrodze.has(id)) wDrodze.set(id, (async () => {
    const r = await fetch(`${SERWER}?v=${l}&t=${encodeURIComponent(rodzaj(t, l))}`); if (!r.ok) throw new Error(`głos ${r.status}`);
    const b = await r.arrayBuffer(); if (b.byteLength < 500) throw new Error('głos pusty'); await (await otworz()).put(adres(l, k), new Response(b, { headers: { 'Content-Type': 'audio/mpeg' } })); (await spis(l)).add(k);
  })().finally(() => wDrodze.delete(id))); return wDrodze.get(id);
}
// pobiera brakujące zdania w tle; → ile się nie udało
export async function przygotuj(zdaniaDoNagrania, l = lektor) {
  if (!navigator.onLine) return -1; const s = await spis(l), d = zdaniaDoNagrania.filter((t) => klucz(t) && !s.has(klucz(t))); let zle = 0;
  await Promise.all([0, 1, 2, 3].map(async () => { while (d.length && zle < 8) try { await pobierz(l, d.shift()); } catch { zle++; } })); return zle;
}
let staly = null;
export const wczytaj = async () => { try { staly ??= await (await fetch(new URL('../glos/kwestie.json', import.meta.url))).json(); return (await przygotuj(staly)) === 0; } catch (e) { console.warn('mowa', e); return false; } };
export const zdania = (t) => (t.match(/[^.?!…]+[.?!…]*”?[.?!]*/g) || []).map((z) => z.trim()).filter(klucz);
// zdanie bez nagrania i bez zasięgu składa się z kawałków (zawsze najdłuższych możliwych)
export function podziel(tekst, zbior) {
  const slowa = [...tekst.toLowerCase().matchAll(/[\p{L}\d]+/gu)], w = [], brak = [];
  for (let i = 0; i < slowa.length;) {
    let j = slowa.length; for (; j > i; j--) if (zbior.has(slowa.slice(i, j).map((m) => m[0]).join(' '))) break;
    if (j === i) { brak.push(slowa[i][0]); i++; continue; }
    const k = slowa[j - 1], po = tekst.slice(k.index + k[0].length, slowa[j]?.index); w.push({ k: slowa.slice(i, j).map((m) => m[0]).join(' '), pauza: /[.?!]/.test(po) ? 0.28 : /[,:]/.test(po) ? 0.1 : 0.03 }); i = j;
  }
  return { w, brak };
}
async function klip(ctx, l, k) {
  const id = `${l}/${k}`; if (!gotowe.has(id)) {
    const a = await (await (await otworz()).match(adres(l, k))).arrayBuffer(), b = await new Promise((ok, zle) => { const p = ctx.decodeAudioData(a, ok, zle); p?.then?.(ok, zle); }), d = b.getChannelData(0); let i = 0, z = d.length - 1, szczyt = 0, s = 0, n = 0;
    while (i < z && Math.abs(d[i]) < 0.008) i++; while (z > i && Math.abs(d[z]) < 0.008) z--; // na brzegach nagrania jest cisza
    for (let q = i; q <= z; q++) { const v = Math.abs(d[q]); if (v > szczyt) szczyt = v; if (v > 0.02) { s += v * v; n++; } }
    if (gotowe.size > 150) gotowe.delete(gotowe.keys().next().value);
    gotowe.set(id, { b, od: Math.max(0, i / b.sampleRate - 0.02), ile: (z - i) / b.sampleRate + 0.08, sila: Math.min(3, 0.2 / Math.sqrt(s / (n || 1)), 0.97 / (szczyt || 1)) });
  }
  return gotowe.get(id);
}
// → długość w sekundach; 0, gdy nie ma czego albo jak odtworzyć
export async function graj(ctx, tekst, wazne = () => true) {
  if (!ctx) return 0; if (ctx.state !== 'running') await Promise.race([ctx.resume?.(), new Promise((r) => setTimeout(r, 600))]).catch?.(() => {}); if (ctx.state !== 'running') return 0;
  const l = lektor, s = await spis(l), z = zdania(tekst), braki = z.filter((t) => !s.has(klucz(t)));
  if (braki.length && navigator.onLine) await Promise.race([Promise.allSettled(braki.map((t) => pobierz(l, t))), new Promise((r) => setTimeout(r, CZEKAJ))]); if (!wazne()) return 0;
  const kl = []; for (const t of z) { if (s.has(klucz(t))) kl.push([await klip(ctx, l, klucz(t)), 0.28]); else { const { w, brak } = podziel(t, s); if (brak.length) console.warn('mowa: brak nagrania', brak.join(' ')); for (const q of w) kl.push([await klip(ctx, l, q.k), q.pauza]); } } if (!wazne() || !kl.length) return 0;
  let t = ctx.currentTime + 0.05; const start = t; for (const [c, pauza] of kl) { const n = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = c.sila; n.buffer = c.b; n.connect(g).connect(ctx.destination); n.start(t, c.od, c.ile); graja.push(n); n.onended = () => (graja = graja.filter((x) => x !== n)); t += c.ile + pauza; }
  return t - start;
}
export function cicho() { for (const s of graja) try { s.stop(); } catch { /* już się skończył */ } graja = []; }
