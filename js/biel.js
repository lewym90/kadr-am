// Ściąga żółty zafarb od lamp. Punktem odniesienia są najmniej żółte jasne, gładkie powierzchnie (sufit, biała ściana, framugi):
// jeśli nawet one są żółte, winne jest światło. Gdy choć część z nich jest biała, żółta jest ściana i zostaje żółta.
const LIN = new Float32Array(256); for (let i = 0; i < 256; i++) { const c = i / 255; LIN[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }
const q = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116), qi = (t) => (t > 0.206893 ? t * t * t : (t - 16 / 116) / 7.787);
const gam = (c) => 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055), gl = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
function lab(r, g, b) { const R = LIN[r], G = LIN[g], B = LIN[b], X = (0.412453 * R + 0.35758 * G + 0.180423 * B) / 0.950456, Y = 0.212671 * R + 0.71516 * G + 0.072169 * B, Z = (0.019334 * R + 0.119193 * G + 0.950227 * B) / 1.088754, y = q(Y); return [116 * y - 16, 500 * (q(X) - y), 200 * (y - q(Z))]; }
export const CEL = 8, OD = 10; // zostaje lekko ciepło, bo wieczorne wnętrze idealnie białe wygląda sztucznie; poniżej progu nic nie ruszamy
// mały obraz (ok. 256 px) → { a, b }: ile odjąć; { a: 0, b: 0 } gdy zafarbu nie ma
function gladkie(m) {
  const { data: d, width: W, height: H } = m, KX = 8, KY = 6, pal = new Uint16Array(KX * KY), il = new Uint16Array(KX * KY), P = [];
  const kom = (x, y) => Math.min(KY - 1, (y * KY / H) | 0) * KX + Math.min(KX - 1, (x * KX / W) | 0);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, k = kom(x, y); il[k]++; if (d[i] > 249 && d[i + 1] > 246 && d[i + 2] > 235) pal[k]++; }
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const k = kom(x, y); if (pal[k] > il[k] * 0.12) continue; // okolica okna ma inne światło
    const i = (y * W + x) * 4, g = d[i + 1]; if (Math.abs(g - d[i - 3]) + Math.abs(g - d[i + 5]) + Math.abs(g - d[i + 1 - W * 4]) + Math.abs(g - d[i + 1 + W * 4]) > 14) continue;
    const [L, a, b] = lab(d[i], d[i + 1], d[i + 2]); if (L > 50 && L < 97) P.push([L, a, b]);
  }
  if (P.length < W * H * 0.03) return null;
  const jas = P.map((p) => p[0]).sort((x, y) => x - y), prog = Math.max(50, jas[Math.floor(jas.length * 0.35)]), J = P.filter((p) => p[0] >= prog).sort((x, y) => x[2] - y[2]);
  return J;
}
const najmniejZolte = (J) => {
  const od = J.slice(Math.floor(J.length * 0.05), Math.max(Math.floor(J.length * 0.05) + 1, Math.floor(J.length * 0.3))), sr = (n) => od.reduce((s, p) => s + p[n], 0) / od.length; return [sr(1), sr(2)];
};
export function zafarb(m) {
  const J = gladkie(m); if (!J) return { a: 0, b: 0 }; const [a, b] = najmniejZolte(J);
  if (b <= OD) return { a: 0, b: 0, biel: b };
  return { b: Math.min(26, b - CEL) * gl((b - OD) / 4 + 0.35), a: Math.min(12, Math.max(0, a + 0.5)), biel: b, roz: a }; // lampa dodaje też czerwień; sama żółć mniej dałaby różowe ściany
}
// odejmuje zafarb tylko tam, gdzie jest ciepło: światło dzienne z okna nie robi się niebieskie
export function odzolc(img, z) {
  if (!z.a && !z.b) return img; return przelicz(img, (L, A, B) => {
    const w = gl((B - 1) / 9) * gl(L / 12) * (1 - 0.7 * gl((L - 86) / 12)); // świecąca lampa zostaje ciepła, a nic nie przechodzi na drugą stronę bieli
    return [A - Math.min(z.a * w, Math.max(0, A + 1)), z.b < 0 ? B - z.b * gl(L / 12) * (1 - gl((L - 90) / 10)) : B - Math.min(z.b * w, Math.max(0, B - (z.dol ?? 4)))];
  });
}
// ---------- jednakowe kolory w całym mieszkaniu ----------
// odcień jasnych ścian i sufitu na gotowym zdjęciu → { a, b } albo null, gdy nie ma na co patrzeć
export function odcien(m) { const J = gladkie(m); if (!J) return null; const [a, b] = najmniejZolte(J), med = (n) => { const l = J.map((p) => p[n]).sort((x, y) => x - y); return l[l.length >> 1]; }; return { a: (a + med(1)) / 2, b: (b + med(2)) / 2 }; }
// lista odcieni → lista przesunięć do wspólnego odcienia. Małych różnic nie ruszamy, a przy dużych to raczej malowana ściana niż światło, więc odpuszczamy.
export function wspolny(l) {
  const zn = l.filter(Boolean); if (zn.length < 3) return l.map(() => null);
  const sr = (k, od, d) => { const t = zn.map((x) => x[k]).sort((x, y) => x - y), n = t.length >> 1; return Math.max(od, Math.min(d, t.length % 2 ? t[n] : (t[n] + t[n - 1]) / 2)); }, T = { a: sr('a', -1, 4), b: sr('b', 3, 10) };
  return l.map((x) => { if (!x) return null; const a = T.a - x.a, b = T.b - x.b, o = Math.hypot(a, b), w = o > 1.5 ? (o - 1.5) / o * 0.9 * Math.max(0, Math.min(1, (15 - o) / 6)) : 0; return { a: Math.max(-3, Math.min(3, a * w)), b: Math.max(-7, Math.min(7, b * w)) }; });
}
// przesuwa odcień: szarości i biel w całości, nasycone kolory (kanapa, obraz) prawie wcale
export const przesun = (img, t) => (!t || Math.hypot(t.a, t.b) < 0.3 ? img : przelicz(img, (L, A, B) => { const w = gl(L / 15) * (1 - gl((L - 92) / 8)) * (1 - 0.7 * gl((Math.hypot(A, B) - 14) / 26)); return [A + t.a * w, B + t.b * w]; }));
function przelicz(img, f) {
  const s = img.data, n = s.length, o = new Uint8ClampedArray(n), N = 33, T = new Float32Array(N * N * N * 3);
  for (let r = 0, t = 0; r < N; r++) for (let g = 0; g < N; g++) for (let b = 0; b < N; b++, t += 3) { // tablica kolorów: pełne liczenie raz, potem szybkie odczyty
    const [L, A, B] = lab(Math.min(255, r * 8), Math.min(255, g * 8), Math.min(255, b * 8)), fy = (L + 16) / 116, [A2, B2] = f(L, A, B), X = qi(fy + A2 / 500) * 0.950456, Y = qi(fy), Z = qi(fy - B2 / 200) * 1.088754;
    T[t] = gam(Math.max(0, 3.240479 * X - 1.53715 * Y - 0.498535 * Z)); T[t + 1] = gam(Math.max(0, -0.969256 * X + 1.875992 * Y + 0.041556 * Z)); T[t + 2] = gam(Math.max(0, 0.055648 * X - 0.204043 * Y + 1.057311 * Z));
  }
  for (let i = 0; i < n; i += 4) {
    const r = s[i] / 8, g = s[i + 1] / 8, b = s[i + 2] / 8, r0 = r | 0, g0 = g | 0, b0 = b | 0, x = r - r0, y = g - g0, v = b - b0, p = ((r0 * N + g0) * N + b0) * 3, dr = N * N * 3, dg = N * 3;
    for (let c = 0; c < 3; c++) { const q0 = p + c, A = T[q0] * (1 - v) + T[q0 + 3] * v, B = T[q0 + dg] * (1 - v) + T[q0 + dg + 3] * v, C = T[q0 + dr] * (1 - v) + T[q0 + dr + 3] * v, D = T[q0 + dr + dg] * (1 - v) + T[q0 + dr + dg + 3] * v; o[i + c] = (A * (1 - y) + B * y) * (1 - x) + (C * (1 - y) + D * y) * x; }
    o[i + 3] = 255;
  }
  return { data: o, width: img.width, height: img.height };
}
