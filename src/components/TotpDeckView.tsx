import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Copy, Plus, ShieldCheck, Timer } from "lucide-react";
import {
  generateTotp,
  parseTotpInput,
  type TotpResult,
} from "../crypto/totp";
import type { VaultEntry } from "../types/vault";
import { IconMorphButton } from "./ui/IconMorphButton";
import { SpotlightCard } from "./ui/SpotlightCard";

interface TotpDeckViewProps {
  entries: VaultEntry[];
  animationsEnabled: boolean;
  onCopySecret: (value: string, label: string) => void;
  onAddTotpEntry: (payload: {
    title: string;
    issuer?: string;
    username?: string;
    secret: string;
    period: number;
    digits: number;
    algorithm: "SHA-1" | "SHA-256" | "SHA-512";
  }) => void;
}

const RING_RADIUS = 24;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export function TotpDeckView({
  entries,
  animationsEnabled,
  onCopySecret,
  onAddTotpEntry,
}: TotpDeckViewProps) {
  const totpEntries = useMemo(
    () =>
      entries.filter(
        (e) => typeof e.totpSecret === "string" && e.totpSecret.trim().length > 0
      ),
    [entries]
  );

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [codes, setCodes] = useState<Record<string, TotpResult>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  // Quick-add form state
  const [rawInput, setRawInput] = useState("");
  const [customTitle, setCustomTitle] = useState("");
  const [addError, setAddError] = useState<string | null>(null);

  const rafRef = useRef<number | null>(null);

  // 60 FPS smooth wall-clock animation loop (falls back to 250ms interval if animations off)
  useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (!animationsEnabled || reduced) {
      const id = window.setInterval(() => setNowMs(Date.now()), 250);
      return () => window.clearInterval(id);
    }

    const tick = () => {
      setNowMs(Date.now());
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [animationsEnabled]);

  // Recompute HMAC-SHA1/256/512 codes only when the 30s counter window rolls over or entries change
  const epochBucket = Math.floor(nowMs / 1000);
  const counterKey = useMemo(() => {
    return totpEntries
      .map((e) => {
        const period = e.totpPeriod ?? 30;
        return `${e.id}:${e.totpSecret}:${Math.floor(epochBucket / period)}`;
      })
      .join("|");
  }, [totpEntries, epochBucket]);

  useEffect(() => {
    let cancelled = false;
    async function computeAll() {
      const next: Record<string, TotpResult> = {};
      for (const entry of totpEntries) {
        if (!entry.totpSecret) continue;
        try {
          next[entry.id] = await generateTotp(entry.totpSecret, {
            timestampMs: Date.now(),
            period: entry.totpPeriod ?? 30,
            digits: entry.totpDigits ?? 6,
            algorithm: entry.totpAlgorithm ?? "SHA-1",
          });
        } catch {
          // Skip invalid secret gracefully
        }
      }
      if (!cancelled) {
        setCodes(next);
      }
    }
    void computeAll();
    return () => {
      cancelled = true;
    };
  }, [counterKey, totpEntries]);

  const handleCopy = (entry: VaultEntry, code: string) => {
    onCopySecret(code, `${entry.title} 2FA kodu`);
    setCopiedId(entry.id);
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === entry.id ? null : prev));
    }, 1800);
  };

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const parsed = parseTotpInput(rawInput);
      const title =
        customTitle.trim() || parsed.issuer || parsed.label || "Yeni 2FA Hesabı";
      onAddTotpEntry({
        title,
        issuer: parsed.issuer,
        username: parsed.label,
        secret: parsed.secret,
        period: parsed.period,
        digits: parsed.digits,
        algorithm: parsed.algorithm,
      });
      setRawInput("");
      setCustomTitle("");
      setAddError(null);
      setShowAddForm(false);
    } catch (err) {
      setAddError(
        err instanceof Error ? err.message : "Geçerli bir Base32 veya otpauth:// URI gir."
      );
    }
  };

  return (
    <section className="space-y-6" aria-labelledby="totp-deck-heading">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <span
            className="font-mono-code inline-block rounded border px-2 py-0.5 text-[11px] font-semibold"
            style={{
              borderColor: "var(--border-hairline)",
              backgroundColor: "var(--surface-subtle)",
              color: "var(--ink-secondary)",
            }}
          >
            RFC 6238 · HMAC-SHA1 · 30 sn Pencere
          </span>
          <h2 id="totp-deck-heading" className="text-2xl font-bold tracking-tight">
            Canlı 2FA (TOTP) Doğrulayıcı
          </h2>
          <p
            className="prose-measure text-sm"
            style={{ color: "var(--ink-secondary)" }}
          >
            Tüm tek kullanımlık 6 haneli doğrulama kodları cihazının yerel
            saatiyle Web Crypto HMAC üzerinden hesaplanır; internet bağlantısı
            gerekmez.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className="pressable btn-ink inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold sm:text-sm"
          aria-expanded={showAddForm}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>2FA Anahtarı Ekle</span>
        </button>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleQuickAdd}
          className="panel-frame space-y-4 p-5"
          noValidate
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="totp-raw-input"
                className="mb-1.5 block text-xs font-medium"
                style={{ color: "var(--ink-secondary)" }}
              >
                otpauth:// URI veya Base32 Gizli Anahtar *
              </label>
              <input
                id="totp-raw-input"
                type="text"
                value={rawInput}
                onChange={(e) => {
                  setRawInput(e.target.value);
                  if (addError) setAddError(null);
                }}
                placeholder="Örn. JBSWY3DPEHPK3PXP veya otpauth://totp/..."
                className="field-input font-mono-code"
              />
            </div>
            <div>
              <label
                htmlFor="totp-title-input"
                className="mb-1.5 block text-xs font-medium"
                style={{ color: "var(--ink-secondary)" }}
              >
                Hesap Başlığı (isteğe bağlı)
              </label>
              <input
                id="totp-title-input"
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="Örn. GitHub · Kişisel"
                className="field-input"
              />
            </div>
          </div>

          {addError && (
            <p
              role="alert"
              className="rounded-lg border px-3 py-2 text-xs font-medium"
              style={{
                borderColor: "var(--accent-danger)",
                backgroundColor: "var(--accent-danger-bg)",
                color: "var(--accent-danger)",
              }}
            >
              {addError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="pressable btn-subtle px-3 py-1.5 text-xs font-semibold"
            >
              Vazgeç
            </button>
            <button
              type="submit"
              className="pressable btn-ink px-4 py-1.5 text-xs font-semibold"
            >
              Kasaya Ekle
            </button>
          </div>
        </form>
      )}

      {totpEntries.length === 0 ? (
        <div
          role="status"
          className="panel-frame flex flex-col items-center gap-3 p-10 text-center"
        >
          <Timer
            className="h-8 w-8"
            style={{ color: "var(--ink-muted)" }}
            aria-hidden="true"
          />
          <h3 className="text-base font-semibold">Henüz 2FA anahtarı yok</h3>
          <p
            className="max-w-md text-xs leading-relaxed"
            style={{ color: "var(--ink-secondary)" }}
          >
            Bir giriş hesabına TOTP anahtarı ekleyebilir veya yukarıdaki düğmeyle
            doğrudan <code>otpauth://</code> URI / Base32 anahtarı girebilirsin.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {totpEntries.map((entry) => {
            const period = entry.totpPeriod ?? 30;
            const periodMs = period * 1000;
            const elapsedMs = ((nowMs % periodMs) + periodMs) % periodMs;
            const remainingMs = periodMs - elapsedMs;
            const remainingSec = Math.ceil(remainingMs / 1000);
            const progress = Math.max(0, Math.min(1, remainingMs / periodMs));
            const isWarning = remainingMs <= 5000;
            const dashOffset = RING_CIRCUMFERENCE * (1 - progress);
            const result = codes[entry.id];
            const code = result?.code ?? "------";
            const digits = code.split("");
            const isCopied = copiedId === entry.id;
            const counterVal = result?.counter?.toString() ?? "0";

            return (
              <SpotlightCard key={entry.id} interactive className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span
                      className="font-mono-code text-[11px] font-medium"
                      style={{ color: "var(--ink-muted)" }}
                    >
                      {entry.totpIssuer || entry.folder}
                    </span>
                    <h3 className="truncate text-base font-bold tracking-tight">
                      {entry.title}
                    </h3>
                    {entry.username && (
                      <p
                        className="truncate text-xs"
                        style={{ color: "var(--ink-secondary)" }}
                      >
                        {entry.username}
                      </p>
                    )}
                  </div>

                  {/* 60 FPS Circular SVG Countdown Ring */}
                  <div
                    className="relative flex h-14 w-14 shrink-0 items-center justify-center"
                    aria-label={`${remainingSec} saniye kaldı`}
                  >
                    <svg
                      viewBox="0 0 56 56"
                      width={56}
                      height={56}
                      className="-rotate-90"
                      aria-hidden="true"
                    >
                      <circle
                        cx="28"
                        cy="28"
                        r={RING_RADIUS}
                        fill="none"
                        stroke="var(--border-hairline)"
                        strokeWidth="3.5"
                      />
                      <circle
                        cx="28"
                        cy="28"
                        r={RING_RADIUS}
                        fill="none"
                        stroke={
                          isWarning
                            ? "var(--accent-copper)"
                            : "var(--ink-primary)"
                        }
                        strokeWidth="3.5"
                        strokeLinecap="round"
                        strokeDasharray={RING_CIRCUMFERENCE}
                        strokeDashoffset={dashOffset}
                      />
                    </svg>
                    <span
                      className="font-mono-code absolute text-xs font-bold tabular-nums"
                      style={{
                        color: isWarning
                          ? "var(--accent-copper)"
                          : "var(--ink-primary)",
                      }}
                    >
                      {remainingSec}
                    </span>
                  </div>
                </div>

                {/* Odometer 6-digit readout */}
                <div
                  className="mt-5 flex items-center justify-between gap-3 rounded-xl border px-4 py-3"
                  style={{
                    borderColor: isWarning
                      ? "var(--accent-copper)"
                      : "var(--border-hairline)",
                    backgroundColor: isWarning
                      ? "var(--accent-copper-bg)"
                      : "var(--surface-subtle)",
                  }}
                >
                  <div
                    className="font-mono-code flex items-center text-2xl font-bold tracking-[0.14em] tabular-nums sm:text-3xl"
                    style={{
                      color: isWarning
                        ? "var(--accent-copper)"
                        : "var(--ink-primary)",
                    }}
                    aria-live="off"
                  >
                    {digits.map((ch, idx) => (
                      <span
                        key={`${counterVal}-${idx}-${ch}`}
                        className={`odometer-digit ${
                          idx === Math.floor(digits.length / 2) ? "ml-2.5" : ""
                        }`}
                        style={{ animationDelay: `${idx * 24}ms` }}
                      >
                        {ch}
                      </span>
                    ))}
                  </div>

                  <IconMorphButton
                    active={isCopied}
                    idleIcon={<Copy className="h-3.5 w-3.5" />}
                    activeIcon={<Check className="h-3.5 w-3.5" />}
                    label="Kopyala"
                    activeLabel="Kopyalandı"
                    variant={isCopied ? "ink" : "subtle"}
                    onClick={() => handleCopy(entry, code)}
                    aria-label={`${entry.title} 2FA kodunu kopyala`}
                  />
                </div>

                <div className="mt-3 flex items-center justify-between text-[11px]">
                  <span
                    className="font-mono-code inline-flex items-center gap-1"
                    style={{
                      color: isWarning
                        ? "var(--accent-copper)"
                        : "var(--ink-muted)",
                    }}
                  >
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    {isWarning
                      ? "Kod yenilenmek üzere (son 5 sn)"
                      : `${entry.totpAlgorithm ?? "SHA-1"} · ${period}s`}
                  </span>
                  <span
                    className="font-mono-code tabular-nums"
                    style={{ color: "var(--ink-muted)" }}
                  >
                    {digits.length} hane
                  </span>
                </div>
              </SpotlightCard>
            );
          })}
        </div>
      )}
    </section>
  );
}
