// Sessiz Sinema "alnında" modu: telefonu eğerek cevap. Saf mantık (DOM yok, Node'da test edilir).
// Telefon alında, ekran sevgiline dönük. Ekran yere bakacak gibi öne eğ = bildi; tavana bakacak gibi geri eğ = pas.
// Yatay tutuşta gamma, dikey tutuşta beta kullanılır. Bir cevaptan sonra telefon dik konuma dönmeden yeni cevap çıkmaz.
// Cihazdan cihaza eksen yönü değişebilir: kullanıcı "yönleri ters çevir" diyebilir (ters).

/** Ekran açısına göre konum: 'notr' (dik), 'asagi', 'yukari' ya da null (ara bölge). */
export function egimDurumu({ beta, gamma } = {}, aci = 0) {
  if (!Number.isFinite(beta) || !Number.isFinite(gamma)) return null;
  const yatay = Math.abs(aci % 180) === 90;
  if (yatay) {
    const g = aci === 90 ? gamma : -gamma;
    if (Math.abs(gamma) > 60) return 'notr';
    if (g > 0 && g < 45) return 'asagi';
    if (g < 0 && g > -45) return 'yukari';
    return null;
  }
  if (beta > 60 && beta < 120) return 'notr';
  if (beta > 135 || beta < -135) return 'asagi';
  if (beta >= -10 && beta < 45) return 'yukari';
  return null;
}

/** Durum akışından cevap çıkarır. besle(durum) -> 'bildi' | 'pas' | null. */
export function egimTakip({ ters = false } = {}) {
  let hazir = false; // önce dik konum görülmeli
  return function besle(durum) {
    if (durum === 'notr') {
      hazir = true;
      return null;
    }
    if (!hazir || (durum !== 'asagi' && durum !== 'yukari')) return null;
    hazir = false;
    const bildi = durum === 'asagi';
    return (ters ? !bildi : bildi) ? 'bildi' : 'pas';
  };
}
