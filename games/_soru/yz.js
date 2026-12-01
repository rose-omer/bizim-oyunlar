// Oyunların ortak yapay zekâ çağrısı (Claude API). Kullananlar: 20$ Challenge, Espri Ustası.
// Anahtar YALNIZ bu modülün belleğinde durur: localStorage, sessionStorage, Supabase, oda mesajı, yedek yok.
// Sayfa kapanınca ya da yenilenince silinir; oyuncu oynarken yeniden girer.
// Site derlemesiz statik ES modülü olduğu için SDK yerine doğrudan fetch kullanılır.
const URL_API = 'https://api.anthropic.com/v1/messages';
export const MODEL = 'claude-opus-5-5';

let anahtar = '';

export const anahtarVar = () => anahtar.length > 0;
export function anahtarKoy(k) {
  anahtar = String(k || '').trim();
  return anahtarVar();
}
export function anahtarSil() {
  anahtar = '';
}

/** Kullanıcıya gösterilecek hata. Anahtar hiçbir mesaja ve konsola yazılmaz. */
export class YzHatasi extends Error {}
export { YzHatasi as HakemHatasi };

export async function sor({ system, user, schema }) {
  if (!anahtarVar()) throw new YzHatasi('Önce yapay zekâ anahtarını gir.');
  let res;
  try {
    res = await fetch(URL_API, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': anahtar,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
        'anthropic-beta': 'server-side-fallback-2026-07-01',
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 4000,
        output_config: { effort: 'low', format: { type: 'json_schema', schema } },
        fallbacks: 'default',
        system,
        messages: [{ role: 'user', content: user }],
      }),
    });
  } catch {
    throw new YzHatasi('Bağlantı kurulamadı. İnterneti kontrol et.');
  }
  if (res.status === 401 || res.status === 403) throw new YzHatasi('Anahtar geçersiz. Yeniden gir.');
  if (res.status === 429) throw new YzHatasi('Çok istek gitti. Biraz bekleyip yeniden dene.');
  if (!res.ok) {
    console.warn('[yz] HTTP', res.status);
    throw new YzHatasi('Yapay zekâ şu an cevap vermiyor. Biraz sonra yeniden dene.');
  }
  const data = await res.json().catch(() => null);
  if (data?.stop_reason === 'refusal') throw new YzHatasi('Yapay zekâ bu isteği cevaplamadı. Başka bir konu dene.');
  const metin = data?.content?.find((b) => b.type === 'text')?.text;
  try {
    return JSON.parse(metin);
  } catch {
    throw new YzHatasi('Yapay zekânın cevabı okunamadı. Yeniden dene.');
  }
}

