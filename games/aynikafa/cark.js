// Aynı Kafa çark modu: kategori çarkı (SVG). Açı hesabı Karar Çarkı ile ortak (sayfalar/cark/mantik.js).
// Tohum turdan türer: iki cihaz aynı açıda durur.
import { hedefAci, dilimRenk, etiketSatirlari } from '../../sayfalar/cark/mantik.js';
import { mix } from '../_soru/rng.js';

const SVGNS = 'http://www.w3.org/2000/svg';
const R = 90;

function s(tag, attrs = {}, ...kids) {
  const el = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) el.setAttribute(k, String(v));
  for (const kid of kids) if (kid != null) el.append(kid);
  return el;
}

const nokta = (a, r) => {
  const rad = (a * Math.PI) / 180;
  return `${(r * Math.sin(rad)).toFixed(2)} ${(-r * Math.cos(rad)).toFixed(2)}`;
};

/** Turun son açısı (derece). */
export function turAcisi(seed, round, dilim, n) {
  return hedefAci(0, n, dilim, mix(seed, 500 + round));
}

/**
 * Çark sahnesi. dilimler: kategori adları; aci: son açı; kalanMs > 0 ise o sürede dönerek varır.
 * -> HTMLElement
 */
export function carkSahnesi({ dilimler, aci, kalanMs = 0, kazanan = -1 }) {
  const n = dilimler.length;
  const sl = 360 / n;
  const g = s('g', { class: 'ak-donen' });
  dilimler.forEach((ad, i) => {
    const d = `M0 0 L${nokta(i * sl, R)} A${R} ${R} 0 0 1 ${nokta((i + 1) * sl, R)}Z`;
    g.append(s('path', { d, class: 'ak-dilim', 'data-renk': dilimRenk(i, n), 'data-kazanan': i === kazanan && kalanMs <= 0 ? '1' : null }));
    const satirlar = etiketSatirlari(ad, 11, 2);
    g.append(s('text', {
      class: 'ak-etiket', transform: `rotate(${((i + 0.5) * sl - 90).toFixed(2)})`, 'text-anchor': 'end', 'font-size': 9,
    }, ...satirlar.map((t, j) => s('tspan', {
      x: R - 7, y: ((j - (satirlar.length - 1) / 2) * 10).toFixed(2), 'dominant-baseline': 'central',
    }, t))));
  });
  g.append(s('circle', { class: 'ak-halka', r: R + 3 }));
  g.append(s('circle', { class: 'ak-gobek', r: 14 }));
  const svg = s('svg', { class: 'ak-cark', viewBox: '-100 -100 200 200', 'aria-hidden': 'true', focusable: 'false' }, g);
  const ibre = document.createElement('div');
  ibre.className = 'ak-ibre';
  ibre.setAttribute('aria-hidden', 'true');
  const sahne = document.createElement('div');
  sahne.className = 'ak-sahne';
  sahne.append(ibre, svg);

  g.style.transform = `rotate(${aci}deg)`;
  const azalt = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (kalanMs > 50 && !azalt && g.animate) {
    // Kalan süreye göre başlangıç açısı: geç açan cihaz da aynı anda durur.
    const bas = aci - 360 * 5 * Math.min(1, kalanMs / 3000);
    g.animate([{ transform: `rotate(${bas}deg)` }, { transform: `rotate(${aci}deg)` }],
      { duration: kalanMs, easing: 'cubic-bezier(.12,.75,.2,1)', fill: 'both' });
  }
  return sahne;
}
