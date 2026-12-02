// Masa Hokeyi: saf fizik. DOM'a dokunmaz; iki telefon da aynı kodu çalıştırır.
// Dünya: genişlik W, boy H. Koltuk 0'ın kalesi altta (y = H), yarısı [H/2, H].
// Koltuk 1'in kalesi üstte (y = 0), yarısı [0, H/2]. Koltuk 1 ekranı 180° çevirerek çizer.
// Yetki yarıya göre: pul kimin yarısındaysa o telefon pulu hesaplar ve gönderir.
// Tokmaklar yalnız kendi yarısında durur; bu yüzden vuruş hep sahibinin telefonunda hesaplanır, gecikme hissedilmez.

export const W = 1;
export const H = 2.2;
export const PUL_R = 0.04;
export const TOKMAK_R = 0.075;
export const KALE = 0.34; // kale aralığı genişliği
export const HEDEF = 7; // kazanmak için gol
export const MAX_HIZ = 4.5; // pul, birim/sn
export const TOKMAK_MAX = 7; // tokmak hızı sınırı (vuruş gücü)
export const ARALIK = 115; // iki mesaj arası en az ms (oda sınırı saniyede 10)
const SURTUNME = 0.55; // hız her saniye e^-0.55 ile çarpılır
const DUVAR = 0.85; // duvardan sekme
const VURUS = 0.95; // tokmaktan sekme

/** Koltuğun kalesi hangi uçta? */
export const kaleY = (seat) => (seat === 0 ? H : 0);

/** Pul kimin yarısında? (yetki) */
export const sahip = (y) => (y >= H / 2 ? 0 : 1);

/** Tokmağı kendi yarısına ve masaya sığdırır. */
export function tokmakSinirla(seat, x, y) {
  const cx = Math.min(W - TOKMAK_R, Math.max(TOKMAK_R, x));
  const lo = seat === 0 ? H / 2 + TOKMAK_R : TOKMAK_R;
  const hi = seat === 0 ? H - TOKMAK_R : H / 2 - TOKMAK_R;
  return { x: cx, y: Math.min(hi, Math.max(lo, y)) };
}

/** Pulun başlama yeri: golü yiyen tarafın yarısının ortası, duran pul. */
export function servis(seat) {
  return { x: W / 2, y: seat === 0 ? H * 0.72 : H * 0.28, vx: 0, vy: 0 };
}

function hizSinirla(p, max) {
  const v = Math.hypot(p.vx, p.vy);
  if (v > max) { p.vx *= max / v; p.vy *= max / v; }
}

/** Pul kale aralığında mı (x ekseninde)? */
const kaleAraliginda = (x) => Math.abs(x - W / 2) < KALE / 2;

/**
 * Pulu dt saniye ilerletir. tokmak = { x, y, vx, vy } | null (yalnız yerel tokmak).
 * -> { pul, vurus: bool, gol: 0 | 1 | null }  gol = kalesine gol yiyen koltuk.
 */
export function adim(pul, dt, tokmak = null) {
  const p = { ...pul };
  let vurus = false;
  const n = Math.max(1, Math.ceil((Math.hypot(p.vx, p.vy) * dt) / (PUL_R * 0.5)));
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    p.x += p.vx * h;
    p.y += p.vy * h;
    // Yan duvarlar.
    if (p.x < PUL_R) { p.x = PUL_R; p.vx = Math.abs(p.vx) * DUVAR; }
    if (p.x > W - PUL_R) { p.x = W - PUL_R; p.vx = -Math.abs(p.vx) * DUVAR; }
    // Uç duvarlar ve kaleler.
    if (p.y < PUL_R || p.y > H - PUL_R) {
      const ust = p.y < PUL_R;
      if (kaleAraliginda(p.x)) {
        if (ust ? p.y < -PUL_R : p.y > H + PUL_R) return { pul: p, vurus, gol: ust ? 1 : 0 };
      } else {
        p.y = ust ? PUL_R : H - PUL_R;
        p.vy = (ust ? Math.abs(p.vy) : -Math.abs(p.vy)) * DUVAR;
      }
    }
    // Tokmak çarpışması.
    if (tokmak) {
      const dx = p.x - tokmak.x;
      const dy = p.y - tokmak.y;
      const d = Math.hypot(dx, dy);
      const min = PUL_R + TOKMAK_R;
      if (d < min && d > 1e-9) {
        const nx = dx / d;
        const ny = dy / d;
        p.x = tokmak.x + nx * min;
        p.y = tokmak.y + ny * min;
        const rv = (p.vx - tokmak.vx) * nx + (p.vy - tokmak.vy) * ny;
        if (rv < 0) {
          p.vx -= (1 + VURUS) * rv * nx;
          p.vy -= (1 + VURUS) * rv * ny;
          vurus = true;
        }
      }
    }
  }
  const k = Math.exp(-SURTUNME * dt);
  p.vx *= k;
  p.vy *= k;
  hizSinirla(p, MAX_HIZ);
  return { pul: p, vurus, gol: null };
}

/** Gol sonrası skor: golü yiyen koltuğun rakibi bir sayı alır. -> { skor, bitti: koltuk | null } */
export function golYaz(skor, yiyen) {
  const s = skor.slice();
  s[1 - yiyen] += 1;
  const bitti = s.findIndex((x) => x >= HEDEF);
  return { skor: s, bitti: bitti === -1 ? null : bitti };
}

/** Ekran koordinatı (0..1, 0..1, oyuncuya göre) → dünya. Koltuk 1 ekranı 180° döndürülmüştür. */
export function ekrandanDunyaya(seat, ux, uy) {
  const x = ux * W;
  const y = uy * H;
  return seat === 0 ? { x, y } : { x: W - x, y: H - y };
}
