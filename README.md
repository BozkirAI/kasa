<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./public/brand/bozkiredu-white.png" />
    <source media="(prefers-color-scheme: light)" srcset="./public/brand/bozkiredu-black.png" />
    <img alt="BozkırEdu" src="./public/brand/bozkiredu-black.png" height="44" />
  </picture>
  &nbsp;&nbsp;&nbsp;&nbsp;
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./public/brand/konplr-white.png" />
    <source media="(prefers-color-scheme: light)" srcset="./public/brand/konplr-black.png" />
    <img alt="KonPLR" src="./public/brand/konplr-black.png" height="44" />
  </picture>
</p>

<h1 align="center">KonPLR — BozkırEdu Kasa</h1>

<p align="center">
  <strong>Türkçe</strong> · <a href="./README.en.md">English</a>
</p>

<p align="center">
  <strong>Sıfır-Bilgi (Zero-Knowledge) Web Crypto AES-256-GCM parola yöneticisi, canlı 2FA (TOTP) doğrulayıcı ve yerel dosya şifreleyici</strong>
</p>

<p align="center">
  <strong>Canlı Uygulama:</strong> <a href="https://kasa.bozkiredu.org">https://kasa.bozkiredu.org</a> ·
  <strong>Depo:</strong> <a href="https://github.com/BozkirAI/kasa">github.com/BozkirAI/kasa</a> ·
  <strong>Geliştirici:</strong> Deniz Çınar Güven (BozkırAI / BozkırEdu) ·
  <strong>Lisans:</strong> MIT
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Kriptografi-PBKDF2_600K_%2B_AES--256--GCM-000000?style=flat-square" alt="PBKDF2 600K + AES-256-GCM" />
  <img src="https://img.shields.io/badge/2FA-RFC_6238_TOTP-000000?style=flat-square" alt="RFC 6238 TOTP" />
  <img src="https://img.shields.io/badge/CSP-connect--src_none-000000?style=flat-square" alt="CSP connect-src none" />
  <img src="https://img.shields.io/badge/A%C4%9F-Sunucusuz_%26_%C3%87evrimd%C4%B1%C5%9F%C4%B1_PWA-000000?style=flat-square" alt="Sunucusuz ve Çevrimdışı PWA" />
  <img src="https://img.shields.io/badge/Dil-TR_%2F_EN-000000?style=flat-square" alt="Türkçe ve İngilizce" />
  <img src="https://img.shields.io/badge/Lisans-MIT-000000?style=flat-square" alt="MIT Lisansı" />
</p>

<p align="center">
  <img src="./docs/assets/demo.gif" alt="BozkırEdu Kasa canlı uygulama önizlemesi" width="840" />
</p>

> **Amaç:** Öğrencilerin, geliştiricilerin ve günlük kullanıcıların parolalarını, 2FA (TOTP) anahtarlarını ve özel dosyalarını hiçbir bulut sunucusuna güvenmeden, reklam veya abonelik olmadan, tamamen kendi tarayıcılarında standart Web Crypto API ile şifreleyip yönetebilmesi.

KonPLR (BozkırEdu Kasa), BozkırEdu ekosistemi için Deniz Çınar Güven tarafından geliştirilen açık kaynaklı (MIT) bir güvenlik uygulamasıdır. Hesap açma, uzak veritabanı, telemetri, harici CDN fontu veya yapay zekâ bağlantısı barındırmaz. Uygulamayı kurmadan önce giriş kapısındaki **Örnek Demo Kasasını İncele** düğmesiyle yalnızca bellek içi örnek kayıtlar, canlı 2FA saatleri ve parola sağlık röntgeni üzerinden tüm arayüzü deneyebilirsin.

## Güvenlik ve kriptografi mimarisi

BozkırEdu Kasa özel veya deneysel şifreleme algoritmaları yazmaz; tüm kriptografik işlemleri doğrudan tarayıcının yerleşik `window.crypto.subtle` ve `window.crypto.getRandomValues` arayüzlerine devreder.

| Katman | Standart / Parametre | Uygulama davranışı |
| :--- | :--- | :--- |
| Anahtar türetme | PBKDF2-HMAC-SHA256 | Her kasa için 16 bayt kriptografik rastgele Salt ile 600.000 iterasyon |
| Anahtar izolasyonu | `CryptoKey (extractable: false)` | Ana parola ve türetilmiş 256-bit anahtar diske hiç yazılmaz; ham anahtar JS tarafından geri okunamaz |
| Kasa şifreleme | AES-256-GCM + AAD (128-bit etiket) | Her kaydetme işleminde taze 12 bayt rastgele IV üretilir; biçim, KDF, iterasyon ve Salt başlığı AAD ile doğrulanır |
| Bellek temizliği | Hareketsizlik kilidi + `Ctrl+L` | 1, 2, 5 veya 15 dakika işlem yapılmazsa ya da `Ctrl+L` basıldığında bellek içi kayıtlar ve anahtar referansları anında sıfırlanır |
| Pano koruması | 20 saniye otomatik temizleme | Kopyalanan parola, 2FA kodu, kart veya IBAN sonrası 20 saniye geri sayar ve panoyu temizler |
| Ağ izolasyonu | `CSP connect-src 'none'` | Cloudflare Pages `_headers` kurallarıyla sayfa bağlamında dış sunucuya veri çıkışı tarayıcı düzeyinde engellenir |

## İçinde neler var

### Parola kasası ve kayıt türleri
- Giriş hesapları (web adresi, kullanıcı adı, gizli/gösterilebilir parola, 2FA TOTP sırrı, notlar, etiketler), güvenli şifreli notlar, kart/IBAN kayıtları ve Wi-Fi/SSH anahtar kayıtları desteklenir.
- Klasör ve kategori filtreleri, favoriler ve anlık bellek içi arama mevcuttur.
- Gizli parola gösterildiğinde rastgele şifreli karakterlerden hedef parolaya çözülen hızlı scramble geçişi çalışır; animasyon kapalı veya `prefers-reduced-motion` aktifse doğrudan değişir.

### Canlı 2FA (TOTP) doğrulayıcı (RFC 6238)
- `otpauth://totp/...` URI veya ham Base32 gizli anahtarı girildiğinde HMAC-SHA1/256/512 ile 6 haneli tek kullanımlık kodlar yerel cihaz saatinden üretilir.
- 30 saniyelik dairesel SVG geri sayım halkası 60 FPS akar, son 5 saniyede bakır uyarı tonuna döner ve yeni kod üretildiğinde rakamlar dikey odometre hareketiyle yenilenir.

### Parola Sağlık Röntgeni ve üretici
- Kasadaki tüm parolalar cihaz içinde taranır; düşük entropili zayıf parolalar (`< 50 bit` veya `< 10 karakter`), birden fazla hesapta tekrar kullanılan parolalar ve 180 günden eski parolalar 100 üzerinden güvenlik skoruyla raporlanır.
- Sapmasız reddetme örneklemeli (rejection sampling) rastgele karakter üreticisinin yanında Türkçe ve İngilizce akılda kalıcı Diceware kelime dizisi üreticisi (örneğin `bakir-bozkir-bulut-48`) bulunur.

### Yerel dosya şifreleyici (`.bkenc`) ve taşınabilir kasa (`.bkvault`)
- **Bağımsız `.bkenc` dosya şifreleyici (VeraCrypt / Age Lite):** Kasa açmadan bile giriş ekranından erişilebilir. PDF, ZIP, fotoğraf veya yedek dosyalarını 40 baytlık AAD doğrulamalı `BKENC001` ikili kapsayıcısıyla (`[8B imza][4B iterasyon][16B salt][12B IV][AES-256-GCM gövde]`) şifreler; orijinal dosya adı ve MIME türü de şifreli gövde içinde gizlenir.
- **Taşınabilir `.bkvault` yedekleme ve çakışmasız birleştirme:** Tüm kasayı tek bir şifreli `.bkvault` dosyası olarak indirip başka bir cihazda açabilir veya mevcut kasayla kimlik ve zaman damgası bazında çakışmasız birleştirebilirsin.
- **Chrome ve Bitwarden CSV içe aktarma:** Tarayıcı veya Bitwarden CSV dışa aktarımlarını yerel RFC 4180 ayrıştırıcıyla sunucusuz biçimde kasana alabilirsin.

### Arayüz, temalar ve çevrimdışı PWA
- BozkırEdu editoryal tasarım diliyle OLED Siyah, Beyaz / Siyah, Sıcak Kâğıt ve Kripto Terminal temaları yer alır; destekleyen tarayıcılarda dairesel View Transitions geçişi kullanılır.
- Tek tıkla açılan **Animasyonsuz / Düşük RAM** modu, **Türkçe / İngilizce (`TR / EN`)** dil seçici ve `prefers-reduced-motion` desteği yer alır.
- Self-hosted `@fontsource-variable/plus-jakarta-sans` ve `@fontsource-variable/jetbrains-mono` fontları ile `public/sw.js` Service Worker sayesinde tamamen çevrimdışı çalışır.

## Kurulum ve doğrulama

```bash
# Bağımlılıkları kur
npm install

# Yerel geliştirme sunucusunu başlat
npm run dev

# Tip denetimi
npm run typecheck

# Kriptografi, RFC 6238 TOTP, .bkenc, entropi ve .bkvault testlerini çalıştır
npm test

# Üretim derlemesi al
npm run build

# JS/CSS/font performans bütçesini denetle
npm run check:budget
```

## Proje yapısı

```text
├── docs/assets/
│   └── demo.gif                  # 960x540 uygulama akış kaydı
├── public/
│   ├── _headers                  # Cloudflare Pages sıkı CSP (connect-src 'none') ve güvenlik başlıkları
│   ├── boot.js                   # Sıfır flaşlı tema ve düşük RAM açılış betiği (inline script gerektirmez)
│   ├── brand/                    # SVG favicon ve OpenGraph kapağı
│   ├── manifest.webmanifest      # PWA manifesti
│   ├── robots.txt                # Arama motoru kuralları
│   ├── sitemap.xml               # kasa.bozkiredu.org site haritası
│   └── sw.js                     # Çevrimdışı PWA Service Worker
├── scripts/
│   ├── check-budget.mjs          # Gzip JS/CSS/font bütçe denetleyicisi
│   └── verify-and-record.mjs     # Playwright sıfır konsol hatası doğrulama ve demo GIF üreticisi
├── src/
│   ├── crypto/                   # Web Crypto PBKDF2+AES-256-GCM kasa, .bkenc dosya ve RFC 6238 TOTP motorları
│   ├── lib/                      # Parola üretici, Sağlık Röntgeni, .bkvault birleştirme, CSV ayrıştırıcı, tema
│   ├── components/               # VaultGate, VaultWorkspace, TotpDeckView, HealthXRayView, GeneratorView, FileEncryptorView
│   └── types/                    # TypeScript şema ve durum tipleri
├── tests/                        # Vitest birim ve kriptografi doğrulama testleri
├── index.html                    # Açılış mürekkep perdesi, Türkçe SEO meta, JSON-LD ve noscript
└── LICENSE                       # MIT Lisansı
```

## Lisans

Bu proje [MIT Lisansı](./LICENSE) altında dağıtılır. Telif Hakkı © 2026 Deniz Çınar Güven (BozkırAI / BozkırEdu).
