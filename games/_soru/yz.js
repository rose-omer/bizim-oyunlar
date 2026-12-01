// Oyunların ortak yapay zekâ çağrısı: Claude (Anthropic) ya da Gemini (Google). Kullananlar: 20$ Challenge, Espri Ustası.
// Sağlayıcı anahtardan anlaşılır: "sk-ant-…" → Claude, diğerleri → Gemini (Google anahtarı "AIza…" ya da yeni biçim).
// Anahtar YALNIZ bu modülün belleğinde durur: localStorage, sessionStorage, Supabase, oda mesajı, yedek yok.
// Sayfa kapanınca ya da yenilenince silinir; oyuncu oynarken yeniden girer.
// Site derlemesiz statik ES modülü olduğu için SDK yerine doğrudan fetch kullanılır.
const CLAUDE_URL = 'https://api.anthropic.com/v1/messages';
export const MODEL = 'claude-opus-5-5';
export const GEMINI_MODEL = 'gemini-3.5-flash-lite';
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

let anahtar = '';

export const anahtarVar = () => anahtar.length > 0;
export function anahtarKoy(k) {
  anahtar = String(k || '').trim();
  return anahtarVar();
}
export function anahtarSil() {
  anahtar = '';
}

/** Anahtarın sağlayıcısı: 'gemini' | 'claude'. Anahtar yoksa null. */
export function saglayici(k = anahtar) {
  if (!k) return null;
  return k.startsWith('sk-ant-') ? 'claude' : 'gemini';
}
export const SAGLAYICI_ADI = { claude: 'Claude', gemini: 'Gemini' };

/** Kullanıcıya gösterilecek hata. Anahtar hiçbir mesaja ve konsola yazılmaz. */
export class YzHatasi extends Error {}
export { YzHatasi as HakemHatasi };

const GECERSIZ = 'Anahtar geçersiz. Yeniden gir.';
const COK_ISTEK = 'Çok istek gitti. Biraz bekleyip yeniden dene.';
const REDDETTI = 'Yapay zekâ bu isteği cevaplamadı. Başka bir konu dene.';

async function gonder(url, headers, body) {
  try {
    return await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
  } catch {
    throw new YzHatasi('Bağlantı kurulamadı. İnterneti kontrol et.');
  }
}

function okuJson(metin) {
  try {
    return JSON.parse(metin);
  } catch {
    throw new YzHatasi('Yapay zekânın cevabı okunamadı. Yeniden dene.');
  }
}

function genelHata(res) {
  console.warn('[yz] HTTP', res.status);
  return new YzHatasi('Yapay zekâ şu an cevap vermiyor. Biraz sonra yeniden dene.');
}

async function sorClaude({ system, user, schema }) {
  const res = await gonder(CLAUDE_URL, {
    'x-api-key': anahtar,
    'anthropic-version': '2023-06-01',
    'anthropic-dangerous-direct-browser-access': 'true',
    'anthropic-beta': 'server-side-fallback-2026-07-01',
  }, {
    model: MODEL,
    max_tokens: 4000,
    output_config: { effort: 'low', format: { type: 'json_schema', schema } },
    fallbacks: 'default',
    system,
    messages: [{ role: 'user', content: user }],
  });
  if (res.status === 401 || res.status === 403) throw new YzHatasi(GECERSIZ);
  if (res.status === 429) throw new YzHatasi(COK_ISTEK);
  if (!res.ok) throw genelHata(res);
  const data = await res.json().catch(() => null);
  if (data?.stop_reason === 'refusal') throw new YzHatasi(REDDETTI);
  return okuJson(data?.content?.find((b) => b.type === 'text')?.text);
}

async function sorGemini({ system, user, schema }) {
  const res = await gonder(GEMINI_URL, { 'x-goog-api-key': anahtar }, {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: 'user', parts: [{ text: user }] }],
    generationConfig: {
      responseMimeType: 'application/json',
      responseJsonSchema: schema,
      maxOutputTokens: 4000,
      thinkingConfig: { thinkingLevel: 'MINIMAL' },
    },
  });
  if (!res.ok) {
    const hata = await res.json().catch(() => null);
    const metin = JSON.stringify(hata?.error || '');
    if (/API_KEY_INVALID|API key not valid/.test(metin) || res.status === 401 || res.status === 403) throw new YzHatasi(GECERSIZ);
    if (res.status === 429) throw new YzHatasi(COK_ISTEK);
    console.warn('[yz] Gemini', res.status, hata?.error?.status, hata?.error?.message);
    throw new YzHatasi(`Gemini hatası (${hata?.error?.status || res.status}). Biraz sonra yeniden dene.`);
  }
  const data = await res.json().catch(() => null);
  if (data?.promptFeedback?.blockReason) throw new YzHatasi(REDDETTI);
  const aday = data?.candidates?.[0];
  if (aday && aday.finishReason && !['STOP', 'MAX_TOKENS'].includes(aday.finishReason)) throw new YzHatasi(REDDETTI);
  return okuJson((aday?.content?.parts || []).map((p) => p.text || '').join(''));
}

/** system + user metni, JSON şeması → şemaya uyan nesne. Sağlayıcı anahtardan seçilir. */
export async function sor(istek) {
  if (!anahtarVar()) throw new YzHatasi('Önce yapay zekâ anahtarını gir.');
  return saglayici() === 'gemini' ? sorGemini(istek) : sorClaude(istek);
}
