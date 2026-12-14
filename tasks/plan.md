# Implementation Plan: BozkırEdu Kasa (`kasa.bozkiredu.org`)

## Overview
BozkırEdu Kasa is a free, ad-free, serverless, zero-network, offline-capable (PWA) Zero-Knowledge password manager, live RFC 6238 TOTP authenticator, password security auditor, and local `.bkenc` file encryptor built for the BozkırEdu ecosystem by Deniz Çınar Güven (BozkırAI / BozkırEdu) under the MIT license.

## Architecture Decisions
1. **Stack**: React 19, TypeScript 5.8 (strict), Vite 6, Tailwind CSS v4, Lucide icons, self-hosted `@fontsource-variable/plus-jakarta-sans` and `@fontsource-variable/jetbrains-mono`. Zero external CDN calls, zero analytics, zero AI/external APIs.
2. **Real Web Crypto API (`crypto.subtle`)**:
   - Vault encryption: PBKDF2-HMAC-SHA256 (600,000 iterations, random 16-byte salt) deriving a non-extractable 256-bit AES-GCM key; every write seals payload with a fresh 12-byte random IV and authenticated header metadata (AAD).
   - TOTP: RFC 6238 / RFC 4226 HMAC-SHA1/256/512 via `crypto.subtle.sign` with strict Base32 & `otpauth://` URI parsing.
   - Local `.bkenc` file encryption: Binary container (`BKENC001` magic + iterations + 16B salt + 12B IV as AAD) + AES-256-GCM encrypted inner metadata (filename, MIME, size) and raw file bytes. Usable standalone without unlocking a vault.
3. **Zero-Knowledge Memory Hygiene**:
   - Master password and `CryptoKey` are never written to `localStorage`, `sessionStorage`, `IndexedDB`, or cookies.
   - Inactivity auto-lock (1, 2, 5, 15 min) and `Ctrl+L` synchronously clear decrypted state and cached `CryptoKey` before running the cipher-curtain visual lock animation.
   - Optional 20-second clipboard countdown auto-clears the clipboard after copying secrets.
4. **BozkırEdu Editorial Design System & 60 FPS Motion**:
   - Mirrors `mtal.bozkiredu.org` monochrome/OLED dark contrast (`#000000` OLED dark, `#ffffff` pure light, plus Paper and Terminal presets), hairline borders, Plus Jakarta Sans + JetBrains Mono, `.brand-light` / `.brand-emphasis`.
   - Zero-flash boot ink curtain, circular View Transitions theme switch, CSS `linear()` spring physics sliding active pill, cursor spotlight on cards, icon cross-morphs, concentric SVG vault wheels during PBKDF2 derivation, vault aperture reveal, wrong-password damped horizontal shake, password scramble reveal, `Ctrl+L` cipher curtain, 60 FPS TOTP ring with 5s copper warning + odometer digit roll, clipboard melt bar, entropy score spring ring, and `.bkenc` block-sealing animation.
   - All animations strictly GPU-composited (`transform`, `opacity`, `clip-path`), with full `prefers-reduced-motion` and one-click Low-RAM / Animations-Off support.
5. **CSP & Offline PWA**:
   - Cloudflare Pages `public/_headers` enforces `connect-src 'none'` on app routes (`connect-src 'self'` on `/sw.js`), `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`.
   - Service Worker (`public/sw.js`) + `public/manifest.webmanifest` + full Turkish SEO metadata, `robots.txt`, `sitemap.xml`, SoftwareApplication JSON-LD, and `<noscript>` fallback.

## Task List

### Phase 1: Project Scaffold & Foundation
- [ ] Task 1: Initialize Vite + React 19 + TypeScript + Tailwind v4 + Vitest workspace, `package.json`, `tsconfig.json`, `vite.config.ts`, `scripts/check-budget.mjs`, and `LICENSE`.
- [ ] Task 2: Implement core types (`src/types/vault.ts`) and BozkırEdu theme + CSS design tokens + `linear()` spring curves (`src/index.css`, `src/lib/theme.ts`).

### Checkpoint: Foundation
- [ ] `npm install` succeeds and `npm run typecheck` passes cleanly.

### Phase 2: Cryptography, TOTP, Security Auditor, and Storage Engines
- [ ] Task 3: Implement `src/crypto/vaultCrypto.ts` (PBKDF2 600,000 + AES-256-GCM + AAD) and `src/crypto/fileCrypto.ts` (`.bkenc` binary encrypt/decrypt).
- [ ] Task 4: Implement `src/crypto/totp.ts` (RFC 6238 HMAC-SHA1/256/512 + Base32 + `otpauth://` parser).
- [ ] Task 5: Implement `src/lib/passwordTools.ts` (crypto-random generator, TR/EN Diceware passphrase generator, entropy & health X-Ray auditor) and `src/lib/vaultStorage.ts` (local encrypted storage, `.bkvault` conflict-free merge, Chrome/Bitwarden CSV importer, demo vault dataset).
- [ ] Task 6: Write full Vitest suite covering PBKDF2+AES-256-GCM round-trip & wrong-password rejection, RFC 6238 official test vectors, entropy/reuse/old health scoring, `.bkenc` binary byte-for-byte round-trip & tamper rejection, `.bkvault` conflict-free merge, and CSV import.

### Checkpoint: Core Engines Verified
- [ ] `npm run typecheck` and `npm test` pass 100%.

### Phase 3: UI, Signature Motions, and Complete User Flows
- [ ] Task 7: Build reusable motion primitives (`SlidingPillTabs`, `IconMorphButton`, `ScrambleSecret`, `SpotlightCard`, `VaultWheelDial`, `ClipboardTimerBar`, `LockCipherCurtain`).
- [ ] Task 8: Build `VaultGate` (BozkırEdu editorial landing, create/unlock vault, demo vault button, `.bkvault` open, standalone `.bkenc` drawer/view, security manifesto).
- [ ] Task 9: Build `VaultWorkspace` (TopBar, auto-lock timer, `Ctrl+L` lock, Entry list/filter/search/favorites, Entry editor modal for Login/Note/Card-IBAN/Wi-Fi-SSH).
- [ ] Task 10: Build `TotpDeckView` (live 60 FPS SVG ring, 5s copper warning, odometer digit roll), `HealthXRayView` (0–100 spring entropy ring, Weak/Reused/Old breakdown), `GeneratorView` (random + TR/EN Diceware), `FileEncryptorView` (`.bkenc` drag-and-drop + block-sealing animation), and `TransferSettingsView` (`.bkvault` export/import/merge, CSV import wizard, auto-lock, themes, Low-RAM mode).

### Checkpoint: Full App Functional
- [ ] `npm run typecheck`, `npm test`, `npm run build`, and `npm run check:budget` all pass.

### Phase 4: SEO, PWA, Cloudflare Headers, Playwright E2E, Demo GIF, and Docs
- [ ] Task 11: Add `index.html` (boot ink curtain, Turkish SEO meta, canonical, OG, Twitter Card, SoftwareApplication JSON-LD, noscript), `public/robots.txt`, `public/sitemap.xml`, `public/manifest.webmanifest`, `public/sw.js`, `public/_headers`, and brand assets (`public/brand/*`).
- [ ] Task 12: Run Playwright verification script against production preview (0 console errors, 0 failed external requests, 320px/768px/1440px checks, unlock/demo/TOTP/health/file-encrypt/lock flows) and generate 960×540 `docs/assets/demo.gif`.
- [ ] Task 13: Write humanized, transparent BozkırEdu-style `README.md` embedding `docs/assets/demo.gif`, run final `typecheck`, `test`, `build`, `check:budget`, and Playwright verification.

## Risks and Mitigations
| Risk | Impact | Mitigation |
| --- | --- | --- |
| 600,000 PBKDF2 iterations blocking UI thread | High | `crypto.subtle.deriveKey` runs asynchronously off the JS main thread in browser native C++/Rust crypto; SVG vault wheels animate purely on GPU CSS transform during derivation. |
| CSP `connect-src 'none'` conflicting with SW asset fetches | High | Apply `connect-src 'none'` on app routes and `connect-src 'self'` specifically for `/sw.js` in `public/_headers`, verified in Playwright. |
| Bundle size exceeding performance budget | Medium | Zero heavy animation libraries (pure CSS `linear()` springs + GPU transforms + SVG + Lucide tree-shaken icons), verified by `scripts/check-budget.mjs`. |
| Clipboard API permissions in headless/non-HTTPS contexts | Medium | Graceful fallback with `navigator.clipboard.writeText` + `execCommand` fallback and clear visual feedback. |
