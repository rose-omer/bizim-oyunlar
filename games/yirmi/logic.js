// 20$ Challenge: saf durum makinesi. DOM'a dokunmaz.
// İkiniz 20$ ile başlarsınız. 10 eşya sırayla açık artırmaya çıkar; her takım 5 eşya alır.
// Sıradaki oyuncu teklifi artırır ya da pas der. Teklif varken pas: eşya teklif sahibinin.
// Teklif yokken ikisi de pas: eşya bedava, az eşyalı takıma (eşitse ikinci pas diyene).
// Takımı dolan ya da parası yetmeyen oyuncu teklif veremez; sırası kendiliğinden pas geçer.
// Sonda yapay zekâ hakemi (karar) ya da ikinizin oyu (vote) kazananı seçer.
// Eylemler: seat (sync), config {tema}, ozelTema {ozel}, start {seed}, raise {by, amount}, pass {by},
//   next {round}, karar {kazanan, puan, yorum, ozet}, vote {by, secim}, restart.
import { makePlayers, seat, isSeat } from '../_soru/common.js';
import { shuffle } from '../_soru/rng.js';
import { TEMALAR, temaById } from './temalar.js';

export const BUTCE = 20;
export const ESYA = 10;
export const TAKIM = 5;
export const OZEL = 'ozel';
const AD_MAX = 32;
const YORUM_MAX = 400;

const metin = (x, max) => String(x ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

/** Yapay zekânın ürettiği temayı temizler. Geçersizse null. -> { ad, emoji, esyalar: [{ e, ad }] } */
export function temizOzel(o) {
  if (!o || typeof o !== 'object') return null;
  const ad = metin(o.ad, 40);
  const emoji = metin(o.emoji, 8) || '✨';
  const gorulen = new Set();
  const esyalar = [];
  for (const x of Array.isArray(o.esyalar) ? o.esyalar : []) {
    const a = metin(x?.ad, AD_MAX);
    if (a.length < 2 || gorulen.has(a.toLocaleLowerCase('tr'))) continue;
    gorulen.add(a.toLocaleLowerCase('tr'));
    esyalar.push({ e: metin(x?.e, 8) || '⭐', ad: a });
    if (esyalar.length === 15) break;
  }
  if (!ad || esyalar.length < ESYA) return null;
  return { ad, emoji, esyalar };
}

/** Seçili temanın havuzu ve adı. */
export function temaOf(s) {
  if (s.tema === OZEL && s.ozel) return { id: OZEL, ad: s.ozel.ad, emoji: s.ozel.emoji, esyalar: s.ozel.esyalar };
  return temaById(s.tema) || TEMALAR[0];
}

/** Düzey başına çekilen eşya: 4 iyi, 3 orta, 3 komik (toplam ESYA). */
export const DAGILIM = Object.freeze({ iyi: 4, orta: 3, komik: 3 });

/**
 * Temadan ESYA eşya çeker: düzeyli temada DAGILIM'a göre dengeli, sonra karışık sıra.
 * Düzeysiz (yapay zekâ) temada rastgele. Hazır temada eşyaya fotoğraf yolu (r) eklenir.
 * -> [{ e, ad, k?, r? }]
 */
export function cek(tema, seed) {
  const havuz = tema.esyalar.map((x, n) => ({
    e: x.e, ad: x.ad, k: x.k || null,
    r: tema.id !== OZEL ? `resim/${tema.id}/${String(n).padStart(2, '0')}.webp` : null,
  }));
  const duzeyli = Object.entries(DAGILIM).every(([k, n]) => havuz.filter((x) => x.k === k).length >= n);
  if (!duzeyli) return shuffle(havuz, seed).slice(0, ESYA);
  const secilen = Object.entries(DAGILIM).flatMap(([k, n], j) => shuffle(havuz.filter((x) => x.k === k), seed + j + 1).slice(0, n));
  return shuffle(secilen, seed);
}

export function initialState({ players = [] } = {}) {
  return {
    game: 'yirmi',
    players: makePlayers(players),
    seed: 0,
    phase: 'setup',
    tema: TEMALAR[0].id,
    ozel: null,
    items: [],
    round: 0,
    money: [BUTCE, BUTCE],
    teams: [[], []],
    bid: null,
    last: null,
    votes: [null, null],
    karar: null,
  };
}

const diger = (i) => 1 - i;

/** Bu oyuncu şu an teklif verebilir mi? (takımı dolu değil, parası mevcut tekliften fazla) */
export function canBid(s, i) {
  const ustune = s.bid?.amount || 0;
  return s.teams[i].length < TAKIM && s.money[i] > ustune;
}

function sat(s, to, fiyat) {
  const money = s.money.slice();
  money[to] -= fiyat;
  const teams = s.teams.map((t) => t.slice());
  teams[to].push({ i: s.round, fiyat });
  return { ...s, money, teams, bid: null, phase: 'sold', last: { i: s.round, to, fiyat } };
}

/** Turu açar: takımı dolan varsa eşya bedava diğerine. */
function turAc(s) {
  const dolu = [0, 1].find((i) => s.teams[i].length >= TAKIM);
  const n = { ...s, phase: 'bid', last: null, bid: { amount: 0, by: null, turn: (s.round + s.seed) % 2, passes: 0 } };
  if (dolu !== undefined) return sat(n, diger(dolu), 0);
  return otomatik(n);
}

/** Sırası gelen teklif veremiyorsa onun adına pas der. */
function otomatik(s) {
  let n = s;
  while (n.phase === 'bid' && !canBid(n, n.bid.turn)) n = pas(n, n.bid.turn);
  return n;
}

function pas(s, by) {
  const b = s.bid;
  if (b.by !== null) return sat(s, b.by, b.amount);
  const passes = b.passes + 1;
  if (passes >= 2) {
    const [a0, a1] = [s.teams[0].length, s.teams[1].length];
    const to = a0 === a1 ? by : a0 < a1 ? 0 : 1;
    return sat(s, to, 0);
  }
  return { ...s, bid: { ...b, turn: diger(by), passes } };
}

function temizKarar(a) {
  const kazanan = a.kazanan === 0 || a.kazanan === 1 ? a.kazanan : null;
  const puan = [0, 1].map((i) => Math.max(0, Math.min(10, Math.round(Number(a.puan?.[i]) || 0))));
  const yorum = [0, 1].map((i) => metin(a.yorum?.[i], YORUM_MAX));
  return { kaynak: 'ai', kazanan, puan, yorum, ozet: metin(a.ozet, YORUM_MAX) };
}

export function reduce(s, a) {
  if (!s || !a || typeof a.type !== 'string') return s;
  switch (a.type) {
    case 'seat':
      return seat(s, a);
    case 'config':
      if (s.phase !== 'setup') return s;
      if (a.tema !== OZEL && !temaById(a.tema)) return s;
      if (a.tema === OZEL && !s.ozel) return s;
      return a.tema === s.tema ? s : { ...s, tema: a.tema };
    case 'ozelTema': {
      if (s.phase !== 'setup') return s;
      const ozel = temizOzel(a.ozel);
      return ozel ? { ...s, ozel, tema: OZEL } : s;
    }
    case 'start': {
      if (s.phase !== 'setup') return s;
      const seed = a.seed >>> 0;
      const items = cek(temaOf(s), seed);
      return turAc({
        ...s, seed, items, round: 0, money: [BUTCE, BUTCE], teams: [[], []], votes: [null, null], karar: null,
      });
    }
    case 'raise': {
      if (s.phase !== 'bid' || !isSeat(a.by) || a.by !== s.bid.turn) return s;
      const amount = Math.floor(Number(a.amount));
      if (!(amount > s.bid.amount) || amount > s.money[a.by] || s.teams[a.by].length >= TAKIM) return s;
      return otomatik({ ...s, bid: { amount, by: a.by, turn: diger(a.by), passes: 0 } });
    }
    case 'pass':
      if (s.phase !== 'bid' || !isSeat(a.by) || a.by !== s.bid.turn) return s;
      return otomatik(pas(s, a.by));
    case 'next': {
      if (s.phase !== 'sold' || a.round !== s.round) return s;
      const round = s.round + 1;
      if (round >= ESYA) return { ...s, round, phase: 'judge', last: null };
      return turAc({ ...s, round });
    }
    case 'karar':
      if (s.phase !== 'judge') return s;
      return { ...s, phase: 'end', karar: temizKarar(a) };
    case 'vote': {
      if (s.phase !== 'judge' || !isSeat(a.by) || !isSeat(a.secim)) return s;
      const votes = s.votes.slice();
      votes[a.by] = a.secim;
      if (votes.includes(null)) return { ...s, votes };
      const kazanan = votes[0] === votes[1] ? votes[0] : null;
      return { ...s, votes, phase: 'end', karar: { kaynak: 'oy', kazanan, puan: null, yorum: null, ozet: '' } };
    }
    case 'restart':
      if (s.phase === 'setup') return s;
      return { ...initialState({ players: s.players }), tema: s.tema, ozel: s.ozel };
    default:
      return s;
  }
}

/** Takımın eşyaları: [{ e, ad, fiyat }]. */
export function takim(s, i) {
  return s.teams[i].map((x) => ({ ...s.items[x.i], fiyat: x.fiyat }));
}
