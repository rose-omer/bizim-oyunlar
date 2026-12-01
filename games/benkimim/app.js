// Ben Kimim?: sayfa. Durum: ./logic.js (ev sahibi otoritesi, ../_soru/sync.js).
// Kendi kimliğin gizli, sevgilininki ekranında. Sırayla evet/hayır sorusu sorun ya da tahmin edin.
import { sfx } from '../../js/core/sound.js';
import { toast, confirmDialog } from '../../js/core/ui.js';
import { createSync } from '../_soru/sync.js';
import {
  boot, h, createView, partnerName, absenceText, loadingScreen, createEnding, endActions,
} from '../_soru/view.js';
import { LISTELER, listeById } from './listeler.js';
import * as L from './logic.js';

const NS = 'benkimim';
const CEVAP_AD = { evet: 'Evet 👍', hayir: 'Hayır 👎', bilmiyorum: 'Bilmiyorum 🤷' };

const view = createView(document.getElementById('app'));
view.show(loadingScreen('Bağlanıyor…'), 'boot');

const { room, roomId, hostId, isHost } = await boot({ ns: NS, waitText: 'Sevgilini bekliyoruz 🕵️' });
const ending = createEnding();
let prev = null;
let soruTaslak = '';
let tahminTaslak = '';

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
  const canAct = c.isHost || c.partnerHere;
  let node;
  if (s.phase === 'setup') node = setupView(s, c, canAct);
  else if (s.phase === 'play') node = playView(s, c, canAct);
  else node = endView(s, c);
  view.show(node, `${s.phase}:${s.seed}:${s.turn}:${s.bekleyen ? 1 : 0}:${s.log.length}`);
}

function sonuc(s, c) {
  const k = L.kazanan(s);
  const pn = partnerName(s, c);
  const title = k === null ? 'Berabere! 🤝' : k === c.mySeat ? 'Kazandın! 🏆' : `${pn} kazandı! 🏆`;
  const satir = (i, ad, ek) => (s.bulundu[i] ? `${ad}: ${s.soru[i]} soruda buldu${ek}` : `${ad}: bulamadı${ek}`);
  return { title, lines: [satir(c.mySeat, 'Sen', 'n'), satir(1 - c.mySeat, pn, '')] };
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
      log: p ? { roomId, gameId: NS, s, c, result: { kazanan: k === null ? null : s.players[k]?.id || null, soru: s.soru } } : null,
    });
  }
  if (!p || s.phase !== 'play') return;
  if (s.bekleyen && !p.bekleyen && s.turn !== c.mySeat) sfx('pop');
  if (s.log.length > p.log.length) {
    const e = s.son;
    if (e?.tur === 'tahmin') sfx(e.dogru ? 'match' : 'wrong');
    else sfx('flip');
    if (e?.by === c.mySeat && e.tur !== 'pes') { soruTaslak = ''; tahminTaslak = ''; }
  }
}

// ---- Parçalar ----

function ust(s, c) {
  const pn = partnerName(s, c);
  const l = listeById(s.liste);
  return h('div', { class: 'soru-top' },
    h('span', { class: 'chip accent' }, `${l?.emoji || ''} ${l?.ad || ''}`),
    h('span', { class: 'chip' }, `Sen ${s.soru[c.mySeat]}/${L.MAX_SORU}`),
    h('span', { class: 'chip' }, `${pn} ${s.soru[1 - c.mySeat]}/${L.MAX_SORU}`));
}

function kimlikKartlari(s, c) {
  const pn = partnerName(s, c);
  const ben = c.mySeat;
  const benimki = s.bulundu[ben] || s.pes[ben] ? L.kimlikOf(s, ben) : '❓❓❓';
  return h('div', { class: 'bk-kartlar' },
    h('div', { class: 'card bk-kart' },
      h('span', { class: 'soru-face-label' }, 'Senin kimliğin'),
      h('strong', { class: 'bk-ad' }, benimki),
      s.bulundu[ben] ? h('span', { class: 'chip' }, 'Buldun ✓') : s.pes[ben] ? h('span', { class: 'chip' }, 'Pes ettin') : null),
    h('div', { class: 'card bk-kart bk-onun' },
      h('span', { class: 'soru-face-label' }, `${pn} kim? (o göremiyor 🤫)`),
      h('strong', { class: 'bk-ad' }, L.kimlikOf(s, 1 - ben)),
      s.bulundu[1 - ben] ? h('span', { class: 'chip' }, 'Buldu ✓') : s.pes[1 - ben] ? h('span', { class: 'chip' }, 'Pes etti') : null));
}

function sonOlay(s, c) {
  const e = s.son;
  if (!e) return null;
  const ben = e.by === c.mySeat;
  const kim = ben ? 'Sen' : partnerName(s, c);
  const ek = ben ? 'n' : '';
  let metin;
  if (e.tur === 'soru') metin = `${kim}: ${e.text ? `“${e.text}”` : 'sesli soru'} → ${CEVAP_AD[e.cevap]}`;
  else if (e.tur === 'tahmin') metin = `${kim} tahmin etti${ek}: “${e.text}” → ${e.dogru ? 'Doğru! 🎉' : 'Yanlış ❌'}`;
  else metin = `${kim} pes etti${ek}.`;
  return h('p', { class: `soru-result ${e.tur === 'tahmin' && e.dogru ? 'good' : ''} soru-pop`, role: 'status' }, metin);
}

function benimSorularim(s, c) {
  const liste = s.log.filter((e) => e.by === c.mySeat && e.tur !== 'pes');
  if (!liste.length) return null;
  return [
    h('h2', { class: 'soru-list-title' }, `Sorduğun sorular (${liste.length})`),
    h('ul', { class: 'soru-list' }, liste.slice().reverse().map((e) => h('li', {},
      h('span', {}, e.tur === 'tahmin' ? `Tahmin: ${e.text}` : e.text || 'Sesli soru'),
      h('strong', {}, e.tur === 'tahmin' ? (e.dogru ? 'Doğru' : 'Yanlış') : CEVAP_AD[e.cevap])))),
  ];
}

function sorarimPaneli(s, canAct) {
  const sor = () => act({ type: 'ask', text: soruTaslak });
  const tahmin = () => {
    if (!L.norm(tahminTaslak)) { toast('Önce tahminini yaz.'); return; }
    act({ type: 'guess', text: tahminTaslak });
  };
  return h('div', { class: 'card stack' },
    h('p', { class: 'soru-status' }, 'Sıra sende! Evet/hayır sorusu sor ya da tahmin et.'),
    h('label', { class: 'soru-label', for: 'bk-soru' }, 'Sorun (yaz ya da sesli sor)'),
    h('input', {
      type: 'text', class: 'input', id: 'bk-soru', maxlength: String(L.SORU_MAX), autocomplete: 'off',
      placeholder: 'Örn. Hayvan mıyım?', value: soruTaslak, dataset: { k: 'soru' }, disabled: !canAct || undefined,
      oninput: (e) => { soruTaslak = e.target.value; },
      onkeydown: (e) => { if (e.key === 'Enter') sor(); },
    }),
    h('button', {
      type: 'button', class: 'btn primary wide', dataset: { k: 'ask' }, disabled: !canAct || undefined, onclick: sor,
    }, 'Soruyu sor'),
    h('p', { class: 'muted' }, 'Sesli sorduysan kutuyu boş bırakıp düğmeye bas.'),
    h('label', { class: 'soru-label', for: 'bk-tahmin' }, 'Ya da tahmin et (bir soru sayılır)'),
    h('div', { class: 'bk-tahmin' },
      h('input', {
        type: 'text', class: 'input', id: 'bk-tahmin', maxlength: '40', autocomplete: 'off',
        placeholder: 'Ben … mıyım?', value: tahminTaslak, dataset: { k: 'tahmin' }, disabled: !canAct || undefined,
        oninput: (e) => { tahminTaslak = e.target.value; },
        onkeydown: (e) => { if (e.key === 'Enter') tahmin(); },
      }),
      h('button', { type: 'button', class: 'btn', dataset: { k: 'guess' }, disabled: !canAct || undefined, onclick: tahmin }, 'Tahmin et')));
}

function cevapPaneli(s, c, canAct) {
  const pn = partnerName(s, c);
  const q = s.bekleyen?.text;
  return h('div', { class: 'card stack bk-cevap' },
    h('p', { class: 'soru-status' }, `${pn} soruyor:`),
    h('h2', { class: 'soru-q' }, q ? `“${q}”` : '🎤 Sesli sordu'),
    h('p', { class: 'muted' }, `Onun kimliği: ${L.kimlikOf(s, 1 - c.mySeat)}`),
    h('div', { class: 'bk-cevaplar', role: 'group', 'aria-label': 'Cevabın' },
      L.CEVAPLAR.map((cv) => h('button', {
        type: 'button', class: `btn${cv === 'evet' ? ' primary' : ''}`, dataset: { k: `answer-${cv}` }, disabled: !canAct || undefined,
        onclick: () => act({ type: 'answer', cevap: cv }),
      }, CEVAP_AD[cv]))));
}

// ---- Ekranlar ----

function setupView(s, c, canAct) {
  view.say('Ben Kimim? Bir liste seçin ve başlayın.');
  return h('section', { class: 'soru-screen' },
    h('div', { class: 'soru-intro soru-in' },
      h('div', { class: 'soru-hero', 'aria-hidden': 'true' }, '🕵️'),
      h('h1', { class: 'title' }, 'Ben Kimim?'),
      h('p', { class: 'subtitle' },
        `İkinize birer gizli kimlik düşer. Kendininkini göremezsin, sevgilininkini görürsün. Sırayla evet/hayır sorusu sorun; en çok ${L.MAX_SORU} soru. Az soruda bulan kazanır.`)),
    h('div', { class: 'card stack' },
      h('p', { class: 'soru-names' }, `Sen 💞 ${partnerName(s, c)}`),
      h('span', { class: 'soru-label', id: 'bk-listeler' }, 'Liste'),
      h('div', { class: 'bk-listeler', role: 'group', 'aria-labelledby': 'bk-listeler' },
        LISTELER.map((l) => h('button', {
          type: 'button', class: 'bk-liste', 'aria-pressed': String(s.liste === l.id), dataset: { k: `liste-${l.id}` },
          disabled: !canAct || undefined, onclick: () => act({ type: 'config', liste: l.id }, null),
        }, h('span', { 'aria-hidden': 'true' }, l.emoji), h('span', {}, l.ad)))),
      h('button', {
        type: 'button', class: 'btn primary wide', dataset: { k: 'start' }, disabled: !canAct || undefined,
        onclick: () => act({ type: 'start' }),
      }, 'Başlayalım')));
}

function playView(s, c, canAct) {
  const pn = partnerName(s, c);
  const benim = s.turn === c.mySeat;
  let panel;
  if (benim && s.bekleyen) panel = h('p', { class: 'soru-status soru-wait' }, `${pn} cevaplıyor…`);
  else if (benim) panel = sorarimPaneli(s, canAct);
  else if (s.bekleyen) panel = cevapPaneli(s, c, canAct);
  else panel = h('p', { class: 'soru-status soru-wait' }, `Sıra ${pn}'de: soru düşünüyor…`);
  view.say(benim ? (s.bekleyen ? `${pn} cevaplıyor.` : 'Sıra sende.') : s.bekleyen ? `${pn} soruyor: ${s.bekleyen.text || 'sesli soru'}` : `Sıra ${pn}'de.`);

  const pesDugmesi = L.bitti(s, c.mySeat) ? null : h('button', {
    type: 'button', class: 'btn ghost small', dataset: { k: 'pes' }, disabled: !canAct || undefined,
    onclick: async () => {
      if (await confirmDialog('Pes edip kimliğini görmek istiyor musun?', { ok: 'Pes et', cancel: 'Devam' })) act({ type: 'pes' }, null);
    },
  }, 'Pes ediyorum');

  return h('section', { class: 'soru-screen' },
    ust(s, c),
    kimlikKartlari(s, c),
    sonOlay(s, c),
    panel,
    benimSorularim(s, c),
    pesDugmesi);
}

function endView(s, c) {
  const e = sonuc(s, c);
  view.say(`Oyun bitti. ${e.title}`);
  return h('section', { class: 'soru-screen' },
    h('div', { class: 'soru-intro' },
      h('div', { class: 'soru-hero', 'aria-hidden': 'true' }, '🕵️'),
      h('h1', { class: 'title' }, e.title),
      h('p', { class: 'subtitle' }, e.lines.join(' · '))),
    kimlikKartlari(s, c),
    benimSorularim(s, c),
    endActions(() => act({ type: 'restart' }, null)));
}
