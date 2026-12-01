// Sessiz Sinema: kelime paketleri. Yeni kelimeyi paketin sonuna ekle. Saf veri.
export const PAKETLER = Object.freeze([
  {
    id: 'hayvan',
    ad: 'Hayvanlar',
    emoji: '🐘',
    kelimeler: [
      'Fil', 'Zürafa', 'Aslan', 'Kaplan', 'Maymun', 'Kanguru', 'Penguen', 'Yılan', 'Timsah', 'Kurbağa',
      'Tavşan', 'Kedi', 'Köpek', 'At', 'Eşek', 'İnek', 'Koyun', 'Keçi', 'Tavuk', 'Horoz',
      'Ördek', 'Kaz', 'Hindi', 'Kartal', 'Baykuş', 'Papağan', 'Tavus kuşu', 'Leylek', 'Yarasa', 'Ayı',
      'Kutup ayısı', 'Panda', 'Kurt', 'Tilki', 'Sincap', 'Kirpi', 'Kaplumbağa', 'Salyangoz', 'Örümcek', 'Arı',
      'Kelebek', 'Sinek', 'Karınca', 'Yunus', 'Balina', 'Köpekbalığı', 'Ahtapot', 'Yengeç', 'Deve', 'Su aygırı',
      'Gergedan', 'Zebra', 'Geyik', 'Fare', 'Hamster', 'Kunduz', 'Bukalemun', 'Flamingo', 'Martı', 'Akrep',
    ],
  },
  {
    id: 'meslek',
    ad: 'Meslekler',
    emoji: '👷',
    kelimeler: [
      'Doktor', 'Hemşire', 'Diş hekimi', 'Öğretmen', 'Polis', 'İtfaiyeci', 'Aşçı', 'Garson', 'Berber', 'Kuaför',
      'Pilot', 'Hostes', 'Şoför', 'Kaptan', 'Asker', 'Avukat', 'Hâkim', 'Mühendis', 'Mimar', 'Ressam',
      'Heykeltıraş', 'Fotoğrafçı', 'Gazeteci', 'Spiker', 'Oyuncu', 'Şarkıcı', 'Dansçı', 'Sihirbaz', 'Palyaço', 'Futbolcu',
      'Hakem', 'Çiftçi', 'Çoban', 'Balıkçı', 'Kasap', 'Fırıncı', 'Manav', 'Terzi', 'Marangoz', 'Elektrikçi',
      'Tesisatçı', 'Boyacı', 'Postacı', 'Kurye', 'Kasiyer', 'Veteriner', 'Eczacı', 'Astronot', 'Dalgıç', 'Cankurtaran',
      'Bahçıvan', 'Güvenlik görevlisi', 'Tamirci', 'Yazılımcı', 'Kütüphaneci', 'Dedektif', 'Bulaşıkçı', 'Arkeolog', 'Simitçi', 'Dondurmacı',
    ],
  },
  {
    id: 'yemek',
    ad: 'Yemekler',
    emoji: '🍲',
    kelimeler: [
      'Lahmacun', 'Mantı', 'Karnıyarık', 'İskender', 'Döner', 'Kuru fasulye', 'Pilav', 'Mercimek çorbası', 'Sarma', 'Dolma',
      'Menemen', 'Simit', 'Börek', 'Baklava', 'Künefe', 'Sütlaç', 'Aşure', 'Lokum', 'Pide', 'Köfte',
      'Adana kebap', 'Çiğ köfte', 'Kokoreç', 'Midye dolma', 'Hünkâr beğendi', 'İmam bayıldı', 'Kısır', 'Cacık', 'Ayran', 'Türk kahvesi',
      'Çay', 'Salep', 'Boza', 'Gözleme', 'Tantuni', 'Hamsi tava', 'Pizza', 'Hamburger', 'Makarna', 'Sushi',
      'Patates kızartması', 'Sosisli sandviç', 'Krep', 'Waffle', 'Pankek', 'Dondurma', 'Çikolata', 'Patlamış mısır', 'Pamuk şeker', 'Limonata',
      'Karpuz', 'Muz', 'Mantar', 'Omlet', 'Tost', 'Kumpir', 'Kestane kebap', 'Pişmaniye', 'Su böreği', 'Tavuk şiş',
    ],
  },
  {
    id: 'eylem',
    ad: 'Eylemler',
    emoji: '🏃',
    kelimeler: [
      'Bisiklete binmek', 'Diş fırçalamak', 'Yüzmek', 'Dans etmek', 'Uyumak', 'Horlamak', 'Hapşırmak', 'Esnemek', 'Ağlamak', 'Gülmek',
      'Koşmak', 'Zıplamak', 'İp atlamak', 'Araba sürmek', 'Yemek pişirmek', 'Bulaşık yıkamak', 'Ütü yapmak', 'Çamaşır asmak', 'Kitap okumak', 'Mektup yazmak',
      'Resim yapmak', 'Şarkı söylemek', 'Gitar çalmak', 'Davul çalmak', 'Selfie çekmek', 'Balık tutmak', 'Ağaca tırmanmak', 'Kayak yapmak', 'Paten kaymak', 'Kartopu oynamak',
      'Yoga yapmak', 'Ağırlık kaldırmak', 'Makyaj yapmak', 'Tıraş olmak', 'Saç taramak', 'Ayakkabı bağlamak', 'Kravat bağlamak', 'Hediye paketlemek', 'Pasta kesmek', 'Mum üflemek',
      'Çadır kurmak', 'Kamp ateşi yakmak', 'Bavul hazırlamak', 'Taksi çağırmak', 'Otostop çekmek', 'Kapı çalmak', 'Telefonla konuşmak', 'Mesaj yazmak', 'Fotoğraf çekmek', 'Halay çekmek',
      'Göbek atmak', 'Sakız çiğnemek', 'Karpuz kesmek', 'Çiçek sulamak', 'Köpek gezdirmek', 'Bebek uyutmak', 'Masa kurmak', 'Futbol oynamak', 'Tavla oynamak', 'Yer silmek',
    ],
  },
  {
    id: 'esya',
    ad: 'Eşyalar',
    emoji: '🧸',
    kelimeler: [
      'Şemsiye', 'Makas', 'Çekiç', 'Tornavida', 'Diş fırçası', 'Tarak', 'Ayna', 'Fön makinesi', 'Ütü', 'Süpürge',
      'Buzdolabı', 'Çamaşır makinesi', 'Televizyon', 'Kumanda', 'Cep telefonu', 'Gözlük', 'Kol saati', 'Cüzdan', 'Anahtar', 'Kilit',
      'Fener', 'Ampul', 'Yastık', 'Battaniye', 'Çaydanlık', 'Tencere', 'Tava', 'Kepçe', 'Çatal', 'Kaşık',
      'Oklava', 'Rende', 'Termos', 'Sırt çantası', 'Kalem', 'Silgi', 'Cetvel', 'Pergel', 'Zımba', 'Dürbün',
      'Pusula', 'Mikroskop', 'Kulaklık', 'Hoparlör', 'Klavye', 'Bilgisayar', 'Oyuncak ayı', 'Uçurtma', 'Salıncak', 'Merdiven',
      'Kova', 'Hortum', 'Kürek', 'Terlik', 'Eldiven', 'Atkı', 'Şapka', 'Çalar saat', 'Kumbara', 'Mıknatıs',
    ],
  },
  {
    id: 'film',
    ad: 'Filmler ve Diziler',
    emoji: '🎬',
    kelimeler: [
      'Hababam Sınıfı', 'Selvi Boylum Al Yazmalım', 'Tosun Paşa', 'Süt Kardeşler', 'Kibar Feyzo', 'Şaban Oğlu Şaban', 'Neşeli Günler', 'Gora', 'Vizontele', 'Eşkıya',
      'Babam ve Oğlum', 'Yahşi Batı', 'Recep İvedik', 'Organize İşler', 'Kurtlar Vadisi', 'Ezel', 'Avrupa Yakası', 'Yaprak Dökümü', 'Aşk-ı Memnu', 'Muhteşem Yüzyıl',
      'Diriliş Ertuğrul', 'Behzat Ç.', 'Leyla ile Mecnun', 'Çukur', 'Bizimkiler', 'Kara Sevda', 'Arka Sokaklar', 'Titanik', 'Yüzüklerin Efendisi', 'Harry Potter',
      'Yıldız Savaşları', 'Matrix', 'Jurassic Park', 'Karayip Korsanları', 'Aslan Kral', 'Buz Devri', 'Shrek', 'Karlar Ülkesi', 'Örümcek Adam', 'Batman',
      'Süpermen', 'Avatar', 'Baba', 'Esaretin Bedeli', 'Forrest Gump', 'Rocky', 'Terminatör', 'Hızlı ve Öfkeli', 'Kayıp Balık Nemo', 'Oyuncak Hikâyesi',
      'Evde Tek Başına', 'Taht Oyunları', 'Friends', 'Squid Game', 'La Casa de Papel', 'Çalıkuşu', 'Kuzey Güney', 'Hayat Bilgisi', 'Cennet Mahallesi', 'Ayla',
    ],
  },
  {
    id: 'yer',
    ad: 'Ünlü Yerler',
    emoji: '🗼',
    kelimeler: [
      'Galata Kulesi', 'Kız Kulesi', 'Ayasofya', 'Sultanahmet Camii', 'Topkapı Sarayı', 'Kapadokya', 'Pamukkale', 'Efes Antik Kenti', 'Nemrut Dağı', 'Ağrı Dağı',
      'Sümela Manastırı', 'Anıtkabir', 'Boğaziçi Köprüsü', 'Kapalıçarşı', 'Truva Atı', 'Ölüdeniz', 'Uzungöl', 'Peri Bacaları', 'Göbeklitepe', 'Mevlana Müzesi',
      'Dolmabahçe Sarayı', 'Taksim Meydanı', 'İzmir Saat Kulesi', 'Eyfel Kulesi', 'Özgürlük Heykeli', 'Çin Seddi', 'Mısır Piramitleri', 'Sfenks', 'Kolezyum', 'Pisa Kulesi',
      'Big Ben', 'Tac Mahal', 'Niagara Şelalesi', 'Büyük Kanyon', 'Everest', 'Amazon Ormanları', 'Sahra Çölü', 'Venedik', 'Paris', 'Londra',
      'New York', 'Roma', 'Tokyo', 'Las Vegas', 'Hollywood', 'Disneyland', 'Machu Picchu', 'Kurtarıcı İsa Heykeli', 'Sidney Opera Binası', 'Kuzey Kutbu',
      'Antarktika', 'Maldivler', 'Hawaii', 'Alp Dağları', 'Bodrum', 'Antalya', 'Trabzon', 'Amsterdam', 'Dubai', 'Kâbe',
    ],
  },
  {
    id: 'deyim',
    ad: 'Deyimler',
    emoji: '🗣️',
    kelimeler: [
      'Etekleri zil çalmak', 'Kulak misafiri olmak', 'Ağzı kulaklarına varmak', 'Burnu havada olmak', 'Pire için yorgan yakmak', 'Kılı kırk yarmak', 'Dili tutulmak', 'Kafayı yemek', 'Eli kulağında', 'Çam devirmek',
      'Dut yemiş bülbül', 'Ağzı açık kalmak', 'Burnundan solumak', 'Tepesi atmak', 'Küplere binmek', 'Pabucu dama atılmak', 'Göz boyamak', 'Kulağına kar suyu kaçırmak', 'Yüreği ağzına gelmek', 'Elini taşın altına koymak',
      'Ayvayı yemek', 'Armut piş ağzıma düş', 'Atı alan Üsküdar\'ı geçti', 'Balık hafızalı olmak', 'Kırk dereden su getirmek', 'Ağzından baklayı çıkarmak', 'Kazan kaldırmak', 'Kafa ütülemek', 'Havalara uçmak', 'Kabına sığmamak',
      'Kafası kazan olmak', 'Ateşle oynamak', 'Bir taşla iki kuş vurmak', 'Yangından mal kaçırır gibi', 'Eli ayağına dolaşmak', 'Gözünü budaktan sakınmamak', 'Kervan yolda düzülür', 'Sudan çıkmış balığa dönmek', 'Ağzının payını almak', 'Saman altından su yürütmek',
      'Ayağını denk almak', 'Kulak asmamak', 'Gözü kara', 'Dalga geçmek', 'Pot kırmak', 'Zıvanadan çıkmak', 'Etekleri tutuşmak', 'Gözü dönmek', 'Burnunun dikine gitmek', 'Kafasında şimşek çakmak',
      'Yerin dibine girmek', 'İpe un sermek', 'Dokuz doğurmak', 'Pişmiş kelle gibi sırıtmak', 'Sinek avlamak', 'Kuş uçmaz kervan geçmez', 'Taş kesilmek', 'Diken üstünde olmak', 'Nabzına göre şerbet vermek', 'Pireyi deve yapmak',
    ],
  },
]);

export function paketById(id) {
  return PAKETLER.find((p) => p.id === id) || null;
}
