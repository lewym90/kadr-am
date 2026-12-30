// Miejsca do sfotografowania. Celowo nic tu nie zakładamy o układzie (okna, drzwi, meble): konkretne ujęcia
// powstają dopiero po obchodzie, z tego, co aparat naprawdę zobaczył. Bez obchodu zostają zasady dobre w każdym układzie.
const W = 'Stań tam, skąd widać najwięcej. Najczęściej to róg albo próg, ale sprawdź kilka miejsc. Jeśli jest okno, miej je z boku, a nie na wprost.';
const Z = 'Znajdź miejsce, z którego widać całość i nic nie zasłania widoku. Słońce miej za plecami albo z boku.';
const p = (nazwa, kolej, wnetrze, wys, ob, lista, x = {}) => ({ nazwa, kolej, wnetrze, wys, ob, lista, stan: wnetrze ? W : Z, ...x });
export const POKOJE = {
  salon: p('Salon', 1, true, 120, 1, ['zapal lampy', 'schowaj piloty i kable', 'wyłącz telewizor']),
  aneks: p('Aneks kuchenny', 2, true, 115, 1, ['zostaw na blacie najwyżej dwie rzeczy', 'schowaj ścierki i płyn']),
  kuchnia: p('Kuchnia', 2, true, 115, 1, ['zostaw na blacie najwyżej dwie rzeczy', 'zdejmij magnesy z lodówki', 'opróżnij zlew']),
  sypialnia: p('Sypialnia', 3, true, 110, 1, ['wygładź pościel', 'opróżnij szafki nocne', 'zapal lampki']),
  dzieciecy: p('Pokój dziecka', 4, true, 110, 1, ['zdejmij zdjęcia i imiona dzieci', 'schowaj zabawki']),
  gabinet: p('Gabinet', 5, true, 120, 1, ['wyłącz monitor', 'schowaj dokumenty']),
  lazienka: p('Łazienka', 6, true, 115, 0.5, ['zamknij deskę', 'schowaj kosmetyki i szczoteczki', 'wytrzyj lustro'], { stan: 'Stań tam, skąd widać najwięcej, choćby za progiem. Uważaj, żeby nie odbijać się w lustrze.' }),
  wc: p('Toaleta', 7, true, 110, 0.5, ['zamknij deskę', 'schowaj środki czystości'], { stan: 'Stań za progiem, tak daleko, jak się da.' }),
  przedpokoj: p('Przedpokój', 8, true, 120, 0.5, ['schowaj buty, kurtki i torby', 'zapal światło'], { stan: 'Stań na jednym z końców i celuj wzdłuż najdłuższego odcinka.' }),
  garderoba: p('Garderoba', 9, true, 120, 0.5, ['ułóż ubrania', 'zapal światło'], { stan: 'Stań za progiem, tak daleko, jak się da.' }),
  balkon: p('Balkon, taras', 10, false, 120, 0.5, ['zabierz suszarkę i skrzynki', 'zamieć podłogę'], { stan: 'Stań na tym końcu, z którego widać balkon razem z widokiem.' }),
  widok: p('Widok z okna', 11, false, 150, 1, ['otwórz okno, nie rób zdjęcia przez szybę'], { stan: 'Wybierz okno z najlepszym widokiem.' }),
  elewacja: p('Budynek z zewnątrz', 0, false, 150, 1, ['przestaw samochody i kosze', 'unikaj cudzych tablic rejestracyjnych'], { slonce: true }),
  ogrod: p('Ogród', 12, false, 150, 0.5, ['schowaj wąż, kosze i narzędzia'], { slonce: true }),
  dzialka: p('Działka', 1, false, 150, 0.5, ['zabierz śmieci i gałęzie', 'pokaż granice, jeśli są oznaczone'], { slonce: true }),
  lokal: p('Sala, pomieszczenie', 1, true, 120, 0.5, ['zapal wszystkie światła', 'schowaj dokumenty']),
  klatka: p('Klatka, części wspólne', 13, true, 120, 0.5, ['uważaj na nazwiska na skrzynkach i ogłoszeniach']),
  garaz: p('Garaż, miejsce postojowe', 14, true, 150, 0.5, ['zapal światło', 'unikaj cudzych tablic rejestracyjnych']),
};

export const RODZAJE = {
  mieszkanie: { nazwa: 'Mieszkanie', start: { salon: 1, kuchnia: 1, sypialnia: 1, lazienka: 1, przedpokoj: 1, balkon: 1, elewacja: 1 },
    wybor: ['salon', 'aneks', 'kuchnia', 'sypialnia', 'dzieciecy', 'gabinet', 'lazienka', 'wc', 'przedpokoj', 'garderoba', 'balkon', 'widok', 'elewacja', 'klatka', 'garaz'] },
  dom: { nazwa: 'Dom', start: { elewacja: 1, salon: 1, kuchnia: 1, sypialnia: 2, lazienka: 1, przedpokoj: 1, ogrod: 1 },
    wybor: ['elewacja', 'salon', 'aneks', 'kuchnia', 'sypialnia', 'dzieciecy', 'gabinet', 'lazienka', 'wc', 'przedpokoj', 'garderoba', 'balkon', 'ogrod', 'widok', 'garaz'] },
  dzialka: { nazwa: 'Działka', start: { dzialka: 1 }, wybor: ['dzialka', 'widok', 'elewacja'] },
  lokal: { nazwa: 'Lokal', start: { elewacja: 1, lokal: 1, wc: 1 }, wybor: ['elewacja', 'lokal', 'gabinet', 'kuchnia', 'wc', 'garderoba', 'klatka', 'garaz'] },
};

// Lista zdjęć nieruchomości: po obchodzie ujęcia z planu, bez niego jedno ogólne; do tego dodane ręcznie.
export function listaUjec({ pokoje, rodzaj, plany = {}, dodatkowe = {}, dodPlany = {} }) {
  const lista = [];
  for (const typ of RODZAJE[rodzaj].wybor) {
    const ile = pokoje[typ] || 0, P = POKOJE[typ];
    for (let n = 1; n <= ile; n++) {
      const kp = `${typ}-${n}`, plan = plany[kp]?.ujecia, ogolne = { nazwa: '', stan: P.stan, wys: P.wys, ob: P.ob, lista: P.lista };
      const uj = [...(plan || [ogolne]), ...Array.from({ length: dodatkowe[kp] || 0 }, (_, j) => ({ ...ogolne, ...dodPlany[kp]?.[j], nazwa: 'Dodatkowe zdjęcie', dodatkowe: true }))];
      uj.forEach((q, i) => lista.push({ klucz: `${kp}-${i + 1}`, kp, typ, n, q, nr: i, pokoj: ile > 1 ? `${P.nazwa} ${n}` : P.nazwa }));
    }
  }
  return lista;
}
export const ujecie = (x) => x.q;

// ---------- słońce na elewacji (Kraków) ----------
const RAD = Math.PI / 180;
export function slonce(data, szer = 50.06, dl = 19.94) {
  const d = data.getTime() / 864e5 - 0.5 + 2440588 - 2451545;
  const M = RAD * (357.5291 + 0.98560028 * d), L = M + RAD * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M)) + RAD * 102.9372 + Math.PI;
  const e = RAD * 23.4397, dek = Math.asin(Math.sin(e) * Math.sin(L)), ra = Math.atan2(Math.sin(L) * Math.cos(e), Math.cos(L));
  const H = RAD * (280.16 + 360.9856235 * d) + RAD * dl - ra, f = RAD * szer;
  const wys = Math.asin(Math.sin(f) * Math.sin(dek) + Math.cos(f) * Math.cos(dek) * Math.cos(H));
  const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(f) - Math.tan(dek) * Math.cos(f));
  return { wys: wys / RAD, az: ((az / RAD + 180) % 360 + 360) % 360 };
}
// na zewnątrz za ciemno na zdjęcia do ogłoszenia
export const ciemnoNaDworze = (t = new Date()) => slonce(t).wys < -1;
export const naDworze = (typ) => ['elewacja', 'ogrod', 'dzialka', 'balkon', 'widok'].includes(typ);
// kiedy słońce oświetla ścianę zwróconą na dany azymut → [początek, koniec] albo null
export function swiatloNaScianie(azymut, dzien = new Date()) {
  let od = null, po = null;
  for (let m = 240; m < 1320; m += 5) {
    const t = new Date(dzien); t.setHours(0, m, 0, 0);
    const s = slonce(t), r = Math.abs(((s.az - azymut + 540) % 360) - 180);
    if (s.wys > 5 && r < 65) { od ??= t; po = t; }
  }
  return od && po - od > 12e5 ? [od, po] : null;
}
