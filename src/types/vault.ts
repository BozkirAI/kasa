export type ThemePresetId = "bw-dark" | "bw-light" | "paper" | "terminal";

export type ResolvedTheme = "light" | "dark";

export type EntryType = "login" | "note" | "card" | "wifi";

export type WorkspaceTab =
  | "vault"
  | "totp"
  | "health"
  | "generator"
  | "files"
  | "transfer";

export interface VaultEntry {
  id: string;
  type: EntryType;
  title: string;
  favorite: boolean;
  folder: string;
  tags: string[];
  // Login fields
  url?: string;
  username?: string;
  password?: string;
  totpSecret?: string;
  totpIssuer?: string;
  totpPeriod?: number;
  totpDigits?: number;
  totpAlgorithm?: "SHA-1" | "SHA-256" | "SHA-512";
  // Secure note / common notes
  notes?: string;
  // Card & IBAN fields
  cardHolder?: string;
  cardNumber?: string;
  cardExpiry?: string;
  cardCvv?: string;
  iban?: string;
  bankName?: string;
  // Wi-Fi & SSH fields
  networkSsid?: string;
  wifiSecurity?: "WPA3" | "WPA2" | "WEP" | "SSH-Ed25519" | "SSH-RSA";
  sshHost?: string;
  sshKey?: string;
  // Timestamps (ISO strings)
  createdAt: string;
  updatedAt: string;
  passwordUpdatedAt?: string;
}

export interface VaultData {
  schemaVersion: 1;
  vaultName: string;
  createdAt: string;
  updatedAt: string;
  entries: VaultEntry[];
}

export interface EncryptedVaultEnvelope {
  format: "bozkiredu-kasa-v1";
  kdf: "PBKDF2-HMAC-SHA256";
  iterations: number;
  cipher: "AES-256-GCM";
  salt: string; // Base64 16 bytes
  iv: string; // Base64 12 bytes
  ciphertext: string; // Base64 AES-GCM ciphertext + 16-byte tag
  updatedAt: string;
}

export interface AppPreferences {
  autoLockMinutes: 1 | 2 | 5 | 15;
  clipboardClearEnabled: boolean;
  clipboardClearSeconds: 20;
  animationsEnabled: boolean;
  effectsEnabled: boolean;
}

export interface MergeStats {
  added: number;
  updated: number;
  skippedDuplicates: number;
}

export interface PasswordHealthItem {
  entryId: string;
  title: string;
  username?: string;
  type: EntryType;
  entropyBits: number;
  isWeak: boolean;
  isReused: boolean;
  reuseGroupCount: number;
  isOld: boolean;
  ageDays: number;
  strengthLabel: "Çok Zayıf" | "Zayıf" | "Orta" | "Güçlü" | "Çok Güçlü";
}

export interface PasswordHealthReport {
  score: number; // 0..100
  totalChecked: number;
  weakCount: number;
  reusedCount: number;
  oldCount: number;
  strongCount: number;
  averageEntropyBits: number;
  items: PasswordHealthItem[];
}
