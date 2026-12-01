// 1'den 10'a: sayfa. Durum: ./logic.js (ev sahibi otoritesi, ../_soru/sync.js).
// Akış: kurulum → ipucu (anlatan gizli sayıyı görür) → tahmin → açılış → … → bitiş.
import { sfx } from '../../js/core/sound.js';
import { toast, confirmDialog } from '../../js/core/ui.js';
import { createSync } from '../_soru/sync.js';
import {
  boot, h, createView, partnerName, absenceText, seg, loadingScreen, createEnding, endActions,
} from '../_soru/view.js';
import * as L from './logic.js';

const NS = 'birdenona';

const view = createView(document.getElementById('app'));
view.show(loadingScreen('Bağlanıyor…'), 'boot');

const { room, roomId, hostId, isHost } = await boot({ ns: NS, waitText: 'Sevgilini bekliyoruz 📡' });
const ending = createEnding();
let prev = null;
let taslak = ''; // yazılan ipucu yeniden çizimde kaybolmasın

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

function render(s, c) {
  if (!s) {
    view.show(loadingScreen('Oyun yükleniyor…'), 'load');
    return;
  }
  view.banner(absenceText(s, c));
  effects(prev, s, c);
  prev = s;
  const key = `${s.phase}:${s.seed}:${s.round}`;
  const canAct = c.isHost || c.partnerHere;
  let node;
  if (s.phase === 'setup') node = setupView(s, c, canAct);
  else if (s.phase === 'clue') node = clueView(s, c, canAct);
  else if (s.phase === 'guess') node = guessView(s, c, canAct);
  else if (s.phase === 'reveal') node = revealView(s, c, canAct);
  else node = endView(s, c);
  view.show(node, key);
}

function effects(p, s, c) {
  if (s.phase !== 'end') ending.hide();
  if (s.phase === 'end' && (!p || p.phase !== 'end')) {
    const r = L.result(s);
    ending.show({
      title: r.unvan,
      lines: [`Ortak puanınız: ${r.puan}/${r.enCok}`, `${r.tam} kez tam isabet 🎯`],
      onAgain: () => act({ type: 'restart' }),
      log: p ? { roomId, gameId: NS, s, c, tam: s.log.length === s.qs.length, result: { puan: r.puan, enCok: r.enCok } } : null,
    });
  }
  if (!p) return;
  if (s.phase === 'guess' && p.phase === 'clue') sfx('pop');
  if (s.phase === 'reveal' && p.phase !== 'reveal') sfx(s.log.at(-1)?.p ? 'match' : 'wrong');
  if (s.phase === 'clue' && p.phase !== 'clue') taslak = '';
}

// ---- Parçalar ----

function ust(s) {
  return h('div', { class: 'soru-top' },
    h('span', { class: 'chip' }, `Tur ${s.round + 1}/${s.qs.length}`),
    h('span', { class: 'chip accent' }, `⭐ ${s.puan} puan`));
}

/** Ölçek şeridi: 1 ve 10'un anlamı; işaretli sayılar. */
function olcekKarti(s, { sayi = null, tahmin = null } = {}) {
  const o = L.olcekOf(s.qs[s.round]) || { konu: '?', alt: '', ust: '' };
  return h('div', { class: 'card stack bo-olcek soru-in' },
    h('h2', { class: 'soru-q' }, o.konu),
    h('div', { class: 'bo-serit', 'aria-hidden': 'true' },
      Array.from({ length: 10 }, (_, i) => h('span', {
        class: 'bo-kutu',
        dataset: { sayi: String(i + 1 === sayi), tahmin: String(i + 1 === tahmin) },
      }, String(i + 1)))),
    h('div', { class: 'bo-uclar' },
      h('span', {}, h('strong', {}, '1 '), o.alt),
      h('span', {}, o.ust, h('strong', {}, ' 10'))));
}

function bitirDugmesi() {
  return h('button', {
    type: 'button', class: 'btn ghost small', dataset: { k: 'finish' },
    onclick: async () => {
      if (await confirmDialog('Oyunu burada bitirelim mi?', { ok: 'Bitir', cancel: 'Devam' })) act({ type: 'finish' }, null);
    },
  }, 'Oyunu bitir');
}

// ---- Ekranlar ----

function setupView(s, c, canAct) {
  view.say("1'den 10'a. Tur sayısını seçin ve başlayın.");
  return h('section', { class: 'soru-screen' },
    h('div', { class: 'soru-intro soru-in' },
      h('div', { class: 'soru-hero', 'aria-hidden': 'true' }, '📡'),
      h('h1', { class: 'title' }, "1'den 10'a"),
      h('p', { class: 'subtitle' },
        'Her turda bir ölçek çıkar. Anlatana gizli bir sayı düşer; ölçekte o sayıya uyan bir şey yazar. '
        + 'Sevgilisi sayıyı tahmin eder. Tam bilirseniz 3, bir yakın tahminde 1 puan. Puan ikinizin ortak.')),
    h('div', { class: 'card stack' },
      h('p', { class: 'soru-names' }, `Sen 💞 ${partnerName(s, c)}`),
      seg({
        label: 'Kaç tur?', keyPrefix: 'count',
        options: L.COUNTS.map((n) => ({ value: n, label: String(n) })),
        value: s.count, disabled: !canAct,
        onPick: (count) => act({ type: 'config', count }, null),
      }),
      h('button', {
        type: 'button', class: 'btn primary wide', dataset: { k: 'start' }, disabled: !canAct || undefined,
        onclick: () => act({ type: 'start' }),
      }, 'Başlayalım')));
}

function clueView(s, c, canAct) {
  const pn = partnerName(s, c);
  const benAnlatirim = L.anlatan(s) === c.mySeat;
  if (!benAnlatirim) {
    view.say(`${pn} ipucu düşünüyor.`);
    return h('section', { class: 'soru-screen' },
      ust(s), olcekKarti(s),
      h('p', { class: 'soru-status soru-wait' }, `${pn} gizli sayısına uygun bir ipucu yazıyor…`),
      bitirDugmesi());
  }
  view.say(`Gizli sayın ${s.sayi}. Ölçekte ${s.sayi} olan bir şey yaz.`);
  const gonder = () => {
    if (!taslak.trim()) { toast('Önce bir ipucu yaz.'); return; }
    act({ type: 'clue', text: taslak });
  };
  return h('section', { class: 'soru-screen' },
    ust(s),
    olcekKarti(s, { sayi: s.sayi }),
    h('p', { class: 'bo-gizli' }, 'Gizli sayın: ', h('strong', {}, String(s.sayi)), ' 🤫'),
    h('div', { class: 'card stack' },
      h('label', { class: 'soru-label', for: 'bo-ipucu' }, `Ölçekte ${s.sayi} olan bir şey yaz`),
      h('input', {
        type: 'text', class: 'input', id: 'bo-ipucu', maxlength: String(L.IPUCU_MAX), autocomplete: 'off',
        value: taslak, placeholder: 'Örn. örümcek', dataset: { k: 'ipucu' }, disabled: !canAct || undefined,
        oninput: (e) => { taslak = e.target.value; },
        onkeydown: (e) => { if (e.key === 'Enter') gonder(); },
      }),
      h('button', {
        type: 'button', class: 'btn primary wide', dataset: { k: 'clue' }, disabled: !canAct || undefined, onclick: gonder,
      }, 'İpucunu gönder')),
    bitirDugmesi());
}

function guessView(s, c, canAct) {
  const pn = partnerName(s, c);
  const benTahmin = L.anlatan(s) !== c.mySeat;
  const ipucu = h('p', { class: 'bo-ipucu' }, '💬 ', h('strong', {}, s.ipucu));
  if (!benTahmin) {
    view.say(`${pn} tahmin ediyor.`);
    return h('section', { class: 'soru-screen' },
      ust(s), olcekKarti(s, { sayi: s.sayi }), ipucu,
      h('p', { class: 'soru-status soru-wait' }, `${pn} tahmin ediyor…`),
      bitirDugmesi());
  }
  view.say(`${pn} ipucu verdi: ${s.ipucu}. Kaç?`);
  return h('section', { class: 'soru-screen' },
    ust(s), olcekKarti(s), ipucu,
    h('p', { class: 'soru-status' }, `${pn} bu ipucunu verdi. Gizli sayı kaç?`),
    h('div', { class: 'bo-tahminler', role: 'group', 'aria-label': 'Tahminin' },
      Array.from({ length: 10 }, (_, i) => h('button', {
        type: 'button', class: 'btn bo-tahmin', dataset: { k: `guess-${i + 1}` }, disabled: !canAct || undefined,
        onclick: () => act({ type: 'guess', n: i + 1 }),
      }, String(i + 1)))),
    bitirDugmesi());
}

function revealView(s, c, canAct) {
  const e = s.log.at(-1);
  const metin = e.p === L.PUAN.tam ? 'Tam isabet! +3 🎯' : e.p ? 'Çok yakın! +1 ✨' : `Olmadı: sayı ${e.sayi}, tahmin ${e.tahmin} 🙃`;
  view.say(metin);
  const son = s.round + 1 >= s.qs.length;
  return h('section', { class: 'soru-screen' },
    ust(s),
    olcekKarti(s, { sayi: e.sayi, tahmin: e.tahmin }),
    h('p', { class: 'bo-ipucu' }, '💬 ', h('strong', {}, e.ipucu)),
    h('p', { class: `soru-result ${e.p ? 'good' : 'bad'} soru-pop` }, metin),
    h('button', {
      type: 'button', class: 'btn primary wide', dataset: { k: 'next' }, disabled: !canAct || undefined,
      onclick: () => act({ type: 'next', round: s.round }),
    }, son ? 'Sonuçları gör' : 'Sonraki tur'));
}

function endView(s, c) {
  const r = L.result(s);
  view.say(`Oyun bitti. ${r.unvan}. ${r.puan} puan.`);
  return h('section', { class: 'soru-screen' },
    h('div', { class: 'soru-intro' },
      h('div', { class: 'soru-hero', 'aria-hidden': 'true' }, '📡'),
      h('h1', { class: 'title' }, r.unvan),
      h('p', { class: 'subtitle' }, `Ortak puan ${r.puan}/${r.enCok} · ${r.tam} tam isabet`)),
    h('ul', { class: 'soru-list' }, s.log.map((e) => {
      const o = L.olcekOf(e.q);
      return h('li', {},
        h('span', {}, `${o?.konu || ''}: “${e.ipucu}”`),
        h('strong', {}, `Sayı ${e.sayi} · Tahmin ${e.tahmin}${e.p ? ` · +${e.p}` : ''}`));
    })),
    endActions(() => act({ type: 'restart' }, null)));
}
