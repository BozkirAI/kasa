import { useRef, useState } from "react";
import {
  Download,
  FileSpreadsheet,
  Globe,
  KeyRound,
  Layers,
  Palette,
  ShieldCheck,
  Timer,
  Upload,
  ZapOff,
} from "lucide-react";
import { decryptVault, VaultCryptoError } from "../crypto/vaultCrypto";
import { useI18n } from "../lib/i18n";
import { THEME_PRESETS } from "../lib/theme";
import { importEntriesFromCsv } from "../lib/vaultStorage";
import type {
  AppPreferences,
  MergeStats,
  ThemePresetId,
  VaultData,
  VaultEntry,
} from "../types/vault";
import { SpotlightCard } from "./ui/SpotlightCard";

interface TransferSettingsViewProps {
  isDemoMode: boolean;
  preferences: AppPreferences;
  themePreset: ThemePresetId;
  onUpdatePreferences: (patch: Partial<AppPreferences>) => void;
  onSelectTheme: (
    preset: ThemePresetId,
    origin?: { x: number; y: number }
  ) => void;
  onExportVault: () => Promise<void>;
  onMergeIncomingVault: (incoming: VaultData) => Promise<MergeStats>;
  onImportCsvEntries: (entries: VaultEntry[], source: string) => Promise<void>;
  onChangeMasterPassword?: (
    currentPassword: string,
    newPassword: string
  ) => Promise<void>;
}

export function TransferSettingsView({
  isDemoMode,
  preferences,
  themePreset,
  onUpdatePreferences,
  onSelectTheme,
  onExportVault,
  onMergeIncomingVault,
  onImportCsvEntries,
  onChangeMasterPassword,
}: TransferSettingsViewProps) {
  const { locale, setLocale, t, localizeTheme } = useI18n();
  const bkvaultInputRef = useRef<HTMLInputElement>(null);
  const csvInputRef = useRef<HTMLInputElement>(null);

  const [pendingBkvaultRaw, setPendingBkvaultRaw] = useState<unknown | null>(
    null
  );
  const [pendingBkvaultName, setPendingBkvaultName] = useState<string>("");
  const [mergePassword, setMergePassword] = useState("");
  const [mergeStatus, setMergeStatus] = useState<{
    kind: "ok" | "err";
    text: string;
  } | null>(null);
  const [merging, setMerging] = useState(false);

  const [csvStatus, setCsvStatus] = useState<{
    kind: "ok" | "err";
    text: string;
  } | null>(null);

  const [oldPw, setOldPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmNewPw, setConfirmNewPw] = useState("");
  const [pwChangeStatus, setPwChangeStatus] = useState<{
    kind: "ok" | "err";
    text: string;
  } | null>(null);
  const [changingPw, setChangingPw] = useState(false);

  const handleSelectBkvaultFile = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      setPendingBkvaultRaw(parsed);
      setPendingBkvaultName(file.name);
      setMergeStatus(null);
    } catch {
      setMergeStatus({
        kind: "err",
        text: t("set.errBadBkvault"),
      });
    }
  };

  const handleRunMerge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingBkvaultRaw || !mergePassword) return;
    setMerging(true);
    setMergeStatus(null);
    try {
      const { data } = await decryptVault(pendingBkvaultRaw, mergePassword);
      const stats = await onMergeIncomingVault(data);
      setMergeStatus({
        kind: "ok",
        text: t("set.mergeOk", {
          added: stats.added,
          updated: stats.updated,
          skipped: stats.skippedDuplicates,
        }),
      });
      setPendingBkvaultRaw(null);
      setPendingBkvaultName("");
      setMergePassword("");
    } catch (err) {
      setMergeStatus({
        kind: "err",
        text:
          err instanceof VaultCryptoError && locale === "tr"
            ? err.message
            : t("set.mergeErr"),
      });
    } finally {
      setMerging(false);
    }
  };

  const handleCsvFile = async (file: File) => {
    setCsvStatus(null);
    try {
      const text = await file.text();
      const result = importEntriesFromCsv(text);
      if (result.entries.length === 0) {
        setCsvStatus({
          kind: "err",
          text: t("set.csvEmpty"),
        });
        return;
      }
      await onImportCsvEntries(result.entries, result.detectedSource);
      setCsvStatus({
        kind: "ok",
        text: t("set.csvOk", {
          source: result.detectedSource,
          count: result.entries.length,
        }),
      });
    } catch {
      setCsvStatus({
        kind: "err",
        text: t("set.csvErr"),
      });
    }
  };

  const handleMasterPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onChangeMasterPassword) return;
    if (newPw.length < 10) {
      setPwChangeStatus({ kind: "err", text: t("set.pwShort") });
      return;
    }
    if (newPw !== confirmNewPw) {
      setPwChangeStatus({ kind: "err", text: t("set.pwMismatch") });
      return;
    }
    setChangingPw(true);
    setPwChangeStatus(null);
    try {
      await onChangeMasterPassword(oldPw, newPw);
      setOldPw("");
      setNewPw("");
      setConfirmNewPw("");
      setPwChangeStatus({ kind: "ok", text: t("set.pwSuccess") });
    } catch {
      setPwChangeStatus({ kind: "err", text: t("set.pwErr") });
    } finally {
      setChangingPw(false);
    }
  };

  return (
    <section className="space-y-6" aria-labelledby="transfer-settings-heading">
      <div className="space-y-1.5">
        <span
          className="font-mono-code inline-block rounded border px-2 py-0.5 text-[11px] font-semibold"
          style={{
            borderColor: "var(--border-hairline)",
            backgroundColor: "var(--surface-subtle)",
            color: "var(--ink-secondary)",
          }}
        >
          {t("set.badge")}
        </span>
        <h2
          id="transfer-settings-heading"
          className="text-2xl font-bold tracking-tight"
        >
          {t("set.heading")}
        </h2>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Portable .bkvault Export & Conflict-Free Merge */}
        <SpotlightCard className="p-5 sm:p-6">
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <Layers className="h-5 w-5" aria-hidden="true" />
              <h3 className="text-base font-bold">{t("set.bkvaultTitle")}</h3>
            </div>
            <p
              className="text-xs leading-relaxed"
              style={{ color: "var(--ink-secondary)" }}
            >
              {t("set.bkvaultSub")}
            </p>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => void onExportVault()}
                className="pressable btn-ink inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t("set.bkvaultExport")}</span>
              </button>

              <button
                type="button"
                onClick={() => bkvaultInputRef.current?.click()}
                className="pressable btn-outline inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t("set.bkvaultImport")}</span>
              </button>
              <input
                ref={bkvaultInputRef}
                type="file"
                accept=".bkvault,.json,application/json"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleSelectBkvaultFile(f);
                  e.target.value = "";
                }}
              />
            </div>

            {pendingBkvaultRaw !== null && (
              <form
                onSubmit={handleRunMerge}
                className="space-y-3 rounded-xl border p-4"
                style={{
                  borderColor: "var(--border-strong)",
                  backgroundColor: "var(--surface-subtle)",
                }}
              >
                <p className="font-mono-code text-xs font-semibold">
                  {t("set.selectedFile", { name: pendingBkvaultName })}
                </p>
                <label
                  htmlFor="merge-vault-password"
                  className="block text-xs"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  {t("set.mergePwLabel")}
                </label>
                <input
                  id="merge-vault-password"
                  type="password"
                  value={mergePassword}
                  onChange={(e) => setMergePassword(e.target.value)}
                  placeholder={t("set.mergePwPlaceholder")}
                  className="field-input font-mono-code"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPendingBkvaultRaw(null);
                      setMergePassword("");
                    }}
                    className="pressable btn-subtle px-3 py-1.5 text-xs font-semibold"
                  >
                    {t("common.cancel")}
                  </button>
                  <button
                    type="submit"
                    disabled={merging || !mergePassword}
                    className="pressable btn-ink px-3.5 py-1.5 text-xs font-semibold disabled:opacity-50"
                  >
                    {merging ? t("set.merging") : t("set.mergeBtn")}
                  </button>
                </div>
              </form>
            )}

            {mergeStatus && (
              <p
                role={mergeStatus.kind === "err" ? "alert" : "status"}
                className="rounded-lg border px-3 py-2 text-xs font-medium"
                style={{
                  borderColor:
                    mergeStatus.kind === "err"
                      ? "var(--accent-danger)"
                      : "var(--accent-safe)",
                  backgroundColor:
                    mergeStatus.kind === "err"
                      ? "var(--accent-danger-bg)"
                      : "var(--accent-safe-bg)",
                }}
              >
                {mergeStatus.text}
              </p>
            )}
          </div>
        </SpotlightCard>

        {/* Chrome & Bitwarden CSV Importer */}
        <SpotlightCard className="p-5 sm:p-6">
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
              <h3 className="text-base font-bold">{t("set.csvTitle")}</h3>
            </div>
            <p
              className="text-xs leading-relaxed"
              style={{ color: "var(--ink-secondary)" }}
            >
              {t("set.csvSub")}
            </p>

            <button
              type="button"
              onClick={() => csvInputRef.current?.click()}
              className="pressable btn-subtle inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t("set.csvBtn")}</span>
            </button>
            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleCsvFile(f);
                e.target.value = "";
              }}
            />

            {csvStatus && (
              <p
                role={csvStatus.kind === "err" ? "alert" : "status"}
                className="rounded-lg border px-3 py-2 text-xs font-medium"
                style={{
                  borderColor:
                    csvStatus.kind === "err"
                      ? "var(--accent-danger)"
                      : "var(--accent-safe)",
                  backgroundColor:
                    csvStatus.kind === "err"
                      ? "var(--accent-danger-bg)"
                      : "var(--accent-safe-bg)",
                }}
              >
                {csvStatus.text}
              </p>
            )}
          </div>
        </SpotlightCard>

        {/* Auto-Lock, Clipboard & Low-RAM Controls */}
        <SpotlightCard className="p-5 sm:p-6">
          <div className="space-y-5">
            <div className="flex items-center gap-2.5">
              <Timer className="h-5 w-5" aria-hidden="true" />
              <h3 className="text-base font-bold">{t("set.perfTitle")}</h3>
            </div>

            <div>
              <span
                className="mb-2 block text-xs font-semibold"
                style={{ color: "var(--ink-secondary)" }}
              >
                {t("set.autoLockLabel")}
              </span>
              <div className="grid grid-cols-4 gap-2">
                {([1, 2, 5, 15] as const).map((min) => (
                  <button
                    key={min}
                    type="button"
                    onClick={() =>
                      onUpdatePreferences({ autoLockMinutes: min })
                    }
                    className={`pressable py-2 text-xs font-semibold tabular-nums ${
                      preferences.autoLockMinutes === min
                        ? "btn-ink"
                        : "btn-subtle"
                    }`}
                    aria-pressed={preferences.autoLockMinutes === min}
                  >
                    {t("set.minutes", { n: min })}
                  </button>
                ))}
              </div>
            </div>

            <label
              className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border p-3.5 text-xs"
              style={{
                borderColor: "var(--border-hairline)",
                backgroundColor: "var(--surface-subtle)",
              }}
            >
              <div>
                <p className="font-semibold">{t("set.clipTitle")}</p>
                <p style={{ color: "var(--ink-muted)" }}>{t("set.clipSub")}</p>
              </div>
              <input
                type="checkbox"
                checked={preferences.clipboardClearEnabled}
                onChange={(e) =>
                  onUpdatePreferences({
                    clipboardClearEnabled: e.target.checked,
                  })
                }
                className="h-4 w-4 shrink-0 accent-[var(--ink-primary)]"
              />
            </label>

            <label
              className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border p-3.5 text-xs"
              style={{
                borderColor: "var(--border-hairline)",
                backgroundColor: "var(--surface-subtle)",
              }}
            >
              <div className="flex items-start gap-2">
                <ZapOff
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-semibold">{t("set.lowRamTitle")}</p>
                  <p style={{ color: "var(--ink-muted)" }}>
                    {t("set.lowRamSub")}
                  </p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={!preferences.animationsEnabled}
                onChange={(e) => {
                  const lowRam = e.target.checked;
                  onUpdatePreferences({
                    animationsEnabled: !lowRam,
                    effectsEnabled: !lowRam,
                  });
                }}
                className="h-4 w-4 shrink-0 accent-[var(--ink-primary)]"
              />
            </label>
          </div>
        </SpotlightCard>

        {/* Language, Theme Presets & Master Password Rotation */}
        <div className="space-y-5">
          <SpotlightCard className="p-5 sm:p-6">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <Globe className="h-5 w-5" aria-hidden="true" />
                <h3 className="text-base font-bold">{t("set.langTitle")}</h3>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {(
                  [
                    ["tr", "Türkçe", "Varsayılan (TR)"],
                    ["en", "English", "International (EN)"],
                  ] as const
                ).map(([code, title, sub]) => {
                  const active = locale === code;
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setLocale(code)}
                      className="pressable flex items-center justify-between gap-2 rounded-lg border p-3 text-left"
                      style={{
                        borderColor: active
                          ? "var(--border-strong)"
                          : "var(--border-hairline)",
                        backgroundColor: active
                          ? "var(--surface-elevated)"
                          : "var(--surface-subtle)",
                      }}
                      aria-pressed={active}
                    >
                      <div>
                        <p className="text-xs font-bold">{title}</p>
                        <p
                          className="text-[11px]"
                          style={{ color: "var(--ink-muted)" }}
                        >
                          {sub}
                        </p>
                      </div>
                      <span className="font-mono-code text-xs font-bold uppercase">
                        {code}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </SpotlightCard>

          <SpotlightCard className="p-5 sm:p-6">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <Palette className="h-5 w-5" aria-hidden="true" />
                <h3 className="text-base font-bold">{t("set.themeTitle")}</h3>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {THEME_PRESETS.map((themeItem) => {
                  const active = themeItem.id === themePreset;
                  const loc = localizeTheme(themeItem.id);
                  return (
                    <button
                      key={themeItem.id}
                      type="button"
                      onClick={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        onSelectTheme(themeItem.id, {
                          x: rect.left + rect.width / 2,
                          y: rect.top + rect.height / 2,
                        });
                      }}
                      className="pressable flex items-center justify-between gap-2 rounded-lg border p-3 text-left"
                      style={{
                        borderColor: active
                          ? "var(--border-strong)"
                          : "var(--border-hairline)",
                        backgroundColor: active
                          ? "var(--surface-elevated)"
                          : "var(--surface-subtle)",
                      }}
                      aria-pressed={active}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold">{loc.name}</p>
                        <p
                          className="truncate text-[11px]"
                          style={{ color: "var(--ink-muted)" }}
                        >
                          {loc.description}
                        </p>
                      </div>
                      <span
                        className="flex shrink-0 items-center gap-1"
                        aria-hidden="true"
                      >
                        {themeItem.swatches.map((hex, i) => (
                          <span
                            key={i}
                            className="h-3.5 w-3.5 rounded-full border"
                            style={{
                              backgroundColor: hex,
                              borderColor: "var(--border-hairline)",
                            }}
                          />
                        ))}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </SpotlightCard>

          {!isDemoMode && onChangeMasterPassword && (
            <SpotlightCard className="p-5 sm:p-6">
              <form
                onSubmit={handleMasterPasswordSubmit}
                className="space-y-3"
                noValidate
              >
                <div className="flex items-center gap-2.5">
                  <KeyRound className="h-5 w-5" aria-hidden="true" />
                  <h3 className="text-base font-bold">
                    {t("set.pwChangeTitle")}
                  </h3>
                </div>
                <input
                  type="password"
                  value={oldPw}
                  onChange={(e) => setOldPw(e.target.value)}
                  placeholder={t("set.pwCurrent")}
                  aria-label={t("set.pwCurrent")}
                  className="field-input font-mono-code"
                />
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <input
                    type="password"
                    value={newPw}
                    onChange={(e) => setNewPw(e.target.value)}
                    placeholder={t("set.pwNew")}
                    aria-label={t("set.pwNew")}
                    className="field-input font-mono-code"
                  />
                  <input
                    type="password"
                    value={confirmNewPw}
                    onChange={(e) => setConfirmNewPw(e.target.value)}
                    placeholder={t("set.pwConfirm")}
                    aria-label={t("set.pwConfirm")}
                    className="field-input font-mono-code"
                  />
                </div>
                {pwChangeStatus && (
                  <p
                    role={pwChangeStatus.kind === "err" ? "alert" : "status"}
                    className="flex items-center gap-1.5 text-xs font-medium"
                    style={{
                      color:
                        pwChangeStatus.kind === "err"
                          ? "var(--accent-danger)"
                          : "var(--accent-safe)",
                    }}
                  >
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                    <span>{pwChangeStatus.text}</span>
                  </p>
                )}
                <button
                  type="submit"
                  disabled={changingPw || !oldPw || !newPw}
                  className="pressable btn-ink px-4 py-2 text-xs font-semibold disabled:opacity-50"
                >
                  {changingPw ? t("set.pwBtnWorking") : t("set.pwBtnSubmit")}
                </button>
              </form>
            </SpotlightCard>
          )}
        </div>
      </div>
    </section>
  );
}
