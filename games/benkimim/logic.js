// Ben Kimim?: saf durum makinesi. DOM'a dokunmaz.
// İkinize birer gizli kimlik düşer; kendi kimliğini göremezsin, sevgilininkini görürsün.
// Sırayla evet/hayır sorusu sorarsınız (sesli ya da yazılı); karşı taraf Evet/Hayır/Bilmiyorum der.
// Sıradaki oyuncu soru yerine tahmin yazabilir; tahmin de bir soru sayılır. En çok MAX_SORU soru.
// Bulan ya da pes eden turdan çıkar; ikiniz de bitirince oyun biter. Az soruda bulan kazanır.
// Eylemler: seat (sync), config {liste}, start {seed}, ask {by, text}, answer {by, cevap}, guess {by, text},
//   pes {by}, restart.
import { makePlayers, seat, isSeat } from '../_soru/common.js';
import { shuffle } from '../_soru/rng.js';
import { LISTELER, listeById } from './listeler.js';

export const MAX_SORU = 20;
export const SORU_MAX = 80;
export const CEVAPLAR = ['evet', 'hayir', 'bilmiyorum'];

const temiz = (x, max) => String(x ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const HARF = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };

/** Tahmin karşılaştırması: küçük harf, Türkçe harfler sadeleşir, harf ve rakam dışı atılır. */
export function norm(x) {
  return String(x ?? '').toLocaleLowerCase('tr').replace(/[çğıöşüâîû]/g, (c) => HARF[c]).replace(/[^a-z0-9]/g, '');
}

export function initialState({ players = [] } = {}) {
  return {
    game: 'benkimim',
    phase: 'setup',
    players: makePlayers(players),
    liste: LISTELER[0].id,
    seed: 0,
    kimlik: [null, null],
    turn: 0,
    soru: [0, 0],
    bulundu: [false, false],
    pes: [false, false],
    bekleyen: null,
    son: null,
    log: [],
  };
}

/** Koltuğun kimliği (ad). */
export function kimlikOf(s, i) {
  return listeById(s.liste)?.adlar[s.kimlik[i]] ?? '';
}

export const bitti = (s, i) => s.bulundu[i] || s.pes[i];

/** Hamleden sonra sırayı ilerletir; ikisi de bitince oyun biter. */
function ilerle(s, by) {
  let n = s;
  if (!n.bulundu[by] && !n.pes[by] && n.soru[by] >= MAX_SORU) {
    const pes = n.pes.slice();
    pes[by] = true;
    n = { ...n, pes };
  }
  if (bitti(n, 0) && bitti(n, 1)) return { ...n, phase: 'end', bekleyen: null };
  const diger = 1 - by;
  return { ...n, turn: bitti(n, diger) ? by : diger };
}

const say = (arr, i, d = 1) => arr.map((v, j) => (j === i ? v + d : v));
const isaretle = (arr, i) => arr.map((v, j) => (j === i ? true : v));

export function reduce(s, a) {
  if (!s || !a || typeof a.type !== 'string') return s;
  switch (a.type) {
    case 'seat':
      return seat(s, a);
    case 'config':
      if (s.phase !== 'setup' || !listeById(a.liste) || a.liste === s.liste) return s;
      return { ...s, liste: a.liste };
    case 'start': {
      if (s.phase !== 'setup') return s;
      const seed = Number(a.seed) >>> 0;
      const n = listeById(s.liste).adlar.length;
      const [k0, k1] = shuffle(Array.from({ length: n }, (_, i) => i), seed);
      return {
        ...s, phase: 'play', seed, kimlik: [k0, k1], turn: seed % 2, soru: [0, 0],
        bulundu: [false, false], pes: [false, false], bekleyen: null, son: null, log: [],
      };
    }
    case 'ask':
      if (s.phase !== 'play' || !isSeat(a.by) || a.by !== s.turn || s.bekleyen) return s;
      return { ...s, bekleyen: { text: temiz(a.text, SORU_MAX) } };
    case 'answer': {
      if (s.phase !== 'play' || !s.bekleyen || !isSeat(a.by) || a.by === s.turn || !CEVAPLAR.includes(a.cevap)) return s;
      const kayit = { tur: 'soru', by: s.turn, text: s.bekleyen.text, cevap: a.cevap };
      return ilerle({ ...s, soru: say(s.soru, s.turn), bekleyen: null, son: kayit, log: [...s.log, kayit] }, s.turn);
    }
    case 'guess': {
      if (s.phase !== 'play' || !isSeat(a.by) || a.by !== s.turn || s.bekleyen) return s;
      const text = temiz(a.text, 40);
      if (!norm(text)) return s;
      const dogru = norm(text) === norm(kimlikOf(s, a.by));
      const kayit = { tur: 'tahmin', by: a.by, text, dogru };
      return ilerle({
        ...s,
        soru: say(s.soru, a.by),
        bulundu: dogru ? isaretle(s.bulundu, a.by) : s.bulundu,
        son: kayit,
        log: [...s.log, kayit],
      }, a.by);
    }
    case 'pes': {
      if (s.phase !== 'play' || !isSeat(a.by) || bitti(s, a.by)) return s;
      const kayit = { tur: 'pes', by: a.by };
      const n = { ...s, pes: isaretle(s.pes, a.by), son: kayit, log: [...s.log, kayit] };
      // Kendi sırasında bekleyen sorusu varsa düşer.
      return ilerle(a.by === s.turn ? { ...n, bekleyen: null } : n, a.by);
    }
    case 'restart':
      if (s.phase === 'setup') return s;
      return { ...initialState({ players: s.players }), liste: s.liste };
    default:
      return s;
  }
}

/** Kazanan koltuk ya da null (berabere). */
export function kazanan(s) {
  const [b0, b1] = s.bulundu;
  if (b0 && b1) return s.soru[0] === s.soru[1] ? null : s.soru[0] < s.soru[1] ? 0 : 1;
  if (b0 !== b1) return b0 ? 0 : 1;
  return null;
}
