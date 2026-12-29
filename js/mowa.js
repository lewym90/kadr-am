// Głos asystenta z własnych nagrań. Mowa systemowa iPhone'a (speechSynthesis) wycisza w Safari aparat i mikrofon, dlatego jej tu nie ma.
const adres = (p) => new URL(`../glos/${p}`, import.meta.url).href;
let spis = null, dane = null, laduje = null; const gotowe = new Map(); let graja = [];
export function wczytaj() { laduje ??= (async () => { const [a, b] = await Promise.all([fetch(adres('mowa.json')).then((r) => r.json()), fetch(adres('mowa.bin')).then((r) => { if (!r.ok) throw new Error('Brak nagrań'); return r.arrayBuffer(); })]); spis = a; dane = b; return true; })().catch((e) => { console.warn('mowa', e); laduje = null; return false; }); return laduje; }
// zdanie → kawałki, które mają nagranie (zawsze najdłuższe możliwe); braki trafiają do „brak”
export function podziel(tekst, zbior = spis) {
  const slowa = [...tekst.toLowerCase().matchAll(/[\p{L}\d]+/gu)], w = [], brak = [];
  for (let i = 0; i < slowa.length;) {
    let j = slowa.length; for (; j > i; j--) if (zbior[slowa.slice(i, j).map((m) => m[0]).join(' ')]) break;
    if (j === i) { brak.push(slowa[i][0]); i++; continue; }
    const k = slowa[j - 1], po = tekst.slice(k.index + k[0].length, slowa[j]?.index); w.push({ k: slowa.slice(i, j).map((m) => m[0]).join(' '), pauza: /[.?!]/.test(po) ? 0.26 : /[,:]/.test(po) ? 0.1 : 0.03 }); i = j;
  }
  return { w, brak };
}
async function klip(ctx, k) {
  if (!gotowe.has(k)) {
    const [od, ile] = spis[k], b = await new Promise((ok, zle) => { const p = ctx.decodeAudioData(dane.slice(od, od + ile), ok, zle); p?.then?.(ok, zle); }), d = b.getChannelData(0); let a = 0, z = d.length - 1;
    while (a < z && Math.abs(d[a]) < 0.008) a++; while (z > a && Math.abs(d[z]) < 0.008) z--; // koder dokleja ciszę na brzegach
    gotowe.set(k, { b, od: Math.max(0, a / b.sampleRate - 0.01), ile: (z - a) / b.sampleRate + 0.03 });
  }
  return gotowe.get(k);
}
// → długość w sekundach; 0, gdy nie ma czego albo jak odtworzyć
export async function graj(ctx, tekst, wazne = () => true) {
  if (!ctx || !(await wczytaj())) return 0; if (ctx.state !== 'running') await Promise.race([ctx.resume?.(), new Promise((r) => setTimeout(r, 600))]).catch?.(() => {}); if (ctx.state !== 'running') return 0;
  const { w, brak } = podziel(tekst); if (brak.length) console.warn('mowa: brak nagrania', brak.join(' ')); const l = []; for (const q of w) l.push([await klip(ctx, q.k), q.pauza]); if (!wazne() || !l.length) return 0;
  let t = ctx.currentTime + 0.05; const start = t; for (const [c, pauza] of l) { const s = ctx.createBufferSource(); s.buffer = c.b; s.connect(ctx.destination); s.start(t, c.od, c.ile); graja.push(s); s.onended = () => (graja = graja.filter((x) => x !== s)); t += c.ile + pauza; }
  return t - start;
}
export function cicho() { for (const s of graja) try { s.stop(); } catch { /* już się skończył */ } graja = []; }
