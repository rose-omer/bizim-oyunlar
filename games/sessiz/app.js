// Sessiz Sinema: sayfa. Durum: ./logic.js (ev sahibi otoritesi, ../_soru/sync.js). Eğme: ./egim.js.
// Tek telefonla da oynanır. İki telefonda: "alnında" modunda kelime iki ekranda da görünür;
// "canlandır" modunda yalnız canlandıranın ekranında. Bildi/Pas düğmesine iki taraf da basabilir.
import { sfx } from '../../js/core/sound.js';
import { toast, confirmDialog } from '../../js/core/ui.js';
import { readStore, writeStore } from '../../js/core/identity.js';
import { createSync } from '../_soru/sync.js';
import {
  boot, h, createView, nameOf, absenceText, seg, loadingScreen, createEnding, endActions,
} from '../_soru/view.js';
import { PAKETLER } from './paketler.js';
import { egimDurumu, egimTakip } from './egim.js';
import * as L from './logic.js';

const NS = 'sessiz';
const TERS_KEY = 'bizim.sessiz.ters'; // bu cihazda eğme yönleri ters mi (yalnız kolaylık)

const view = createView(document.getElementById('app'));
view.show(loadingScreen('Bağlanıyor…'), 'boot');

const { room, roomId, hostId, isHost, solo } = await boot({ ns: NS, allowSolo: true, waitText: 'Sevgilini bekliyoruz 🎭' });
const ending = createEnding();
let prev = null;
let egimAcik = false;
let ters = readStore('local', TERS_KEY) === '1';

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
const ad = (s, i, c) => nameOf(s, i, c);
const benOynuyorum = (s, c) => c.solo || L.oynayan(s) === c.mySeat;
/** Kelimeyi bu ekran gösterebilir mi? */
const gorebilir = (s, c) => c.solo || s.mod === 'alin' || benOynuyorum(s, c);

function render(s, c) {
  if (!s) {
    view.show(loadingScreen('Oyun yükleniyor…'), 'load');
    return;
  }
  view.banner(absenceText(s, c));
  effects(prev, s, c);
  zamanlayici(s, c);
  prev = s;
  const canAct = c.isHost || c.partnerHere || c.solo;
  let node;
  if (s.phase === 'setup') node = setupView(s, c, canAct);
  else if (s.phase === 'hazir') node = hazirView(s, c, canAct);
  else if (s.phase === 'oyun') node = oyunView(s, c, canAct);
  else if (s.phase === 'tursonu') node = turSonuView(s, c, canAct);
  else node = endView(s, c);
  view.show(node, `${s.phase}:${s.seed}:${s.tur}:${s.di}`);
  tick();
}

function sonuc(s, c) {
  const k = L.kazanan(s);
  const title = k === null ? 'Berabere! 🤝' : !c.solo && k === c.mySeat ? 'Kazandın! 🏆' : `${ad(s, k, c)} kazandı! 🏆`;
  return { title, lines: [`${ad(s, 0, c)} ${s.puan[0]} · ${ad(s, 1, c)} ${s.puan[1]}`] };
}

function effects(p, s, c) {
  if (s.phase !== 'end') ending.hide();
  if (s.phase === 'end' && (!p || p.phase !== 'end')) {
    const e = sonuc(s, c);
    const k = L.kazanan(s);
    ending.show({
      title: e.title, lines: e.lines,
      onAgain: () => act({ type: 'restart' }),
      log: p ? { roomId, gameId: NS, s, c, tam: s.log.length === s.turSayisi, result: { kazanan: k === null ? null : s.players[k]?.id || null, puan: s.puan } } : null,
    });
  }
  if (!p) return;
  if (s.phase === 'oyun' && p.phase === 'oyun' && s.di > p.di) sfx(s.sonuc.at(-1)?.bildi ? 'match' : 'wrong');
  if (s.phase === 'oyun' && p.phase !== 'oyun') sfx('flip');
  if (s.phase === 'tursonu' && p.phase === 'oyun') sfx('win');
  if (s.phase !== 'oyun') egimKapat();
}

// ---- Süre (ev sahibi) ve geri sayım (iki taraf) ----

let sureTimer = 0;
let sureKey = '';

function zamanlayici(s, c) {
  if (!c.isHost) return;
  const key = s.phase === 'oyun' ? `${s.tur}:${s.deadline}` : '';
  if (key === sureKey) return;
  sureKey = key;
  clearTimeout(sureTimer);
  if (!key) return;
  const tur = s.tur;
  sureTimer = setTimeout(() => sync.dispatch({ type: 'timeout', tur }), Math.max(0, s.deadline - Date.now()) + 60);
}

let sonSn = -1;
function tick() {
  const s = sync.state;
  const c = sync.ctx();
  const el = document.querySelector('[data-sure]');
  if (!s || s.phase !== 'oyun' || !el) { sonSn = -1; return; }
  const kalan = Math.max(0, s.deadline + c.offset - Date.now());
  const sn = Math.ceil(kalan / 1000);
  el.textContent = String(sn);
  el.dataset.az = String(sn <= 5);
  if (sn !== sonSn && sn > 0 && sn <= 5) sfx('tick');
  sonSn = sn;
}
setInterval(tick, 200);

// ---- Eğme ----

let besle = null;
function egimDinle(e) {
  const s = sync.state;
  if (!besle || !s || s.phase !== 'oyun') return;
  const aci = globalThis.screen?.orientation?.angle ?? globalThis.orientation ?? 0;
  const cevap = besle(egimDurumu({ beta: e.beta, gamma: e.gamma }, aci));
  if (cevap) cevapVer(s, cevap === 'bildi');
}

async function egimAc() {
  const D = globalThis.DeviceOrientationEvent;
  if (!D) { toast('Bu cihazda eğme sensörü yok; düğmeleri kullan.'); return false; }
  try {
    if (typeof D.requestPermission === 'function' && (await D.requestPermission()) !== 'granted') {
      toast('Eğme izni verilmedi; düğmeleri kullan.');
      return false;
    }
  } catch {
    toast('Eğme izni alınamadı; düğmeleri kullan.');
    return false;
  }
  besle = egimTakip({ ters });
  globalThis.addEventListener('deviceorientation', egimDinle);
  return true;
}

function egimKapat() {
  if (!besle) return;
  besle = null;
  globalThis.removeEventListener('deviceorientation', egimDinle);
}

function cevapVer(s, bildi) {
  act({ type: 'cevap', bildi, i: s.di }, null);
  try { globalThis.navigator?.vibrate?.(bildi ? 60 : [30, 40, 30]); } catch { /* titreşim yok */ }
}

// ---- Ekranlar ----

function setupView(s, c, canAct) {
  view.say('Sessiz Sinema. Modu ve paketleri seçin.');
  const toggle = (id) => {
    const has = s.paketler.includes(id);
    const paketler = has ? s.paketler.filter((x) => x !== id) : [...s.paketler, id];
    if (!paketler.length) { toast('En az bir paket seçin.'); return; }
    act({ type: 'config', paketler }, null);
  };
  return h('section', { class: 'soru-screen' },
    h('div', { class: 'soru-intro soru-in' },
      h('div', { class: 'soru-hero', 'aria-hidden': 'true' }, '🎭'),
      h('h1', { class: 'title' }, 'Sessiz Sinema'),
      h('p', { class: 'subtitle' },
        s.mod === 'alin'
          ? 'Telefon oynayanın alnında, kelime sevgiline dönük. Sevgilin anlatır, sen bulursun. Öne eğ: bildim; geri eğ: pas.'
          : 'Kelime yalnız oynayanın ekranında. Konuşmadan canlandır; sevgilin bulursa "Bildi"ye bas.')),
    h('div', { class: 'card stack' },
      seg({
        label: 'Mod', keyPrefix: 'mod', value: s.mod, disabled: !canAct,
        options: [{ value: 'alin', label: '📱 Alnında' }, { value: 'canlandir', label: '🎭 Canlandır' }],
        onPick: (mod) => act({ type: 'config', mod }, null),
      }),
      seg({
        label: 'Süre (saniye)', keyPrefix: 'sure', value: s.sure, disabled: !canAct,
        options: L.SURELER.map((n) => ({ value: n, label: String(n) })),
        onPick: (sure) => act({ type: 'config', sure }, null),
      }),
      seg({
        label: 'Tur sayısı (sırayla)', keyPrefix: 'tur', value: s.turSayisi, disabled: !canAct,
        options: L.TURLAR.map((n) => ({ value: n, label: String(n) })),
        onPick: (tur) => act({ type: 'config', tur }, null),
      }),
      h('span', { class: 'soru-label', id: 'ss-paket' }, 'Paketler'),
      h('div', { class: 'ss-paketler', role: 'group', 'aria-labelledby': 'ss-paket' },
        PAKETLER.map((p) => h('button', {
          type: 'button', class: 'ss-paket', 'aria-pressed': String(s.paketler.includes(p.id)),
          disabled: !canAct || undefined, dataset: { k: `paket-${p.id}` }, onclick: () => toggle(p.id),
        }, h('span', { 'aria-hidden': 'true' }, p.emoji), h('span', {}, p.ad)))),
      h('button', {
        type: 'button', class: 'btn primary wide', dataset: { k: 'start' }, disabled: !canAct || undefined,
        onclick: () => act({ type: 'start' }),
      }, 'Başlayalım')));
}

function hazirView(s, c, canAct) {
  const o = L.oynayan(s);
  const kim = ad(s, o, c);
  const ben = !c.solo && o === c.mySeat;
  let metin;
  if (s.mod === 'alin') {
    metin = ben || c.solo
      ? `${c.solo ? kim : 'Sen'}: telefonu yatay tutup alnına koy, ekran sevgiline baksın. Sevgilin anlatsın, sen bul!`
      : `${kim} telefonu alnına koyacak. Kelimeyi sen anlat (kelimenin kendisini söyleme!).`;
  } else {
    metin = ben || c.solo
      ? `${c.solo ? kim : 'Sen'} canlandıracaksın. Kelimeyi yalnız sen göreceksin; konuşmak yok!`
      : `${kim} canlandıracak. Sen tahmin et ve sesli söyle!`;
  }
  view.say(`Tur ${s.tur + 1}. ${metin}`);
  const egimSecenegi = s.mod === 'alin' && (ben || c.solo)
    ? h('label', { class: 'ss-egim' },
      h('input', {
        type: 'checkbox', checked: egimAcik || undefined, dataset: { k: 'egim' },
        onchange: (e) => { egimAcik = e.target.checked; },
      }),
      ' Telefonu eğerek cevapla (öne: bildim, geri: pas)')
    : null;
  return h('section', { class: 'soru-screen' },
    h('div', { class: 'soru-top' },
      h('span', { class: 'chip' }, `Tur ${s.tur + 1}/${s.turSayisi}`),
      h('span', { class: 'chip accent' }, `${ad(s, 0, c)} ${s.puan[0]} · ${ad(s, 1, c)} ${s.puan[1]}`)),
    h('div', { class: 'soru-intro' },
      h('div', { class: 'soru-hero', 'aria-hidden': 'true' }, s.mod === 'alin' ? '📱' : '🎭'),
      h('h1', { class: 'title' }, `Sıra: ${kim}`),
      h('p', { class: 'subtitle' }, metin)),
    egimSecenegi,
    h('button', {
      type: 'button', class: 'btn primary wide', dataset: { k: 'basla' }, disabled: !canAct || undefined,
      onclick: async () => {
        if (egimSecenegi && egimAcik && !(await egimAc())) egimAcik = false;
        act({ type: 'basla' }, 'pop');
      },
    }, `Başla (${s.sure} sn)`));
}

function oyunView(s, c, canAct) {
  const gor = gorebilir(s, c);
  const kelime = L.kelimeOf(s);
  const bilinen = s.sonuc.filter((x) => x.bildi).length;
  view.say(gor ? kelime : `${ad(s, L.oynayan(s), c)} canlandırıyor. Tahmin et!`);
  const dugmeler = h('div', { class: 'ss-dugmeler' },
    h('button', {
      type: 'button', class: 'btn ss-pas', dataset: { k: 'pas' }, disabled: !canAct || undefined,
      onclick: () => cevapVer(s, false),
    }, 'Pas ✗'),
    h('button', {
      type: 'button', class: 'btn primary ss-bildi', dataset: { k: 'bildi' }, disabled: !canAct || undefined,
      onclick: () => cevapVer(s, true),
    }, 'Bildi ✓'));
  return h('section', { class: 'soru-screen ss-oyun' },
    h('div', { class: 'ss-ust' },
      h('span', { class: 'ss-sure', role: 'timer', 'aria-label': 'Kalan saniye', dataset: { sure: '' } }, String(s.sure)),
      h('span', { class: 'chip accent' }, `✓ ${bilinen}`)),
    h('div', { class: `card ss-kelime-kart${s.mod === 'alin' ? ' ss-alin' : ''}` },
      gor ? h('p', { class: 'ss-kelime', 'aria-live': 'polite' }, kelime) : h('p', { class: 'ss-gizli' }, '🤫 Kelime onda. Tahmin et, sesli söyle!')),
    dugmeler,
    besle ? h('button', {
      type: 'button', class: 'btn ghost small', dataset: { k: 'ters' },
      onclick: () => {
        ters = !ters;
        writeStore('local', TERS_KEY, ters ? '1' : null);
        besle = egimTakip({ ters });
        toast(ters ? 'Eğme yönleri ters çevrildi.' : 'Eğme yönleri normal.');
      },
    }, 'Eğme yönleri ters mi? Çevir') : null,
    h('button', {
      type: 'button', class: 'btn ghost small', dataset: { k: 'finish' },
      onclick: async () => {
        if (await confirmDialog('Oyunu burada bitirelim mi?', { ok: 'Bitir', cancel: 'Devam' })) act({ type: 'finish' }, null);
      },
    }, 'Oyunu bitir'));
}

function turSonuView(s, c, canAct) {
  const e = s.log.at(-1);
  const kim = ad(s, e.oynayan, c);
  view.say(`Süre bitti. ${kim} ${e.bilinen} kelime buldu.`);
  return h('section', { class: 'soru-screen' },
    h('div', { class: 'soru-intro' },
      h('div', { class: 'soru-hero', 'aria-hidden': 'true' }, '⏰'),
      h('h1', { class: 'title' }, `${kim}: ${e.bilinen} kelime!`),
      h('p', { class: 'subtitle' }, `${ad(s, 0, c)} ${s.puan[0]} · ${ad(s, 1, c)} ${s.puan[1]}`)),
    e.sonuc.length ? h('ul', { class: 'soru-list' }, e.sonuc.map((x) => h('li', {},
      h('span', {}, x.kelime), h('strong', { class: x.bildi ? 'ss-iyi' : 'ss-kotu' }, x.bildi ? '✓' : '✗')))) : null,
    h('button', {
      type: 'button', class: 'btn primary wide', dataset: { k: 'next' }, disabled: !canAct || undefined,
      onclick: () => act({ type: 'next', tur: s.tur }),
    }, s.tur + 1 >= s.turSayisi ? 'Sonuçları gör' : 'Sonraki tur'));
}

function endView(s, c) {
  const e = sonuc(s, c);
  view.say(`Oyun bitti. ${e.title}`);
  return h('section', { class: 'soru-screen' },
    h('div', { class: 'soru-intro' },
      h('div', { class: 'soru-hero', 'aria-hidden': 'true' }, '🎭'),
      h('h1', { class: 'title' }, e.title),
      h('p', { class: 'subtitle' }, e.lines[0])),
    h('ul', { class: 'soru-list' }, s.log.map((x, i) => h('li', {},
      h('span', {}, `${i + 1}. tur · ${ad(s, x.oynayan, c)}`), h('strong', {}, `${x.bilinen} kelime`)))),
    endActions(() => act({ type: 'restart' }, null)));
}

// Sayfa gizlenince eğme dinleyicisi kapanır (pil); geri gelince yeniden seçilir.
document.addEventListener('visibilitychange', () => { if (document.hidden) egimKapat(); yeniden(); });
