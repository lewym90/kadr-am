// Moja Agencja — wykrywanie pionów do „Wyrównaj” (ekran zdjęć oferty).
// Szuka długich, prostych odcinków bliskich pionu (framugi, narożniki ścian, szafy), a potem
// dobiera obrót i korektę pionów tak, żeby po przekształceniu z korekta.js były jak najbardziej
// pionowe. Krótkie i krzywe krawędzie (żyłki marmuru, fugi, tkaniny) odpadają, a odcinki
// niepasujące do reszty (np. fugi podłogi uciekające w głąb) nie przeważają nad ścianami.
import * as KZ from "./korekta.js";

const STOPIEN = Math.PI / 180;
// Zakres pionów z AM Oferty (od 1.18.5 ±0,8 — tyle co suwak w edytorze).
export const PMAX = KZ.ZAKRES.piony[1];

function szarosc(src, maks) {
  const sk = Math.min(1, maks / Math.max(src.width, src.height));
  const W = Math.max(8, Math.round(src.width * sk)), H = Math.max(8, Math.round(src.height * sk));
  const g = new Float32Array(W * H), d = src.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    // średnia z bloku źródła (zmniejszanie bez schodków)
    const x0 = Math.floor(x / sk), x1 = Math.max(x0 + 1, Math.floor((x + 1) / sk)), y0 = Math.floor(y / sk), y1 = Math.max(y0 + 1, Math.floor((y + 1) / sk));
    let s = 0, n = 0;
    for (let yy = y0; yy < Math.min(y1, src.height); yy++) for (let xx = x0; xx < Math.min(x1, src.width); xx++) {
      const q = (yy * src.width + xx) * 4; s += 0.299 * d[q] + 0.587 * d[q + 1] + 0.114 * d[q + 2]; n++;
    }
    g[y * W + x] = n ? s / n : 0;
  }
  return { g, W, H, sk };
}

function rozmyj(a, W, H) {
  const t = new Float32Array(a.length), o = new Float32Array(a.length), k = [1, 4, 6, 4, 1];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0; for (let i = -2; i <= 2; i++) s += k[i + 2] * a[y * W + Math.min(W - 1, Math.max(0, x + i))]; t[y * W + x] = s / 16; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0; for (let i = -2; i <= 2; i++) s += k[i + 2] * t[Math.min(H - 1, Math.max(0, y + i)) * W + x]; o[y * W + x] = s / 16; }
  return o;
}

// odcinki bliskie pionu: [{x1, y1, x2, y2, dl}] we współrzędnych zdjęcia źródłowego
export function odcinki(src, maks = 640) {
  const { g, W, H, sk } = szarosc(src, maks);
  // rozmycie: schodki na ukośnych krawędziach (JPEG, zmniejszanie) zamieniają się w gładkie skosy
  const b = rozmyj(rozmyj(g, W, H), W, H);
  const kat = new Float32Array(W * H), mag = new Float32Array(W * H);
  const tanMax = Math.tan(35 * STOPIEN);
  let suma = 0, ile = 0;
  for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
    const q = y * W + x;
    const gx = (b[q - W + 1] + 2 * b[q + 1] + b[q + W + 1]) - (b[q - W - 1] + 2 * b[q - 1] + b[q + W - 1]);
    const gy = (b[q + W - 1] + 2 * b[q + W] + b[q + W + 1]) - (b[q - W - 1] + 2 * b[q - W] + b[q - W + 1]);
    const m = Math.hypot(gx, gy);
    suma += m; ile++;
    if (Math.abs(gy) > Math.abs(gx) * tanMax) continue;
    mag[q] = m;
    kat[q] = Math.atan(gy / gx); // kąt krawędzi od pionu (stały dla obu kierunków przejścia)
  }
  const prog = Math.max(40, 2.2 * (suma / Math.max(1, ile)));
  // rozrost obszarów o podobnym kierunku krawędzi (jak w detektorze LSD)
  const odw = new Uint8Array(W * H), stos = new Int32Array(W * H), wynik = [];
  const tol = 6 * STOPIEN, minDl = 0.07 * Math.max(W, H);
  for (let q0 = 0; q0 < W * H; q0++) {
    if (odw[q0] || mag[q0] < prog) continue;
    let n = 0, sp = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, kRef = kat[q0], sk_ = 0;
    stos[sp++] = q0; odw[q0] = 1;
    while (sp) {
      const q = stos[--sp], x = q % W, y = (q - x) / W;
      n++; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; sk_ += kat[q]; kRef = sk_ / n;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const r = q + dy * W + dx;
        if (r < 0 || r >= W * H || odw[r] || mag[r] < prog * 0.6) continue;
        if (Math.abs(kat[r] - kRef) > tol) continue;
        odw[r] = 1; stos[sp++] = r;
      }
    }
    if (n < minDl) continue;
    // prosta przez obszar: główna oś rozkładu punktów
    const mx = sx / n, my = sy / n, cxx = sxx / n - mx * mx, cyy = syy / n - my * my, cxy = sxy / n - mx * my;
    const t = (cxx + cyy) / 2, dt = Math.sqrt(Math.max(0, ((cxx - cyy) / 2) ** 2 + cxy * cxy));
    const l1 = t + dt, l2 = t - dt;
    if (l1 <= 0) continue;
    const dl = Math.sqrt(12 * l1), szer = Math.sqrt(12 * Math.max(0, l2));
    if (dl < minDl || szer > 0.6 * dl) continue; // za krótki albo plama
    let vx = cxy, vy = l1 - cxx;
    if (Math.abs(vx) + Math.abs(vy) < 1e-9) { vx = 0; vy = 1; }
    const nn = Math.hypot(vx, vy); vx /= nn; vy /= nn;
    // pas równoległych linii (lamele, panele) zlewa się w szeroki obszar — wtedy kierunek
    // bierzemy ze średniego kierunku krawędzi, a taki odcinek waży mniej
    const szeroki = szer > 0.15 * dl;
    if (szeroki) { vx = Math.sin(-kRef); vy = Math.cos(-kRef); }
    if (Math.abs(vx) > Math.abs(vy) * tanMax) continue;
    const h = dl / 2;
    wynik.push({ x1: (mx - vx * h) / sk, y1: (my - vy * h) / sk, x2: (mx + vx * h) / sk, y2: (my + vy * h) / sk, dl: dl / sk, szeroki });
  }
  return wynik;
}

// koszt: odchylenie odcinków od pionu po przekształceniu (odporny — dalekie odchylenia liczą się stałą karą)
function koszt(seg, W, H, obrot, piony, granica) {
  const { F } = KZ.przeksztalcenie(W, H, { obrot, piony });
  let k = 0;
  for (const s of seg) {
    const [ax, ay] = KZ.zastosuj(F, s.x1, s.y1), [bx, by] = KZ.zastosuj(F, s.x2, s.y2);
    const kt = Math.atan2(bx - ax, by - ay); // 0 = pion
    const o = Math.abs(Math.atan(Math.tan(kt)));
    k += s.w * Math.min(o * o, granica * granica);
  }
  return k;
}

// { obrot, piony } dla „Wyrównaj”. Gdy nie ma kilku pewnych, długich pionów (np. same
// lamele albo rozmyte zdjęcie), zostaje wykrywanie z AM Oferty (punkt zbiegu, od 1.18.5).
// Pewne piony prostujemy w całości (zgłoszenie autora 28.11.2026) — przekształcenie
// z 1.18.4 przycina przy tym mniej niż dawny trapez.
export function wyrownanie(src) {
  const w = wyrownanieOdcinkami(src);
  if (w.zgodne) return w;
  const s = KZ.autoWyrownanie(src);
  return { obrot: s.obrot, piony: s.piony, odcinki: w.odcinki, zapasowe: true };
}

function wyrownanieOdcinkami(src) {
  const W = src.width, H = src.height;
  const seg = odcinki(src);
  const brak = { obrot: 0, piony: 0, odcinki: seg.length };
  if (seg.length < 2) return brak;
  const dlMaks = Math.max(...seg.map((s) => s.dl));
  for (const s of seg) s.w = (s.dl / dlMaks) ** 1.5 * (s.szeroki ? 0.5 : 1);
  // piony tylko, gdy są odcinki po obu stronach środka albo wyraźnie z jednej strony daleko od środka
  const xs = seg.map((s) => (s.x1 + s.x2) / 2 - W / 2);
  const rozpietosc = Math.max(...xs) - Math.min(...xs);
  const zPionami = rozpietosc > 0.3 * W;
  const granica = 4 * STOPIEN;
  let best = { obrot: 0, piony: 0, k: koszt(seg, W, H, 0, 0, granica) };
  const szukaj = (oOd, oDo, oKrok, pOd, pDo, pKrok) => {
    for (let o = oOd; o <= oDo + 1e-9; o += oKrok) for (let p = zPionami ? pOd : 0; p <= (zPionami ? pDo : 0) + 1e-9; p += pKrok) {
      const k = koszt(seg, W, H, o, p, granica);
      if (k < best.k - 1e-12) best = { obrot: o, piony: p, k };
    }
  };
  szukaj(-10, 10, 0.5, -PMAX, PMAX, 0.025);
  const { obrot: o0, piony: p0 } = best;
  szukaj(Math.max(-10, o0 - 0.5), Math.min(10, o0 + 0.5), 0.1, Math.max(-PMAX, p0 - 0.025), Math.min(PMAX, p0 + 0.025), 0.005);
  const { obrot: o1, piony: p1 } = best;
  szukaj(Math.max(-10, o1 - 0.1), Math.min(10, o1 + 0.1), 0.02, Math.max(-PMAX, p1 - 0.005), Math.min(PMAX, p1 + 0.005), 0.001);
  // ile odcinków potwierdza wynik — bez kilku zgodnych krawędzi nie ruszamy zdjęcia
  const { F } = KZ.przeksztalcenie(W, H, best);
  let zgodne = 0;
  for (const s of seg) {
    const [ax, ay] = KZ.zastosuj(F, s.x1, s.y1), [bx, by] = KZ.zastosuj(F, s.x2, s.y2);
    if (Math.abs(Math.atan((bx - ax) / (by - ay))) < 1.5 * STOPIEN) zgodne++;
  }
  if (zgodne < 2) return brak;
  const obrot = Math.round(best.obrot * 100) / 100, piony = Math.round(best.piony * 1000) / 1000;
  return { obrot: Math.abs(obrot) < 0.15 ? 0 : obrot, piony: Math.abs(piony) < 0.006 ? 0 : piony, odcinki: seg.length, zgodne };
}

// średnie odchylenie długich odcinków od pionu (w stopniach) — do oceny „krzywe” i do testów
export function odchylenie(src) {
  const seg = odcinki(src);
  if (!seg.length) return 0;
  let s = 0, w = 0;
  for (const g of seg) { const o = Math.abs(Math.atan((g.x2 - g.x1) / (g.y2 - g.y1))) / STOPIEN; s += o * g.dl; w += g.dl; }
  return s / w;
}
