// Asystent głosowy: mówi głosem iPhone'a i słucha poleceń modelem, który działa w telefonie. Dźwięk nigdzie nie wychodzi i nie jest zapisywany.
import { rozumie, prawie } from './rozumie.js';
const adres = (p) => new URL(`../glos/${p}`, import.meta.url).href;
// → stan: 'brak' | 'laduje' | 'slucha' | 'bez mikrofonu' | 'bez modelu'
export const asystent = { stan: 'brak', mowi: false, slysze: '', naPolecenie: null, naNiezrozumiale: null, naStan: null };
const zmien = (s) => { asystent.stan = s; asystent.naStan?.(); };
let ctx = null, tor = null, wezel = null, model = null, rozpoznawacz = null, nr = 0;

// ---------- mówienie ----------
const jakosc = (v) => (/premium|siri|natural/i.test(v.name) ? 3 : /enhanced|rozszerz/i.test(v.name) ? 2 : 1);
const glosPl = () => { try { return speechSynthesis.getVoices().filter((v) => /^pl/i.test(v.lang)).sort((a, b) => jakosc(b) - jakosc(a))[0] || null; } catch { return null; } };
let teraz = null, nastepna = null, zegar = 0, koniecMowy = 0;
export const ostatnie = { t: '' };
export const cisza = () => (asystent.mowi || nastepna ? 0 : performance.now() - koniecMowy);
// nowe zdanie czeka na koniec bieżącego; „pilne” je przerywa. W kolejce jest najwyżej jedno, bo spóźniona rada szkodzi.
export function powiedz(t, { pilne = false, pamietaj = true } = {}) {
  if (!t) return; if (pamietaj) ostatnie.t = t;
  if (asystent.mowi && !pilne) { nastepna = t; return; }
  nastepna = null; zacznij(t);
}
function zacznij(t) {
  try {
    speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t), v = glosPl(); u.lang = 'pl-PL'; if (v) u.voice = v; u.rate = 1.05; teraz = u; asystent.mowi = true;
    const koniec = () => { if (teraz !== u) return; clearTimeout(zegar); teraz = null; asystent.mowi = false; koniecMowy = performance.now(); const n = nastepna; nastepna = null; if (n) zacznij(n); else asystent.naStan?.(); };
    u.onend = u.onerror = koniec; clearTimeout(zegar); zegar = setTimeout(koniec, 2500 + t.length * 110); // Safari potrafi zgubić koniec zdania
    speechSynthesis.speak(u); asystent.naStan?.();
  } catch { asystent.mowi = false; }
}
export function zamilknij() { nastepna = null; teraz = null; clearTimeout(zegar); asystent.mowi = false; koniecMowy = performance.now(); try { speechSynthesis.cancel(); } catch { /* brak głosu */ } }
export function sygnal(hz = 880, ms = 120) { // krótki dźwięk zamiast słów
  if (!ctx || ctx.state !== 'running') return; const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime; o.frequency.value = hz; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.25, t + 0.01); g.gain.linearRampToValueAtTime(0, t + ms / 1000); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + ms / 1000 + 0.02); gluchyDo = Math.max(gluchyDo, performance.now() + ms + 80);
}

// ---------- słuchanie ----------
let gluchyDo = 0;
// wołane prosto z dotknięcia: iPhone tylko wtedy pozwala włączyć dźwięk
export function odblokuj() {
  try { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); ctx.resume?.(); } catch { ctx = null; }
  try { if (!speechSynthesis.speaking) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } } catch { /* brak głosu */ }
}
const skrypt = () => (window.Vosk ? Promise.resolve() : new Promise((ok, zle) => { const s = document.createElement('script'); s.src = adres('vosk.js'); s.onload = ok; s.onerror = () => { s.remove(); zle(new Error('Brak pliku asystenta.')); }; document.head.append(s); }));
export async function sluchaj() {
  const moj = ++nr; zmien('laduje');
  try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch { /* starsze Safari */ }
  let s;
  try { s = await navigator.mediaDevices.getUserMedia({ video: false, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true, channelCount: 1 } }); }
  catch (e) { console.warn('mikrofon', e.name); if (moj === nr) zmien('bez mikrofonu'); return false; }
  if (moj !== nr) { s.getTracks().forEach((t) => t.stop()); return false; }
  tor = s.getAudioTracks()[0]; tor.onended = () => { if (moj === nr && !document.hidden) wznow(); };
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)(); await ctx.resume?.();
    if (!model) { await skrypt(); model = await Promise.race([window.Vosk.createModel(adres('kadr-pl-2.tar.gz'), -1), new Promise((_, zle) => setTimeout(() => zle(new Error('Model mowy się nie wczytał.')), 90000))]); }
    if (moj !== nr) return false;
    rozpoznawacz = new model.KaldiRecognizer(ctx.sampleRate); rozpoznawacz.setWords(true);
    rozpoznawacz.on('result', ({ result }) => { if (moj === nr) uslyszane(result); });
    await podlacz(s); if (moj !== nr) return false; zmien('slucha'); return true;
  } catch (e) { console.warn('asystent', e); if (moj === nr) { odlacz(); zmien('bez modelu'); } return false; }
}
async function podlacz(s) {
  const zr = ctx.createMediaStreamSource(s), daj = (d) => {
    if (!rozpoznawacz) return; // gdy sam mówi, dostaje ciszę: inaczej słuchałby własnych słów
    const gluchy = asystent.mowi || performance.now() - koniecMowy < 250 || performance.now() < gluchyDo; try { rozpoznawacz.acceptWaveformFloat(gluchy ? new Float32Array(d.length) : d, ctx.sampleRate); } catch (e) { console.warn(e); }
  };
  if (ctx.audioWorklet) { await ctx.audioWorklet.addModule(new URL('./mikrofon.js', import.meta.url).href); const w = new AudioWorkletNode(ctx, 'mikrofon', { numberOfInputs: 1, numberOfOutputs: 1 }); w.port.onmessage = (e) => daj(e.data); wezel = [zr, w]; }
  else { const p = ctx.createScriptProcessor(4096, 1, 1); p.onaudioprocess = (e) => daj(new Float32Array(e.inputBuffer.getChannelData(0))); wezel = [zr, p]; }
  wezel[0].connect(wezel[1]); wezel[1].connect(ctx.destination); // bez wyjścia Safari nie uruchamia węzła; sam nic nie gra
}
// na ekranie widać, co zrozumiał, a nie surowy zapis dźwięku
const NAZWA = { zdjecie: 'zrób zdjęcie', powtorz: 'jeszcze raz', kolejne: 'jeszcze jedno zdjęcie', dalej: 'dalej', wstecz: 'wróć', szeroki: 'szerzej', zwykly: 'bliżej', ocen: 'oceń kadr', rzeczy: 'co zabrać', obchod: 'szukaj ujęcia', wystarczy: 'wystarczy', start: 'zaczynaj', podglad: 'włącz podgląd', cicho: 'cisza', mow: 'mów', powiedz: 'powtórz', pomoc: 'pomoc', auto1: 'rób sam', auto0: 'nie rób sam', zostalo: 'czego brakuje', stop: 'poczekaj', usun: 'usuń ostatnie', gdzie: 'co teraz', tak: 'tak' };
// polecenia, których pomyłkowe wykonanie boli, wymagają większej pewności
const PROG = { zdjecie: 0.35, za: 0.35, koniec: 0.6, usun: 0.5, tak: 0.6 };
function uslyszane({ text, result = [] }) {
  const t = (text || '').replace(/\[unk\]/g, ' ').replace(/\s+/g, ' ').trim(); if (!t) return; const p = rozumie(t), pewnosc = Math.min(1, ...result.filter((q) => q.word !== '[unk]').map((q) => q.conf));
  if (!p) { if (pewnosc > 0.4 && prawie(t)) asystent.naNiezrozumiale?.(t); return; } if (pewnosc < (PROG[p.co] ?? 0.22)) return; asystent.slysze = NAZWA[p.co] || t; asystent.naStan?.(); asystent.naPolecenie?.(p, t);
}
function odlacz() { try { wezel?.forEach((w) => w.disconnect()); if (wezel?.[1].port) wezel[1].port.onmessage = null; } catch { /* już odłączony */ } wezel = null; if (tor) tor.onended = null; tor?.stop(); tor = null; try { rozpoznawacz?.remove(); } catch { /* wątek już nie żyje */ } rozpoznawacz = null; }
const wznow = () => { odlacz(); return sluchaj(); };
export async function poPowrocie() { if (asystent.stan === 'slucha' && tor?.readyState !== 'live') await wznow(); else if (ctx?.state !== 'running') await ctx?.resume?.().catch(() => {}); }
export function wylacz() { // model też znika z pamięci, bo zaraz potrzebuje jej obróbka zdjęć
  nr++; odlacz(); try { model?.terminate(); } catch { /* już zamknięty */ } model = null; asystent.slysze = ''; ctx?.suspend?.().catch(() => {}); try { if (navigator.audioSession) navigator.audioSession.type = 'auto'; } catch { /* starsze Safari */ } zmien('brak');
}
