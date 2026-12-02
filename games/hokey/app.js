// Masa Hokeyi: iki telefon, canlı. Fizik ./logic.js.
// Koltuk: küçük clientId 0 (kalesi altta), büyük 1. Herkes kendi kalesini altta görür (koltuk 1 ekranı çevirir).
// Yetki yarıya göre: pul kimin yarısındaysa o telefon hesaplar; vuruşta, yarı geçişinde ve arada bir gönderir.
// Oda sınırı saniyede 10 mesaj; az mesaj için yalnız olaylar gider: vuruş, yarı geçişi, gol, tokmak (~3/sn), seyrek pul düzeltmesi.
// Mesajlar (t): el {x,y} · pul {x,y,vx,vy,skor,mac} · pulsor · gol {skor,yiyen,mac} · basla {mac} · yeniden · merhaba · durum {mac,skor,pul}
import { sfx } from '../../js/core/sound.js';
import { celebrate } from '../../js/core/ui.js';
import { logGame } from '../../js/core/db.js';
import { oyunOdulu } from '../../js/core/oyun-odul.js';
import { boot, h, goLobby, loadingScreen } from '../_soru/view.js';
import * as F from './logic.js';

const NS = 'hokey';
const EL_MS = 330; // rakibin tokmağı yalnız görüntü: saniyede ~3 yeter, arası yumuşak kayar
const PUL_MS = 1000; // pul giderken düzeltme aralığı (fizik iki telefonda aynı)
const BOS_MS = 4000; // pul dururken düzeltme aralığı
const SOR_MS = 5000; // pul karşı yarıda ve bu kadar süre haber yoksa durum iste
const GOL_BEKLE = 1300;

const app = document.getElementById('app');
app.replaceChildren(loadingScreen('Bağlanıyor…'));
const { room, roomId } = await boot({ ns: NS, waitText: 'Sevgilini bekliyoruz 🏒' });

const benId = room.me.clientId;
const partner = () => room.partner();
const koltuk = () => (benId < (partner()?.clientId || '~') ? 0 : 1);
let seat = koltuk();

// ---- Durum ----
let mac = null; // maç kimliği (koltuk 0 üretir)
let skor = [0, 0];
let pul = F.servis(0);
let bekleme = 0; // gol sonrası duraklama bitişi (ms)
let golYazisiBitis = 0; // "GOL!" yazısı bu andan sonra kalkar
let bitti = null;
let tokmak = { ...F.tokmakSinirla(seat, F.W / 2, seat === 0 ? F.H * 0.9 : F.H * 0.1), vx: 0, vy: 0 };
let hedef = { x: tokmak.x, y: tokmak.y };
let rakip = F.tokmakSinirla(1 - seat, F.W / 2, seat === 0 ? F.H * 0.1 : F.H * 0.9);
let rakipHedef = { ...rakip };
let sonEl = 0;
let sonPul = 0;
let sonVurus = -1e9;
let sonPulAlindi = 0;
let sonSor = 0;
let kaledeBekliyor = 0; // pul rakibin kalesinde, gol kararı bekleniyor (ms)
let gonderilenEl = null;
let kapat = null;
let parterBurada = !!partner();

// ---- Görünüm ----
const skorUst = h('span', { class: 'hk-skor', 'aria-label': 'Rakibin skoru' }, '0');
const skorAlt = h('span', { class: 'hk-skor', 'aria-label': 'Senin skorun' }, '0');
const durum = h('p', { class: 'hk-durum', role: 'status' });
const canvas = h('canvas', { class: 'hk-masa', 'aria-label': 'Masa hokeyi masası. Parmağınla tokmağını sürükle.' });
const sahne = h('div', { class: 'hk-sahne' },
  h('div', { class: 'hk-kutu' }, canvas, h('div', { class: 'hk-skorlar', 'aria-live': 'polite' }, skorUst, skorAlt), durum));
app.replaceChildren(sahne);
const ctx = canvas.getContext('2d');
let doku = null; // ahşap masa (önceden çizilir)
let olcek = 1;

function boyutla() {
  const kutu = sahne.getBoundingClientRect();
  const ust = kutu.top + window.scrollY;
  const yer = Math.max(320, window.innerHeight - ust - 12);
  const oran = (F.H + 0.16) / (F.W + 0.16); // kenar çıtalarıyla boy/en
  const cw = Math.round(Math.min(kutu.width, yer / oran));
  if (cw < 50) return; // düzen henüz hazır değil
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.style.width = `${cw}px`;
  canvas.style.height = `${Math.round(cw * oran)}px`;
  canvas.width = Math.round(cw * dpr);
  canvas.height = Math.round(cw * dpr * oran);
  olcek = canvas.width / (F.W + 0.16);
  doku = masaCiz(canvas.width, canvas.height);
}

// Ahşap masa: kenar çıtaları, damarlı tabla, orta çizgi, kale aralıkları.
function masaCiz(w, hgt) {
  const c = document.createElement('canvas');
  c.width = w; c.height = hgt;
  const g = c.getContext('2d');
  const s = olcek;
  const kenar = 0.08 * s;
  // Çerçeve.
  g.fillStyle = '#6e4424';
  g.fillRect(0, 0, w, hgt);
  // Tabla.
  const gr = g.createLinearGradient(0, 0, w, 0);
  gr.addColorStop(0, '#a8703f'); gr.addColorStop(0.5, '#b98250'); gr.addColorStop(1, '#a36b3c');
  g.fillStyle = gr;
  g.fillRect(kenar, kenar, w - 2 * kenar, hgt - 2 * kenar);
  // Damarlar (sabit tohumlu).
  let tohum = 7;
  const r = () => ((tohum = (tohum * 16807) % 2147483647) / 2147483647);
  g.lineWidth = Math.max(1, s * 0.003);
  for (let i = 0; i < 70; i++) {
    const x0 = kenar + r() * (w - 2 * kenar);
    const a = 0.02 + r() * 0.05;
    g.strokeStyle = `rgba(90, 50, 20, ${0.05 + r() * 0.1})`;
    g.beginPath();
    for (let y = kenar; y <= hgt - kenar; y += 6) {
      const x = x0 + Math.sin(y / (40 + r() * 3) + i) * a * s * 0.4;
      if (y === kenar) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }
  // Orta ek yeri.
  g.strokeStyle = 'rgba(60, 30, 10, 0.45)';
  g.lineWidth = Math.max(1, s * 0.004);
  g.beginPath(); g.moveTo(kenar, hgt / 2); g.lineTo(w - kenar, hgt / 2); g.stroke();
  // Kale aralıkları (iki uçta koyu yarık).
  g.fillStyle = '#2b1a0e';
  const kx = (w - F.KALE * s) / 2;
  g.fillRect(kx, 0, F.KALE * s, kenar * 0.9);
  g.fillRect(kx, hgt - kenar * 0.9, F.KALE * s, kenar * 0.9);
  // Kenar gölgesi.
  g.strokeStyle = 'rgba(0,0,0,0.25)';
  g.lineWidth = s * 0.012;
  g.strokeRect(kenar, kenar, w - 2 * kenar, hgt - 2 * kenar);
  return c;
}

const px = (v) => (v + 0.08) * olcek;

function tokmakCiz(t, ben) {
  const x = px(t.x); const y = px(t.y); const R = F.TOKMAK_R * olcek;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = R * 0.4; ctx.shadowOffsetY = R * 0.15;
  ctx.fillStyle = ben ? '#c48a55' : '#b37b48';
  ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(70,40,15,0.5)'; ctx.lineWidth = R * 0.08;
  ctx.beginPath(); ctx.arc(x, y, R * 0.92, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = ben ? '#d9a06a' : '#a26b3b';
  ctx.beginPath(); ctx.arc(x, y, R * 0.45, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(70,40,15,0.45)';
  ctx.beginPath(); ctx.arc(x, y, R * 0.45, 0, Math.PI * 2); ctx.stroke();
}

function ciz() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (seat === 1) { ctx.translate(canvas.width, canvas.height); ctx.rotate(Math.PI); }
  ctx.drawImage(doku, 0, 0);
  const R = F.PUL_R * olcek;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = R * 0.5; ctx.shadowOffsetY = R * 0.2;
  ctx.fillStyle = '#e9cf9e';
  ctx.beginPath(); ctx.arc(px(pul.x), px(pul.y), R, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  tokmakCiz(rakip, false);
  tokmakCiz(tokmak, true);
}

function skorGoster() {
  skorAlt.textContent = String(skor[seat]);
  skorUst.textContent = String(skor[1 - seat]);
}

function durumYaz(m) { durum.textContent = m || ''; durum.hidden = !m; }

// ---- Ağ ----
// Oda saniyede en çok 10 mesaj kabul eder; fazlası düşer. Bütün gönderim bu sıradan geçer, en az ARALIK ms arayla.
// Önce kritik mesajlar (gol, başla, yarı geçişi, vuruş…), sonra en yeni pul durumu, sonra en yeni tokmak yeri.
const kuyruk = [];
let bekleyenPul = null;
let bekleyenEl = null;
let elBekliyor = 0;
let sonGonderim = -1e9;

/** tur: 'kritik' (sıraya girer) | 'pul' | 'el' (yalnız en yenisi tutulur). */
function gonder(m, tur = 'kritik') {
  if (!parterBurada) return;
  if (tur === 'el') { if (!bekleyenEl) elBekliyor = performance.now(); bekleyenEl = m; return; }
  if (tur === 'pul') { bekleyenPul = m; return; }
  if (m.t === 'pul') { // daha yeni pul durumu eskisinin yerini alır
    for (let i = kuyruk.length - 1; i >= 0; i--) if (kuyruk[i].t === 'pul') kuyruk.splice(i, 1);
    bekleyenPul = null;
  }
  kuyruk.push(m);
}

function bosalt(simdi = performance.now()) {
  if (!parterBurada) { kuyruk.length = 0; bekleyenPul = null; bekleyenEl = null; return; }
  if (simdi - sonGonderim < F.ARALIK) return;
  let m = kuyruk.shift();
  if (!m && bekleyenPul && !(bekleyenEl && simdi - elBekliyor > 300)) { m = bekleyenPul; bekleyenPul = null; }
  if (!m && bekleyenEl) { m = bekleyenEl; bekleyenEl = null; }
  if (!m && bekleyenPul) { m = bekleyenPul; bekleyenPul = null; }
  if (!m) return;
  sonGonderim = simdi;
  room.send(m);
}
setInterval(() => bosalt(), 40); // sekme arka plandayken de sıra boşalsın

const pulMesaji = () => ({ t: 'pul', x: pul.x, y: pul.y, vx: pul.vx, vy: pul.vy, skor, mac });
function pulGonder(simdi, kritik) { sonPul = simdi; gonder(pulMesaji(), kritik ? 'kritik' : 'pul'); }

function tokmakYerlestir() {
  tokmak = { ...F.tokmakSinirla(seat, F.W / 2, seat === 0 ? F.H * 0.9 : F.H * 0.1), vx: 0, vy: 0 };
  hedef = { x: tokmak.x, y: tokmak.y };
}

function yeniMac(id) {
  mac = id; skor = [0, 0]; bitti = null; bekleme = performance.now() + 800;
  pul = F.servis(1); // ilk servis koltuk 1'in yarısında
  kapat?.(); kapat = null;
  skorGoster(); durumYaz('');
}

function baslat() {
  if (seat !== 0) { gonder({ t: 'yeniden' }); return; }
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  yeniMac(id);
  gonder({ t: 'basla', mac: id });
}

function golOldu(yiyen, yeniSkor) {
  skor = yeniSkor;
  skorGoster();
  sfx('pop');
  pul = F.servis(yiyen);
  bekleme = performance.now() + GOL_BEKLE;
  const ben = yiyen !== seat;
  durumYaz(ben ? 'GOL! 🎉' : 'Gol yedin 😅');
  golYazisiBitis = bekleme;
  const kazanan = skor.findIndex((x) => x >= F.HEDEF);
  if (kazanan !== -1) macBitti(kazanan);
}

/** Gol mesajı kaybolduysa: pul mesajındaki skor daha ilerideyse onu al. */
function skorTamamla(m) {
  if (m.mac !== mac || !Array.isArray(m.skor) || m.skor.length !== 2) return;
  const s = m.skor.map((v) => Math.max(0, Math.floor(Number(v) || 0)));
  if (s[0] + s[1] <= skor[0] + skor[1]) return;
  skor = s;
  skorGoster();
  const kazanan = skor.findIndex((x) => x >= F.HEDEF);
  if (kazanan !== -1) macBitti(kazanan);
}

function macBitti(kazanan) {
  if (bitti !== null) return;
  bitti = kazanan;
  const kazandim = kazanan === seat;
  sfx('win');
  durumYaz('');
  if (seat === 0 && roomId) logGame(roomId, NS, { skor, kazanan: kazanan === 0 ? benId : partner()?.clientId || null });
  oyunOdulu({ roomId, oyun: NS, sonuc: kazandim ? 'kazan' : 'kayip', ikiKisi: true, oyunNo: mac });
  kapat = celebrate({
    title: kazandim ? 'Kazandın! 🏆' : `${partner()?.name || 'Sevgilin'} kazandı! 🏒`,
    lines: [`Skor: ${skor[seat]} – ${skor[1 - seat]}`],
    buttons: [
      { label: 'Tekrar', primary: true, onClick: baslat },
      { label: 'Ana sayfaya dön', onClick: goLobby },
    ],
  });
}

room.on('message', (m, from) => {
  if (!m || typeof m !== 'object' || from?.clientId === benId) return;
  const sayi = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  if (m.t === 'el' && sayi(m.x) !== null && sayi(m.y) !== null) {
    rakipHedef = F.tokmakSinirla(1 - seat, m.x, m.y);
  } else if (m.t === 'pul' && [m.x, m.y, m.vx, m.vy].every((v) => sayi(v) !== null)) {
    sonPulAlindi = performance.now();
    skorTamamla(m);
    // Kendi yarımda yeni vurduysam eski mesajı yok say.
    if (F.sahip(pul.y) === seat && performance.now() - sonVurus < 400) return;
    pul = { x: m.x, y: m.y, vx: m.vx, vy: m.vy };
  } else if (m.t === 'pulsor') {
    pulGonder(performance.now(), true); // kopan durum: bendeki pulu gönder, karşı taraf benimser
  } else if (m.t === 'gol' && Array.isArray(m.skor) && m.mac === mac) {
    golOldu(m.yiyen, m.skor.map((v) => Math.max(0, Math.floor(Number(v) || 0))));
  } else if (m.t === 'basla' && typeof m.mac === 'string') {
    yeniMac(m.mac);
  } else if (m.t === 'yeniden' && seat === 0) {
    baslat();
  } else if (m.t === 'merhaba' && seat === 0) {
    if (!mac) baslat();
    else gonder({ t: 'durum', mac, skor, pul, bitti });
  } else if (m.t === 'durum' && seat === 1 && typeof m.mac === 'string') {
    yeniMac(m.mac);
    skor = Array.isArray(m.skor) ? m.skor.map((v) => Number(v) || 0) : [0, 0];
    if (m.pul) pul = { ...m.pul };
    skorGoster();
    if (m.bitti === 0 || m.bitti === 1) macBitti(m.bitti);
  }
});

room.on('presence', (p) => {
  parterBurada = !!(p && p.page === NS);
  const yeni = koltuk();
  if (yeni !== seat && p) { seat = yeni; tokmakYerlestir(); rakipHedef = F.tokmakSinirla(1 - seat, F.W / 2, seat === 0 ? F.H * 0.1 : F.H * 0.9); skorGoster(); }
  if (!parterBurada) durumYaz(`${partner()?.name || 'Sevgilin'} ayrıldı. Dönünce devam.`);
  else {
    durumYaz('');
    if (seat === 1) gonder({ t: 'merhaba' });
    else if (!mac) baslat();
  }
});

// ---- Giriş: parmak ya da fare ----
function konum(e) {
  const r = canvas.getBoundingClientRect();
  const ux = ((e.clientX - r.left) / r.width) * (F.W + 0.16) - 0.08;
  const uy = ((e.clientY - r.top) / r.height) * (F.H + 0.16) - 0.08;
  return F.ekrandanDunyaya(seat, ux / F.W, uy / F.H);
}
let surukle = false;
canvas.addEventListener('pointerdown', (e) => { surukle = true; canvas.setPointerCapture(e.pointerId); hedef = konum(e); e.preventDefault(); });
canvas.addEventListener('pointermove', (e) => { if (surukle || e.pointerType === 'mouse') hedef = konum(e); });
canvas.addEventListener('pointerup', () => { surukle = false; });
canvas.addEventListener('pointercancel', () => { surukle = false; });

// ---- Döngü ----
let onceki = performance.now();
function kare(simdi) {
  requestAnimationFrame(kare); // hata olsa da döngü sürsün
  if (!doku?.width || !doku?.height) { boyutla(); if (!doku?.width) return; }
  // rAF zaman damgası ilk karede performance.now()'dan önce olabilir: eksi süre tokmağı NaN yapıyordu.
  const dt = Math.max(0, Math.min(0.05, (simdi - onceki) / 1000));
  onceki = Math.max(onceki, simdi);

  // Yerel tokmak: hedefe hız sınırıyla gider.
  if (![tokmak.x, tokmak.y, hedef.x, hedef.y].every(Number.isFinite)) tokmakYerlestir();
  const t = F.tokmakSinirla(seat, hedef.x, hedef.y);
  let dx = t.x - tokmak.x; let dy = t.y - tokmak.y;
  const d = Math.hypot(dx, dy); const max = F.TOKMAK_MAX * dt;
  if (d > max && d > 0) { dx *= max / d; dy *= max / d; }
  tokmak = { x: tokmak.x + dx, y: tokmak.y + dy, vx: dt > 0 ? dx / dt : 0, vy: dt > 0 ? dy / dt : 0 };
  if (simdi - sonEl > EL_MS && (!gonderilenEl || Math.hypot(tokmak.x - gonderilenEl.x, tokmak.y - gonderilenEl.y) > 0.012)) {
    sonEl = simdi; gonderilenEl = { x: tokmak.x, y: tokmak.y };
    gonder({ t: 'el', x: +tokmak.x.toFixed(4), y: +tokmak.y.toFixed(4) }, 'el');
  }

  // Rakip tokmak: son bilinen yere yumuşak kayar.
  const k = 1 - Math.exp(-dt * 14);
  rakip = { x: rakip.x + (rakipHedef.x - rakip.x) * k, y: rakip.y + (rakipHedef.y - rakip.y) * k };

  if (golYazisiBitis && simdi >= golYazisiBitis) { golYazisiBitis = 0; if (bitti === null && parterBurada) durumYaz(''); }

  // Pul.
  const oyunda = parterBurada && mac && bitti === null && simdi >= bekleme;
  if (oyunda) {
    const benimki = F.sahip(pul.y) === seat;
    const r = F.adim(pul, dt, benimki ? tokmak : null);
    if (r.gol !== null) {
      if (benimki && r.gol === seat) {
        const { skor: s } = F.golYaz(skor, seat);
        gonder({ t: 'gol', skor: s, yiyen: seat, mac });
        golOldu(seat, s);
      } else {
        if (!kaledeBekliyor) kaledeBekliyor = simdi;
        pul = { ...pul, vx: 0, vy: 0 }; // rakibin kalesi: kararı o verir
      }
    } else {
      kaledeBekliyor = 0;
      const gecti = benimki && F.sahip(r.pul.y) !== seat;
      pul = r.pul;
      if (r.vurus) { sonVurus = simdi; sfx('tap'); }
      // İki telefon aynı fiziği hesaplar; yalnız yönü değiştiren olay (vuruş, yarı geçişi) gerekir.
      // Arada bir düzeltme: pul giderken PUL_MS, dururken BOS_MS.
      if (gecti || (benimki && r.vurus)) pulGonder(simdi, true);
      else if (benimki && simdi - sonPul > (Math.hypot(pul.vx, pul.vy) > 0.01 ? PUL_MS : BOS_MS)) pulGonder(simdi, false);
    }
    // Kopan mesaj: pul karşı yarıda ve uzun süre haber yoksa ya da rakibin kalesinde gol kararı gelmediyse durumu iste.
    const sor = !benimki && (simdi - sonPulAlindi > SOR_MS || (kaledeBekliyor && simdi - kaledeBekliyor > 1500));
    if (sor && simdi - sonSor > 1500) { sonSor = simdi; gonder({ t: 'pulsor' }); }
  }
  bosalt(simdi);
  ciz();
}

boyutla();
skorGoster();
new ResizeObserver(() => boyutla()).observe(sahne);
window.addEventListener('resize', boyutla);
if (parterBurada) {
  if (seat === 1) gonder({ t: 'merhaba' });
  else baslat();
}
requestAnimationFrame(kare);
