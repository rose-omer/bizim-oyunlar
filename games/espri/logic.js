// Espri Ustası: saf durum makinesi. DOM'a dokunmaz.
// Her turda ikinize aynı soru gelir; ikiniz de gizlice en komik cevabı yazarsınız, cevaplar birlikte açılır.
// Turun kazananını yapay zekâ hakemi seçer (karar) ya da siz verirsiniz (oy):
//   oy 'onun' = puan sevgiline; oy 'ikimiz' = ikiniz de güldünüz. İkiniz de 'ikimiz' derse ikinize de 1 puan.
// Eylemler: seat (sync), config {count}, ozelSorular {list}, start {seed}, yaz {by, text}, karar {kazanan, yorum},
//   oy {by, secim}, next {round}, finish, restart.
import { makePlayers, seat, isSeat } from '../_soru/common.js';
import { drawOrder } from '../_soru/rng.js';
import { SORULAR } from './sorular.js';

export const COUNTS = [5, 8, 12];
export const DEFAULT_COUNT = 5;
export const CEVAP_MAX = 120;
const IDS = SORULAR.map((_, i) => i);

const temiz = (x, max) => String(x ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

export function initialState({ players = [], count = DEFAULT_COUNT } = {}) {
  return {
    game: 'espri',
    phase: 'setup',
    players: makePlayers(players),
    count: COUNTS.includes(count) ? count : DEFAULT_COUNT,
    ozel: null,
    seed: 0,
    used: [],
    qs: [],
    round: 0,
    cevap: [null, null],
    oy: [null, null],
    karar: null,
    puan: [0, 0],
    log: [],
  };
}

/** Yapay zekânın ürettiği soruları temizler. Geçersizse null. */
export function temizSorular(list) {
  if (!Array.isArray(list)) return null;
  const out = [...new Set(list.map((x) => temiz(x, 140)).filter((x) => x.length >= 8))].slice(0, 12);
  return out.length >= COUNTS[0] ? out : null;
}

function turBitir(s, karar) {
  const puan = s.puan.slice();
  if (karar.kazanan === null) { puan[0] += 1; puan[1] += 1; } else puan[karar.kazanan] += 1;
  return {
    ...s, karar, puan,
    log: [...s.log, { soru: s.qs[s.round], cevap: s.cevap, kazanan: karar.kazanan, kaynak: karar.kaynak, yorum: karar.yorum || '' }],
  };
}

export function reduce(s, a) {
  if (!s || !a || typeof a.type !== 'string') return s;
  switch (a.type) {
    case 'seat':
      return seat(s, a);
    case 'config':
      if (s.phase !== 'setup' || !COUNTS.includes(a.count) || a.count === s.count) return s;
      return { ...s, count: a.count };
    case 'ozelSorular': {
      if (s.phase !== 'setup') return s;
      if (a.list === null) return s.ozel ? { ...s, ozel: null } : s;
      const ozel = temizSorular(a.list);
      return ozel ? { ...s, ozel, count: COUNTS.filter((n) => n <= ozel.length).at(-1) } : s;
    }
    case 'start': {
      if (s.phase !== 'setup') return s;
      const seed = Number(a.seed) >>> 0;
      let qs;
      let used = s.used;
      if (s.ozel) qs = s.ozel.slice(0, s.count);
      else {
        const d = drawOrder(IDS, s.count, seed, s.used);
        qs = d.order.map((i) => SORULAR[i]);
        used = d.used;
      }
      return { ...s, phase: 'yaz', seed, used, qs, round: 0, cevap: [null, null], oy: [null, null], karar: null, puan: [0, 0], log: [] };
    }
    case 'yaz': {
      if (s.phase !== 'yaz' || !isSeat(a.by) || s.cevap[a.by] !== null) return s;
      const text = temiz(a.text, CEVAP_MAX);
      if (!text) return s;
      const cevap = s.cevap.slice();
      cevap[a.by] = text;
      return { ...s, cevap, phase: cevap.includes(null) ? 'yaz' : 'acik' };
    }
    case 'karar': {
      if (s.phase !== 'acik' || s.karar) return s;
      const kazanan = a.kazanan === 0 || a.kazanan === 1 ? a.kazanan : null;
      return turBitir(s, { kaynak: 'ai', kazanan, yorum: temiz(a.yorum, 300) });
    }
    case 'oy': {
      if (s.phase !== 'acik' || s.karar || !isSeat(a.by) || s.oy[a.by] !== null) return s;
      if (a.secim !== 'onun' && a.secim !== 'ikimiz') return s;
      const oy = s.oy.slice();
      oy[a.by] = a.secim;
      if (oy.includes(null)) return { ...s, oy };
      // 'onun' diyen puanı sevgilisine verir. İkisi de 'onun' ya da ikisi de 'ikimiz': berabere.
      const veren = [0, 1].filter((i) => oy[i] === 'onun');
      const kazanan = veren.length === 1 ? 1 - veren[0] : null;
      return turBitir({ ...s, oy }, { kaynak: 'oy', kazanan, yorum: '' });
    }
    case 'next': {
      if (s.phase !== 'acik' || !s.karar || a.round !== s.round) return s;
      if (s.round + 1 >= s.qs.length) return { ...s, phase: 'end' };
      return { ...s, round: s.round + 1, phase: 'yaz', cevap: [null, null], oy: [null, null], karar: null };
    }
    case 'finish':
      if (s.phase !== 'yaz' && s.phase !== 'acik') return s;
      return s.log.length ? { ...s, phase: 'end' } : { ...s, phase: 'setup', qs: [] };
    case 'restart':
      if (s.phase === 'setup') return s;
      return { ...s, phase: 'setup', qs: [], round: 0, cevap: [null, null], oy: [null, null], karar: null };
    default:
      return s;
  }
}

/** Oyunun kazananı (koltuk) ya da null. */
export function kazanan(s) {
  return s.puan[0] === s.puan[1] ? null : s.puan[0] > s.puan[1] ? 0 : 1;
}
