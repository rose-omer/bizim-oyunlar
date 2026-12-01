// Aşk Destesi: saf durum makinesi. DOM'a dokunmaz.
// Kategori seçilir, kart çevrilir, ikiniz de sesli cevaplarsınız; ilk cevaplayan her kartta değişir.
// Görülen kart bir daha gelmez (seçili kategorilerde kart bitince o kategoriler baştan başlar).
// Kalp: favori. "Yalnız favoriler" ile yalnız favori kartlar çekilir (görülme sayılmaz).
// Kalıcı kayıt (görülen, favori) sayfada oda belgesine yazılır; açılışta 'yukle' ile gelir.
// Eylemler: seat (sync), yukle {gorulen, favori}, config {cats?, favMod?}, start {seed}, next {idx},
//   fav {id}, finish, restart.
import { makePlayers, seat } from '../_soru/common.js';
import { shuffle } from '../_soru/rng.js';
import { KARTLAR, KATEGORILER, kartById } from './kartlar.js';

export const PAKET = 40; // bir seferde çekilen kart sayısı
export const DEFAULT_CATS = ['hafif', 'iliski', 'romantik'];
const KAT_IDS = new Set(KATEGORILER.map((x) => x.id));

const temizIdler = (x) => (Array.isArray(x) ? [...new Set(x.filter((id) => typeof id === 'string' && kartById(id)))] : []);

export function initialState({ players = [] } = {}) {
  return {
    game: 'deste',
    phase: 'setup',
    players: makePlayers(players),
    cats: DEFAULT_CATS.slice(),
    favMod: false,
    seed: 0,
    deste: [],
    idx: 0,
    ilk: 0,
    gorulen: [],
    favori: [],
    bakilan: 0,
    yeniFav: 0,
  };
}

/** Çekilecek kartlar: seçili kategorilerde görülmeyenler (bitti ise hepsi) ya da favoriler. -> { ids, sifirla } */
export function havuz(s) {
  if (s.favMod) return { ids: s.favori.filter((id) => kartById(id)), sifirla: false };
  const kat = new Set(s.cats);
  const hepsi = KARTLAR.filter((x) => kat.has(x.k)).map((x) => x.id);
  const gor = new Set(s.gorulen);
  const kalan = hepsi.filter((id) => !gor.has(id));
  return kalan.length ? { ids: kalan, sifirla: false } : { ids: hepsi, sifirla: true };
}

function cek(s, seed) {
  const { ids, sifirla } = havuz(s);
  const kat = new Set(s.cats);
  const gorulen = sifirla ? s.gorulen.filter((id) => !kat.has(kartById(id)?.k)) : s.gorulen;
  return { ...s, seed, gorulen, deste: shuffle(ids, seed).slice(0, PAKET), idx: 0, sifirlandi: sifirla };
}

function gor(s) {
  const id = s.deste[s.idx];
  if (s.favMod || !id || s.gorulen.includes(id)) return s;
  return { ...s, gorulen: [...s.gorulen, id] };
}

export function reduce(s, a) {
  if (!s || !a || typeof a.type !== 'string') return s;
  switch (a.type) {
    case 'seat':
      return seat(s, a);
    case 'yukle':
      return { ...s, gorulen: temizIdler(a.gorulen), favori: temizIdler(a.favori) };
    case 'config': {
      if (s.phase !== 'setup') return s;
      let n = s;
      if (Array.isArray(a.cats)) {
        const cats = KATEGORILER.map((x) => x.id).filter((id) => a.cats.includes(id));
        if (!cats.length || a.cats.some((id) => !KAT_IDS.has(id))) return s;
        n = { ...n, cats };
      }
      if (typeof a.favMod === 'boolean') n = { ...n, favMod: a.favMod };
      return n;
    }
    case 'start': {
      if (s.phase !== 'setup') return s;
      if (s.favMod && !s.favori.length) return s;
      const seed = Number(a.seed) >>> 0;
      return gor({ ...cek(s, seed), phase: 'kart', ilk: seed % 2, bakilan: 1, yeniFav: 0 });
    }
    case 'next': {
      if (s.phase !== 'kart' || a.idx !== s.idx) return s;
      const ilk = 1 - s.ilk;
      if (s.idx + 1 < s.deste.length) return gor({ ...s, idx: s.idx + 1, ilk, bakilan: s.bakilan + 1 });
      // Paket bitti: yenisini çek (tohum kayar).
      return gor({ ...cek(s, (s.seed + 0x9e3779b1) >>> 0), ilk, bakilan: s.bakilan + 1 });
    }
    case 'fav': {
      if (!kartById(a.id)) return s;
      const var_ = s.favori.includes(a.id);
      return {
        ...s,
        favori: var_ ? s.favori.filter((id) => id !== a.id) : [...s.favori, a.id],
        yeniFav: s.yeniFav + (var_ ? -1 : 1),
      };
    }
    case 'finish':
      if (s.phase !== 'kart') return s;
      return { ...s, phase: 'end' };
    case 'restart':
      if (s.phase === 'setup') return s;
      return { ...s, phase: 'setup', deste: [], idx: 0 };
    default:
      return s;
  }
}

export const kartOf = (s) => kartById(s.deste[s.idx]);
