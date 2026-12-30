// Kadr AM — ekrany i przebieg sesji.
import * as DB from './dane.js';
import { POKOJE, RODZAJE, listaUjec, ujecie, swiatloNaScianie, ciemnoNaDworze, naDworze } from './ujecia.js';
import { ocen, ostroscPelna, pochylenie, rozne, trener, razem, technika } from './analiza.js';
import { Watek, obraz, jpeg, rozkoduj, zPlotna, zmniejszBlob } from './obrobka.js';
import * as K from './kamera.js';
import * as W from './wykryj.js';
import * as R from './rzeczy.js';
import { braki, brakiSlowami } from './komplet.js';
import * as M from './mistrz.js';
import * as OKO from './oko.js';
import { horyzont, ocenWysokosc, ogniskowa, zMebli } from './wysokosc.js';
import { zip } from './zip.js';
import { wybierzZdjecia } from './wybor.js';
import * as ASY from './asystent.js';
import * as MOWA from './mowa.js';
import { odcien, wspolny } from './biel.js';
import { rzut, sprawdz } from './kadry.js';
import { mapka, polacz, schemat, zKadru } from './mapka.js';
import { test } from './test.js';
import { foto, odNowa } from './foto.js';

const $ = (s, e = document) => e.querySelector(s), ekran = $('#ekran'), okno = $('#okno'), ap = $('#aparat');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ik = (n) => `<svg aria-hidden="true"><use href="#i-${n}"/></svg>`;
const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const odm = (n, a, b, c) => (n === 1 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c);
const S = { sesje: [], zdjecia: new Map(), widok: 'start', sesja: null, zdjecie: null };
const praca = new Watek(), zywo = new Watek(), adresy = new Map();
const url = (klucz, blob) => { if (!blob) return ''; if (!adresy.has(klucz)) adresy.set(klucz, URL.createObjectURL(blob)); return adresy.get(klucz); };
const zwolnij = (klucz) => { if (adresy.has(klucz)) { URL.revokeObjectURL(adresy.get(klucz)); adresy.delete(klucz); } };
const D = $('#dymek'); let dymekT; const dymek = (t, ms = 3200) => { const d = D; (okno.open ? okno : ap.hidden ? document.body : ap).append(d); d.textContent = t; d.hidden = false; clearTimeout(dymekT); dymekT = setTimeout(() => (d.hidden = true), ms); };
const pamiec = { get: (k) => { try { return localStorage.getItem('kadr-' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('kadr-' + k, v); } catch { /* bez pamięci działa z domyślnymi */ } } };

const zSesji = (s) => [...S.zdjecia.values()].filter((z) => z.sesja === s.id).sort((a, b) => a.t - b.t);
const najlepsze = (s, klucz) => zSesji(s).filter((z) => z.klucz === klucz).sort((a, b) => (b.t - a.t))[0];
const punkty = (z) => z.mistrz?.ocena ?? z.ocena?.pkt;
const kolko = (z) => { if (z.stan === 'czeka') return '<span class="pkt cz"><i class="kreci"></i></span>'; if (z.stan === 'blad') return '<span class="pkt sl">!</span>'; const p = punkty(z); return `<span class="pkt ${p >= 75 ? '' : p >= 55 ? 'sr' : 'sl'}">${p}</span>`; };
const miniatura = (z) => (z ? `<span class="mini" style="background-image:url(${url(z.id + '-mini', z.mini)})"></span>` : `<span class="mini">${ik('aparat')}</span>`);

// ---------- ekrany ----------
const SCENA = `<svg class="scena" viewBox="0 0 400 300" role="img" aria-label="Pokój w kadrze: pozioma linia przechodzi tuż nad klamką, ściany są pionowe"><path fill="#F7F0E4" d="M0 0h400L300 55H110z"/><path fill="#E5D3B5" d="M0 0l110 55v150L0 300z"/><path fill="#EFE3D0" d="M110 55h190v150H110z"/><path fill="#DCC6A2" d="M400 0L300 55v150l100 95z"/><path fill="#B98C56" d="M0 300l110-95h190l100 95z"/><path fill="#fff" d="M172 78h88v82h-88z"/><path fill="#BFD9E6" d="M177 83h37v72h-37zM219 83h36v72h-36z"/><path fill="#8FB58A" d="M177 134q20-14 37-3v24h-37zM219 131q20-12 36 2v22h-36z"/><path fill="#fff" d="M326 66l44-24v216l-44-39z"/><path fill="#CDB289" d="M331 70l34-18v196l-34-31z"/><circle cx="337" cy="158" r="4" fill="#5B4425"/><path fill="#7C5A33" d="M128 178h96q8 0 8 8v32h-112v-32q0-8 8-8z"/><path fill="#A67C4B" d="M120 196h112v16H120z"/><path fill="#5B4425" d="M126 218h6v8h-6zM220 218h6v8h-6z"/><path fill="#C99545" d="M80 128l-14 26h28z"/><path fill="#5B4425" d="M79 154h3v72h-3z"/><path fill="#E8D7B8" d="M96 250l52-26h118l44 26z"/><g fill="none" stroke="#fff" stroke-width="3"><path d="M22 52V24h30M348 24h30v28M378 248v28h-30M52 276H22v-28"/></g><path d="M22 151h134M244 151h134" stroke="#2E9A4A" stroke-width="3"/><circle cx="200" cy="151" r="9" fill="none" stroke="#2E9A4A" stroke-width="3"/></svg>`;
// na iPhonie aplikacja z ekranu początkowego i karta Safari mają osobne pamięci, więc zdjęcia robimy tylko w zainstalowanej
const SAMA = !window.claude, IKONA = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches, IOS = /iPhone|iPad/.test(navigator.userAgent);
function rysujInstalacje() {
  ekran.innerHTML = `<h1>Dodaj Kadr AM do ekranu</h1><p>Dopiero otwarty z ikonki na dobre zapamiętuje zdjęcia i działa bez zasięgu.</p><ol class="ins" style="margin-top:18px"><li>Dotknij przycisku <b>Udostępnij</b> (kwadrat ze strzałką w górę). Jeśli go nie widzisz, najpierw dotknij trzech kropek.</li><li>Wybierz <b>Do ekranu początkowego</b> i potwierdź.</li><li>Zamknij tę kartę i otwórz Kadr AM z nowej ikonki.</li></ol>${/CriOS|FxiOS/.test(navigator.userAgent) ? '<p class="uwaga">Najpewniej zadziała to w Safari.</p>' : ''}`;
  dol('<button class="lacze" data-a="bezikony">Używaj w przeglądarce mimo to</button>');
}
function rysujStart() {
  if (SAMA && IOS && !IKONA && !S.bezIkony && !S.sesje.length) { rysujInstalacje(); return; }
  const l = [...S.sesje].sort((a, b) => b.t - a.t);
  ekran.innerHTML = l.length ? `<h1>Nieruchomości</h1><div class="sesje">${l.map((s) => { const z = zSesji(s), u = listaUjec(s), g = u.filter((x) => najlepsze(s, x.klucz)).length; return `<button class="sesja" data-a="sesja" data-id="${s.id}">${miniatura(okladka(s) || z[0])}<span><b>${esc(s.nazwa)}</b><span class="szary">${RODZAJE[s.rodzaj].nazwa}, ${g} z ${u.length} zdjęć</span></span>${ik('dalej')}</button>`; }).join('')}</div>`
    : `<div class="start"><h1>Zdjęcia, które sprzedają mieszkanie</h1>${SCENA}<p>Pokażę Ci, gdzie stanąć i jak trzymać telefon. Zdjęcie zrobię sam, gdy kadr będzie dobry, a potem je wyprostuję i poprawię.</p></div>`;
  if (!DB.trwale()) ekran.insertAdjacentHTML('beforeend', '<p class="uwaga">Ta przeglądarka nie zapamięta zdjęć po zamknięciu karty. Pobierz je zaraz po sesji.</p>');
  dol(`<button class="glowny" data-a="nowa">${ik('plus')}Nowa nieruchomość</button><button class="lacze" data-a="instrukcja">Jak to działa?</button><button class="lacze" data-a="test">Test aparatu</button>`);
}
const dol = (h) => { $('.dol')?.remove(); if (h) ekran.insertAdjacentHTML('beforeend', `<div class="dol"><div>${h}</div></div>`); };
const gora = (co, prawo = '') => `<div class="pasek"><button class="ikona" data-a="${co}" aria-label="Wróć">${ik('wstecz')}</button>${prawo}</div>`;

function rysujNowa() {
  const n = S.nowa;
  ekran.innerHTML = `${gora('start')}<h1>${n.id ? 'Zmień listę' : 'Co fotografujesz?'}</h1><label class="pole">Nazwa albo adres<input id="nazwa" autocomplete="off" placeholder="np. Długa 12" value="${esc(n.nazwa)}"></label>
  <div class="chipy">${Object.entries(RODZAJE).map(([k, r]) => `<button class="chip" data-a="rodzaj" data-k="${k}" aria-pressed="${k === n.rodzaj}">${r.nazwa}</button>`).join('')}</div>
  <p style="margin-top:22px;font-weight:600">Ile jest pomieszczeń?</p><div class="kroki" style="margin-top:8px">${RODZAJE[n.rodzaj].wybor.map((k) => `<div class="krok ${n.pokoje[k] ? '' : 'zero'}"><span>${POKOJE[k].nazwa}</span><span class="licz"><button data-a="mniej" data-k="${k}" aria-label="Mniej: ${POKOJE[k].nazwa}" ${n.pokoje[k] ? '' : 'disabled'}>−</button><b>${n.pokoje[k] || 0}</b><button data-a="wiecej" data-k="${k}" aria-label="Więcej: ${POKOJE[k].nazwa}">+</button></span></div>`).join('')}</div>`;
  const u = Object.values(n.pokoje).reduce((a, b) => a + b, 0);
  dol(`<button class="glowny" data-a="utworz" ${u ? '' : 'disabled'}>${n.id ? 'Zapisz' : 'Dalej'}</button>`);
}
function okladka(s) {
  const z = zSesji(s).filter((x) => x.stan === 'gotowe'); if (!z.length) return null;
  const wsk = z.find((x) => x.id === s.okladka); if (wsk) return wsk;
  const G = { salon: 60, lokal: 60, dzialka: 60, elewacja: s.rodzaj === 'mieszkanie' ? 10 : 120 }, g = (x) => (x.mistrz ? x.mistrz.okladka * 2 : (G[x.typ] || 0) + (x.ocena?.pkt || 0) * 0.5 - (x.H > x.W ? 40 : 0)); // portale pokazują miniaturę w poziomie
  return z.reduce((a, b) => (g(b) > g(a) ? b : a));
}
const tylkoTu = (s) => zSesji(s).filter((x) => x.zrodlo !== 'aparat' && !x.oddane && x.t > (s.pobrane || 0)); // wgrane z Aparatu i tak są w Zdjęciach
function kartaBrakow(s) {
  const b = braki(s, zSesji(s)), nbr = b.filter((x) => x.rodzaj === 'brak'), l = [...(nbr.length > 1 ? [{ id: '', pokoj: 'Brakuje zdjęć', t: nbr.map((x) => x.pokoj).join(', '), kp: nbr[0].kp, klucz: nbr[0].klucz }] : nbr), ...b.filter((x) => x.rodzaj !== 'brak')];
  if (!l.length) return zSesji(s).some((z) => z.stan === 'czeka') ? '' : '<section class="braki ok"><h2>Masz komplet</h2><p>Każde pomieszczenie ma dobre zdjęcie. Możesz wychodzić.</p></section>';
  return `<section class="braki"><h2>Zanim wyjdziesz</h2>${l.map((x) => `<div><button data-a="${x.rodzaj === 'lista' ? 'zmien' : 'dorob'}" data-kp="${x.kp || ''}" data-k="${x.klucz || ''}"><b>${esc(x.pokoj)}</b><span>${esc(x.t)}</span></button>${x.id ? `<button class="ikona" data-a="odpusc" data-id="${x.id}" aria-label="Pomiń: ${esc(x.pokoj)}">${ik('x')}</button>` : ''}</div>`).join('')}</section>`;
}
function rysujSesja() {
  const s = S.sesja, u = listaUjec(s), z = zSesji(s), klucze = new Set(u.map((x) => x.klucz)), gotowe = u.filter((x) => najlepsze(s, x.klucz)).length;
  const luzne = z.filter((x) => !klucze.has(x.klucz)), okl = okladka(s);
  const grupy = Map.groupBy ? Map.groupBy(u, (x) => x.pokoj) : u.reduce((m, x) => m.set(x.pokoj, [...(m.get(x.pokoj) || []), x]), new Map());
  ekran.innerHTML = `${gora('start', '<button class="lacze" data-a="zmien">Zmień listę</button>')}<h1>${esc(s.nazwa)}</h1><div class="postep"><i style="transform:scaleX(${u.length ? gotowe / u.length : 0})"></i></div><p class="szary">Zrobione ${gotowe} z ${u.length} zdjęć</p>${SAMA && tylkoTu(s).length ? `<p class="uwaga">Tylko w tej aplikacji: ${tylkoTu(s).length} ${odm(tylkoTu(s).length, 'zdjęcie', 'zdjęcia', 'zdjęć')}. Po sesji dotknij „Zapisz lub wyślij” i zachowaj wszystkie w Zdjęciach.</p>` : ''}
  ${gotowe ? kartaBrakow(s) : ''}
  ${[...grupy].map(([p, l]) => `<section class="pok"><h2>${esc(p)}</h2>${l.map((x) => { const f = najlepsze(s, x.klucz), q = ujecie(x); return `<button class="uj" data-a="${f ? 'zdjecie' : 'rob'}" data-id="${f?.id || ''}" data-k="${x.klucz}">${miniatura(f) }<span><b>${esc(q.nazwa && !q.dodatkowe ? q.nazwa : `Zdjęcie ${x.nr + 1}`)}</b><small>${f ? (f === okl ? 'Zdjęcie główne' : esc(f.mistrz?.werdykt || f.ocena?.rady[0] || (f.stan === 'czeka' ? 'Obrabiam zdjęcie' : f.stan === 'blad' ? 'Nie udało się obrobić' : 'Bez uwag'))) : esc(q.nazwa || !POKOJE[x.typ].wnetrze ? q.stan : 'Pokażesz mi to miejsce, a wybiorę ujęcie')}</small></span>${f ? kolko(f) : ''}</button>`; }).join('')}${z.filter((f) => l.some((x) => x.klucz === f.klucz && najlepsze(s, x.klucz) !== f)).map((f) => `<button class="uj" data-a="zdjecie" data-id="${f.id}">${miniatura(f)}<span><b>Poprzednia próba</b><small>Starsze zdjęcie tego samego miejsca</small></span>${kolko(f)}</button>`).join('')}<div class="dwa"><button class="lacze" data-a="dodatkowe" data-k="${l[0].kp}">Zrób kolejne</button><button class="lacze" data-a="wgraj" data-k="${l[0].kp}">Wgraj z Aparatu</button></div></section>`).join('')}
  ${luzne.length ? `<section class="pok"><h2>Nieprzypisane zdjęcia</h2><button class="glowny" data-a="przypisz" style="margin-bottom:12px">Przypisz do pomieszczeń</button>${luzne.map((f) => `<button class="uj" data-a="zdjecie" data-id="${f.id}">${miniatura(f)}<span><b>${f.typ ? POKOJE[f.typ].nazwa : 'Bez pomieszczenia'}</b><small>${esc(f.mistrz?.werdykt || f.ocena?.rady[0] || '')}</small></span>${kolko(f)}</button>`).join('')}</section>` : ''}
  <section class="pok" style="display:grid;gap:10px"><button class="drugi" data-a="wgraj">Wgraj zdjęcia z Aparatu</button>${z.length && !luzne.length ? '<button class="drugi" data-a="przypisz">Przenieś zdjęcia do innych pomieszczeń</button>' : ''}${M.dostepny() && z.length ? '<button class="drugi" data-a="mistrz">Niech Claude oceni wszystkie zdjęcia</button>' : ''}<button class="lacze zle" data-a="usun-sesje">Usuń tę nieruchomość</button></section>`;
  const brak = u.find((x) => !najlepsze(s, x.klucz));
  dol(`<div class="${z.length ? 'dwa' : ''}">${brak ? `<button class="glowny" data-a="rob" data-k="${brak.klucz}">${ik('aparat')}${gotowe ? 'Rób dalej' : 'Zacznij robić zdjęcia'}</button>` : ''}${z.length ? `<button class="${brak ? 'drugi' : 'glowny'}" data-a="eksport">Zapisz lub wyślij</button>` : ''}${!brak && z.length ? '<button class="drugi" data-a="wgraj">Dodaj zdjęcia</button>' : ''}</div>`);
}
// zaznaczasz kilka zdjęć i dotykasz pomieszczenia; kafelki układają się na nowo tylko po przypisaniu, żeby nic nie uciekło spod palca
const wybrane = new Set();
const pokojeSesji = (s) => [...new Map(listaUjec(s).map((x) => [x.kp, x.pokoj]))];
const pokojZdjecia = (z) => z.klucz?.replace(/-\d+$/, '') || null;
const tloKafla = (z) => (z.mini ? `background-image:url(${url(z.id + '-mini', z.mini)})` : '');
function rysujPrzypisz() {
  const s = S.sesja, z = zSesji(s), p = pokojeSesji(s), znane = new Set(p.map(([k]) => k)); for (const i of wybrane) if (!S.zdjecia.has(i)) wybrane.delete(i);
  const kafle = (n, l, k) => (l.length ? `<section class="pok"><div class="nagl"><h2>${esc(n)}</h2><button class="lacze" data-a="zaznacz-grupe" data-k="${k}">Zaznacz wszystkie</button></div><div class="kafle" data-grupa="${k}">${l.map((f) => `<button class="kafel" data-a="zaznacz" data-id="${f.id}" aria-label="Zdjęcie, ${esc(n)}" aria-pressed="${wybrane.has(f.id)}" style="${tloKafla(f)}"><i></i></button>`).join('')}</div></section>` : '');
  ekran.innerHTML = `${gora('sesja', '')}<h1>Które zdjęcie gdzie?</h1><p class="szary">Zaznacz zdjęcia jednego pomieszczenia, a potem dotknij jego nazwy na dole.</p>${kafle('Bez pomieszczenia', z.filter((f) => !znane.has(pokojZdjecia(f))), '')}${p.map(([k, n]) => kafle(n, z.filter((f) => pokojZdjecia(f) === k), k)).join('')}<div id="zapas"></div>`;
  dolPrzypisz();
}
function dolPrzypisz() {
  const n = wybrane.size, s = S.sesja;
  dol(n ? `<div class="wybor"><div class="nagl"><b>Zaznaczone: ${n}. Gdzie je przypisać?</b><button class="lacze" data-a="odznacz">Odznacz</button></div><div class="chipy">${pokojeSesji(s).map(([k, t]) => `<button class="chip" data-a="do-pokoju" data-k="${k}">${esc(t)}</button>`).join('')}</div></div>` : '<div><button class="glowny" data-a="sesja">Gotowe</button></div>');
  $('.dol').classList.toggle('pelny', !!n); $('#zapas').style.height = `${n ? $('.dol').offsetHeight : 0}px`;
  for (const g of document.querySelectorAll('.kafle')) g.previousElementSibling.lastElementChild.textContent = [...g.children].every((b) => wybrane.has(b.dataset.id)) ? 'Odznacz wszystkie' : 'Zaznacz wszystkie';
}
function zaznacz(b, tak = !wybrane.has(b.dataset.id)) { wybrane[tak ? 'add' : 'delete'](b.dataset.id); b.setAttribute('aria-pressed', tak); }
async function doPokoju(kp) {
  const s = S.sesja, l = zSesji(s).filter((z) => wybrane.has(z.id)), nazwa = pokojeSesji(s).find(([k]) => k === kp)[1]; wybrane.clear();
  for (const z of l) { if (pokojZdjecia(z) === kp) continue; const w = wnetrze(z); await przenies(z, kp); if (wnetrze(z) !== w && !kolejka.includes(z.id)) przerob(z); }
  const zostalo = zSesji(s).filter((z) => !pokojZdjecia(z)).length; if (S.widok !== 'przypisz' || S.sesja !== s) return;
  if (!zostalo && S.byloLuzne) { idz('sesja'); dymek('Wszystkie zdjęcia mają swoje pomieszczenia'); } else { rysuj(false); dymek(`${nazwa}: dodane ${l.length}${zostalo ? `, zostało ${zostalo}` : ''}`); }
}
async function pokaz(z, k, b) {
  const klucz = `${z.id}-${k}`;
  try { if (!adresy.has(klucz)) { const m = await zmniejszBlob(b, 1600, 0.88); if (S.zdjecie !== z) return; url(klucz, m); } const e = $('#ob-' + k); if (e && S.zdjecie === z) e.src = adresy.get(klucz); } catch (e) { console.warn(e); dymek('Nie udało się pokazać dużego zdjęcia. Zamknij inne karty i otwórz je ponownie.', 5000); }
}
async function rysujZdjecie() {
  const z = S.zdjecie, s = S.sesja, [org, wyn] = await Promise.all([DB.wez('pliki', z.id + '-org'), DB.wez('pliki', z.id + '-wyn')]);
  if (S.zdjecie !== z || S.widok !== 'zdjecie') return;
  const o = z.ocena, m = z.mistrz, u = listaUjec(s);
  const rady = [...new Set([...(m?.popraw || []), ...(o?.rady || [])])];
  ekran.innerHTML = `${gora('sesja', `<button class="lacze zle" data-a="usun">Usuń</button>`)}
  <div class="porown ${z.H > z.W ? 'pion' : ''}" id="porown"><img alt="Zdjęcie przed obróbką" id="ob-org" src="${url(z.id + '-mini', z.mini)}">${wyn ? `<img class="po" alt="Zdjęcie po obróbce" id="ob-wyn" src="${url(z.id + '-mini', z.mini)}"><i></i><span>Przed</span><span>Po</span>` : ''}</div>
  ${o && z.stan !== 'blad' ? `<div class="wynik">${kolko(z)}<div><h2>${punkty(z) < 55 ? 'Lepiej powtórz' : punkty(z) < 70 ? 'Może być, ale stać Cię na lepsze' : !m && !('Kompozycja' in o.czesci) ? 'Technicznie dobre' : punkty(z) >= 85 ? 'Świetne zdjęcie' : 'Dobre zdjęcie'}</h2><p class="szary">${m ? esc(m.werdykt) : 'Kompozycja' in o.czesci ? 'Kompozycja to 60% oceny, a reszta to światło, ostrość, proste ściany i porządek.' : 'Oceniam światło, ostrość i proste ściany. Kompozycji ta liczba nie obejmuje.'}</p></div></div>` : z.stan === 'blad' ? `<p class="uwaga">Nie udało się obrobić zdjęcia. ${esc(z.blad)} Oryginał jest bezpieczny.</p>` : '<div class="wynik"><span class="pkt cz"><i class="kreci"></i></span><h2>Obrabiam zdjęcie</h2></div>'}
  ${rady.length ? `<ul class="rady">${rady.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>` : ''}
  <div class="dwa" style="margin:14px 0">${z.klucz ? `<button class="drugi" data-a="rob" data-k="${z.klucz}">Powtórz</button>` : ''}<button class="drugi" data-a="glowne">${okladka(s) === z ? 'To zdjęcie główne' : 'Ustaw jako główne'}</button>${M.dostepny() && z.stan === 'gotowe' ? '<button class="drugi" data-a="mistrz1">Zapytaj Claude’a o ocenę</button>' : ''}</div>
  ${o ? `<div class="miary">${Object.entries(o.czesci).map(([k, v]) => `<div class="miara"><span>${k}</span><i style="--v:${v}%"></i></div>`).join('')}</div>` : ''}
  <h2 style="margin:26px 0 6px">Poprawki</h2><label class="suwak">Siła<input id="sila" type="range" min="0" max="1" step=".05" value="${z.ust.sila ?? 1}"></label><label class="suwak">Jasność<input id="jasnosc" type="range" min="-1" max="1" step=".1" value="${z.ust.jasnosc ?? 0}"></label><label class="suwak">Barwa<input id="barwa" type="range" min="-1" max="1" step=".1" value="${z.ust.barwa ?? 0}" aria-label="Barwa: w lewo chłodniej, w prawo cieplej"></label><label class="suwak" style="grid-template-columns:1fr 28px">Prostuj ściany<input id="prostuj" type="checkbox" style="width:26px;height:26px;accent-color:#C99545" ${z.ust.prostuj === false ? '' : 'checked'}></label>
  <label style="display:block;margin-top:16px;font-weight:600">Pomieszczenie<select id="przypisz" style="margin-top:8px;font-weight:400"><option value="">Nieprzypisane</option>${[...new Map(u.map((x) => [x.kp, x.pokoj]))].map(([k, n]) => `<option value="${k}" ${z.klucz?.replace(/-\d+$/, '') === k ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
  // na ekran idzie zmniejszona kopia z płótna: szybciej i tą samą drogą, którą na pewno działają miniatury
  for (const [k, b] of [['wyn', wyn], ['org', org]]) if (b) pokaz(z, k, b);
  const p = $('#porown'); if (wyn) { const f = (e) => { const r = p.getBoundingClientRect(); p.style.setProperty('--x', `${Math.max(0, Math.min(100, (e.clientX - r.left) / r.width * 100))}%`); }; p.onpointerdown = (e) => { p.setPointerCapture(e.pointerId); f(e); p.onpointermove = f; }; p.onpointerup = p.onpointercancel = () => (p.onpointermove = null); }
  for (const k of ['sila', 'jasnosc', 'barwa', 'prostuj']) $('#' + k).onchange = (e) => { z.ust[k] = k === 'prostuj' ? e.target.checked : Number(e.target.value); przerob(z); };
  $('#przypisz').onchange = async (e) => { const w = wnetrze(z); await przenies(z, e.target.value || null); if (wnetrze(z) !== w) przerob(z); else { rysuj(false); dymek('Zapisane'); } };
}
function rysuj(przewin = true) { const y = scrollY; ({ start: rysujStart, nowa: rysujNowa, sesja: rysujSesja, zdjecie: rysujZdjecie, przypisz: rysujPrzypisz, wybor: rysujWybor })[S.widok](); scrollTo(0, przewin ? 0 : y); }
const idz = (w) => { S.widok = w; rysuj(); };

// ---------- kolejka obróbki ----------
const TOK = id(); // kierunki z czujnika są ważne tylko do zamknięcia aplikacji
const wnetrze = (z) => POKOJE[z.typ]?.wnetrze ?? true;
const kolejka = []; let mieli = false;
const BOK = 3264; // 8 Mpx: więcej niż pokazują portale, a telefon nie dławi się pamięcią
function przerob(z) { z.stan = 'czeka'; z.poObrobce = false; DB.zapisz('zdjecia', z.id, z).catch(() => {}); kolejka.push(z.id); if (S.widok === 'sesja' || S.widok === 'zdjecie') rysuj(false); miel(); }
async function miel() {
  if (mieli) return; mieli = true;
  while (kolejka.length) {
    const z = S.zdjecia.get(kolejka.shift()); if (!z) continue;
    try {
      const org = await DB.wez('pliki', z.id + '-org'), i = await rozkoduj(org, BOK); z.W = i.W; z.H = i.H;
      if (!z.miara) { await pomiar(z, org); }
      const w = await praca.zrob('obrob', { data: i.data, width: i.width, height: i.height }, { ...z.ust, wnetrze: wnetrze(z), ton: z.ton });
      z.par = { obrot: w.par.obrot, piony: w.par.piony }; z.odcien = w.odcien || null;
      const b = await jpeg(w, 1e9, 0.93); await DB.zapisz('pliki', z.id + '-wyn', b);
      z.mini = await zmniejszBlob(b, 480, 0.82); zwolnij(z.id + '-wyn'); zwolnij(z.id + '-mini'); await ocenGotowe(z); z.stan = 'gotowe'; delete z.blad;
    } catch (e) { z.stan = 'blad'; z.blad = e.message || 'Spróbuj jeszcze raz.'; }
    if (!S.zdjecia.has(z.id)) { await DB.usun('pliki', z.id + '-wyn'); continue; }
    await DB.zapisz('zdjecia', z.id, z).catch(() => dymek('Brak miejsca w telefonie. Zapisz zdjęcia i usuń stare nieruchomości.', 6000));
    if (S.widok === 'sesja' || (S.widok === 'zdjecie' && S.zdjecie === z) || S.widok === 'start') rysuj(false);
    if (S.widok === 'wybor' && S.sesja?.id === z.sesja) przygotujWybor();
    if (S.widok === 'przypisz') { const k = $(`.kafel[data-id="${z.id}"]`); if (k) k.style.cssText = tloKafla(z); }
    if (!ap.hidden) { miniAparatu(); poWyniku(z); }
  }
  mieli = false; for (const s of new Set([...S.zdjecia.values()].map((z) => z.sesja))) wyrownajKolory(s);
}
// Po sesji wszystkie wnętrza dostają wspólny odcień bieli. Czeka na zamknięcie aparatu, bo dopiero wtedy wiadomo, jak wygląda całość.
async function wyrownajKolory(sid) {
  if (mieli || kolejka.length || !ap.hidden) return; const l = [...S.zdjecia.values()].filter((z) => z.sesja === sid && z.stan === 'gotowe' && z.mini && wnetrze(z)); if (l.length < 3) return;
  for (const z of l) if (z.odcien === undefined) try { const c = zPlotnaObraz(await obraz(z.mini)); z.odcien = odcien(c.getContext('2d').getImageData(0, 0, c.width, c.height)); c.width = c.height = 0; } catch { z.odcien = null; } // zdjęcia zrobione starszą wersją
  if (mieli || kolejka.length || !ap.hidden) return; const t = wspolny(l.map((z) => z.odcien)), d = l.filter((z, i) => { const n = t[i] || { a: 0, b: 0 }, b = z.ton || { a: 0, b: 0 }; if (Math.hypot(n.a - b.a, n.b - b.b) < 1.5) return false; z.ton = n; return true; });
  if (!d.length) return; if (S.sesja?.id === sid && S.widok !== 'start') dymek(`Wyrównuję kolory: ${d.length} ${odm(d.length, 'zdjęcie', 'zdjęcia', 'zdjęć')}`, 4000);
  for (const z of d) { z.stan = 'czeka'; z.poObrobce = false; kolejka.push(z.id); } if (['sesja', 'zdjecie', 'start'].includes(S.widok)) rysuj(false); miel();
}
async function pomiar(z, org) {
  const sr = await rozkoduj(org, 1536), ostrosc = ostroscPelna(sr), c = document.createElement('canvas'); c.width = sr.width; c.height = sr.height; c.getContext('2d').putImageData(new ImageData(sr.data, sr.width, sr.height), 0, 0);
  const maly = document.createElement('canvas'), sk = 480 / Math.max(sr.width, sr.height); maly.width = Math.round(sr.width * sk); maly.height = Math.round(sr.height * sk); const g = maly.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, maly.width, maly.height);
  const m = await praca.zrob('zmierz', g.getImageData(0, 0, maly.width, maly.height)); delete m.mini; m.ostrosc = ostrosc; z.miara = m;
  await Promise.race([W.wczytaj(), new Promise((r) => setTimeout(r, 15000))]);
  z.wykryte = W.wykryj(c, z.typ);
  try { // dokładny model przedmiotów zastępuje szybki, a gdy go nie ma, zostaje szybki
    if (await Promise.race([OKO.wczytaj().then((ok) => ok && R.wczytaj()), new Promise((r) => setTimeout(() => r(false), 60000))])) {
      const r = await R.obejrzyj(c, z.typ || '', kolejka.length < 8); if (!z.typ) { z.typ = R.zgadnijPokoj(r.l); if (z.typ) dopasuj(z); }
      const w = R.zasady(r.l, z.typ || '', r.stanem); z.wykryte = w.map((q) => ({ co: ['osoba', 'lustro'].includes(q.co) ? 'person' : q.co, nazwa: q.nazwa, schowaj: true, x: q.x, y: q.y, w: q.w, h: q.h })); z.porzadek = R.zdania(w.filter((q) => !['osoba', 'lustro'].includes(q.co))).map((t) => t + '.');
    }
  } catch (e) { console.warn('rzeczy', e); }
  if (!z.typ) { z.typ = W.zgadnijPokoj(z.wykryte); if (z.typ) dopasuj(z); }
  z.ocena = ocen(m, { wykryte: z.wykryte, porzadek: z.porzadek, wnetrze: wnetrze(z), ob: z.ob || 1, W: sr.width, H: sr.height, wysokosc: z.zrodlo === 'aparat' ? Math.min(z.W, z.H) : 0 });
  c.width = c.height = 0;
}
const LEPSZY = { elewacja: 'Odejdź dalej, żeby zmieścić cały budynek i trochę nieba, najlepiej pod kątem, a nie na wprost.', ogrod: 'Stań w rogu ogrodu i pokaż w tle dom albo drzewa.', dzialka: 'Stań w rogu działki albo wyżej i pokaż, gdzie się kończy.', balkon: 'Stań w rogu balkonu i pokaż podłogę razem z widokiem.', widok: 'Pokaż mniej parapetu, a więcej tego, co widać w oddali.', garaz: 'Stań w bramie i pokaż całe miejsce.' };
const lepszyKadr = (typ) => LEPSZY[typ] || 'Pokaż dwie ściany i kawałek podłogi, a mniej pustej ściany.';
// Ocena gotowego zdjęcia, takiego, jakie zobaczy odbiorca: po obróbce i ręcznych poprawkach. Z oryginału zostają rady,
// ostrość i porządek, bo tego obróbka nie zmienia.
async function ocenGotowe(z) {
  const c = zPlotnaObraz(await obraz(z.mini)), m = await praca.zrob('zmierz', c.getContext('2d').getImageData(0, 0, c.width, c.height)); delete m.mini; m.ostrosc = z.miara?.ostrosc ?? 6.5;
  const o = ocen(m, { wykryte: z.wykryte, wnetrze: wnetrze(z), ob: z.ob || 1, W: c.width, H: c.height }), zew = !wnetrze(z), SLABY = `Kadr jest słaby. ${lepszyKadr(z.typ)}`;
  o.rady = (z.ocena?.rady || []).filter((r) => !r.startsWith('Kadr jest słaby.')); let pelna = false;
  if (await Promise.race([OKO.wczytaj(), new Promise((r) => setTimeout(() => r(false), 60000))])) {
    const r = await OKO.ocenZOdciskiem(c, zew); z.odcisk = r.odcisk; pelna = true;
    const k = OKO.punkty(r.y, zew); o.czesci = { Kompozycja: k, ...o.czesci }; z.technika = o.pkt; o.pkt = razem(k, o.pkt); z.skala = 2; if (k < 45) o.rady.unshift(SLABY);
  }
  c.width = c.height = 0; z.ocena = o; z.poObrobce = pelna; return pelna;
}
// każde zdjęcie ma własne miejsce w pomieszczeniu; gdy wolnych brakuje, pokój dostaje kolejne
function miejsceW(s, kp, z) {
  const u = listaUjec(s).filter((x) => x.kp === kp), w = u.find((x) => !zSesji(s).some((q) => q !== z && q.klucz === x.klucz)); if (w || !u.length) return w || null;
  s.dodatkowe = { ...s.dodatkowe, [kp]: (s.dodatkowe?.[kp] || 0) + 1 }; return listaUjec(s).filter((x) => x.kp === kp).at(-1);
}
const nrDod = (s, x) => x.nr - (s.plany?.[x.kp]?.ujecia?.length || 1); // które z kolei dodatkowe zdjęcie w tym miejscu
function zwolnijMiejsce(s, klucz) { // po przeniesieniu albo usunięciu nie zostaje puste „dodatkowe” miejsce
  const u = listaUjec(s), x = u.find((q) => q.klucz === klucz); if (!x?.q.dodatkowe || zSesji(s).some((q) => q.klucz === klucz)) return;
  s.dodatkowe = { ...s.dodatkowe, [x.kp]: s.dodatkowe[x.kp] - 1 }; if (s.dodPlany?.[x.kp]) s.dodPlany = { ...s.dodPlany, [x.kp]: s.dodPlany[x.kp].filter((_, j) => j !== nrDod(s, x)) };
  for (const q of zSesji(s)) { const m = q.klucz?.match(/^(.*)-(\d+)$/); if (m && m[1] === x.kp && Number(m[2]) > x.nr + 1) { q.klucz = `${x.kp}-${m[2] - 1}`; DB.zapisz('zdjecia', q.id, q).catch(() => {}); } }
}
async function przenies(z, kp) { // kp: pomieszczenie albo null (poza listą)
  const s = S.sesje.find((q) => q.id === z.sesja), byl = z.klucz; z.klucz = null; if (byl) zwolnijMiejsce(s, byl);
  const x = kp ? miejsceW(s, kp, z) : null; if (x) { z.klucz = x.klucz; z.typ = x.typ; } await DB.zapisz('zdjecia', z.id, z); await DB.zapisz('sesje', s.id, s);
}
async function rozdziel() { // zdjęcia wgrane kiedyś na to samo miejsce, z których widać było tylko ostatnie
  for (const s of S.sesje) { const zaj = new Set(); let zm = false;
    for (const z of zSesji(s).reverse()) { if (!z.klucz) continue; if (!zaj.has(z.klucz)) { zaj.add(z.klucz); continue; } if (z.zrodlo !== 'aparat') continue; const x = miejsceW(s, z.klucz.replace(/-\d+$/, ''), z); if (x) { z.klucz = x.klucz; zaj.add(x.klucz); zm = true; await DB.zapisz('zdjecia', z.id, z).catch(() => {}); } }
    if (zm) await DB.zapisz('sesje', s.id, s).catch(() => {}); }
}
function dopasuj(z) {
  const s = S.sesje.find((x) => x.id === z.sesja), para = { kuchnia: 'aneks', aneks: 'kuchnia' }[z.typ], jest = (t) => t && s.pokoje[t]; if (!jest(z.typ) && jest(para)) z.typ = para;
  const l = listaUjec(s).filter((q) => q.typ === z.typ), x = l.find((q) => !najlepsze(s, q.klucz)) || (l.length ? miejsceW(s, l[0].kp, z) : null); if (x) { z.klucz = x.klucz; DB.zapisz('sesje', s.id, s).catch(() => {}); }
}
async function dodaj(blob, { klucz = null, typ = null, ob = 1, zrodlo, mini, t = Date.now(), sesja = S.sesja }) {
  const z = { id: id(), sesja: sesja.id, klucz, typ, ob, zrodlo, t, ust: {}, stan: 'czeka', mini };
  try { await DB.zapisz('pliki', z.id + '-org', blob); await DB.zapisz('zdjecia', z.id, z); if ((await DB.wez('pliki', z.id + '-org'))?.size !== blob.size) throw new Error('niezapisane'); } catch { dymek('To zdjęcie NIE zapisało się w telefonie. Najpewniej brakuje miejsca: pobierz gotowe zdjęcia i usuń stare nieruchomości.', 9000); return null; }
  S.zdjecia.set(z.id, z); kolejka.push(z.id); miel(); return z;
}
let celWgrania = null;
async function wgraj(pliki) {
  const kp = celWgrania, typ = kp?.replace(/-\d+$/, '') || null; celWgrania = null;
  const l = [...pliki].filter((f) => /image|heic|heif/i.test(f.type) || /\.(jpe?g|heic|heif|png|webp)$/i.test(f.name)).sort((a, b) => a.lastModified - b.lastModified); if (!l.length) return;
  const s = S.sesja; let t = Date.now(), n = 0, ok = 0;
  for (const f of l) {
    dymek(`Wgrywam ${++n} z ${l.length}`, 60000); const mini = await zmniejszBlob(f, 480, 0.8).catch(() => undefined);
    if (await dodaj(f, { zrodlo: 'aparat', t: t++, typ, sesja: s, mini, klucz: kp ? miejsceW(s, kp)?.klucz : null })) ok++; else break;
  }
  if (kp) await DB.zapisz('sesje', s.id, s).catch(() => {});
  if (ok === l.length) dymek(`Wgrane: ${ok}`); if (S.sesja !== s || S.widok !== 'sesja') return;
  if (!kp && ok) AKCJE.przypisz(); else rysuj(false);
}

// ---------- aparat ----------
// dodatkowe miejsce na jedną próbę; jeśli zdjęcie nie powstanie, znika przy zamknięciu aparatu
function nowaProba(s, kp) { const ile = s.dodatkowe?.[kp] || 0, x = miejsceW(s, kp); if ((s.dodatkowe?.[kp] || 0) > ile) A.proby = [...(A.proby || []), kp]; DB.zapisz('sesje', s.id, s).catch(() => {}); return x.klucz; }
function sprzatnijProby(s) { for (const kp of A.proby || []) { const x = listaUjec(s).filter((q) => q.kp === kp && q.q.dodatkowe && !zSesji(s).some((f) => f.klucz === q.klucz)).at(-1); if (x) zwolnijMiejsce(s, x.klucz); } A.proby = []; DB.zapisz('sesje', s.id, s).catch(() => {}); }
const A = { ujecie: null, m: null, wyk: [], dobrze: 0, petla: 0, zajety: false, auto: pamiec.get('auto') !== '0', glos: false, rob: false, porada: '' };
async function aparat(klucz) {
  const u = listaUjec(S.sesja); A.ujecie = u.find((x) => x.klucz === klucz) || u[0];
  A.glos = false; A.auto = pamiec.get('auto') !== '0'; // asystent rusza tylko wtedy, gdy ktoś go włączy przyciskiem
  A.czekajDo = performance.now() + 20000; A.ostatnie = null; A.prowadz = false; // sam z siebie milczy; odzywa się na polecenie, a na bieżąco radzi dopiero po „prowadź mnie”
  { const t = $('#ap-tlo'); t.width = t.height = 1; } A.mowiona = ''; nowyKadr(); pamiec.set('wroc', `${S.sesja.id}|${A.ujecie.klucz}`); D.hidden = true; ap.hidden = false; ciemnyEkran(true); document.body.style.overflow = 'hidden'; $('.dol')?.remove(); karta(true);
  $('#ap-auto').setAttribute('aria-pressed', A.auto); $('#ap-glos').setAttribute('aria-pressed', A.glos); if (A.glos) ASY.odblokuj(); OKO.wczytaj().then((ok) => ok && R.wczytaj()); miniAparatu(); W.wczytaj(); praca.zrob('przygotuj').catch(() => {});
  try { await K.czujniki(); await K.zgody(); await K.wlacz($('#video'), { dzwiek: A.glos }); } catch (e) { zamknijAparat(); brakAparatu(e); return; }
  pilnujObrazu();
  if (ap.hidden) { K.wylacz(); return; }
  odNowa(); pamiec.set('wroc', ''); try { A.blok = await navigator.wakeLock?.request('screen'); } catch { /* ekran może przygasnąć */ }
  if (A.glos) wlaczAsystenta(); await ustawObiektyw(); clearTimeout(A.petla); petla(); cancelAnimationFrame(A.raf); poziomica();
}
// Safari potrafi zgasić aparat (mikrofon, powrót z tła, telefon, zrzut ekranu) i samo go nie włącza. Co chwilę sprawdzamy, czy obraz żyje.
let straz = 0;
K.kamera.naPrzerwe = (tak) => { const c = $('#stop-klatka'); if (tak && pl480.width > 100 && !ap.hidden) { c.width = pl480.width; c.height = pl480.height; c.getContext('2d').drawImage(pl480, 0, 0); } c.hidden = !tak || ap.hidden || pl480.width < 101; };
ASY.asystent.mikrofon = async () => { if (K.kamera.odmowa) return null; if (K.kamera.mik?.readyState !== 'live') { const ob = K.kamera.ob; K.kamera.naPrzerwe(true); A.naprawa = true; try { await K.wlacz($('#video'), { dzwiek: true, odNowa: true }); await ustawObiektyw(ob); } finally { A.naprawa = false; A.zle = 0; setTimeout(() => K.kamera.naPrzerwe(false), 350); } } return K.kamera.mik; };
function pilnujObrazu() {
  clearInterval(straz); A.zle = 0; A.proba = 0; A.naprawa = false; A.obraz = true;
  straz = setInterval(async () => {
    if (ap.hidden) { clearInterval(straz); return; } if (document.hidden || A.naprawa) return;
    const s = K.zycie(), t = performance.now();
    if (s === 'ok') { if (!A.obraz) { A.obraz = true; A.mowiona = ''; $('#trener').textContent = ''; } A.zle = 0; if (t - (A.probaT || 0) > 8000) A.proba = 0; return; }
    A.zle ||= t; if (s === 'stoi') $('#video').play().catch(() => {}); const przerwa = t - A.zle; if (przerwa < 1500) return;
    A.obraz = false; A.dobrze = 0; A.oko = A.rz = null; const e = $('#trener'); e.className = 'uw';
    if (przerwa < 5000 && K.kamera.tor?.readyState === 'live') { e.textContent = 'Chwila, obraz zaraz wróci'; return; } // zwykle wraca sam; ponowne włączanie od razu tylko wydłużało przerwę
    if (A.proba >= 3) { e.textContent = s === 'czarny' ? 'Nic nie widzę. Sprawdź, czy nic nie zasłania obiektywu, i dotknij tutaj' : 'Aparat się zaciął. Dotknij tutaj'; if (A.glos && A.mowiona !== 'czarny') { A.mowiona = 'czarny'; mow('Nie widzę obrazu. Dotknij ekranu.'); } return; }
    if (A.proba && t - A.probaT < 2500) return;
    e.textContent = 'Chwila, włączam obraz ponownie'; A.proba++; A.probaT = t; await naprawObraz();
  }, 500);
}
async function naprawObraz() {
  if (A.naprawa) return; A.naprawa = true; const ob = K.kamera.ob; A.skan?.stop('anuluj');
  try { await K.wlacz($('#video'), { dzwiek: A.glos, odNowa: true }); $('#stop-klatka').hidden = true; await ustawObiektyw(ob); if (A.glos && ['slucha', 'bez mikrofonu'].includes(ASY.asystent.stan)) await ASY.wznow(); } catch (e) { console.warn('aparat', e.name); } finally { A.naprawa = false; A.zle = 0; }
}
function brakAparatu(e) {
  const odm_ = e.name === 'NotAllowedError' || e.name === 'SecurityError';
  okno.innerHTML = `<h2>${odm_ ? 'Aparat jest tu zablokowany' : 'Nie widzę aparatu'}</h2><p>${window.claude ? 'W aplikacji Claude aparat na żywo nie działa. Otwórz tę stronę w Safari i zezwól na aparat.' : 'Zezwól na aparat w Safari: przycisk po lewej stronie adresu, potem Ustawienia witryny.'}</p><p>Możesz też zrobić zdjęcia zwykłym Aparatem i je wgrać. Rozpoznam pokoje, obrobię i ocenię tak samo.</p><div class="stos"><button class="glowny" data-a="wgraj">Wgraj zdjęcia z Aparatu</button><button class="drugi" data-a="zamknij">Zamknij</button></div>`; okno.showModal();
}
function zamknijAparat() { A.skan?.stop('anuluj'); ap.classList.remove('skan'); A.rob = false; clearTimeout(A.petla); cancelAnimationFrame(A.raf); A.zapytanie?.abort(); K.wylacz(); A.blok?.release?.().catch(() => {}); clearInterval(A.odliczanie); A.odliczanie = 0; A.glos = false; ASY.zamilknij(); ASY.wylacz(); ap.hidden = true; $('#stop-klatka').hidden = true; clearInterval(straz); ciemnyEkran(false); D.hidden = true; document.body.style.overflow = ''; pamiec.set('wroc', ''); sprzatnijProby(S.sesja); idz('sesja'); wyrownajKolory(S.sesja.id); }
// iPhone rozmywa górny pasek kolorem strony, więc przy aparacie strona też jest czarna
const ciemnyEkran = (tak) => { document.documentElement.classList.toggle('ciemny', tak); if (!tak) document.documentElement.classList.remove('bok', 'odwr'); $('meta[name=theme-color]').content = tak ? '#000000' : '#F5F3F1'; };
const nowyKadr = () => { A.stan = null; A.wyk = []; A.wys = null; A.pomiary = []; A.dobrze = 0; A.oko = A.naj = null; A.okoOd = 0; A.rz = null; A.rzOd = 0; A.rzBylo = new Map(); A.cel = null; A.celOk = false; };
const kluczCelu = (x) => `${S.sesja.id}-${x.klucz}-cel`;
const gruby = (t, slowo) => (t.startsWith(slowo) ? `<b>${slowo}</b>${esc(t.slice(slowo.length))}` : `<b>${slowo}:</b> ${esc(t)}`);
const kroki = (l) => `<ol>${l.filter(Boolean).map((t) => `<li>${t}</li>`).join('')}</ol>`;
function karta(pok = true, poCichu = false) {
  const k = $('#karta'), x = A.ujecie, q = x.q, P = POKOJE[x.typ], zPlanu = !!q.cel, widac = zPlanu && q.mini ? url(kluczCelu(x), q.mini) : ''; k.hidden = !pok; A.dobrze = 0; $('#ap-mistrz').hidden = OKO.zepsute();
  $('#ap-ujecie').innerHTML = `${esc(x.pokoj)}${q.nazwa ? `<small>${esc(q.nazwa)}</small>` : ''}<small id="ap-pkt"></small>`;
  $('#cel').hidden = !widac; if (widac) $('#cel img').src = widac;
  if (!pok) return;
  const pyta = !zPlanu && P.wnetrze && !OKO.zepsute(), map = zPlanu ? mapka(q.mapa, q.kier, q.ob, q.pion) : schemat(x.typ), wPokoju = listaUjec(S.sesja).filter((y) => y.kp === x.kp), lista = S.sesja.plany?.[x.kp]?.lista?.length ? S.sesja.plany[x.kp].lista : P.lista;
  const slonce = P.slonce ? `<details><summary>Kiedy słońce oświetli tę ścianę?</summary><p class="szary" style="margin:8px 0">W którą stronę patrzy?</p><div class="chipy" style="color:#1F1D1A">${[['Północ', 0], ['Wschód', 90], ['Południe', 180], ['Zachód', 270]].map(([n, a]) => `<button class="chip" data-a="slonce" data-k="${a}">${n}</button>`).join('')}</div><p id="slonce" style="margin-top:8px"></p></details>` : '';
  const pomin = '<button class="lacze jasne" data-a="pomin">Pomiń</button>';
  k.innerHTML = `<div class="kar ${widac || map ? '' : 'bez'}">${widac || map ? `<div class="obrazki ${widac && map ? 'dwa-obr' : ''}">${widac ? `<figure><img alt="Tak ma wyglądać zdjęcie" src="${widac}"><figcaption>Tak ma wyglądać</figcaption></figure>` : ''}${map ? `<figure>${map}</figure>` : ''}</div>` : ''}<div class="tresc">${wPokoju.length > 1 || q.pkt ? `<p class="szary">${wPokoju.length > 1 ? `Zdjęcie ${x.nr + 1} z ${wPokoju.length} w tym miejscu` : ''}${wPokoju.length > 1 && q.pkt ? ', ' : ''}${q.pkt ? `${wPokoju.length > 1 ? 'kadr' : 'Kadr'} ${naSkali(q.pkt)} na 100` : ''}</p>` : ''}<h2>${esc(x.pokoj)}</h2>${ciemnoNaDworze() && naDworze(x.typ) ? '<p class="szary">Na dworze jest ciemno. To zdjęcie lepiej zrobić za dnia.</p>' : ''}${pyta
    ? `${kroki([`<b>Stań tam, gdzie żółta kropka.</b> ${['lazienka', 'wc', 'garderoba'].includes(x.typ) ? 'Zwykle najlepszy jest próg.' : x.typ === 'przedpokoj' || x.typ === 'klatka' ? 'Zwykle najlepszy jest koniec korytarza.' : 'Zwykle najlepszy jest róg, z oknem z boku.'}`, '<b>Pokaż mi pokój.</b> Dotknij przycisku i obróć się od ściany do ściany.', '<b>Idź za strzałkami.</b> Narysuję Twój pokój i pokażę, jak ma wyglądać zdjęcie.'])}<button class="glowny" data-a="obchod">Pokaż pokój</button><div class="dwa"><button class="lacze jasne" data-a="kadruj">Sam wybiorę ujęcie</button>${pomin}</div>`
    : `${kroki([zPlanu && map ? '<b>Stań tam, skąd pokazywałeś pokój.</b> To kropka „Ty” na mapce.' : gruby(q.stan, 'Stań'), q.cel && gruby(q.cel, 'Celuj'), `<b>Telefon:</b> trzymaj ok. ${q.wys} cm nad podłogą${q.linia ? `, ${esc(q.linia)}` : ''}.`, lista.length && `<b>Przed zdjęciem:</b> ${esc(lista.join(', '))}.`])}${slonce}<button class="glowny" data-a="kadruj">Stoję, włącz aparat</button><div class="dwa">${x.typ !== 'widok' && !OKO.zepsute() ? `<button class="lacze jasne" data-a="obchod">${zPlanu ? 'Sprawdź z innego miejsca' : 'Pokaż mi to miejsce'}</button>` : ''}${pomin}</div>`}</div></div>`;
  k.insertAdjacentHTML('afterbegin', `<button class="szklo okr kar-x" data-a="koniec" aria-label="Zakończ fotografowanie">${ik('x')}</button>`);
  k.querySelector('.tresc').insertAdjacentHTML('beforeend', `<button class="lacze jasne asy" data-a="${A.glos ? 'polecenia' : 'asystent'}">${ik('mik')}${A.glos ? 'Co mogę powiedzieć?' : 'Steruj głosem'}</button>`); stanAsystenta();
  if (A.glos && !poCichu) mow(ciemnoNaDworze() && naDworze(x.typ) ? `${x.pokoj}. Na dworze jest ciemno, więc to zdjęcie zrób za dnia. Powiedz „dalej”, żeby je pominąć.` : pyta ? `${x.pokoj}. Stań tam, gdzie żółta kropka na mapce. Potem powiedz „Hej Kadr, pokaż pokój”.` : zPlanu ? `${x.pokoj}, ${(q.nazwa || 'ujęcie').toLowerCase()}. Stań tam, skąd pokazywałeś pokój. Potem powiedz „zaczynaj”.` : `${x.pokoj}. ${q.stan} Potem powiedz „zaczynaj”.`);
}

// ---------- obchód: model ogląda całe pomieszczenie i wybiera najlepszy kierunek ----------
const czekaj = (h2, p) => { const k = $('#karta'); k.hidden = false; k.innerHTML = `<div class="kar bez"><div class="tresc" style="justify-items:center;text-align:center"><i class="kreci duzy"></i><h2>${h2}</h2><p class="szary" id="czekaj-opis">${p}</p><button class="lacze jasne" data-a="przerwij">Przerwij</button></div></div>`; };
async function okoGotowe() { // pierwszy raz trzeba pobrać model, potem jest w pamięci
  if (OKO.gotowe()) return true;
  let stop = false; A.zapytanie = { abort: () => (stop = true) };
  czekaj('Wczytuję model', 'Przy pierwszym użyciu trwa to dłużej.');
  const t = setInterval(() => { const e = $('#czekaj-opis'); if (e && OKO.oko.postep) e.textContent = `Wczytane ${Math.round(OKO.oko.postep * 100)}%`; }, 300);
  const ok = await Promise.race([OKO.wczytaj(), new Promise((r) => { const q = setInterval(() => { if (stop || ap.hidden) { clearInterval(q); r(null); } }, 200); })]); clearInterval(t);
  if (ap.hidden) return false; if (!ok) { karta(true); if (ok === false) dymek('Nie udało się wczytać modelu. Połącz się raz z internetem.', 5000); }
  return !!ok;
}
// ocena na tej samej skali, co gotowe zdjęcie
const naSkali = (komp) => { const czl = A.rz?.pewne.some((q) => LUDZIE.includes(q.co)); return razem(komp, A.m ? technika(A.m, A.rz ? new Set(A.rz.pewne.filter((q) => !LUDZIE.includes(q.co)).map((q) => q.co)).size : 0, czl) : 100); };
const poza_ = () => { const c = K.czujnikZywy(); return { ob: K.kamera.ob, pitch: c?.pitch || 0, roll: -(c?.roll || 0) }; }; // przechył czujnika i obrazu mają przeciwne znaki
// obiektywy, którymi warto zrobić to miejsce: zwykły daje więcej szczegółów, więc szeroki musi być wyraźnie lepszy
const KARA_SZER = 0.8;
async function obchod() {
  if (!$('#video').videoWidth || !A.obraz) { dymek('Aparat się jeszcze włącza. Spróbuj za sekundę.'); return; }
  if (!(await okoGotowe())) return;
  const x = A.ujecie, P = POKOJE[x.typ], kl = [], zew = !P.wnetrze, szer = K.kamera.zoomy?.includes(0.5), krok = szer ? (P.ob === 0.5 || zew ? 14 : 26) : 11, mala = document.createElement('canvas'), praca_ = []; let ost = null, ostK = null, pop = null, popK = null, popT = 0, stoiOd = 0, koniec = null, zrobione = 0, suma = 0;
  karta(false); $('#cel').hidden = true; A.rob = true; A.cel = null; ap.classList.add('skan'); A.skan = { stop: (jak) => (koniec = jak) }; await ustawObiektyw(szer ? 0.5 : P.ob); await K.ustalony();
  const napis = (t) => { const e = $('#trener'); if (e.textContent !== t) e.textContent = t; e.className = ''; }, od = performance.now();
  const licznik = () => { const b = kl.reduce((a, q) => Math.max(a, ...q.l.map((k) => k.pkt)), 0); $('#skan-ile').textContent = b ? `Najlepszy kadr do tej pory: ${naSkali(b)} na 100` : ''; $('#skan-ok').disabled = !kl.length; };
  licznik(); napis('Obróć się od ściany do ściany'); if (A.glos) mow('Pokaż mi pokój. Obróć się z telefonem od ściany do ściany, a na końcu się zatrzymaj.');
  while (!koniec && kl.length < 30 && !ap.hidden) {
    await new Promise((r) => setTimeout(r, 90));
    try {
      const t = performance.now(), c = K.klatka(160, mala), d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data, m = new Uint8Array(192), cz = K.czujnikZywy(), kier = K.kierunek();
      for (let y = 0; y < 12; y++) for (let q = 0; q < 16; q++) m[y * 16 + q] = d[(((y + 0.5) * c.height / 12 | 0) * c.width + ((q + 0.5) * c.width / 16 | 0)) * 4 + 1];
      const ruch = pop ? rozne(pop, m) : 0, tempo = kier != null && popK != null ? Math.abs(OKO.roznicaKierunku(popK, kier)) / (t - popT) * 1000 : null; if (tempo !== null) suma += Math.abs(OKO.roznicaKierunku(popK, kier)); pop = m; popK = kier; popT = t;
      const szybko = tempo !== null ? tempo > 60 : ruch > 34, stoi = tempo !== null ? tempo < 4 : ruch < 5, nowy = !ost || (kier != null && ostK != null ? kl.every((q) => Math.abs(OKO.roznicaKierunku(q.kier, kier)) > krok) : rozne(ost, m) > (szer ? 34 : 22));
      if (cz && Math.abs(cz.pitch) > 16) { napis(cz.pitch > 0 ? '↓ Celuj trochę niżej' : '↑ Celuj trochę wyżej'); continue; }
      napis(szybko ? 'Trochę wolniej' : t - od < 4000 || !kl.length ? 'Obróć się od ściany do ściany' : stoi ? 'Mam. Obracaj dalej albo postój chwilę' : 'Dobrze, pokazuj dalej');
      if (nowy && !szybko) {
        const f = K.klatka(1280), q = { kier, poz: poza_(), l: [] }; kl.push(q); ost = m; ostK = kier; q.obraz = zPlotna(f, 1280, 0.85); const f2 = document.createElement('canvas'); f2.width = f.width; f2.height = f.height; f2.getContext('2d').drawImage(f, 0, 0); f.width = f.height = 0;
        praca_.push((praca_.at(-1) || Promise.resolve()).then(async () => { if (koniec === 'anuluj' || ap.hidden) return; q.l = await sprawdz(f2, q.poz, { zew, obiektywy: szer && P.ob !== 0.5 && !zew ? [1, 0.5] : [K.kamera.ob], co: 7, stop: () => koniec === 'anuluj' || ap.hidden }); if (!zew && kier != null && R.gotowe() && koniec !== 'anuluj') try { q.rzeczy = zKadru((await R.obejrzyj(f2, x.typ)).l, f2, q.poz, kier, P.wys / 100); q.pion = f2.height > f2.width; } catch (e) { console.warn('mapka', e); } f2.width = f2.height = 0; zrobione++; if (!koniec) licznik(); }).catch((e) => console.warn('kadry', e)));
      }
      if (stoi) stoiOd ||= t; else stoiOd = 0; // kto się zatrzymał, ten skończył; ze statywu wystarczy jedno spojrzenie
      if (kl.length && stoiOd && t - stoiOd > 3500 && t - od > 5500) koniec = 'ok'; if (suma > 345) koniec = 'ok';
    } catch (e) { console.warn(e); }
  }
  A.skan = null; ap.classList.remove('skan'); if (ap.hidden) { A.rob = false; return; }
  if (koniec === 'anuluj' || !kl.length) { A.rob = false; karta(true); await ustawObiektyw(); return; }
  if (A.glos) mow('Mam cały pokój. Wybieram najlepszy kadr.', { pilne: true, pamietaj: false }); czekaj('Wybieram najlepszy kadr', 'To potrwa kilka sekund.'); let stop = false; A.zapytanie = { abort: () => { stop = true; koniec = 'anuluj'; } };
  await Promise.all(praca_); A.rob = false; if (ap.hidden) return;
  const wsz = kl.flatMap((q, i) => q.l.map((k) => ({ ...k, i: i * 3 + k.yaw / 7, y: k.y - (k.ob === 0.5 && P.ob !== 0.5 ? KARA_SZER : 0), kier: q.kier == null ? null : (q.kier + k.yaw + 360) % 360, zrodlo: q })));
  const n = stop ? [] : OKO.wybierz(wsz, zew); if (!n.length) { karta(true); await ustawObiektyw(); return; }
  for (const k of n) { const c = zPlotnaObraz(await obraz(await k.zrodlo.obraz)), pion = c.height > c.width, r = rzut(c, k.zrodlo.poz, k.yaw, k.ob, pion ? 540 : 720, pion ? 720 : 540) || c; k.mini = await zPlotna(r, 720, 0.82); c.width = c.height = 0; }
  const mapa = polacz(kl.flatMap((q) => q.rzeczy || [])); for (const k of n) { k.mapa = mapa; k.pion = !!k.zrodlo.pion; }
  await zapiszPlan(x, P, n, await zabierzPrzed(n, x.typ));
}
// co zabrać, zanim zrobi się zdjęcie z wybranego miejsca
async function zabierzPrzed(n, typ) {
  if (!R.gotowe()) return []; const w = [];
  try { for (const k of n.slice(0, 2)) w.push(...(await R.obejrzyj(zPlotnaObraz(await obraz(k.mini)), typ, true)).w); } catch (e) { console.warn('rzeczy', e); }
  return R.zdania(w.filter((q) => !['osoba', 'lustro'].includes(q.co)).sort((a, b) => b.waga - a.waga), 6).map((t) => t[0].toLowerCase() + t.slice(1));
}
async function zapiszPlan(x, P, n, lista = []) {
  const dod = x.q.dodatkowe, stary = dod ? null : S.sesja.plany?.[x.kp], byl = stary?.ujecia?.[0]?.pkt || 0, ob = K.kamera.ob, uj = (k, nazwa) => ({ nazwa, stan: 'Stań tam, skąd pokazywałeś pokój.', cel: 'Celuj tak, jak na wzorze. Poprowadzę Cię strzałkami.', wys: P.wys, linia: '', mini: k.mini, kier: k.kier, tok: TOK, pkt: k.pkt, ob: k.ob ?? ob, mapa: k.mapa, pion: k.pion });
  if (byl > n[0].pkt + 3) { karta(true, true); await ustawObiektyw(); const t = `Poprzednie miejsce było lepsze: ${naSkali(byl)} na sto, a to ma ${naSkali(n[0].pkt)}. Wróć tam.`; dymek(t, 7000); if (A.glos) mow(t, { pilne: true }); return; }
  for (const y of listaUjec(S.sesja)) if (dod ? y.klucz === x.klucz : y.kp === x.kp) zwolnij(kluczCelu(y));
  if (dod) { // dodatkowe zdjęcie dostaje własny kadr, inny niż te już zaplanowane z tego miejsca
    const zajete = (S.sesja.plany?.[x.kp]?.ujecia || []).filter((q) => q.tok === TOK && q.kier != null).map((q) => q.kier), k = n.find((q) => q.kier == null || zajete.every((o) => Math.abs(OKO.roznicaKierunku(o, q.kier)) > 25)) || n[0], l = [...(S.sesja.dodPlany?.[x.kp] || [])]; l[nrDod(S.sesja, x)] = uj(k, ''); n = [k];
    S.sesja.dodPlany = { ...S.sesja.dodPlany, [x.kp]: Array.from(l, (q) => q || null) };
  } else S.sesja.plany = { ...S.sesja.plany, [x.kp]: { ujecia: n.map((k, i) => uj(k, ['Najlepsze ujęcie', 'Drugie ujęcie', 'Trzecie ujęcie'][i])), lista } };
  await DB.zapisz('sesje', S.sesja.id, S.sesja).catch(() => {});
  const l = listaUjec(S.sesja).filter((y) => y.kp === x.kp); A.ujecie = (dod && l.find((y) => y.klucz === x.klucz)) || l[0]; // zawsze zaczynamy od najlepszego
  nowyKadr(); karta(true, true); await ustawObiektyw();
  const ile = naSkali(n[0].pkt), slabo = n[0].pkt < 60, t = byl ? `To miejsce jest lepsze: ${ile} na sto, a poprzednie miało ${naSkali(byl)}.` : slabo ? `Stąd najlepszy kadr ma tylko ${ile} na sto. Sprawdź jeszcze inny róg.` : n.length > 1 ? `${n.length === 2 ? 'Dwa kadry są' : 'Trzy kadry są'} prawie tak samo dobre. Zrób ${n.length === 2 ? 'oba' : 'wszystkie'} i zostaw ładniejszy.` : '';
  if (!A.glos) { if (t) dymek(t, 6000); return; }
  if (byl || !slabo) poKarcie(A.ujecie);
  mow(`${t || `Najlepszy kadr ma ${ile} na sto.`} ${slabo && !byl ? 'Przestaw się i powiedz „sprawdź to miejsce”.' : `${lista.length ? `${lista.slice(0, 2).map((q) => q[0].toUpperCase() + q.slice(1)).join('. ')}. ` : ''}Na ekranie masz mapkę i wzór. Zostań w tym miejscu, poprowadzę Cię.`}`, { pilne: true });
}
// głosem: mapka i wzór zostają na ekranie, dopóki lektor mówi, a potem sam włącza się aparat i prowadzenie
async function poKarcie(x) {
  const od = performance.now(); while (performance.now() - od < 6000 || ASY.cisza() < 600) { await new Promise((r) => setTimeout(r, 200)); if (ap.hidden || !A.glos || A.ujecie !== x || $('#karta').hidden || A.rob) return; if (performance.now() - od > 40000) break; }
  karta(false); A.prowadz = true; A.mowiona = '';
}
async function ustawObiektyw(v = ujecie(A.ujecie).ob) {
  const z = K.kamera.zoomy || [1]; await K.obiektyw(z.includes(v) ? v : 1).catch(() => dymek('Nie udało się zmienić obiektywu.'));
  $('#ap-ob').innerHTML = z.map((o) => `<button data-ob="${o}" aria-pressed="${o === K.kamera.ob}">${String(o).replace('.', ',')}×</button>`).join('');
}
const pl480 = document.createElement('canvas'), plDet = document.createElement('canvas'); let detT = 0;
// czarne pasy obok zdjęcia wypełnia jego rozmyte, przyciemnione tło
function tlo(c) { const t = $('#ap-tlo'), g = t.getContext('2d'); if ((t.width > t.height) !== (c.width > c.height)) { [t.width, t.height] = c.width > c.height ? [16, 12] : [12, 16]; g.globalAlpha = 1; } else g.globalAlpha = 0.3; g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, t.width, t.height); }
async function petla() {
  if (ap.hidden) return; const start = performance.now(), v = $('#video');
  if (v.videoWidth && !A.rob && A.obraz && !A.zle && $('#karta').hidden && K.zycie() === 'ok') {
    $('.wizjer').classList.toggle('poz', v.videoWidth > v.videoHeight);
    try {
      const c = K.klatka(480, pl480), i = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height), m = await zywo.zrob('zmierz', i, { piony: !K.czujnikZywy() });
      m.W = c.width; m.H = c.height; tlo(c); const ruch = A.m ? rozne(A.m.mini, m.mini) : 9; A.m = m;
      if (W.gotowy() && start - detT > 1100) { detT = start; A.wyk = W.wykryj(K.klatka(448, plDet), A.ujecie.typ); zmierzWysokosc(m); }
      if (!ap.hidden && !A.rob && A.obraz && $('#karta').hidden) { patrzOkiem(start); patrzNaRzeczy(start); podpowiedz(zOkiem(trener({ m, czujnik: K.czujnikZywy(), ...cosPrzeszkadza(), ob: K.kamera.ob, wnetrze: POKOJE[A.ujecie.typ].wnetrze, ruch, wys: wysokoscDoTrenera() }))); }
    } catch (e) { console.warn(e); }
  }
  A.petla = setTimeout(petla, Math.max(60, 230 - (performance.now() - start)));
}
// przedmioty na żywo: co ok. 3 s; mówimy dopiero o tym, co widać dwa razy z rzędu
const plRz = document.createElement('canvas'); let rzT = 0, rzZajete = false;
function patrzNaRzeczy(t) {
  if (!R.gotowe() || rzZajete || t < rzT) return; const c = K.klatka(1024, plRz), x = A.ujecie;
  rzZajete = true; const od = performance.now();
  R.obejrzyj(c, x.typ).then((r) => { if (A.ujecie !== x || !A.rzBylo) return; const b = new Map(); for (const q of r.w) b.set(q.co, (A.rzBylo.get(q.co) || 0) + 1); A.rzBylo = b; A.rz = { n: (A.rz?.n || 0) + 1, w: r.w, pewne: r.w.filter((q) => b.get(q.co) > 1 || (q.p > 0.62 && !['klapa', 'lozko'].includes(q.co))), dodaj: r.dodaj, t: performance.now() }; }).catch((e) => console.warn('rzeczy', e))
    .finally(() => { rzZajete = false; rzT = performance.now() + Math.max(1200, performance.now() - od); });
}
const LUDZIE = ['osoba', 'lustro'];
function cosPrzeszkadza() { // wejście dla trenera: człowiek w kadrze i jedno zdanie o rzeczach
  if (!A.rz) return { wykryte: A.wyk, sprawdzam: !OKO.zepsute() && performance.now() < A.czekajDo }; const czl = A.rz.pewne.find((q) => LUDZIE.includes(q.co)), porzadek = R.zdania(A.rz.pewne.filter((q) => !LUDZIE.includes(q.co)), 3);
  if (!porzadek.length) A.rzOd = 0; else A.rzOd ||= performance.now(); // po 25 s ustępujemy: czasem czegoś nie da się zabrać
  return { wykryte: czl ? [{ co: 'person' }] : [], ludzie: czl?.rada, porzadek: A.rzOd && performance.now() - A.rzOd > 25000 ? [] : porzadek };
}
// ocena kadru na żywo: model pracuje w tle, liczy się ostatni wynik
const plOko = document.createElement('canvas'); let okoT = 0, okoZajete = false;
function patrzOkiem(t) {
  if (!OKO.gotowe() || okoZajete || t < okoT) return;
  const c = K.klatka(448, plOko), x = A.ujecie, kier = K.kierunek();
  okoZajete = true; const od = performance.now(), zew = !POKOJE[x.typ].wnetrze;
  OKO.ocenBoki(c, zew).then((w) => { if (A.ujecie !== x) return; A.oko = { ...w, bok: zew ? 0 : w.bok, kier, pkt: OKO.punkty(w.y, zew) }; if (!A.naj || w.y > A.naj.y) A.naj = { y: w.y, kier }; }).catch((e) => console.warn(e))
    .finally(() => { okoZajete = false; okoT = performance.now() + Math.max(250, (performance.now() - od) * 0.6); });
}
const stopnie = (r) => Math.max(5, Math.round(Math.abs(r) / 5) * 5);
const wStrone = (r) => `${r > 0 ? '→' : '←'} Obróć telefon w ${r > 0 ? 'prawo' : 'lewo'} o ${stopnie(r)}°`, troche = (r) => `${r > 0 ? '→' : '←'} Obróć telefon jeszcze trochę w ${r > 0 ? 'prawo' : 'lewo'}`;
// dokąd prowadzimy: kadr znaleziony przed chwilą („Ustaw kadr”) albo z planu po pokazaniu pokoju
const dokad = () => { const q = ujecie(A.ujecie); return A.cel || (q.kier != null && q.tok === TOK ? { kier: q.kier, pkt: q.pkt } : null); };
function zOkiem(p) { // najpierw właściwy kierunek, potem poziom i wysokość, na końcu jakość kadru
  const c = dokad(), k = K.kierunek(), r = c?.kier != null && k != null ? OKO.roznicaKierunku(k, c.kier) : null, dobrze = A.oko && A.oko.pkt >= 74;
  if (r !== null && Math.abs(r) > (A.celOk ? 6 : 3)) { A.celOk = false; return { ...p, t: Math.abs(r) < 8 ? troche(r) : wStrone(r), co: 'kierunek', ok: false, mozna: false }; }
  if (r !== null) A.celOk = true; if (!p.mozna || !A.oko) return p; if (p.co === 'uwaga') return p;
  if (p.co !== 'ok') return p; if (dobrze) return p;
  if (r !== null) return { ...p, t: A.cel ? (c.pkt >= 60 ? 'Jest dobrze, nie ruszaj się' : 'Tu wychodzi słabo. Pokaż mi cały pokój') : c.pkt >= 60 ? 'Tu jest najlepszy kadr. Nie ruszaj się' : 'Z tego miejsca wychodzi słabo. Sprawdź inny róg', ok: c.pkt >= 60 };
  // bez wskazanego celu nie udajemy, że jest świetnie: mówimy, że da się lepiej i jak to sprawdzić
  const wroc = A.naj && k != null && A.naj.kier != null && A.naj.y - A.oko.y > (POKOJE[A.ujecie.typ].wnetrze ? 1.3 : 0.35) ? OKO.roznicaKierunku(k, A.naj.kier) : 0;
  return { ...p, t: Math.abs(wroc) > 10 ? `${wStrone(wroc)}, tam było lepiej` : OKO.zepsute() ? p.t : 'Da się lepiej. Dotknij „Ustaw kadr”', co: 'kadr', ok: false };
}
// wysokość telefonu z mebli w kadrze: liczy się dopiero, gdy dwa kolejne pomiary się zgadzają
function zmierzWysokosc(m) {
  const c = K.czujnikZywy(), pitch = c ? c.pitch : m.pewne ? pochylenie(m.piony, m.W, m.H, K.kamera.ob) : null;
  const w = POKOJE[A.ujecie.typ].wnetrze && pitch !== null && Math.abs(pitch) < 10 && Math.abs(c ? c.roll : m.obrot) < 4 ? zMebli(A.wyk, horyzont(pitch, K.kamera.ob, m.H > m.W), m.H > m.W) : null;
  A.pomiary = [...(A.pomiary || []), w?.pewna ? w.cm : null].slice(-2); const [a, b] = A.pomiary;
  A.wys = a && b && Math.abs(a - b) < 15 ? Math.round((a + b) / 10) * 5 : null;
  if (!A.wys || ocenWysokosc(A.wys, ujecie(A.ujecie).wys) === 'ok') A.wysOd = 0; else A.wysOd ||= performance.now();
}
// po 12 s nie upieramy się przy swoim: mebel może mieć nietypową wysokość
const wysokoscDoTrenera = () => (A.wys && !(A.wysOd && performance.now() - A.wysOd > 12000) ? ocenWysokosc(A.wys, ujecie(A.ujecie).wys) : null);
// ---------- asystent głosowy ----------
async function wlaczAsystenta(teraz = false) { // z asystentem zdjęcie robi się na polecenie, żeby nie wyszło w trakcie poprawiania poduszek
  A.auto = false; $('#ap-auto').setAttribute('aria-pressed', 'false'); if (teraz) dymek('Włączam asystenta', 2500);
  const ok = await ASY.sluchaj(); if (ap.hidden || !A.glos) return; nagrajMiejsca();
  if (ok) { if (teraz || !pamiec.get('asystent')) { pamiec.set('asystent', '1'); if ($('#karta').hidden) mow('Powiedz „Hej Kadr”, a potem, co mam zrobić.'); else karta(); } }
  else if (ASY.asystent.stan === 'bez mikrofonu') { dymek('Nie mam zgody na mikrofon, więc tylko mówię. Zezwól na mikrofon i włącz asystenta jeszcze raz.', 7000); }
  else if (ASY.asystent.stan === 'bez modelu') { mow('Mówię, ale nie słyszę poleceń.'); dymek('Nie wczytał się model mowy. Połącz się raz z internetem i włącz asystenta ponownie.', 7000); }
}
// zdania z nazwami miejsc z tej nieruchomości pobierają się zawczasu, żeby na miejscu nie trzeba było na nie czekać
const nagrajMiejsca = () => MOWA.wczytaj().then(() => { const n = [...new Set(listaUjec(S.sesja).map((x) => [x.pokoj, x.q.nazwa].join('|')))].map((t) => t.split('|')), p = [...new Set(n.map(([a]) => a))]; return MOWA.przygotuj([...p.flatMap((x) => [`${x}.`, `Powtarzamy: ${x}.`, `Kolejne zdjęcie: ${x}.`, `Usunąć ostatnie zdjęcie, ${x}?`]), ...n.map(([a, b]) => `Teraz: ${a}${b ? `, ${b.toLowerCase()}` : ''}.`)]); }).catch(() => {});
function stanAsystenta() {
  const e = $('#ap-slucham'), a = ASY.asystent; e.hidden = !A.glos || a.stan === 'brak'; e.className = a.stan === 'slucha' && !a.mowi && ASY.czuwa() ? 'on' : '';
  const t = a.stan === 'laduje' ? 'Włączam słuchanie…' : a.stan !== 'slucha' ? 'Tylko mówię' : a.mowi ? 'Mówię. Dotknij, żeby przerwać' : ASY.czuwa() ? (a.slysze ? `Słucham. Ostatnio: „${a.slysze}”` : 'Słucham, mów') : 'Powiedz „Hej Kadr”'; if (e.textContent !== t) e.textContent = t;
}
const doMowy = (t) => t.replace(/^[←→↑↓⇧⇩↻↺] /, '').replace(/(\d+)°/g, '$1 stopni').replace('Dotknij „Ustaw kadr”', 'Powiedz „ustaw kadr”');
function mowPodpowiedz(p) { // mówi, gdy rada utrzyma się chwilę; powtarza po kilku sekundach, a nie przy każdym drgnięciu
  const t = performance.now(), nowa = p.t !== A.mowiona; if (!A.prowadz || A.odliczanie || p.co === 'sprawdzam' || t - (A.podOd || 0) < 700 || ASY.cisza() < (nowa ? 1500 : 25000)) return;
  if (!nowa && p.ok) return; A.mowiona = p.t; mow(p.ok ? (A.auto ? 'Dobrze, nie ruszaj telefonu.' : dokad() ? 'Stop. Teraz jest dobrze. Powiedz „zrób zdjęcie”.' : 'Kadr jest dobry. Powiedz „zrób zdjęcie”.') : doMowy(p.t));
}
function poWyniku(z) { // po obróbce odzywa się tylko wtedy, gdy zdjęcie warto powtórzyć
  if (!z.zapowiedz) return; delete z.zapowiedz; if (!A.glos || z.stan !== 'gotowe') return; const r = z.ocena?.rady?.[0], nieostre = (z.ocena?.czesci?.['Ostrość'] ?? 100) < 45;
  if ((punkty(z) < 60 || nieostre) && !A.prowadz) dymek('Ostatnie zdjęcie wyszło słabo. Powiedz „jeszcze raz”, żeby je powtórzyć.', 6000);
  else if (punkty(z) < 60 || nieostre) mow(`To ostatnie zdjęcie wyszło słabo${r ? `. ${r}` : ''}. Powiedz „jeszcze raz”, żeby je powtórzyć.`);
}
const POMOC = [['Zrób zdjęcie', '„cyknij fotkę”, „zdjęcie za siedem sekund”'], ['Jeszcze raz', '„powtórz to zdjęcie”, „zrób jeszcze jedno”, „usuń ostatnie”'], ['Co zabrać?', 'mówię, co psuje kadr'], ['Gdzie obrócić telefon?', '„ustaw kadr”, „w lewo czy w prawo?”: sprawdzam i prowadzę'], ['Gdzie stanąć?', '„skąd zrobić najlepsze zdjęcie?”: pokazujesz pokój, a ja wybieram kadr'], ['Oceń kadr', '„jak to wygląda?”, „dlaczego tak mało?”'], ['Co ma być widać?', '„jak wysoko trzymać telefon?”'], ['Szukaj ujęcia', 'obracasz telefon, a ja wybieram kadr; „wystarczy” kończy'], ['Dalej', '„pomiń ten pokój”, „wróć”, „teraz kuchnia”'], ['Szerzej, bliżej', 'zmienia obiektyw'], ['Czego brakuje?', 'sprawdzam komplet przed wyjściem'], ['Poczekaj', 'przerywa odliczanie'], ['Prowadź mnie', 'mówię rady na bieżąco; „cisza” to wyłącza'], ['Koniec', 'zamyka aparat']];
function oknoPolecen() { okno.innerHTML = `<h2>Mów do mnie normalnie</h2><p class="szary">Zacznij od „Hej Kadr”, a potem powiedz, co mam zrobić. Bez tego hasła nie reaguję i się nie odzywam. </p><p class="szary" style="margin:14px 0 8px">Kto ma mówić? Dotknij, żeby posłuchać.</p><div class="chipy trzy">${Object.entries(MOWA.LEKTORZY).map(([k, n]) => `<button class="chip" data-a="lektor" data-k="${k}" aria-pressed="${MOWA.jaki() === k}">${n}</button>`).join('')}</div><p class="szary" style="margin-top:18px">Przykłady poleceń:</p><dl class="polecenia">${POMOC.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl><div class="stos"><button class="glowny" data-a="zamknij">Rozumiem</button></div>`; if (!okno.open) okno.showModal(); okno.scrollTop = 0; }
const odKarty = async () => { if (okno.open) okno.close(); if (!$('#karta').hidden) { karta(false); K.czujniki(); await new Promise((r) => setTimeout(r, 900)); } };
async function doUjecia(x) { A.ujecie = x; nowyKadr(); await ustawObiektyw(); await odKarty(); karta(false); }
const ILE_SEK = ['', '', 'dwie', 'trzy', 'cztery', 'pięć', 'sześć', 'siedem', 'osiem', 'dziewięć', 'dziesięć'];
const CO_WIDAC = { lazienka: 'Pokaż umywalkę i wannę albo prysznic na jednym zdjęciu. Sedes lepiej z boku kadru. Uważaj, żeby nie odbijać się w lustrze.', wc: 'Pokaż całe pomieszczenie zza progu, z zamkniętą klapą.', kuchnia: 'Pokaż cały ciąg szafek z blatem i kawałek podłogi. Blat ma być prawie pusty.', aneks: 'Pokaż szafki z blatem i to, jak kuchnia łączy się z salonem.', sypialnia: 'Pokaż całe łóżko, najlepiej lekko z boku, dwie ściany i kawałek podłogi.', przedpokoj: 'Pokaż korytarz wzdłuż, od końca do końca, razem z drzwiami.' };
const widac = (typ) => CO_WIDAC[typ] || (LEPSZY[typ] ? `${LEPSZY[typ]}` : 'Pokaż dwie ściany, kawałek podłogi i główne meble w całości. Okno najlepiej z boku, a nie na wprost.');
async function odlicz(s) {
  clearInterval(A.odliczanie); await odKarty(); mow(`Dobrze, ${ILE_SEK[s] || s} ${odm(s, 'sekunda', 'sekundy', 'sekund')}.`, { pilne: true }); let n = s + 1;
  A.odliczanie = setInterval(() => { n--; if (ap.hidden || n <= 0) { clearInterval(A.odliczanie); A.odliczanie = 0; if (!ap.hidden) zrob(); return; } $('#trener').textContent = `Zdjęcie za ${n}`; ASY.sygnal(n <= 3 ? 1175 : 880); }, 1000);
}
const pokojTeraz = () => `Teraz: ${A.ujecie.pokoj}${A.ujecie.q.nazwa ? `, ${A.ujecie.q.nazwa.toLowerCase()}` : ''}.`;
async function wykonaj({ co: p, arg }) {
  if (ap.hidden) return; const skan = A.skan, kart = !$('#karta').hidden, szuka = !!$('#karta #czekaj-opis');
  if (p === 'cicho') { A.prowadz = false; ASY.zamilknij(); ASY.sygnal(440); return; }
  if (p === 'mow') { A.prowadz = true; A.mowiona = ''; mow('Dobrze, mówię.'); return; }
  const pyt = performance.now() - (A.pytanieT || -1e6) < 15000 ? A.pytanie : null; A.pytanie = null;
  if (p === 'tak') { if (pyt) await pyt(); return; } if (p === 'stop' && pyt) { mow('Dobrze, zostawiam.'); return; }
  if (p === 'koniec') { const br = braki(S.sesja, zSesji(S.sesja)), b = brakiSlowami(br); zamknijAparat(); mow(b ? `Zamykam aparat${br.every((x) => x.rodzaj === 'noc') ? '' : ', ale jeszcze nie wychodź'}. ${b}` : 'Kończę. Masz komplet zdjęć.'); return; }
  if (p === 'stop') { if (A.odliczanie) { clearInterval(A.odliczanie); A.odliczanie = 0; mow('Czekam.'); } else if (skan) skan.stop('anuluj'); else ASY.zamilknij(); return; }
  if (p === 'powiedz') { mow(ASY.ostatnie.t || 'Nic jeszcze nie mówiłem.'); return; }
  if (p === 'pomoc') { mow('Powiedz „Hej Kadr”, a potem mów swoimi słowami. Umiem zrobić zdjęcie od razu albo za kilka sekund, powtórzyć je lub usunąć, przejść do innego pomieszczenia, zmienić obiektyw, ocenić kadr, powiedzieć, co z niego zabrać i czego jeszcze brakuje.'); return; }
  if (skan) { if (['wystarczy', 'zdjecie', 'start'].includes(p)) { ASY.sygnal(); if (!$('#skan-ok').disabled) skan.stop('ok'); else mow('Pokaż mi trochę więcej pokoju.'); } return; } // w trakcie szukania ujęcia
  if (szuka || A.rob) return; // model właśnie liczy albo powstaje zdjęcie
  if (A.odliczanie) { clearInterval(A.odliczanie); A.odliczanie = 0; }
  if (p === 'zdjecie') { ASY.zamilknij(); ASY.sygnal(1175); await odKarty(); await zrob(); }
  else if (p === 'za') await odlicz(arg);
  else if (p === 'start') { if (kart) { const g = $('#karta .glowny'); if (g) { ASY.zamilknij(); ASY.sygnal(); await AKCJE[g.dataset.a](g); } } else mow('Podgląd już działa. Powiedz „zrób zdjęcie”.'); }
  else if (p === 'podglad') { if (kart) { ASY.zamilknij(); ASY.sygnal(); A.mowiona = ''; await odKarty(); } else mow('Podgląd już działa. Powiedz „zrób zdjęcie”.'); }
  else if (p === 'obchod') { ASY.zamilknij(); await obchod(); }
  else if (p === 'dalej') { ASY.zamilknij(); const u = listaUjec(S.sesja); if (u.findIndex((x) => x.klucz === A.ujecie.klucz) === u.length - 1) mow('To było ostatnie miejsce na liście. Powiedz „koniec”, żeby zamknąć aparat.'); else await nastepnePominiete(); }
  else if (p === 'wstecz') { ASY.zamilknij(); const u = listaUjec(S.sesja), i = u.findIndex((x) => x.klucz === A.ujecie.klucz); if (i < 1) { mow('To jest pierwsze miejsce na liście.'); return; } A.ujecie = u[i - 1]; nowyKadr(); karta(true); await ustawObiektyw(); }
  else if (p === 'gdzie') mow(`${pokojTeraz()} ${kart ? ($('#karta .glowny')?.dataset.a === 'obchod' ? 'Stań tam, gdzie żółta kropka na mapce. Potem powiedz „Hej Kadr, pokaż pokój”.' : 'Powiedz „zaczynaj”, a włączę podgląd.') : A.stan?.ok ? 'Kadr jest dobry. Powiedz „zrób zdjęcie”.' : A.stan?.t ? `${doMowy(A.stan.t)}.` : 'Ustaw kadr i powiedz „zrób zdjęcie”.'}`);
  else if (p === 'usun') { const z = zSesji(S.sesja).at(-1); if (!z) { mow('Nie ma jeszcze żadnego zdjęcia.'); return; } const x = listaUjec(S.sesja).find((q) => q.klucz === z.klucz); mow(`Usunąć ostatnie zdjęcie${x ? `, ${x.pokoj}` : ''}? Powiedz „tak” albo „nie”.`); A.pytanieT = performance.now(); A.pytanie = async () => { if (kolejka.includes(z.id)) kolejka.splice(kolejka.indexOf(z.id), 1); await usunZdjecie(z); miniAparatu(); mow('Usunięte.'); }; }
  else if (p === 'rzeczy') { if (!R.gotowe()) { mow('Jeszcze wczytuję rozpoznawanie rzeczy. Zapytaj za chwilę.'); return; } await odKarty(); mow('Patrzę.', { pilne: true, pamietaj: false }); const r = await coZabrac(); if (ap.hidden) return; const l = r ? R.zdania(r.w, 6) : []; mow(l.length ? `${l.join('. ')}.` : `Nie widzę nic, co by przeszkadzało.${r?.dodaj ? ` ${r.dodaj}.` : ''}`); }
  else if (p === 'powtorz') { if (!A.ostatnie) { mow('Nie ma jeszcze czego powtarzać.'); return; } await doUjecia(A.ostatnie); mow(`Powtarzamy: ${A.ostatnie.pokoj}. Ustaw kadr i powiedz „zrób zdjęcie”.`); }
  else if (p === 'kolejne') { const kp = (A.ostatnie || A.ujecie).kp, k = nowaProba(S.sesja, kp), x = listaUjec(S.sesja).find((q) => q.klucz === k); await doUjecia(x); mow(`Kolejne zdjęcie: ${x.pokoj}. Ustaw kadr i powiedz „zrób zdjęcie”.`); }
  else if (p === 'szeroki' || p === 'zwykly') { const v = p === 'szeroki' ? 0.5 : 1; if (!K.kamera.zoomy?.includes(v)) { mow('Ten obiektyw nie jest dostępny.'); return; } await ustawObiektyw(v); A.oko = null; mow(v < 1 ? 'Szeroki obiektyw.' : 'Zwykły obiektyw.'); }
  else if (p === 'ocen' || p === 'dlaczego') {
    if (!OKO.gotowe()) { mow(A.stan?.t ? doMowy(A.stan.t) : 'Jeszcze nie umiem ocenić tego kadru.'); return; } await odKarty(); mow('Patrzę.', { pilne: true, pamietaj: false }); const { komp, pkt, l } = await ocenaKadru(); if (ap.hidden) return;
    mow(komp >= 74 && p === 'ocen' ? `${pkt} na sto. Kadr jest dobry.${l.length ? ` ${l.slice(0, 2).join('. ')}.` : ''}` : `${pkt} na sto. ${l.slice(0, 3).join('. ')}${l.length ? '. ' : ''}${komp < 74 ? 'Powiedz „ustaw kadr”, a poszukam lepszego.' : ''}`);
  }
  else if (p === 'ustaw') await ustawKadr();
  else if (p === 'widac') mow(widac(A.ujecie.typ));
  else if (p === 'wysokosc') { const q = ujecie(A.ujecie), o = A.wys && ocenWysokosc(A.wys, q.wys); mow(!A.wys ? `Trzymaj telefon około ${q.wys} centymetrów nad podłogą. Teraz nie zmierzę wysokości, bo nie widzę mebli, po których ją liczę.` : o === 'ok' ? `Wysokość jest dobra, około ${A.wys} centymetrów.` : `Telefon jest na około ${A.wys} centymetrach. ${o === 'wysoko' ? 'Opuść' : 'Podnieś'} go do ${q.wys}.`); }
  else if (p === 'auto1' || p === 'auto0') { A.auto = p === 'auto1'; $('#ap-auto').setAttribute('aria-pressed', A.auto); mow(A.auto ? 'Zdjęcie zrobi się samo, gdy kadr będzie dobry.' : 'Zrobię zdjęcie dopiero, gdy powiesz.'); }
  else if (p === 'zostalo') mow(brakiSlowami(braki(S.sesja, zSesji(S.sesja))) || (zSesji(S.sesja).some((z) => z.stan === 'czeka') ? 'Masz wszystkie miejsca. Ostatnie zdjęcia jeszcze sprawdzam.' : 'Masz komplet. Każde pomieszczenie ma dobre zdjęcie.'));
  else if (p === 'wystarczy') mow('Jeśli skończyłeś, powiedz „koniec”.');
  else if (p === 'pokoj') { const t = arg, l = listaUjec(S.sesja).filter((x) => x.typ === t || (x.typ === 'aneks' && t === 'kuchnia') || (x.typ === 'kuchnia' && t === 'aneks') || (x.typ === 'lazienka' && t === 'wc' && !S.sesja.pokoje.wc) || (x.typ === 'widok' && t === 'balkon' && !S.sesja.pokoje.balkon)); if (!l.length) { mow(`${POKOJE[t].nazwa}: tego miejsca nie ma na liście.`); return; } A.ujecie = l.find((x) => !najlepsze(S.sesja, x.klucz)) || l[0]; nowyKadr(); karta(true); await ustawObiektyw(); }
}
const czas = () => (A.m?.pionowe ? 3000 : 1600); // w pionie dłużej, żeby zdjęcie nie zrobiło się samo, zanim ktoś obróci telefon
function podpowiedz(p) {
  const t = $('#trener'); if (t.textContent !== p.t) { t.textContent = p.t; A.podOd = performance.now(); } t.className = p.ok ? 'ok' : p.mozna ? 'uw' : ''; A.stan = p;
  if (A.glos) mowPodpowiedz(p); $('#nakladka').classList.toggle('ok', !!p.mozna); const o = A.oko ? `Kadr ${naSkali(A.oko.pkt)} na 100` : '', e = $('#ap-pkt'); if (e && e.textContent !== o) e.textContent = o;
  const pewny = K.czujnikZywy() || A.m?.pewne; // bez czujnika i pionów w kadrze nie wiadomo, czy jest prosto
  const zmierzone = (!W.gotowy() || (A.pomiary || []).length >= 2) && (!OKO.gotowe() || !!A.oko) && (R.gotowe() ? A.rz && (A.rz.n > 1 || !A.rz.w.length) : OKO.zepsute() || performance.now() > A.czekajDo); // najpierw wysokość i porządek, potem zdjęcie
  if (p.ok && A.auto && !A.odliczanie && pewny && zmierzone && !okno.open) { A.dobrze ||= performance.now(); if (performance.now() - A.dobrze > czas()) zrob(); } else A.dobrze = 0;
}
// przy blokadzie obrotu iPhone zostawia ekran pionowo, choć telefon jest w poprzek; wtedy sami obracamy napisy i przyciski
let obrT = 0, obrCel = 0;
function obrocEkran() {
  const h = document.documentElement.classList, c = K.czujnikZywy(), jest = h.contains('bok') ? (h.contains('odwr') ? -1 : 1) : 0; if (!c || (Math.abs(c.pitch) > 55 && innerHeight > innerWidth)) return;
  const cel = innerHeight > innerWidth && c.poziomo ? c.strona : 0; if (cel !== obrCel) { obrCel = cel; obrT = performance.now(); }
  if (cel === jest || (cel && performance.now() - obrT < 600)) return; h.toggle('bok', !!cel); h.toggle('odwr', cel === -1);
}
function poziomica() {
  if (ap.hidden) return; obrocEkran(); const s = $('#nakladka'), r = { width: s.parentElement.clientWidth, height: s.parentElement.clientHeight }, v = $('#video'), c = K.czujnikZywy();
  if (!A.obraz) s.innerHTML = '';
  else if (v.videoWidth && r.width) {
    const obr = document.documentElement.classList.contains('bok') && v.videoHeight > v.videoWidth, vW = obr ? v.videoHeight : v.videoWidth, vH = obr ? v.videoWidth : v.videoHeight;
    const sk = Math.min(r.width / vW, r.height / vH), w = vW * sk, h = vH * sk, x = (r.width - w) / 2, y = (r.height - h) / 2, cx = r.width / 2, cy = r.height / 2;
    const p = A.stan || {}, roll = Math.max(-25, Math.min(25, c ? c.roll : p.roll || 0)), pit = Math.max(-20, Math.min(20, c ? c.pitch : p.pitch || 0)), dy = Math.tan(pit * Math.PI / 180) * h * ogniskowa(K.kamera.ob, vH > vW), l = w * 0.3, bok = !obr && K.kamera.czujnik?.poziomo && v.videoHeight > v.videoWidth;
    // na zdjęciu jest tylko to, co teraz potrzebne: linia, gdy telefon jest krzywo, i ramka na rzeczy, o której mowa we wskazówce
    const krzywo = Math.abs(roll) > 1.2 || Math.abs(pit) > 2.2, ramki = p.co === 'uwaga' || p.co === 'ludzie' ? (A.rz ? A.rz.pewne : A.wyk.filter((q) => q.schowaj || q.co === 'person')) : [];
    s.innerHTML = bok ? '' : (krzywo ? `<path class="cel" d="M${x + 6} ${cy}h${w * 0.13}M${x + w - 6} ${cy}h${-w * 0.13}"/><g transform="translate(${cx} ${cy + dy}) rotate(${roll})"><path class="hor" d="M${-l} 0h${l - 14}M14 0h${l - 14}"/><circle class="hor" r="9"/></g>` : `<path class="hor" d="M${cx - 22} ${cy}h44"/>`)
      + ramki.map((q) => `<rect x="${x + q.x * w}" y="${y + q.y * h}" width="${q.w * w}" height="${q.h * h}" rx="8"/><text class="rz" ${q.x > 0.78 ? 'text-anchor="end" style="text-anchor:end"' : ''} x="${x + (q.x > 0.78 ? Math.min(1, q.x + q.w) * w - 6 : q.x * w + 6)}" y="${y + q.y * h + 18}">${q.nazwa || 'człowiek'}</text>`).join('');
  }
  $('#spust .luk').style.strokeDasharray = `${A.dobrze ? Math.min(100, (performance.now() - A.dobrze) / czas() * 100) : 0} 100`;
  A.raf = requestAnimationFrame(poziomica);
}
const mow = (t, u) => ASY.powiedz(t, u);
async function zrob() {
  if (!A.obraz) { if (A.glos) mow('Poczekaj, nie mam obrazu z aparatu.'); return; }
  if (A.rob || !$('#video').videoWidth) return; A.rob = true; A.dobrze = 0; const x = A.ujecie, ob = K.kamera.ob;
  try {
    $('#trener').textContent = 'Robię zdjęcie, nie ruszaj się'; const f = await foto(), b = $('#blysk'); b.classList.remove('b'); void b.offsetWidth; b.classList.add('b'); $('#trener').textContent = 'Mam to'; $('#trener').className = 'ok';
    const mini = await zPlotna(f.mini, 480, 0.8); if (ap.hidden) return;
    const z = await dodaj(f.blob, { klucz: x.klucz, typ: x.typ, ob, zrodlo: f.prawdziwe ? 'kadr' : 'film', mini }); if (!z) return;
    A.ostatnie = x; z.zapowiedz = A.glos; if (A.glos) mow('Mam zdjęcie.', { pilne: true }); if (navigator.vibrate) navigator.vibrate(40); miniAparatu(); await new Promise((r) => setTimeout(r, 650)); await nastepne();
  } catch (e) { dymek(e.message || 'Nie udało się zrobić zdjęcia.'); } finally { A.rob = false; }
}
async function nastepne() {
  const u = listaUjec(S.sesja), i = u.findIndex((x) => x.klucz === A.ujecie.klucz), n = [...u.slice(i + 1), ...u.slice(0, i)].find((x) => !najlepsze(S.sesja, x.klucz));
  if (!n) { zamknijAparat(); const b = brakiSlowami(braki(S.sesja, zSesji(S.sesja))); dymek(b ? 'Lista zrobiona. Sprawdź jeszcze „Zanim wyjdziesz”.' : 'Masz wszystkie zdjęcia z listy.', 5000); if (A.glos) mow(`To już wszystkie miejsca z listy. ${b || 'Aparat zamknięty.'}`); return; }
  A.ujecie = n; nowyKadr(); karta(true); await ustawObiektyw();
}
function miniAparatu() { const z = zSesji(S.sesja).at(-1), m = $('#ap-mini'); m.style.backgroundImage = z?.mini ? `url(${url(z.id + '-mini', z.mini)})` : ''; m.innerHTML = z ? kolko(z) : ''; m.disabled = !z; }
// dokładne spojrzenie na polecenie: całość i dwa zbliżenia
async function coZabrac() { if (!R.gotowe()) return null; try { return await R.obejrzyj(K.klatka(1280), A.ujecie.typ, true); } catch (e) { console.warn('rzeczy', e); return null; } }
// Dlaczego taka ocena: tylko to, co naprawdę zmierzone na obrazie, od najważniejszego
function przyczyny(r, komp) {
  const zew = !POKOJE[A.ujecie.typ].wnetrze, l = [], q = ujecie(A.ujecie), wys = A.wys && ocenWysokosc(A.wys, q.wys), c = K.czujnikZywy();
  for (const x of r ? R.kompozycja(r.l) : []) l.push(x.co === 'uciete' ? `${x.t}. ${x.strona ? `Obróć telefon trochę w ${x.strona < 0 ? 'lewo' : 'prawo'} albo się cofnij` : 'Cofnij się albo włącz szeroki obiektyw'}` : `${x.t}. Odsuń to albo stań obok`);
  if (A.m?.biale > 0.1) l.push(zew ? 'Niebo jest przepalone. Stań tyłem do słońca' : A.m.bialeX > 0.38 && A.m.bialeX < 0.62 ? 'Okno jest na wprost i bardzo świeci. Lepiej mieć je z boku' : 'Okno mocno świeci i zabiera uwagę');
  if (A.m?.jasnosc < 55) l.push(zew ? 'Jest za ciemno na dobre zdjęcie' : 'Jest ciemno. Zapal wszystkie lampy'); if (c && Math.abs(c.pitch) > 6) l.push(`Telefon jest pochylony. Celuj trochę ${c.pitch > 0 ? 'niżej' : 'wyżej'}`);
  if (wys === 'wysoko') l.push(`Telefon jest za wysoko, na około ${A.wys} centymetrach. Opuść go do ${q.wys}`); if (wys === 'nisko') l.push(`Telefon jest za nisko, na około ${A.wys} centymetrach. Podnieś go do ${q.wys}`);
  l.push(...(r ? R.zdania(r.w) : [])); if (!l.length && komp < 74) l.push('Nie widzę jednej konkretnej przyczyny, ale układ kadru jest przeciętny'); return l;
}
async function ocenaKadru() {
  const zew = !POKOJE[A.ujecie.typ].wnetrze, w = await OKO.ocenBoki(K.klatka(448), zew), komp = OKO.punkty(w.y, zew), r = await coZabrac(); return { komp, pkt: naSkali(komp), r, l: przyczyny(r, komp) };
}
// Szuka najlepszego kadru bez ruszania się z miejsca: szeroki obiektyw patrzy na boki, a model ocenia wszystkie kadry, które tam widać.
async function najlepszyStad() {
  const x = A.ujecie, zew = !POKOJE[x.typ].wnetrze, ob0 = K.kamera.ob, szer = K.kamera.zoomy?.includes(0.5); A.rob = true; $('#trener').textContent = 'Patrzę na boki'; $('#trener').className = '';
  try {
    if (szer && ob0 !== 0.5) await ustawObiektyw(0.5); await K.ustalony(); const f = K.klatka(1280), poz = poza_(), kier = K.kierunek(), pion = f.height > f.width; if (szer && ob0 !== 0.5) ustawObiektyw(ob0);
    const l = await sprawdz(f, poz, { zew, obiektywy: szer ? (ob0 === 0.5 ? [0.5, 1] : [1, 0.5]) : [ob0], co: 5, stop: () => ap.hidden || A.ujecie !== x }); if (!l.length || ap.hidden || A.ujecie !== x) return null;
    const waz = (k) => k.y - (k.ob === 0.5 && ujecie(x).ob !== 0.5 ? KARA_SZER : 0), teraz = l.find((k) => !k.yaw && k.ob === ob0) || l.find((k) => !k.yaw) || l[0], naj = l.reduce((a, b) => (waz(b) > waz(a) ? b : a)), warto = naj !== teraz && naj.pkt - teraz.pkt >= 4, w = warto ? naj : teraz;
    const r = rzut(f, poz, w.yaw, w.ob, pion ? 540 : 720, pion ? 720 : 540) || f, mini = await zPlotna(r, 720, 0.8); f.width = f.height = 0; if (ap.hidden || A.ujecie !== x) return null;
    if (w.ob !== K.kamera.ob) await ustawObiektyw(w.ob); A.cel = { kier: kier == null ? null : (kier + w.yaw + 360) % 360, pkt: w.pkt, brzeg: Math.abs(w.yaw) >= Math.max(...l.filter((k) => k.ob === w.ob).map((k) => Math.abs(k.yaw))) && !!w.yaw }; A.celOk = false; A.oko = null; A.mowiona = '';
    $('#cel').hidden = !warto; if (warto) { zwolnij('cel-teraz'); $('#cel img').src = url('cel-teraz', mini); } return { teraz, w, warto, mini, inny: w.ob !== ob0 };
  } finally { A.rob = false; }
}
const jakUstawic = (s) => { // jedno, dwa zdania: co zrobić i co to da
  const { teraz, w, warto, inny } = s, a = naSkali(teraz.pkt), b = naSkali(w.pkt);
  if (!warto) return w.pkt >= 74 ? `Nie ruszaj telefonu. Kadr ma ${a} na sto, a po bokach nie widzę lepszego.` : `Kadr ma ${a} na sto, a kilkanaście stopni w lewo albo w prawo nic nie poprawi. Pokaż mi cały pokój, to znajdę lepszy.`;
  return `${w.yaw ? `Obróć telefon w ${w.yaw > 0 ? 'prawo' : 'lewo'} o ${stopnie(w.yaw)} stopni` : 'Zostań w tym ustawieniu'}${inny ? `. Włączyłem ${w.ob === 0.5 ? 'szeroki' : 'zwykły'} obiektyw` : ''}. Będzie ${b} na sto zamiast ${a}.${A.cel?.brzeg ? ' Potem zapytaj jeszcze raz, bo dalej może być jeszcze lepiej.' : ''}`;
};
async function ustawKadr() { // głosem: mówi i od razu prowadzi
  if (!OKO.gotowe()) { mow('Jeszcze wczytuję ocenę kadru. Zapytaj za chwilę.'); return; } if (!A.obraz) { mow('Poczekaj, nie mam obrazu z aparatu.'); return; }
  await odKarty(); mow('Patrzę.', { pilne: true, pamietaj: false }); const s = await najlepszyStad(); if (ap.hidden) return; if (!s) { mow('Nie udało się sprawdzić kadru. Spróbuj jeszcze raz.'); return; }
  A.prowadz = s.warto; A.mowiona = s.warto ? A.mowiona : 'x'; mow(jakUstawic(s), { pilne: true });
}
async function poradz() { // dotknięciem: to samo w okienku, z powodami
  const b = $('#ap-mistrz'); if (A.rob) return; b.disabled = true; b.textContent = 'Patrzę…';
  try {
    if (!OKO.gotowe()) { if (!(await okoGotowe())) return; karta(false); }
    const s = await najlepszyStad(); if (!s || ap.hidden) return; const r = await coZabrac(); if (ap.hidden) return; const l = przyczyny(r, s.teraz.pkt), pkt = naSkali(s.teraz.pkt), zd = jakUstawic(s).replace(/ na sto/g, '').replace(/(\d+) stopni/, '$1°');
    okno.innerHTML = `<div class="wynik" style="margin-top:0"><span class="pkt ${pkt >= 75 ? '' : pkt >= 55 ? 'sr' : 'sl'}">${pkt}</span><h2>${s.warto ? 'Da się lepiej' : s.w.pkt >= 74 ? 'To jest dobry kadr' : 'Pokaż mi cały pokój'}</h2></div><p>${esc(zd)}</p>${s.warto ? `<img class="lepszy" alt="Lepszy kadr z tego samego miejsca" src="${$('#cel img').src}">` : ''}${l.length ? `<p class="szary" style="margin-bottom:6px">Co obniża ocenę:</p><ul class="rady" style="margin-top:0">${l.slice(0, 4).map((t) => `<li>${esc(t)}.</li>`).join('')}</ul>` : ''}<div class="stos"><button class="glowny" data-a="zamknij">${s.warto ? 'Prowadź mnie' : 'Jasne'}</button>${s.w.pkt < 74 ? '<button class="drugi" data-a="caly-pokoj">Pokażę cały pokój</button>' : ''}</div>`; okno.showModal(); okno.scrollTop = 0; if (A.glos) mow(jakUstawic(s));
  } catch (e) { console.warn(e); dymek('Nie udało się ocenić kadru. Spróbuj jeszcze raz.'); } finally { b.disabled = false; b.textContent = 'Ustaw kadr'; }
}
const bladMistrza = (e) => { if (e.name === 'AbortError' || e.code === 'cancelled') return; dymek(e.code === 'rate_limited' ? 'Claude ma teraz za dużo pytań. Spróbuj za chwilę.' : e.code === 'not_granted' ? 'Bez Twojej zgody Claude nie zobaczy zdjęcia.' : 'Claude nie odpowiedział. Spróbuj jeszcze raz.', 4500); };

// ---------- mistrz na gotowych zdjęciach ----------
async function ocenMistrzem(lista) {
  const s = S.sesja, typy = RODZAJE[s.rodzaj].wybor; let n = 0;
  for (const z of lista) {
    dymek(lista.length > 1 ? `Claude ogląda zdjęcie ${++n} z ${lista.length}` : 'Claude ogląda zdjęcie', 60000);
    try {
      const b = await zmniejszBlob(await DB.wez('pliki', z.id + '-wyn'), 1400, 0.86), q = z.klucz && listaUjec(s).find((x) => x.klucz === z.klucz);
      z.mistrz = await M.gotowe(b, q ? `Miejsce: ${q.pokoj}, zaplanowane ujęcie: ${ujecie(q).nazwa || 'ogólne'}. ${ujecie(q).cel || ''}` : 'Miejsce nieznane, rozpoznaj je.', typy);
      if (!z.typ && z.mistrz.typ) { z.typ = z.mistrz.typ; dopasuj(z); }
      if (!S.zdjecia.has(z.id)) continue; await DB.zapisz('zdjecia', z.id, z); if (S.widok === 'sesja' || S.zdjecie === z) rysuj(false);
    } catch (e) { bladMistrza(e); return; }
  }
  dymek('Claude skończył oceniać');
}

// ---------- eksport ----------
const nazwaPliku = (t) => t.toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function kolejnosc(s) {
  const u = listaUjec(s), okl = okladka(s), l = zSesji(s).filter((z) => z.stan === 'gotowe' && (!z.klucz || !u.some((x) => x.klucz === z.klucz) || najlepsze(s, z.klucz) === z));
  const w = (z) => (z === okl ? -1 : (POKOJE[z.typ]?.kolej ?? 20) + (z.typ === 'elewacja' && s.rodzaj === 'mieszkanie' ? 12.5 : 0) + Math.max(0, u.findIndex((x) => x.klucz === z.klucz)) / 100);
  return l.sort((a, b) => w(a) - w(b));
}
// ---------- wybór do ogłoszenia ----------
const waga = (s, typ) => (POKOJE[typ]?.kolej ?? 20) + (typ === 'elewacja' && s.rodzaj === 'mieszkanie' ? 12.5 : 0);
const wyborSesji = (s) => (s.wyb ??= { tryb: 'ogloszenie', plus: [], minus: [] });
function grupyZdjec(s) { // pomieszczenia w kolejności ogłoszenia; zdjęcia bez pomieszczenia na końcu
  const g = pokojeSesji(s).map(([kp, nazwa]) => ({ kp, nazwa, typ: kp.replace(/-\d+$/, ''), zdjecia: [] })), bez = { kp: '', nazwa: 'Bez pomieszczenia', typ: null, zdjecia: [] };
  for (const z of zSesji(s)) if (z.stan === 'gotowe') (g.find((x) => x.kp === pokojZdjecia(z)) || bez).zdjecia.push(z);
  return [...g.sort((a, b) => waga(s, a.typ) - waga(s, b.typ)), bez].filter((x) => x.zdjecia.length);
}
function dobierz(s, tryb) {
  const g = grupyZdjec(s); if (tryb === 'wszystkie') return g.flatMap((x) => x.zdjecia.map((z) => z.id));
  return wybierzZdjecia(g.filter((x) => x.typ).map((x) => ({ typ: x.typ, zdjecia: x.zdjecia.map((z) => ({ id: z.id, pkt: punkty(z), kadr: z.ocena?.czesci?.Kompozycja, odcisk: z.odcisk })) })), { rodzaj: s.rodzaj, tryb, zawsze: okladka(s)?.id });
}
function zestaw(s) { // gotowa lista: główne, potem pokoje, a w pokoju od najlepszego
  const w = wyborSesji(s), auto = dobierz(s, w.tryb), jest = new Set([...auto.filter((i) => !w.minus.includes(i)), ...w.plus]), okl = okladka(s), nr = (z) => { const i = auto.indexOf(z.id); return i < 0 ? 999 : i; };
  const l = grupyZdjec(s).flatMap((g) => g.zdjecia.filter((z) => jest.has(z.id)).sort((a, b) => nr(a) - nr(b))); return l.includes(okl) ? [okl, ...l.filter((z) => z !== okl)] : l;
}
let licze = null; // { n, z } w trakcie porównywania zdjęć
async function przygotujWybor() {
  if (licze) return; const s = S.sesja, brak = () => zSesji(s).filter((z) => z.stan === 'gotowe' && z.mini && (!z.poObrobce || !z.odcisk || !('Kompozycja' in (z.ocena?.czesci || {}))));
  let l = brak(); if (!l.length) { rysuj(false); return; }
  licze = { n: 0, z: l.length }; rysuj(false);
  try {
    if (await OKO.wczytaj()) for (const z of l) {
      await ocenGotowe(z);
      if (S.zdjecia.has(z.id)) await DB.zapisz('zdjecia', z.id, z).catch(() => {}); licze.n++; const e = $('#licze'); if (e) e.textContent = `Porównuję zdjęcia: ${licze.n} z ${licze.z}`;
    } else dymek('Model się nie wczytał, więc nie odróżnię podobnych ujęć. Sprawdź wybór.', 6000);
  } catch (e) { console.warn(e); dymek('Nie udało się porównać wszystkich zdjęć. Sprawdź wybór.', 6000); }
  licze = null; if (S.widok === 'wybor' && S.sesja === s) rysuj(false);
}
const zPlotnaObraz = (i) => { const c = document.createElement('canvas'); c.width = i.naturalWidth || i.width; c.height = i.naturalHeight || i.height; c.getContext('2d').drawImage(i, 0, 0); i.close?.(); return c; };
function rysujWybor() {
  const s = S.sesja, w = wyborSesji(s), g = grupyZdjec(s), dl = zSesji(s).filter((z) => z.stan === 'czeka').length, wsz = g.reduce((a, x) => a + x.zdjecia.length, 0);
  const glowa = `${gora('sesja', '')}<h1>Zdjęcia do ogłoszenia</h1>`;
  if (licze) { ekran.innerHTML = `${glowa}<div class="wynik"><span class="pkt cz"><i class="kreci"></i></span><div><h2>Wybieram najlepsze</h2><p class="szary" id="licze">Porównuję zdjęcia: ${licze.n} z ${licze.z}</p></div></div>`; dol(''); return; }
  const l = zestaw(s), jest = new Set(l.map((z) => z.id)), bez = g.find((x) => !x.typ);
  ekran.innerHTML = `${glowa}<p class="szary">${w.tryb === 'wszystkie' ? 'Zaznaczone są wszystkie.' : 'Zaznaczyłem zdjęcia dobre i różne od siebie. Widzisz je po obróbce, z Twoimi poprawkami. Takie wyślę.'} Dotknij zdjęcia, żeby je dodać albo wyrzucić.</p>
  <div class="chipy trzy">${[['ogloszenie', 'Najlepsze'], ['jedno', 'Po jednym'], ['wszystkie', 'Wszystkie']].map(([k, n]) => `<button class="chip" data-a="tryb" data-k="${k}" aria-pressed="${w.tryb === k}">${n}: ${dobierz(s, k).length}</button>`).join('')}</div>
  ${dl ? `<p class="uwaga">Jeszcze obrabiam: ${dl}. Dołączę je do wyboru, gdy skończę.</p>` : ''}${bez ? `<p class="uwaga">Bez pomieszczenia: ${bez.zdjecia.length}. Z nich sam nie wybieram. <button class="lacze" data-a="przypisz">Przypisz je teraz</button></p>` : ''}
  ${g.map((x) => { const naj = Math.max(...x.zdjecia.map(punkty)), kol = [...x.zdjecia].sort((a, b) => jest.has(b.id) - jest.has(a.id) || l.indexOf(a) - l.indexOf(b) || punkty(b) - punkty(a)); return `<section class="pok"><h2>${esc(x.nazwa)}</h2>${x.typ && naj < 55 ? '<p class="szary" style="margin:-6px 0 10px">Tu warto powtórzyć zdjęcie.</p>' : ''}<div class="kafle ogl">${kol.map((z) => `<button class="kafel" data-a="przelacz" data-id="${z.id}" aria-label="${esc(x.nazwa)}, ocena ${punkty(z)}" aria-pressed="${jest.has(z.id)}" style="${tloKafla(z)}"><em>${punkty(z)}</em><b hidden>Główne</b><i></i></button>`).join('')}</div></section>`; }).join('')}`;
  dolWybor(wsz);
}
function dolWybor() {
  const l = zestaw(S.sesja), n = l.length; dol(`<div><button class="glowny" data-a="eksport-okno" ${n ? '' : 'disabled'}>${n ? `Zapisz lub wyślij ${n} ${odm(n, 'zdjęcie', 'zdjęcia', 'zdjęć')}` : 'Zaznacz choć jedno zdjęcie'}</button></div>`);
  for (const k of document.querySelectorAll('.ogl .kafel')) k.querySelector('b').hidden = k.dataset.id !== l[0]?.id;
}
async function przelacz(b) {
  const s = S.sesja, w = wyborSesji(s), i = b.dataset.id, auto = dobierz(s, w.tryb).includes(i), tak = b.getAttribute('aria-pressed') !== 'true';
  w.plus = w.plus.filter((x) => x !== i); w.minus = w.minus.filter((x) => x !== i); if (tak && !auto) w.plus.push(i); if (!tak && auto) w.minus.push(i);
  b.setAttribute('aria-pressed', tak); dolWybor(); await DB.zapisz('sesje', s.id, s).catch(() => {});
}
function oknoEksportu() {
  const l = zestaw(S.sesja);
  okno.innerHTML = `<h2>${l.length} ${odm(l.length, 'zdjęcie', 'zdjęcia', 'zdjęć')} po obróbce</h2><p>Ułożone jak w ogłoszeniu: najpierw główne, potem salon, kuchnia i reszta.</p><div class="stos"><button class="glowny" data-a="paczka" data-k="portal" ${l.length ? '' : 'disabled'}>Do ogłoszenia i wysłania</button><button class="drugi" data-a="paczka" data-k="pelne" ${l.length ? '' : 'disabled'}>W pełnym rozmiarze</button><button class="lacze" data-a="zamknij">Anuluj</button></div>`; okno.showModal();
}
async function paczka(rodzaj, b) {
  b.disabled = true; b.textContent = 'Przygotowuję…'; const s = S.sesja, l = zestaw(s), pliki = [];
  try {
    for (let i = 0; i < l.length; i++) { const z = l[i]; let blob = await DB.wez('pliki', z.id + '-wyn'); if (rodzaj === 'portal') blob = await zmniejszBlob(blob, 2048, 0.92, 4.5e6); pliki.push({ nazwa: `${String(i + 1).padStart(2, '0')}_${nazwaPliku(POKOJE[z.typ]?.nazwa || 'zdjecie')}.jpg`, blob }); b.textContent = `Przygotowuję ${i + 1} z ${l.length}`; }
    const f = pliki.map((p) => new File([p.blob], p.nazwa, { type: 'image/jpeg' }));
    // zapis musi wyjść prosto z dotknięcia, więc wszystko jest gotowe wcześniej
    if (!window.claude && navigator.canShare?.({ files: f })) {
      okno.innerHTML = `<h2>Gotowe</h2><p>Na następnym ekranie wybierz osobę albo aplikację, do której chcesz je wysłać. Żeby mieć je w Zdjęciach, wybierz zachowanie obrazów.</p><div class="stos"><button class="glowny" id="zapisz">Wyślij lub zapisz</button><button class="lacze" data-a="zamknij">Anuluj</button></div>`;
      $('#zapisz').onclick = () => navigator.share({ files: f }).then(async () => { okno.close(); for (const z of l) { z.oddane = true; await DB.zapisz('zdjecia', z.id, z).catch(() => {}); } rysuj(false); dymek('Gotowe'); }, (e) => { if (e.name !== 'AbortError') dymek('Nie udało się zapisać. Spróbuj jeszcze raz.'); });
      return;
    }
    // strona Claude nie pozwala przekazać do iPhone'a wielu plików naraz, za to pojedynczy obraz przechodzi
    b.textContent = 'Jeszcze chwila…'; const [adr, p, d] = [await Promise.all(pliki.map((q) => new Promise((ok, zle) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => zle(r.error); r.readAsDataURL(q.blob); }))), await zip(pliki), await window.claude?.use('downloads')];
    const zapisz = async (nazwa, blob, g) => { const byl = g.textContent; g.disabled = true; g.textContent = 'Potwierdź zapis';
      try { if (d) await d.save({ filename: nazwa, data: blob }); else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nazwa; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); } g.textContent = 'Wysłane do telefonu'; setTimeout(() => { g.textContent = byl; }, 5000); }
      catch (e) { g.textContent = byl; dymek(e.code === 'declined' ? 'Zapis anulowany' : e.code === 'rate_limited' ? 'Najpierw odpowiedz na poprzednie pytanie o zapis.' : 'Ten sposób tu nie działa. Przytrzymaj zdjęcie palcem i zapisz je w Zdjęciach.', 5000); } finally { g.disabled = false; } };
    okno.innerHTML = `<h2>Zapisz zdjęcia</h2><p><b>Przytrzymaj zdjęcie palcem</b> i wybierz zapisanie w Zdjęciach. Możesz też dotknąć „Zapisz” pod zdjęciem.</p><div class="galeria">${pliki.map((q, i) => `<div><img alt="${esc(q.nazwa)}" src="${adr[i]}"><button class="drugi" data-nr="${i}">Zapisz</button></div>`).join('')}</div><div class="stos"><button class="lacze" id="paczka-zip">Pobierz wszystkie w paczce ZIP</button><button class="drugi" data-a="zamknij">Zamknij</button></div>`; okno.scrollTop = 0;
    for (const g of okno.querySelectorAll('[data-nr]')) g.onclick = () => zapisz(pliki[g.dataset.nr].nazwa, pliki[g.dataset.nr].blob, g);
    $('#paczka-zip').onclick = (e) => zapisz(`${nazwaPliku(s.nazwa) || 'sesja'}-${rodzaj}.zip`, p, e.currentTarget);
  } catch (e) { okno.close(); dymek(e.message || 'Nie udało się przygotować zdjęć.'); }
}

// ---------- dotknięcia ----------
const pytaj = (t, opis, co) => { okno.innerHTML = `<h2>${t}</h2><p>${opis}</p><div class="stos"><button class="drugi zle" data-a="${co}">Usuń</button><button class="drugi" data-a="zamknij">Zostaw</button></div>`; okno.showModal(); };
async function usunZdjecie(z) { S.zdjecia.delete(z.id); for (const k of ['-org', '-wyn', '-mini']) zwolnij(z.id + k); { const s = S.sesje.find((q) => q.id === z.sesja); if (s && z.klucz) { zwolnijMiejsce(s, z.klucz); await DB.zapisz('sesje', s.id, s).catch(() => {}); } } await DB.usun('zdjecia', z.id); await DB.usun('pliki', z.id + '-org'); await DB.usun('pliki', z.id + '-wyn'); }
function instrukcja() {
  okno.innerHTML = `<h2>Jak to działa</h2><ol class="ins"><li><b>Zaznaczasz, jakie są pomieszczenia.</b></li><li><b>Pokazujesz mi każde z nich.</b> Stajesz tam, gdzie kropka na mapce, a potem obracasz się od ściany do ściany.</li><li><b>Dostajesz mapkę i wzór zdjęcia.</b> Możesz sprawdzić kilka miejsc, a ja powiem, z którego wychodzi lepiej.</li><li><b>Robisz to, co mówi duży napis.</b> Gdy zrobi się zielony, nie ruszaj się, a zdjęcie zrobi się samo.</li><li><b>Na końcu dotykasz „Zapisz lub wyślij”.</b> Sam wybieram najlepsze zdjęcia z każdego pomieszczenia, a Ty możesz ten wybór zmienić.</li></ol><p class="szary">Biały okrągły przycisk robi zdjęcie od razu, kiedy tylko chcesz.</p><div class="stos"><button class="glowny" data-a="zamknij">Rozumiem</button></div>`;
  okno.showModal(); pamiec.set('instrukcja', '1');
}
const AKCJE = {
  instrukcja, bezikony: () => { S.bezIkony = true; rysuj(); if (!pamiec.get('instrukcja')) instrukcja(); }, test: () => test(pamiec), obchod, przerwij: () => A.zapytanie?.abort(),
  przypisz: () => { wybrane.clear(); S.byloLuzne = zSesji(S.sesja).some((z) => !pokojZdjecia(z)); idz('przypisz'); }, zaznacz: (b) => { D.hidden = true; zaznacz(b); dolPrzypisz(); }, 'do-pokoju': (b) => doPokoju(b.dataset.k),
  'zaznacz-grupe': (b) => { const l = [...document.querySelector(`.kafle[data-grupa="${b.dataset.k}"]`).children], tak = !l.every((x) => wybrane.has(x.dataset.id)); for (const x of l) zaznacz(x, tak); D.hidden = true; dolPrzypisz(); },
  odznacz: () => { for (const x of document.querySelectorAll('.kafel')) zaznacz(x, false); dolPrzypisz(); },
  dodatkowe: async (b) => { const s = S.sesja; s.dodatkowe = { ...s.dodatkowe, [b.dataset.k]: (s.dodatkowe?.[b.dataset.k] || 0) + 1 }; await DB.zapisz('sesje', s.id, s).catch(() => {}); rysuj(false); },
  asystent: () => { A.glos = !A.glos; $('#ap-glos').setAttribute('aria-pressed', A.glos); if (A.glos) { K.kamera.odmowa = false; ASY.odblokuj(); wlaczAsystenta(true); } else { ASY.zamilknij(); ASY.wylacz(); A.auto = pamiec.get('auto') !== '0'; $('#ap-auto').setAttribute('aria-pressed', A.auto); dymek('Asystent wyłączony', 1800); } if (!$('#karta').hidden && $('#karta .kar-x')) karta(true, true); },
  'caly-pokoj': () => { okno.close(); return obchod(); }, polecenia: () => oknoPolecen(), lektor: (b) => { MOWA.wybierz(b.dataset.k); for (const x of okno.querySelectorAll('[data-a=lektor]')) x.setAttribute('aria-pressed', x === b); ASY.odblokuj(); mow(`Cześć, tu ${MOWA.LEKTORZY[MOWA.jaki()]}. Kadr jest dobry, możesz robić zdjęcie.`, { pilne: true, pamietaj: false }); MOWA.wczytaj(); }, pomin: () => nastepnePominiete(), koniec: zamknijAparat,
  start: () => { S.sesja = null; idz('start'); }, sesja: (b) => { S.sesja = S.sesje.find((s) => s.id === b.dataset.id) || S.sesja; S.zdjecie = null; idz('sesja'); },
  nowa: () => { S.nowa = { nazwa: '', rodzaj: 'mieszkanie', pokoje: { ...RODZAJE.mieszkanie.start } }; idz('nowa'); }, zmien: () => { S.nowa = structuredClone(S.sesja); idz('nowa'); },
  rodzaj: (b) => { S.nowa.rodzaj = b.dataset.k; S.nowa.pokoje = { ...RODZAJE[b.dataset.k].start }; rysuj(false); },
  wiecej: (b) => { S.nowa.pokoje[b.dataset.k] = Math.min(9, (S.nowa.pokoje[b.dataset.k] || 0) + 1); rysuj(false); }, mniej: (b) => { S.nowa.pokoje[b.dataset.k]--; rysuj(false); },
  utworz: async () => { const n = S.nowa; n.nazwa = n.nazwa.trim() || `${RODZAJE[n.rodzaj].nazwa}, ${new Date().toLocaleDateString('pl-PL', { day: 'numeric', month: 'long' })}`; if (!n.id) { n.id = id(); n.t = Date.now(); } S.sesje = [...S.sesje.filter((x) => x.id !== n.id), n]; S.sesja = n; await DB.zapisz('sesje', n.id, n).catch(() => {}); idz('sesja'); },
  rob: (b) => aparat(b.dataset.k), odpusc: async (b) => { const s = S.sesja; s.pominiete = [...(s.pominiete || []), b.dataset.id]; rysuj(false); await DB.zapisz('sesje', s.id, s).catch(() => {}); },
  dorob: async (b) => { const s = S.sesja, k = b.dataset.k || nowaProba(s, b.dataset.kp); await aparat(k); }, zdjecie: (b) => { S.zdjecie = S.zdjecia.get(b.dataset.id); idz('zdjecie'); }, wgraj: (b) => { celWgrania = b.dataset.k || null; if (okno.open) okno.close(); $('#pliki').click(); }, zamknij: () => okno.close(),
  mistrz: () => ocenMistrzem(kolejnosc(S.sesja).filter((z) => !z.mistrz)), mistrz1: () => ocenMistrzem([S.zdjecie]), eksport: () => { S.widok = 'wybor'; scrollTo(0, 0); return przygotujWybor(); }, 'eksport-okno': oknoEksportu, przelacz, tryb: async (b) => { S.sesja.wyb = { tryb: b.dataset.k, plus: [], minus: [] }; rysuj(false); await DB.zapisz('sesje', S.sesja.id, S.sesja).catch(() => {}); }, paczka: (b) => paczka(b.dataset.k, b),
  glowne: async () => { S.sesja.okladka = S.zdjecie.id; await DB.zapisz('sesje', S.sesja.id, S.sesja); rysuj(false); },
  usun: () => pytaj('Usunąć to zdjęcie?', 'Zniknie oryginał i wersja po obróbce. Nie da się tego cofnąć.', 'usun-tak'), 'usun-tak': async () => { okno.close(); await usunZdjecie(S.zdjecie); S.zdjecie = null; idz('sesja'); },
  'usun-sesje': () => pytaj('Usunąć tę nieruchomość?', 'Znikną wszystkie jej zdjęcia. Nie da się tego cofnąć.', 'usun-sesje-tak'),
  'usun-sesje-tak': async () => { okno.close(); const s = S.sesja; for (const z of zSesji(s)) await usunZdjecie(z); await DB.usun('sesje', s.id); S.sesje = S.sesje.filter((x) => x !== s); AKCJE.start(); },
  kadruj: () => { karta(false); K.czujniki(); }, slonce: (b) => { for (const c of b.parentNode.children) c.setAttribute('aria-pressed', c === b); const w = swiatloNaScianie(Number(b.dataset.k)), g = (d) => d.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' }); $('#slonce').textContent = w ? `Dziś słońce świeci na tę ścianę od ${g(w[0])} do ${g(w[1])} (dla Krakowa).` : 'Dziś słońce nie dojdzie do tej ściany. Najlepszy będzie pochmurny dzień albo chwila po zachodzie, z zapalonymi światłami.'; },
};
document.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b) Promise.resolve(AKCJE[b.dataset.a](b)).catch((er) => { console.error(er); dymek('Coś poszło nie tak. Spróbuj jeszcze raz.'); }); const o = e.target.closest('[data-ob]'); if (o) ustawObiektyw(Number(o.dataset.ob)); });
ekran.addEventListener('input', (e) => { if (e.target.id === 'nazwa') S.nowa.nazwa = e.target.value; });
okno.addEventListener('close', () => document.body.append(D)); // inaczej komunikat zostałby pod oknem albo razem z nim zniknął
$('#pliki').onchange = (e) => { wgraj(e.target.files); e.target.value = ''; };
$('#skan-ok').onclick = () => A.skan?.stop('ok'); $('#skan-nie').onclick = () => A.skan?.stop('anuluj'); $('#ap-zamknij').onclick = zamknijAparat; $('#spust').onclick = zrob; $('#cel').onclick = () => karta(true, true); $('#ap-ujecie').onclick = () => karta(true); $('#ap-mistrz').onclick = poradz;
async function nastepnePominiete() { const u = listaUjec(S.sesja), i = u.findIndex((x) => x.klucz === A.ujecie.klucz); if (i === u.length - 1) return zamknijAparat(); A.ujecie = u[i + 1]; nowyKadr(); karta(true); await ustawObiektyw(); }
$('#ap-mini').onclick = () => { const z = zSesji(S.sesja).at(-1); zamknijAparat(); S.zdjecie = z; idz('zdjecie'); };
$('#ap-auto').onclick = (e) => { A.auto = !A.auto; pamiec.set('auto', A.auto ? '1' : '0'); e.currentTarget.setAttribute('aria-pressed', A.auto); dymek(A.auto ? 'Zdjęcie zrobi się samo, gdy kadr będzie dobry' : 'Teraz robisz zdjęcie przyciskiem', 2200); };
$('#ap-glos').onclick = () => AKCJE.asystent();
ASY.asystent.naNiezrozumiale = () => { if (!ap.hidden && !A.skan && !A.rob) { ASY.sygnal(330); dymek('Nie zrozumiałem. Powiedz to jeszcze raz.', 2500); } }; ASY.asystent.naStan = () => stanAsystenta(); ASY.asystent.bezHasla = (p) => !!p && (((A.odliczanie || A.skan) && ['stop', 'wystarczy', 'koniec'].includes(p.co)) || (A.pytanie && ['tak', 'stop'].includes(p.co))); ASY.asystent.naPolecenie = (p) => { wykonaj(p).catch((e) => { console.error(e); mow('Coś poszło nie tak. Powtórz polecenie.'); }); };
addEventListener('online', () => { for (const q of S.zdjecia.values()) if (q.stan === 'blad') przerob(q); });
document.addEventListener('visibilitychange', () => { if (document.hidden || ap.hidden) return; A.proba = 0; if (K.kamera.tor?.readyState !== 'live') naprawObraz(); else if (A.glos) ASY.poPowrocie(); });
$('#ap-slucham').addEventListener('click', () => ASY.zamilknij());
$('#trener').addEventListener('click', () => { if (!A.obraz) { A.proba = 0; A.mowiona = ''; naprawObraz(); } });

(async () => {
  rysujStart(); await DB.otworz();
  S.sesje = await DB.wszystkie('sesje'); for (const z of await DB.wszystkie('zdjecia')) { z.klucz = z.klucz?.replace(/-[a-z]+$/, '-1') ?? null; S.zdjecia.set(z.id, z); if (z.stan === 'czeka') kolejka.push(z.id); }
  await rozdziel();
  for (const z of S.zdjecia.values()) { const k = z.ocena?.czesci?.Kompozycja; if (z.stan === 'gotowe' && k !== undefined && z.skala !== 2) { z.technika = Math.max(0, Math.min(100, 2 * z.ocena.pkt - k)); z.ocena.pkt = razem(k, z.technika); z.skala = 2; DB.zapisz('zdjecia', z.id, z).catch(() => {}); } } // dawniej kompozycja ważyła tylko połowę
  for (const z of S.zdjecia.values()) if (z.stan === 'gotowe' && z.ocena?.rady?.some((r) => r.startsWith('Zdjęcie jest pionowe'))) { z.miara = null; z.stan = 'czeka'; kolejka.push(z.id); } // dawniej pion obniżał ocenę
  const wroc = pamiec.get('wroc') || '', [sid] = wroc.split('|'); S.sesja = S.sesje.find((s) => s.id === sid) || null; pamiec.set('wroc', '');
  if (S.sesja) { idz('sesja'); dymek('Aparat ma już zgodę. Dotknij złotego przycisku na dole.', 5000); } else idz('start');
  if (wroc === 'test') dymek('Aparat ma już zgodę. Dotknij jeszcze raz „Test aparatu”.', 6000);
  if (!pamiec.get('instrukcja') && !okno.open && !(SAMA && IOS && !IKONA)) instrukcja();
  miel(); M.podlacz().then((ok) => { if (ok && S.widok === 'sesja' && ap.hidden) rysuj(false); });
  if (SAMA && 'serviceWorker' in navigator && isSecureContext) {
    const byl = !!navigator.serviceWorker.controller, r = await navigator.serviceWorker.register('sw.js').catch(() => null); if (!r) return;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (byl) { if (S.widok === 'start' && ap.hidden && !okno.open) location.reload(); else dymek('Jest nowa wersja. Włączy się przy następnym otwarciu.', 5000); } });
    let dzwonek = false; navigator.serviceWorker.addEventListener('message', ({ data }) => { if (data.modele === 1) { if (!pamiec.get('offline')) { pamiec.set('offline', '1'); dymek('Gotowe do pracy bez internetu', 4000); } } else if (data.modele === -1 && !dzwonek) { dzwonek = true; addEventListener('online', () => { dzwonek = false; navigator.serviceWorker.controller?.postMessage('modele'); }, { once: true }); } else if (data.modele > 0 && !pamiec.get('offline') && ap.hidden && !okno.open) dymek(`Pobieram modele do pracy bez internetu: ${Math.round(data.modele * 100)}%`, 60000); });
    await navigator.serviceWorker.ready; if (!IOS || IKONA || S.bezIkony) (await navigator.serviceWorker.ready).active.postMessage('modele');
  }
  if (!IOS || IKONA || S.bezIkony || !SAMA) { setTimeout(MOWA.wczytaj, 4000); addEventListener('online', () => MOWA.wczytaj()); }
})();
