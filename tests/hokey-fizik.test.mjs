// Masa Hokeyi: fizik, gol, sınırlar, yetki.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as F from '../games/hokey/logic.js';

test('tokmak yalnız kendi yarısında ve masada durur', () => {
  assert.deepEqual(F.tokmakSinirla(0, -1, 0), { x: F.TOKMAK_R, y: F.H / 2 + F.TOKMAK_R });
  assert.deepEqual(F.tokmakSinirla(1, 5, 5), { x: F.W - F.TOKMAK_R, y: F.H / 2 - F.TOKMAK_R });
});

test('yetki: pul hangi yarıdaysa o koltuk', () => {
  assert.equal(F.sahip(F.H * 0.9), 0);
  assert.equal(F.sahip(F.H * 0.1), 1);
});

test('yan duvardan seker, hız yön değiştirir', () => {
  const r = F.adim({ x: 0.05, y: 1, vx: -2, vy: 0 }, 0.05);
  assert.ok(r.pul.vx > 0);
  assert.ok(r.pul.x >= F.PUL_R);
});

test('kale dışında uç duvardan seker, kale aralığında gol olur', () => {
  const sek = F.adim({ x: 0.05 + F.PUL_R, y: F.H - 0.05, vx: 0, vy: 3 }, 0.1);
  assert.equal(sek.gol, null);
  assert.ok(sek.pul.vy < 0);
  let p = { x: F.W / 2, y: F.H - 0.1, vx: 0, vy: 3 };
  let gol = null;
  for (let i = 0; i < 20 && gol === null; i++) ({ pul: p, gol } = F.adim(p, 0.02));
  assert.equal(gol, 0, 'alttaki kaleye giren gol koltuk 0 yer');
});

test('tokmak duran pula vurunca pul tokmağın yönünde gider', () => {
  const r = F.adim({ x: 0.5, y: 1.5, vx: 0, vy: 0 }, 0.016, { x: 0.5, y: 1.5 + F.PUL_R + F.TOKMAK_R - 0.01, vx: 0, vy: -4 });
  assert.equal(r.vurus, true);
  assert.ok(r.pul.vy < -3);
});

test('hız sınırı ve sürtünme', () => {
  const r = F.adim({ x: 0.5, y: 1.1, vx: 0, vy: 50 }, 0.001);
  assert.ok(Math.hypot(r.pul.vx, r.pul.vy) <= F.MAX_HIZ + 1e-9);
  const y = F.adim({ x: 0.5, y: 1.1, vx: 1, vy: 0 }, 0.5);
  assert.ok(Math.abs(y.pul.vx) < 1);
});

test('gol sayısı ve bitiş', () => {
  assert.deepEqual(F.golYaz([0, 0], 0), { skor: [0, 1], bitti: null });
  assert.deepEqual(F.golYaz([6, 3], 1), { skor: [7, 3], bitti: 0 });
});

test('ekran → dünya: koltuk 1 için 180° döner', () => {
  assert.deepEqual(F.ekrandanDunyaya(0, 0.25, 1), { x: 0.25, y: F.H });
  const b = F.ekrandanDunyaya(1, 0.25, 1);
  assert.ok(Math.abs(b.x - 0.75) < 1e-9 && Math.abs(b.y) < 1e-9);
});
