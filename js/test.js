// Test aparatu: zwykły i szeroki obiektyw na tym samym widoku oraz zdjęcie z celowaniem w okno (czy da się uratować widok za szybą).
import * as K from './kamera.js';
import * as OKO from './oko.js';
import { ostroscPelna } from './analiza.js';
import { obraz, zPlotna } from './obrobka.js';
import { dopasuj, maly, plotno, wycinek, wym } from './uklad.js';

const okno = document.querySelector('#okno'), $ = (s) => okno.querySelector(s), czas = (ms) => new Promise((r) => setTimeout(r, ms));
const limit = (p, ms) => Promise.race([p, czas(ms).then(() => { throw new Error('Brak odpowiedzi'); })]);
const mpx = (w, h) => `${(w * h / 1e6).toFixed(1).replace('.', ',')} Mpx`;
let nr = 0, T = null, adresy = [];
const adres = (b) => { const u = URL.createObjectURL(b); adresy.push(u); return u; };
okno.addEventListener('close', () => { if (!T) return; nr++; T = null; if (document.querySelector('#aparat').hidden) K.wylacz(); adresy.forEach((u) => URL.revokeObjectURL(u)); adresy = []; });

const PW = 0.3; // szerokość porównywanego fragmentu
function miejsca(m) { // najjaśniejszy i najciemniejszy fragment kadru
  const w = Math.round(m.W * PW), h = Math.round(w * 0.75); let ja = [-1], ci = [999];
  for (let y = 0; y + h <= m.H; y += 4) for (let x = 0; x + w <= m.W; x += 4) { let s = 0, n = 0, u = 0; for (let j = y; j < y + h; j += 3) for (let i = x; i < x + w; i += 3) { const v = m.Y[j * m.W + i]; s += v; u += Math.max(0, v - 215) ** 2; n++; } s /= n; u = u / n + s / 50; if (u > ja[0]) ja = [u, x, y]; if (s < ci[0]) ci = [s, x, y]; }
  return [ja, ci].map(([, x, y]) => [(x + w / 2 - m.W / 2) / m.W, (y + h / 2 - m.H / 2) / m.W]);
}
function pomierz(c) { // na wspólnej skali 1600 px: ile kadru jest wypalone, szum w gładkich miejscach, szczegóły
  const g = c.getContext('2d', { willReadFrequently: true }), i = g.getImageData(0, 0, c.width, c.height), d = i.data; let b = 0; const N = c.width * c.height, szum = [];
  for (let p = 0; p < d.length; p += 4) if (d[p] > 249 && d[p + 1] > 249 && d[p + 2] > 249) b++;
  const G = (x, y) => d[(y * c.width + x) * 4 + 1];
  for (let y = 2; y < c.height - 18; y += 24) for (let x = 2; x < c.width - 18; x += 24) { let s = 0, m = 0; for (let j = 0; j < 16; j += 2) for (let k = 0; k < 16; k += 2) { const v = 4 * G(x + k, y + j) - G(x + k - 1, y + j) - G(x + k + 1, y + j) - G(x + k, y + j - 1) - G(x + k, y + j + 1); s += v * v; m += G(x + k, y + j); } if (m / 64 < 235 && m / 64 > 12) szum.push(Math.sqrt(s / 64 / 20)); }
  szum.sort((x, y) => x - y); return { wypalone: b / N * 100, szum: szum[szum.length >> 3] ?? 0, szczegoly: ostroscPelna(i) };
}

// ---------- przebieg ----------
export async function test(pamiec) {
  if (okno.open) okno.close(); const moj = ++nr; T = { wersje: [], fakty: [], moj };
  okno.innerHTML = `<h2>Test aparatu</h2><video id="tv" playsinline muted autoplay style="width:100%;aspect-ratio:4/3;object-fit:contain;background:#16130e;border-radius:16px;margin-top:12px"></video><ol class="ins"><li>Stań w jasnym pokoju tak, żeby w kadrze było okno i jakiś ciemny kąt.</li><li>Obróć telefon na bok. Najlepiej oprzyj go o coś albo postaw na statywie.</li><li>Dotknij przycisku i nie ruszaj się, aż poproszę o następny krok. Obiektywy zmienię sam.</li></ol><p id="t-stan" class="szary" role="status" style="min-height:1.4em"></p><div class="stos"><button class="glowny" id="t-start" disabled>Włączam aparat…</button><button class="drugi" id="t-bezokna" hidden>Nie mam okna, pomiń</button><button class="lacze" data-a="zamknij">Zamknij</button></div>`; okno.showModal(); okno.scrollTop = 0;
  try { pamiec.set('wroc', 'test'); await K.czujniki(); await K.zgody(); await K.wlacz($('#tv')); pamiec.set('wroc', ''); } catch (e) { pamiec.set('wroc', ''); if (moj === nr) { $('#t-stan').textContent = 'Nie mam dostępu do aparatu. Otwórz stronę w Safari i zezwól na aparat.'; $('#t-start').textContent = 'Aparat niedostępny'; } return; }
  if (moj !== nr) { K.wylacz(); return; }
  const b = $('#t-start'); b.disabled = false; b.textContent = 'Zrób test'; b.onclick = () => zdjecia(moj).catch((e) => { console.error(e); if (moj === nr) { $('#t-stan').textContent = `Test się przerwał: ${e.message}`; b.disabled = false; b.textContent = 'Spróbuj jeszcze raz'; } });
}
const wielkie = async (ic) => { const c = await limit(ic.getPhotoCapabilities(), 5000).catch(() => null); return c?.imageWidth?.max ? { imageWidth: c.imageWidth.max, imageHeight: c.imageHeight.max } : undefined; };
async function strzal(nazwa) { // jedno zdjęcie w największym rozmiarze, z czasem i faktami
  const ic = new ImageCapture(K.kamera.tor), r = await wielkie(ic), t = performance.now(), b = await limit(ic.takePhoto(r), 12000), ms = Math.round(performance.now() - t), i = await obraz(b), w = { b, w: i.width, h: i.height, ms }; i.close?.();
  T.fakty.push(`${nazwa}: ${w.w}×${w.h}, ${(b.size / 1e6).toFixed(1).replace('.', ',')} MB, ${ms} ms${r ? '' : ', rozmiar nieznany'}`); return w;
}
// ---------- czy program może sam sterować jasnością ----------
const jasnosc = () => { const c = K.klatka(160), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let s = 0; for (let i = 1; i < d.length; i += 4) s += d[i]; return Math.round(s / (d.length / 4)); };
const zoom = (v) => K.kamera.tor.applyConstraints({ advanced: [{ zoom: v }] });
async function sterowanie(st) {
  const l = [];
  for (const [n, u, wroc] of [['korekta jasności', { exposureCompensation: -2 }, { exposureCompensation: 0 }], ['punkt pomiaru', { pointsOfInterest: [{ x: 0.5, y: 0.5 }] }, null], ['ręczna jasność', { exposureMode: 'manual' }, { exposureMode: 'continuous' }], ['ręczna ostrość', { focusMode: 'manual' }, { focusMode: 'continuous' }], ['balans bieli', { whiteBalanceMode: 'manual' }, { whiteBalanceMode: 'continuous' }]]) {
    st(`Sprawdzam ustawienia: ${n}`); const a = jasnosc(); let w = 'przyjęte';
    try { await limit(K.kamera.tor.applyConstraints({ advanced: [u] }), 4000); await czas(700); const k = Object.keys(u)[0], us = K.kamera.tor.getSettings()[k]; w = us === undefined ? 'Safari nie zna' : `ustawione ${JSON.stringify(us)}`; } catch (e) { w = e.name; }
    l.push(`${n}: ${w}, jasność ${a}→${jasnosc()}`); if (wroc) await K.kamera.tor.applyConstraints({ advanced: [wroc] }).catch(() => {});
  }
  T.fakty.push(`Sterowanie: ${l.join('; ')}`);
}
// Zbliżenie na okno zmusza iPhone'a do ściemnienia; zaraz po powrocie do pełnego kadru jasność jeszcze przez chwilę zostaje.
async function sztuczka(st) {
  await zoom(1); await czas(1500); const w = [{ t: 'Okno: zwykłe zdjęcie', ...await strzal('Okno zwykłe') }];
  for (const v of [2, 4]) {
    st(`Próba ze zbliżeniem ${v}×`); const przed = jasnosc(); await zoom(v); await czas(1400); const blisko = jasnosc();
    if (v === 4) w.push({ t: 'Okno: zbliżenie 4×', ...await strzal('Okno zbliżone 4×') });
    await zoom(1); const b = await strzal(`Okno po powrocie z ${v}×`); if (v === 4) w.push({ t: 'Okno: po powrocie z 4×', ...b });
    await czas(1500); await zoom(v); await czas(1400); await zoom(1); const t0 = performance.now(), p = []; while (performance.now() - t0 < 1500) { p.push(`${Math.round(performance.now() - t0)}:${jasnosc()}`); await czas(120); }
    T.fakty.push(`Zbliżenie ${v}×: jasność przed ${przed}, w zbliżeniu ${blisko}, zdjęcie trwało ${b.ms} ms, powrót ${p.join(' ')}`);
  }
  return w;
}
async function zdjecia(moj) {
  const zyje = () => moj === nr, b = $('#t-start'), st = (t) => { if (zyje()) $('#t-stan').textContent = t; }; b.disabled = true; b.textContent = 'Nie ruszaj się'; T.wersje = []; T.fakty = []; T.szer = T.okno = null;
  if (!('ImageCapture' in window) || !ImageCapture.prototype.takePhoto) throw new Error('ta przeglądarka nie robi prawdziwych zdjęć');
  const zmien = async (o) => { await K.obiektyw(o); if (K.kamera.ob !== o) throw new Error(`Obiektyw ${o} się nie włączył`); await czas(1500); };
  try { const c = K.kamera.tor.getCapabilities?.() || {}; T.fakty.push(`Ustawienia aparatu: ${Object.entries(c).filter(([k]) => !/deviceId|groupId/.test(k)).map(([k, v]) => `${k} ${v?.max !== undefined ? `${v.min}–${v.max}` : Array.isArray(v) ? v.join('/') : v}`).join('; ')}`); } catch { /* starsze Safari */ }
  st('Zwykły obiektyw'); await zmien(1); if (!zyje()) return; T.wersje.push({ n: 'Zwykły obiektyw', ...await strzal('Zwykły 1×') }); if (!zyje()) return;
  if (K.kamera.zoomy.includes(0.5)) {
    st('Szeroki obiektyw'); await zmien(0.5); if (!zyje()) return; const w = await strzal('Szeroki 0,5×'); if (!zyje()) return; T.szer = w;
    // środek szerokiego zdjęcia pokazuje to samo co zwykły obiektyw, więc jakość można porównać uczciwie
    const i = await obraz(w.b), u = 0.62, c = wycinek(i, 0, i.width * (1 - u) / 2, i.height * (1 - u) / 2, i.width * u, Math.round(i.width * u), Math.round(i.height * u)); i.close?.(); T.wersje.push({ n: 'Szeroki obiektyw, środek', b: await zPlotna(c, 1e9, 0.96), w: c.width, h: c.height }); c.width = c.height = 0;
  } else T.fakty.push('Szeroki 0,5×: niedostępny');
  st('Sprawdzam, czy aparat nie gubi zdjęć'); await zmien(1); let zle = 0, suma = 0; for (let i = 0; i < 5 && zyje(); i++) { try { const ic = new ImageCapture(K.kamera.tor), t = performance.now(); await limit(ic.takePhoto(await wielkie(ic)), 12000); suma += performance.now() - t; } catch (e) { zle++; T.fakty.push(`Seria: ${e.message || e.name}`); if (K.kamera.tor?.readyState !== 'live') { K.wylacz(); await K.wlacz($('#tv')); } } } T.fakty.push(`Seria 5 zdjęć: nieudane ${zle}, średnio ${Math.round(suma / Math.max(1, 5 - zle))} ms`); if (!zyje()) return;
  await sterowanie(st); if (!zyje()) return;
  st('Zostań w tym samym miejscu. Obróć się tak, żeby okno było na samym środku obrazu.'); $('.ins').hidden = true; b.disabled = false; b.textContent = 'Okno jest na środku'; $('#t-bezokna').hidden = false;
  const dalej = async (zOknem) => { b.disabled = true; $('#t-bezokna').hidden = true;
    if (zOknem) { b.textContent = 'Nie ruszaj się'; try { T.okno = await sztuczka((t) => st(`${t}. Nie ruszaj się.`)); } catch (e) { T.fakty.push(`Okno: ${e.message || e.name}`); await zoom(1).catch(() => {}); } }
    if (!zyje()) return; st('Sprawdzam szybkość modelu'); const m = await Promise.race([OKO.wczytaj(), czas(25000).then(() => null)]); if (!zyje()) return;
    if (m) { const c = K.klatka(448), t = performance.now(); for (let i = 0; i < 5; i++) await OKO.ocen(c); T.fakty.push(`Model: ${Math.round((performance.now() - t) / 5)} ms na kadr`); } else T.fakty.push(m === false ? 'Model: nie wczytał się' : 'Model: jeszcze się wczytuje');
    T.fakty.push(`Pamięć: ${(await navigator.storage?.persisted?.().catch(() => false)) ? 'trwała' : 'telefon może ją wyczyścić'}`, `Czujnik położenia: ${K.czujnikZywy() ? 'działa' : 'brak'}`, navigator.userAgent.match(/Version\/[\d.]+|Chrome\/\d+/)?.[0] || ''); if (!zyje()) return; K.wylacz(); await wynik(moj); };
  const blad = (e) => { console.error(e); if (zyje()) okno.innerHTML = `<h2>Nie udało się porównać zdjęć</h2><p>${[e.message, ...T.fakty].map(esc).join('<br>')}</p><div class="stos"><button class="drugi" data-a="test">Powtórz test</button><button class="lacze" data-a="zamknij">Zamknij</button></div>`; };
  b.onclick = () => dalej(true).catch(blad); $('#t-bezokna').onclick = () => dalej(false).catch(blad);
}
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), l1 = (v) => v.toFixed(1).replace('.', ',');

async function wynik(moj) {
  okno.innerHTML = '<h2>Porównuję zdjęcia</h2><p style="display:grid;justify-items:center"><i class="kreci duzy"></i></p>'; await czas(60);
  let a = null, gdzie = null;
  for (const w of T.wersje) {
    const i = await obraz(w.b); if (moj !== nr) return; let d = { s: 1, dx: 0, dy: 0, r: 1 }, rot = 0;
    if (!a) { a = maly(i); gdzie = miejsca(a); }
    else { const bok = (i.width > i.height) !== (a.W > a.H), pr = (bok ? [1, 3] : [0, 2]).map((r) => [r, dopasuj(a, maly(i, r))]).sort((x, y) => y[1].r - x[1].r)[0]; if (pr[1].r > 0.45) [rot, d] = pr; else { w.inny = true; rot = bok ? 1 : 0; } }
    const [W, H] = wym(i, rot); w.pasuje = d.r;
    w.p = gdzie.map(([x, y]) => { const s = PW * d.s * W; return wycinek(i, rot, W / 2 + (x * d.s + d.dx) * W - s / 2, H / 2 + (y * d.s + d.dy) * W - s * 0.375, s, 720, 540); });
    // miary tylko z tej samej części widoku, inaczej szerszy kadr oszukuje
    const sz = d.s * W; w.m = pomierz(wycinek(i, rot, W / 2 + d.dx * W - sz / 2, H / 2 + d.dy * W - sz * a.H / a.W / 2, sz, 1600, Math.round(1600 * a.H / a.W)));
    w.cale = wycinek(i, rot, 0, 0, W, 720, Math.round(720 * H / W)); i.close?.();
  }
  const [f, sz] = T.wersje, zdanie = !sz ? 'Szeroki obiektyw nie jest dostępny w Safari.' : sz.inna ? '' : `Szeroki obiektyw ma ${l1(sz.m.szczegoly / Math.max(0.1, f.m.szczegoly) * 100).replace(/,\d/, '')}% szczegółów zwykłego.`, zd2 = '';
  const calosc = async (t, w) => { if (!w) return ''; const i = await obraz(w.b), c = wycinek(i, 0, 0, 0, i.width, 720, Math.round(720 * i.height / i.width)); w.cale = c; w.m = pomierz(wycinek(i, 0, 0, 0, i.width, 1600, Math.round(1600 * i.height / i.width))); i.close?.(); return `<h3 style="margin:20px 0 8px">${t}</h3><img alt="" src="${adres(await zPlotna(c, 1e9, 0.9))}" style="width:100%;border-radius:12px;display:block">`; };
  const dod = await calosc('Cały szeroki kadr', T.szer);
  let okna = ''; for (const o of T.okno || []) okna += await calosc(o.t, o);
  const kafel = async (w, c) => `<div><img alt="" src="${adres(await zPlotna(c, 1e9, 0.9))}" style="width:100%;border-radius:12px;display:block"><p style="margin:6px 2px 0"><b>${w.n}</b></p></div>`;
  const siatka = async (t, ktory) => `<h3 style="margin:20px 0 8px">${t}</h3><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:12px">${(await Promise.all(T.wersje.map((w) => kafel(w, ktory(w))))).join('')}</div>`;
  const html = `<h2>Wynik testu</h2><p>${zdanie}${zd2}</p>${T.wersje.some((w) => w.inny) ? '<p class="uwaga">Jedno zdjęcie pokazuje inny widok, więc jego wycinki mogą nie pasować.</p>' : ''}<p>Zapisz wynik jako obraz i wyślij go Claude’owi na czat.</p>${await siatka('Okno albo najjaśniejsze miejsce', (w) => w.p[0])}${await siatka('Ciemny kąt', (w) => w.p[1])}${dod}${okna}<details style="margin-top:18px"><summary>Dane dla Claude’a</summary><p class="szary">${T.wersje.map((w) => `${w.n}: ${mpx(w.w, w.h)}, wypalone ${l1(w.m.wypalone)}%, szum ${l1(w.m.szum)}, szczegóły ${l1(w.m.szczegoly)}`).concat(T.fakty).filter(Boolean).map(esc).join('<br>')}</p></details><div class="stos"><button class="glowny" id="t-zapisz">Zapisz wynik jako obraz</button><button class="drugi" data-a="test">Powtórz test</button><button class="lacze" data-a="zamknij">Zamknij</button></div>`;
  const kartka = await zPlotna(arkusz(), 1e9, 0.9); if (moj !== nr) return; okno.innerHTML = html; okno.scrollTop = 0;
  $('#t-zapisz').onclick = () => zapisz(kartka).catch((e) => { if (e.name !== 'AbortError') $('#t-zapisz').textContent = 'Nie udało się, spróbuj ponownie'; });
}
function arkusz() { // jeden obraz do wysłania na czat
  const S = 700, w = 3 * S + 40, wiersz = 600, dodatki = [[['Cały szeroki kadr', T.szer]], (T.okno || []).map((o) => [o.t, o])].map((d) => d.filter(([, x]) => x?.cale)).filter((d) => d.length), rz = T.wersje.length + dodatki.length;
  const [, pom] = plotno(1, 1); pom.font = '24px Archivo, sans-serif'; const linie = T.fakty.filter(Boolean).flatMap((t) => { const l = ['']; for (const q of t.split(' ')) { if (pom.measureText(`${l.at(-1)} ${q}`).width > w - 40) l.push(''); l[l.length - 1] += (l.at(-1) ? ' ' : '') + q; } return l; });
  const [c, g] = plotno(w, rz * wiersz + 40 + linie.length * 34); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#1F1D1A';
  const rys = (k, j, y) => { const s = Math.min(S / k.width, 525 / k.height); g.drawImage(k, 10 + j * (S + 10), y + 56, k.width * s, k.height * s); }, miary = (v) => `wypalone ${l1(v.m.wypalone)}%, szum ${l1(v.m.szum)}, szczegóły ${l1(v.m.szczegoly)}`;
  T.wersje.forEach((v, i) => { const y = i * wiersz; g.font = '600 28px Archivo, sans-serif'; g.fillText(`${v.n}: ${v.w}×${v.h}, ${miary(v)}, zgodność ${v.pasuje.toFixed(2).replace('.', ',')}`, 10, y + 38); [v.cale, ...v.p].forEach((k, j) => rys(k, j, y)); });
  dodatki.forEach((d, r) => d.forEach(([t, v], j) => { const y = (T.wersje.length + r) * wiersz; g.font = '600 24px Archivo, sans-serif'; g.fillText(`${t}: ${miary(v)}`, 10 + j * (S + 10), y + 38, S); rys(v.cale, j, y); }));
  g.font = '24px Archivo, sans-serif'; linie.forEach((t, i) => g.fillText(t, 10, rz * wiersz + 34 + i * 34)); return c;
}
async function zapisz(b) {
  const nz = 'kadr-am-test-aparatu.jpg', f = new File([b], nz, { type: 'image/jpeg' });
  if (!window.claude && navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f] });
  else { const d = await window.claude?.use('downloads'); if (d) await d.save({ filename: nz, data: b }); else { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nz; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); } }
  if ($('#t-zapisz')) $('#t-zapisz').textContent = 'Zapisane';
}
