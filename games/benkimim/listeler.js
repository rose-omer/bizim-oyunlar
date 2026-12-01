// Ben Kimim?: kimlik listeleri. Saf veri. Yeni adı listenin sonuna ekle.
export const LISTELER = Object.freeze([
  {
    id: 'hayvan',
    ad: 'Hayvanlar',
    emoji: '🦁',
    adlar: [
      'Aslan', 'Kaplan', 'Fil', 'Zürafa', 'Zebra', 'Maymun', 'Ayı', 'Kurt', 'Tilki', 'Tavşan',
      'Kedi', 'Köpek', 'At', 'Eşek', 'İnek', 'Koyun', 'Keçi', 'Tavuk', 'Horoz', 'Ördek',
      'Kaz', 'Hindi', 'Kartal', 'Baykuş', 'Papağan', 'Penguen', 'Yunus', 'Balina', 'Köpekbalığı', 'Ahtapot',
      'Kaplumbağa', 'Timsah', 'Yılan', 'Kurbağa', 'Kelebek', 'Arı', 'Karınca', 'Örümcek', 'Sincap', 'Kirpi',
      'Deve', 'Kanguru', 'Panda', 'Leopar', 'Gergedan', 'Su Aygırı', 'Geyik', 'Fare', 'Yarasa', 'Flamingo',
    ],
  },
  {
    id: 'meslek',
    ad: 'Meslekler',
    emoji: '👩‍⚕️',
    adlar: [
      'Doktor', 'Hemşire', 'Öğretmen', 'Polis', 'İtfaiyeci', 'Aşçı', 'Pilot', 'Avukat', 'Hakim', 'Mühendis',
      'Mimar', 'Diş Hekimi', 'Eczacı', 'Veteriner', 'Berber', 'Kuaför', 'Terzi', 'Fırıncı', 'Kasap', 'Çiftçi',
      'Balıkçı', 'Marangoz', 'Elektrikçi', 'Tesisatçı', 'Boyacı', 'Şoför', 'Garson', 'Kasiyer', 'Postacı', 'Gazeteci',
      'Fotoğrafçı', 'Ressam', 'Heykeltıraş', 'Müzisyen', 'Şarkıcı', 'Oyuncu', 'Yazar', 'Astronot', 'Asker', 'Bekçi',
      'Kaptan', 'Bilim İnsanı', 'Muhasebeci', 'Bankacı', 'Psikolog', 'Kütüphaneci', 'Bahçıvan', 'Çoban', 'Dalgıç', 'Futbolcu',
    ],
  },
  {
    id: 'yemek',
    ad: 'Yiyecekler',
    emoji: '🍲',
    adlar: [
      'Lahmacun', 'Pide', 'Döner', 'Mantı', 'Karnıyarık', 'İmam Bayıldı', 'Kuru Fasulye', 'Pilav', 'Mercimek Çorbası', 'Sarma',
      'Dolma', 'Köfte', 'İskender', 'Menemen', 'Simit', 'Börek', 'Baklava', 'Künefe', 'Sütlaç', 'Aşure',
      'Lokum', 'Kokoreç', 'Midye Dolma', 'Çiğ Köfte', 'Hamsi', 'Gözleme', 'Kumpir', 'Tantuni', 'Kısır', 'Cacık',
      'Hünkar Beğendi', 'Pizza', 'Hamburger', 'Makarna', 'Suşi', 'Patates Kızartması', 'Omlet', 'Krep', 'Waffle', 'Taco',
      'Sandviç', 'Salata', 'Peynir', 'Bal', 'Yoğurt', 'Dondurma', 'Çikolata', 'Kek', 'Pasta', 'Adana Kebap',
    ],
  },
  {
    id: 'esya',
    ad: 'Eşyalar',
    emoji: '🧸',
    adlar: [
      'Masa', 'Sandalye', 'Koltuk', 'Yatak', 'Yastık', 'Battaniye', 'Dolap', 'Ayna', 'Saat', 'Lamba',
      'Halı', 'Perde', 'Televizyon', 'Buzdolabı', 'Çamaşır Makinesi', 'Fırın', 'Süpürge', 'Ütü', 'Tava', 'Tencere',
      'Çaydanlık', 'Bardak', 'Tabak', 'Çatal', 'Kaşık', 'Bıçak', 'Makas', 'Kalem', 'Defter', 'Kitap',
      'Şemsiye', 'Gözlük', 'Cüzdan', 'Anahtar', 'Telefon', 'Bilgisayar', 'Diş Fırçası', 'Havlu', 'Sabun', 'Tarak',
      'Fön Makinesi', 'Mum', 'Vazo', 'Çanta', 'Ayakkabı', 'Şapka', 'Eldiven', 'Oyuncak Ayı', 'Kumanda', 'Çekiç',
    ],
  },
  {
    id: 'masal',
    ad: 'Masal ve Efsane',
    emoji: '🧞',
    adlar: [
      'Keloğlan', 'Nasreddin Hoca', 'Pamuk Prenses', 'Kırmızı Başlıklı Kız', 'Alaaddin', 'Deniz Kızı', 'Pinokyo', 'Kral Midas', 'Külkedisi', 'Uyuyan Güzel',
      'Rapunzel', 'Hansel ve Gretel', 'Parmak Çocuk', 'Çizmeli Kedi', 'Kurbağa Prens', 'Çirkin Ördek Yavrusu', 'Kar Kraliçesi', 'Ali Baba', 'Sinbad', 'Şehrazat',
      'Robin Hood', 'Kral Arthur', 'Merlin', 'Peter Pan', 'Alice', 'Dede Korkut', 'Köroğlu', 'Ferhat ile Şirin', 'Leyla ile Mecnun', 'Karagöz',
      'Hacivat', 'Tepegöz', 'Şahmeran', 'Anka Kuşu', 'Zeus', 'Herkül', 'Medusa', 'Poseidon', 'Afrodit', 'Prometheus',
      'Pandora', 'Thor', 'Odin', 'Drakula', 'Frankenstein', 'Fareli Köyün Kavalcısı', 'Pegasus', 'Minotor', 'Aşil', 'Gulliver',
    ],
  },
  {
    id: 'unlu',
    ad: 'Ünlü Türkler',
    emoji: '⭐',
    adlar: [
      'Mimar Sinan', 'Yunus Emre', 'Barış Manço', 'Kemal Sunal', 'Mevlana', 'Piri Reis', 'Evliya Çelebi', 'Katip Çelebi', 'Uluğ Bey', 'Ali Kuşçu',
      'Hezarfen Ahmet Çelebi', 'Karacaoğlan', 'Aşık Veysel', 'Neşet Ertaş', 'Zeki Müren', 'Müzeyyen Senar', 'Cem Karaca', 'Erkin Koray', 'Dede Efendi', 'Itri',
      'Sait Faik', 'Yaşar Kemal', 'Cahit Sıtkı Tarancı', 'Ahmet Hamdi Tanpınar', 'Reşat Nuri Güntekin', 'Ömer Seyfettin', 'Orhan Veli', 'Osman Hamdi Bey', 'Abidin Dino', 'Fikret Mualla',
      'Bedri Rahmi', 'Cahit Arf', 'Feza Gürsey', 'Adile Naşit', 'Münir Özkul', 'Tarık Akan', 'Ayhan Işık', 'Cüneyt Arkın', 'Sadri Alışık', 'Zeki Alasya',
      'Leyla Gencer', 'Naim Süleymanoğlu', 'Hamit Kaplan', 'Yaşar Doğu', 'Metin Oktay', 'Ruhi Su', 'Hoca Ali Rıza', 'Müşfik Kenter', 'Haldun Taner', 'Cemal Süreya',
    ],
  },
]);

export function listeById(id) {
  return LISTELER.find((l) => l.id === id) || null;
}
