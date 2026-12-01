// Aşk Destesi: kart bankası. Günün Sorusu'nun 432 sorusu + destenin kendi 5 kategorisi.
// Kart = { id, k, s }. id kalıcıdır (görülen ve favori kayıtları id tutar).
import { SORULAR } from '../../sayfalar/gunun-sorusu/sorular.js';
import { YENI_KARTLAR } from './yeni-kartlar.js';

export const KATEGORILER = Object.freeze([
  { id: 'hafif', ad: 'Hafif', emoji: '☀️' },
  { id: 'ani', ad: 'Anılar', emoji: '📸' },
  { id: 'hayal', ad: 'Hayaller', emoji: '🌈' },
  { id: 'iliski', ad: 'Biz', emoji: '💞' },
  { id: 'derin', ad: 'Derin', emoji: '🕯️' },
  { id: 'romantik', ad: 'Romantik', emoji: '🌹' },
  { id: 'gelecek', ad: 'Gelecek', emoji: '🔮' },
  { id: 'komik', ad: 'Komik', emoji: '😂' },
  { id: 'senaryo', ad: 'Ne yapardın?', emoji: '🎬' },
  { id: 'cesur', ad: 'Cesur', emoji: '🔥' },
]);

export const KARTLAR = Object.freeze([...SORULAR, ...YENI_KARTLAR].map(({ id, k, s }) => ({ id, k, s })));

const BY_ID = new Map(KARTLAR.map((x) => [x.id, x]));
export const kartById = (id) => BY_ID.get(id) || null;
export const kategoriById = (id) => KATEGORILER.find((x) => x.id === id) || null;
