// Test aparatu: zwykły i szeroki obiektyw na tym samym widoku oraz zdjęcie z celowaniem w okno (czy da się uratować widok za szybą).
import * as K from './kamera.js';
import * as OKO from './oko.js';
import { ostroscPelna } from './analiza.js';
import { obraz, zPlotna } from './obrobka.js';
import { ciemnoNaDworze } from './ujecia.js';
import { dopasuj, maly, plotno, wycinek, wym } from './uklad.js';

const okno = document.querySelector('#okno'), $ = (s) => okno.querySelector(s), czas = (ms) => new Promise((r) => setTimeout(r, ms));
const limit = (p, ms) => Promise.race([p, czas(ms).then(() => { throw new Error('Brak odpowiedzi'); })]);
let nr = 0, T = null;
okno.addEventListener('close', () => { okno.classList.remove('t-pelny', 't-bez'); if (!T) return; nr++; T = null; if (document.querySelector('#aparat').hidden) K.wylacz(); });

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
// Jeden ekran = jedno polecenie = jeden duży przycisk. Wszystko poza tym robi się samo.
const ekran = (tresc, guzik = '', podglad = false) => { okno.innerHTML = `${podglad ? '<div class="t-obraz"><video id="tv" playsinline muted autoplay></video><i></i></div>' : ''}<div class="t-tresc">${tresc}<div class="stos">${guzik}<button class="lacze" data-a="zamknij">Przerwij</button></div></div>`; okno.classList.add('t-pelny'); okno.classList.toggle('t-bez', !podglad); if (!okno.open) okno.showModal(); okno.scrollTop = 0; };
export async function test(pamiec) {
  if (okno.open) okno.close(); const moj = ++nr; T = { wersje: [], fakty: [], moj };
  ekran('<h2>Ustaw okno w złotej ramce</h2><p>Stań w pokoju, telefon trzymaj bokiem i oprzyj go o coś. Potem dotknij START.</p>' + (ciemnoNaDworze() ? '<p class="szary">Na dworze jest ciemno. Test okna ma sens tylko za dnia, najlepiej w słońcu.</p>' : ''), '<button class="glowny" id="t-start" disabled>Włączam aparat…</button>', true);
  try { pamiec.set('wroc', 'test'); await K.czujniki(); await K.zgody(); await K.wlacz($('#tv')); pamiec.set('wroc', ''); } catch { pamiec.set('wroc', ''); if (moj === nr) ekran('<h2>Aparat jest zablokowany</h2><p>Dotknij przycisku. Gdy telefon zapyta o aparat, wybierz „Pozwól”.</p>', '<button class="glowny" data-a="test">Spróbuj jeszcze raz</button>'); return; }
  if (moj !== nr) { K.wylacz(); return; }
  const b = $('#t-start'); b.disabled = false; b.textContent = 'START';
  b.onclick = async () => {
    $('.t-tresc').innerHTML = '<h2>Nie ruszaj telefonem</h2><p>Obraz będzie się sam przybliżał i oddalał. Tak ma być.</p><div class="postep"><i id="t-pasek" style="transform:scaleX(0)"></i></div><p class="szary" id="t-ile" role="status">Jeszcze około 40 sekund</p>';
    const od = performance.now(), zegar = setInterval(() => { const e = $('#t-pasek'); if (!e) return; const t = (performance.now() - od) / 1000; e.style.transform = `scaleX(${Math.min(0.96, t / 42)})`; $('#t-ile').textContent = t < 38 ? `Jeszcze około ${Math.max(5, Math.ceil((42 - t) / 5) * 5)} sekund` : 'Jeszcze chwila'; }, 500);
    try { await zdjecia(moj); } catch (e) { console.error(e); T?.fakty.push(`PRZERWANE: ${e.message || e.name}`); } finally { clearInterval(zegar); }
    if (moj !== nr) return; K.wylacz();
    try { await porownaj(moj); } catch (e) { console.error(e); T?.fakty.push(`PORÓWNANIE: ${e.message || e.name}`); }
    if (moj !== nr) return; koniec(await zPlotna(arkusz(), 1e9, 0.9));
  };
}
function koniec(kartka) { // zawsze ten sam finał, także po błędzie: jeden obraz do wysłania
  ekran('<h2>Gotowe, możesz ruszyć telefonem</h2><p>Dotknij przycisku, a na liście, która się pokaże, wybierz <b>Zachowaj obraz</b>.</p>', '<button class="glowny" id="t-zapisz">Zapisz wynik w Zdjęciach</button>');
  $('#t-zapisz').onclick = () => zapisz(kartka).then(() => {
    okno.innerHTML = '<div class="t-tresc"><h2>Teraz wyślij to Claude’owi</h2><ol class="ins"><li>Otwórz czat z Claude’em.</li><li>Dotknij <b>+</b> obok miejsca, w którym piszesz.</li><li>Wybierz <b>ostatnie zdjęcie</b> ze Zdjęć i wyślij.</li></ol><div class="stos"><button class="glowny" data-a="zamknij">Zrobione</button><button class="lacze" id="t-znow">Nie zapisało się, pokaż jeszcze raz</button></div></div>'; $('#t-znow').onclick = () => koniec(kartka);
  }, (e) => { if (e.name !== 'AbortError') $('.t-tresc p').innerHTML = 'Nie udało się. Dotknij przycisku jeszcze raz.'; });
}
const wielkie = async (ic) => { const c = await limit(ic.getPhotoCapabilities(), 5000).catch(() => null); return c?.imageWidth?.max ? { imageWidth: c.imageWidth.max, imageHeight: c.imageHeight.max } : undefined; };
async function strzal(nazwa) { // jedno zdjęcie w największym rozmiarze, z czasem i faktami
  const ic = new ImageCapture(K.kamera.tor), r = await wielkie(ic), t = performance.now(), b = await limit(ic.takePhoto(r), 12000), ms = Math.round(performance.now() - t), i = await obraz(b), w = { b, w: i.width, h: i.height, ms }; i.close?.();
  T.fakty.push(`${nazwa}: ${w.w}×${w.h}, ${(b.size / 1e6).toFixed(1).replace('.', ',')} MB, ${ms} ms${r ? '' : ', rozmiar nieznany'}`); return w;
}
// ---------- czy program może sam sterować jasnością ----------
const jasnosc = () => { const c = K.klatka(160), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let s = 0; for (let i = 1; i < d.length; i += 4) s += d[i]; return Math.round(s / (d.length / 4)); };
const zoom = (v) => K.kamera.tor.applyConstraints({ advanced: [{ zoom: v }] });
async function sterowanie() {
  const l = [];
  for (const [n, u, wroc] of [['korekta jasności', { exposureCompensation: -2 }, { exposureCompensation: 0 }], ['punkt pomiaru', { pointsOfInterest: [{ x: 0.5, y: 0.5 }] }, null], ['ręczna jasność', { exposureMode: 'manual' }, { exposureMode: 'continuous' }], ['ręczna ostrość', { focusMode: 'manual' }, { focusMode: 'continuous' }], ['balans bieli', { whiteBalanceMode: 'manual' }, { whiteBalanceMode: 'continuous' }]]) {
    const a = jasnosc(); let w = 'przyjęte';
    try { await limit(K.kamera.tor.applyConstraints({ advanced: [u] }), 4000); await czas(700); const k = Object.keys(u)[0], us = K.kamera.tor.getSettings()[k]; w = us === undefined ? 'Safari nie zna' : `ustawione ${JSON.stringify(us)}`; } catch (e) { w = e.name; }
    l.push(`${n}: ${w}, jasność ${a}→${jasnosc()}`); if (wroc) await K.kamera.tor.applyConstraints({ advanced: [wroc] }).catch(() => {});
  }
  T.fakty.push(`Sterowanie: ${l.join('; ')}`);
}
// Zbliżenie na okno zmusza iPhone'a do ściemnienia; zaraz po powrocie do pełnego kadru jasność jeszcze przez chwilę zostaje.
async function sztuczka() {
  await zoom(1); await czas(1500); const w = [{ t: 'Okno: zwykłe zdjęcie', ...await strzal('Okno zwykłe') }];
  for (const v of [2, 4]) {
    const przed = jasnosc(); await zoom(v); await czas(1400); const blisko = jasnosc();
    if (v === 4) w.push({ t: 'Okno: zbliżenie 4×', ...await strzal('Okno zbliżone 4×') });
    // po powrocie aparat najpierw oddaje stary, zbliżony kadr, więc robimy serię i szukamy pierwszego zdjęcia z pełnym widokiem
    await zoom(1); const t1 = performance.now(), seria = []; let b = null;
    for (let i = 0; i < (v === 4 ? 4 : 2); i++) { const od = Math.round(performance.now() - t1); b = await strzal(`Okno po powrocie z ${v}×, zdjęcie ${i + 1} po ${od} ms`); seria.push({ t: `Po powrocie z ${v}×, po ${od} ms`, ...b }); }
    w.push(...seria);
    await czas(1500); await zoom(v); await czas(1400); await zoom(1); const t0 = performance.now(), p = []; while (performance.now() - t0 < 1500) { p.push(`${Math.round(performance.now() - t0)}:${jasnosc()}`); await czas(120); }
    T.fakty.push(`Zbliżenie ${v}×: jasność przed ${przed}, w zbliżeniu ${blisko}, zdjęcie trwało ${b.ms} ms, powrót ${p.join(' ')}`);
  }
  return w;
}
async function zdjecia(moj) {
  const zyje = () => moj === nr;
  if (!('ImageCapture' in window) || !ImageCapture.prototype.takePhoto) throw new Error('ta przeglądarka nie robi prawdziwych zdjęć');
  const zmien = async (o) => { await K.obiektyw(o); if (K.kamera.ob !== o) throw new Error(`Obiektyw ${o} się nie włączył`); await czas(1500); };
  try { const c = K.kamera.tor.getCapabilities?.() || {}; T.fakty.push(`Ustawienia aparatu: ${Object.entries(c).filter(([k]) => !/deviceId|groupId/.test(k)).map(([k, v]) => `${k} ${v?.max !== undefined ? `${v.min}–${v.max}` : Array.isArray(v) ? v.join('/') : v}`).join('; ')}`); } catch { /* starsze Safari */ }
  await zmien(1); if (!zyje()) return; T.wzor = maly(K.klatka(1600)); T.wersje.push({ n: 'Zwykły obiektyw', ...await strzal('Zwykły 1×') }); if (!zyje()) return;
  if (K.kamera.zoomy.includes(0.5)) {
    await zmien(0.5); if (!zyje()) return; const w = await strzal('Szeroki 0,5×'); if (!zyje()) return; T.szer = w;
    // środek szerokiego zdjęcia pokazuje to samo co zwykły obiektyw, więc jakość można porównać uczciwie
    const i = await obraz(w.b), u = 0.62, c = wycinek(i, 0, i.width * (1 - u) / 2, i.height * (1 - u) / 2, i.width * u, Math.round(i.width * u), Math.round(i.height * u)); i.close?.(); T.wersje.push({ n: 'Szeroki obiektyw, środek', b: await zPlotna(c, 1e9, 0.96), w: c.width, h: c.height }); c.width = c.height = 0;
  } else T.fakty.push('Szeroki 0,5×: niedostępny');
  await zmien(1); let zle = 0, suma = 0; for (let i = 0; i < 5 && zyje(); i++) { try { const ic = new ImageCapture(K.kamera.tor), t = performance.now(); await limit(ic.takePhoto(await wielkie(ic)), 12000); suma += performance.now() - t; } catch (e) { zle++; T.fakty.push(`Seria: ${e.message || e.name}`); if (K.kamera.tor?.readyState !== 'live') { K.wylacz(); await K.wlacz($('#tv')); } } } T.fakty.push(`Seria 5 zdjęć: nieudane ${zle}, średnio ${Math.round(suma / Math.max(1, 5 - zle))} ms`); if (!zyje()) return;
  await sterowanie(); if (!zyje()) return;
  try { T.okno = await sztuczka(); } catch (e) { T.fakty.push(`Okno: ${e.message || e.name}`); await zoom(1).catch(() => {}); } if (!zyje()) return;
  const m = await Promise.race([OKO.wczytaj(), czas(12000).then(() => null)]); if (!zyje()) return;
  if (m) { const c = K.klatka(448), t = performance.now(); for (let i = 0; i < 5; i++) await OKO.ocen(c); T.fakty.push(`Model: ${Math.round((performance.now() - t) / 5)} ms na kadr`); } else T.fakty.push(m === false ? 'Model: nie wczytał się' : 'Model: jeszcze się wczytuje');
  T.fakty.push(`Pamięć: ${(await navigator.storage?.persisted?.().catch(() => false)) ? 'trwała' : 'telefon może ją wyczyścić'}`, `Czujnik położenia: ${K.czujnikZywy() ? 'działa' : 'brak'}`, navigator.userAgent.match(/Version\/[\d.]+|Chrome\/\d+/)?.[0] || '');
}
const l1 = (v) => v.toFixed(1).replace('.', ',');

async function porownaj(moj) {
  let a = null, gdzie = null;
  for (const w of T.wersje) {
    const i = await obraz(w.b); if (moj !== nr) return; let d = { s: 1, dx: 0, dy: 0, r: 1 }, rot = 0;
    if (!a) { rot = T.rot = ((i.width > i.height) !== (T.wzor.W > T.wzor.H) ? [1, 3] : [0, 2]).map((r) => [r, dopasuj(T.wzor, maly(i, r)).r]).sort((x, y) => y[1] - x[1])[0][0]; a = maly(i, rot); gdzie = miejsca(a); }
    else { const bok = (i.width > i.height) !== (a.W > a.H), pr = (bok ? [1, 3] : [0, 2]).map((r) => [r, dopasuj(a, maly(i, r))]).sort((x, y) => y[1].r - x[1].r)[0]; if (pr[1].r > 0.45) [rot, d] = pr; else { w.inny = true; rot = bok ? 1 : 0; } }
    const [W, H] = wym(i, rot); w.pasuje = d.r;
    w.p = gdzie.map(([x, y]) => { const s = PW * d.s * W; return wycinek(i, rot, W / 2 + (x * d.s + d.dx) * W - s / 2, H / 2 + (y * d.s + d.dy) * W - s * 0.375, s, 720, 540); });
    // miary tylko z tej samej części widoku, inaczej szerszy kadr oszukuje
    const sz = d.s * W; w.m = pomierz(wycinek(i, rot, W / 2 + d.dx * W - sz / 2, H / 2 + d.dy * W - sz * a.H / a.W / 2, sz, 1600, Math.round(1600 * a.H / a.W)));
    w.cale = wycinek(i, rot, 0, 0, W, 720, Math.round(720 * H / W)); i.close?.();
  }
  for (const w of [T.szer, ...(T.okno || [])]) { if (!w) continue; const i = await obraz(w.b); const r = T.rot || 0, [W, H] = wym(i, r); w.cale = wycinek(i, r, 0, 0, W, 720, Math.round(720 * H / W)); w.m = pomierz(wycinek(i, r, 0, 0, W, 1600, Math.round(1600 * H / W))); if (a) { const d = dopasuj(a, maly(i, r)); w.skala = d.r > 0.45 && d.s > 0.8 && d.s < 1.25 ? 'pełny widok' : 'inny kadr'; } i.close?.(); }
}
function arkusz() { // jeden obraz do wysłania na czat
  const S = 700, w = 3 * S + 40, wiersz = 600, wersje = T.wersje.filter((v) => v.p && v.cale), okna = (T.okno || []).filter((o) => o.cale).map((o) => [`${o.t}, ${o.skala || ''}`, o]), dodatki = Array.from({ length: Math.ceil(okna.length / 3) }, (_, i) => okna.slice(i * 3, i * 3 + 3)), rz = wersje.length + dodatki.length;
  const [, pom] = plotno(1, 1); pom.font = '28px Archivo, sans-serif'; const linie = T.fakty.filter(Boolean).flatMap((t) => { const l = ['']; for (const q of t.split(' ')) { if (pom.measureText(`${l.at(-1)} ${q}`).width > w - 40) l.push(''); l[l.length - 1] += (l.at(-1) ? ' ' : '') + q; } return l; });
  const [c, g] = plotno(w, rz * wiersz + 40 + linie.length * 38); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#1F1D1A';
  const rys = (k, j, y) => { const s = Math.min(S / k.width, 525 / k.height); g.drawImage(k, 10 + j * (S + 10), y + 56, k.width * s, k.height * s); }, miary = (v) => `wypalone ${l1(v.m.wypalone)}%, szum ${l1(v.m.szum)}, szczegóły ${l1(v.m.szczegoly)}`;
  wersje.forEach((v, i) => { const y = i * wiersz; g.font = '600 28px Archivo, sans-serif'; g.fillText(`${v.n}: ${v.w}×${v.h}, ${miary(v)}, zgodność ${v.pasuje.toFixed(2).replace('.', ',')}`, 10, y + 38); [i === 1 && T.szer?.cale ? T.szer.cale : v.cale, ...v.p].forEach((k, j) => rys(k, j, y)); });
  dodatki.forEach((d, r) => d.forEach(([t, v], j) => { const y = (wersje.length + r) * wiersz; g.font = '600 24px Archivo, sans-serif'; g.fillText(`${t}: ${miary(v)}`, 10 + j * (S + 10), y + 38, S); rys(v.cale, j, y); }));
  g.font = '28px Archivo, sans-serif'; linie.forEach((t, i) => g.fillText(t, 10, rz * wiersz + 38 + i * 38)); return c;
}
async function zapisz(b) {
  const nz = 'kadr-am-test-aparatu.jpg', f = new File([b], nz, { type: 'image/jpeg' });
  if (!window.claude && navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f] });
  else { const d = await window.claude?.use('downloads'); if (d) await d.save({ filename: nz, data: b }); else { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nz; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); } }
}
