// Yapay zekâ anahtarı kartı: giriş, kullan, sil. Anahtar yalnız ./yz.js belleğine gider.
// Yazılan değer yeniden çizimde kaybolmasın diye taslak bu modülde (bellekte) tutulur.
import { toast } from '../../js/core/ui.js';
import { h } from './view.js';
import { anahtarVar, anahtarKoy, anahtarSil, saglayici, SAGLAYICI_ADI } from './yz.js';

let taslak = '';

/** degisti(): anahtar eklenince ya da silinince sayfayı yeniden çiz. */
export function anahtarKarti(degisti) {
  if (anahtarVar()) {
    return h('div', { class: 'card stack yz-key' },
      h('p', { class: 'yz-key-ok' }, `🔑 ${SAGLAYICI_ADI[saglayici()]} anahtarı bu sekmede hazır.`),
      h('button', {
        type: 'button', class: 'btn small', dataset: { k: 'key-del' },
        onclick: () => { anahtarSil(); toast('Anahtar silindi.'); degisti(); },
      }, 'Anahtarı sil'));
  }
  return h('div', { class: 'card stack yz-key' },
    h('label', { class: 'soru-label', for: 'yz-key' }, '🔑 Yapay zekâ anahtarı: Claude ya da Gemini (isteğe bağlı)'),
    h('input', {
      type: 'password', class: 'input', id: 'yz-key', autocomplete: 'off', spellcheck: 'false',
      placeholder: 'sk-ant-… ya da AIza…', value: taslak, dataset: { k: 'key-in' },
      oninput: (e) => { taslak = e.target.value; },
    }),
    h('p', { class: 'yz-note' }, 'Anahtar yalnız bu telefonda, sayfa açıkken durur. Hiçbir yere kaydedilmez, sevgiline de gitmez. Sayfa kapanınca silinir.'),
    h('button', {
      type: 'button', class: 'btn small', dataset: { k: 'key-save' },
      onclick: () => {
        if (!anahtarKoy(taslak)) { toast('Önce anahtarı yaz.'); return; }
        taslak = '';
        toast('Anahtar hazır 🔑');
        degisti();
      },
    }, 'Bu oturumda kullan'));
}
