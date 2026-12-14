import { useCallback, useRef, useState } from "react";
import {
  Check,
  Download,
  Eye,
  EyeOff,
  FileKey2,
  FileLock2,
  FileUp,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Unlock,
} from "lucide-react";
import {
  BKENC_MAGIC,
  decryptFileBytes,
  encryptFileBytes,
  FileCryptoError,
  inspectBkencHeader,
  type BkencHeaderInfo,
} from "../crypto/fileCrypto";
import { PBKDF2_ITERATIONS } from "../crypto/vaultCrypto";
import {
  calculateEntropyBits,
  classifyPasswordStrength,
  generatePassphrase,
} from "../lib/passwordTools";
import { SlidingPillTabs } from "./ui/SlidingPillTabs";
import { SpotlightCard } from "./ui/SpotlightCard";

interface FileEncryptorViewProps {
  standalone?: boolean;
  onCloseStandalone?: () => void;
  onNotify?: (message: string) => void;
}

type FileMode = "encrypt" | "decrypt";

const BLOCK_COUNT = 24;

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function triggerBlobDownload(bytes: Uint8Array<ArrayBuffer>, fileName: string, mimeType: string) {
  const blob = new Blob([bytes], { type: mimeType || "application/octet-stream" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function FileEncryptorView({
  standalone = false,
  onCloseStandalone,
  onNotify,
}: FileEncryptorViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<FileMode>("encrypt");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileBytes, setFileBytes] = useState<Uint8Array | null>(null);
  const [detectedHeader, setDetectedHeader] = useState<BkencHeaderInfo | null>(
    null
  );
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [dragging, setDragging] = useState(false);

  const [phase, setPhase] = useState<"idle" | "processing" | "done" | "error">(
    "idle"
  );
  const [sealedBlocks, setSealedBlocks] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [resultSummary, setResultSummary] = useState<{
    outName: string;
    outSize: number;
    outBytes: Uint8Array<ArrayBuffer>;
    outMime: string;
  } | null>(null);

  const loadFile = useCallback(async (file: File) => {
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    setSelectedFile(file);
    setFileBytes(bytes);
    setResultSummary(null);
    setPhase("idle");
    setSealedBlocks(0);
    setStatusMessage(null);

    try {
      const header = inspectBkencHeader(bytes);
      setDetectedHeader(header);
      setMode("decrypt");
    } catch {
      setDetectedHeader(null);
      if (file.name.toLowerCase().endsWith(".bkenc")) {
        setMode("decrypt");
      } else {
        setMode("encrypt");
      }
    }
  }, []);

  const handleDrop = useCallback(
    async (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setDragging(false);
      const file = e.dataTransfer.files?.[0];
      if (file) {
        await loadFile(file);
      }
    },
    [loadFile]
  );

  const handleRun = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile || !fileBytes) {
      setPhase("error");
      setStatusMessage("Önce şifrelemek veya çözmek istediğin dosyayı seç.");
      return;
    }
    if (!password) {
      setPhase("error");
      setStatusMessage("İşlem için bir parola girmelisin.");
      return;
    }
    if (mode === "encrypt" && confirmPassword && password !== confirmPassword) {
      setPhase("error");
      setStatusMessage("İki parola alanı birbiriyle eşleşmiyor.");
      return;
    }

    setPhase("processing");
    setStatusMessage(
      mode === "encrypt"
        ? "PBKDF2 (600.000 tur) anahtarı türetiliyor ve AES-256-GCM blokları mühürleniyor…"
        : "Başlık (AAD) doğrulanıyor ve dosya baytları çözülüyor…"
    );
    setSealedBlocks(6);

    try {
      if (mode === "encrypt") {
        const encrypted = await encryptFileBytes(
          fileBytes,
          { name: selectedFile.name, mimeType: selectedFile.type },
          password,
          { iterations: PBKDF2_ITERATIONS }
        );
        const outName = selectedFile.name.endsWith(".bkenc")
          ? selectedFile.name
          : `${selectedFile.name}.bkenc`;
        setSealedBlocks(BLOCK_COUNT);
        setPhase("done");
        setResultSummary({
          outName,
          outSize: encrypted.byteLength,
          outBytes: encrypted,
          outMime: "application/octet-stream",
        });
        setStatusMessage(
          `Dosya AES-256-GCM ile mühürlendi (${formatByteSize(encrypted.byteLength)}).`
        );
        triggerBlobDownload(encrypted, outName, "application/octet-stream");
        onNotify?.(`${outName} şifrelendi ve indirildi.`);
      } else {
        const decrypted = await decryptFileBytes(fileBytes, password);
        setSealedBlocks(BLOCK_COUNT);
        setPhase("done");
        setResultSummary({
          outName: decrypted.metadata.name,
          outSize: decrypted.bytes.byteLength,
          outBytes: decrypted.bytes,
          outMime: decrypted.metadata.mimeType,
        });
        setStatusMessage(
          `Bütünlük doğrulandı. "${decrypted.metadata.name}" kayıpsız geri çözüldü.`
        );
        triggerBlobDownload(
          decrypted.bytes,
          decrypted.metadata.name,
          decrypted.metadata.mimeType
        );
        onNotify?.(`${decrypted.metadata.name} kayıpsız çözüldü.`);
      }
    } catch (err) {
      setPhase("error");
      setSealedBlocks(0);
      setStatusMessage(
        err instanceof FileCryptoError
          ? err.message
          : "Dosya işlemi tamamlanamadı. Parolayı ve dosya bütünlüğünü kontrol et."
      );
    }
  };

  const entropy = calculateEntropyBits(password);
  const strength = classifyPasswordStrength(entropy);

  return (
    <section
      className="space-y-6"
      aria-labelledby="file-encryptor-heading"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="font-mono-code rounded border px-2 py-0.5 text-[11px] font-semibold"
              style={{
                borderColor: "var(--border-hairline)",
                backgroundColor: "var(--surface-subtle)",
                color: "var(--ink-secondary)",
              }}
            >
              VeraCrypt / Age Lite · {BKENC_MAGIC}
            </span>
            {standalone && (
              <span
                className="font-mono-code rounded border px-2 py-0.5 text-[11px] font-semibold"
                style={{
                  borderColor: "var(--accent-safe)",
                  backgroundColor: "var(--accent-safe-bg)",
                  color: "var(--accent-safe)",
                }}
              >
                Kasa Açmadan Kullanılabilir
              </span>
            )}
          </div>
          <h2
            id="file-encryptor-heading"
            className="text-2xl font-bold tracking-tight"
          >
            Yerel Dosya Şifreleyici (.bkenc)
          </h2>
          <p
            className="prose-measure text-sm"
            style={{ color: "var(--ink-secondary)" }}
          >
            PDF, ZIP, fotoğraf veya yedek dosyalarını tarayıcı belleğinde
            AES-256-GCM ve AAD başlık doğrulamasıyla şifrele. Dosya hiçbir
            sunucuya yüklenmez; yalnızca kendi cihazında işlenir.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SlidingPillTabs<FileMode>
            ariaLabel="Dosya şifreleme modu"
            value={mode}
            onChange={(next) => {
              setMode(next);
              setPhase("idle");
              setStatusMessage(null);
            }}
            items={[
              {
                id: "encrypt",
                label: "Şifrele (.bkenc)",
                icon: <Lock className="h-3.5 w-3.5" />,
              },
              {
                id: "decrypt",
                label: "Çöz",
                icon: <Unlock className="h-3.5 w-3.5" />,
              },
            ]}
          />
          {standalone && onCloseStandalone && (
            <button
              type="button"
              onClick={onCloseStandalone}
              className="pressable btn-subtle px-3 py-2 text-xs font-semibold"
            >
              Kasa Kapısına Dön
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Dropzone + Password Form */}
        <form
          onSubmit={handleRun}
          className="panel-frame space-y-5 p-5 sm:p-6 lg:col-span-7"
          noValidate
        >
          {/* Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            className="rounded-xl border border-dashed p-6 text-center transition-colors"
            style={{
              borderColor: dragging
                ? "var(--border-strong)"
                : "var(--border-hairline)",
              backgroundColor: dragging
                ? "var(--surface-elevated)"
                : "var(--surface-subtle)",
            }}
          >
            <input
              ref={fileInputRef}
              id="bkenc-file-input"
              type="file"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  void loadFile(file);
                }
                e.target.value = "";
              }}
            />

            <div className="mx-auto flex flex-col items-center gap-2.5">
              <div
                className="flex h-12 w-12 items-center justify-center rounded-xl border"
                style={{
                  borderColor: "var(--border-hairline)",
                  backgroundColor: "var(--surface-page)",
                }}
                aria-hidden="true"
              >
                {mode === "encrypt" ? (
                  <FileLock2 className="h-5 w-5" />
                ) : (
                  <FileKey2 className="h-5 w-5" />
                )}
              </div>

              {selectedFile ? (
                <div className="space-y-1">
                  <p className="font-mono-code text-sm font-semibold break-all">
                    {selectedFile.name}
                  </p>
                  <p
                    className="font-mono-code text-xs tabular-nums"
                    style={{ color: "var(--ink-muted)" }}
                  >
                    {formatByteSize(selectedFile.size)}
                    {detectedHeader
                      ? ` · ${detectedHeader.magic} · ${detectedHeader.iterations.toLocaleString("tr-TR")} tur`
                      : " · Ham yerel dosya"}
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  <p className="text-sm font-semibold">
                    {mode === "encrypt"
                      ? "Şifrelenecek dosyayı buraya sürükle"
                      : "Çözülecek .bkenc dosyasını buraya sürükle"}
                  </p>
                  <p
                    className="text-xs"
                    style={{ color: "var(--ink-muted)" }}
                  >
                    PDF, ZIP, PNG, DOCX veya herhangi bir ikili dosya desteklenir
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="pressable btn-outline mt-1 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold"
              >
                <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{selectedFile ? "Farklı Dosya Seç" : "Dosya Seç"}</span>
              </button>
            </div>
          </div>

          {/* Password inputs */}
          <div className="space-y-3">
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label
                  htmlFor="bkenc-password"
                  className="text-xs font-medium"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  {mode === "encrypt"
                    ? "Dosya Şifreleme Parolası *"
                    : "Dosya Çözme Parolası *"}
                </label>
                {mode === "encrypt" && (
                  <button
                    type="button"
                    onClick={() => {
                      const generated = generatePassphrase({
                        wordCount: 4,
                        language: "tr",
                        separator: "-",
                        capitalize: false,
                        includeNumber: true,
                      });
                      setPassword(generated);
                      setConfirmPassword(generated);
                      setShowPassword(true);
                    }}
                    className="pressable inline-flex items-center gap-1 text-[11px] font-semibold underline underline-offset-4"
                    style={{ color: "var(--ink-primary)" }}
                  >
                    <RefreshCw className="h-3 w-3" aria-hidden="true" />
                    <span>Güçlü Kelime Dizisi Öner</span>
                  </button>
                )}
              </div>

              <div className="relative">
                <input
                  id="bkenc-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    mode === "encrypt"
                      ? "Güçlü bir dosya parolası belirle"
                      : "Şifrelemede kullandığın parolayı gir"
                  }
                  autoComplete="off"
                  className="field-input font-mono-code pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="pressable absolute top-1/2 right-2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md"
                  style={{ color: "var(--ink-secondary)" }}
                  aria-label={showPassword ? "Parolayı gizle" : "Parolayı göster"}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>

              {mode === "encrypt" && password.length > 0 && (
                <div className="mt-2 flex items-center justify-between gap-3 text-[11px]">
                  <span style={{ color: "var(--ink-muted)" }}>
                    Tahmini entropi:{" "}
                    <strong
                      className="font-mono-code"
                      style={{ color: "var(--ink-primary)" }}
                    >
                      {entropy} bit
                    </strong>{" "}
                    ({strength.label})
                  </span>
                </div>
              )}
            </div>

            {mode === "encrypt" && (
              <div>
                <label
                  htmlFor="bkenc-password-confirm"
                  className="mb-1.5 block text-xs font-medium"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  Parolayı Doğrula
                </label>
                <input
                  id="bkenc-password-confirm"
                  type={showPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Aynı parolayı tekrar yaz"
                  autoComplete="off"
                  className="field-input font-mono-code"
                />
              </div>
            )}
          </div>

          {statusMessage && (
            <div
              role={phase === "error" ? "alert" : "status"}
              className="flex items-start gap-2.5 rounded-lg border p-3 text-xs leading-relaxed"
              style={{
                borderColor:
                  phase === "error"
                    ? "var(--accent-danger)"
                    : phase === "done"
                      ? "var(--accent-safe)"
                      : "var(--border-hairline)",
                backgroundColor:
                  phase === "error"
                    ? "var(--accent-danger-bg)"
                    : phase === "done"
                      ? "var(--accent-safe-bg)"
                      : "var(--surface-subtle)",
              }}
            >
              {phase === "error" ? (
                <ShieldAlert
                  className="mt-0.5 h-4 w-4 shrink-0"
                  style={{ color: "var(--accent-danger)" }}
                />
              ) : (
                <ShieldCheck
                  className="mt-0.5 h-4 w-4 shrink-0"
                  style={{
                    color:
                      phase === "done"
                        ? "var(--accent-safe)"
                        : "var(--ink-primary)",
                  }}
                />
              )}
              <span>{statusMessage}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="submit"
              disabled={phase === "processing"}
              className="pressable btn-ink inline-flex flex-1 items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold disabled:opacity-50"
            >
              {mode === "encrypt" ? (
                <>
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {phase === "processing"
                      ? "Mühürleniyor…"
                      : "AES-256-GCM ile Şifrele & İndir"}
                  </span>
                </>
              ) : (
                <>
                  <Unlock className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {phase === "processing"
                      ? "Doğrulanıyor…"
                      : "Kayıpsız Çöz & İndir"}
                  </span>
                </>
              )}
            </button>

            {resultSummary && (
              <button
                type="button"
                onClick={() =>
                  triggerBlobDownload(
                    resultSummary.outBytes,
                    resultSummary.outName,
                    resultSummary.outMime
                  )
                }
                className="pressable btn-outline inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>Tekrar İndir</span>
              </button>
            )}
          </div>
        </form>

        {/* Right: Byte Block Sealing Matrix & Container Spec */}
        <SpotlightCard className="p-5 sm:p-6 lg:col-span-5">
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold tracking-tight">
                Bayt Bloğu Mühürleme Durumu
              </h3>
              <span
                className="font-mono-code rounded border px-2 py-0.5 text-[11px]"
                style={{
                  borderColor:
                    phase === "done"
                      ? "var(--accent-safe)"
                      : "var(--border-hairline)",
                  color:
                    phase === "done"
                      ? "var(--accent-safe)"
                      : "var(--ink-muted)",
                }}
              >
                {phase === "done"
                  ? "GCM TAG OK"
                  : phase === "processing"
                    ? "KDF 600K…"
                    : "HAZIR"}
              </span>
            </div>

            {/* 24-block byte sealing matrix */}
            <div
              className="grid grid-cols-6 gap-2"
              aria-label="Şifreleme blok matrisi"
            >
              {Array.from({ length: BLOCK_COUNT }, (_, idx) => {
                const isSealed = idx < sealedBlocks;
                const isActive =
                  phase === "processing" && idx >= sealedBlocks && idx < sealedBlocks + 6;
                const hexLabel = idx.toString(16).toUpperCase().padStart(2, "0");
                return (
                  <div
                    key={idx}
                    className={`font-mono-code flex h-11 flex-col items-center justify-center rounded-lg border text-[10px] ${
                      isSealed ? "byte-block-sealed" : ""
                    }`}
                    style={{
                      animationDelay: isSealed ? `${idx * 16}ms` : undefined,
                      borderColor: isSealed
                        ? "var(--accent-safe)"
                        : isActive
                          ? "var(--accent-copper)"
                          : "var(--border-hairline)",
                      backgroundColor: isSealed
                        ? "var(--accent-safe-bg)"
                        : isActive
                          ? "var(--accent-copper-bg)"
                          : "var(--surface-subtle)",
                      color: isSealed
                        ? "var(--accent-safe)"
                        : isActive
                          ? "var(--accent-copper)"
                          : "var(--ink-muted)",
                    }}
                  >
                    {isSealed ? (
                      <Check className="h-3.5 w-3.5" strokeWidth={2.4} />
                    ) : (
                      <span>{hexLabel}</span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Technical container layout */}
            <div
              className="space-y-2.5 rounded-xl border p-4 text-xs"
              style={{
                borderColor: "var(--border-hairline)",
                backgroundColor: "var(--surface-subtle)",
              }}
            >
              <p className="font-mono-code text-[11px] font-semibold">
                .bkenc Kapsayıcı Yapısı (40 Bayt AAD Başlık)
              </p>
              <dl className="space-y-1.5 text-[11px]">
                <div className="flex justify-between gap-2">
                  <dt style={{ color: "var(--ink-muted)" }}>İmza (0..7)</dt>
                  <dd className="font-mono-code font-semibold">{BKENC_MAGIC}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt style={{ color: "var(--ink-muted)" }}>Anahtar Türetme</dt>
                  <dd className="font-mono-code">PBKDF2-SHA256 · 600.000 tur</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt style={{ color: "var(--ink-muted)" }}>Salt & IV</dt>
                  <dd className="font-mono-code">16 bayt Salt · 12 bayt IV</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt style={{ color: "var(--ink-muted)" }}>Doğrulama</dt>
                  <dd className="font-mono-code">AES-256-GCM + AAD 128-bit Tag</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt style={{ color: "var(--ink-muted)" }}>Dosya Adı Gizliliği</dt>
                  <dd className="font-mono-code">Şifreli gövde içinde gizli</dd>
                </div>
              </dl>
            </div>
          </div>
        </SpotlightCard>
      </div>
    </section>
  );
}
