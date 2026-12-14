import { readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, relative } from "node:path";
import { gzipSync } from "node:zlib";

const DIST_DIR = join(process.cwd(), "dist");

const BUDGETS_GZIP_KB = {
  totalJs: 160,
  singleJs: 120,
  totalCss: 45,
  totalFonts: 320,
  html: 20,
};

function walk(dir) {
  const files = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      files.push(...walk(full));
    } else {
      files.push(full);
    }
  }
  return files;
}

function kb(bytes) {
  return Number((bytes / 1024).toFixed(2));
}

try {
  statSync(DIST_DIR);
} catch {
  console.error("dist/ bulunamadı. Önce `npm run build` çalıştırın.");
  process.exit(1);
}

const files = walk(DIST_DIR);
let totalJsGzip = 0;
let maxJsGzip = 0;
let maxJsFile = "";
let totalCssGzip = 0;
let totalFontRaw = 0;
let htmlGzip = 0;

const rows = [];

for (const file of files) {
  const buf = readFileSync(file);
  const gz = gzipSync(buf, { level: 9 }).length;
  const ext = extname(file).toLowerCase();
  const rel = relative(DIST_DIR, file).replace(/\\/g, "/");

  if (ext === ".js") {
    totalJsGzip += gz;
    if (gz > maxJsGzip) {
      maxJsGzip = gz;
      maxJsFile = rel;
    }
    rows.push({ rel, rawKb: kb(buf.length), gzKb: kb(gz) });
  } else if (ext === ".css") {
    totalCssGzip += gz;
    rows.push({ rel, rawKb: kb(buf.length), gzKb: kb(gz) });
  } else if (ext === ".woff2" || ext === ".woff") {
    totalFontRaw += buf.length;
  } else if (ext === ".html") {
    htmlGzip += gz;
    rows.push({ rel, rawKb: kb(buf.length), gzKb: kb(gz) });
  }
}

console.log("\nBozkırEdu Kasa — Performans Bütçe Raporu");
console.log("────────────────────────────────────────────────────────");
for (const row of rows.sort((a, b) => b.gzKb - a.gzKb)) {
  console.log(
    `  ${row.rel.padEnd(36)} raw: ${String(row.rawKb).padStart(7)} KB | gzip: ${String(row.gzKb).padStart(6)} KB`
  );
}
console.log("────────────────────────────────────────────────────────");

const checks = [
  {
    name: "Toplam JS (gzip)",
    actual: kb(totalJsGzip),
    limit: BUDGETS_GZIP_KB.totalJs,
  },
  {
    name: `En büyük JS chunk (${maxJsFile || "-"})`,
    actual: kb(maxJsGzip),
    limit: BUDGETS_GZIP_KB.singleJs,
  },
  {
    name: "Toplam CSS (gzip)",
    actual: kb(totalCssGzip),
    limit: BUDGETS_GZIP_KB.totalCss,
  },
  {
    name: "Self-hosted Fontlar (woff2)",
    actual: kb(totalFontRaw),
    limit: BUDGETS_GZIP_KB.totalFonts,
  },
  {
    name: "index.html (gzip)",
    actual: kb(htmlGzip),
    limit: BUDGETS_GZIP_KB.html,
  },
];

let failed = false;
for (const c of checks) {
  const ok = c.actual <= c.limit;
  if (!ok) failed = true;
  const tag = ok ? "PASS" : "FAIL";
  console.log(
    `  [${tag}] ${c.name.padEnd(40)} ${String(c.actual).padStart(6)} KB / ${c.limit} KB`
  );
}

console.log("");
if (failed) {
  console.error("Bütçe kontrolü başarısız oldu.");
  process.exit(1);
}
console.log("Tüm performans bütçe sınırları içinde.");
