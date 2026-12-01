// Ortak yapay zekâ modülü: sağlayıcı seçimi, Gemini ve Claude istek/cevap biçimi, hata metinleri.
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import * as YZ from '../games/_soru/yz.js';

const asil = globalThis.fetch;
afterEach(() => { globalThis.fetch = asil; YZ.anahtarSil(); });

function sahte(status, govde) {
  const istekler = [];
  globalThis.fetch = async (url, o) => {
    istekler.push({ url, headers: o.headers, body: JSON.parse(o.body) });
    return { ok: status < 300, status, json: async () => govde };
  };
  return istekler;
}
const SEMA = { type: 'object', properties: { a: { type: 'string' } }, required: ['a'], additionalProperties: false };

test('sağlayıcı anahtardan seçilir', () => {
  assert.equal(YZ.saglayici(''), null);
  assert.equal(YZ.saglayici('AIzaXYZ'), 'gemini');
  assert.equal(YZ.saglayici('sk-ant-xyz'), 'claude');
  assert.equal(YZ.saglayici('AQ.yeniBicim'), 'gemini');
});

test('Gemini: anahtar başlıkta, şema generationConfig içinde, metin parçaları birleşir', async () => {
  YZ.anahtarKoy('AIzaDENEME');
  const ist = sahte(200, { candidates: [{ finishReason: 'STOP', content: { parts: [{ text: '{"a":' }, { text: '"x"}' }] } }] });
  assert.deepEqual(await YZ.sor({ system: 's', user: 'u', schema: SEMA }), { a: 'x' });
  assert.match(ist[0].url, /generativelanguage\.googleapis\.com\/v1beta\/models\/.+:generateContent$/);
  assert.doesNotMatch(ist[0].url, /AIza/, 'anahtar adreste olmamalı');
  assert.equal(ist[0].headers['x-goog-api-key'], 'AIzaDENEME');
  assert.deepEqual(ist[0].body.generationConfig.responseJsonSchema, SEMA);
  assert.equal(ist[0].body.systemInstruction.parts[0].text, 's');
});

test('Gemini: geçersiz anahtar ve engellenen istek anlaşılır hata verir', async () => {
  YZ.anahtarKoy('AIzaDENEME');
  sahte(400, { error: { status: 'INVALID_ARGUMENT', details: [{ reason: 'API_KEY_INVALID' }] } });
  await assert.rejects(YZ.sor({ system: 's', user: 'u', schema: SEMA }), /Anahtar geçersiz/);
  sahte(200, { promptFeedback: { blockReason: 'SAFETY' } });
  await assert.rejects(YZ.sor({ system: 's', user: 'u', schema: SEMA }), /cevaplamadı/);
});

test('Claude: sk-ant anahtarı Anthropic adresine gider', async () => {
  YZ.anahtarKoy('sk-ant-DENEME');
  const ist = sahte(200, { stop_reason: 'end_turn', content: [{ type: 'text', text: '{"a":"y"}' }] });
  assert.deepEqual(await YZ.sor({ system: 's', user: 'u', schema: SEMA }), { a: 'y' });
  assert.equal(ist[0].url, 'https://api.anthropic.com/v1/messages');
  assert.equal(ist[0].headers['x-api-key'], 'sk-ant-DENEME');
});
