import { useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Contrast,
  Cpu,
  Eye,
  EyeOff,
  FileLock2,
  KeyRound,
  Lock,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  WifiOff,
  Zap,
  ZapOff,
} from "lucide-react";
import {
  decryptVault,
  encryptVault,
  PBKDF2_ITERATIONS,
  VaultCryptoError,
} from "../crypto/vaultCrypto";
import { useI18n } from "../lib/i18n";
import {
  calculateEntropyBits,
  classifyPasswordStrength,
} from "../lib/passwordTools";
import {
  clearStoredEnvelope,
  createEmptyVault,
  saveStoredEnvelope,
} from "../lib/vaultStorage";
import type {
  EncryptedVaultEnvelope,
  ResolvedTheme,
  VaultData,
} from "../types/vault";
import { FileEncryptorView } from "./FileEncryptorView";
import { BrandMark } from "./ui/BrandMark";
import { SpotlightCard } from "./ui/SpotlightCard";
import { VaultWheelDial } from "./ui/VaultWheelDial";

interface VaultGateProps {
  existingEnvelope: EncryptedVaultEnvelope | null;
  resolvedTheme: ResolvedTheme;
  animationsEnabled: boolean;
  onToggleTheme: (e: React.MouseEvent<HTMLElement>) => void;
  onToggleLowRam: () => void;
  onUnlockSuccess: (payload: {
    data: VaultData;
    key: CryptoKey;
    salt: Uint8Array<ArrayBuffer>;
    iterations: number;
    isDemo: boolean;
  }) => void;
  onOpenDemo: () => void;
  onVaultReset: () => void;
}

export function VaultGate({
  existingEnvelope,
  resolvedTheme,
  animationsEnabled,
  onToggleTheme,
  onToggleLowRam,
  onUnlockSuccess,
  onOpenDemo,
  onVaultReset,
}: VaultGateProps) {
  const { locale, toggleLocale, t, localizeStrength } = useI18n();
  const bkvaultFileRef = useRef<HTMLInputElement>(null);

  const [showFileEncryptor, setShowFileEncryptor] = useState(false);
  const [vaultName, setVaultName] = useState("");
  const [masterPassword, setMasterPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [importedEnvelope, setImportedEnvelope] =
    useState<EncryptedVaultEnvelope | null>(null);
  const [importedFileName, setImportedFileName] = useState<string | null>(null);

  const [dialStatus, setDialStatus] = useState<
    "locked" | "deriving" | "unlocked" | "error"
  >("locked");
  const [errorText, setErrorText] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [confirmReset, setConfirmReset] = useState(false);

  const activeEnvelope = importedEnvelope ?? existingEnvelope;
  const isUnlockMode = Boolean(activeEnvelope);

  const triggerError = (msg: string) => {
    setErrorText(msg);
    setDialStatus("error");
    setShakeKey((k) => k + 1);
    window.setTimeout(() => {
      setDialStatus((prev) => (prev === "error" ? "locked" : prev));
    }, 900);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorText(null);

    if (!masterPassword) {
      triggerError(t("gate.errEmptyPw"));
      return;
    }

    if (isUnlockMode && activeEnvelope) {
      setDialStatus("deriving");
      await new Promise((r) => requestAnimationFrame(() => r(undefined)));
      try {
        const result = await decryptVault(activeEnvelope, masterPassword);
        if (importedEnvelope) {
          saveStoredEnvelope(importedEnvelope);
        }
        setDialStatus("unlocked");
        setMasterPassword("");
        setConfirmPassword("");
        window.setTimeout(
          () => {
            onUnlockSuccess({
              data: result.data,
              key: result.key,
              salt: result.salt,
              iterations: result.iterations,
              isDemo: false,
            });
          },
          animationsEnabled ? 220 : 0
        );
      } catch (err) {
        if (err instanceof VaultCryptoError && err.code === "WRONG_PASSWORD") {
          triggerError(t("gate.errWrongPw"));
        } else {
          triggerError(
            err instanceof VaultCryptoError ? err.message : t("gate.errWrongPw")
          );
        }
      }
      return;
    }

    if (masterPassword.length < 10) {
      triggerError(t("gate.errShortPw"));
      return;
    }
    if (masterPassword !== confirmPassword) {
      triggerError(t("gate.errMismatchPw"));
      return;
    }

    setDialStatus("deriving");
    await new Promise((r) => requestAnimationFrame(() => r(undefined)));

    try {
      const freshVault = createEmptyVault(
        vaultName.trim() || t("gate.defaultVaultName")
      );
      const { envelope, key, salt } = await encryptVault(
        freshVault,
        masterPassword
      );
      saveStoredEnvelope(envelope);
      setDialStatus("unlocked");
      setMasterPassword("");
      setConfirmPassword("");
      window.setTimeout(
        () => {
          onUnlockSuccess({
            data: freshVault,
            key,
            salt,
            iterations: PBKDF2_ITERATIONS,
            isDemo: false,
          });
        },
        animationsEnabled ? 220 : 0
      );
    } catch (err) {
      triggerError(err instanceof Error ? err.message : t("gate.errCreate"));
    }
  };

  const handleLoadBkvault = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as EncryptedVaultEnvelope;
      if (!parsed || parsed.format !== "bozkiredu-kasa-v1") {
        triggerError(t("gate.errInvalidBkvault"));
        return;
      }
      setImportedEnvelope(parsed);
      setImportedFileName(file.name);
      setErrorText(null);
      setMasterPassword("");
    } catch {
      triggerError(t("gate.errReadBkvault"));
    }
  };

  const entropyBits = calculateEntropyBits(masterPassword);
  const strength = classifyPasswordStrength(entropyBits);

  return (
    <div className="min-h-dvh">
      <a href="#gate-main" className="skip-link">
        {t("common.skipToContent")}
      </a>

      {/* Editorial Sticky Header */}
      <header
        className="glass-header sticky top-0 z-30 border-b"
        style={{ borderColor: "var(--border-hairline)" }}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6">
          <button
            type="button"
            onClick={() => setShowFileEncryptor(false)}
            className="pressable min-w-0 text-left"
            aria-label={t("common.homeAria")}
          >
            <BrandMark resolvedTheme={resolvedTheme} />
          </button>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <button
              type="button"
              onClick={() => setShowFileEncryptor((v) => !v)}
              className={`pressable inline-flex h-8 items-center gap-1.5 px-2 text-xs font-semibold sm:h-9 sm:px-3 ${
                showFileEncryptor ? "btn-ink" : "btn-subtle"
              }`}
              aria-label={t("gate.fileEncryptorAria")}
            >
              <FileLock2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">
                {t("gate.fileEncryptorBtn")}
              </span>
              <span className="font-mono-code hidden text-[10px] min-[380px]:inline">
                .bkenc
              </span>
            </button>

            <button
              type="button"
              onClick={toggleLocale}
              className="pressable btn-subtle font-mono-code flex h-8 items-center justify-center px-2 text-[11px] font-bold uppercase sm:h-9 sm:px-2.5"
              aria-label={t("common.langSwitchAria")}
              title={t("common.langSwitchTitle")}
            >
              {locale === "tr" ? "EN" : "TR"}
            </button>

            <button
              type="button"
              onClick={onToggleLowRam}
              className="pressable btn-subtle flex h-8 w-8 items-center justify-center gap-1.5 text-xs font-semibold sm:h-9 sm:w-9 md:w-auto md:px-2.5"
              aria-pressed={!animationsEnabled}
              title={
                animationsEnabled
                  ? t("common.lowRamEnableTitle")
                  : t("common.lowRamDisableTitle")
              }
              aria-label={
                animationsEnabled
                  ? t("common.lowRamEnableTitle")
                  : t("common.lowRamDisableTitle")
              }
            >
              {animationsEnabled ? (
                <Zap className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ZapOff className="h-4 w-4" aria-hidden="true" />
              )}
              <span className="hidden md:inline">
                {animationsEnabled ? "60 FPS" : t("common.lowRam")}
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              className="pressable btn-subtle flex h-8 w-8 items-center justify-center sm:h-9 sm:w-9"
              aria-label={t("common.themeToggleAria")}
              title={t("common.themeToggleTitle")}
            >
              <Contrast className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <main
        id="gate-main"
        className="mx-auto max-w-6xl space-y-16 px-4 py-10 sm:px-6 lg:py-14"
      >
        {showFileEncryptor ? (
          <FileEncryptorView
            standalone
            onCloseStandalone={() => setShowFileEncryptor(false)}
          />
        ) : (
          <>
            {/* HERO + VAULT GATE */}
            <section className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
              <div className="space-y-6 lg:col-span-7">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span
                    className="font-mono-code inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-semibold"
                    style={{
                      borderColor: "var(--border-hairline)",
                      backgroundColor: "var(--surface-subtle)",
                      color: "var(--ink-secondary)",
                    }}
                  >
                    <WifiOff className="h-3 w-3" aria-hidden="true" />
                    {t("gate.badgeZeroNet")}
                  </span>
                  <a
                    href="https://mtal.bozkiredu.org"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-opacity hover:opacity-80"
                    style={{
                      borderColor: "var(--border-hairline)",
                      backgroundColor: "var(--surface-page)",
                      color: "var(--ink-secondary)",
                    }}
                  >
                    <span>{t("gate.badgeEcosystem")}</span>
                    <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>

                <h1 className="text-3xl leading-[1.08] tracking-tight sm:text-5xl">
                  <span className="brand-light">{t("gate.heroLead")}</span>
                  <span className="brand-emphasis">
                    {t("gate.heroEmphasis")}
                  </span>
                  <span className="brand-light">{t("gate.heroTail")}</span>
                </h1>

                <p
                  className="prose-measure text-sm leading-relaxed sm:text-base"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  {t("gate.heroSub")}
                </p>

                {/* Vault Gate Form */}
                <form
                  key={shakeKey}
                  onSubmit={handleSubmit}
                  className={`panel-frame space-y-4 p-5 sm:p-6 ${
                    shakeKey > 0 && errorText ? "shake-damped" : ""
                  }`}
                  noValidate
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-bold tracking-tight">
                      {importedFileName
                        ? t("gate.formTitleImported", {
                            name: importedFileName,
                          })
                        : isUnlockMode
                          ? t("gate.formTitleUnlock")
                          : t("gate.formTitleCreate")}
                    </h2>
                    <span
                      className="font-mono-code rounded border px-2 py-0.5 text-[11px]"
                      style={{
                        borderColor: "var(--border-hairline)",
                        backgroundColor: "var(--surface-subtle)",
                        color: "var(--ink-muted)",
                      }}
                    >
                      PBKDF2 600K · AES-256-GCM
                    </span>
                  </div>

                  {!isUnlockMode && (
                    <div>
                      <label
                        htmlFor="gate-vault-name"
                        className="mb-1.5 block text-xs font-medium"
                        style={{ color: "var(--ink-secondary)" }}
                      >
                        {t("gate.vaultNameLabel")}
                      </label>
                      <input
                        id="gate-vault-name"
                        type="text"
                        value={vaultName}
                        onChange={(e) => setVaultName(e.target.value)}
                        placeholder={t("gate.vaultNamePlaceholder")}
                        className="field-input"
                      />
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="gate-master-password"
                      className="mb-1.5 block text-xs font-medium"
                      style={{ color: "var(--ink-secondary)" }}
                    >
                      {t("gate.masterPasswordLabel")}
                    </label>
                    <div className="relative">
                      <input
                        id="gate-master-password"
                        type={showPassword ? "text" : "password"}
                        value={masterPassword}
                        onChange={(e) => {
                          setMasterPassword(e.target.value);
                          if (errorText) setErrorText(null);
                        }}
                        placeholder={
                          isUnlockMode
                            ? t("gate.masterPasswordPlaceholderUnlock")
                            : t("gate.masterPasswordPlaceholderCreate")
                        }
                        autoComplete={
                          isUnlockMode ? "current-password" : "new-password"
                        }
                        aria-invalid={Boolean(errorText)}
                        aria-describedby={errorText ? "gate-error" : undefined}
                        className="field-input font-mono-code pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="pressable absolute top-1/2 right-2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md"
                        style={{ color: "var(--ink-secondary)" }}
                        aria-label={
                          showPassword
                            ? t("gate.masterPasswordHideAria")
                            : t("gate.masterPasswordShowAria")
                        }
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>

                    {!isUnlockMode && masterPassword.length > 0 && (
                      <div className="mt-2 flex items-center justify-between gap-3 text-[11px]">
                        <div className="flex items-center gap-1">
                          {[0, 1, 2, 3].map((i) => (
                            <span
                              key={i}
                              className="h-1.5 w-7 rounded-full"
                              style={{
                                backgroundColor:
                                  i < Math.max(1, strength.level)
                                    ? strength.level >= 3
                                      ? "var(--accent-safe)"
                                      : strength.level === 2
                                        ? "var(--accent-copper)"
                                        : "var(--accent-danger)"
                                    : "var(--surface-elevated)",
                              }}
                            />
                          ))}
                        </div>
                        <span
                          className="font-mono-code tabular-nums"
                          style={{ color: "var(--ink-secondary)" }}
                        >
                          {entropyBits} bit · {localizeStrength(strength.label)}
                        </span>
                      </div>
                    )}
                  </div>

                  {!isUnlockMode && (
                    <div>
                      <label
                        htmlFor="gate-confirm-password"
                        className="mb-1.5 block text-xs font-medium"
                        style={{ color: "var(--ink-secondary)" }}
                      >
                        {t("gate.confirmPasswordLabel")}
                      </label>
                      <input
                        id="gate-confirm-password"
                        type={showPassword ? "text" : "password"}
                        value={confirmPassword}
                        onChange={(e) => {
                          setConfirmPassword(e.target.value);
                          if (errorText) setErrorText(null);
                        }}
                        placeholder={t("gate.confirmPasswordPlaceholder")}
                        autoComplete="new-password"
                        className="field-input font-mono-code"
                      />
                    </div>
                  )}

                  {errorText && (
                    <p
                      id="gate-error"
                      role="alert"
                      className="rounded-lg border px-3 py-2 text-xs font-medium"
                      style={{
                        borderColor: "var(--accent-danger)",
                        backgroundColor: "var(--accent-danger-bg)",
                        color: "var(--accent-danger)",
                      }}
                    >
                      {errorText}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <button
                      type="submit"
                      disabled={dialStatus === "deriving"}
                      className="pressable btn-ink inline-flex flex-1 items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold disabled:opacity-60"
                    >
                      <Lock className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {dialStatus === "deriving"
                          ? t("gate.submitDeriving")
                          : isUnlockMode
                            ? t("gate.submitUnlock")
                            : t("gate.submitCreate")}
                      </span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={onOpenDemo}
                      className="pressable btn-outline inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold sm:text-sm"
                    >
                      <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{t("gate.demoButton")}</span>
                    </button>
                  </div>

                  {/* Secondary Actions */}
                  <div
                    className="flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs"
                    style={{
                      borderColor: "var(--border-hairline)",
                      color: "var(--ink-muted)",
                    }}
                  >
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => bkvaultFileRef.current?.click()}
                        className="pressable inline-flex items-center gap-1.5 font-semibold underline underline-offset-4"
                        style={{ color: "var(--ink-primary)" }}
                      >
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t("gate.openBkvault")}</span>
                      </button>
                      <input
                        ref={bkvaultFileRef}
                        type="file"
                        accept=".bkvault,.json,application/json"
                        className="sr-only"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleLoadBkvault(f);
                          e.target.value = "";
                        }}
                      />
                      {importedEnvelope && (
                        <button
                          type="button"
                          onClick={() => {
                            setImportedEnvelope(null);
                            setImportedFileName(null);
                            setErrorText(null);
                          }}
                          className="underline underline-offset-4"
                        >
                          {t("common.close")}
                        </button>
                      )}
                    </div>

                    {existingEnvelope &&
                      !importedEnvelope &&
                      (confirmReset ? (
                        <div className="flex items-center gap-2">
                          <span style={{ color: "var(--accent-danger)" }}>
                            {t("gate.resetConfirmQuestion")}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              clearStoredEnvelope();
                              setConfirmReset(false);
                              setMasterPassword("");
                              onVaultReset();
                            }}
                            className="font-semibold underline"
                            style={{ color: "var(--accent-danger)" }}
                          >
                            {t("gate.resetConfirmYes")}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmReset(false)}
                          >
                            {t("common.cancel")}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmReset(true)}
                          className="inline-flex items-center gap-1 hover:underline"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{t("gate.resetLocal")}</span>
                        </button>
                      ))}
                  </div>
                </form>
              </div>

              {/* Right Column: Mechanical Concentric Vault Dial & Telemetry */}
              <div className="space-y-4 lg:col-span-5">
                <SpotlightCard className="p-6">
                  <div className="space-y-5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="font-mono-code text-[11px] font-semibold uppercase"
                        style={{ color: "var(--ink-muted)" }}
                      >
                        {t("gate.sealLabel")}
                      </span>
                      <span
                        className="font-mono-code rounded border px-2 py-0.5 text-[11px] font-semibold"
                        style={{
                          borderColor:
                            dialStatus === "deriving"
                              ? "var(--accent-copper)"
                              : dialStatus === "unlocked"
                                ? "var(--accent-safe)"
                                : dialStatus === "error"
                                  ? "var(--accent-danger)"
                                  : "var(--border-hairline)",
                          color:
                            dialStatus === "deriving"
                              ? "var(--accent-copper)"
                              : dialStatus === "unlocked"
                                ? "var(--accent-safe)"
                                : dialStatus === "error"
                                  ? "var(--accent-danger)"
                                  : "var(--ink-secondary)",
                        }}
                      >
                        {dialStatus === "deriving"
                          ? t("gate.dialDeriving")
                          : dialStatus === "unlocked"
                            ? t("gate.dialUnlocked")
                            : dialStatus === "error"
                              ? t("gate.dialError")
                              : existingEnvelope
                                ? t("gate.dialSealed")
                                : t("gate.dialReady")}
                      </span>
                    </div>

                    <VaultWheelDial status={dialStatus} size={216} />

                    <dl
                      className="grid grid-cols-2 gap-2.5 rounded-xl border p-3.5 text-xs"
                      style={{
                        borderColor: "var(--border-hairline)",
                        backgroundColor: "var(--surface-subtle)",
                      }}
                    >
                      <div>
                        <dt
                          className="text-[11px]"
                          style={{ color: "var(--ink-muted)" }}
                        >
                          {t("gate.specKdf")}
                        </dt>
                        <dd className="font-mono-code mt-0.5 font-semibold">
                          PBKDF2 · 600K
                        </dd>
                      </div>
                      <div>
                        <dt
                          className="text-[11px]"
                          style={{ color: "var(--ink-muted)" }}
                        >
                          {t("gate.specCipher")}
                        </dt>
                        <dd className="font-mono-code mt-0.5 font-semibold">
                          AES-256-GCM
                        </dd>
                      </div>
                      <div>
                        <dt
                          className="text-[11px]"
                          style={{ color: "var(--ink-muted)" }}
                        >
                          {t("gate.specSaltIv")}
                        </dt>
                        <dd className="font-mono-code mt-0.5 font-semibold">
                          16B Salt · 12B IV
                        </dd>
                      </div>
                      <div>
                        <dt
                          className="text-[11px]"
                          style={{ color: "var(--ink-muted)" }}
                        >
                          {t("gate.specNet")}
                        </dt>
                        <dd
                          className="font-mono-code mt-0.5 font-semibold"
                          style={{ color: "var(--accent-safe)" }}
                        >
                          {t("gate.specNetVal")}
                        </dd>
                      </div>
                    </dl>
                  </div>
                </SpotlightCard>

                {/* Quick standalone .bkenc promo */}
                <SpotlightCard interactive className="p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border"
                        style={{
                          borderColor: "var(--border-hairline)",
                          backgroundColor: "var(--surface-subtle)",
                        }}
                        aria-hidden="true"
                      >
                        <FileLock2 className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="text-xs font-bold">
                          {t("gate.promoTitle")}
                        </p>
                        <p
                          className="text-[11px]"
                          style={{ color: "var(--ink-muted)" }}
                        >
                          {t("gate.promoSub")}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowFileEncryptor(true)}
                      className="pressable btn-subtle shrink-0 px-3 py-1.5 text-xs font-semibold"
                    >
                      {t("common.open")}
                    </button>
                  </div>
                </SpotlightCard>
              </div>
            </section>

            {/* SECURITY MANIFESTO */}
            <section
              aria-labelledby="manifesto-heading"
              className="space-y-6 border-t pt-12"
              style={{ borderColor: "var(--border-hairline)" }}
            >
              <div className="space-y-1.5">
                <h2
                  id="manifesto-heading"
                  className="text-2xl font-bold tracking-tight"
                >
                  {t("gate.manifestoTitle")}
                </h2>
                <p
                  className="prose-measure text-sm"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  {t("gate.manifestoSub")}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <SpotlightCard className="p-5">
                  <div className="flex items-center gap-2.5">
                    <KeyRound className="h-4 w-4" aria-hidden="true" />
                    <h3 className="text-sm font-bold">{t("gate.m1Title")}</h3>
                  </div>
                  <p
                    className="mt-2.5 text-xs leading-relaxed"
                    style={{ color: "var(--ink-secondary)" }}
                  >
                    {t("gate.m1Body")}
                  </p>
                </SpotlightCard>

                <SpotlightCard className="p-5">
                  <div className="flex items-center gap-2.5">
                    <Cpu className="h-4 w-4" aria-hidden="true" />
                    <h3 className="text-sm font-bold">{t("gate.m2Title")}</h3>
                  </div>
                  <p
                    className="mt-2.5 text-xs leading-relaxed"
                    style={{ color: "var(--ink-secondary)" }}
                  >
                    {t("gate.m2Body")}
                  </p>
                </SpotlightCard>

                <SpotlightCard className="p-5">
                  <div className="flex items-center gap-2.5">
                    <WifiOff className="h-4 w-4" aria-hidden="true" />
                    <h3 className="text-sm font-bold">{t("gate.m3Title")}</h3>
                  </div>
                  <p
                    className="mt-2.5 text-xs leading-relaxed"
                    style={{ color: "var(--ink-secondary)" }}
                  >
                    {t("gate.m3Body")}
                  </p>
                </SpotlightCard>

                <SpotlightCard className="p-5">
                  <div className="flex items-center gap-2.5">
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    <h3 className="text-sm font-bold">{t("gate.m4Title")}</h3>
                  </div>
                  <p
                    className="mt-2.5 text-xs leading-relaxed"
                    style={{ color: "var(--ink-secondary)" }}
                  >
                    {t("gate.m4Body")}
                  </p>
                </SpotlightCard>
              </div>
            </section>
          </>
        )}

        <footer
          className="flex flex-wrap items-center justify-between gap-3 border-t pt-6 text-xs"
          style={{
            borderColor: "var(--border-hairline)",
            color: "var(--ink-muted)",
          }}
        >
          <p>{t("gate.footerLeft")}</p>
          <div className="font-mono-code flex flex-wrap items-center gap-3">
            <span>{t("gate.footerRight")}</span>
            <span aria-hidden="true">·</span>
            <a
              href="https://bozkiredu.org/gizlilik"
              target="_blank"
              rel="noopener noreferrer"
              className="underline-offset-4 hover:underline"
              style={{ color: "var(--ink-secondary)" }}
            >
              {t("gate.privacyLink")}
            </a>
          </div>
        </footer>
      </main>
    </div>
  );
}
