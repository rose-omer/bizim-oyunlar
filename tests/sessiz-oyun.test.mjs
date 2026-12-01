// Sessiz Sinema: paketler, saf durum makinesi, eğme algılama.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../games/sessiz/logic.js';
import { PAKETLER } from '../games/sessiz/paketler.js';
import { egimDurumu, egimTakip } from '../games/sessiz/egim.js';

const P = [{ id: 'h', name: 'Ayşe' }, { id: 'g', name: 'Mehmet' }];
const T0 = 1_000_000;
const start = (seed = 6) => S.reduce(S.initialState({ players: P }), { type: 'start', seed });

test('paketler: 8 paket × 60 tekil kelime', () => {
  assert.equal(PAKETLER.length, 8);
  const hepsi = PAKETLER.flatMap((p) => p.kelimeler.map((k) => k.toLocaleLowerCase('tr')));
  for (const p of PAKETLER) assert.equal(p.kelimeler.length, 60, p.id);
  assert.equal(new Set(hepsi).size, 480);
});

test('config: geçerli mod, süre, tur, paket; boş paket listesi yok', () => {
  const s = S.initialState({ players: P });
  assert.equal(S.reduce(s, { type: 'config', mod: 'dans' }), s);
  assert.equal(S.reduce(s, { type: 'config', sure: 30 }), s);
  assert.equal(S.reduce(s, { type: 'config', paketler: [] }), s);
  const n = S.reduce(s, { type: 'config', mod: 'canlandir', sure: 90, tur: 2, paketler: ['deyim', 'hayvan'] });
  assert.equal(n.mod, 'canlandir');
  assert.equal(n.sure, 90);
  assert.equal(n.turSayisi, 2);
  assert.deepEqual(n.paketler, ['hayvan', 'deyim']);
});

test('tur: başla, bildi/pas, süre dolmadan timeout etkisiz, dolunca puan oynayana', () => {
  let s = start();
  assert.equal(s.phase, 'hazir');
  assert.equal(s.deste.length, 180);
  s = S.reduce(s, { type: 'basla', now: T0 });
  assert.equal(s.deadline, T0 + 60_000);
  const k0 = S.kelimeOf(s);
  s = S.reduce(s, { type: 'cevap', bildi: true, i: 0, now: T0 + 1000 });
  assert.equal(S.reduce(s, { type: 'cevap', bildi: true, i: 0, now: T0 + 1100 }), s, 'aynı kelimeye ikinci cevap yok');
  s = S.reduce(s, { type: 'cevap', bildi: false, i: 1, now: T0 + 2000 });
  s = S.reduce(s, { type: 'cevap', bildi: true, i: 2, now: T0 + 3000 });
  assert.deepEqual(s.sonuc.map((x) => x.bildi), [true, false, true]);
  assert.equal(s.sonuc[0].kelime, k0);
  assert.equal(S.reduce(s, { type: 'cevap', bildi: true, i: 3, now: T0 + 61_000 }), s, 'süre bittikten sonra cevap yok');
  assert.equal(S.reduce(s, { type: 'timeout', tur: 0, now: T0 + 30_000 }), s);
  const o = S.oynayan(s);
  s = S.reduce(s, { type: 'timeout', tur: 0, now: T0 + 60_001 });
  assert.equal(s.phase, 'tursonu');
  assert.equal(s.puan[o], 2);
  assert.equal(s.puan[1 - o], 0);
  s = S.reduce(s, { type: 'next', tur: 0 });
  assert.equal(s.phase, 'hazir');
  assert.equal(S.oynayan(s), 1 - o, 'sıra değişir');
  assert.equal(S.kelimeOf(s), s.deste[3], 'deste kaldığı yerden sürer');
});

test('son turdan sonra bitiş; oyun ortasında bitirince tur sayılır', () => {
  let s = S.reduce(S.reduce(S.initialState({ players: P }), { type: 'config', tur: 2 }), { type: 'start', seed: 1 });
  for (let t = 0; t < 2; t++) {
    s = S.reduce(s, { type: 'basla', now: T0 });
    s = S.reduce(s, { type: 'cevap', bildi: true, i: s.di, now: T0 + 1 });
    s = S.reduce(s, { type: 'timeout', tur: t, now: T0 + 60_001 });
    s = S.reduce(s, { type: 'next', tur: t });
  }
  assert.equal(s.phase, 'end');
  assert.equal(S.kazanan(s), null);
  let f = S.reduce(start(), { type: 'basla', now: T0 });
  f = S.reduce(f, { type: 'cevap', bildi: true, i: 0, now: T0 + 1 });
  f = S.reduce(f, { type: 'finish' });
  assert.equal(f.phase, 'end');
  assert.equal(f.log.length, 1);
});

test('eğme: dik = nötr; öne eğ bildi, geri eğ pas; nötre dönmeden ikinci cevap yok; ters', () => {
  assert.equal(egimDurumu({ beta: 90, gamma: 0 }, 0), 'notr');
  assert.equal(egimDurumu({ beta: 160, gamma: 0 }, 0), 'asagi');
  assert.equal(egimDurumu({ beta: 20, gamma: 0 }, 0), 'yukari');
  assert.equal(egimDurumu({ beta: 0, gamma: -85 }, 90), 'notr');
  assert.equal(egimDurumu({ beta: 0, gamma: 20 }, 90), 'asagi');
  assert.equal(egimDurumu({ beta: 0, gamma: 20 }, 270), 'yukari');
  assert.equal(egimDurumu({}, 0), null);

  const b = egimTakip();
  assert.equal(b('asagi'), null, 'önce dik konum görülmeli');
  assert.equal(b('notr'), null);
  assert.equal(b('asagi'), 'bildi');
  assert.equal(b('asagi'), null);
  assert.equal(b('yukari'), null, 'nötre dönmeden yok');
  b('notr');
  assert.equal(b('yukari'), 'pas');
  const t = egimTakip({ ters: true });
  t('notr');
  assert.equal(t('asagi'), 'pas');
});
