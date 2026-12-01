// Aşk Destesi: sayfa. Durum: ./logic.js (ev sahibi otoritesi, ../_soru/sync.js).
// Kalıcı kayıt: oda belgesi deste/durum = { gorulen: [id], favori: [id] }. Yalnız ev sahibi okur ve yazar.
import { sfx } from '../../js/core/sound.js';
import { toast } from '../../js/core/ui.js';
import { me } from '../../js/core/identity.js';
import { listDocs, putDoc } from '../../js/core/veri.js';
import { createSync } from '../_soru/sync.js';
import {
  boot, h, createView, partnerName, nameOf, absenceText, loadingScreen, createEnding, endActions,
} from '../_soru/view.js';
import { KATEGORILER, KARTLAR, kartById, kategoriById } from './kartlar.js';
import * as L from './logic.js';

const NS = 'deste';
const TUR = 'deste';
const BELGE = 'durum';

const view = createView(document.getElementById('app'));
view.show(loadingScreen('Bağlanıyor…'), 'boot');

const { room, roomId, hostId, isHost, solo } = await boot({ ns: NS, allowSolo: true, waitText: 'Sevgilini bekliyoruz 💌' });
const ending = createEnding();
let prev = null;

const sync = createSync({
  room, ns: NS, roomId, hostId, isHost, solo,
  reduce: L.reduce,
  initial: (players) => L.initialState({ players }),
  onChange: render,
});

// ---- Kalıcı kayıt (ev sahibi) ----

let yazilan = '';
let yazTimer = 0;
let yuklendi = false;

if (sync.ctx().isHost && roomId) {
  listDocs(roomId, TUR)
    .then((docs) => {
      const d = docs.find((x) => x.id === BELGE && !x.deleted)?.data;
      if (d) {
        yazilan = JSON.stringify({ gorulen: d.gorulen || [], favori: d.favori || [] });
        // Görülenler birleşir (yazılmamış yerel kayıt kaybolmasın); favorilerde belge esastır.
        const gorulen = [...new Set([...(d.gorulen || []), ...(sync.state?.gorulen || [])])];
        sync.dispatch({ type: 'yukle', gorulen, favori: d.favori });
      }
    })
    .catch((e) => console.warn('[deste] yükleme', e?.message || e))
    .finally(() => { yuklendi = true; kaydet(sync.state); });
}

function kaydet(s) {
  if (!yuklendi || !s || !sync.ctx().isHost || !roomId) return;
  const json = JSON.stringify({ gorulen: s.gorulen, favori: s.favori });
  if (json === yazilan) return;
  clearTimeout(yazTimer);
  yazTimer = setTimeout(() => {
    yazilan = json;
    putDoc(roomId, TUR, BELGE, JSON.parse(json), me().clientId).catch((e) => console.warn('[deste] kayıt', e?.message || e));
  }, 1200);
}

// ---- Çizim ----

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
  kaydet(s);
  prev = s;
  const canAct = c.isHost || c.partnerHere || c.solo;
  let node;
  if (s.phase === 'setup') node = setupView(s, c, canAct);
  else if (s.phase === 'kart') node = kartView(s, c, canAct);
  else node = endView(s, c);
  view.show(node, `${s.phase}:${s.seed}:${s.idx}`);
}

function effects(p, s, c) {
  if (s.phase !== 'end') ending.hide();
  if (s.phase === 'end' && (!p || p.phase !== 'end')) {
    ending.show({
      title: 'Güzel sohbetti 💌',
      lines: [`${s.bakilan} kart konuştunuz.`, s.yeniFav > 0 ? `${s.yeniFav} kart favorilere girdi ❤️` : ''].filter(Boolean),
      onAgain: () => act({ type: 'restart' }),
      log: p ? { roomId, gameId: NS, s, c, result: { kart: s.bakilan, fav: s.yeniFav } } : null,
    });
  }
  if (!p) return;
  if (s.phase === 'kart' && (p.phase !== 'kart' || p.idx !== s.idx || p.seed !== s.seed)) sfx('flip');
  if (s.phase === 'kart' && p.phase !== 'kart' && s.sifirlandi) toast('Seçtiğiniz kategorilerde bütün kartları gördünüz; deste baştan karıldı.');
}

// ---- Ekranlar ----

function kategoriSayisi(s, id) {
  const gor = new Set(s.gorulen);
  const hepsi = KARTLAR.filter((x) => x.k === id);
  return { toplam: hepsi.length, kalan: hepsi.filter((x) => !gor.has(x.id)).length };
}

function setupView(s, c, canAct) {
  view.say('Aşk Destesi. Kategorileri seçin ve başlayın.');
  const toggle = (id) => {
    const has = s.cats.includes(id);
    const cats = has ? s.cats.filter((x) => x !== id) : [...s.cats, id];
    if (!cats.length) { toast('En az bir kategori seçin.'); return; }
    act({ type: 'config', cats }, null);
  };
  return h('section', { class: 'soru-screen' },
    h('div', { class: 'soru-intro soru-in' },
      h('div', { class: 'soru-hero', 'aria-hidden': 'true' }, '💌'),
      h('h1', { class: 'title' }, 'Aşk Destesi'),
      h('p', { class: 'subtitle' },
        `${KARTLAR.length} soru kartı. Kart çevrilir, ikiniz de sesli cevaplarsınız. Beğendiğiniz kartı kalple saklayın; gördüğünüz kart bir daha gelmez.`)),
    h('div', { class: 'card stack' },
      h('span', { class: 'soru-label', id: 'ds-kat' }, 'Kategoriler (birden çok seçebilirsiniz)'),
      h('div', { class: 'ds-kategoriler', role: 'group', 'aria-labelledby': 'ds-kat' },
        KATEGORILER.map((k) => {
          const n = kategoriSayisi(s, k.id);
          return h('button', {
            type: 'button', class: 'ds-kat', 'aria-pressed': String(s.cats.includes(k.id)),
            disabled: !canAct || s.favMod || undefined, dataset: { k: `kat-${k.id}` }, onclick: () => toggle(k.id),
          },
          h('span', { class: 'ds-kat-emoji', 'aria-hidden': 'true' }, k.emoji),
          h('span', { class: 'ds-kat-ad' }, k.ad),
          h('span', { class: 'ds-kat-say' }, `${n.kalan}/${n.toplam}`));
        })),
      h('label', { class: 'ds-fav-mod' },
        h('input', {
          type: 'checkbox', checked: s.favMod || undefined, disabled: !canAct || !s.favori.length || undefined,
          dataset: { k: 'favmod' }, onchange: (e) => act({ type: 'config', favMod: e.target.checked }, null),
        }),
        ` Yalnız favoriler (${s.favori.length} ❤️)`),
      h('button', {
        type: 'button', class: 'btn primary wide', dataset: { k: 'start' }, disabled: !canAct || undefined,
        onclick: () => act({ type: 'start' }),
      }, 'Desteyi aç')));
}

function kartView(s, c, canAct) {
  const kart = L.kartOf(s);
  const kat = kategoriById(kart?.k);
  const fav = s.favori.includes(kart?.id);
  const ilk = c.solo ? nameOf(s, s.ilk, c) : s.ilk === c.mySeat ? 'Sen' : partnerName(s, c);
  view.say(`${kat?.ad || ''} kartı. ${kart?.s || ''} İlk cevap: ${ilk}.`);
  return h('section', { class: 'soru-screen' },
    h('div', { class: 'soru-top' },
      h('span', { class: 'chip' }, `${s.bakilan}. kart`),
      s.favMod ? h('span', { class: 'chip accent' }, '❤️ Favoriler') : null,
      h('span', { class: 'chip' }, `❤️ ${s.favori.length}`)),
    h('article', { class: 'card ds-kart soru-in', dataset: { kat: kart?.k || '' } },
      h('span', { class: 'ds-kart-kat' }, `${kat?.emoji || ''} ${kat?.ad || ''}`),
      h('h2', { class: 'ds-kart-soru' }, kart?.s || 'Kart bulunamadı'),
      h('p', { class: 'ds-ilk' }, `İlk cevap: ${ilk === 'Sen' ? 'sende' : ilk}`),
      h('button', {
        type: 'button', class: 'btn ghost ds-kalp', 'aria-pressed': String(fav), dataset: { k: 'fav' },
        'aria-label': fav ? 'Favorilerden çıkar' : 'Favorilere ekle', disabled: !canAct || undefined,
        onclick: () => act({ type: 'fav', id: kart.id }, fav ? 'tap' : 'pop'),
      }, fav ? '❤️' : '🤍')),
    h('button', {
      type: 'button', class: 'btn primary wide', dataset: { k: 'next' }, disabled: !canAct || undefined,
      onclick: () => act({ type: 'next', idx: s.idx }),
    }, 'İkimiz de cevapladık, sonraki kart'),
    h('button', {
      type: 'button', class: 'btn ghost small', dataset: { k: 'finish' }, disabled: !canAct || undefined,
      onclick: () => act({ type: 'finish' }, null),
    }, 'Desteyi kapat'));
}

function endView(s, c) {
  view.say(`Deste kapandı. ${s.bakilan} kart konuştunuz.`);
  const favs = s.favori.map(kartById).filter(Boolean).slice(-10).reverse();
  return h('section', { class: 'soru-screen' },
    h('div', { class: 'soru-intro' },
      h('div', { class: 'soru-hero', 'aria-hidden': 'true' }, '💌'),
      h('h1', { class: 'title' }, 'Güzel sohbetti'),
      h('p', { class: 'subtitle' }, `${s.bakilan} kart konuştunuz · ${s.favori.length} favori kart`)),
    favs.length ? h('h2', { class: 'soru-list-title' }, 'Son favorileriniz') : null,
    favs.length ? h('ul', { class: 'soru-list' }, favs.map((k) => h('li', {}, h('span', {}, `${kategoriById(k.k)?.emoji || ''} ${k.s}`)))) : null,
    endActions(() => act({ type: 'restart' }, null)));
}
