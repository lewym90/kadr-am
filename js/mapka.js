// Mapka pomieszczenia z góry. Przed pokazaniem pokoju to schemat (gdzie zwykle stanąć), a po nim prawdziwy układ:
// kierunek każdej rzeczy bierze się z kompasu i obrazu, a odległość z tego, gdzie stoi na podłodze. Ścian nie zgadujemy.
import { ogniskowa } from './wysokosc.js';
import * as OKNO from './okno.js';
import * as HY from '../am/hybryda.js';
const RAD = Math.PI / 180, NAZWY = { 51: 'kanapa', 76: 'łóżko', 10: 'stół', 99: 'stół', 168: 'stolik', 192: 'wanna', 154: 'sedes', 134: 'lodówka', 82: 'umywalka', 150: 'kuchenka', 38: 'telewizor' }, NA_PODLODZE = new Set([51, 76, 10, 99, 168, 192, 154, 134]);
const STOLY = new Set(['stół', 'stolik']), rodzina = (n) => (STOLY.has(n) ? 'stół' : n), roznica = (a, b) => ((b - a + 540) % 360) - 180;
// punkt obrazu (ułamki) → kierunek w stopniach względem środka kadru i odległość od miejsca na podłodze
function promien(x, y, W, H, { ob, pitch = 0, roll = 0 }, wys) {
  const f = ogniskowa(ob, H > W) * H, a = (x - 0.5) * W / f, b = (0.5 - y) * H / f, cr = Math.cos(roll * RAD), sr = Math.sin(roll * RAD), cp = Math.cos(pitch * RAD), sp = Math.sin(pitch * RAD);
  const X = a * cr + b * sr, y1 = -a * sr + b * cr, Z = cp - y1 * sp, Y = sp + y1 * cp; return { kat: Math.atan2(X, Z) / RAD, d: Y < -0.05 ? wys * Math.hypot(X, Z) / -Y : null };
}
// rzeczy z jednego spojrzenia: l to ramki z wykrywacza, c obraz
export function zKadru(l, c, poz, kier, wys) {
  const W = c.width, H = c.height, w = [], daj = (n, q, naPodlodze) => { const a = promien(q.x, q.y + q.h, W, H, poz, wys), b = promien(q.x + q.w, q.y + q.h, W, H, poz, wys), s = promien(q.x + q.w / 2, q.y + q.h, W, H, poz, wys), u = promien(q.x, q.y + q.h / 2, W, H, poz, wys).kat, v = promien(q.x + q.w, q.y + q.h / 2, W, H, poz, wys).kat; w.push({ n, p: q.p, kat: (kier + (u + v) / 2 + 720) % 360, sz: Math.abs(v - u), d: naPodlodze ? s.d : null, cale: q.x > 0.01 && q.x + q.w < 0.99 }); };
  for (const q of l) if (NAZWY[q.k] && q.p > 0.55 && q.w * q.h > (NA_PODLODZE.has(q.k) ? 0.012 : 0.004)) daj(NAZWY[q.k], q, NA_PODLODZE.has(q.k));
  const m = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H), o = OKNO.znajdz(HY.zmniejsz(m, 256));
  if (o) { const nr = new Uint8Array(o.W * o.H); for (let i = 0; i < nr.length; i++) { if (nr[i] || o.m[i] < 0.5) continue; const st = [i]; nr[i] = 1; let n = 0, x0 = o.W, x1 = 0, y0 = o.H, y1 = 0; while (st.length) { const j = st.pop(), x = j % o.W, y = j / o.W | 0; n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); for (const k of [x ? j - 1 : -1, x < o.W - 1 ? j + 1 : -1, j - o.W, j + o.W]) if (k >= 0 && k < nr.length && !nr[k] && o.m[k] >= 0.5) { nr[k] = 1; st.push(k); } }
    const q = { x: x0 / o.W, y: y0 / o.H, w: (x1 - x0 + 1) / o.W, h: (y1 - y0 + 1) / o.H, p: 0.9 }; if (n > nr.length * 0.012 && q.h > 0.12 && !l.some((t) => t.k === 38 && t.x < q.x + q.w && q.x < t.x + t.w && t.y < q.y + q.h && q.y < t.y + t.h)) daj('okno', q, false); } }
  return w;
}
// ta sama rzecz widziana w kilku spojrzeniach zostaje raz; lepsza jest ta, która mieści się w kadrze w całości
// kanapa bez pewnego rozmiaru może być fotelem, więc zostaje na mapce bez podpisu
export function polacz(l) {
  const w = []; for (const q of [...l].sort((a, b) => b.cale - a.cale || b.p - a.p)) { const s = w.find((r) => rodzina(r.n) === rodzina(q.n) && Math.abs(roznica(r.kat, q.kat)) < Math.max(18, (r.sz + q.sz) / 2 * 0.8)); if (s) { if (s.d === null && q.d !== null) s.d = q.d; } else w.push({ ...q }); }
  return w.slice(0, 9).map(({ n, kat, sz, d, cale }) => ({ n: n === 'kanapa' && !(cale && d && 2 * d * Math.tan(Math.min(80, sz / 2) * RAD) > 1.3) ? '' : n, kat: Math.round(kat), sz: Math.round(sz), d: d === null ? null : +Math.max(0.6, Math.min(7, d)).toFixed(1) }));
}
const TLO = '<rect width="320" height="230" rx="18" fill="#2A2520"/>', TY = (x, y, dx = 14, dy = 5) => `<circle cx="${x}" cy="${y}" r="9" fill="#E2B673" stroke="#14120f" stroke-width="3"/><text x="${x + dx}" y="${y + dy}" class="ty" ${dx < 0 ? 'text-anchor="end"' : ''}>Ty</text>`;
const svg = (t, s) => `<svg class="mapka" viewBox="0 0 320 230" role="img" aria-label="${t}">${TLO}${s}</svg>`;
const stozek = (x, y, kat, pol, r) => { const p = (k) => `${(x + Math.sin(k * RAD) * r).toFixed(1)} ${(y - Math.cos(k * RAD) * r).toFixed(1)}`; return `<path d="M${x} ${y}L${p(kat - pol)}A${r} ${r} 0 0 1 ${p(kat + pol)}Z" fill="#E2B67355" stroke="#E2B673" stroke-width="2" stroke-linejoin="round"/>`; };
// prawdziwa mapka; wybrany kadr patrzy zawsze w górę
export function mapka(o, kier, ob, pion) {
  if (!o?.length || kier == null) return ''; const D = Math.max(2.5, ...o.map((q) => q.d || 0)) + 0.4, pol = Math.atan((pion ? 0.375 : 0.6667) / ogniskowa(ob, pion)) / RAD;
  const P = o.map((q) => { const k = roznica(kier, q.kat), d = q.d ?? D; return { ...q, k, d, x: Math.sin(k * RAD) * d, y: -Math.cos(k * RAD) * d }; }), xs = [0, ...P.map((q) => q.x), -1, 1], ys = [0.3, ...P.map((q) => q.y), -D * 0.8];
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), s = Math.min(230 / (x1 - x0), 165 / (y1 - y0)), X = (v) => 160 + (v - (x0 + x1) / 2) * s, Y = (v) => 118 + (v - (y0 + y1) / 2) * s, ty = [X(0), Y(0)], zajete = [[ty[0] + 16, ty[1]]];
  const ksztalt = P.map((q) => { const sz = Math.max(16, Math.min(90, 2 * q.d * Math.tan(Math.min(60, q.sz / 2) * RAD) * s)), okno = q.n === 'okno', h = okno ? 6 : Math.max(12, Math.min(26, sz * 0.45)); q.h = h; return `<g transform="translate(${X(q.x).toFixed(1)} ${Y(q.y).toFixed(1)}) rotate(${q.k.toFixed(0)})"><rect x="${(-sz / 2).toFixed(1)}" y="${-h / 2}" width="${sz.toFixed(1)}" height="${h}" rx="${okno ? 3 : 5}" fill="${okno ? '#9FD0E8' : '#8C7A63'}"/></g>`; }).join('');
  const napisy = P.filter((q) => q.n).sort((a, b) => a.y - b.y).map((q) => { const x = Math.max(34, Math.min(286, X(q.x))); let y = Y(q.y) + (Y(q.y) < 40 ? q.h / 2 + 14 : -q.h / 2 - 6); for (let i = 0; i < 8 && zajete.some(([a, b]) => Math.abs(a - x) < 58 && Math.abs(b - y) < 14); i++) y += 14; y = Math.max(14, Math.min(222, y)); zajete.push([x, y]); return `<text x="${x.toFixed(0)}" y="${y.toFixed(0)}" text-anchor="middle"${q.n === 'okno' ? ' class="ok"' : ''}>${q.n}</text>`; }).join('');
  return svg('Mapka Twojego pokoju z góry', `${stozek(ty[0], ty[1], 0, Math.min(65, pol), Math.max(50, D * s * 0.92))}${ksztalt}${napisy}${TY(ty[0], ty[1])}`);
}
// schemat przed pokazaniem pokoju: tylko zasada, bez udawania, że znamy układ
const POKOJ = '<rect x="50" y="24" width="220" height="182" rx="4" fill="none" stroke="#D9C19A" stroke-width="7"/>', PROG = '<path d="M136 206h48" stroke="#2A2520" stroke-width="9"/>';
export function schemat(typ) {
  if (typ === 'widok') return ''; if (typ === 'przedpokoj' || typ === 'klatka') return svg('Stań na końcu korytarza i celuj wzdłuż', `<rect x="116" y="14" width="88" height="202" rx="4" fill="none" stroke="#D9C19A" stroke-width="7"/>${stozek(160, 194, 0, 13, 168)}${TY(160, 194)}`);
  if (['lazienka', 'wc', 'garderoba'].includes(typ)) return svg('Stań w progu i celuj na wprost', `${POKOJ}${PROG}${stozek(160, 206, 0, 33, 168)}${TY(160, 206)}`);
  if (typ === 'elewacja') return svg('Stań naprzeciw rogu budynku', `<rect x="96" y="26" width="128" height="78" rx="4" fill="#8C7A63"/>${stozek(52, 200, 38, 24, 165)}${TY(52, 200)}`);
  if (['ogrod', 'dzialka', 'balkon'].includes(typ)) return svg('Stań w rogu i celuj po przekątnej', `<rect x="50" y="24" width="220" height="182" rx="4" fill="none" stroke="#D9C19A" stroke-width="4" stroke-dasharray="10 8"/>${stozek(66, 190, 50, 30, 180)}${TY(66, 190, 14, 12)}`);
  return svg('Stań w rogu i celuj po przekątnej', `${POKOJ}${stozek(66, 190, 51, 33, 172)}${TY(66, 190, 14, 12)}`);
}
