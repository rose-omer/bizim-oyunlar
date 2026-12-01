// 1'den 10'a ve Ben Kimim?: saf durum makineleri ve içerik.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../games/birdenona/logic.js';
import { OLCEKLER } from '../games/birdenona/olcekler.js';
import * as K from '../games/benkimim/logic.js';
import { LISTELER } from '../games/benkimim/listeler.js';

const P = [{ id: 'h', name: 'Ayşe' }, { id: 'g', name: 'Mehmet' }];

// ---------- 1'den 10'a ----------

const bStart = (count = 6, seed = 11) => B.reduce(B.reduce(B.initialState({ players: P }), { type: 'config', count }), { type: 'start', seed });

test("1'den 10'a: içerik 150 ölçek, tekil konu", () => {
  assert.equal(OLCEKLER.length, 150);
  assert.equal(new Set(OLCEKLER.map((o) => o.konu.toLocaleLowerCase('tr'))).size, 150);
  for (const o of OLCEKLER) assert.ok(o.konu && o.alt && o.ust, o.konu);
});

test("1'den 10'a: puan tam 3, bir sapma 1, fazlası 0", () => {
  assert.equal(B.puanOf(7, 7), 3);
  assert.equal(B.puanOf(7, 6), 1);
  assert.equal(B.puanOf(7, 8), 1);
  assert.equal(B.puanOf(7, 9), 0);
});

test("1'den 10'a: yalnız anlatan ipucu verir, yalnız diğeri tahmin eder; roller değişir", () => {
  let s = bStart();
  assert.equal(s.phase, 'clue');
  assert.ok(s.sayi >= 1 && s.sayi <= 10);
  assert.equal(s.qs.length, 6);
  const a = B.anlatan(s);
  assert.equal(B.reduce(s, { type: 'clue', by: 1 - a, text: 'x' }), s);
  assert.equal(B.reduce(s, { type: 'clue', by: a, text: '   ' }), s);
  s = B.reduce(s, { type: 'clue', by: a, text: '  örümcek  ' });
  assert.equal(s.phase, 'guess');
  assert.equal(s.ipucu, 'örümcek');
  assert.equal(B.reduce(s, { type: 'guess', by: a, n: 5 }), s);
  assert.equal(B.reduce(s, { type: 'guess', by: 1 - a, n: 11 }), s);
  const sayi = s.sayi;
  s = B.reduce(s, { type: 'guess', by: 1 - a, n: sayi });
  assert.equal(s.phase, 'reveal');
  assert.equal(s.puan, 3);
  s = B.reduce(s, { type: 'next', round: 0 });
  assert.equal(s.phase, 'clue');
  assert.equal(B.anlatan(s), 1 - a);
});

test("1'den 10'a: tam oyun biter, sonuç yüzdesi; restart kurulumu açar", () => {
  let s = bStart(6, 3);
  for (let r = 0; r < 6; r++) {
    const a = B.anlatan(s);
    s = B.reduce(s, { type: 'clue', by: a, text: 'ipucu' });
    s = B.reduce(s, { type: 'guess', by: 1 - a, n: 1 });
    s = B.reduce(s, { type: 'next', round: r });
  }
  assert.equal(s.phase, 'end');
  const r = B.result(s);
  assert.equal(r.enCok, 18);
  assert.ok(r.puan >= 0 && r.puan <= 18);
  assert.equal(B.reduce(s, { type: 'restart' }).phase, 'setup');
});

// ---------- Ben Kimim? ----------

const kStart = (seed = 4) => K.reduce(K.initialState({ players: P }), { type: 'start', seed });

test('Ben Kimim: içerik 6 liste × 50 tekil ad', () => {
  assert.equal(LISTELER.length, 6);
  const hepsi = LISTELER.flatMap((l) => l.adlar.map(K.norm));
  for (const l of LISTELER) assert.equal(l.adlar.length, 50, l.id);
  assert.equal(new Set(hepsi).size, 300);
});

test('Ben Kimim: norm Türkçe harfleri ve boşlukları sadeleştirir', () => {
  assert.equal(K.norm('Nasreddin Hoca'), K.norm('nasreddin  hoca!'));
  assert.equal(K.norm('Çiğ Köfte'), 'cigkofte');
  assert.equal(K.norm('İskender'), K.norm('iskender'));
});

test('Ben Kimim: başlangıçta iki farklı kimlik; soru-cevap sırası', () => {
  let s = kStart();
  assert.equal(s.phase, 'play');
  assert.notEqual(s.kimlik[0], s.kimlik[1]);
  const t = s.turn;
  assert.equal(K.reduce(s, { type: 'ask', by: 1 - t, text: 'x' }), s);
  s = K.reduce(s, { type: 'ask', by: t, text: 'Hayvan mıyım?' });
  assert.deepEqual(s.bekleyen, { text: 'Hayvan mıyım?' });
  assert.equal(K.reduce(s, { type: 'answer', by: t, cevap: 'evet' }), s, 'soran kendine cevap veremez');
  assert.equal(K.reduce(s, { type: 'answer', by: 1 - t, cevap: 'belki' }), s);
  s = K.reduce(s, { type: 'answer', by: 1 - t, cevap: 'evet' });
  assert.equal(s.soru[t], 1);
  assert.equal(s.turn, 1 - t);
  assert.equal(s.bekleyen, null);
});

test('Ben Kimim: doğru tahmin bulur, yanlış tahmin bir soru sayılır; ikisi bitince kazanan az soruda bulan', () => {
  let s = kStart(9);
  const t = s.turn;
  s = K.reduce(s, { type: 'guess', by: t, text: 'yanlış bir şey' });
  assert.equal(s.soru[t], 1);
  assert.equal(s.bulundu[t], false);
  s = K.reduce(s, { type: 'guess', by: 1 - t, text: K.kimlikOf(s, 1 - t).toLocaleUpperCase('tr') });
  assert.equal(s.bulundu[1 - t], true);
  assert.equal(s.turn, t, 'bulan turdan çıkar, sıra hep diğerinde');
  s = K.reduce(s, { type: 'guess', by: t, text: K.kimlikOf(s, t) });
  assert.equal(s.phase, 'end');
  assert.equal(K.kazanan(s), 1 - t);
});

test('Ben Kimim: soru sınırı dolunca otomatik pes; pes eden bulana kaybeder', () => {
  let s = kStart(2);
  const t = s.turn;
  s = K.reduce(s, { type: 'pes', by: 1 - t });
  assert.equal(s.pes[1 - t], true);
  for (let i = 0; i < K.MAX_SORU; i++) {
    if (s.phase !== 'play') break;
    s = K.reduce(s, { type: 'ask', by: t, text: '' });
    s = K.reduce(s, { type: 'answer', by: 1 - t, cevap: 'hayir' });
  }
  assert.equal(s.phase, 'end');
  assert.equal(s.soru[t], K.MAX_SORU);
  assert.equal(K.kazanan(s), null, 'ikisi de bulamadı: berabere');
  const r = K.reduce(s, { type: 'restart' });
  assert.equal(r.phase, 'setup');
});
