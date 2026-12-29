// Wybiera zdjęcia do ogłoszenia: w każdym pomieszczeniu najpierw najlepiej ocenione, a kolejne tylko wtedy,
// gdy też jest dobre i pokazuje coś innego. Podobieństwo liczy z „odcisków” zdjęć, które daje model.
const ILE = { salon: 3, aneks: 2, kuchnia: 2, sypialnia: 2, dzieciecy: 2, gabinet: 1, lazienka: 2, wc: 1, przedpokoj: 1, garderoba: 1, balkon: 1, widok: 1, elewacja: 1, ogrod: 2, dzialka: 4, lokal: 4, klatka: 1, garaz: 1 };
export const ileNajwyzej = (typ, rodzaj, tryb) => (tryb === 'jedno' ? 1 : typ === 'elewacja' && rodzaj !== 'mieszkanie' ? 3 : ILE[typ] || 1);
export const TO_SAMO = 0.5; // próg z testu: ujęcia obrócone o najwyżej 15° są powyżej niego prawie zawsze
export function podobne(a, b) { if (!a || !b || a.length !== b.length) return 0; let s = 0, p = 0, q = 0; for (let i = 0; i < a.length; i++) { s += a[i] * b[i]; p += a[i] * a[i]; q += b[i] * b[i]; } return s / (Math.sqrt(p * q) || 1); }
// grupy: [{ typ, zdjecia: [{ id, pkt, kadr, odcisk }] }] w kolejności ogłoszenia; zawsze: id zdjęcia głównego
export function wybierzZdjecia(grupy, { rodzaj = 'mieszkanie', tryb = 'ogloszenie', zawsze = null } = {}) {
  const w = [], juz = grupy.flatMap((g) => g.zdjecia).filter((z) => z.id === zawsze);
  for (const g of grupy) {
    const l = g.zdjecia.filter((z) => Number.isFinite(z.pkt)), moje = l.filter((z) => z.id === zawsze), naj = Math.max(...l.map((z) => z.pkt)), kadr = Math.max(0, ...l.map((z) => z.kadr || 0)), n = ileNajwyzej(g.typ, rodzaj, tryb);
    while (moje.length < n) {
      let r = null, rw = -Infinity;
      for (const z of l) {
        if (moje.includes(z)) continue;
        const tu = Math.max(0, ...moje.map((q) => podobne(z.odcisk, q.odcisk))), obok = Math.max(0, ...juz.filter((q) => !moje.includes(q)).map((q) => podobne(z.odcisk, q.odcisk)));
        // bez odcisku nie wiadomo, czy to nie to samo ujęcie; drugie i trzecie zdjęcie musi się bronić samo; słabe szkodzi bardziej niż brak
        if (moje.length && (!z.odcisk || moje.some((q) => !q.odcisk) || tu >= TO_SAMO || obok >= TO_SAMO || z.pkt < Math.max(55, naj - 20) || z.kadr < Math.max(50, kadr - 35))) continue;
        const v = z.pkt - 25 * tu - 60 * Math.max(0, obok - TO_SAMO); if (v > rw) { rw = v; r = z; }
      }
      if (!r) break; moje.push(r); if (r.id !== zawsze) juz.push(r);
    }
    w.push(...moje.map((z) => z.id));
  }
  return w;
}
