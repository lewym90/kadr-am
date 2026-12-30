// Zachowuje widok za oknem. Obróbka rozjaśnia ciemny pokój i przy okazji wybiela okno, choć aparat uchwycił drzewa i niebo.
// Gdy okno jest dużo jaśniejsze od pokoju, bierzemy je z oryginału. W jasnym, równo oświetlonym pokoju nie robi nic.
const PEWNE = 0.7;
const gl = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t)), jas = (d, i) => (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
function rozmyj(p, W, H, r) { // średnia z kwadratu, dwa przejścia
  const t = new Float32Array(p.length);
  for (let y = 0; y < H; y++) { let s = 0, n = 0; for (let x = -r; x < W; x++) { if (x + r < W) { s += p[y * W + x + r]; n++; } if (x - r - 1 >= 0) { s -= p[y * W + x - r - 1]; n--; } if (x >= 0) t[y * W + x] = s / n; } }
  for (let x = 0; x < W; x++) { let s = 0, n = 0; for (let y = -r; y < H; y++) { if (y + r < H) { s += t[(y + r) * W + x]; n++; } if (y - r - 1 >= 0) { s -= t[(y - r - 1) * W + x]; n--; } if (y >= 0) p[y * W + x] = s / n; } }
  return p;
}
// maly: oryginał ok. 256 px → { m: maska, W, H, prog } albo null
export function znajdz(maly) {
  const { data: d, width: W, height: H } = maly, N = W * H, Y = new Float32Array(N); for (let i = 0; i < N; i++) Y[i] = jas(d, i * 4);
  const s = Float32Array.from(Y).sort(), pokoj = s[N * 0.45 | 0], prog = Math.max(0.58, pokoj + 0.3); if (pokoj > 0.5) return null;
  // zwarte jasne plamy; małe (lampki, odbicia) zostają takie, jak po obróbce
  const nr = new Int32Array(N), m = new Float32Array(N), st = []; let k = 0, jest = false;
  for (let i = 0; i < N; i++) { if (nr[i] || Y[i] < prog + 0.04) continue; k++; const l = [i]; st.push(i); nr[i] = k;
    while (st.length) { const j = st.pop(), x = j % W; for (const q of [x ? j - 1 : -1, x < W - 1 ? j + 1 : -1, j - W, j + W]) if (q >= 0 && q < N && !nr[q] && Y[q] >= prog + 0.04) { nr[q] = k; st.push(q); l.push(q); } }
    if (l.length < N * 0.004) continue; let ost = 0; for (const j of l) if (Y[j] > prog + 0.16) ost++; if (ost < l.length * 0.35) continue;
    // okno kończy się ostro na ramie; światło na ścianie i poświata lampy gasną stopniowo i zostają takie, jak po obróbce
    let kr = 0, ostre = 0; for (const j of l) { const x = j % W, y = j / W | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = x + dx, v = y + dy, u3 = x + dx * 3, v3 = y + dy * 3; if (u3 < 0 || v3 < 0 || u3 >= W || v3 >= H || nr[v * W + u] === k) continue; kr++; let min = 1; for (const z of [1, 2, 3]) min = Math.min(min, Y[(y + dy * z) * W + x + dx * z]); if (Y[j] - min > 0.2) ostre++; } }
    if (!kr || ostre < kr * PEWNE) continue; for (const j of l) m[j] = 1; jest = true; }
  if (!jest) return null; rozmyj(m, W, H, 3); for (let i = 0; i < N; i++) m[i] = Math.min(1, m[i] * 3); return { m: rozmyj(m, W, H, 2), W, H, prog };
}
// org: przed rozjaśnieniem, po: rozjaśnione (te same wymiary); zmienia „po”
export function zachowaj(org, po, o) {
  if (!o) return po; const { data: a, width: W, height: H } = org, b = po.data, sx = o.W / W, sy = o.H / H;
  for (let y = 0; y < H; y++) { const v = Math.min(o.H - 1.001, Math.max(0, (y + 0.5) * sy - 0.5)), y0 = v | 0, fy = v - y0;
    for (let x = 0; x < W; x++) { const u = Math.min(o.W - 1.001, Math.max(0, (x + 0.5) * sx - 0.5)), x0 = u | 0, fx = u - x0, p = y0 * o.W + x0, m = (o.m[p] * (1 - fx) + o.m[p + 1] * fx) * (1 - fy) + (o.m[p + o.W] * (1 - fx) + o.m[p + o.W + 1] * fx) * fy; if (m < 0.01) continue;
      const i = (y * W + x) * 4, w = m * gl((jas(a, i) - o.prog + 0.12) / 0.2) * 0.85; if (w < 0.01) continue; for (let c = 0; c < 3; c++) b[i + c] = b[i + c] * (1 - w) + a[i + c] * w; } }
  return po;
}
