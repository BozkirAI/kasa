# BozkırEdu Kasa — Task Checklist

## Phase 1: Foundation
- [x] Task 1: Project scaffold (`package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `scripts/check-budget.mjs`, `LICENSE`)
- [x] Task 2: Domain types (`src/types/vault.ts`), BozkırEdu CSS design system & spring curves (`src/index.css`), circular View Transitions theme system (`src/lib/theme.ts`)

### Checkpoint 1
- [x] `npm install` and `npm run typecheck` pass

## Phase 2: Cryptography & Core Engines
- [x] Task 3: `src/crypto/vaultCrypto.ts` (PBKDF2-HMAC-SHA256 600K + AES-256-GCM + AAD) and `src/crypto/fileCrypto.ts` (`.bkenc` binary format)
- [x] Task 4: `src/crypto/totp.ts` (RFC 6238 HMAC-SHA1/256/512 + Base32 + `otpauth://`)
- [x] Task 5: `src/lib/passwordTools.ts`, `src/lib/vaultStorage.ts`, `src/lib/demoVault.ts`, `src/lib/wordlists.ts`
- [x] Task 6: Vitest test suite (`tests/vaultCrypto.test.ts`, `tests/totp.test.ts`, `tests/passwordTools.test.ts`, `tests/fileCrypto.test.ts`, `tests/vaultStorage.test.ts`)

### Checkpoint 2
- [x] `npm run typecheck` and `npm test` pass 100%

## Phase 3: UI & Signature Motion System
- [x] Task 7: Motion primitives (`SlidingPillTabs`, `IconMorphButton`, `ScrambleSecret`, `SpotlightCard`, `VaultWheelDial`, `ClipboardTimerBar`, `LockCipherCurtain`)
- [x] Task 8: `VaultGate` (editorial hero, security manifesto, create/unlock vault, demo mode, standalone `.bkenc` access)
- [x] Task 9: `VaultWorkspace` (TopBar, auto-lock, `Ctrl+L`, entries grid/filters/search, entry editor modal)
- [x] Task 10: `TotpDeckView`, `HealthXRayView`, `GeneratorView`, `FileEncryptorView`, `TransferSettingsView`

### Checkpoint 3
- [x] `npm run typecheck`, `npm test`, `npm run build`, `npm run check:budget` pass

## Phase 4: PWA, SEO, Verification & Demo GIF
- [x] Task 11: `index.html`, `public/_headers`, `public/sw.js`, `public/manifest.webmanifest`, `public/robots.txt`, `public/sitemap.xml`, `public/brand/*`
- [x] Task 12: Playwright end-to-end verification (0 console errors) + 960×540 `docs/assets/demo.gif`
- [x] Task 13: Humanized `README.md` + final fresh verification of all gates
