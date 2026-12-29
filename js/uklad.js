// Porównywanie dwóch ujęć tego samego widoku: obrót, skala i przesunięcie.
export const plotno = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; return [c, g]; };

// ---------- wspólny układ: wycinek dowolnego zdjęcia obróconego o wielokrotność 90° ----------
export function wycinek(b, rot, x, y, w, W, H) { // x, y: lewy górny róg, w: szerokość; wszystko w pikselach zdjęcia już obróconego
  const [c, g] = plotno(W, H), bok = rot % 2, Wr = bok ? b.height : b.width, Hr = bok ? b.width : b.height, k = W / w;
  g.scale(k, k); g.translate(-x + Wr / 2, -y + Hr / 2); g.rotate(rot * Math.PI / 2); g.drawImage(b, -b.width / 2, -b.height / 2); return c;
}
export const wym = (b, rot) => (rot % 2 ? [b.height, b.width] : [b.width, b.height]);
export function maly(b, rot = 0, W = 160) { const [w, h] = wym(b, rot), sr = wycinek(b, rot, 0, 0, w, W * 6, Math.round(W * 6 * h / w)), H = Math.round(W * h / w), [, g] = plotno(W, H); g.drawImage(sr, 0, 0, W, H); const d = g.getImageData(0, 0, W, H).data, Y = new Float32Array(W * H); for (let i = 0; i < Y.length; i++) Y[i] = 0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2]; return { Y, W, H }; }
// gdzie w zdjęciu b leży środek kadru a: skala i przesunięcie w ułamkach szerokości (kadry różnią się polem widzenia i ruchem ręki)
export function dopasuj(a, b) {
  const pkt = []; for (let y = -0.21; y <= 0.211; y += 0.03) for (let x = -0.3; x <= 0.301; x += 0.03) pkt.push([x, y]);
  const pr = (m, x, y) => { const i = Math.round(m.W / 2 + x * m.W), j = Math.round(m.H / 2 + y * m.W); return i < 0 || j < 0 || i >= m.W || j >= m.H ? null : m.Y[j * m.W + i]; };
  const A = pkt.map(([x, y]) => pr(a, x, y)); let naj = { r: -2, s: 1, dx: 0, dy: 0 };
  const licz = (s, dx, dy) => { let n = 0, p = 0, q = 0, pp = 0, qq = 0, pq = 0; for (let i = 0; i < pkt.length; i++) { const u = A[i], v = pr(b, pkt[i][0] * s + dx, pkt[i][1] * s + dy); if (u === null || v === null) continue; n++; p += u; q += v; pp += u * u; qq += v * v; pq += u * v; } if (n < pkt.length * 0.8) return; const r = (pq - p * q / n) / Math.sqrt((pp - p * p / n) * (qq - q * q / n) + 1e-6); if (r > naj.r) naj = { r, s, dx, dy }; };
  for (let s = 0.6; s <= 1.6; s += 0.05) for (let dx = -0.16; dx <= 0.161; dx += 0.02) for (let dy = -0.16; dy <= 0.161; dy += 0.02) licz(s, dx, dy);
  const g = naj; for (const s of [-0.025, 0, 0.025]) for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) licz(g.s + s, g.dx + i * 0.006, g.dy + j * 0.006);
  return naj;
}
