// Test aparatu: ten sam widok trzema drogami (klatka filmu, prawdziwe zdjęcie z Safari, systemowy Aparat) pokazany obok siebie.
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
  okno.innerHTML = `<h2>Test aparatu</h2><video id="tv" playsinline muted autoplay style="width:100%;aspect-ratio:4/3;object-fit:contain;background:#16130e;border-radius:16px;margin-top:12px"></video><ol class="ins"><li>Stań w jasnym pokoju tak, żeby w kadrze było okno i jakiś ciemny kąt.</li><li>Obróć telefon na bok i oprzyj łokcie o tułów.</li><li>Dotknij przycisku i nie ruszaj się, aż zniknie napis. Potrwa to kilkanaście sekund.</li></ol><p id="t-stan" class="szary" role="status" style="min-height:1.4em"></p><div class="stos"><button class="glowny" id="t-start" disabled>Włączam aparat…</button><button class="lacze" data-a="zamknij">Zamknij</button></div>`; okno.showModal(); okno.scrollTop = 0;
  try { pamiec.set('wroc', 'test'); await K.czujniki(); await K.zgody(); await K.wlacz($('#tv')); pamiec.set('wroc', ''); } catch (e) { pamiec.set('wroc', ''); if (moj === nr) { $('#t-stan').textContent = 'Nie mam dostępu do aparatu. Otwórz stronę w Safari i zezwól na aparat.'; $('#t-start').textContent = 'Aparat niedostępny'; } return; }
  if (moj !== nr) { K.wylacz(); return; }
  const b = $('#t-start'); b.disabled = false; b.textContent = 'Zrób test'; b.onclick = () => zdjecia(moj).catch((e) => { console.error(e); if (moj === nr) { $('#t-stan').textContent = `Test się przerwał: ${e.message}`; b.disabled = false; b.textContent = 'Spróbuj jeszcze raz'; } });
}
async function zdjecia(moj) {
  const zyje = () => moj === nr, b = $('#t-start'), st = (t) => { if (zyje()) $('#t-stan').textContent = t; }; b.disabled = true; b.textContent = 'Nie ruszaj się'; T.wersje = []; T.fakty = [];
  const v = $('#tv'), obiektywy = [...new Set([1, ...K.kamera.zoomy.filter((o) => o === 0.5)])];
  for (const ob of obiektywy) {
    const zn = `${String(ob).replace('.', ',')}×`; st(`Robię zdjęcia, obiektyw ${zn}`);
    await K.obiektyw(ob).catch((e) => T.fakty.push(`Obiektyw ${zn}: ${e.message}`)); if (K.kamera.ob !== ob) continue; await czas(1300); if (!zyje()) return;
    const f = await K.zrob(5), fb = await zPlotna(f, 1e9, 0.96); if (ob === 1) T.wersje.push({ n: 'Klatka filmu', op: 'dawny sposób', b: fb, w: f.width, h: f.height });
    T.fakty.push(`Film ${zn}: ${f.width}×${f.height}`); f.width = f.height = 0; if (!zyje()) return;
    if (!('ImageCapture' in window) || !ImageCapture.prototype.takePhoto) { T.fakty.push('Prawdziwe zdjęcie z Safari: ta przeglądarka tego nie umie'); continue; }
    let ic = new ImageCapture(K.kamera.tor), cap = null, naj = null; try { cap = await limit(ic.getPhotoCapabilities(), 5000); T.fakty.push(`Możliwości ${zn}: do ${cap.imageWidth?.max ?? '?'}×${cap.imageHeight?.max ?? '?'}`); } catch (e) { T.fakty.push(`Możliwości ${zn}: ${e.message}`); }
    const proby = [['zwykłe', undefined]]; if (cap?.imageWidth?.max) proby.push(['największe', { imageWidth: cap.imageWidth.max, imageHeight: cap.imageHeight.max }]);
    for (const [jak, ust] of proby) {
      try { const t = performance.now(), p = await limit(ust ? ic.takePhoto(ust) : ic.takePhoto(), 12000), ms = Math.round(performance.now() - t), i = await obraz(p); T.fakty.push(`Zdjęcie ${zn} ${jak}: ${i.width}×${i.height}, ${(p.size / 1e6).toFixed(1).replace('.', ',')} MB, ${ms} ms`); if (!naj || i.width * i.height > naj.w * naj.h) naj = { n: 'Zdjęcie z Safari', op: 'nowy sposób', b: p, w: i.width, h: i.height }; i.close?.(); }
      catch (e) { T.fakty.push(`Zdjęcie ${zn} ${jak}: nie wyszło (${e.message || e.name})`); if (K.kamera.tor?.readyState !== 'live') { K.wylacz(); await K.wlacz(v); await K.obiektyw(ob).catch(() => {}); ic = new ImageCapture(K.kamera.tor); } }
      if (!zyje()) return;
    }
    if (ob === 1 && naj) T.wersje.push(naj);
  }
  st('Sprawdzam szybkość modelu'); const m = await Promise.race([OKO.wczytaj(), czas(25000).then(() => null)]); if (!zyje()) return;
  if (m) { const c = K.klatka(448), t = performance.now(); for (let i = 0; i < 5; i++) await OKO.ocen(c); T.fakty.push(`Model: ${Math.round((performance.now() - t) / 5)} ms na kadr`); } else T.fakty.push(m === false ? 'Model: nie wczytał się' : 'Model: jeszcze się wczytuje');
  T.fakty.push(`Pamięć: ${(await navigator.storage?.persisted?.().catch(() => false)) ? 'trwała' : 'telefon może ją wyczyścić'}`, `Czujnik położenia: ${K.czujnikZywy() ? 'działa' : 'brak'}`, navigator.userAgent.match(/Version\/[\d.]+|Chrome\/\d+/)?.[0] || ''); if (!zyje()) return;
  K.wylacz(); okno.innerHTML = `<h2>Teraz to samo zwykłym Aparatem</h2><p>Nie zmieniaj miejsca. Zrób zdjęcie tego samego widoku, z tym samym oknem i kątem. Dzięki temu zobaczysz, czy zwykły Aparat jest lepszy.</p><div class="stos"><button class="glowny" id="t-ap">Zrób zdjęcie Aparatem</button><button class="drugi" id="t-bib">Wybierz ze Zdjęć</button><button class="lacze" id="t-bez">Pomiń, pokaż wynik</button></div><p id="t-stan" class="szary" role="status"></p>`; okno.scrollTop = 0;
  const wez = (n, op, aparat) => () => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; if (aparat) i.capture = 'environment'; i.onchange = async () => { const p = i.files[0]; if (!p || !zyje()) return; try { const o = await obraz(p); T.wersje.push({ n, op, b: p, w: o.width, h: o.height }); T.fakty.push(`${n}: ${o.width}×${o.height}, ${(p.size / 1e6).toFixed(1).replace('.', ',')} MB, ${p.type || 'nieznany typ'}`); o.close?.(); wynik(moj).catch(blad); } catch (e) { st(e.message); } }; i.click(); };
  const blad = (e) => { console.error(e); if (zyje()) okno.innerHTML = `<h2>Nie udało się porównać zdjęć</h2><p>${T.fakty.map(esc).join('<br>')}</p><div class="stos"><button class="drugi" data-a="test">Powtórz test</button><button class="lacze" data-a="zamknij">Zamknij</button></div>`; };
  $('#t-ap').onclick = wez('Zwykły Aparat', 'zrobione teraz', true); $('#t-bib').onclick = wez('Zwykły Aparat', 'ze Zdjęć', false); $('#t-bez').onclick = () => wynik(moj).catch(blad);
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
  const saf = T.wersje.find((w) => w.n === 'Zdjęcie z Safari'), f = T.wersje[0], porown = (x) => { const l = []; if (x.w * x.h > f.w * f.h * 1.3) l.push('ma więcej pikseli'); if (f.m.wypalone > 0.5 && x.m.wypalone < f.m.wypalone * 0.75) l.push('mniej wypala okna'); if (x.m.szum < f.m.szum * 0.75) l.push('ma mniej szumu'); return l; };
  const zdanie = !saf ? 'Ta przeglądarka nie zrobiła prawdziwego zdjęcia. Zostaje droga przez zwykły Aparat.' : porown(saf).length ? `Zdjęcie z Safari jest lepsze od klatki filmu: ${porown(saf).join(', ')}.` : 'Zdjęcie z Safari nie wyszło wyraźnie lepiej niż klatka filmu.';
  const ap = T.wersje.find((w) => w.n === 'Zwykły Aparat'), zd2 = ap && !ap.inny ? (porown(ap).length ? ` Zwykły Aparat względem filmu: ${porown(ap).join(', ')}.` : ' Zwykły Aparat nie wyszedł wyraźnie lepiej niż film.') : '';
  const kafel = async (w, c) => `<div><img alt="" src="${adres(await zPlotna(c, 1e9, 0.9))}" style="width:100%;border-radius:12px;display:block"><p style="margin:6px 2px 0"><b>${w.n}</b></p></div>`;
  const siatka = async (t, ktory) => `<h3 style="margin:20px 0 8px">${t}</h3><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:12px">${(await Promise.all(T.wersje.map((w) => kafel(w, ktory(w))))).join('')}</div>`;
  const html = `<h2>Wynik testu</h2><p>${zdanie}${zd2}</p>${T.wersje.some((w) => w.inny) ? '<p class="uwaga">Jedno zdjęcie pokazuje inny widok, więc jego wycinki mogą nie pasować.</p>' : ''}<p>Popatrz na okno i na ciemny kąt. Które zdjęcie jest ładniejsze?</p>${await siatka('Okno albo najjaśniejsze miejsce', (w) => w.p[0])}${await siatka('Ciemny kąt', (w) => w.p[1])}${await siatka('Całe zdjęcie', (w) => w.cale)}<details style="margin-top:18px"><summary>Dane dla Claude’a</summary><p class="szary">${T.wersje.map((w) => `${w.n}: ${mpx(w.w, w.h)}, wypalone ${l1(w.m.wypalone)}%, szum ${l1(w.m.szum)}, szczegóły ${l1(w.m.szczegoly)}`).concat(T.fakty).filter(Boolean).map(esc).join('<br>')}</p></details><div class="stos"><button class="glowny" id="t-zapisz">Zapisz wynik jako obraz</button><button class="drugi" data-a="test">Powtórz test</button><button class="lacze" data-a="zamknij">Zamknij</button></div>`;
  const kartka = await zPlotna(arkusz(), 1e9, 0.9); if (moj !== nr) return; okno.innerHTML = html; okno.scrollTop = 0;
  $('#t-zapisz').onclick = () => zapisz(kartka).catch((e) => { if (e.name !== 'AbortError') $('#t-zapisz').textContent = 'Nie udało się, spróbuj ponownie'; });
}
function arkusz() { // jeden obraz do wysłania na czat
  const n = T.wersje.length, S = 700, w = 3 * S + 40, wiersz = 600, linie = T.fakty.filter(Boolean), [c, g] = plotno(w, n * wiersz + 40 + linie.length * 34);
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#1F1D1A';
  T.wersje.forEach((v, i) => { const y = i * wiersz; g.font = '600 28px Archivo, sans-serif'; g.fillText(`${v.n} (${v.op}): ${v.w}×${v.h}, wypalone ${l1(v.m.wypalone)}%, szum ${l1(v.m.szum)}, szczegóły ${l1(v.m.szczegoly)}, zgodność ${v.pasuje.toFixed(2).replace('.', ',')}`, 10, y + 38); [v.cale, ...v.p].forEach((k, j) => { const s = Math.min(S / k.width, 525 / k.height); g.drawImage(k, 10 + j * (S + 10), y + 56, k.width * s, k.height * s); }); });
  g.font = '24px Archivo, sans-serif'; linie.forEach((t, i) => g.fillText(t, 10, n * wiersz + 34 + i * 34)); return c;
}
async function zapisz(b) {
  const nz = 'kadr-am-test-aparatu.jpg', f = new File([b], nz, { type: 'image/jpeg' });
  if (!window.claude && navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f] });
  else { const d = await window.claude?.use('downloads'); if (d) await d.save({ filename: nz, data: b }); else { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nz; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); } }
  if ($('#t-zapisz')) $('#t-zapisz').textContent = 'Zapisane';
}
