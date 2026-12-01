// Espri Ustası: sorular ve saf durum makinesi; anahtarın sayfa dışına çıkmaması.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as E from '../games/espri/logic.js';
import { SORULAR } from '../games/espri/sorular.js';

const P = [{ id: 'h', name: 'Ayşe' }, { id: 'g', name: 'Mehmet' }];
const start = (seed = 3) => E.reduce(E.initialState({ players: P }), { type: 'start', seed });
const yaz = (s, a = 'kedi cevabı', b = 'köpek cevabı') => E.reduce(E.reduce(s, { type: 'yaz', by: 0, text: a }), { type: 'yaz', by: 1, text: b });

test('sorular: 200 tekil soru', () => {
  assert.equal(SORULAR.length, 200);
  assert.equal(new Set(SORULAR.map((x) => x.toLocaleLowerCase('tr'))).size, 200);
});

test('yaz: ikisi yazınca açılır; boş ve ikinci cevap kabul edilmez', () => {
  let s = start();
  assert.equal(s.phase, 'yaz');
  assert.equal(s.qs.length, 5);
  assert.equal(E.reduce(s, { type: 'yaz', by: 0, text: '   ' }), s);
  s = E.reduce(s, { type: 'yaz', by: 0, text: 'ilk' });
  assert.equal(E.reduce(s, { type: 'yaz', by: 0, text: 'ikinci' }), s);
  assert.equal(s.phase, 'yaz');
  s = E.reduce(s, { type: 'yaz', by: 1, text: 'x'.repeat(300) });
  assert.equal(s.phase, 'acik');
  assert.equal(s.cevap[1].length, E.CEVAP_MAX);
});

test('oy: "onun" puanı sevgiliye verir; ikisi de "ikimiz" ya da ikisi de "onun" berabere', () => {
  let s = yaz(start());
  s = E.reduce(s, { type: 'oy', by: 0, secim: 'onun' });
  assert.equal(s.karar, null);
  s = E.reduce(s, { type: 'oy', by: 1, secim: 'ikimiz' });
  assert.equal(s.karar.kazanan, 1);
  assert.deepEqual(s.puan, [0, 1]);
  s = E.reduce(s, { type: 'next', round: 0 });
  s = yaz(s);
  s = E.reduce(E.reduce(s, { type: 'oy', by: 0, secim: 'ikimiz' }), { type: 'oy', by: 1, secim: 'ikimiz' });
  assert.equal(s.karar.kazanan, null);
  assert.deepEqual(s.puan, [1, 2]);
});

test('karar (yapay zekâ): turu verir, yorumu kısaltır; ikinci karar ve karar sonrası oy yok', () => {
  let s = yaz(start());
  assert.equal(E.reduce(s, { type: 'next', round: 0 }), s, 'karar olmadan sonraki tur yok');
  s = E.reduce(s, { type: 'karar', kazanan: 0, yorum: 'y'.repeat(500) });
  assert.equal(s.karar.kaynak, 'ai');
  assert.equal(s.karar.yorum.length, 300);
  assert.deepEqual(s.puan, [1, 0]);
  assert.equal(E.reduce(s, { type: 'karar', kazanan: 1, yorum: '' }), s);
  assert.equal(E.reduce(s, { type: 'oy', by: 0, secim: 'onun' }), s);
});

test('tam oyun ve kazanan; yapay zekâ soruları temizlenir', () => {
  let s = start(8);
  for (let r = 0; r < 5; r++) {
    s = E.reduce(yaz(s), { type: 'karar', kazanan: r < 3 ? 0 : 1, yorum: '' });
    s = E.reduce(s, { type: 'next', round: r });
  }
  assert.equal(s.phase, 'end');
  assert.equal(E.kazanan(s), 0);

  assert.equal(E.temizSorular(['a', 'b']), null);
  const list = Array.from({ length: 15 }, (_, i) => `Komik soru numarası ${i}?`);
  let o = E.reduce(E.initialState({ players: P }), { type: 'ozelSorular', list });
  assert.equal(o.ozel.length, 12);
  assert.equal(o.count, 12);
  o = E.reduce(o, { type: 'start', seed: 1 });
  assert.equal(o.qs[0], list[0]);
  assert.equal(E.reduce(E.initialState({ players: P }), { type: 'ozelSorular', list: null }).ozel, null);
});

test('anahtar: Espri sayfası ve hakemi tarayıcı deposuna yazmaz', () => {
  for (const yol of ['../games/espri/app.js', '../games/espri/hakem.js']) {
    const kod = readFileSync(new URL(yol, import.meta.url), 'utf8');
    assert.doesNotMatch(kod, /localStorage|sessionStorage|writeStore|indexedDB/, yol);
  }
});
