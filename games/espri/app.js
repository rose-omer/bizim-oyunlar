// Espri Ustası: sayfa. Durum: ./logic.js (ev sahibi otoritesi, ../_soru/sync.js). Hakem: ./hakem.js.
// Akış: kurulum → yaz (ikiniz de gizlice) → açılış (hakem ya da oy) → … → bitiş.
import { sfx } from '../../js/core/sound.js';
import { toast, confirmDialog } from '../../js/core/ui.js';
import { createSync } from '../_soru/sync.js';
import {
  boot, h, createView, partnerName, absenceText, seg, loadingScreen, createEnding, endActions,
} from '../_soru/view.js';
import { anahtarKarti } from '../_soru/yz-kart.js';
import * as L from './logic.js';
import * as AI from './hakem.js';

const NS = 'espri';

const view = createView(document.getElementById('app'));
view.show(loadingScreen('Bağlanıyor…'), 'boot');

const { room, roomId, hostId, isHost } = await boot({ ns: NS, waitText: 'Sevgilini bekliyoruz 😂' });
const ending = createEnding();
let prev = null;
let taslak = '';
let konu = '';
let mesgul = false;

const sync = createSync({
  room, ns: NS, roomId, hostId, isHost,
  reduce: L.reduce,
  initial: (players) => L.initialState({ players }),
  onChange: render,
});

function act(a, sound = 'tap') {
  if (sound) sfx(sound);
  const ok = sync.dispatch(a);
  if (ok === false && !sync.ctx().isHost) {
    toast('Bağlantı yok; biraz sonra yeniden dene.');
    render(sync.state, sync.ctx());
  }
  return ok;
}

const yeniden = () => render(sync.state, sync.ctx());

function render(s, c) {
  if (!s) {
    view.show(loadingScreen('Oyun yükleniyor…'), 'load');
    return;
  }
  view.banner(absenceText(s, c));
  effects(prev, s, c);
  prev = s;
  const canAct = c.isHost || c.partnerHere;
  let node;
  if (s.phase === 'setup') node = setupView(s, c, canAct);
  else if (s.phase === 'yaz') node = yazView(s, c, canAct);
  else if (s.phase === 'acik') node = acikView(s, c, canAct);
  else node = endView(s, c);
  view.show(node, `${s.phase}:${s.seed}:${s.round}`);
}

function sonuc(s, c) {
  const k = L.kazanan(s);
  const pn = partnerName(s, c);
  const title = k === null ? 'Berabere! İkiniz de espri ustası 🤝' : k === c.mySeat ? 'Espri ustası sensin! 👑' : `Espri ustası: ${pn} 👑`;
  return { title, lines: [`Puan: Sen ${s.puan[c.mySeat]} · ${pn} ${s.puan[1 - c.mySeat]}`] };
}

function effects(p, s, c) {
  if (s.phase !== 'end') ending.hide();
  if (s.phase === 'end' && (!p || p.phase !== 'end')) {
    const e = sonuc(s, c);
    const k = L.kazanan(s);
    ending.show({
      title: e.title,
      lines: e.lines,
      onAgain: () => act({ type: 'restart' }),
      log: p ? { roomId, gameId: NS, s, c, tam: s.log.length === s.qs.length, result: { kazanan: k === null ? null : s.players[k]?.id || null, puan: s.puan } } : null,
    });
  }
  if (!p) return;
  if (s.phase === 'yaz' && p.phase === 'yaz' && p.cevap[1 - c.mySeat] === null && s.cevap[1 - c.mySeat] !== null) sfx('pop');
  if (s.phase === 'acik' && p.phase !== 'acik') sfx('flip');
  if (s.karar && !p.karar) sfx('match');
  if (s.phase === 'yaz' && (p.phase !== 'yaz' || p.round !== s.round)) taslak = '';
}

// ---- Parçalar ----

function ust(s, c) {
  const pn = partnerName(s, c);
  return h('div', { class: 'soru-top' },
    h('span', { class: 'chip' }, `Tur ${s.round + 1}/${s.qs.length}`),
    h('span', { class: 'chip accent' }, `😂 Sen ${s.puan[c.mySeat]} · ${pn} ${s.puan[1 - c.mySeat]}`));
}

const soruKarti = (s) => h('div', { class: 'card soru-qcard soru-in' }, h('h2', { class: 'soru-q' }, s.qs[s.round]));

function bitirDugmesi() {
  return h('button', {
    type: 'button', class: 'btn ghost small', dataset: { k: 'finish' },
    onclick: async () => {
      if (await confirmDialog('Oyunu burada bitirelim mi?', { ok: 'Bitir', cancel: 'Devam' })) act({ type: 'finish' }, null);
    },
  }, 'Oyunu bitir');
}

function soruUretKarti(s, canAct) {
  if (!AI.anahtarVar()) return null;
  return h('div', { class: 'card stack' },
    h('label', { class: 'soru-label', for: 'es-konu' }, '✨ Yapay zekâ soruları'),
    h('input', {
      type: 'text', class: 'input', id: 'es-konu', maxlength: '60', value: konu, autocomplete: 'off',
      placeholder: 'İsteğe bağlı tema: ör. iş hayatı, tatil', dataset: { k: 'konu' },
      oninput: (e) => { konu = e.target.value; },
    }),
    h('button', {
      type: 'button', class: 'btn', dataset: { k: 'uret' }, disabled: mesgul || !canAct || undefined,
      onclick: async () => {
        mesgul = true;
        yeniden();
        try {
          const list = L.temizSorular(await AI.soruUret(konu.trim()));
          if (!list) throw new AI.YzHatasi('Sorular eksik geldi. Yeniden dene.');
          act({ type: 'ozelSorular', list }, 'pop');
          toast(`${list.length} yeni soru hazır ✨`);
        } catch (e) {
          toast(e instanceof AI.YzHatasi ? e.message : 'Soru üretilemedi.');
        } finally {
          mesgul = false;
          yeniden();
        }
      },
    }, mesgul ? 'Üretiliyor…' : 'Yeni sorular üret'),
    s.ozel ? h('button', {
      type: 'button', class: 'btn ghost small', dataset: { k: 'ozel-sil' }, disabled: !canAct || undefined,
      onclick: () => act({ type: 'ozelSorular', list: null }, null),
    }, 'Hazır sorulara dön') : null);
}

// ---- Ekranlar ----

function setupView(s, c, canAct) {
  view.say('Espri Ustası. Tur sayısını seçin ve başlayın.');
  return h('section', { class: 'soru-screen' },
    h('div', { class: 'soru-intro soru-in' },
      h('div', { class: 'soru-hero', 'aria-hidden': 'true' }, '😂'),
      h('h1', { class: 'title' }, 'Espri Ustası'),
      h('p', { class: 'subtitle' },
        'İkinize aynı soru gelir. Gizlice en komik cevabı yazın; cevaplar birlikte açılır. '
        + 'Turu yapay zekâ hakemi ya da siz verirsiniz. En çok güldüren kazanır.')),
    h('div', { class: 'card stack' },
      h('p', { class: 'soru-names' }, `Sen 💞 ${partnerName(s, c)}`),
      s.ozel
        ? h('p', { class: 'chip accent' }, `✨ ${s.ozel.length} yapay zekâ sorusu hazır`)
        : seg({
          label: 'Kaç tur?', keyPrefix: 'count',
          options: L.COUNTS.map((n) => ({ value: n, label: String(n) })),
          value: s.count, disabled: !canAct,
          onPick: (count) => act({ type: 'config', count }, null),
        }),
      h('button', {
        type: 'button', class: 'btn primary wide', dataset: { k: 'start' }, disabled: !canAct || undefined,
        onclick: () => act({ type: 'start' }),
      }, 'Başlayalım')),
    soruUretKarti(s, canAct),
    anahtarKarti(yeniden));
}

function yazView(s, c, canAct) {
  const pn = partnerName(s, c);
  const benim = s.cevap[c.mySeat];
  const onun = s.cevap[1 - c.mySeat];
  const gonder = () => {
    if (!taslak.trim()) { toast('Önce cevabını yaz.'); return; }
    act({ type: 'yaz', text: taslak });
  };
  view.say(`${s.qs[s.round]} ${benim === null ? 'Cevabını yaz.' : `${pn} yazıyor.`}`);
  return h('section', { class: 'soru-screen' },
    ust(s, c),
    soruKarti(s),
    benim === null
      ? h('div', { class: 'card stack' },
        h('label', { class: 'soru-label', for: 'es-cevap' }, 'En komik cevabın'),
        h('textarea', {
          class: 'input es-cevap', id: 'es-cevap', maxlength: String(L.CEVAP_MAX), rows: '3', dataset: { k: 'cevap' },
          disabled: !canAct || undefined, oninput: (e) => { taslak = e.target.value; },
        }, taslak),
        h('button', {
          type: 'button', class: 'btn primary wide', dataset: { k: 'yaz' }, disabled: !canAct || undefined, onclick: gonder,
        }, 'Cevabımı gönder'))
      : h('p', { class: 'soru-status soru-wait' }, `Cevabın gitti. ${pn} yazıyor… ✍️`),
    h('div', { class: 'soru-locks' },
      h('span', { class: 'chip soru-lock', dataset: { on: String(benim !== null) } }, benim !== null ? 'Sen ✓' : 'Sen …'),
      h('span', { class: 'chip soru-lock', dataset: { on: String(onun !== null) } }, onun !== null ? `${pn} ✓` : `${pn} …`)),
    bitirDugmesi());
}

async function hakemeSor(s) {
  mesgul = true;
  yeniden();
  try {
    const r = await AI.espriKarari(s.qs[s.round], s.cevap);
    act({ type: 'karar', ...r }, null);
  } catch (e) {
    toast(e instanceof AI.YzHatasi ? e.message : 'Hakem karar veremedi.');
  } finally {
    mesgul = false;
    yeniden();
  }
}

function acikView(s, c, canAct) {
  const pn = partnerName(s, c);
  const me = c.mySeat;
  const k = s.karar;
  const kart = (i, ad) => h('div', {
    class: `card es-cevap-kart${k && (k.kazanan === i || k.kazanan === null) ? ' es-kazanan' : ''} soru-flip`,
  },
  h('span', { class: 'soru-face-label' }, ad),
  h('p', { class: 'es-metin' }, s.cevap[i]),
  k && (k.kazanan === i || k.kazanan === null) ? h('span', { class: 'chip accent' }, '+1 😂') : null);

  let alt;
  if (k) {
    const kim = k.kazanan === null ? 'İkiniz de güldürdünüz! 🤝' : k.kazanan === me ? 'Bu tur senin! 👑' : `Bu tur ${pn}'in! 👑`;
    view.say(`${kim} ${k.yorum || ''}`);
    alt = [
      h('p', { class: 'soru-result good soru-pop' }, kim),
      k.yorum ? h('p', { class: 'card es-yorum' }, `🤖 ${k.yorum}`) : null,
      h('button', {
        type: 'button', class: 'btn primary wide', dataset: { k: 'next' }, disabled: !canAct || undefined,
        onclick: () => act({ type: 'next', round: s.round }),
      }, s.round + 1 >= s.qs.length ? 'Sonuçları gör' : 'Sonraki soru'),
    ];
  } else {
    view.say(`Cevaplar açıldı. Sen: ${s.cevap[me]}. ${pn}: ${s.cevap[1 - me]}.`);
    const benimOy = s.oy[me];
    alt = [
      AI.anahtarVar()
        ? h('button', {
          type: 'button', class: 'btn primary wide', dataset: { k: 'hakem' }, disabled: mesgul || !canAct || undefined,
          onclick: () => hakemeSor(s),
        }, mesgul ? 'Hakem gülüyor…' : '🤖 Yapay zekâ hakemine sor')
        : null,
      h('div', { class: 'card stack' },
        h('span', { class: 'soru-label' }, AI.anahtarVar() ? 'Ya da siz karar verin:' : 'Kim daha çok güldürdü?'),
        benimOy !== null
          ? h('p', { class: 'soru-status soru-wait' }, `${pn} karar veriyor…`)
          : h('div', { class: 'es-oylar', role: 'group' },
            h('button', {
              type: 'button', class: 'btn', dataset: { k: 'oy-onun' }, disabled: !canAct || undefined,
              onclick: () => act({ type: 'oy', secim: 'onun' }),
            }, `Bu tur ${pn}'in 👑`),
            h('button', {
              type: 'button', class: 'btn', dataset: { k: 'oy-ikimiz' }, disabled: !canAct || undefined,
              onclick: () => act({ type: 'oy', secim: 'ikimiz' }),
            }, 'İkimiz de güldük 🤝'))),
      AI.anahtarVar() ? null : anahtarKarti(yeniden),
    ];
  }
  return h('section', { class: 'soru-screen' },
    ust(s, c),
    soruKarti(s),
    h('div', { class: 'es-cevaplar' }, kart(me, 'Sen'), kart(1 - me, pn)),
    alt,
    bitirDugmesi());
}

function endView(s, c) {
  const e = sonuc(s, c);
  const pn = partnerName(s, c);
  view.say(`Oyun bitti. ${e.title}`);
  return h('section', { class: 'soru-screen' },
    h('div', { class: 'soru-intro' },
      h('div', { class: 'soru-hero', 'aria-hidden': 'true' }, '😂'),
      h('h1', { class: 'title' }, e.title),
      h('p', { class: 'subtitle' }, e.lines[0])),
    h('ul', { class: 'soru-list es-liste' }, s.log.map((x) => h('li', {},
      h('strong', {}, x.soru),
      h('span', {}, `Sen: ${x.cevap[c.mySeat]}${x.kazanan === c.mySeat ? ' 👑' : ''}`),
      h('span', {}, `${pn}: ${x.cevap[1 - c.mySeat]}${x.kazanan === 1 - c.mySeat ? ' 👑' : ''}`)))),
    endActions(() => act({ type: 'restart' }, null)));
}
