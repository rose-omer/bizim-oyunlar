// 20$ Challenge: temalar, açık artırma kuralları, hakem kararı, anahtarın saklanmaması.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { TEMALAR } from '../games/yirmi/temalar.js';
import * as L from '../games/yirmi/logic.js';

const KAYNAK = JSON.parse(readFileSync(new URL('../games/yirmi/resim/kaynak.json', import.meta.url), 'utf8'));
const yeni = () => L.reduce(L.initialState({ players: [{ id: 'a', name: 'Ali' }, { id: 'b', name: 'Bal' }] }), { type: 'start', seed: 2 });
const sira = (s) => s.bid.turn;

test('temalar: 20 tema, her birinde 15 tekil eşya', () => {
  assert.equal(TEMALAR.length, 20);
  assert.equal(new Set(TEMALAR.map((t) => t.id)).size, 20);
  for (const t of TEMALAR) {
    assert.equal(t.esyalar.length, 15, t.id);
    assert.equal(new Set(t.esyalar.map((x) => x.ad)).size, 15, t.id);
  }
});

test('start: 10 eşya, 20$ bütçe, teklif turu açık', () => {
  const s = yeni();
  assert.equal(s.phase, 'bid');
  assert.equal(s.items.length, L.ESYA);
  assert.deepEqual(s.money, [20, 20]);
  assert.equal(s.bid.amount, 0);
});

test('temalar: her temada 5 iyi, 5 orta, 5 komik eşya ve fotoğraf dosyası', () => {
  for (const t of TEMALAR) {
    for (const k of ['iyi', 'orta', 'komik']) assert.equal(t.esyalar.filter((x) => x.k === k).length, 5, `${t.id} ${k}`);
    t.esyalar.forEach((_, n) => {
      const yol = new URL(`../games/yirmi/resim/${t.id}/${String(n).padStart(2, '0')}.webp`, import.meta.url);
      assert.ok(existsSync(yol), `${t.id}/${n}`);
      const k = KAYNAK[`${t.id}/${String(n).padStart(2, '0')}`];
      assert.ok(k && /^https?:\/\//.test(k.sayfa) && ['cc0', 'pdm', 'by'].includes(k.lisans), `kaynak ${t.id}/${n}`);
    });
  }
});

test('çekiliş: 4 iyi, 3 orta, 3 komik; aynı tohum aynı sıra; fotoğraf yolu', () => {
  const t = TEMALAR[0];
  const a = L.cek(t, 7);
  assert.deepEqual(['iyi', 'orta', 'komik'].map((k) => a.filter((x) => x.k === k).length), [4, 3, 3]);
  assert.deepEqual(L.cek(t, 7), a);
  assert.match(a[0].r, new RegExp(`^resim/${t.id}/\\d{2}\\.webp$`));
  const ozel = { id: L.OZEL, esyalar: Array.from({ length: 15 }, (_, i) => ({ e: '⭐', ad: `E${i}` })) };
  assert.ok(L.cek(ozel, 3).every((x) => x.r === null));
});

test('artır + pas: eşya teklif sahibine, parası düşer', () => {
  let s = yeni();
  const a = sira(s);
  s = L.reduce(s, { type: 'raise', by: a, amount: 3 });
  assert.equal(sira(s), 1 - a);
  assert.equal(L.reduce(s, { type: 'raise', by: a, amount: 4 }), s, 'sıra dışı teklif yok sayılır');
  assert.equal(L.reduce(s, { type: 'raise', by: 1 - a, amount: 3 }), s, 'eşit teklif yok sayılır');
  s = L.reduce(s, { type: 'pass', by: 1 - a });
  assert.equal(s.phase, 'sold');
  assert.deepEqual(s.last, { i: 0, to: a, fiyat: 3 });
  assert.equal(s.money[a], 17);
});

test('ikisi de pas: eşya bedava; eşit eşyada ikinci pas diyene', () => {
  let s = yeni();
  const a = sira(s);
  s = L.reduce(s, { type: 'pass', by: a });
  s = L.reduce(s, { type: 'pass', by: 1 - a });
  assert.deepEqual(s.last, { i: 0, to: 1 - a, fiyat: 0 });
});

test('karşı taraf geçemezse eşya hemen satılır (hepsi teklifi)', () => {
  let s = yeni();
  const a = sira(s);
  s = L.reduce(s, { type: 'raise', by: a, amount: 20 });
  assert.equal(s.phase, 'sold');
  assert.equal(s.money[a], 0);
});

test('tam oyun: her takım 5 eşya, bütçe aşılmaz, sonda hakem aşaması', () => {
  let s = yeni();
  let adim = 0;
  while (s.phase !== 'judge' && adim++ < 500) {
    if (s.phase === 'sold') s = L.reduce(s, { type: 'next', round: s.round });
    else {
      const t = sira(s);
      s = s.bid.amount < 4 && L.canBid(s, t)
        ? L.reduce(s, { type: 'raise', by: t, amount: s.bid.amount + 1 })
        : L.reduce(s, { type: 'pass', by: t });
    }
  }
  assert.equal(s.phase, 'judge');
  assert.deepEqual(s.teams.map((t) => t.length), [5, 5]);
  assert.ok(s.money.every((m) => m >= 0));
  assert.equal(L.takim(s, 0).length, 5);
});

test('karar: puan 0–10 arası, metin kısaltılır; oy: aynıysa kazanan, ayrıysa berabere', () => {
  const judge = { ...yeni(), phase: 'judge' };
  const k = L.reduce(judge, { type: 'karar', kazanan: 1, puan: [15, -2], yorum: ['x'.repeat(900), 'iyi'], ozet: 'ok' });
  assert.equal(k.phase, 'end');
  assert.deepEqual(k.karar.puan, [10, 0]);
  assert.equal(k.karar.yorum[0].length, 400);
  let v = L.reduce(judge, { type: 'vote', by: 0, secim: 1 });
  assert.equal(v.phase, 'judge');
  v = L.reduce(v, { type: 'vote', by: 1, secim: 1 });
  assert.equal(v.karar.kazanan, 1);
  let w = L.reduce(judge, { type: 'vote', by: 0, secim: 0 });
  w = L.reduce(w, { type: 'vote', by: 1, secim: 1 });
  assert.equal(w.karar.kazanan, null);
});

test('özel tema: temizlenir, 10 eşyadan azsa reddedilir', () => {
  const s = L.initialState({});
  const esyalar = Array.from({ length: 15 }, (_, i) => ({ e: '⭐', ad: `Eşya ${i}` }));
  const n = L.reduce(s, { type: 'ozelTema', ozel: { ad: 'Uzay', emoji: '🚀', esyalar } });
  assert.equal(n.tema, L.OZEL);
  assert.equal(L.temaOf(n).esyalar.length, 15);
  assert.equal(L.reduce(s, { type: 'ozelTema', ozel: { ad: 'Az', esyalar: esyalar.slice(0, 5) } }), s);
});

test('anahtar: hakem modülü tarayıcı deposuna yazmaz, durum ve oda mesajına girmez', () => {
  for (const yol of ['../games/yirmi/hakem.js', '../games/_soru/yz.js', '../games/_soru/yz-kart.js']) {
    const kod = readFileSync(new URL(yol, import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, '');
    assert.doesNotMatch(kod, /localStorage|sessionStorage|indexedDB|writeStore|room\.send|console\.[a-z]+\([^)]*anahtar/, yol);
  }
  const app = readFileSync(new URL('../games/yirmi/app.js', import.meta.url), 'utf8');
  assert.doesNotMatch(app, /localStorage|sessionStorage|writeStore/);
  assert.doesNotMatch(JSON.stringify(yeni()), /sk-ant/);
});
