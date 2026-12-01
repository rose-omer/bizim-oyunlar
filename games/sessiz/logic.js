// Sessiz Sinema: saf durum makinesi. DOM'a dokunmaz.
// İki mod: 'alin' (telefon oynayanın alnında, sevgilisi anlatır) ve 'canlandir' (oynayan konuşmadan canlandırır).
// Turlar sırayla: her turda bir oynayan, SURE saniye. Bilinen kelime oynayana 1 puan.
// Süreyi ev sahibi tutar: deadline ev sahibi saatiyle; süre dolunca ev sahibi 'timeout' yollar.
// Eylemler: seat (sync), config {mod?, paketler?, sure?, tur?}, start {seed}, basla {now}, cevap {bildi, i, now},
//   timeout {tur, now}, next {tur}, finish, restart.
import { makePlayers, seat } from '../_soru/common.js';
import { shuffle } from '../_soru/rng.js';
import { PAKETLER, paketById } from './paketler.js';

export const MODLAR = ['alin', 'canlandir'];
export const SURELER = [45, 60, 90];
export const TURLAR = [2, 4, 6];
const PAKET_IDS = new Set(PAKETLER.map((p) => p.id));

export function initialState({ players = [] } = {}) {
  return {
    game: 'sessiz',
    phase: 'setup',
    players: makePlayers(players),
    mod: 'alin',
    paketler: ['hayvan', 'eylem', 'film'],
    sure: 60,
    turSayisi: 4,
    seed: 0,
    deste: [],
    di: 0,
    tur: 0,
    deadline: 0,
    sonuc: [],
    puan: [0, 0],
    log: [],
  };
}

/** Bu turun oynayanı (alnında telefon olan ya da canlandıran). */
export const oynayan = (s) => (s.tur + s.seed) % 2;
export const kelimeOf = (s) => s.deste[s.di % Math.max(1, s.deste.length)] || '';

const nowOf = (a) => Number(a.now) || 0;

function turKapat(s) {
  const bilinen = s.sonuc.filter((x) => x.bildi).length;
  const puan = s.puan.slice();
  puan[oynayan(s)] += bilinen;
  return { ...s, phase: 'tursonu', puan, log: [...s.log, { oynayan: oynayan(s), sonuc: s.sonuc, bilinen }] };
}

export function reduce(s, a) {
  if (!s || !a || typeof a.type !== 'string') return s;
  switch (a.type) {
    case 'seat':
      return seat(s, a);
    case 'config': {
      if (s.phase !== 'setup') return s;
      let n = s;
      if (a.mod !== undefined) {
        if (!MODLAR.includes(a.mod)) return s;
        n = { ...n, mod: a.mod };
      }
      if (a.sure !== undefined) {
        if (!SURELER.includes(a.sure)) return s;
        n = { ...n, sure: a.sure };
      }
      if (a.tur !== undefined) {
        if (!TURLAR.includes(a.tur)) return s;
        n = { ...n, turSayisi: a.tur };
      }
      if (a.paketler !== undefined) {
        if (!Array.isArray(a.paketler) || a.paketler.some((id) => !PAKET_IDS.has(id))) return s;
        const paketler = PAKETLER.map((p) => p.id).filter((id) => a.paketler.includes(id));
        if (!paketler.length) return s;
        n = { ...n, paketler };
      }
      return n;
    }
    case 'start': {
      if (s.phase !== 'setup') return s;
      const seed = Number(a.seed) >>> 0;
      const kelimeler = s.paketler.flatMap((id) => paketById(id).kelimeler);
      return { ...s, phase: 'hazir', seed, deste: shuffle(kelimeler, seed), di: 0, tur: 0, sonuc: [], puan: [0, 0], log: [] };
    }
    case 'basla':
      if (s.phase !== 'hazir') return s;
      return { ...s, phase: 'oyun', deadline: nowOf(a) + s.sure * 1000, sonuc: [] };
    case 'cevap': {
      // i: cevabın verildiği kelime sırası (iki cihaz aynı anda basarsa ikincisi yok sayılır).
      if (s.phase !== 'oyun' || a.i !== s.di || typeof a.bildi !== 'boolean') return s;
      if (a.now != null && nowOf(a) > s.deadline) return s;
      return { ...s, di: s.di + 1, sonuc: [...s.sonuc, { kelime: kelimeOf(s), bildi: a.bildi }] };
    }
    case 'timeout':
      if (s.phase !== 'oyun' || a.tur !== s.tur) return s;
      if (a.now != null && nowOf(a) < s.deadline) return s;
      return turKapat(s);
    case 'next':
      if (s.phase !== 'tursonu' || a.tur !== s.tur) return s;
      if (s.tur + 1 >= s.turSayisi) return { ...s, phase: 'end' };
      return { ...s, phase: 'hazir', tur: s.tur + 1, sonuc: [] };
    case 'finish':
      if (s.phase === 'setup' || s.phase === 'end') return s;
      if (s.phase === 'oyun') return { ...turKapat(s), phase: 'end' };
      return s.log.length ? { ...s, phase: 'end' } : { ...s, phase: 'setup' };
    case 'restart':
      if (s.phase === 'setup') return s;
      return { ...s, phase: 'setup', deste: [], di: 0, tur: 0, sonuc: [] };
    default:
      return s;
  }
}

export function kazanan(s) {
  return s.puan[0] === s.puan[1] ? null : s.puan[0] > s.puan[1] ? 0 : 1;
}
