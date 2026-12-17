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
  <a href="./README.md">Türkçe</a> · <strong>English</strong>
</p>

<p align="center">
  <strong>Zero-Knowledge Web Crypto AES-256-GCM password manager, live 2FA (TOTP) authenticator, and local file encryptor</strong>
</p>

<p align="center">
  <strong>Live App:</strong> <a href="https://kasa.bozkiredu.org/?lang=en">https://kasa.bozkiredu.org</a> ·
  <strong>Repository:</strong> <a href="https://github.com/BozkirAI/kasa">github.com/BozkirAI/kasa</a> ·
  <strong>Developer:</strong> Deniz Çınar Güven (BozkırAI / BozkırEdu) ·
  <strong>License:</strong> MIT
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Crypto-PBKDF2_600K_%2B_AES--256--GCM-000000?style=flat-square" alt="PBKDF2 600K + AES-256-GCM" />
  <img src="https://img.shields.io/badge/2FA-RFC_6238_TOTP-000000?style=flat-square" alt="RFC 6238 TOTP" />
  <img src="https://img.shields.io/badge/CSP-connect--src_none-000000?style=flat-square" alt="CSP connect-src none" />
  <img src="https://img.shields.io/badge/Mode-Serverless_%26_Offline_PWA-000000?style=flat-square" alt="Serverless and Offline PWA" />
  <img src="https://img.shields.io/badge/Languages-TR_%2F_EN-000000?style=flat-square" alt="Turkish and English" />
  <img src="https://img.shields.io/badge/License-MIT-000000?style=flat-square" alt="MIT License" />
</p>

<p align="center">
  <img src="./docs/assets/demo.gif" alt="KonPLR live preview" width="840" />
</p>

> **Goal:** Let students, developers, and everyday users manage passwords, 2FA (TOTP) secrets, and private files entirely inside their browser with standard Web Crypto API, without trusting a remote server, paying a subscription, or sending data over the network.

KonPLR (BozkırEdu Kasa) is an open-source (MIT) security application built by Deniz Çınar Güven for the BozkırEdu ecosystem. It has no accounts, remote backend, analytics, external font CDNs, or AI integrations. Before creating your own vault, click **Explore Demo Vault** on the unlock gate to test the full workspace, live 2FA clocks, and Password Health X-Ray strictly in memory.

## Security and cryptography architecture

KonPLR uses zero custom ciphers. Every cryptographic operation delegates directly to the browser's built-in `window.crypto.subtle` and `window.crypto.getRandomValues` primitives.

| Layer | Standard / Parameter | Behavior |
| :--- | :--- | :--- |
| Key derivation | PBKDF2-HMAC-SHA256 | 600,000 iterations with a random 16-byte Salt per vault |
| Key isolation | `CryptoKey (extractable: false)` | Master password and derived 256-bit key are never written to disk and cannot be exported back to JS |
| Vault cipher | AES-256-GCM + AAD (128-bit tag) | Fresh 12-byte random IV on every write; format, KDF, iteration count, and Salt are bound as AAD |
| Memory hygiene | Auto-lock + `Ctrl+L` | Clears decrypted entries and key references synchronously after 1, 2, 5, or 15 min idle or on `Ctrl+L` |
| Clipboard hygiene | 20-second auto-clear | Displays a 20s countdown bar after copying secrets and clears the clipboard automatically |
| Network isolation | `CSP connect-src 'none'` | Cloudflare Pages `_headers` blocks outbound page connections at the browser policy level |

## Features

### Password vault & entry types
- Supports logins (URL, username, masked/revealable password, 2FA TOTP secret, notes, tags), encrypted secure notes, card/IBAN records, and Wi-Fi/SSH key entries.
- Includes folder and category filters, favorites, instant in-memory search, and bilingual **Turkish / English** interface switching (`TR / EN` button or `?lang=en`).

### Live 2FA (TOTP) authenticator (RFC 6238)
- Paste an `otpauth://totp/...` URI or raw Base32 secret to compute 6-digit one-time codes locally via Web Crypto HMAC-SHA1/256/512.
- 60 FPS circular SVG countdown ring turns copper during the final 5 seconds and rolls digits vertically on window rotation.

### Password Health X-Ray & generator
- Audits all stored passwords locally for low bit entropy (`< 50 bits` or `< 10 chars`), password reuse across entries, and age over 180 days, producing a 0–100 security score.
- Includes an unbiased rejection-sampling random character generator and a memorable Turkish/English Diceware passphrase generator (for example `amber-falcon-granite-48`).

### Local file encryptor (`.bkenc`) & portable vault (`.bkvault`)
- **Standalone `.bkenc` file encryptor (VeraCrypt / Age Lite):** Accessible directly from the gate without opening a vault. Seals PDFs, ZIPs, photos, or backups into an AAD-authenticated `BKENC001` binary container (`[8B magic][4B iterations][16B salt][12B IV][AES-256-GCM payload]`) with encrypted filename and MIME metadata.
- **Portable `.bkvault` backup & conflict-free merge:** Export your encrypted vault as a single `.bkvault` file to open on another device or merge conflict-free by entry ID and timestamp.
- **Chrome & Bitwarden CSV import:** Local RFC 4180 CSV parser imports standard browser or Bitwarden exports without leaving your browser.

### Themes, Low-RAM mode & offline PWA
- Four BozkırEdu themes (OLED Dark, White / Black, Warm Paper, Crypto Terminal) with circular View Transitions switching.
- One-click **No-Animations / Low-RAM** mode and full `prefers-reduced-motion` support.
- Self-hosted variable fonts and `public/sw.js` Service Worker allow complete offline operation.

## Development & verification

```bash
npm install
npm run dev
npm run typecheck
npm test
npm run build
npm run check:budget
```

## License

Released under the [MIT License](./LICENSE). Copyright © 2026 Deniz Çınar Güven (BozkırAI / BozkırEdu).
