// 1'den 10'a: saf durum makinesi. DOM'a dokunmaz. Takım oyunu: puan ortak.
// Her turda bir ölçek açılır. Anlatana gizli bir sayı (1–10) düşer; anlatan ölçeğe uyan bir ipucu yazar.
// Tahminci sayıyı tahmin eder. Tam bilirse 3, bir sapmayla 1 puan. Roller her tur değişir.
// Eylemler: seat (sync), config {count}, start {seed}, clue {by, text}, guess {by, n}, next {round}, finish, restart.
import { makePlayers, seat, isSeat, tier } from '../_soru/common.js';
import { drawOrder, mulberry32, mix } from '../_soru/rng.js';
import { OLCEKLER } from './olcekler.js';

export const COUNTS = [6, 10, 15];
export const DEFAULT_COUNT = 10;
export const IPUCU_MAX = 40;
export const PUAN = { tam: 3, yakin: 1 };

const IDS = OLCEKLER.map((_, i) => i);

const TIERS = [
  [80, 'Aynı frekanstasınız 📡'],
  [55, 'Birbirinizi iyi okuyorsunuz 💞'],
  [30, 'Isınıyorsunuz 🔥'],
  [0, 'Frekans ayarı lazım 📻'],
];

export const olcekOf = (id) => OLCEKLER[id] || null;

export function initialState({ players = [], count = DEFAULT_COUNT } = {}) {
  return {
    game: 'birdenona',
    phase: 'setup',
    players: makePlayers(players),
    count: COUNTS.includes(count) ? count : DEFAULT_COUNT,
    seed: 0,
    qs: [],
    used: [],
    round: 0,
    sayi: 0,
    ipucu: '',
    tahmin: null,
    puan: 0,
    log: [],
  };
}

/** Bu turu anlatan koltuk. */
export const anlatan = (s) => (s.round + s.seed) % 2;

/** Turun gizli sayısı (tohumdan, iki cihazda aynı). */
export const sayiOf = (seed, round) => 1 + Math.floor(mulberry32(mix(seed, 700 + round))() * 10);

export function puanOf(sayi, tahmin) {
  const d = Math.abs(sayi - tahmin);
  return d === 0 ? PUAN.tam : d === 1 ? PUAN.yakin : 0;
}

function turAc(s, round) {
  return { ...s, phase: 'clue', round, sayi: sayiOf(s.seed, round), ipucu: '', tahmin: null };
}

export function reduce(s, a) {
  if (!s || !a || typeof a.type !== 'string') return s;
  switch (a.type) {
    case 'seat':
      return seat(s, a);
    case 'config':
      if (s.phase !== 'setup' || !COUNTS.includes(a.count) || a.count === s.count) return s;
      return { ...s, count: a.count };
    case 'start': {
      if (s.phase !== 'setup') return s;
      const seed = Number(a.seed) >>> 0;
      const { order, used } = drawOrder(IDS, s.count, seed, s.used);
      return turAc({ ...s, seed, qs: order, used, puan: 0, log: [] }, 0);
    }
    case 'clue': {
      if (s.phase !== 'clue' || !isSeat(a.by) || a.by !== anlatan(s)) return s;
      const ipucu = String(a.text ?? '').replace(/\s+/g, ' ').trim().slice(0, IPUCU_MAX);
      if (!ipucu) return s;
      return { ...s, phase: 'guess', ipucu };
    }
    case 'guess': {
      if (s.phase !== 'guess' || !isSeat(a.by) || a.by === anlatan(s)) return s;
      const n = Number(a.n);
      if (!Number.isInteger(n) || n < 1 || n > 10) return s;
      const p = puanOf(s.sayi, n);
      return {
        ...s, phase: 'reveal', tahmin: n, puan: s.puan + p,
        log: [...s.log, { q: s.qs[s.round], sayi: s.sayi, ipucu: s.ipucu, tahmin: n, p, anlatan: anlatan(s) }],
      };
    }
    case 'next':
      if (s.phase !== 'reveal' || a.round !== s.round) return s;
      if (s.round + 1 >= s.qs.length) return { ...s, phase: 'end' };
      return turAc(s, s.round + 1);
    case 'finish':
      if (s.phase === 'setup' || s.phase === 'end') return s;
      return s.log.length ? { ...s, phase: 'end' } : { ...s, phase: 'setup', qs: [] };
    case 'restart':
      if (s.phase === 'setup') return s;
      return { ...s, phase: 'setup', qs: [], round: 0, ipucu: '', tahmin: null };
    default:
      return s;
  }
}

/** Bitiş özeti: puan, en çok puan, yüzde, unvan, tam isabet sayısı. */
export function result(s) {
  const enCok = s.log.length * PUAN.tam;
  const yuzde = enCok ? Math.round((100 * s.puan) / enCok) : 0;
  return { puan: s.puan, enCok, yuzde, tam: s.log.filter((e) => e.p === PUAN.tam).length, unvan: tier(yuzde, TIERS) };
}
