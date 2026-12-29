// Aparat i czujniki: tylna kamera w najwyższej rozdzielczości, sam dobór obiektywu, najostrzejsza klatka z serii.
import { polozenie } from './analiza.js';
export const kamera = { strumien: null, tor: null, video: null, zoomy: null, ob: 1, czujnik: null, latarka: false };
const MAKS = { width: { ideal: 4032 }, height: { ideal: 3024 }, frameRate: { ideal: 30 } };
const zakres = (t) => { try { return t.getCapabilities?.().zoom || null; } catch { return null; } };

export async function zgody() { // w artefakcie zgodę daje najpierw strona Claude (przeładowuje ją)
  try { const p = await Promise.race([window.claude?.use('permissions'), new Promise((r) => setTimeout(r, 2500))]); await p?.request(['camera', 'motion']); } catch { /* poza artefaktem pyta sama przeglądarka */ }
}
export async function czujniki() {
  try { const D = window.DeviceOrientationEvent; if (D?.requestPermission) await D.requestPermission(); } catch { /* bez zgody czujnik milczy, wtedy poziom czytamy z obrazu */ }
  if (kamera.nasluch) return; kamera.nasluch = true;
  addEventListener('deviceorientation', (e) => {
    if (e.beta == null || e.gamma == null) return;
    const p = polozenie(e.beta, e.gamma), c = kamera.czujnik, a = 0.25;
    kamera.czujnik = c && c.strona === p.strona ? { ...p, roll: c.roll + (p.roll - c.roll) * a, pitch: c.pitch + (p.pitch - c.pitch) * a } : p;
    if (e.alpha != null) { // kierunek, w który patrzy tylny obiektyw, w stopniach zgodnie z ruchem wskazówek zegara
      const R = Math.PI / 180, a_ = e.alpha * R, b_ = e.beta * R, g_ = e.gamma * R;
      const x = -(Math.cos(a_) * Math.sin(g_) + Math.sin(a_) * Math.sin(b_) * Math.cos(g_)), y = -(Math.sin(a_) * Math.sin(g_) - Math.cos(a_) * Math.sin(b_) * Math.cos(g_));
      kamera.kier = (Math.atan2(x, y) / R + 360) % 360;
    }
    kamera.czujnikT = performance.now();
  });
}
export const czujnikZywy = () => (kamera.czujnik && performance.now() - kamera.czujnikT < 1500 ? kamera.czujnik : null);

export const kierunek = () => (czujnikZywy() ? kamera.kier ?? null : null);

// Obraz i dźwięk bierzemy zawsze jedną prośbą: gdy Safari dostaje osobną prośbę o mikrofon, potrafi zgasić aparat na czarno.
// odNowa: zamyka to, co jest, i otwiera od zera (gdy obraz zgasł albo dochodzi mikrofon)
let otwieranie = null;
export function wlacz(video, opcje = {}) { const p = (otwieranie || Promise.resolve()).catch(() => {}).then(() => otworz(video, opcje)); otwieranie = p; return p; }
async function otworz(video, { dzwiek = false, odNowa = false } = {}) {
  if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('brak'), { name: 'NotFoundError' });
  kamera.video = video;
  if (kamera.tor?.readyState === 'live' && !odNowa) { if (video.srcObject !== kamera.strumien) video.srcObject = kamera.strumien; await video.play().catch(() => {}); return; }
  zamknijTory(); let glos = dzwiek && !kamera.odmowa;
  if (glos) try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch { /* starsze Safari */ }
  const popros = async (co) => {
    const video = { ...MAKS, ...co }, audio = { echoCancellation: false, noiseSuppression: false, autoGainControl: true, channelCount: 1 };
    let s; try { s = await navigator.mediaDevices.getUserMedia({ audio: glos ? audio : false, video }); } catch (e) { if (!glos) throw e; glos = false; if (e.name === 'NotAllowedError') kamera.odmowa = true; s = await navigator.mediaDevices.getUserMedia({ audio: false, video }); } // bez zgody na mikrofon aparat ma działać dalej
    return { s, t: s.getVideoTracks()[0] };
  }, stop = (s) => s.getTracks().forEach((q) => q.stop());
  let { s, t } = await popros({ facingMode: { ideal: 'environment' } });
  if (!((zakres(t)?.min ?? 1) <= 0.6)) { // szukamy kamery łączącej wszystkie obiektywy albo ultraszerokiej
    const tyl = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput' && !/front|przed|user|facetime/i.test(d.label));
    kamera.urzadzenia = tyl;
    const lepsza = tyl.find((d) => /triple|potr[oó]j/i.test(d.label)) || tyl.find((d) => /dual wide|podw[oó]jn\S* szerok/i.test(d.label));
    if (lepsza && lepsza.deviceId !== t.getSettings().deviceId) { const bylo = t.getSettings().deviceId; stop(s); try { ({ s, t } = await popros({ deviceId: { exact: lepsza.deviceId } })); } catch { ({ s, t } = await popros(bylo ? { deviceId: { ideal: bylo } } : { facingMode: 'environment' })); } }
    kamera.ultra = tyl.find((d) => /ultra/i.test(d.label))?.deviceId || null; kamera.zwykla = t.getSettings().deviceId;
  }
  t.onmute = () => kamera.naPrzerwe?.(true); t.onunmute = () => kamera.naPrzerwe?.(false);
  kamera.mik = s.getAudioTracks()[0] || null; kamera.strumien = new MediaStream([t]); kamera.tor = t; kamera.ob = 1; kamera.obT = performance.now(); ustalZoomy();
  video.srcObject = kamera.strumien; await video.play().catch(() => {});
}
function zamknijTory() { kamera.tor?.stop(); kamera.mik?.stop(); kamera.tor = kamera.mik = kamera.strumien = null; if (kamera.video) kamera.video.srcObject = null; }
// czy podgląd naprawdę żyje → 'ok' | 'stoi' (wstrzymany film) | 'zgasl' (Safari odcięło aparat) | 'czarny' (przychodzą same czarne klatki)
const plZycie = document.createElement('canvas'); plZycie.width = 24; plZycie.height = 18; let ostCzas = -1, ostZmiana = 0;
export function zycie() {
  const v = kamera.video, t = kamera.tor, teraz = performance.now(); if (!v || !t) return 'zgasl';
  if (t.readyState !== 'live' || t.muted) return 'zgasl'; if (v.paused) return 'stoi';
  if (v.currentTime !== ostCzas) { ostCzas = v.currentTime; ostZmiana = teraz; } if (!v.videoWidth || teraz - ostZmiana > 2500) return 'zgasl';
  const g = plZycie.getContext('2d', { willReadFrequently: true }); g.drawImage(v, 0, 0, 24, 18); const d = g.getImageData(0, 0, 24, 18).data; let m = 0; for (let i = 0; i < d.length; i += 4) m = Math.max(m, d[i], d[i + 1], d[i + 2]);
  return m <= 6 ? 'czarny' : 'ok';
}
function ustalZoomy() {
  const z = zakres(kamera.tor); kamera.zakres = z;
  kamera.zoomy = [0.5, 1, 2, 5].filter((v) => v === 1 || (z ? v >= z.min - 0.01 && v <= z.max : v === 0.5 && kamera.ultra));
}
export async function obiektyw(v) {
  if (!kamera.tor || !kamera.zoomy.includes(v) || v === kamera.ob) return;
  if (kamera.zakres && kamera.zakres.min <= v) await kamera.tor.applyConstraints({ advanced: [{ zoom: v }] }).catch(() => {});
  else { // osobne kamery dla 0,5× i 1×
    const id = v === 0.5 ? kamera.ultra : kamera.zwykla; if (!id) return;
    kamera.tor.stop(); const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { ...MAKS, deviceId: { exact: id } } });
    kamera.strumien = s; kamera.tor = s.getVideoTracks()[0]; kamera.video.srcObject = s; await kamera.video.play().catch(() => {});
  }
  kamera.ob = v; kamera.obT = performance.now();
}
// po zmianie obiektywu iPhone przez ok. pół sekundy oddaje jeszcze stary kadr (zmierzone 29.12.2026)
export const ustalony = async () => { const t = 1100 - (performance.now() - (kamera.obT ?? -1e6)); if (t > 0) await new Promise((r) => setTimeout(r, t)); };
export function wylacz() { zamknijTory(); try { if (navigator.audioSession) navigator.audioSession.type = 'auto'; } catch { /* starsze Safari */ } }

// blokada obrotu ekranu: obraz przychodzi pionowo, choć telefon leży poziomo — wtedy obracamy sami
function obrotKlatki() { const v = kamera.video, c = czujnikZywy(); return c?.poziomo && v.videoHeight > v.videoWidth ? c.strona : 0; }
export function klatka(maks = 1e9, plotno = document.createElement('canvas')) {
  const v = kamera.video, W = v.videoWidth, H = v.videoHeight, o = obrotKlatki(), sk = Math.min(1, maks / Math.max(W, H)), w = Math.round(W * sk), h = Math.round(H * sk);
  plotno.width = o ? h : w; plotno.height = o ? w : h;
  const g = plotno.getContext('2d', { willReadFrequently: maks < 1200 });
  if (o) { g.translate(plotno.width / 2, plotno.height / 2); g.rotate(-o * Math.PI / 2); g.drawImage(v, -w / 2, -h / 2, w, h); } else g.drawImage(v, 0, 0, w, h);
  return plotno;
}
function ostrosc(c) { // szybki pomiar na środkowym pasie 1:1
  const w = Math.min(640, c.width), h = Math.min(360, c.height), d = c.getContext('2d').getImageData((c.width - w) >> 1, (c.height - h) >> 1, w, h).data; let s = 0;
  for (let y = 1; y < h - 1; y += 2) for (let x = 1; x < w - 1; x += 2) { const i = (y * w + x) * 4 + 1, v = 4 * d[i] - d[i - 4] - d[i + 4] - d[i - w * 4] - d[i + w * 4]; s += v * v; }
  return s;
}
export async function zrob(ile = 5) { // seria klatek, zostaje najostrzejsza
  let naj = null, wyn = -1, wolne = null;
  for (let i = 0; i < ile; i++) {
    const c = klatka(1e9, wolne || undefined), o = ostrosc(c);
    if (o > wyn) { wolne = naj; naj = c; wyn = o; } else wolne = c;
    await new Promise((r) => (kamera.video.requestVideoFrameCallback ? Promise.race([new Promise((q) => kamera.video.requestVideoFrameCallback(q)), new Promise((q) => setTimeout(q, 120))]).then(r) : setTimeout(r, 60)));
  }
  if (wolne) wolne.width = wolne.height = 0;
  return naj;
}
