import { useEffect, useRef, useState } from "react";
import { RefreshCw, Star, Trash2, X } from "lucide-react";
import { parseTotpInput } from "../crypto/totp";
import { generateRandomPassword } from "../lib/passwordTools";
import { generateEntryId } from "../lib/vaultStorage";
import type { EntryType, VaultEntry } from "../types/vault";
import { SlidingPillTabs } from "./ui/SlidingPillTabs";

interface EntryEditorModalProps {
  open: boolean;
  initialEntry?: VaultEntry | null;
  prefilledPassword?: string;
  onClose: () => void;
  onSave: (entry: VaultEntry) => void;
  onDelete?: (entryId: string) => void;
}

export function EntryEditorModal({
  open,
  initialEntry,
  prefilledPassword,
  onClose,
  onSave,
  onDelete,
}: EntryEditorModalProps) {
  const titleInputRef = useRef<HTMLInputElement>(null);
  const [type, setType] = useState<EntryType>(initialEntry?.type ?? "login");
  const [title, setTitle] = useState(initialEntry?.title ?? "");
  const [favorite, setFavorite] = useState(initialEntry?.favorite ?? false);
  const [folder, setFolder] = useState(initialEntry?.folder ?? "Genel");
  const [tagsRaw, setTagsRaw] = useState((initialEntry?.tags ?? []).join(", "));

  // Login
  const [url, setUrl] = useState(initialEntry?.url ?? "");
  const [username, setUsername] = useState(initialEntry?.username ?? "");
  const [password, setPassword] = useState(
    initialEntry?.password ?? prefilledPassword ?? ""
  );
  const [totpSecret, setTotpSecret] = useState(initialEntry?.totpSecret ?? "");

  // Card / IBAN
  const [bankName, setBankName] = useState(initialEntry?.bankName ?? "");
  const [cardHolder, setCardHolder] = useState(initialEntry?.cardHolder ?? "");
  const [cardNumber, setCardNumber] = useState(initialEntry?.cardNumber ?? "");
  const [cardExpiry, setCardExpiry] = useState(initialEntry?.cardExpiry ?? "");
  const [cardCvv, setCardCvv] = useState(initialEntry?.cardCvv ?? "");
  const [iban, setIban] = useState(initialEntry?.iban ?? "");

  // Wi-Fi / SSH
  const [networkSsid, setNetworkSsid] = useState(
    initialEntry?.networkSsid ?? ""
  );
  const [wifiSecurity, setWifiSecurity] = useState<
    NonNullable<VaultEntry["wifiSecurity"]>
  >(initialEntry?.wifiSecurity ?? "WPA3");
  const [sshHost, setSshHost] = useState(initialEntry?.sshHost ?? "");
  const [sshKey, setSshKey] = useState(initialEntry?.sshKey ?? "");

  // Common note
  const [notes, setNotes] = useState(initialEntry?.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    setType(initialEntry?.type ?? "login");
    setTitle(initialEntry?.title ?? "");
    setFavorite(initialEntry?.favorite ?? false);
    setFolder(initialEntry?.folder ?? "Genel");
    setTagsRaw((initialEntry?.tags ?? []).join(", "));
    setUrl(initialEntry?.url ?? "");
    setUsername(initialEntry?.username ?? "");
    setPassword(initialEntry?.password ?? prefilledPassword ?? "");
    setTotpSecret(initialEntry?.totpSecret ?? "");
    setBankName(initialEntry?.bankName ?? "");
    setCardHolder(initialEntry?.cardHolder ?? "");
    setCardNumber(initialEntry?.cardNumber ?? "");
    setCardExpiry(initialEntry?.cardExpiry ?? "");
    setCardCvv(initialEntry?.cardCvv ?? "");
    setIban(initialEntry?.iban ?? "");
    setNetworkSsid(initialEntry?.networkSsid ?? "");
    setWifiSecurity(initialEntry?.wifiSecurity ?? "WPA3");
    setSshHost(initialEntry?.sshHost ?? "");
    setSshKey(initialEntry?.sshKey ?? "");
    setNotes(initialEntry?.notes ?? "");
    setError(null);
    setConfirmDelete(false);
    const id = window.setTimeout(() => titleInputRef.current?.focus(), 30);
    return () => window.clearTimeout(id);
  }, [open, initialEntry, prefilledPassword]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Kayıt için bir başlık yazmalısın.");
      return;
    }

    let normalizedTotp: string | undefined;
    let totpIssuer: string | undefined = initialEntry?.totpIssuer;
    let totpPeriod = initialEntry?.totpPeriod ?? 30;
    let totpDigits = initialEntry?.totpDigits ?? 6;
    let totpAlgorithm = initialEntry?.totpAlgorithm ?? "SHA-1";

    if (totpSecret.trim()) {
      try {
        const parsed = parseTotpInput(totpSecret);
        normalizedTotp = parsed.secret;
        if (parsed.issuer) totpIssuer = parsed.issuer;
        totpPeriod = parsed.period;
        totpDigits = parsed.digits;
        totpAlgorithm = parsed.algorithm;
      } catch (err) {
        setError(
          err instanceof Error
            ? `2FA / TOTP hatası: ${err.message}`
            : "TOTP anahtarı geçersiz."
        );
        return;
      }
    }

    const now = new Date().toISOString();
    const passwordChanged = (initialEntry?.password ?? "") !== password;

    const tags = tagsRaw
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const saved: VaultEntry = {
      id: initialEntry?.id ?? generateEntryId(),
      type,
      title: title.trim(),
      favorite,
      folder: folder.trim() || "Genel",
      tags,
      url: url.trim() || undefined,
      username: username.trim() || undefined,
      password: password || undefined,
      totpSecret: normalizedTotp,
      totpIssuer,
      totpPeriod,
      totpDigits,
      totpAlgorithm,
      bankName: bankName.trim() || undefined,
      cardHolder: cardHolder.trim() || undefined,
      cardNumber: cardNumber.trim() || undefined,
      cardExpiry: cardExpiry.trim() || undefined,
      cardCvv: cardCvv.trim() || undefined,
      iban: iban.trim() || undefined,
      networkSsid: networkSsid.trim() || undefined,
      wifiSecurity: type === "wifi" ? wifiSecurity : undefined,
      sshHost: sshHost.trim() || undefined,
      sshKey: sshKey.trim() || undefined,
      notes: notes.trim() || undefined,
      createdAt: initialEntry?.createdAt ?? now,
      updatedAt: now,
      passwordUpdatedAt: password
        ? passwordChanged
          ? now
          : initialEntry?.passwordUpdatedAt ?? now
        : undefined,
    };

    onSave(saved);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="entry-modal-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="panel-frame thin-scroll max-h-[90dvh] w-full max-w-2xl overflow-y-auto p-5 sm:p-6">
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 id="entry-modal-title" className="text-lg font-bold tracking-tight">
            {initialEntry ? "Kaydı Düzenle" : "Yeni Şifreli Kayıt"}
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFavorite((f) => !f)}
              className="pressable btn-subtle flex h-9 w-9 items-center justify-center"
              aria-label={favorite ? "Favorilerden çıkar" : "Favorilere ekle"}
              aria-pressed={favorite}
            >
              <Star
                className="h-4 w-4"
                fill={favorite ? "currentColor" : "none"}
              />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="pressable btn-subtle flex h-9 w-9 items-center justify-center"
              aria-label="Pencereyi kapat"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <SlidingPillTabs<EntryType>
            ariaLabel="Kayıt türü"
            size="sm"
            value={type}
            onChange={setType}
            items={[
              { id: "login", label: "Giriş Hesabı" },
              { id: "note", label: "Güvenli Not" },
              { id: "card", label: "Kart / IBAN" },
              { id: "wifi", label: "Wi-Fi / SSH" },
            ]}
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="entry-title"
                className="mb-1 block text-xs font-medium"
                style={{ color: "var(--ink-secondary)" }}
              >
                Başlık *
              </label>
              <input
                ref={titleInputRef}
                id="entry-title"
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Örn. GitHub · Kişisel"
                className="field-input"
              />
            </div>

            <div>
              <label
                htmlFor="entry-folder"
                className="mb-1 block text-xs font-medium"
                style={{ color: "var(--ink-secondary)" }}
              >
                Klasör
              </label>
              <input
                id="entry-folder"
                type="text"
                value={folder}
                onChange={(e) => setFolder(e.target.value)}
                placeholder="Örn. Geliştirme, Eğitim, Finans"
                className="field-input"
              />
            </div>
          </div>

          {type === "login" && (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="entry-url"
                    className="mb-1 block text-xs font-medium"
                    style={{ color: "var(--ink-secondary)" }}
                  >
                    Web Adresi (URL)
                  </label>
                  <input
                    id="entry-url"
                    type="url"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="https://github.com"
                    className="field-input font-mono-code"
                  />
                </div>
                <div>
                  <label
                    htmlFor="entry-username"
                    className="mb-1 block text-xs font-medium"
                    style={{ color: "var(--ink-secondary)" }}
                  >
                    Kullanıcı Adı / E-Posta
                  </label>
                  <input
                    id="entry-username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="deniz@bozkiredu.org"
                    className="field-input font-mono-code"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label
                    htmlFor="entry-password"
                    className="text-xs font-medium"
                    style={{ color: "var(--ink-secondary)" }}
                  >
                    Parola
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setPassword(
                        generateRandomPassword({
                          length: 20,
                          uppercase: true,
                          lowercase: true,
                          numbers: true,
                          symbols: true,
                          excludeAmbiguous: true,
                        })
                      )
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-semibold underline underline-offset-4"
                  >
                    <RefreshCw className="h-3 w-3" aria-hidden="true" />
                    <span>Güçlü Parola Üret</span>
                  </button>
                </div>
                <input
                  id="entry-password"
                  type="text"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Parolayı yaz veya üret"
                  className="field-input font-mono-code"
                />
              </div>

              <div>
                <label
                  htmlFor="entry-totp"
                  className="mb-1 block text-xs font-medium"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  2FA / TOTP Gizli Anahtarı (Base32 veya otpauth:// URI)
                </label>
                <input
                  id="entry-totp"
                  type="text"
                  value={totpSecret}
                  onChange={(e) => setTotpSecret(e.target.value)}
                  placeholder="İsteğe bağlı: JBSWY3DPEHPK3PXP"
                  className="field-input font-mono-code"
                />
              </div>
            </>
          )}

          {type === "card" && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="entry-bank"
                  className="mb-1 block text-xs font-medium"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  Banka / Kurum
                </label>
                <input
                  id="entry-bank"
                  type="text"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  className="field-input"
                />
              </div>
              <div>
                <label
                  htmlFor="entry-holder"
                  className="mb-1 block text-xs font-medium"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  Kart Sahibi
                </label>
                <input
                  id="entry-holder"
                  type="text"
                  value={cardHolder}
                  onChange={(e) => setCardHolder(e.target.value)}
                  className="field-input font-mono-code"
                />
              </div>
              <div>
                <label
                  htmlFor="entry-card-num"
                  className="mb-1 block text-xs font-medium"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  Kart Numarası
                </label>
                <input
                  id="entry-card-num"
                  type="text"
                  value={cardNumber}
                  onChange={(e) => setCardNumber(e.target.value)}
                  placeholder="0000 0000 0000 0000"
                  className="field-input font-mono-code"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor="entry-expiry"
                    className="mb-1 block text-xs font-medium"
                    style={{ color: "var(--ink-secondary)" }}
                  >
                    SKT
                  </label>
                  <input
                    id="entry-expiry"
                    type="text"
                    value={cardExpiry}
                    onChange={(e) => setCardExpiry(e.target.value)}
                    placeholder="09/29"
                    className="field-input font-mono-code"
                  />
                </div>
                <div>
                  <label
                    htmlFor="entry-cvv"
                    className="mb-1 block text-xs font-medium"
                    style={{ color: "var(--ink-secondary)" }}
                  >
                    CVV
                  </label>
                  <input
                    id="entry-cvv"
                    type="text"
                    value={cardCvv}
                    onChange={(e) => setCardCvv(e.target.value)}
                    placeholder="742"
                    className="field-input font-mono-code"
                  />
                </div>
              </div>
              <div className="sm:col-span-2">
                <label
                  htmlFor="entry-iban"
                  className="mb-1 block text-xs font-medium"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  IBAN
                </label>
                <input
                  id="entry-iban"
                  type="text"
                  value={iban}
                  onChange={(e) => setIban(e.target.value)}
                  placeholder="TR00 0000 0000 0000 0000 0000 00"
                  className="field-input font-mono-code"
                />
              </div>
            </div>
          )}

          {type === "wifi" && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="entry-ssid"
                  className="mb-1 block text-xs font-medium"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  Wi-Fi Ağ Adı (SSID)
                </label>
                <input
                  id="entry-ssid"
                  type="text"
                  value={networkSsid}
                  onChange={(e) => setNetworkSsid(e.target.value)}
                  className="field-input font-mono-code"
                />
              </div>
              <div>
                <label
                  htmlFor="entry-wifi-sec"
                  className="mb-1 block text-xs font-medium"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  Güvenlik / Anahtar Türü
                </label>
                <select
                  id="entry-wifi-sec"
                  value={wifiSecurity}
                  onChange={(e) =>
                    setWifiSecurity(
                      e.target.value as NonNullable<VaultEntry["wifiSecurity"]>
                    )
                  }
                  className="field-input font-mono-code"
                >
                  <option value="WPA3">WPA3</option>
                  <option value="WPA2">WPA2</option>
                  <option value="WEP">WEP</option>
                  <option value="SSH-Ed25519">SSH-Ed25519</option>
                  <option value="SSH-RSA">SSH-RSA</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="entry-wifi-pass"
                  className="mb-1 block text-xs font-medium"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  Ağ / Anahtar Parolası
                </label>
                <input
                  id="entry-wifi-pass"
                  type="text"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="field-input font-mono-code"
                />
              </div>
              <div>
                <label
                  htmlFor="entry-ssh-host"
                  className="mb-1 block text-xs font-medium"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  SSH Hedef (user@host:port)
                </label>
                <input
                  id="entry-ssh-host"
                  type="text"
                  value={sshHost}
                  onChange={(e) => setSshHost(e.target.value)}
                  placeholder="deploy@10.24.0.12:2222"
                  className="field-input font-mono-code"
                />
              </div>
              <div className="sm:col-span-2">
                <label
                  htmlFor="entry-ssh-key"
                  className="mb-1 block text-xs font-medium"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  SSH Anahtarı / Parmak İzi
                </label>
                <textarea
                  id="entry-ssh-key"
                  rows={3}
                  value={sshKey}
                  onChange={(e) => setSshKey(e.target.value)}
                  className="field-input font-mono-code"
                />
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="entry-tags"
              className="mb-1 block text-xs font-medium"
              style={{ color: "var(--ink-secondary)" }}
            >
              Etiketler (virgülle ayır)
            </label>
            <input
              id="entry-tags"
              type="text"
              value={tagsRaw}
              onChange={(e) => setTagsRaw(e.target.value)}
              placeholder="kod, 2fa, yedek"
              className="field-input"
            />
          </div>

          <div>
            <label
              htmlFor="entry-notes"
              className="mb-1 block text-xs font-medium"
              style={{ color: "var(--ink-secondary)" }}
            >
              {type === "note" ? "Şifreli Not İçeriği" : "Notlar"}
            </label>
            <textarea
              id="entry-notes"
              rows={type === "note" ? 6 : 3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Bu alandaki tüm metin AES-256-GCM ile şifrelenir."
              className="field-input font-mono-code"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg border px-3 py-2 text-xs font-medium"
              style={{
                borderColor: "var(--accent-danger)",
                backgroundColor: "var(--accent-danger-bg)",
                color: "var(--accent-danger)",
              }}
            >
              {error}
            </p>
          )}

          <div
            className="flex flex-wrap items-center justify-between gap-2 border-t pt-4"
            style={{ borderColor: "var(--border-hairline)" }}
          >
            {initialEntry && onDelete ? (
              confirmDelete ? (
                <div className="flex items-center gap-2">
                  <span
                    className="text-xs font-semibold"
                    style={{ color: "var(--accent-danger)" }}
                  >
                    Kalıcı olarak silinsin mi?
                  </span>
                  <button
                    type="button"
                    onClick={() => onDelete(initialEntry.id)}
                    className="pressable rounded-lg border px-3 py-1.5 text-xs font-semibold"
                    style={{
                      borderColor: "var(--accent-danger)",
                      backgroundColor: "var(--accent-danger)",
                      color: "#ffffff",
                    }}
                  >
                    Evet, Sil
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="pressable btn-subtle px-2.5 py-1.5 text-xs font-semibold"
                  >
                    Vazgeç
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="pressable btn-subtle inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold"
                  style={{ color: "var(--accent-danger)" }}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Kaydı Sil</span>
                </button>
              )
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="pressable btn-subtle px-3.5 py-2 text-xs font-semibold"
              >
                İptal
              </button>
              <button
                type="submit"
                className="pressable btn-ink px-4 py-2 text-xs font-semibold"
              >
                Şifrele ve Kaydet
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
