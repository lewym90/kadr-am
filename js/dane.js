// Pamięć telefonu (IndexedDB). Gdy przeglądarka jej nie da, wszystko działa do zamknięcia karty.
const NAZWA = 'kadr', SKLEPY = ['sesje', 'zdjecia', 'pliki'];
let baza = null; const ram = Object.fromEntries(SKLEPY.map((s) => [s, new Map()]));
export const trwale = () => !!baza;
export async function otworz() {
  try {
    baza = await new Promise((ok, zle) => {
      const r = indexedDB.open(NAZWA, 1);
      r.onupgradeneeded = () => { for (const s of SKLEPY) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s); };
      r.onsuccess = () => ok(r.result); r.onerror = () => zle(r.error); setTimeout(() => zle(new Error('czas')), 4000);
    });
    navigator.storage?.persist?.().catch(() => {});
  } catch { baza = null; }
}
const tx = (s, tryb, f) => new Promise((ok, zle) => { const t = baza.transaction(s, tryb), r = f(t.objectStore(s)); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => zle(t.error || new Error('Brak miejsca w telefonie.')); });
// Safari potrafi odmówić zapisania obrazu do bazy albo nie pokazać go prosto z niej, więc trzymamy tam same surowe bajty,
// a wszystko, co wychodzi z bazy, dostaje świeżą kopię w pamięci. Dotyczy to też miniatur w opisach zdjęć i nieruchomości.
async function zamien(v, f) {
  const z = f(v); if (z !== undefined) return z;
  if (Array.isArray(v)) return Promise.all(v.map((x) => zamien(x, f)));
  if (v && Object.getPrototypeOf(v) === Object.prototype) return Object.fromEntries(await Promise.all(Object.entries(v).map(async ([k, x]) => [k, await zamien(x, f)])));
  return v;
}
const naBajty = (v) => (v instanceof Blob ? v.arrayBuffer().then((buf) => ({ buf, type: v.type || 'image/jpeg' })) : undefined);
const naObraz = (v) => (v?.buf instanceof ArrayBuffer ? new Blob([v.buf], { type: v.type }) : v instanceof Blob ? v.arrayBuffer().then((b) => new Blob([b], { type: v.type || 'image/jpeg' }), () => null) : undefined);
export async function zapisz(s, k, v) { if (!baza) { ram[s].set(k, v); return; } const w = await zamien(v, naBajty); await tx(s, 'readwrite', (o) => o.put(w, k)); }
export const wez = async (s, k) => (baza ? zamien(await tx(s, 'readonly', (o) => o.get(k)), naObraz) : ram[s].get(k));
export const usun = (s, k) => (baza ? tx(s, 'readwrite', (o) => o.delete(k)) : Promise.resolve(ram[s].delete(k)));
export const wszystkie = async (s) => (baza ? zamien(await tx(s, 'readonly', (o) => o.getAll()), naObraz) : [...ram[s].values()]);
