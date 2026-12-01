// 20$ Challenge: sayfa. Durum: ./logic.js (ev sahibi otoritesi, ../_soru/sync.js). Hakem: ./hakem.js.
// Akış: kurulum (tema) → açık artırma (10 eşya) → hakem ya da oy → bitiş.
import { sfx } from '../../js/core/sound.js';
import { toast } from '../../js/core/ui.js';
import { createSync } from '../_soru/sync.js';
import {
  boot, h, createView, nameOf, absenceText, loadingScreen, createEnding, endActions,
} from '../_soru/view.js';
import { TEMALAR } from './temalar.js';
import * as L from './logic.js';
import * as AI from './hakem.js';

const NS = 'yirmi';
const ARTIS = [1, 2, 5];

const view = createView(document.getElementById('app'));
view.show(loadingScreen('Bağlanıyor…'), 'boot');

const { room, roomId, hostId, isHost, solo } = await boot({ ns: NS, allowSolo: true, waitText: 'Sevgilini bekliyoruz 💸' });
const ending = createEnding();
let prev = null;
let girilenAnahtar = ''; // yeniden çizimde yazılan kaybolmasın (yalnız bellek)
let konu = '';
let mesgul = false; // yapay zekâ isteği sürüyor
// Fotoğraf atıfları (Openverse: CC0, kamu malı, CC BY). Yüklenemezse atıf satırı çıkmaz.
const LISANS = { cc0: 'CC0', pdm: 'Kamu malı', by: 'CC BY' };
let kaynak = {};
fetch('resim/kaynak.json').then((r) => r.json()).then((j) => { kaynak = j || {}; if (sync.state) yeniden(); }).catch(() => {});

const sync = createSync({
  room, ns: NS, roomId, hostId, isHost, solo,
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
const takimAdi = (s, i, c) => (nameOf(s, i, c) === 'Sen' ? 'Senin takımın' : `${nameOf(s, i, c)} takımı`);

function render(s, c) {
  if (!s) {
    view.show(loadingScreen('Oyun yükleniyor…'), 'load');
    return;
  }
  view.banner(absenceText(s, c));
  effects(prev, s, c);
  prev = s;
  const key = `${s.phase}:${s.seed}:${s.round}`;
  const canAct = c.isHost || c.partnerHere || c.solo;
  let node;
  if (s.phase === 'setup') node = setupView(s, c, canAct);
  else if (s.phase === 'bid') node = bidView(s, c, canAct);
  else if (s.phase === 'sold') node = soldView(s, c, canAct);
  else if (s.phase === 'judge') node = judgeView(s, c, canAct);
  else node = endView(s, c);
  view.show(node, key);
}

function effects(p, s, c) {
  if (s.phase !== 'end') ending.hide();
  if (s.phase === 'end' && (!p || p.phase !== 'end')) {
    const e = bitis(s, c);
    ending.show({
      title: e.title,
      lines: e.lines,
      onAgain: () => act({ type: 'restart' }),
      log: p ? { roomId, gameId: NS, s, c, result: { kazanan: s.karar?.kazanan ?? null, kaynak: s.karar?.kaynak } } : null,
    });
  }
  if (!p) return;
  if (s.phase === 'sold' && p.phase !== 'sold') sfx('pop');
  if (s.phase === 'bid' && p.phase === 'bid' && s.bid.amount > p.bid.amount) sfx('flip');
}

// ---- Parçalar ----

function anahtarKarti() {
  if (AI.anahtarVar()) {
    return h('div', { class: 'card stack yr-key' },
      h('p', { class: 'yr-key-ok' }, '🔑 Yapay zekâ anahtarı bu sekmede hazır.'),
      h('button', {
        type: 'button', class: 'btn small', dataset: { k: 'key-del' },
        onclick: () => { AI.anahtarSil(); toast('Anahtar silindi.'); yeniden(); },
      }, 'Anahtarı sil'));
  }
  const input = h('input', {
    type: 'password', class: 'input', id: 'yr-key', autocomplete: 'off', spellcheck: 'false',
    placeholder: 'sk-ant-…', value: girilenAnahtar, dataset: { k: 'key-in' },
    oninput: (e) => { girilenAnahtar = e.target.value; },
  });
  return h('div', { class: 'card stack yr-key' },
    h('label', { class: 'soru-label', for: 'yr-key' }, '🔑 Yapay zekâ anahtarı (isteğe bağlı)'),
    input,
    h('p', { class: 'yr-note' }, 'Anahtar yalnız bu telefonda, sayfa açıkken durur. Hiçbir yere kaydedilmez, sevgiline de gitmez. Sayfa kapanınca silinir.'),
    h('button', {
      type: 'button', class: 'btn small', dataset: { k: 'key-save' },
      onclick: () => {
        if (!AI.anahtarKoy(girilenAnahtar)) { toast('Önce anahtarı yaz.'); return; }
        girilenAnahtar = '';
        toast('Anahtar hazır 🔑');
        yeniden();
      },
    }, 'Bu oturumda kullan'));
}

function temaUretKarti(canAct) {
  if (!AI.anahtarVar()) return null;
  return h('div', { class: 'card stack' },
    h('label', { class: 'soru-label', for: 'yr-konu' }, '✨ Yapay zekâ teması'),
    h('input', {
      type: 'text', class: 'input', id: 'yr-konu', maxlength: '60', value: konu,
      placeholder: 'Örn. ilk evimiz, uzay yolculuğu', dataset: { k: 'konu' },
      oninput: (e) => { konu = e.target.value; },
    }),
    h('button', {
      type: 'button', class: 'btn', dataset: { k: 'uret' }, disabled: mesgul || !canAct || undefined,
      onclick: async () => {
        if (!konu.trim()) { toast('Bir konu yaz.'); return; }
        mesgul = true;
        yeniden();
        try {
          const ozel = L.temizOzel(await AI.temaUret(konu));
          if (!ozel) throw new AI.HakemHatasi('Tema eksik geldi. Yeniden dene.');
          act({ type: 'ozelTema', ozel }, 'pop');
        } catch (e) {
          toast(e instanceof AI.HakemHatasi ? e.message : 'Tema üretilemedi.');
        } finally {
          mesgul = false;
          yeniden();
        }
      },
    }, mesgul ? 'Üretiliyor…' : 'Tema üret'));
}

function temaDugmesi(s, t, canAct) {
  return h('button', {
    type: 'button', class: 'yr-tema', 'aria-pressed': String(s.tema === t.id),
    disabled: !canAct || undefined, dataset: { k: `tema-${t.id}` },
    onclick: () => act({ type: 'config', tema: t.id }, null),
  },
  h('span', { class: 'yr-tema-emoji', 'aria-hidden': 'true' }, t.emoji),
  h('span', { class: 'yr-tema-ad' }, t.ad));
}

function takimListesi(s, c, i) {
  const list = L.takim(s, i);
  return h('div', { class: 'card yr-takim' },
    h('h2', { class: 'yr-takim-ad' }, takimAdi(s, i, c), h('span', { class: 'chip' }, `${s.money[i]}$ kaldı`)),
    list.length
      ? h('ul', { class: 'yr-esyalar' }, list.map((x) => h('li', {},
        x.r ? h('img', { class: 'yr-kucuk', src: x.r, alt: '', width: '48', height: '32', loading: 'lazy', onerror: (e) => e.target.remove() }) : null,
        h('span', {}, `${x.e} ${x.ad}`), h('strong', {}, x.fiyat ? `${x.fiyat}$` : 'bedava'))))
      : h('p', { class: 'yr-note' }, 'Henüz eşya yok.'));
}

function ust(s, c) {
  const t = L.temaOf(s);
  return h('div', { class: 'soru-top' },
    h('span', { class: 'chip' }, `Eşya ${Math.min(s.round + 1, L.ESYA)}/${L.ESYA}`),
    h('span', { class: 'chip accent' }, `${t.emoji} ${t.ad}`),
    h('span', { class: 'chip' }, `💵 ${nameOf(s, c.mySeat, c)} ${s.money[c.mySeat]}$ · ${nameOf(s, 1 - c.mySeat, c)} ${s.money[1 - c.mySeat]}$`));
}

function esyaKarti(s) {
  const x = s.items[s.round];
  const emoji = h('div', { class: 'yr-esya-emoji', 'aria-hidden': 'true', hidden: !!x?.r }, x?.e || '🎁');
  const foto = x?.r ? h('img', {
    class: 'yr-foto', src: x.r, alt: '', width: '480', height: '320', decoding: 'async',
    onerror: (e) => { e.target.remove(); emoji.hidden = false; },
  }) : null;
  const k = x?.r ? kaynak[x.r.replace(/^resim\/|\.webp$/g, '')] : null;
  const kredi = k ? h('p', { class: 'yr-kredi' }, '📷 ',
    h('a', { href: k.sayfa, target: '_blank', rel: 'noopener noreferrer' }, k.yazar || 'Fotoğraf'),
    ` · ${LISANS[k.lisans] || k.lisans}`) : null;
  return h('div', { class: 'card yr-esya soru-in' },
    foto, kredi, emoji,
    h('h2', { class: 'soru-q' }, x?.e && x?.r ? `${x.e} ${x.ad}` : x?.ad || ''));
}

// ---- Ekranlar ----

function setupView(s, c, canAct) {
  view.say('20 dolar challenge. Bir tema seçin, sonra başlayın.');
  const ozel = s.ozel ? { id: L.OZEL, ad: s.ozel.ad, emoji: s.ozel.emoji } : null;
  return h('section', { class: 'soru-screen' },
    h('div', { class: 'soru-intro soru-in' },
      h('div', { class: 'soru-hero', 'aria-hidden': 'true' }, '💸'),
      h('h1', { class: 'title' }, '20$ Challenge'),
      h('p', { class: 'subtitle' }, `İkiniz de 20$ ile başlarsınız. ${L.ESYA} eşya sırayla açık artırmaya çıkar; teklifi artırın ya da pas deyin. Herkes ${L.TAKIM} eşyalık takım kurar. En iyi takımı hakem seçer.`)),
    h('div', { class: 'card stack' },
      h('span', { class: 'soru-label', id: 'yr-temalar' }, 'Tema'),
      h('div', { class: 'yr-temalar', role: 'group', 'aria-labelledby': 'yr-temalar' },
        ozel ? temaDugmesi(s, ozel, canAct) : null,
        TEMALAR.map((t) => temaDugmesi(s, t, canAct))),
      h('button', {
        type: 'button', class: 'btn primary wide', dataset: { k: 'start' }, disabled: !canAct || undefined,
        onclick: () => act({ type: 'start' }),
      }, 'Başlayalım')),
    temaUretKarti(canAct),
    anahtarKarti());
}

function bidView(s, c, canAct) {
  const b = s.bid;
  const sira = b.turn;
  const benim = c.solo || sira === c.mySeat;
  const by = c.solo ? sira : c.mySeat;
  const teklif = b.by === null ? 'Henüz teklif yok' : `En yüksek teklif: ${b.amount}$ (${nameOf(s, b.by, c)})`;
  const kim = c.solo ? `Sıra: ${nameOf(s, sira, c)}` : benim ? 'Sıra sende!' : `${nameOf(s, sira, c)} düşünüyor…`;
  view.say(`${s.items[s.round]?.ad}. ${teklif}. ${kim}`);

  const para = s.money[by];
  const secenek = [...new Set([...ARTIS.map((n) => b.amount + n).filter((n) => n <= para), para])]
    .filter((n) => n > b.amount).sort((x, y) => x - y);
  const dugmeler = benim && canAct
    ? h('div', { class: 'yr-teklifler', role: 'group', 'aria-label': 'Teklifin' },
      secenek.map((n) => h('button', {
        type: 'button', class: 'btn', dataset: { k: `raise-${n}` },
        onclick: () => act({ type: 'raise', by, amount: n }),
      }, n === para && n - b.amount > 5 ? `Hepsi ${n}$` : `${n}$`)),
      h('button', {
        type: 'button', class: 'btn ghost', dataset: { k: 'pass' },
        onclick: () => act({ type: 'pass', by }),
      }, b.by === null ? 'Pas' : `Pas (${nameOf(s, b.by, c)} alsın)`))
    : null;

  return h('section', { class: 'soru-screen' },
    ust(s, c),
    esyaKarti(s),
    h('p', { class: 'yr-teklif', role: 'status' }, teklif),
    h('p', { class: `soru-status${benim ? '' : ' soru-wait'}` }, kim),
    dugmeler,
    h('div', { class: 'yr-takimlar' }, takimListesi(s, c, c.mySeat), takimListesi(s, c, 1 - c.mySeat)));
}

function soldView(s, c, canAct) {
  const l = s.last;
  const x = s.items[l.i];
  const kim = nameOf(s, l.to, c);
  const metin = `${kim === 'Sen' ? 'Sen aldın' : `${kim} aldı`}: ${x.e} ${x.ad} · ${l.fiyat ? `${l.fiyat}$` : 'bedava'}`;
  view.say(metin);
  const son = s.round + 1 >= L.ESYA;
  return h('section', { class: 'soru-screen' },
    ust(s, c),
    esyaKarti(s),
    h('p', { class: 'soru-result good soru-pop' }, metin),
    h('button', {
      type: 'button', class: 'btn primary wide', dataset: { k: 'next' }, disabled: !canAct || undefined,
      onclick: () => act({ type: 'next', round: s.round }),
    }, son ? 'Takımları karşılaştır' : 'Sonraki eşya'),
    h('div', { class: 'yr-takimlar' }, takimListesi(s, c, c.mySeat), takimListesi(s, c, 1 - c.mySeat)));
}

async function hakemeSor(s, c) {
  mesgul = true;
  yeniden();
  try {
    const takimlar = [0, 1].map((i) => ({ ad: s.players[i]?.name || `${i + 1}. oyuncu`, esyalar: L.takim(s, i) }));
    const r = await AI.hakemKarari(L.temaOf(s).ad, takimlar);
    act({ type: 'karar', ...r }, 'pop');
  } catch (e) {
    toast(e instanceof AI.HakemHatasi ? e.message : 'Hakem karar veremedi.');
  } finally {
    mesgul = false;
    yeniden();
  }
}

function judgeView(s, c, canAct) {
  view.say('Takımlar hazır. Hakeme sorun ya da oylayın.');
  const benimOy = s.votes[c.mySeat];
  const oyDugmesi = (i) => h('button', {
    type: 'button', class: 'btn', 'aria-pressed': String(benimOy === i),
    disabled: !canAct || (!c.solo && benimOy !== null) || undefined, dataset: { k: `vote-${i}` },
    onclick: () => {
      if (c.solo) {
        act({ type: 'vote', by: 0, secim: i });
        act({ type: 'vote', by: 1, secim: i }, null);
      } else act({ type: 'vote', secim: i });
    },
  }, takimAdi(s, i, c));
  const oyDurum = c.solo ? null
    : benimOy !== null ? h('p', { class: 'soru-status soru-wait' }, `${nameOf(s, 1 - c.mySeat, c)} oyunu bekliyoruz…`) : null;

  return h('section', { class: 'soru-screen' },
    h('div', { class: 'soru-intro' },
      h('div', { class: 'soru-hero', 'aria-hidden': 'true' }, '⚖️'),
      h('h1', { class: 'title' }, 'Takımlar hazır!'),
      h('p', { class: 'subtitle' }, `${L.temaOf(s).emoji} ${L.temaOf(s).ad}: hangisi daha iyi?`)),
    h('div', { class: 'yr-takimlar' }, takimListesi(s, c, c.mySeat), takimListesi(s, c, 1 - c.mySeat)),
    AI.anahtarVar()
      ? h('button', {
        type: 'button', class: 'btn primary wide', dataset: { k: 'hakem' }, disabled: mesgul || !canAct || undefined,
        onclick: () => hakemeSor(s, c),
      }, mesgul ? 'Hakem düşünüyor…' : '🤖 Yapay zekâ hakemine sor')
      : anahtarKarti(),
    h('div', { class: 'card stack' },
      h('span', { class: 'soru-label' }, c.solo ? 'Ya da kazananı siz seçin:' : 'Ya da oylayın (aynı takımı seçerseniz o kazanır):'),
      h('div', { class: 'yr-oylar', role: 'group' }, oyDugmesi(c.mySeat), oyDugmesi(1 - c.mySeat)),
      oyDurum));
}

function bitis(s, c) {
  const k = s.karar || {};
  const title = k.kazanan == null ? 'Berabere! 🤝'
    : nameOf(s, k.kazanan, c) === 'Sen' ? 'Kazandın! 🏆' : `${nameOf(s, k.kazanan, c)} kazandı! 🏆`;
  const lines = [];
  if (k.ozet) lines.push(k.ozet);
  if (k.puan) lines.push(`Puanlar: ${nameOf(s, c.mySeat, c)} ${k.puan[c.mySeat]}/10 · ${nameOf(s, 1 - c.mySeat, c)} ${k.puan[1 - c.mySeat]}/10`);
  if (k.kaynak === 'oy' && k.kazanan == null) lines.push('Oylar ayrıldı.');
  return { title, lines };
}

function endView(s, c) {
  const e = bitis(s, c);
  const k = s.karar || {};
  view.say(`Oyun bitti. ${e.title}`);
  const yorumKarti = (i) => h('div', { class: 'card yr-yorum' },
    h('h2', { class: 'yr-takim-ad' }, takimAdi(s, i, c), k.puan ? h('span', { class: 'chip accent' }, `${k.puan[i]}/10`) : null),
    k.yorum?.[i] ? h('p', {}, k.yorum[i]) : null);
  return h('section', { class: 'soru-screen' },
    h('div', { class: 'soru-intro' },
      h('div', { class: 'soru-hero', 'aria-hidden': 'true' }, k.kaynak === 'ai' ? '🤖' : '💸'),
      h('h1', { class: 'title' }, e.title),
      e.lines[0] ? h('p', { class: 'subtitle' }, e.lines[0]) : null),
    k.kaynak === 'ai' ? h('div', { class: 'yr-takimlar' }, yorumKarti(c.mySeat), yorumKarti(1 - c.mySeat)) : null,
    h('div', { class: 'yr-takimlar' }, takimListesi(s, c, c.mySeat), takimListesi(s, c, 1 - c.mySeat)),
    endActions(() => act({ type: 'restart' }, null)));
}
