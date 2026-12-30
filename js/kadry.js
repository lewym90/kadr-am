// Jedno spojrzenie szerokim obiektywem → wiele możliwych kadrów. Każdy liczymy tak, jakby telefon naprawdę się obrócił (poprawna perspektywa, prosty poziom),
// a potem ocenia je model. Nic tu nie jest zgadywane: pokazujemy tylko kadry, które widać na obrazie z aparatu.
import * as OKO from './oko.js';
import { ogniskowa } from './wysokosc.js';
const RAD = Math.PI / 180, kosz = document.createElement('canvas');
// widok z obrazu c zrobionego obiektywem ob przy pochyleniu pitch i przechyle roll → płótno W×H po obrocie o yaw stopni, obiektywem ob2, idealnie w poziomie; null, gdy brakuje obrazu
export function rzut(c, { ob, pitch = 0, roll = 0 }, yaw, ob2, W, H, wyn = document.createElement('canvas')) {
  const sk = Math.min(1, Math.max(W, H) * 2.2 / Math.max(c.width, c.height)), w = Math.round(c.width * sk), h = Math.round(c.height * sk); kosz.width = w; kosz.height = h;
  const g = kosz.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, w, h); const z = g.getImageData(0, 0, w, h).data;
  const f1 = ogniskowa(ob, h > w) * h, f2 = ogniskowa(ob2, H > W) * H, sy = Math.sin(yaw * RAD), cy = Math.cos(yaw * RAD), sp = Math.sin(pitch * RAD), cp = Math.cos(pitch * RAD), sr = Math.sin(roll * RAD), cr = Math.cos(roll * RAD);
  wyn.width = W; wyn.height = H; const go = wyn.getContext('2d', { willReadFrequently: true }), o = go.createImageData(W, H), d = o.data; let poza = 0;
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) {
    const X = (x + 0.5 - W / 2) / f2, Y = (H / 2 - y - 0.5) / f2; // promień w świecie: x w prawo, y w górę, z do przodu
    const wx = X * cy + sy, wz = -X * sy + cy, wy = Y, z1 = wz * cp + wy * sp, y1 = -wz * sp + wy * cp; if (z1 <= 0.01) { poza++; continue; } // odwrotność pochylenia aparatu
    const xr = wx * cr - y1 * sr, yr = wx * sr + y1 * cr, u = w / 2 + xr / z1 * f1 - 0.5, v = h / 2 - yr / z1 * f1 - 0.5;
    if (u < -1 || v < -1 || u > w || v > h) { poza++; continue; }
    const x0 = Math.max(0, Math.min(w - 2, u | 0)), y0 = Math.max(0, Math.min(h - 2, v | 0)), a = Math.max(0, Math.min(1, u - x0)), b = Math.max(0, Math.min(1, v - y0)), p = (y0 * w + x0) * 4, q = p + w * 4;
    for (let k = 0; k < 3; k++) d[i + k] = (z[p + k] * (1 - a) + z[p + 4 + k] * a) * (1 - b) + (z[q + k] * (1 - a) + z[q + 4 + k] * a) * b; d[i + 3] = 255;
  }
  if (poza > W * H * 0.02) return null; go.putImageData(o, 0, 0); return wyn;
}
// → [{ yaw, ob, y, pkt }] dla wszystkich kadrów, które mieszczą się w tym spojrzeniu
export async function sprawdz(c, poz, { zew = false, obiektywy = [1], co = 5, stop = () => false } = {}) {
  const w = [], pion = c.height > c.width, W = pion ? 240 : 320, H = pion ? 320 : 240;
  for (const ob of obiektywy) for (let k = 0; k <= 40; k += co) for (const yaw of k ? [k, -k] : [0]) {
    if (stop()) return w; const r = rzut(c, poz, yaw, ob, W, H) || (ob === poz.ob && !k ? c : null); if (!r) continue;
    const y = await OKO.ocen(r, zew); w.push({ yaw, ob, y, pkt: OKO.punkty(y, zew) });
  }
  return w;
}
