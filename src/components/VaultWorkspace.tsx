import { useMemo, useState } from "react";
import {
  Activity,
  Check,
  Contrast,
  Copy,
  CreditCard,
  Eye,
  EyeOff,
  FileLock2,
  FileText,
  Globe,
  KeyRound,
  Lock,
  Pencil,
  Plus,
  Search,
  Settings2,
  Shield,
  Sparkles,
  Star,
  Timer,
  Wifi,
  Zap,
  ZapOff,
} from "lucide-react";
import { useI18n } from "../lib/i18n";
import { auditVaultPasswords } from "../lib/passwordTools";
import type {
  AppPreferences,
  EntryType,
  MergeStats,
  ResolvedTheme,
  ThemePresetId,
  VaultData,
  VaultEntry,
  WorkspaceTab,
} from "../types/vault";
import { EntryEditorModal } from "./EntryEditorModal";
import { FileEncryptorView } from "./FileEncryptorView";
import { GeneratorView } from "./GeneratorView";
import { HealthXRayView } from "./HealthXRayView";
import { TotpDeckView } from "./TotpDeckView";
import { TransferSettingsView } from "./TransferSettingsView";
import { BrandMark } from "./ui/BrandMark";
import { IconMorphButton } from "./ui/IconMorphButton";
import { ScrambleSecret } from "./ui/ScrambleSecret";
import { SlidingPillTabs } from "./ui/SlidingPillTabs";
import { SpotlightCard } from "./ui/SpotlightCard";

interface VaultWorkspaceProps {
  vault: VaultData;
  isDemoMode: boolean;
  preferences: AppPreferences;
  themePreset: ThemePresetId;
  resolvedTheme: ResolvedTheme;
  autoLockSecondsLeft: number;
  onLockNow: (reason: string) => void;
  onExitDemoToCreate: () => void;
  onToggleTheme: (e: React.MouseEvent<HTMLElement>) => void;
  onSelectTheme: (
    preset: ThemePresetId,
    origin?: { x: number; y: number }
  ) => void;
  onUpdatePreferences: (patch: Partial<AppPreferences>) => void;
  onSaveEntry: (entry: VaultEntry) => Promise<void>;
  onDeleteEntry: (entryId: string) => Promise<void>;
  onToggleFavorite: (entryId: string) => Promise<void>;
  onCopySecret: (value: string, label: string) => void;
  onExportVault: () => Promise<void>;
  onMergeIncomingVault: (incoming: VaultData) => Promise<MergeStats>;
  onImportCsvEntries: (entries: VaultEntry[], source: string) => Promise<void>;
  onChangeMasterPassword?: (
    currentPassword: string,
    newPassword: string
  ) => Promise<void>;
}

type CategoryFilter = "all" | "favorites" | EntryType;

const ALL_FOLDERS_SENTINEL = "__ALL__";

function formatTimer(sec: number): string {
  const safe = Math.max(0, sec);
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function EntryTypeIcon({ type }: { type: EntryType }) {
  if (type === "note") return <FileText className="h-4 w-4" />;
  if (type === "card") return <CreditCard className="h-4 w-4" />;
  if (type === "wifi") return <Wifi className="h-4 w-4" />;
  return <Globe className="h-4 w-4" />;
}

export function VaultWorkspace({
  vault,
  isDemoMode,
  preferences,
  themePreset,
  resolvedTheme,
  autoLockSecondsLeft,
  onLockNow,
  onExitDemoToCreate,
  onToggleTheme,
  onSelectTheme,
  onUpdatePreferences,
  onSaveEntry,
  onDeleteEntry,
  onToggleFavorite,
  onCopySecret,
  onExportVault,
  onMergeIncomingVault,
  onImportCsvEntries,
  onChangeMasterPassword,
}: VaultWorkspaceProps) {
  const { locale, toggleLocale, t } = useI18n();
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("vault");
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [selectedFolder, setSelectedFolder] = useState<string>(
    ALL_FOLDERS_SENTINEL
  );
  const [query, setQuery] = useState("");
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [copiedFieldKey, setCopiedFieldKey] = useState<string | null>(null);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<VaultEntry | null>(null);
  const [prefilledPw, setPrefilledPw] = useState<string | undefined>(undefined);

  const healthReport = useMemo(
    () => auditVaultPasswords(vault.entries),
    [vault.entries]
  );
  const totpCount = useMemo(
    () => vault.entries.filter((e) => Boolean(e.totpSecret)).length,
    [vault.entries]
  );

  const folders = useMemo(() => {
    const set = new Set<string>();
    for (const e of vault.entries) {
      if (e.folder) set.add(e.folder);
    }
    return [
      ALL_FOLDERS_SENTINEL,
      ...Array.from(set).sort((a, b) => a.localeCompare(b, locale)),
    ];
  }, [vault.entries, locale]);

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLocaleLowerCase(locale);
    return vault.entries.filter((entry) => {
      if (category === "favorites" && !entry.favorite) return false;
      if (
        category !== "all" &&
        category !== "favorites" &&
        entry.type !== category
      ) {
        return false;
      }
      if (
        selectedFolder !== ALL_FOLDERS_SENTINEL &&
        entry.folder !== selectedFolder
      ) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        entry.title,
        entry.username,
        entry.url,
        entry.folder,
        entry.bankName,
        entry.networkSsid,
        entry.sshHost,
        entry.notes,
        ...entry.tags,
      ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase(locale);
      return haystack.includes(q);
    });
  }, [vault.entries, category, selectedFolder, query, locale]);

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopyField = (key: string, value: string, label: string) => {
    onCopySecret(value, label);
    setCopiedFieldKey(key);
    window.setTimeout(() => {
      setCopiedFieldKey((prev) => (prev === key ? null : prev));
    }, 1600);
  };

  const openNewEntry = (password?: string) => {
    setEditingEntry(null);
    setPrefilledPw(password);
    setEditorOpen(true);
  };

  const openEditById = (entryId: string) => {
    const found = vault.entries.find((e) => e.id === entryId);
    if (!found) return;
    setEditingEntry(found);
    setPrefilledPw(undefined);
    setEditorOpen(true);
  };

  const handleAddTotpEntry = (payload: {
    title: string;
    issuer?: string;
    username?: string;
    secret: string;
    period: number;
    digits: number;
    algorithm: "SHA-1" | "SHA-256" | "SHA-512";
  }) => {
    const now = new Date().toISOString();
    const entry: VaultEntry = {
      id:
        typeof globalThis.crypto?.randomUUID === "function"
          ? globalThis.crypto.randomUUID()
          : `totp-${Date.now()}`,
      type: "login",
      title: payload.title,
      favorite: true,
      folder: "2FA",
      tags: ["2fa", "totp"],
      username: payload.username,
      totpSecret: payload.secret,
      totpIssuer: payload.issuer,
      totpPeriod: payload.period,
      totpDigits: payload.digits,
      totpAlgorithm: payload.algorithm,
      createdAt: now,
      updatedAt: now,
    };
    void onSaveEntry(entry);
  };

  return (
    <div className="vault-aperture-enter min-h-dvh pb-20">
      <a href="#workspace-main" className="skip-link">
        {t("common.skipToWorkspace")}
      </a>

      {/* Demo mode info strip */}
      {isDemoMode && (
        <div
          role="status"
          className="border-b px-4 py-2 text-xs"
          style={{
            borderColor: "var(--accent-copper)",
            backgroundColor: "var(--accent-copper-bg)",
          }}
        >
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Sparkles
                className="h-3.5 w-3.5 shrink-0"
                style={{ color: "var(--accent-copper)" }}
                aria-hidden="true"
              />
              <span>
                <strong>{t("ws.demoBannerStrong")}</strong>{" "}
                {t("ws.demoBannerText")}
              </span>
            </span>
            <button
              type="button"
              onClick={onExitDemoToCreate}
              className="pressable btn-ink px-3 py-1 text-[11px] font-semibold"
            >
              {t("ws.demoExitBtn")}
            </button>
          </div>
        </div>
      )}

      {/* Sticky Workspace Header */}
      <header
        className="glass-header sticky top-0 z-30 border-b"
        style={{ borderColor: "var(--border-hairline)" }}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <BrandMark resolvedTheme={resolvedTheme} />
            <span
              className="hidden truncate border-l pl-3 text-xs font-semibold md:inline"
              style={{
                borderColor: "var(--border-hairline)",
                color: "var(--ink-secondary)",
              }}
            >
              {vault.vaultName}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <span
              className="font-mono-code hidden items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[11px] tabular-nums sm:inline-flex"
              style={{
                borderColor:
                  autoLockSecondsLeft <= 20
                    ? "var(--accent-copper)"
                    : "var(--border-hairline)",
                backgroundColor: "var(--surface-subtle)",
                color:
                  autoLockSecondsLeft <= 20
                    ? "var(--accent-copper)"
                    : "var(--ink-secondary)",
              }}
              title={t("ws.autoLockTitle")}
            >
              <Timer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{formatTimer(autoLockSecondsLeft)}</span>
            </span>

            <button
              type="button"
              onClick={() => onLockNow(t("ws.lockReasonManual"))}
              className="pressable btn-ink inline-flex h-8 items-center gap-1.5 px-2.5 text-xs font-semibold sm:h-9 sm:px-3"
              title={t("ws.lockTitle")}
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden min-[380px]:inline">{t("ws.lockBtn")}</span>
              <span
                className="font-mono-code hidden rounded px-1 py-0.5 text-[10px] sm:inline"
                style={{
                  backgroundColor:
                    "color-mix(in srgb, var(--inv-ink) 18%, transparent)",
                }}
              >
                Ctrl+L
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
              onClick={() => {
                const next = !preferences.animationsEnabled;
                onUpdatePreferences({
                  animationsEnabled: next,
                  effectsEnabled: next,
                });
              }}
              className="pressable btn-subtle flex h-8 w-8 items-center justify-center sm:h-9 sm:w-9"
              aria-pressed={!preferences.animationsEnabled}
              aria-label={
                preferences.animationsEnabled
                  ? t("common.lowRamEnableTitle")
                  : t("common.lowRamDisableTitle")
              }
              title={
                preferences.animationsEnabled
                  ? t("common.lowRamEnableTitle")
                  : t("common.lowRamDisableTitle")
              }
            >
              {preferences.animationsEnabled ? (
                <Zap className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ZapOff className="h-4 w-4" aria-hidden="true" />
              )}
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

        {/* Shared Sliding Pill Tool Navigation */}
        <div
          className="border-t"
          style={{ borderColor: "var(--border-hairline)" }}
        >
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2 sm:px-6">
            <SlidingPillTabs<WorkspaceTab>
              ariaLabel={t("ws.toolsAria")}
              value={activeTab}
              onChange={setActiveTab}
              items={[
                {
                  id: "vault",
                  label: t("ws.tabVault"),
                  badge: vault.entries.length,
                  icon: <Shield className="h-3.5 w-3.5" />,
                },
                {
                  id: "totp",
                  label: t("ws.tabTotp"),
                  badge: totpCount,
                  icon: <Timer className="h-3.5 w-3.5" />,
                },
                {
                  id: "health",
                  label: t("ws.tabHealth"),
                  badge: `${healthReport.score}/100`,
                  icon: <Activity className="h-3.5 w-3.5" />,
                },
                {
                  id: "generator",
                  label: t("ws.tabGenerator"),
                  icon: <KeyRound className="h-3.5 w-3.5" />,
                },
                {
                  id: "files",
                  label: t("ws.tabFiles"),
                  icon: <FileLock2 className="h-3.5 w-3.5" />,
                },
                {
                  id: "transfer",
                  label: t("ws.tabTransfer"),
                  icon: <Settings2 className="h-3.5 w-3.5" />,
                },
              ]}
            />
          </div>
        </div>
      </header>

      <main id="workspace-main" className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
        {activeTab === "vault" && (
          <section className="space-y-5" aria-labelledby="vault-list-heading">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1
                  id="vault-list-heading"
                  className="text-2xl font-bold tracking-tight"
                >
                  {t("ws.entriesHeading")}
                </h1>
                <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
                  {t("ws.entriesSub")}
                </p>
              </div>

              <button
                type="button"
                onClick={() => openNewEntry()}
                className="pressable btn-ink inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold sm:text-sm"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{t("ws.newEntryBtn")}</span>
              </button>
            </div>

            {/* Search + Category Sliding Pill Filters */}
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative w-full lg:max-w-sm">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
                  style={{ color: "var(--ink-muted)" }}
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t("ws.searchPlaceholder")}
                  aria-label={t("ws.searchAria")}
                  className="field-input pl-9"
                />
              </div>

              <SlidingPillTabs<CategoryFilter>
                ariaLabel={t("ws.catAria")}
                size="sm"
                value={category}
                onChange={setCategory}
                items={[
                  {
                    id: "all",
                    label: t("ws.catAll"),
                    badge: vault.entries.length,
                  },
                  {
                    id: "favorites",
                    label: t("ws.catFavorites"),
                    badge: vault.entries.filter((e) => e.favorite).length,
                  },
                  { id: "login", label: t("ws.catLogin") },
                  { id: "note", label: t("ws.catNote") },
                  { id: "card", label: t("ws.catCard") },
                  { id: "wifi", label: t("ws.catWifi") },
                ]}
              />
            </div>

            {/* Folder chips */}
            {folders.length > 2 && (
              <div
                className="flex flex-wrap items-center gap-1.5"
                role="group"
                aria-label={t("ws.folderAria")}
              >
                {folders.map((folder) => {
                  const active = selectedFolder === folder;
                  const label =
                    folder === ALL_FOLDERS_SENTINEL ? t("common.all") : folder;
                  return (
                    <button
                      key={folder}
                      type="button"
                      onClick={() => setSelectedFolder(folder)}
                      aria-pressed={active}
                      className={`pressable rounded-md border px-2.5 py-1 text-xs font-medium ${
                        active ? "btn-ink" : "btn-subtle"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Entry Cards */}
            {filteredEntries.length === 0 ? (
              <div
                role="status"
                className="panel-frame flex flex-col items-center gap-3 p-10 text-center"
              >
                <Shield
                  className="h-8 w-8"
                  style={{ color: "var(--ink-muted)" }}
                  aria-hidden="true"
                />
                <h2 className="text-base font-semibold">
                  {vault.entries.length === 0
                    ? t("ws.emptyVaultTitle")
                    : t("ws.emptySearchTitle")}
                </h2>
                <p
                  className="max-w-md text-xs leading-relaxed"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  {vault.entries.length === 0
                    ? t("ws.emptyVaultSub")
                    : t("ws.emptySearchSub")}
                </p>
                {vault.entries.length === 0 && (
                  <button
                    type="button"
                    onClick={() => openNewEntry()}
                    className="pressable btn-ink mt-1 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>{t("ws.firstEntryBtn")}</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {filteredEntries.map((entry) => {
                  const revealed = Boolean(revealedIds[entry.id]);
                  const primarySecret =
                    entry.password ||
                    entry.cardNumber ||
                    entry.iban ||
                    entry.sshKey;

                  return (
                    <SpotlightCard key={entry.id} interactive className="p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-start gap-3">
                          <span
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border"
                            style={{
                              borderColor: "var(--border-hairline)",
                              backgroundColor: "var(--surface-subtle)",
                            }}
                            aria-hidden="true"
                          >
                            <EntryTypeIcon type={entry.type} />
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <h2 className="truncate text-sm font-bold sm:text-base">
                                {entry.title}
                              </h2>
                              {entry.totpSecret && (
                                <button
                                  type="button"
                                  onClick={() => setActiveTab("totp")}
                                  className="font-mono-code rounded border px-1.5 py-0.5 text-[10px] font-semibold"
                                  style={{
                                    borderColor: "var(--accent-safe)",
                                    color: "var(--accent-safe)",
                                  }}
                                >
                                  2FA
                                </button>
                              )}
                            </div>
                            <p
                              className="font-mono-code truncate text-xs"
                              style={{ color: "var(--ink-secondary)" }}
                            >
                              {entry.username ||
                                entry.networkSsid ||
                                entry.bankName ||
                                entry.folder}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void onToggleFavorite(entry.id)}
                            className="pressable btn-subtle flex h-8 w-8 items-center justify-center"
                            aria-label={
                              entry.favorite
                                ? t("ws.favRemoveAria", { title: entry.title })
                                : t("ws.favAddAria", { title: entry.title })
                            }
                            aria-pressed={entry.favorite}
                          >
                            <Star
                              className="h-3.5 w-3.5"
                              fill={entry.favorite ? "currentColor" : "none"}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditById(entry.id)}
                            className="pressable btn-subtle flex h-8 w-8 items-center justify-center"
                            aria-label={t("ws.editEntryAria", {
                              title: entry.title,
                            })}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {primarySecret && (
                        <div
                          className="mt-4 flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5"
                          style={{
                            borderColor: "var(--border-hairline)",
                            backgroundColor: "var(--surface-subtle)",
                          }}
                        >
                          <div className="min-w-0 text-xs sm:text-sm">
                            <ScrambleSecret
                              value={primarySecret}
                              revealed={revealed}
                              animationsEnabled={preferences.animationsEnabled}
                            />
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <IconMorphButton
                              active={revealed}
                              idleIcon={<Eye className="h-3.5 w-3.5" />}
                              activeIcon={<EyeOff className="h-3.5 w-3.5" />}
                              onClick={() => toggleReveal(entry.id)}
                              aria-label={
                                revealed
                                  ? t("ws.secretHideAria", {
                                      title: entry.title,
                                    })
                                  : t("ws.secretShowAria", {
                                      title: entry.title,
                                    })
                              }
                            />
                            <IconMorphButton
                              active={copiedFieldKey === `${entry.id}:secret`}
                              idleIcon={<Copy className="h-3.5 w-3.5" />}
                              activeIcon={<Check className="h-3.5 w-3.5" />}
                              onClick={() =>
                                handleCopyField(
                                  `${entry.id}:secret`,
                                  primarySecret,
                                  t("ws.secretCopyLabel", {
                                    title: entry.title,
                                  })
                                )
                              }
                              aria-label={t("ws.secretCopyAria", {
                                title: entry.title,
                              })}
                            />
                          </div>
                        </div>
                      )}

                      {entry.type === "note" && entry.notes && (
                        <div
                          className="mt-3 rounded-lg border p-3 text-xs leading-relaxed"
                          style={{
                            borderColor: "var(--border-hairline)",
                            backgroundColor: "var(--surface-subtle)",
                            color: "var(--ink-secondary)",
                          }}
                        >
                          <pre className="font-mono-code m-0 max-h-28 overflow-y-auto whitespace-pre-wrap break-words">
                            {revealed ? entry.notes : t("ws.noteHidden")}
                          </pre>
                          <div className="mt-2 flex items-center justify-end gap-1.5">
                            <IconMorphButton
                              active={revealed}
                              idleIcon={<Eye className="h-3.5 w-3.5" />}
                              activeIcon={<EyeOff className="h-3.5 w-3.5" />}
                              label={t("common.show")}
                              activeLabel={t("common.hide")}
                              onClick={() => toggleReveal(entry.id)}
                            />
                            <IconMorphButton
                              active={copiedFieldKey === `${entry.id}:note`}
                              idleIcon={<Copy className="h-3.5 w-3.5" />}
                              activeIcon={<Check className="h-3.5 w-3.5" />}
                              label={t("common.copy")}
                              activeLabel={t("common.copied")}
                              onClick={() =>
                                handleCopyField(
                                  `${entry.id}:note`,
                                  entry.notes ?? "",
                                  t("ws.noteCopyLabel", { title: entry.title })
                                )
                              }
                            />
                          </div>
                        </div>
                      )}

                      {entry.type === "card" && entry.iban && (
                        <div className="mt-2.5 flex items-center justify-between gap-2 text-xs">
                          <span
                            className="font-mono-code truncate"
                            style={{ color: "var(--ink-secondary)" }}
                          >
                            IBAN: {revealed ? entry.iban : "TR•• •••• •••• ••••"}
                          </span>
                          <IconMorphButton
                            active={copiedFieldKey === `${entry.id}:iban`}
                            idleIcon={<Copy className="h-3.5 w-3.5" />}
                            activeIcon={<Check className="h-3.5 w-3.5" />}
                            label="IBAN"
                            activeLabel={t("common.copied")}
                            onClick={() =>
                              handleCopyField(
                                `${entry.id}:iban`,
                                entry.iban ?? "",
                                t("ws.ibanCopyLabel", { title: entry.title })
                              )
                            }
                          />
                        </div>
                      )}

                      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className="rounded border px-1.5 py-0.5 font-medium"
                            style={{
                              borderColor: "var(--border-hairline)",
                              color: "var(--ink-secondary)",
                            }}
                          >
                            {entry.folder}
                          </span>
                          {entry.tags.slice(0, 3).map((tag) => (
                            <span
                              key={tag}
                              className="font-mono-code"
                              style={{ color: "var(--ink-muted)" }}
                            >
                              #{tag}
                            </span>
                          ))}
                        </div>

                        {entry.username && (
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyField(
                                `${entry.id}:user`,
                                entry.username ?? "",
                                t("ws.userCopyLabel", { title: entry.title })
                              )
                            }
                            className="font-mono-code underline-offset-4 hover:underline"
                            style={{ color: "var(--ink-muted)" }}
                          >
                            {copiedFieldKey === `${entry.id}:user`
                              ? t("ws.copiedUsername")
                              : t("ws.copyUsername")}
                          </button>
                        )}
                      </div>
                    </SpotlightCard>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {activeTab === "totp" && (
          <TotpDeckView
            entries={vault.entries}
            animationsEnabled={preferences.animationsEnabled}
            onCopySecret={onCopySecret}
            onAddTotpEntry={handleAddTotpEntry}
          />
        )}

        {activeTab === "health" && (
          <HealthXRayView entries={vault.entries} onEditEntry={openEditById} />
        )}

        {activeTab === "generator" && (
          <GeneratorView
            onCopySecret={onCopySecret}
            onUseInNewEntry={(pw) => {
              setActiveTab("vault");
              openNewEntry(pw);
            }}
          />
        )}

        {activeTab === "files" && <FileEncryptorView />}

        {activeTab === "transfer" && (
          <TransferSettingsView
            isDemoMode={isDemoMode}
            preferences={preferences}
            themePreset={themePreset}
            onUpdatePreferences={onUpdatePreferences}
            onSelectTheme={onSelectTheme}
            onExportVault={onExportVault}
            onMergeIncomingVault={onMergeIncomingVault}
            onImportCsvEntries={onImportCsvEntries}
            onChangeMasterPassword={onChangeMasterPassword}
          />
        )}
      </main>

      <EntryEditorModal
        open={editorOpen}
        initialEntry={editingEntry}
        prefilledPassword={prefilledPw}
        onClose={() => setEditorOpen(false)}
        onSave={(entry) => {
          void onSaveEntry(entry);
          setEditorOpen(false);
        }}
        onDelete={(id) => {
          void onDeleteEntry(id);
          setEditorOpen(false);
        }}
      />
    </div>
  );
}
