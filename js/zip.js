// Paczka ZIP bez kompresji (JPEG i tak jest skompresowany).
const T = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = (b) => { let c = ~0; for (let i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
export async function zip(pliki) {
  const cz = [], sp = []; let poz = 0; const t = new Date();
  const g = (t.getHours() << 11) | (t.getMinutes() << 5) | (t.getSeconds() >> 1), d = ((t.getFullYear() - 1980) << 9) | ((t.getMonth() + 1) << 5) | t.getDate();
  for (const { nazwa, blob } of pliki) {
    const b = new Uint8Array(await blob.arrayBuffer()), n = new TextEncoder().encode(nazwa), c = crc(b);
    const nag = (sr) => { const v = new DataView(new ArrayBuffer(sr ? 46 : 30)); let o = 0; const s = (x) => { v.setUint16(o, x, true); o += 2; }, l = (x) => { v.setUint32(o, x, true); o += 4; };
      l(sr ? 0x02014b50 : 0x04034b50); if (sr) s(20); s(20); s(0x800); s(0); s(g); s(d); l(c); l(b.length); l(b.length); s(n.length); s(0); if (sr) { s(0); s(0); s(0); l(0); l(poz); } return new Uint8Array(v.buffer); };
    sp.push(nag(true), n); cz.push(nag(false), n, b); poz += 30 + n.length + b.length;
  }
  const dl = sp.reduce((a, x) => a + x.length, 0), k = new DataView(new ArrayBuffer(22));
  k.setUint32(0, 0x06054b50, true); k.setUint16(8, pliki.length, true); k.setUint16(10, pliki.length, true); k.setUint32(12, dl, true); k.setUint32(16, poz, true);
  return new Blob([...cz, ...sp, new Uint8Array(k.buffer)], { type: 'application/zip' });
}
