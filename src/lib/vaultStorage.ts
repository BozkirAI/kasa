import type {
  AppPreferences,
  EncryptedVaultEnvelope,
  MergeStats,
  VaultData,
  VaultEntry,
} from "../types/vault";

export const VAULT_STORAGE_KEY = "bozkiredu-kasa-vault-v1";
export const PREFS_STORAGE_KEY = "bozkiredu-kasa-prefs-v1";

export const DEFAULT_PREFERENCES: AppPreferences = {
  autoLockMinutes: 2,
  clipboardClearEnabled: true,
  clipboardClearSeconds: 20,
  animationsEnabled: true,
  effectsEnabled: true,
};

export function createEmptyVault(vaultName = "KonPLR Kasam"): VaultData {
  const now = new Date().toISOString();
  return {
    schemaVersion: 1,
    vaultName,
    createdAt: now,
    updatedAt: now,
    entries: [],
  };
}

export function generateEntryId(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return globalThis.crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function loadStoredEnvelope(): EncryptedVaultEnvelope | null {
  try {
    const raw = localStorage.getItem(VAULT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as EncryptedVaultEnvelope;
    if (parsed && parsed.format === "bozkiredu-kasa-v1") {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveStoredEnvelope(envelope: EncryptedVaultEnvelope): void {
  localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(envelope));
}

export function clearStoredEnvelope(): void {
  localStorage.removeItem(VAULT_STORAGE_KEY);
}

export function loadPreferences(): AppPreferences {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFERENCES };
    const parsed = JSON.parse(raw) as Partial<AppPreferences>;
    const validLock =
      parsed.autoLockMinutes === 1 ||
      parsed.autoLockMinutes === 2 ||
      parsed.autoLockMinutes === 5 ||
      parsed.autoLockMinutes === 15
        ? parsed.autoLockMinutes
        : DEFAULT_PREFERENCES.autoLockMinutes;
    return {
      autoLockMinutes: validLock,
      clipboardClearEnabled:
        typeof parsed.clipboardClearEnabled === "boolean"
          ? parsed.clipboardClearEnabled
          : DEFAULT_PREFERENCES.clipboardClearEnabled,
      clipboardClearSeconds: 20,
      animationsEnabled:
        typeof parsed.animationsEnabled === "boolean"
          ? parsed.animationsEnabled
          : DEFAULT_PREFERENCES.animationsEnabled,
      effectsEnabled:
        typeof parsed.effectsEnabled === "boolean"
          ? parsed.effectsEnabled
          : DEFAULT_PREFERENCES.effectsEnabled,
    };
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

export function savePreferences(prefs: AppPreferences): void {
  try {
    localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore quota errors
  }
}

function entryFingerprint(entry: VaultEntry): string {
  return [
    entry.type,
    entry.title.trim().toLowerCase(),
    (entry.url ?? "").trim().toLowerCase(),
    (entry.username ?? "").trim().toLowerCase(),
    entry.password ?? "",
    (entry.totpSecret ?? "").trim().toUpperCase(),
    entry.cardNumber ?? "",
    entry.iban ?? "",
    entry.networkSsid ?? "",
    entry.notes ?? "",
  ].join("\u001f");
}

/**
 * Conflict-free deterministic merge of two decrypted VaultData structures.
 * - Matching ID: keeps the newer `updatedAt` entry (or keeps incoming if newer).
 * - Different ID with identical content fingerprint: skips as duplicate.
 * - Distinct new entry: appends cleanly.
 */
export function mergeVaultData(
  local: VaultData,
  incoming: VaultData
): { merged: VaultData; stats: MergeStats } {
  const byId = new Map<string, VaultEntry>();
  const fingerprints = new Set<string>();

  for (const entry of local.entries) {
    byId.set(entry.id, entry);
    fingerprints.add(entryFingerprint(entry));
  }

  let added = 0;
  let updated = 0;
  let skippedDuplicates = 0;

  for (const candidate of incoming.entries) {
    const existing = byId.get(candidate.id);
    if (existing) {
      if (entryFingerprint(existing) === entryFingerprint(candidate)) {
        skippedDuplicates++;
        continue;
      }
      const existingTime = Date.parse(existing.updatedAt) || 0;
      const candidateTime = Date.parse(candidate.updatedAt) || 0;
      if (candidateTime > existingTime) {
        fingerprints.delete(entryFingerprint(existing));
        byId.set(candidate.id, candidate);
        fingerprints.add(entryFingerprint(candidate));
        updated++;
      } else {
        skippedDuplicates++;
      }
      continue;
    }

    const fp = entryFingerprint(candidate);
    if (fingerprints.has(fp)) {
      skippedDuplicates++;
      continue;
    }

    byId.set(candidate.id, candidate);
    fingerprints.add(fp);
    added++;
  }

  const mergedEntries = Array.from(byId.values()).sort(
    (a, b) => (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0)
  );

  return {
    merged: {
      schemaVersion: 1,
      vaultName: local.vaultName || incoming.vaultName || "BozkırEdu Kasam",
      createdAt: local.createdAt || incoming.createdAt,
      updatedAt: new Date().toISOString(),
      entries: mergedEntries,
    },
    stats: {
      added,
      updated,
      skippedDuplicates,
    },
  };
}

/**
 * RFC 4180 CSV parser supporting quoted fields, escaped quotes, CRLF/LF, and UTF-8 BOM.
 */
export function parseCsvRows(rawText: string): string[][] {
  const text = rawText.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && text[i + 1] === "\n") {
        i++;
      }
      row.push(field);
      if (row.some((cell) => cell.trim().length > 0)) {
        rows.push(row);
      }
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some((cell) => cell.trim().length > 0)) {
      rows.push(row);
    }
  }

  return rows;
}

export interface CsvImportResult {
  detectedSource: "Bitwarden" | "Chrome / Tarayıcı" | "Genel CSV";
  entries: VaultEntry[];
  skippedRows: number;
}

/**
 * Imports entries locally from Chrome/Edge/Brave CSV or Bitwarden CSV exports.
 */
export function importEntriesFromCsv(csvText: string): CsvImportResult {
  const rows = parseCsvRows(csvText);
  if (rows.length < 2) {
    throw new Error("CSV dosyasında başlık ve en az bir kayıt satırı olmalıdır.");
  }

  const headers = rows[0].map((h) => h.trim().toLowerCase());
  const col = (...names: string[]): number => {
    for (const n of names) {
      const idx = headers.indexOf(n);
      if (idx !== -1) return idx;
    }
    return -1;
  };

  const isBitwarden =
    headers.includes("login_username") || headers.includes("login_password");
  const isChrome =
    !isBitwarden &&
    headers.includes("url") &&
    headers.includes("username") &&
    headers.includes("password");

  const idxName = col("name", "title", "site");
  const idxUrl = col("login_uri", "url", "uri", "website");
  const idxUser = col("login_username", "username", "user", "email");
  const idxPass = col("login_password", "password", "pass");
  const idxTotp = col("login_totp", "totp", "otp");
  const idxNotes = col("notes", "note", "extra");
  const idxFolder = col("folder", "group", "category");
  const idxFav = col("favorite", "starred");
  const idxType = col("type");

  const entries: VaultEntry[] = [];
  let skippedRows = 0;
  const now = new Date().toISOString();

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const read = (idx: number) => (idx >= 0 && idx < r.length ? r[idx].trim() : "");

    const rawName = read(idxName);
    const url = read(idxUrl);
    const username = read(idxUser);
    const password = read(idxPass);
    const totpSecret = read(idxTotp);
    const notes = read(idxNotes);
    const folder = read(idxFolder) || "İçe Aktarılan";
    const favVal = read(idxFav).toLowerCase();
    const rowType = read(idxType).toLowerCase();

    if (!rawName && !url && !username && !password && !notes) {
      skippedRows++;
      continue;
    }

    let derivedTitle = rawName;
    if (!derivedTitle && url) {
      try {
        derivedTitle = new URL(url).hostname.replace(/^www\./, "");
      } catch {
        derivedTitle = url;
      }
    }
    if (!derivedTitle) {
      derivedTitle = username || `Kayıt #${i}`;
    }

    const isNote = rowType === "note" || (!password && !username && !url && Boolean(notes));

    entries.push({
      id: generateEntryId(),
      type: isNote ? "note" : "login",
      title: derivedTitle,
      favorite: favVal === "1" || favVal === "true",
      folder,
      tags: [isBitwarden ? "bitwarden" : isChrome ? "chrome" : "csv"],
      url: url || undefined,
      username: username || undefined,
      password: password || undefined,
      totpSecret: totpSecret || undefined,
      notes: notes || undefined,
      createdAt: now,
      updatedAt: now,
      passwordUpdatedAt: password ? now : undefined,
    });
  }

  return {
    detectedSource: isBitwarden
      ? "Bitwarden"
      : isChrome
        ? "Chrome / Tarayıcı"
        : "Genel CSV",
    entries,
    skippedRows,
  };
}
