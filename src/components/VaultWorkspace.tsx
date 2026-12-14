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
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("vault");
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [selectedFolder, setSelectedFolder] = useState<string>("Tümü");
  const [query, setQuery] = useState("");
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [copiedFieldKey, setCopiedFieldKey] = useState<string | null>(null);

  // Modal state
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
    return ["Tümü", ...Array.from(set).sort((a, b) => a.localeCompare(b, "tr"))];
  }, [vault.entries]);

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("tr-TR");
    return vault.entries.filter((entry) => {
      if (category === "favorites" && !entry.favorite) return false;
      if (
        category !== "all" &&
        category !== "favorites" &&
        entry.type !== category
      ) {
        return false;
      }
      if (selectedFolder !== "Tümü" && entry.folder !== selectedFolder) {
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
        .toLocaleLowerCase("tr-TR");
      return haystack.includes(q);
    });
  }, [vault.entries, category, selectedFolder, query]);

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
        Çalışma alanına atla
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
                <strong>Demo Modu (Yalnızca Bellekte):</strong> Örnek verilerle
                tüm kasa, canlı 2FA ve sağlık röntgenini inceliyorsun. Değişiklikler
                diske kaydedilmez.
              </span>
            </span>
            <button
              type="button"
              onClick={onExitDemoToCreate}
              className="pressable btn-ink px-3 py-1 text-[11px] font-semibold"
            >
              Kendi Kasanı Kur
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

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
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
              title="Hareketsizlik otomatik kilit sayacı"
            >
              <Timer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{formatTimer(autoLockSecondsLeft)}</span>
            </span>

            <button
              type="button"
              onClick={() => onLockNow("Manuel kilit")}
              className="pressable btn-ink inline-flex h-9 items-center gap-1.5 px-3 text-xs font-semibold"
              title="Belleği temizle ve anında kilitle (Ctrl+L)"
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Kilitle</span>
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
              onClick={() => {
                const next = !preferences.animationsEnabled;
                onUpdatePreferences({
                  animationsEnabled: next,
                  effectsEnabled: next,
                });
              }}
              className="pressable btn-subtle flex h-9 w-9 items-center justify-center"
              aria-pressed={!preferences.animationsEnabled}
              aria-label={
                preferences.animationsEnabled
                  ? "Animasyonsuz düşük RAM modunu aç"
                  : "Animasyonları aç"
              }
              title={
                preferences.animationsEnabled
                  ? "Animasyonsuz / Düşük RAM modu"
                  : "Animasyonları etkinleştir"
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
              className="pressable btn-subtle flex h-9 w-9 items-center justify-center"
              aria-label="Tema değiştir"
              title="Tema değiştir"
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
              ariaLabel="Kasa araç sekmeleri"
              value={activeTab}
              onChange={setActiveTab}
              items={[
                {
                  id: "vault",
                  label: "Kasa",
                  badge: vault.entries.length,
                  icon: <Shield className="h-3.5 w-3.5" />,
                },
                {
                  id: "totp",
                  label: "Canlı 2FA",
                  badge: totpCount,
                  icon: <Timer className="h-3.5 w-3.5" />,
                },
                {
                  id: "health",
                  label: "Sağlık Röntgeni",
                  badge: `${healthReport.score}/100`,
                  icon: <Activity className="h-3.5 w-3.5" />,
                },
                {
                  id: "generator",
                  label: "Parola Üretici",
                  icon: <KeyRound className="h-3.5 w-3.5" />,
                },
                {
                  id: "files",
                  label: "Dosya Şifreleyici",
                  icon: <FileLock2 className="h-3.5 w-3.5" />,
                },
                {
                  id: "transfer",
                  label: "Aktarım & Ayarlar",
                  icon: <Settings2 className="h-3.5 w-3.5" />,
                },
              ]}
            />
          </div>
        </div>
      </header>

      <main
        id="workspace-main"
        className="mx-auto max-w-6xl px-4 pt-6 sm:px-6"
      >
        {activeTab === "vault" && (
          <section className="space-y-5" aria-labelledby="vault-list-heading">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1
                  id="vault-list-heading"
                  className="text-2xl font-bold tracking-tight"
                >
                  Şifreli Kayıtlar
                </h1>
                <p
                  className="text-xs"
                  style={{ color: "var(--ink-muted)" }}
                >
                  Anlık bellek içi arama · Tüm alanlar AES-256-GCM korumalı
                </p>
              </div>

              <button
                type="button"
                onClick={() => openNewEntry()}
                className="pressable btn-ink inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold sm:text-sm"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Yeni Kayıt</span>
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
                  placeholder="Başlık, kullanıcı, etiket veya not ara…"
                  aria-label="Kasa kayıtlarında ara"
                  className="field-input pl-9"
                />
              </div>

              <SlidingPillTabs<CategoryFilter>
                ariaLabel="Kayıt kategorisi filtresi"
                size="sm"
                value={category}
                onChange={setCategory}
                items={[
                  { id: "all", label: "Tümü", badge: vault.entries.length },
                  {
                    id: "favorites",
                    label: "Favoriler",
                    badge: vault.entries.filter((e) => e.favorite).length,
                  },
                  { id: "login", label: "Giriş" },
                  { id: "note", label: "Notlar" },
                  { id: "card", label: "Kart / IBAN" },
                  { id: "wifi", label: "Wi-Fi / SSH" },
                ]}
              />
            </div>

            {/* Folder chips */}
            {folders.length > 2 && (
              <div
                className="flex flex-wrap items-center gap-1.5"
                role="group"
                aria-label="Klasör filtresi"
              >
                {folders.map((folder) => {
                  const active = selectedFolder === folder;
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
                      {folder}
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
                    ? "Kasan henüz boş"
                    : "Aramana uyan kayıt bulunamadı"}
                </h2>
                <p
                  className="max-w-md text-xs leading-relaxed"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  {vault.entries.length === 0
                    ? "İlk giriş hesabını, güvenli notunu, kart/IBAN bilgisini veya Wi-Fi/SSH anahtarını ekleyebilir ya da Chrome/Bitwarden CSV aktarabilirsin."
                    : "Filtreleri sıfırlamayı veya farklı bir anahtar kelime denemeyi seçebilirsin."}
                </p>
                {vault.entries.length === 0 && (
                  <button
                    type="button"
                    onClick={() => openNewEntry()}
                    className="pressable btn-ink mt-1 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>İlk Kaydı Ekle</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {filteredEntries.map((entry) => {
                  const revealed = Boolean(revealedIds[entry.id]);
                  const primarySecret =
                    entry.password || entry.cardNumber || entry.iban || entry.sshKey;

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
                                ? `${entry.title} favorilerden çıkar`
                                : `${entry.title} favorilere ekle`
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
                            aria-label={`${entry.title} kaydını düzenle`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Secret / Scramble Reveal Box */}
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
                                  ? `${entry.title} gizli bilgisini gizle`
                                  : `${entry.title} gizli bilgisini göster`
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
                                  `${entry.title} parolası`
                                )
                              }
                              aria-label={`${entry.title} parolasını kopyala`}
                            />
                          </div>
                        </div>
                      )}

                      {/* Extra quick-copy rows for card IBAN / username / note preview */}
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
                            {revealed
                              ? entry.notes
                              : "Şifreli not içeriği gizli — görüntülemek için Göster düğmesine bas."}
                          </pre>
                          <div className="mt-2 flex items-center justify-end gap-1.5">
                            <IconMorphButton
                              active={revealed}
                              idleIcon={<Eye className="h-3.5 w-3.5" />}
                              activeIcon={<EyeOff className="h-3.5 w-3.5" />}
                              label="Göster"
                              activeLabel="Gizle"
                              onClick={() => toggleReveal(entry.id)}
                            />
                            <IconMorphButton
                              active={copiedFieldKey === `${entry.id}:note`}
                              idleIcon={<Copy className="h-3.5 w-3.5" />}
                              activeIcon={<Check className="h-3.5 w-3.5" />}
                              label="Kopyala"
                              activeLabel="Kopyalandı"
                              onClick={() =>
                                handleCopyField(
                                  `${entry.id}:note`,
                                  entry.notes ?? "",
                                  `${entry.title} notu`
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
                            activeLabel="Kopyalandı"
                            onClick={() =>
                              handleCopyField(
                                `${entry.id}:iban`,
                                entry.iban ?? "",
                                `${entry.title} IBAN`
                              )
                            }
                          />
                        </div>
                      )}

                      {/* Footer metadata & tags */}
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
                                `${entry.title} kullanıcı adı`
                              )
                            }
                            className="font-mono-code underline-offset-4 hover:underline"
                            style={{ color: "var(--ink-muted)" }}
                          >
                            {copiedFieldKey === `${entry.id}:user`
                              ? "Kullanıcı kopyalandı"
                              : "Kullanıcıyı kopyala"}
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
          <HealthXRayView
            entries={vault.entries}
            onEditEntry={openEditById}
          />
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
