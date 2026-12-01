// Aşk Destesi: kart bankası ve saf durum makinesi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KARTLAR, KATEGORILER, kartById } from '../games/deste/kartlar.js';
import { YENI_KARTLAR } from '../games/deste/yeni-kartlar.js';
import * as D from '../games/deste/logic.js';

const P = [{ id: 'h', name: 'Ayşe' }, { id: 'g', name: 'Mehmet' }];
const norm = (s) => s.toLocaleLowerCase('tr').replace(/[^a-zçğıöşü0-9]/g, '');

test('kartlar: 600+ kart, 10 kategori, tekil id ve metin, her kategoride kart var', () => {
  assert.ok(KARTLAR.length >= 600, String(KARTLAR.length));
  assert.equal(KATEGORILER.length, 10);
  assert.equal(new Set(KARTLAR.map((k) => k.id)).size, KARTLAR.length);
  assert.equal(new Set(KARTLAR.map((k) => norm(k.s))).size, KARTLAR.length);
  for (const k of KATEGORILER) assert.ok(KARTLAR.filter((x) => x.k === k.id).length >= 40, k.id);
  assert.equal(YENI_KARTLAR.length, 200);
  for (const k of YENI_KARTLAR) assert.ok(k.s.endsWith('?') && k.s.length <= 110, k.s);
});

const start = (seed = 5, cats = ['romantik']) => {
  let s = D.initialState({ players: P });
  s = D.reduce(s, { type: 'config', cats });
  return D.reduce(s, { type: 'start', seed });
};

test('config: yalnız geçerli ve boş olmayan kategoriler; sıra sabit', () => {
  const s = D.initialState({ players: P });
  assert.equal(D.reduce(s, { type: 'config', cats: [] }), s);
  assert.equal(D.reduce(s, { type: 'config', cats: ['yok'] }), s);
  assert.deepEqual(D.reduce(s, { type: 'config', cats: ['cesur', 'hafif'] }).cats, ['hafif', 'cesur']);
});

test('start ve next: kartlar seçili kategoriden, görülen kaydedilir, ilk cevaplayan değişir', () => {
  let s = start();
  assert.equal(s.phase, 'kart');
  assert.equal(D.kartOf(s).k, 'romantik');
  assert.deepEqual(s.gorulen, [s.deste[0]]);
  const ilk = s.ilk;
  assert.equal(D.reduce(s, { type: 'next', idx: 5 }), s);
  s = D.reduce(s, { type: 'next', idx: 0 });
  assert.equal(s.idx, 1);
  assert.equal(s.ilk, 1 - ilk);
  assert.equal(s.gorulen.length, 2);
  assert.equal(s.bakilan, 2);
});

test('görülen kart yeni oyunda gelmez; kategori bitince baştan başlar', () => {
  const romantik = KARTLAR.filter((k) => k.k === 'romantik').map((k) => k.id);
  let s = D.reduce(D.initialState({ players: P }), { type: 'yukle', gorulen: romantik.slice(0, 39), favori: [] });
  s = D.reduce(D.reduce(s, { type: 'config', cats: ['romantik'] }), { type: 'start', seed: 1 });
  assert.equal(s.deste.length, 1);
  assert.equal(s.deste[0], romantik[39]);
  s = D.reduce(s, { type: 'next', idx: 0 });
  assert.equal(s.sifirlandi, true);
  assert.equal(s.deste.length, 40);
  assert.equal(s.gorulen.length, 1, 'yalnız yeni çekilen kart görüldü sayılır');
});

test('favori: ekle/çıkar; yalnız favoriler modu; favori yoksa başlamaz; yukle geçersiz id atar', () => {
  let s = start();
  const id = s.deste[0];
  s = D.reduce(s, { type: 'fav', id });
  assert.deepEqual(s.favori, [id]);
  assert.equal(s.yeniFav, 1);
  s = D.reduce(s, { type: 'fav', id });
  assert.deepEqual(s.favori, []);
  assert.equal(D.reduce(s, { type: 'fav', id: 'yok' }), s);

  let f = D.reduce(D.initialState({ players: P }), { type: 'config', favMod: true });
  assert.equal(D.reduce(f, { type: 'start', seed: 1 }), f);
  f = D.reduce(f, { type: 'yukle', gorulen: ['x'], favori: [id, 'yok', id] });
  assert.deepEqual(f.favori, [id]);
  assert.deepEqual(f.gorulen, []);
  f = D.reduce(f, { type: 'start', seed: 2 });
  assert.deepEqual(f.deste, [id]);
  assert.deepEqual(f.gorulen, [], 'favori modunda görülme sayılmaz');
  assert.ok(kartById(id));
});

test('finish ve restart', () => {
  let s = start();
  s = D.reduce(s, { type: 'finish' });
  assert.equal(s.phase, 'end');
  s = D.reduce(s, { type: 'restart' });
  assert.equal(s.phase, 'setup');
  assert.equal(s.gorulen.length, 1, 'görülenler korunur');
});
