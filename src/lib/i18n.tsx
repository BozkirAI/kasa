import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { PasswordHealthItem, ThemePresetId } from "../types/vault";

export type Locale = "tr" | "en";

export const LOCALE_STORAGE_KEY = "bozkiredu-kasa-locale";

const tr = {
  // Document meta
  "doc.title":
    "KonPLR — BozkırEdu Sıfır-Bilgi AES-256-GCM Parola Yöneticisi ve Canlı 2FA",
  "doc.description":
    "KonPLR (BozkırEdu Kasa): Ücretsiz, reklamsız, sunucusuz ve sıfır ağ bağlantılı Sıfır-Bilgi Web Crypto AES-256-GCM parola yöneticisi, canlı RFC 6238 2FA (TOTP) doğrulayıcı, parola sağlık röntgeni ve yerel .bkenc dosya şifreleyici.",

  // Common & Nav
  "common.skipToContent": "Ana içeriğe atla",
  "common.skipToWorkspace": "Çalışma alanına atla",
  "common.homeAria": "BozkırEdu KonPLR Ana Sayfa",
  "common.copy": "Kopyala",
  "common.copied": "Kopyalandı",
  "common.show": "Göster",
  "common.hide": "Gizle",
  "common.cancel": "Vazgeç",
  "common.close": "İptal",
  "common.ok": "Tamam",
  "common.open": "Aç",
  "common.lowRam": "Düşük RAM",
  "common.lowRamEnableTitle": "Animasyonsuz / Düşük RAM modunu aç",
  "common.lowRamDisableTitle": "Animasyonları tekrar aç",
  "common.themeToggleAria": "Tema değiştir",
  "common.themeToggleTitle": "Aydınlık / OLED Siyah tema geçişi",
  "common.langSwitchAria": "Dili İngilizce yap",
  "common.langSwitchTitle": "Switch language to English",
  "common.all": "Tümü",
  "common.folderGeneral": "Genel",

  // Strength labels
  "strength.veryWeak": "Çok Zayıf",
  "strength.weak": "Zayıf",
  "strength.fair": "Orta",
  "strength.strong": "Güçlü",
  "strength.veryStrong": "Çok Güçlü",

  // Themes
  "theme.bw-dark.name": "OLED Siyah",
  "theme.bw-dark.desc": "Saf OLED siyah zemin, keskin beyaz kontrast",
  "theme.bw-light.name": "Beyaz / Siyah",
  "theme.bw-light.desc": "Saf monokrom aydınlık, editoryal yüksek keskinlik",
  "theme.paper.name": "Sıcak Kâğıt",
  "theme.paper.desc": "Göz yormayan krem kâğıt ve koyu mürekkep kontrastı",
  "theme.terminal.name": "Kripto Terminal",
  "theme.terminal.desc": "Antrasit güvenlik konsolu ve yumuşak fosfor vurgusu",

  // Gate / Landing
  "gate.fileEncryptorBtn": "Dosya Şifreleyici",
  "gate.fileEncryptorAria": "Bağımsız .bkenc dosya şifreleyici",
  "gate.badgeZeroNet": "connect-src 'self' · 0 Dış Ağ · MIT",
  "gate.badgeEcosystem": "BozkırEdu Ekosistemi",
  "gate.heroLead": "KonPLR ile sıfır-bilgi ve ",
  "gate.heroEmphasis": "kriptografik",
  "gate.heroTail": " parola kasan",
  "gate.heroSub":
    "BozkırEdu ekosisteminin açık kaynak kasası KonPLR; parolalarını, 2FA (TOTP) doğrulama kodlarını ve özel dosyalarını yalnızca tarayıcının yerleşik Web Crypto motoruyla cihazında şifreler. Hesap, bulut, reklam ve dış ağ isteği yoktur.",
  "gate.formTitleImported": "Taşınabilir Kasa: {name}",
  "gate.formTitleUnlock": "Kasanın Kilidini Aç",
  "gate.formTitleCreate": "Yeni Sıfır-Bilgi Kasası Kur",
  "gate.vaultNameLabel": "Kasa Adı",
  "gate.vaultNamePlaceholder": "Örn. Kişisel Kasam",
  "gate.defaultVaultName": "Kişisel Kasam",
  "gate.masterPasswordLabel": "Ana Parola *",
  "gate.masterPasswordPlaceholderUnlock": "Ana parolanı gir",
  "gate.masterPasswordPlaceholderCreate":
    "En az 10 karakterli güçlü ana parola belirle",
  "gate.masterPasswordShowAria": "Ana parolayı göster",
  "gate.masterPasswordHideAria": "Ana parolayı gizle",
  "gate.confirmPasswordLabel": "Ana Parolayı Doğrula *",
  "gate.confirmPasswordPlaceholder": "Ana parolayı tekrar yaz",
  "gate.submitDeriving": "PBKDF2 600.000 Tur Türetiliyor…",
  "gate.submitUnlock": "Kasayı Aç",
  "gate.submitCreate": "Kasayı Şifrele ve Kur",
  "gate.demoButton": "Örnek Demo Kasasını İncele",
  "gate.openBkvault": ".bkvault Dosyası Aç",
  "gate.resetLocal": "Yerel kasayı sıfırla",
  "gate.resetConfirmQuestion": "Yerel kasa silinsin mi?",
  "gate.resetConfirmYes": "Evet, Sıfırla",
  "gate.errEmptyPw": "Devam etmek için ana parolanı yazmalısın.",
  "gate.errWrongPw":
    "Ana parola doğrulanamadı. Büyük/küçük harf durumunu kontrol edip tekrar dene.",
  "gate.errShortPw":
    "Ana parola güvenliği için en az 10 karakter belirlemelisin.",
  "gate.errMismatchPw": "İki ana parola alanı eşleşmiyor.",
  "gate.errCreate": "Yeni kasa oluşturulamadı.",
  "gate.errInvalidBkvault":
    "Bu dosya geçerli bir BozkırEdu .bkvault kasası değil.",
  "gate.errReadBkvault": ".bkvault dosyası okunamadı. Dosya bozulmuş olabilir.",
  "gate.sealLabel": "Kriptografik Mühür",
  "gate.dialDeriving": "ANAHTAR TÜRETİLİYOR",
  "gate.dialUnlocked": "DOĞRULANDI",
  "gate.dialError": "DOĞRULAMA HATASI",
  "gate.dialSealed": "YEREL KASA MÜHÜRLÜ",
  "gate.dialReady": "KİLİTLİ · HAZIR",
  "gate.specKdf": "Anahtar Türetme",
  "gate.specCipher": "Şifreleme",
  "gate.specSaltIv": "Salt / IV",
  "gate.specNet": "Dış Ağ Politikası",
  "gate.specNetVal": "connect-src 'self' (0 Dış Ağ)",
  "gate.promoTitle": "Bağımsız Yerel Dosya Şifreleyici (.bkenc)",
  "gate.promoSub": "Kasa kurmadan PDF, ZIP veya yedek dosyalarını şifrele.",
  "gate.manifestoTitle": "Güvenlik Manifestosu ve Teknik Mimari",
  "gate.manifestoSub":
    "KonPLR (BozkırEdu Kasa), verini korumak için gizli bir sunucuya değil denetlenebilir tarayıcı kriptografisine dayanır.",
  "gate.m1Title": "Standart Web Crypto API (crypto.subtle)",
  "gate.m1Body":
    "Ana parolan 16 bayt rastgele salt ile 600.000 iterasyonlu PBKDF2-HMAC-SHA256’dan geçirilerek dışa aktarılamaz (extractable: false) 256-bit AES-GCM anahtarına dönüştürülür. Her kayıtta taze 12 bayt IV üretilir ve zarf başlığı AAD olarak doğrulanır.",
  "gate.m2Title": "Anında Bellek Temizliği ve Hareketsizlik Kilidi",
  "gate.m2Body":
    "Ana parola ve türetilmiş anahtar diske hiç yazılmaz. Seçtiğin süre boyunca (1, 2, 5 veya 15 dk) işlem yapılmazsa ya da Ctrl+L basıldığında bellekteki çözülmüş kayıtlar anında sıfırlanır.",
  "gate.m3Title": "CSP connect-src 'self' ile Sıfır Dış Veri Sızıntısı",
  "gate.m3Body":
    "Cloudflare Pages güvenlik başlıkları ve uygulama mimarisi hiçbir harici API, analitik, CDN fontu veya yapay zekâ bağlantısı içermez. Sayfa bağlamında dışarıya tek bayt gönderilmesi tarayıcı düzeyinde engellenir.",
  "gate.m4Title": "Taşınabilir .bkvault, .bkenc ve Çevrimdışı PWA",
  "gate.m4Body":
    "Tüm kasanı şifreli .bkvault dosyası olarak yedekleyip başka bir bilgisayarda çakışmasız birleştirebilir, Chrome veya Bitwarden CSV dışa aktarımlarını yerel olarak içe alabilir ve Service Worker sayesinde internetsiz çalışabilirsin.",
  "gate.footerLeft":
    "KonPLR · BozkırEdu Kasa (kasa.bozkiredu.org) · Geliştirici: Deniz Çınar Güven (BozkırAI / BozkırEdu)",
  "gate.footerRight": "MIT Lisansı · %100 Yerel & Çevrimdışı",
  "gate.privacyLink": "Gizlilik & KVKK ↗",

  // Workspace
  "ws.demoBannerStrong": "Demo Modu (Yalnızca Bellekte):",
  "ws.demoBannerText":
    "Örnek verilerle tüm kasa, canlı 2FA ve sağlık röntgenini inceliyorsun. Değişiklikler diske kaydedilmez.",
  "ws.demoExitBtn": "Kendi Kasanı Kur",
  "ws.autoLockTitle": "Hareketsizlik otomatik kilit sayacı",
  "ws.lockBtn": "Kilitle",
  "ws.lockTitle": "Belleği temizle ve anında kilitle (Ctrl+L)",
  "ws.lockReasonManual": "Manuel kilit",
  "ws.lockReasonShortcut": "Ctrl+L kısayolu",
  "ws.lockReasonIdle": "{min} dk hareketsizlik",
  "ws.lockReasonDemoExit": "Demo modundan çıkış",
  "ws.toolsAria": "Kasa araç sekmeleri",
  "ws.tabVault": "Kasa",
  "ws.tabTotp": "Canlı 2FA",
  "ws.tabHealth": "Sağlık Röntgeni",
  "ws.tabGenerator": "Parola Üretici",
  "ws.tabFiles": "Dosya Şifreleyici",
  "ws.tabTransfer": "Aktarım & Ayarlar",
  "ws.entriesHeading": "Şifreli Kayıtlar",
  "ws.entriesSub": "Anlık bellek içi arama · Tüm alanlar AES-256-GCM korumalı",
  "ws.newEntryBtn": "Yeni Kayıt",
  "ws.searchPlaceholder": "Başlık, kullanıcı, etiket veya not ara…",
  "ws.searchAria": "Kasa kayıtlarında ara",
  "ws.catAria": "Kayıt kategorisi filtresi",
  "ws.catAll": "Tümü",
  "ws.catFavorites": "Favoriler",
  "ws.catLogin": "Giriş",
  "ws.catNote": "Notlar",
  "ws.catCard": "Kart / IBAN",
  "ws.catWifi": "Wi-Fi / SSH",
  "ws.folderAria": "Klasör filtresi",
  "ws.emptyVaultTitle": "Kasan henüz boş",
  "ws.emptySearchTitle": "Aramana uyan kayıt bulunamadı",
  "ws.emptyVaultSub":
    "İlk giriş hesabını, güvenli notunu, kart/IBAN bilgisini veya Wi-Fi/SSH anahtarını ekleyebilir ya da Chrome/Bitwarden CSV aktarabilirsin.",
  "ws.emptySearchSub":
    "Filtreleri sıfırlamayı veya farklı bir anahtar kelime denemeyi seçebilirsin.",
  "ws.firstEntryBtn": "İlk Kaydı Ekle",
  "ws.favAddAria": "{title} favorilere ekle",
  "ws.favRemoveAria": "{title} favorilerden çıkar",
  "ws.editEntryAria": "{title} kaydını düzenle",
  "ws.secretShowAria": "{title} gizli bilgisini göster",
  "ws.secretHideAria": "{title} gizli bilgisini gizle",
  "ws.secretCopyAria": "{title} parolasını kopyala",
  "ws.secretCopyLabel": "{title} parolası",
  "ws.noteHidden":
    "Şifreli not içeriği gizli — görüntülemek için Göster düğmesine bas.",
  "ws.noteCopyLabel": "{title} notu",
  "ws.ibanCopyLabel": "{title} IBAN",
  "ws.userCopyLabel": "{title} kullanıcı adı",
  "ws.copyUsername": "Kullanıcıyı kopyala",
  "ws.copiedUsername": "Kullanıcı kopyalandı",

  // Clipboard & Lock Curtain
  "clip.clearedTitle": "Pano Temizlendi",
  "clip.copiedTitle": "{label} panoya kopyalandı",
  "clip.clearedSub": "Gizli veri panodan silindi",
  "clip.countingSub": "{sec} sn içinde otomatik temizlenecek",
  "clip.timerOffSub": "Otomatik temizleme kapalı",
  "clip.clearNowBtn": "Temizle",
  "clip.clearNowAria": "Panoyu hemen temizle",
  "curtain.title": "Kasa Kilitlendi",
  "curtain.sub": "{reason} · Bellek temizlendi",

  // TOTP Deck
  "totp.badge": "RFC 6238 · HMAC-SHA1 · 30 sn Pencere",
  "totp.heading": "Canlı 2FA (TOTP) Doğrulayıcı",
  "totp.sub":
    "Tüm tek kullanımlık 6 haneli doğrulama kodları cihazının yerel saatiyle Web Crypto HMAC üzerinden hesaplanır; internet bağlantısı gerekmez.",
  "totp.addBtn": "2FA Anahtarı Ekle",
  "totp.inputLabel": "otpauth:// URI veya Base32 Gizli Anahtar *",
  "totp.inputPlaceholder": "Örn. JBSWY3DPEHPK3PXP veya otpauth://totp/...",
  "totp.titleLabel": "Hesap Başlığı (isteğe bağlı)",
  "totp.titlePlaceholder": "Örn. GitHub · Kişisel",
  "totp.addSubmit": "Kasaya Ekle",
  "totp.defaultTitle": "Yeni 2FA Hesabı",
  "totp.errInvalid": "Geçerli bir Base32 veya otpauth:// URI gir.",
  "totp.emptyTitle": "Henüz 2FA anahtarı yok",
  "totp.emptySub":
    "Bir giriş hesabına TOTP anahtarı ekleyebilir veya yukarıdaki düğmeyle doğrudan otpauth:// URI / Base32 anahtarı girebilirsin.",
  "totp.secondsLeftAria": "{sec} saniye kaldı",
  "totp.copyLabel": "{title} 2FA kodu",
  "totp.copyAria": "{title} 2FA kodunu kopyala",
  "totp.expiringSoon": "Kod yenilenmek üzere (son 5 sn)",
  "totp.digits": "{n} hane",

  // Health X-Ray
  "health.badge": "Yerel Entropi Denetimi · %100 Bellek İçi",
  "health.heading": "Parola Sağlık Röntgeni",
  "health.sub":
    "Kasandaki tüm giriş ve ağ parolaları bit entropisi, tekrar kullanımı ve 180 gün üzeri eskime kriterlerine göre cihaz içinde taranır.",
  "health.scoreUnit": "/ 100 Skor",
  "health.statusGood": "Kasa Sağlığı Yüksek",
  "health.statusMedium": "İyileştirilecek Parolalar Var",
  "health.statusBad": "Kritik Parola Riskleri Bulundu",
  "health.summary":
    "Toplam {count} parola tarandı. Ortalama entropi {bits} bit.",
  "health.target": "Hedef: ≥ 68 bit benzersiz parola",
  "health.cardWeak": "Zayıf",
  "health.cardWeakSub": "< 50 bit entropi",
  "health.cardReused": "Tekrarlanan",
  "health.cardReusedSub": "Ortak parola",
  "health.cardOld": "Eski",
  "health.cardOldSub": "180+ gün önce",
  "health.cardStrong": "Güçlü",
  "health.cardStrongSub": "Benzersiz & taze",
  "health.filterAria": "Parola sağlık filtresi",
  "health.filterAll": "Tümü",
  "health.filterWeak": "Zayıf",
  "health.filterReused": "Tekrar",
  "health.filterOld": "Eski",
  "health.filterStrong": "Güçlü",
  "health.empty": "Bu filtrede gösterilecek kayıt bulunmuyor.",
  "health.tagWeak": "Zayıf entropi",
  "health.tagReused": "{count} hesapta aynı parola",
  "health.tagOld": "{days} günlük parola",
  "health.tagSafe": "Risk saptanmadı",
  "health.editBtn": "Düzenle / Yenile",

  // Generator
  "gen.badge": "crypto.getRandomValues · Sapmasız CSPRNG",
  "gen.heading": "Kriptografik Parola & Kelime Dizisi Üretici",
  "gen.sub":
    "Donanım rastgeleliğiyle yüksek entropili karakter parolaları veya akılda kalıcı Türkçe/İngilizce Diceware kelime dizileri üret.",
  "gen.modeAria": "Parola üretici modu",
  "gen.modeRandom": "Rastgele Karakter",
  "gen.modePassphrase": "Kelime Dizisi (Diceware)",
  "gen.copyLabel": "Üretilen parola",
  "gen.refresh": "Yenile",
  "gen.refreshAria": "Yeni parola üret",
  "gen.strengthAria": "Parola gücü: {label}",
  "gen.useInEntry": "Yeni Giriş Kaydında Kullan",
  "gen.length": "Uzunluk",
  "gen.chars": "{n} karakter",
  "gen.optUpper": "Büyük Harfler (A–Z)",
  "gen.optLower": "Küçük Harfler (a–z)",
  "gen.optNumbers": "Rakamlar (0–9)",
  "gen.optSymbols": "Semboller (!@#$)",
  "gen.optNoAmbiguous": "Benzerleri Hariç Tut (I, l, 1, O, 0)",
  "gen.wordCount": "Kelime Sayısı",
  "gen.words": "{n} kelime",
  "gen.wordlistLang": "Kelime Listesi Dili",
  "gen.langTr": "Türkçe (Örn. bakir-bozkir)",
  "gen.langEn": "İngilizce (Örn. amber-falcon)",
  "gen.separator": "Ayırıcı",
  "gen.sepHyphen": "Tire (-)",
  "gen.sepDot": "Nokta (.)",
  "gen.sepUnderscore": "Alt çizgi (_)",
  "gen.sepSpace": "Boşluk",
  "gen.capitalize": "Baş Harfleri Büyüt",
  "gen.includeNumber": "Sonuna Sayı Ekle (-48)",

  // File Encryptor (.bkenc)
  "file.standaloneBadge": "Kasa Açmadan Kullanılabilir",
  "file.heading": "Yerel Dosya Şifreleyici (.bkenc)",
  "file.sub":
    "PDF, ZIP, fotoğraf veya yedek dosyalarını tarayıcı belleğinde AES-256-GCM ve AAD başlık doğrulamasıyla şifrele. Dosya hiçbir sunucuya yüklenmez; yalnızca kendi cihazında işlenir.",
  "file.modeAria": "Dosya şifreleme modu",
  "file.modeEncrypt": "Şifrele (.bkenc)",
  "file.modeDecrypt": "Çöz",
  "file.backToGate": "Kasa Kapısına Dön",
  "file.rawLocal": "Ham yerel dosya",
  "file.rounds": "{n} tur",
  "file.dropEncrypt": "Şifrelenecek dosyayı buraya sürükle",
  "file.dropDecrypt": "Çözülecek .bkenc dosyasını buraya sürükle",
  "file.dropHint":
    "PDF, ZIP, PNG, DOCX veya herhangi bir ikili dosya desteklenir",
  "file.chooseDifferent": "Farklı Dosya Seç",
  "file.chooseFile": "Dosya Seç",
  "file.pwEncryptLabel": "Dosya Şifreleme Parolası *",
  "file.pwDecryptLabel": "Dosya Çözme Parolası *",
  "file.suggestPhrase": "Güçlü Kelime Dizisi Öner",
  "file.pwEncryptPlaceholder": "Güçlü bir dosya parolası belirle",
  "file.pwDecryptPlaceholder": "Şifrelemede kullandığın parolayı gir",
  "file.pwShowAria": "Parolayı göster",
  "file.pwHideAria": "Parolayı gizle",
  "file.entropyLabel": "Tahmini entropi:",
  "file.confirmLabel": "Parolayı Doğrula",
  "file.confirmPlaceholder": "Aynı parolayı tekrar yaz",
  "file.errNoFile": "Önce şifrelemek veya çözmek istediğin dosyayı seç.",
  "file.errNoPw": "İşlem için bir parola girmelisin.",
  "file.errMismatch": "İki parola alanı birbiriyle eşleşmiyor.",
  "file.statusEncrypting":
    "PBKDF2 (600.000 tur) anahtarı türetiliyor ve AES-256-GCM blokları mühürleniyor…",
  "file.statusDecrypting": "Başlık (AAD) doğrulanıyor ve dosya baytları çözülüyor…",
  "file.statusEncrypted": "Dosya AES-256-GCM ile mühürlendi ({size}).",
  "file.statusDecrypted":
    'Bütünlük doğrulandı. "{name}" kayıpsız geri çözüldü.',
  "file.errGeneric":
    "Dosya işlemi tamamlanamadı. Parolayı ve dosya bütünlüğünü kontrol et.",
  "file.btnEncrypting": "Mühürleniyor…",
  "file.btnEncrypt": "AES-256-GCM ile Şifrele & İndir",
  "file.btnDecrypting": "Doğrulanıyor…",
  "file.btnDecrypt": "Kayıpsız Çöz & İndir",
  "file.downloadAgain": "Tekrar İndir",
  "file.matrixTitle": "Bayt Bloğu Mühürleme Durumu",
  "file.matrixReady": "HAZIR",
  "file.matrixAria": "Şifreleme blok matrisi",
  "file.specTitle": ".bkenc Kapsayıcı Yapısı (40 Bayt AAD Başlık)",
  "file.specMagic": "İmza (0..7)",
  "file.specKdf": "Anahtar Türetme",
  "file.specKdfVal": "PBKDF2-SHA256 · 600.000 tur",
  "file.specSaltIv": "Salt & IV",
  "file.specSaltIvVal": "16 bayt Salt · 12 bayt IV",
  "file.specAuth": "Doğrulama",
  "file.specNamePrivacy": "Dosya Adı Gizliliği",
  "file.specNamePrivacyVal": "Şifreli gövde içinde gizli",

  // Transfer & Settings
  "set.badge": "Taşınabilir .bkvault · CSV Sihirbazı · Güvenlik Ayarları",
  "set.heading": "Aktarım, Yedekleme & Ayarlar",
  "set.bkvaultTitle": "Taşınabilir Şifreli Kasa (.bkvault)",
  "set.bkvaultSub":
    "Tüm kasayı tek bir AES-256-GCM şifreli .bkvault dosyası olarak indirip başka cihazda açabilir veya farklı bir cihazdan gelen yedeği mevcut kasayla çakışmasız birleştirebilirsin.",
  "set.bkvaultExport": ".bkvault Olarak İndir",
  "set.bkvaultImport": ".bkvault Seç ve Birleştir",
  "set.selectedFile": "Seçilen dosya: {name}",
  "set.mergePwLabel": "Bu .bkvault dosyasının ana parolası",
  "set.mergePwPlaceholder": "Yedek dosyasının ana parolası",
  "set.merging": "Çözülüyor…",
  "set.mergeBtn": "Çakışmasız Birleştir",
  "set.errBadBkvault": "Seçilen dosya geçerli bir .bkvault JSON zarfı değil.",
  "set.mergeOk":
    "Birleştirme tamamlandı: {added} yeni eklendi, {updated} güncellendi, {skipped} tekrar atlandı.",
  "set.mergeErr": "Yedek dosyası çözülemedi. Parolayı kontrol et.",
  "set.csvTitle": "Chrome / Bitwarden CSV İçe Aktarma",
  "set.csvSub":
    "Google Chrome, Edge, Brave veya Bitwarden’dan dışa aktardığın standart .csv parola dosyasını tarayıcı içinde yerel olarak ayrıştır ve şifreli kasana aktar. İçe aktarma sonrası ham CSV dosyasını diskten silmeyi unutma.",
  "set.csvBtn": "CSV Dosyası Seç (.csv)",
  "set.csvEmpty": "CSV dosyasında içe aktarılacak geçerli kayıt bulunamadı.",
  "set.csvOk":
    "{source} biçiminden {count} kayıt yerel olarak kasaya aktarıldı.",
  "set.csvErr": "CSV ayrıştırılamadı.",
  "set.perfTitle": "Kilit, Pano & Performans Ayarları",
  "set.autoLockLabel": "Hareketsizlik Otomatik Kilit Süresi",
  "set.minutes": "{n} dk",
  "set.clipTitle": "20 Saniye Otomatik Pano Temizliği",
  "set.clipSub":
    "Parola veya 2FA kopyalandığında 20 sn geri sayıp panoyu siler.",
  "set.lowRamTitle": "Animasyonsuz / Düşük RAM Modu",
  "set.lowRamSub":
    "Tüm geçişleri, bulanıklıkları ve imleç spot ışığını kapatır.",
  "set.langTitle": "Arayüz Dili / Language",
  "set.themeTitle": "BozkırEdu Tema Paleti",
  "set.pwChangeTitle": "Ana Parolayı Değiştir",
  "set.pwCurrent": "Mevcut ana parola",
  "set.pwNew": "Yeni ana parola (en az 10 karakter)",
  "set.pwConfirm": "Yeni ana parolayı doğrula",
  "set.pwShort": "Yeni ana parola en az 10 karakter olmalıdır.",
  "set.pwMismatch": "Yeni parola doğrulaması eşleşmiyor.",
  "set.pwSuccess":
    "Ana parola yeni 16-bayt Salt ve 600.000 PBKDF2 turuyla yenilendi.",
  "set.pwErr": "Ana parola güncellenemedi.",
  "set.pwBtnWorking": "Yeniden Şifreleniyor…",
  "set.pwBtnSubmit": "Anahtar Türet & Güncelle",

  // Entry Editor Modal
  "edit.titleEdit": "Kaydı Düzenle",
  "edit.titleNew": "Yeni Şifreli Kayıt",
  "edit.favAdd": "Favorilere ekle",
  "edit.favRemove": "Favorilerden çıkar",
  "edit.closeAria": "Pencereyi kapat",
  "edit.typeAria": "Kayıt türü",
  "edit.typeLogin": "Giriş Hesabı",
  "edit.typeNote": "Güvenli Not",
  "edit.typeCard": "Kart / IBAN",
  "edit.typeWifi": "Wi-Fi / SSH",
  "edit.fieldTitle": "Başlık *",
  "edit.fieldTitlePh": "Örn. GitHub · Kişisel",
  "edit.fieldFolder": "Klasör",
  "edit.fieldFolderPh": "Örn. Geliştirme, Eğitim, Finans",
  "edit.fieldUrl": "Web Adresi (URL)",
  "edit.fieldUsername": "Kullanıcı Adı / E-Posta",
  "edit.fieldPassword": "Parola",
  "edit.fieldPasswordPh": "Parolayı yaz veya üret",
  "edit.genStrongPw": "Güçlü Parola Üret",
  "edit.fieldTotp": "2FA / TOTP Gizli Anahtarı (Base32 veya otpauth:// URI)",
  "edit.fieldTotpPh": "İsteğe bağlı: JBSWY3DPEHPK3PXP",
  "edit.fieldBank": "Banka / Kurum",
  "edit.fieldHolder": "Kart Sahibi",
  "edit.fieldCardNum": "Kart Numarası",
  "edit.fieldExpiry": "SKT",
  "edit.fieldCvv": "CVV",
  "edit.fieldIban": "IBAN",
  "edit.fieldSsid": "Wi-Fi Ağ Adı (SSID)",
  "edit.fieldWifiSec": "Güvenlik / Anahtar Türü",
  "edit.fieldWifiPass": "Ağ / Anahtar Parolası",
  "edit.fieldSshHost": "SSH Hedef (user@host:port)",
  "edit.fieldSshKey": "SSH Anahtarı / Parmak İzi",
  "edit.fieldTags": "Etiketler (virgülle ayır)",
  "edit.fieldTagsPh": "kod, 2fa, yedek",
  "edit.fieldNoteBody": "Şifreli Not İçeriği",
  "edit.fieldNotes": "Notlar",
  "edit.fieldNotesPh": "Bu alandaki tüm metin AES-256-GCM ile şifrelenir.",
  "edit.errTitle": "Kayıt için bir başlık yazmalısın.",
  "edit.errTotp": "2FA / TOTP hatası: {msg}",
  "edit.deleteQuestion": "Kalıcı olarak silinsin mi?",
  "edit.deleteYes": "Evet, Sil",
  "edit.deleteBtn": "Kaydı Sil",
  "edit.saveBtn": "Şifrele ve Kaydet",
} as const;

export type TranslationKey = keyof typeof tr;

const en: Record<TranslationKey, string> = {
  // Document meta
  "doc.title":
    "KonPLR — BozkırEdu Zero-Knowledge AES-256-GCM Password Manager & Live 2FA",
  "doc.description":
    "KonPLR (BozkırEdu Kasa): Free, ad-free, serverless, zero-network Zero-Knowledge Web Crypto AES-256-GCM password manager, live RFC 6238 2FA (TOTP) authenticator, password health X-Ray, and local .bkenc file encryptor.",

  // Common & Nav
  "common.skipToContent": "Skip to main content",
  "common.skipToWorkspace": "Skip to workspace",
  "common.homeAria": "BozkırEdu KonPLR Home",
  "common.copy": "Copy",
  "common.copied": "Copied",
  "common.show": "Show",
  "common.hide": "Hide",
  "common.cancel": "Cancel",
  "common.close": "Cancel",
  "common.ok": "Done",
  "common.open": "Open",
  "common.lowRam": "Low RAM",
  "common.lowRamEnableTitle": "Enable Low-RAM / No-Animations mode",
  "common.lowRamDisableTitle": "Re-enable animations",
  "common.themeToggleAria": "Toggle theme",
  "common.themeToggleTitle": "Switch Light / OLED Dark theme",
  "common.langSwitchAria": "Switch language to Turkish",
  "common.langSwitchTitle": "Dili Türkçe yap",
  "common.all": "All",
  "common.folderGeneral": "General",

  // Strength labels
  "strength.veryWeak": "Very Weak",
  "strength.weak": "Weak",
  "strength.fair": "Fair",
  "strength.strong": "Strong",
  "strength.veryStrong": "Very Strong",

  // Themes
  "theme.bw-dark.name": "OLED Dark",
  "theme.bw-dark.desc": "Pure OLED black canvas with crisp white contrast",
  "theme.bw-light.name": "White / Black",
  "theme.bw-light.desc": "Pure monochrome light editorial contrast",
  "theme.paper.name": "Warm Paper",
  "theme.paper.desc": "Easy-on-the-eyes cream paper and deep ink",
  "theme.terminal.name": "Crypto Terminal",
  "theme.terminal.desc": "Dark anthracite security console with subtle phosphor",

  // Gate / Landing
  "gate.fileEncryptorBtn": "File Encryptor",
  "gate.fileEncryptorAria": "Standalone .bkenc file encryptor",
  "gate.badgeZeroNet": "connect-src 'self' · 0 External · MIT",
  "gate.badgeEcosystem": "BozkırEdu Ecosystem",
  "gate.heroLead": "Zero-knowledge, ",
  "gate.heroEmphasis": "cryptographic",
  "gate.heroTail": " vault with KonPLR",
  "gate.heroSub":
    "KonPLR is the open-source vault of the BozkırEdu ecosystem. Your passwords, 2FA (TOTP) codes, and private files are encrypted locally using the browser's built-in Web Crypto API. No accounts, no cloud, no ads, and zero external requests.",
  "gate.formTitleImported": "Portable Vault: {name}",
  "gate.formTitleUnlock": "Unlock Your Vault",
  "gate.formTitleCreate": "Create a Zero-Knowledge Vault",
  "gate.vaultNameLabel": "Vault Name",
  "gate.vaultNamePlaceholder": "e.g. Personal Vault",
  "gate.defaultVaultName": "Personal Vault",
  "gate.masterPasswordLabel": "Master Password *",
  "gate.masterPasswordPlaceholderUnlock": "Enter your master password",
  "gate.masterPasswordPlaceholderCreate":
    "Choose a strong master password (min 10 chars)",
  "gate.masterPasswordShowAria": "Show master password",
  "gate.masterPasswordHideAria": "Hide master password",
  "gate.confirmPasswordLabel": "Confirm Master Password *",
  "gate.confirmPasswordPlaceholder": "Re-enter your master password",
  "gate.submitDeriving": "Deriving PBKDF2 600,000 Rounds…",
  "gate.submitUnlock": "Unlock Vault",
  "gate.submitCreate": "Encrypt & Create Vault",
  "gate.demoButton": "Explore Demo Vault",
  "gate.openBkvault": "Open .bkvault File",
  "gate.resetLocal": "Reset local vault",
  "gate.resetConfirmQuestion": "Delete local vault?",
  "gate.resetConfirmYes": "Yes, Reset",
  "gate.errEmptyPw": "Enter your master password to continue.",
  "gate.errWrongPw":
    "Master password verification failed. Check capitalization and try again.",
  "gate.errShortPw":
    "Use at least 10 characters for your master password.",
  "gate.errMismatchPw": "The two password fields do not match.",
  "gate.errCreate": "Could not create a new vault.",
  "gate.errInvalidBkvault":
    "This file is not a valid BozkırEdu .bkvault container.",
  "gate.errReadBkvault":
    "Could not read the .bkvault file. It may be corrupted.",
  "gate.sealLabel": "Cryptographic Seal",
  "gate.dialDeriving": "DERIVING KEY",
  "gate.dialUnlocked": "VERIFIED",
  "gate.dialError": "AUTH FAILED",
  "gate.dialSealed": "LOCAL VAULT SEALED",
  "gate.dialReady": "LOCKED · READY",
  "gate.specKdf": "Key Derivation",
  "gate.specCipher": "Cipher",
  "gate.specSaltIv": "Salt / IV",
  "gate.specNet": "Network Policy",
  "gate.specNetVal": "connect-src 'self' (0 External)",
  "gate.promoTitle": "Standalone Local File Encryptor (.bkenc)",
  "gate.promoSub": "Encrypt PDFs, ZIPs, or backups without creating a vault.",
  "gate.manifestoTitle": "Security Manifesto & Technical Architecture",
  "gate.manifestoSub":
    "KonPLR (BozkırEdu Kasa) relies on auditable browser cryptography rather than trusting a remote server.",
  "gate.m1Title": "Standard Web Crypto API (crypto.subtle)",
  "gate.m1Body":
    "Your master password runs through 600,000 iterations of PBKDF2-HMAC-SHA256 with a random 16-byte salt to derive a non-extractable (extractable: false) 256-bit AES-GCM key. Every write generates a fresh 12-byte IV and authenticates the envelope header via AAD.",
  "gate.m2Title": "Instant Memory Wipe & Inactivity Auto-Lock",
  "gate.m2Body":
    "The master password and derived key are never written to disk. After your chosen idle period (1, 2, 5, or 15 min) or on pressing Ctrl+L, decrypted entries and key references are cleared immediately from memory.",
  "gate.m3Title": "Zero External Data Leakage via CSP connect-src 'self'",
  "gate.m3Body":
    "Cloudflare Pages security headers and app architecture contain zero external APIs, analytics, CDN fonts, or AI endpoints. Sending a single byte off-device is blocked at the browser policy level.",
  "gate.m4Title": "Portable .bkvault, .bkenc & Offline PWA",
  "gate.m4Body":
    "Export your entire vault as an encrypted .bkvault file to open or conflict-free merge on another device, import Chrome or Bitwarden CSV exports locally, and work completely offline via Service Worker.",
  "gate.footerLeft":
    "KonPLR · BozkırEdu Kasa (kasa.bozkiredu.org) · Developer: Deniz Çınar Güven (BozkırAI / BozkırEdu)",
  "gate.footerRight": "MIT License · 100% Local & Offline",
  "gate.privacyLink": "Privacy Policy ↗",

  // Workspace
  "ws.demoBannerStrong": "Demo Mode (Memory Only):",
  "ws.demoBannerText":
    "You are exploring sample entries, live 2FA, and Health X-Ray in memory. Changes are never saved to disk.",
  "ws.demoExitBtn": "Create Your Own Vault",
  "ws.autoLockTitle": "Inactivity auto-lock countdown",
  "ws.lockBtn": "Lock",
  "ws.lockTitle": "Wipe memory and lock immediately (Ctrl+L)",
  "ws.lockReasonManual": "Manual lock",
  "ws.lockReasonShortcut": "Ctrl+L shortcut",
  "ws.lockReasonIdle": "{min} min inactivity",
  "ws.lockReasonDemoExit": "Exited demo mode",
  "ws.toolsAria": "Vault tool tabs",
  "ws.tabVault": "Vault",
  "ws.tabTotp": "Live 2FA",
  "ws.tabHealth": "Health X-Ray",
  "ws.tabGenerator": "Generator",
  "ws.tabFiles": "File Encryptor",
  "ws.tabTransfer": "Transfer & Settings",
  "ws.entriesHeading": "Encrypted Entries",
  "ws.entriesSub": "Instant in-memory search · All fields protected with AES-256-GCM",
  "ws.newEntryBtn": "New Entry",
  "ws.searchPlaceholder": "Search title, username, tags, or notes…",
  "ws.searchAria": "Search vault entries",
  "ws.catAria": "Entry category filter",
  "ws.catAll": "All",
  "ws.catFavorites": "Favorites",
  "ws.catLogin": "Logins",
  "ws.catNote": "Notes",
  "ws.catCard": "Cards / IBAN",
  "ws.catWifi": "Wi-Fi / SSH",
  "ws.folderAria": "Folder filter",
  "ws.emptyVaultTitle": "Your vault is empty",
  "ws.emptySearchTitle": "No matching entries found",
  "ws.emptyVaultSub":
    "Add your first login, secure note, card/IBAN, or Wi-Fi/SSH key, or import a Chrome/Bitwarden CSV locally.",
  "ws.emptySearchSub":
    "Try clearing filters or searching with a different keyword.",
  "ws.firstEntryBtn": "Add First Entry",
  "ws.favAddAria": "Add {title} to favorites",
  "ws.favRemoveAria": "Remove {title} from favorites",
  "ws.editEntryAria": "Edit {title}",
  "ws.secretShowAria": "Show {title} secret",
  "ws.secretHideAria": "Hide {title} secret",
  "ws.secretCopyAria": "Copy {title} password",
  "ws.secretCopyLabel": "{title} password",
  "ws.noteHidden": "Encrypted note hidden — click Show to reveal.",
  "ws.noteCopyLabel": "{title} note",
  "ws.ibanCopyLabel": "{title} IBAN",
  "ws.userCopyLabel": "{title} username",
  "ws.copyUsername": "Copy username",
  "ws.copiedUsername": "Username copied",

  // Clipboard & Lock Curtain
  "clip.clearedTitle": "Clipboard Cleared",
  "clip.copiedTitle": "{label} copied to clipboard",
  "clip.clearedSub": "Secret data wiped from clipboard",
  "clip.countingSub": "Auto-clearing in {sec}s",
  "clip.timerOffSub": "Auto-clear is disabled",
  "clip.clearNowBtn": "Clear",
  "clip.clearNowAria": "Clear clipboard now",
  "curtain.title": "Vault Locked",
  "curtain.sub": "{reason} · Memory wiped",

  // TOTP Deck
  "totp.badge": "RFC 6238 · HMAC-SHA1 · 30s Window",
  "totp.heading": "Live 2FA (TOTP) Authenticator",
  "totp.sub":
    "All 6-digit one-time verification codes are computed locally via Web Crypto HMAC using your device clock. No internet required.",
  "totp.addBtn": "Add 2FA Key",
  "totp.inputLabel": "otpauth:// URI or Base32 Secret Key *",
  "totp.inputPlaceholder": "e.g. JBSWY3DPEHPK3PXP or otpauth://totp/...",
  "totp.titleLabel": "Account Title (optional)",
  "totp.titlePlaceholder": "e.g. GitHub · Personal",
  "totp.addSubmit": "Add to Vault",
  "totp.defaultTitle": "New 2FA Account",
  "totp.errInvalid": "Enter a valid Base32 secret or otpauth:// URI.",
  "totp.emptyTitle": "No 2FA keys yet",
  "totp.emptySub":
    "Attach a TOTP secret to any login entry or add an otpauth:// URI / Base32 key directly above.",
  "totp.secondsLeftAria": "{sec} seconds remaining",
  "totp.copyLabel": "{title} 2FA code",
  "totp.copyAria": "Copy {title} 2FA code",
  "totp.expiringSoon": "Code rotating soon (last 5s)",
  "totp.digits": "{n} digits",

  // Health X-Ray
  "health.badge": "Local Entropy Audit · 100% In-Memory",
  "health.heading": "Password Health X-Ray",
  "health.sub":
    "Every login and network password in your vault is scanned locally for bit entropy, password reuse, and age over 180 days.",
  "health.scoreUnit": "/ 100 Score",
  "health.statusGood": "Vault Health Is Strong",
  "health.statusMedium": "Some Passwords Need Attention",
  "health.statusBad": "Critical Password Risks Found",
  "health.summary":
    "Scanned {count} passwords. Average entropy is {bits} bits.",
  "health.target": "Target: ≥ 68 bits unique password",
  "health.cardWeak": "Weak",
  "health.cardWeakSub": "< 50 bits entropy",
  "health.cardReused": "Reused",
  "health.cardReusedSub": "Shared password",
  "health.cardOld": "Old",
  "health.cardOldSub": "180+ days old",
  "health.cardStrong": "Strong",
  "health.cardStrongSub": "Unique & fresh",
  "health.filterAria": "Password health filter",
  "health.filterAll": "All",
  "health.filterWeak": "Weak",
  "health.filterReused": "Reused",
  "health.filterOld": "Old",
  "health.filterStrong": "Strong",
  "health.empty": "No entries match this filter.",
  "health.tagWeak": "Weak entropy",
  "health.tagReused": "Same password in {count} accounts",
  "health.tagOld": "{days} days old",
  "health.tagSafe": "No issues found",
  "health.editBtn": "Edit / Rotate",

  // Generator
  "gen.badge": "crypto.getRandomValues · Unbiased CSPRNG",
  "gen.heading": "Cryptographic Password & Passphrase Generator",
  "gen.sub":
    "Generate high-entropy character passwords or memorable Turkish/English Diceware passphrases backed by hardware randomness.",
  "gen.modeAria": "Password generator mode",
  "gen.modeRandom": "Random Characters",
  "gen.modePassphrase": "Passphrase (Diceware)",
  "gen.copyLabel": "Generated password",
  "gen.refresh": "Regenerate",
  "gen.refreshAria": "Generate new password",
  "gen.strengthAria": "Password strength: {label}",
  "gen.useInEntry": "Use in New Login Entry",
  "gen.length": "Length",
  "gen.chars": "{n} characters",
  "gen.optUpper": "Uppercase (A–Z)",
  "gen.optLower": "Lowercase (a–z)",
  "gen.optNumbers": "Numbers (0–9)",
  "gen.optSymbols": "Symbols (!@#$)",
  "gen.optNoAmbiguous": "Exclude Ambiguous (I, l, 1, O, 0)",
  "gen.wordCount": "Word Count",
  "gen.words": "{n} words",
  "gen.wordlistLang": "Wordlist Language",
  "gen.langTr": "Turkish (e.g. bakir-bozkir)",
  "gen.langEn": "English (e.g. amber-falcon)",
  "gen.separator": "Separator",
  "gen.sepHyphen": "Hyphen (-)",
  "gen.sepDot": "Dot (.)",
  "gen.sepUnderscore": "Underscore (_)",
  "gen.sepSpace": "Space",
  "gen.capitalize": "Capitalize Words",
  "gen.includeNumber": "Append Number (-48)",

  // File Encryptor (.bkenc)
  "file.standaloneBadge": "Usable Without Unlocking Vault",
  "file.heading": "Local File Encryptor (.bkenc)",
  "file.sub":
    "Encrypt PDFs, ZIPs, photos, or backups directly in browser memory using AES-256-GCM with AAD header authentication. Files never leave your device.",
  "file.modeAria": "File encryption mode",
  "file.modeEncrypt": "Encrypt (.bkenc)",
  "file.modeDecrypt": "Decrypt",
  "file.backToGate": "Back to Vault Gate",
  "file.rawLocal": "Raw local file",
  "file.rounds": "{n} rounds",
  "file.dropEncrypt": "Drop a file here to encrypt",
  "file.dropDecrypt": "Drop a .bkenc file here to decrypt",
  "file.dropHint": "Supports PDF, ZIP, PNG, DOCX, or any binary file",
  "file.chooseDifferent": "Choose Another File",
  "file.chooseFile": "Select File",
  "file.pwEncryptLabel": "File Encryption Password *",
  "file.pwDecryptLabel": "File Decryption Password *",
  "file.suggestPhrase": "Suggest Strong Passphrase",
  "file.pwEncryptPlaceholder": "Choose a strong password for this file",
  "file.pwDecryptPlaceholder": "Enter the password used to encrypt",
  "file.pwShowAria": "Show password",
  "file.pwHideAria": "Hide password",
  "file.entropyLabel": "Estimated entropy:",
  "file.confirmLabel": "Confirm Password",
  "file.confirmPlaceholder": "Re-enter the same password",
  "file.errNoFile": "Select a file to encrypt or decrypt first.",
  "file.errNoPw": "Enter a password to proceed.",
  "file.errMismatch": "The two password fields do not match.",
  "file.statusEncrypting":
    "Deriving PBKDF2 (600,000 rounds) key and sealing AES-256-GCM blocks…",
  "file.statusDecrypting":
    "Verifying AAD header and decrypting file bytes…",
  "file.statusEncrypted": "File sealed with AES-256-GCM ({size}).",
  "file.statusDecrypted":
    'Integrity verified. "{name}" restored losslessly.',
  "file.errGeneric":
    "File operation failed. Check your password and file integrity.",
  "file.btnEncrypting": "Sealing…",
  "file.btnEncrypt": "Encrypt with AES-256-GCM & Download",
  "file.btnDecrypting": "Verifying…",
  "file.btnDecrypt": "Decrypt Losslessly & Download",
  "file.downloadAgain": "Download Again",
  "file.matrixTitle": "Byte Block Sealing Status",
  "file.matrixReady": "READY",
  "file.matrixAria": "Encryption block matrix",
  "file.specTitle": ".bkenc Container Layout (40-Byte AAD Header)",
  "file.specMagic": "Magic (0..7)",
  "file.specKdf": "Key Derivation",
  "file.specKdfVal": "PBKDF2-SHA256 · 600,000 rounds",
  "file.specSaltIv": "Salt & IV",
  "file.specSaltIvVal": "16-byte Salt · 12-byte IV",
  "file.specAuth": "Authentication",
  "file.specNamePrivacy": "Filename Privacy",
  "file.specNamePrivacyVal": "Hidden inside encrypted payload",

  // Transfer & Settings
  "set.badge": "Portable .bkvault · CSV Wizard · Security Settings",
  "set.heading": "Transfer, Backup & Settings",
  "set.bkvaultTitle": "Portable Encrypted Vault (.bkvault)",
  "set.bkvaultSub":
    "Download your entire vault as a single AES-256-GCM encrypted .bkvault file to open on another device, or conflict-free merge a backup into this vault.",
  "set.bkvaultExport": "Download as .bkvault",
  "set.bkvaultImport": "Select & Merge .bkvault",
  "set.selectedFile": "Selected file: {name}",
  "set.mergePwLabel": "Master password for this .bkvault file",
  "set.mergePwPlaceholder": "Backup vault master password",
  "set.merging": "Decrypting…",
  "set.mergeBtn": "Conflict-Free Merge",
  "set.errBadBkvault":
    "The selected file is not a valid .bkvault JSON envelope.",
  "set.mergeOk":
    "Merge complete: {added} added, {updated} updated, {skipped} duplicates skipped.",
  "set.mergeErr": "Could not decrypt backup file. Check the password.",
  "set.csvTitle": "Chrome / Bitwarden CSV Import",
  "set.csvSub":
    "Parse standard .csv password exports from Chrome, Edge, Brave, or Bitwarden locally inside your browser. Delete the unencrypted CSV file from disk after importing.",
  "set.csvBtn": "Select CSV File (.csv)",
  "set.csvEmpty": "No valid entries found in the CSV file.",
  "set.csvOk": "Imported {count} entries locally from {source}.",
  "set.csvErr": "Could not parse CSV file.",
  "set.perfTitle": "Lock, Clipboard & Performance",
  "set.autoLockLabel": "Inactivity Auto-Lock Timeout",
  "set.minutes": "{n} min",
  "set.clipTitle": "20-Second Automatic Clipboard Clear",
  "set.clipSub":
    "Counts down 20s after copying a password or 2FA code and wipes the clipboard.",
  "set.lowRamTitle": "No-Animations / Low-RAM Mode",
  "set.lowRamSub":
    "Disables all transitions, backdrop blur, and cursor spotlight effects.",
  "set.langTitle": "Interface Language / Dil",
  "set.themeTitle": "BozkırEdu Theme Palette",
  "set.pwChangeTitle": "Change Master Password",
  "set.pwCurrent": "Current master password",
  "set.pwNew": "New master password (min 10 chars)",
  "set.pwConfirm": "Confirm new master password",
  "set.pwShort": "New master password must be at least 10 characters.",
  "set.pwMismatch": "New password confirmation does not match.",
  "set.pwSuccess":
    "Master password rotated with a fresh 16-byte Salt and 600,000 PBKDF2 rounds.",
  "set.pwErr": "Could not update master password.",
  "set.pwBtnWorking": "Re-encrypting…",
  "set.pwBtnSubmit": "Derive Key & Update",

  // Entry Editor Modal
  "edit.titleEdit": "Edit Entry",
  "edit.titleNew": "New Encrypted Entry",
  "edit.favAdd": "Add to favorites",
  "edit.favRemove": "Remove from favorites",
  "edit.closeAria": "Close dialog",
  "edit.typeAria": "Entry type",
  "edit.typeLogin": "Login",
  "edit.typeNote": "Secure Note",
  "edit.typeCard": "Card / IBAN",
  "edit.typeWifi": "Wi-Fi / SSH",
  "edit.fieldTitle": "Title *",
  "edit.fieldTitlePh": "e.g. GitHub · Personal",
  "edit.fieldFolder": "Folder",
  "edit.fieldFolderPh": "e.g. Development, School, Finance",
  "edit.fieldUrl": "Website URL",
  "edit.fieldUsername": "Username / Email",
  "edit.fieldPassword": "Password",
  "edit.fieldPasswordPh": "Type or generate a password",
  "edit.genStrongPw": "Generate Strong Password",
  "edit.fieldTotp": "2FA / TOTP Secret (Base32 or otpauth:// URI)",
  "edit.fieldTotpPh": "Optional: JBSWY3DPEHPK3PXP",
  "edit.fieldBank": "Bank / Issuer",
  "edit.fieldHolder": "Cardholder Name",
  "edit.fieldCardNum": "Card Number",
  "edit.fieldExpiry": "Expiry",
  "edit.fieldCvv": "CVV",
  "edit.fieldIban": "IBAN",
  "edit.fieldSsid": "Wi-Fi Network Name (SSID)",
  "edit.fieldWifiSec": "Security / Key Type",
  "edit.fieldWifiPass": "Network / Key Password",
  "edit.fieldSshHost": "SSH Host (user@host:port)",
  "edit.fieldSshKey": "SSH Key / Fingerprint",
  "edit.fieldTags": "Tags (comma-separated)",
  "edit.fieldTagsPh": "code, 2fa, backup",
  "edit.fieldNoteBody": "Encrypted Note Content",
  "edit.fieldNotes": "Notes",
  "edit.fieldNotesPh": "All text here is encrypted with AES-256-GCM.",
  "edit.errTitle": "Enter a title for this entry.",
  "edit.errTotp": "2FA / TOTP error: {msg}",
  "edit.deleteQuestion": "Delete permanently?",
  "edit.deleteYes": "Yes, Delete",
  "edit.deleteBtn": "Delete Entry",
  "edit.saveBtn": "Encrypt & Save",
};

export const MESSAGES: Record<Locale, Record<TranslationKey, string>> = {
  tr,
  en,
};

export function translate(
  locale: Locale,
  key: TranslationKey,
  params?: Record<string, string | number>
): string {
  let text = MESSAGES[locale][key] ?? MESSAGES.tr[key] ?? key;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      text = text.replaceAll(`{${k}}`, String(v));
    }
  }
  return text;
}

export function getInitialLocale(): Locale {
  if (typeof window === "undefined") return "tr";
  try {
    const param = new URLSearchParams(window.location.search).get("lang");
    if (param === "en" || param === "tr") return param;
    const saved = localStorage.getItem(LOCALE_STORAGE_KEY);
    if (saved === "en" || saved === "tr") return saved;
  } catch {
    // ignore storage/URL errors
  }
  return "tr";
}

interface I18nContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  toggleLocale: () => void;
  t: (
    key: TranslationKey,
    params?: Record<string, string | number>
  ) => string;
  localizeStrength: (label: PasswordHealthItem["strengthLabel"]) => string;
  localizeTheme: (id: ThemePresetId) => { name: string; description: string };
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() => getInitialLocale());

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = translate(locale, "doc.title");
    const desc = document.querySelector<HTMLMetaElement>(
      'meta[name="description"]'
    );
    if (desc) {
      desc.content = translate(locale, "doc.description");
    }
    try {
      localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    } catch {
      // ignore
    }
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
  }, []);

  const toggleLocale = useCallback(() => {
    setLocaleState((prev) => (prev === "tr" ? "en" : "tr"));
  }, []);

  const t = useCallback(
    (key: TranslationKey, params?: Record<string, string | number>) =>
      translate(locale, key, params),
    [locale]
  );

  const localizeStrength = useCallback(
    (label: PasswordHealthItem["strengthLabel"]) => {
      switch (label) {
        case "Çok Zayıf":
          return translate(locale, "strength.veryWeak");
        case "Zayıf":
          return translate(locale, "strength.weak");
        case "Orta":
          return translate(locale, "strength.fair");
        case "Güçlü":
          return translate(locale, "strength.strong");
        case "Çok Güçlü":
          return translate(locale, "strength.veryStrong");
      }
    },
    [locale]
  );

  const localizeTheme = useCallback(
    (id: ThemePresetId) => ({
      name: translate(locale, `theme.${id}.name`),
      description: translate(locale, `theme.${id}.desc`),
    }),
    [locale]
  );

  const value = useMemo<I18nContextValue>(
    () => ({
      locale,
      setLocale,
      toggleLocale,
      t,
      localizeStrength,
      localizeTheme,
    }),
    [locale, setLocale, toggleLocale, t, localizeStrength, localizeTheme]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error("useI18n must be used inside I18nProvider");
  }
  return ctx;
}
