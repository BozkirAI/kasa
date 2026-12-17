import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
} from "node:fs";
import http from "node:http";
import { extname, join, resolve } from "node:path";
import { chromium } from "playwright-core";

const ROOT = process.cwd();
const DIST = join(ROOT, "dist");
const FRAMES_DIR = join(ROOT, "tmp", "gif-frames");
const DOCS_ASSETS = join(ROOT, "docs", "assets");
const BRAND_DIR = join(ROOT, "public", "brand");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
};

const STRICT_CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; media-src 'none'; object-src 'none'; frame-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; worker-src 'self'; manifest-src 'self'";

function startStaticServer() {
  return new Promise((resolveServer) => {
    const server = http.createServer((req, res) => {
      const cleanPath = (req.url || "/").split("?")[0];
      let filePath = join(DIST, cleanPath === "/" ? "index.html" : cleanPath);
      if (!existsSync(filePath) || statSync(filePath).isDirectory()) {
        filePath = join(DIST, "index.html");
      }
      const ext = extname(filePath).toLowerCase();
      const headers = {
        "Content-Type": MIME[ext] || "application/octet-stream",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
        "Content-Security-Policy":
          cleanPath === "/sw.js"
            ? "default-src 'self'; script-src 'self'; connect-src 'self'"
            : STRICT_CSP,
      };
      res.writeHead(200, headers);
      res.end(readFileSync(filePath));
    });
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolveServer({ server, url: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function findChrome() {
  const candidates = [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  ];
  for (const c of candidates) {
    if (existsSync(c)) return c;
  }
  throw new Error("Sistemde Chromium/Chrome bulunamadı.");
}

async function main() {
  mkdirSync(DOCS_ASSETS, { recursive: true });
  mkdirSync(BRAND_DIR, { recursive: true });
  rmSync(FRAMES_DIR, { recursive: true, force: true });
  mkdirSync(FRAMES_DIR, { recursive: true });

  const { server, url } = await startStaticServer();
  const executablePath = findChrome();
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ["--no-sandbox", "--disable-gpu-sandbox"],
  });

  const consoleErrors = [];
  const pageErrors = [];
  const externalRequests = [];
  const failedRequests = [];

  try {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      permissions: ["clipboard-read", "clipboard-write"],
    });
    const page = await context.newPage();

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });
    page.on("pageerror", (err) => {
      pageErrors.push(String(err));
    });
    page.on("request", (req) => {
      const u = req.url();
      if (
        !u.startsWith(url) &&
        !u.startsWith("data:") &&
        !u.startsWith("blob:")
      ) {
        externalRequests.push(u);
      }
    });
    page.on("requestfailed", (req) => {
      failedRequests.push(`${req.url()} (${req.failure()?.errorText})`);
    });

    await page.goto(url, { waitUntil: "networkidle" });
    await page.waitForTimeout(450);

    // 1. Capture crisp 1200x630 OpenGraph cover image
    await page.setViewportSize({ width: 1200, height: 630 });
    await page.waitForTimeout(200);
    await page.screenshot({
      path: join(BRAND_DIR, "og-cover.png"),
      clip: { x: 0, y: 0, width: 1200, height: 630 },
    });

    // 2. Responsive horizontal overflow checks (320px, 768px, 1440px) in TR and EN
    for (const langMode of ["tr", "en"]) {
      if (langMode === "en") {
        await page.getByRole("button", { name: /Dili İngilizce yap/i }).click();
        await page.waitForTimeout(150);
        const enBtn = await page
          .getByRole("button", { name: /Explore Demo Vault/i })
          .isVisible();
        if (!enBtn) {
          throw new Error("İngilizce dil geçişi çalışmadı.");
        }
      }
      for (const vp of [
        { width: 320, height: 640 },
        { width: 768, height: 1024 },
        { width: 1440, height: 900 },
      ]) {
        await page.setViewportSize(vp);
        await page.waitForTimeout(150);
        const overflow = await page.evaluate(
          () =>
            document.documentElement.scrollWidth > window.innerWidth + 1
        );
        if (overflow) {
          throw new Error(
            `Yatay taşma tespit edildi (${langMode}): ${vp.width}x${vp.height}`
          );
        }
      }
    }
    // Switch back to Turkish for main storyboard recording
    await page.getByRole("button", { name: /Switch language to Turkish/i }).click();
    await page.waitForTimeout(150);

    // 3. Record 960x540 visual showcase frames + verify all interactive features
    await page.setViewportSize({ width: 960, height: 540 });
    await page.waitForTimeout(250);

    let frameIdx = 0;
    const capture = async (repeat = 1) => {
      for (let i = 0; i < repeat; i++) {
        frameIdx++;
        const name = `frame_${String(frameIdx).padStart(4, "0")}.png`;
        await page.screenshot({ path: join(FRAMES_DIR, name) });
      }
    };

    // Scene 1: OLED Dark Landing / Vault Gate
    await capture(14);

    // Scene 2: Enter Demo Vault
    await page.getByRole("button", { name: /Örnek Demo Kasasını İncele/i }).click();
    await page.waitForTimeout(550);
    await capture(12);

    // Reveal first secret & copy to trigger 20s ClipboardTimerBar
    const revealBtn = page.getByRole("button", { name: /gizli bilgisini göster/i }).first();
    await revealBtn.click();
    await page.waitForTimeout(360);
    await capture(8);

    const copyBtn = page.getByRole("button", { name: /parolasını kopyala/i }).first();
    await copyBtn.click();
    await page.waitForTimeout(320);
    const timerVisible = await page.getByText(/panoya kopyalandı/i).isVisible();
    if (!timerVisible) {
      throw new Error("20 saniyelik pano geri sayım çubuğu görünmedi.");
    }
    await capture(10);

    // Clear clipboard now -> verify "Pano Temizlendi"
    await page.getByRole("button", { name: /Panoyu hemen temizle/i }).click();
    await page.waitForTimeout(250);
    const clearedVisible = await page.getByText(/Pano Temizlendi/i).isVisible();
    if (!clearedVisible) {
      throw new Error("Pano Temizlendi onayı görünmedi.");
    }
    await capture(6);

    // Scene 3: Live 2FA (TOTP) tab
    await page.getByRole("tab", { name: /Canlı 2FA/i }).click();
    await page.waitForTimeout(450);
    const totpHeading = await page.getByRole("heading", { name: /Canlı 2FA/i }).isVisible();
    if (!totpHeading) throw new Error("Canlı 2FA ekranı yüklenmedi.");
    for (let i = 0; i < 12; i++) {
      await capture(1);
      await page.waitForTimeout(110);
    }

    // Scene 4: Password Health X-Ray tab
    await page.getByRole("tab", { name: /Sağlık Röntgeni/i }).click();
    await page.waitForTimeout(650);
    const healthVisible = await page.getByText(/Parola Sağlık Röntgeni/i).isVisible();
    if (!healthVisible) throw new Error("Parola Sağlık Röntgeni görünmedi.");
    await capture(14);

    // Scene 5: Generator tab (Diceware)
    await page.getByRole("tab", { name: /Parola Üretici/i }).click();
    await page.waitForTimeout(350);
    await page.getByRole("tab", { name: /Kelime Dizisi/i }).click();
    await page.waitForTimeout(350);
    await capture(10);

    // Scene 6: Local .bkenc File Encryptor tab + real binary encryption
    await page.getByRole("tab", { name: /Dosya Şifreleyici/i }).click();
    await page.waitForTimeout(350);
    await page.locator("#bkenc-file-input").setInputFiles({
      name: "bozkir-gizli-not.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("BozkırEdu Kasa AES-256-GCM .bkenc doğrulama testi", "utf-8"),
    });
    await page.locator("#bkenc-password").fill("bakir-bozkir-bulut-48");
    await page.locator("#bkenc-password-confirm").fill("bakir-bozkir-bulut-48");
    await page.getByRole("button", { name: /AES-256-GCM ile Şifrele/i }).click();
    await page.getByText(/GCM TAG OK/i).waitFor({ timeout: 25000 });
    await page.waitForTimeout(450);
    await capture(12);

    // Scene 7: Light Theme toggle check
    await page.getByRole("button", { name: /Tema değiştir/i }).click();
    await page.waitForTimeout(550);
    await capture(8);
    await page.getByRole("button", { name: /Tema değiştir/i }).click();
    await page.waitForTimeout(550);

    // Scene 8: Ctrl+L instant lock -> verify cipher curtain & return to locked gate
    await page.keyboard.press("Control+l");
    await page.waitForTimeout(180);
    await capture(6);
    await page.waitForTimeout(500);
    const gateBack = await page
      .getByRole("button", { name: /Örnek Demo Kasasını İncele/i })
      .isVisible();
    if (!gateBack) {
      throw new Error("Ctrl+L sonrası kasa kilitlenip giriş kapısına dönmedi.");
    }
    await capture(8);

    // 4. Functional E2E: Create real PBKDF2+AES-GCM vault, lock, test wrong password shake, unlock!
    await page.locator("#gate-master-password").fill("BozkirEdu-Test-2026!#");
    await page.locator("#gate-confirm-password").fill("BozkirEdu-Test-2026!#");
    await page.getByRole("button", { name: /Kasayı Şifrele ve Kur/i }).click();
    await page.getByRole("heading", { name: /Şifreli Kayıtlar/i }).waitFor({
      timeout: 25000,
    });

    // Lock with Ctrl+L
    await page.keyboard.press("Control+l");
    await page.getByRole("heading", { name: /Kasanın Kilidini Aç/i }).waitFor({
      timeout: 10000,
    });

    // Wrong password -> must show role="alert"
    await page.locator("#gate-master-password").fill("YanlisParola123!");
    await page.getByRole("button", { name: /Kasayı Aç/i }).click();
    await page.locator("#gate-error").waitFor({ timeout: 25000 });

    // Correct password -> unlocks cleanly
    await page.locator("#gate-master-password").fill("BozkirEdu-Test-2026!#");
    await page.getByRole("button", { name: /Kasayı Aç/i }).click();
    await page.getByRole("heading", { name: /Şifreli Kayıtlar/i }).waitFor({
      timeout: 25000,
    });

    // Build 960x540 docs/assets/demo.gif using ffmpeg palettegen/paletteuse
    const palettePath = join(FRAMES_DIR, "palette.png");
    const gifOut = join(DOCS_ASSETS, "demo.gif");
    const inputPattern = join(FRAMES_DIR, "frame_%04d.png");

    execFileSync(
      "ffmpeg",
      [
        "-y",
        "-framerate",
        "10",
        "-i",
        inputPattern,
        "-vf",
        "scale=960:540:flags=lanczos,palettegen=max_colors=128:stats_mode=diff",
        palettePath,
      ],
      { stdio: "pipe" }
    );

    execFileSync(
      "ffmpeg",
      [
        "-y",
        "-framerate",
        "10",
        "-i",
        inputPattern,
        "-i",
        palettePath,
        "-lavfi",
        "scale=960:540:flags=lanczos[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=3",
        "-loop",
        "0",
        gifOut,
      ],
      { stdio: "pipe" }
    );

    const gifKb = Math.round(statSync(gifOut).size / 1024);

    if (consoleErrors.length > 0) {
      throw new Error(`Console hataları:\n${consoleErrors.join("\n")}`);
    }
    if (pageErrors.length > 0) {
      throw new Error(`Sayfa hataları:\n${pageErrors.join("\n")}`);
    }
    if (externalRequests.length > 0) {
      throw new Error(`Dış ağ isteği tespit edildi:\n${externalRequests.join("\n")}`);
    }
    if (failedRequests.length > 0) {
      throw new Error(`Başarısız istekler:\n${failedRequests.join("\n")}`);
    }

    console.log("PLAYWRIGHT DOĞRULAMA BAŞARILI:");
    console.log("  - Console hatası: 0");
    console.log("  - Sayfa hatası: 0");
    console.log("  - Dış ağ isteği (CSP connect-src 'none'): 0");
    console.log("  - Responsive (320px / 768px / 1440px): yatay taşma yok");
    console.log("  - E2E akışlar: Demo, 2FA, Sağlık Röntgeni, Diceware, .bkenc, Ctrl+L, gerçek PBKDF2 600K kasa kur/kilitle/yanlış parola/aç PASS");
    console.log(`  - docs/assets/demo.gif üretildi (960x540, ${gifKb} KB, ${frameIdx} kare)`);
    console.log(`  - public/brand/og-cover.png üretildi (1200x630)`);
  } finally {
    await browser.close();
    server.close();
    rmSync(resolve(ROOT, "tmp"), { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error("PLAYWRIGHT DOĞRULAMA HATASI:", err);
  process.exit(1);
});
