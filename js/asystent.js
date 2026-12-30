// Asystent głosowy: mówi z własnych nagrań i słucha poleceń modelem, który działa w telefonie. Dźwięk nigdzie nie wychodzi i nie jest zapisywany.
import { rozumie, prawie, bez } from './rozumie.js';
import * as MOWA from './mowa.js';
const adres = (p) => new URL(`../glos/${p}`, import.meta.url).href;
// → stan: 'brak' | 'laduje' | 'slucha' | 'bez mikrofonu' | 'bez modelu'
export const asystent = { stan: 'brak', mowi: false, slysze: '', mikrofon: null, naPolecenie: null, naNiezrozumiale: null, naStan: null };
const zmien = (s) => { asystent.stan = s; asystent.naStan?.(); };
let ctx = null, tor = null, wezel = null, model = null, rozpoznawacz = null, nr = 0;

// ---------- mówienie ----------
let teraz = null, nastepna = null, zegar = 0, koniecMowy = 0;
export const ostatnie = { t: '' };
export const cisza = () => (asystent.mowi || nastepna ? 0 : performance.now() - koniecMowy);
// nowe zdanie czeka na koniec bieżącego; „pilne” je przerywa. W kolejce jest najwyżej jedno, bo spóźniona rada szkodzi.
export function powiedz(t, { pilne = false, pamietaj = true } = {}) {
  if (!t) return; if (pamietaj) ostatnie.t = t;
  if (!pilne && performance.now() - slychacT < 1200) { clearTimeout(czeka); czeka = setTimeout(() => powiedz(t, { pamietaj: false }), 500); return; } // ktoś właśnie mówi, więc nie wchodzimy mu w słowo
  if (asystent.mowi && !pilne) { nastepna = t; return; }
  nastepna = null; zacznij(t);
}
async function zacznij(t) {
  MOWA.cicho(); clearTimeout(zegar); asystent.naMowe?.(t); const u = {}; teraz = u; asystent.mowi = true; asystent.naStan?.();
  const koniec = () => { if (teraz !== u) return; clearTimeout(zegar); teraz = null; asystent.mowi = false; koniecMowy = performance.now(); if (czuwaDo && asystent.stan === 'slucha' && performance.now() < czuwaDo + 20000) czuwaj(); const n = nastepna; nastepna = null; if (n) zacznij(n); else { asystent.naStan?.(); if (asystent.stan === 'brak') ctx?.suspend?.().catch(() => {}); } };
  let ile = 0; try { ile = await MOWA.graj(ctx, t, () => teraz === u); } catch (e) { console.warn('mowa', e); }
  if (teraz === u) { if (ile) zegar = setTimeout(koniec, ile * 1000); else koniec(); }
}
let slychacT = -1e6, czeka = 0;
export function zamilknij() { clearTimeout(czeka); nastepna = null; teraz = null; clearTimeout(zegar); asystent.mowi = false; koniecMowy = performance.now(); MOWA.cicho(); }
export function sygnal(hz = 880, ms = 120, ogluchnij = true) { // krótki dźwięk zamiast słów
  if (!ctx || ctx.state !== 'running') return; const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime; o.frequency.value = hz; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.25, t + 0.01); g.gain.linearRampToValueAtTime(0, t + ms / 1000); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + ms / 1000 + 0.02); if (ogluchnij) gluchyDo = Math.max(gluchyDo, performance.now() + ms + 80);
}

// ---------- słuchanie ----------
let gluchyDo = 0;
// wołane prosto z dotknięcia: iPhone tylko wtedy pozwala włączyć dźwięk
export function odblokuj() {
  try { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); ctx.resume?.(); } catch { ctx = null; }
MOWA.wczytaj();
}
const skrypt = () => (window.Vosk ? Promise.resolve() : new Promise((ok, zle) => { const s = document.createElement('script'); s.src = adres('vosk.js'); s.onload = ok; s.onerror = () => { s.remove(); zle(new Error('Brak pliku asystenta.')); }; document.head.append(s); }));
export async function sluchaj() {
  const moj = ++nr; zmien('laduje');
  let s; // mikrofon daje aparat, bo oba muszą być włączone jedną prośbą
  try { const t = await asystent.mikrofon(); if (!t) throw Object.assign(new Error('Brak zgody'), { name: 'NotAllowedError' }); s = new MediaStream([t]); }
  catch (e) { console.warn('mikrofon', e.name); if (moj === nr) zmien('bez mikrofonu'); return false; }
  if (moj !== nr) { s.getTracks().forEach((t) => t.stop()); return false; }
  tor = s.getAudioTracks()[0]; tor.onended = () => { if (moj === nr && !document.hidden) wznow(); };
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)(); await ctx.resume?.();
    if (!model) { await skrypt(); model = await Promise.race([window.Vosk.createModel(adres('kadr-pl-4.tar.gz'), -1), new Promise((_, zle) => setTimeout(() => zle(new Error('Model mowy się nie wczytał.')), 90000))]); }
    if (moj !== nr) return false;
    rozpoznawacz = new model.KaldiRecognizer(ctx.sampleRate); rozpoznawacz.setWords(true);
    rozpoznawacz.on('partialresult', ({ result }) => { if (moj === nr && /[a-ząćęłńóśźż]/i.test((result?.partial || '').replace(/\[unk\]/g, ''))) slychacT = performance.now(); });
    rozpoznawacz.on('result', ({ result }) => { if (moj === nr) { slychacT = -1e6; uslyszane(result); } });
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
const NAZWA = { zdjecie: 'zrób zdjęcie', powtorz: 'jeszcze raz', kolejne: 'jeszcze jedno zdjęcie', dalej: 'dalej', wstecz: 'wróć', szeroki: 'szerzej', zwykly: 'bliżej', ocen: 'oceń kadr', rzeczy: 'co zabrać', ustaw: 'ustaw kadr', dlaczego: 'dlaczego taka ocena', wysokosc: 'jak wysoko', widac: 'co ma być widać', obchod: 'gdzie stanąć', wystarczy: 'wystarczy', start: 'zaczynaj', podglad: 'włącz podgląd', cicho: 'cisza', mow: 'mów', powiedz: 'powtórz', pomoc: 'pomoc', auto1: 'rób sam', auto0: 'nie rób sam', zostalo: 'czego brakuje', stop: 'poczekaj', usun: 'usuń ostatnie', gdzie: 'co teraz', tak: 'tak' };
// polecenia, których pomyłkowe wykonanie boli, wymagają większej pewności
const PROG = { zdjecie: 0.35, za: 0.35, koniec: 0.6, usun: 0.5, tak: 0.6, cicho: 0.65 };
// Hasło „Hej Kadr”: bez niego nie reagujemy na nic, więc można normalnie rozmawiać. Po haśle i po każdej odpowiedzi słuchamy jeszcze chwilę bez hasła.
const HASLO = /^(?:(?:no|o|ok|okej|dobra|ej) )*(?:hej|ej|tej) (?:kadr|kadry|kadru|kadra)\b ?/, CZEKA = 8000;
let czuwaDo = 0, zegarCzuwania = 0;
export const czuwa = () => performance.now() < czuwaDo;
function czuwaj(ms = CZEKA) { czuwaDo = performance.now() + ms; clearTimeout(zegarCzuwania); zegarCzuwania = setTimeout(() => asystent.naStan?.(), ms + 50); asystent.naStan?.(); }
export function uspij() { czuwaDo = 0; asystent.naStan?.(); }
function uslyszane({ text, result = [] }) {
  let t = (text || '').replace(/\[unk\]/g, ' ').replace(/\s+/g, ' ').trim(); if (!t) return; asystent.naTekst?.(t, result.map((q) => q.conf.toFixed(2)).join(' ')); const wolno = czuwa(), pewnosc = Math.min(1, ...result.filter((q) => q.word !== '[unk]').map((q) => q.conf)), haslo = HASLO.test(bez(t));
  if (haslo) { const ile = bez(t).match(HASLO)[0].trim().split(' ').length; t = t.split(' ').slice(ile).join(' '); zamilknij(); if (!t) { sygnal(990, 70, false); czuwaj(); return; } }
  const p = rozumie(t); if (!haslo && !wolno && !asystent.bezHasla?.(p)) return;
  if (!p) { if (pewnosc > 0.3 && (haslo || prawie(t))) { asystent.naNiezrozumiale?.(t); czuwaj(); } return; } if (pewnosc < (PROG[p.co] ?? 0.22)) { if (haslo) { asystent.naNiezrozumiale?.(t); czuwaj(); } return; }
  asystent.slysze = NAZWA[p.co] || t; czuwaj(); asystent.naPolecenie?.(p, t);
}
function odlacz() { try { wezel?.forEach((w) => w.disconnect()); if (wezel?.[1].port) wezel[1].port.onmessage = null; } catch { /* już odłączony */ } wezel = null; if (tor) tor.onended = null; tor?.stop(); tor = null; try { rozpoznawacz?.remove(); } catch { /* wątek już nie żyje */ } rozpoznawacz = null; }
export const wznow = () => { odlacz(); return sluchaj(); };
export async function poPowrocie() { if (asystent.stan === 'slucha' && tor?.readyState !== 'live') await wznow(); else if (ctx?.state !== 'running') await ctx?.resume?.().catch(() => {}); }
export function wylacz() { // model też znika z pamięci, bo zaraz potrzebuje jej obróbka zdjęć
  nr++; odlacz(); try { model?.terminate(); } catch { /* już zamknięty */ } model = null; asystent.slysze = ''; ctx?.suspend?.().catch(() => {}); zmien('brak');
}
