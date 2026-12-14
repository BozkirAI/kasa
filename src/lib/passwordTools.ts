import type {
  PasswordHealthItem,
  PasswordHealthReport,
  VaultEntry,
} from "../types/vault";
import { ENGLISH_WORDS, TURKISH_WORDS } from "./wordlists";

const LOWER = "abcdefghijklmnopqrstuvwxyz";
const UPPER = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const DIGITS = "0123456789";
const SYMBOLS = "!@#$%^&*()-_=+[]{}:;,.?/";
const AMBIGUOUS = /[Il1O0|`'"]/g;

export interface RandomPasswordOptions {
  length: number;
  uppercase: boolean;
  lowercase: boolean;
  numbers: boolean;
  symbols: boolean;
  excludeAmbiguous: boolean;
}

export interface PassphraseOptions {
  wordCount: number;
  language: "tr" | "en";
  separator: "-" | "." | "_" | " ";
  capitalize: boolean;
  includeNumber: boolean;
}

/**
 * Unbiased cryptographic uniform integer in [0, max) using rejection sampling.
 */
export function cryptoRandomInt(max: number): number {
  if (!Number.isInteger(max) || max <= 0) {
    throw new Error("cryptoRandomInt için pozitif tam sayı gerekir.");
  }
  const range = 0x1_0000_0000;
  const limit = range - (range % max);
  const buf = new Uint32Array(1);
  while (true) {
    globalThis.crypto.getRandomValues(buf);
    if (buf[0] < limit) {
      return buf[0] % max;
    }
  }
}

export function generateRandomPassword(options: RandomPasswordOptions): string {
  const length = Math.max(8, Math.min(64, Math.floor(options.length)));
  const clean = (pool: string) =>
    options.excludeAmbiguous ? pool.replace(AMBIGUOUS, "") : pool;

  const pools: string[] = [];
  if (options.lowercase) pools.push(clean(LOWER));
  if (options.uppercase) pools.push(clean(UPPER));
  if (options.numbers) pools.push(clean(DIGITS));
  if (options.symbols) pools.push(clean(SYMBOLS));

  if (pools.length === 0) {
    pools.push(clean(LOWER), clean(DIGITS));
  }

  const combined = pools.join("");
  const chars: string[] = [];

  // Guarantee at least one character from each enabled pool
  for (const pool of pools) {
    if (chars.length < length && pool.length > 0) {
      chars.push(pool[cryptoRandomInt(pool.length)]);
    }
  }

  while (chars.length < length) {
    chars.push(combined[cryptoRandomInt(combined.length)]);
  }

  // Cryptographic Fisher-Yates shuffle
  for (let i = chars.length - 1; i > 0; i--) {
    const j = cryptoRandomInt(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  return chars.join("");
}

export function generatePassphrase(options: PassphraseOptions): string {
  const count = Math.max(3, Math.min(8, Math.floor(options.wordCount)));
  const dict = options.language === "en" ? ENGLISH_WORDS : TURKISH_WORDS;
  const words: string[] = [];

  for (let i = 0; i < count; i++) {
    let w = dict[cryptoRandomInt(dict.length)];
    if (options.capitalize) {
      w = w.charAt(0).toUpperCase() + w.slice(1);
    }
    words.push(w);
  }

  if (options.includeNumber) {
    const num = 10 + cryptoRandomInt(90); // 10..99
    words.push(String(num));
  }

  return words.join(options.separator);
}

const COMMON_WEAK_PASSWORDS = new Set([
  "123456",
  "12345678",
  "123456789",
  "1234567890",
  "password",
  "parola",
  "parola123",
  "sifre",
  "sifre123",
  "qwerty",
  "qwerty123",
  "admin",
  "admin123",
  "okul2024",
  "okul2025",
  "okul2026",
  "istanbul",
  "ankara",
  "turkiye",
  "asdfgh",
  "letmein",
  "welcome",
]);

/**
 * Estimates password entropy in bits based on active character pools, length,
 * and penalties for common words, sequential runs, and repeated characters.
 */
export function calculateEntropyBits(password: string): number {
  if (!password) return 0;
  const trimmed = password.trim();
  if (!trimmed) return 0;

  const lower = trimmed.toLowerCase();
  if (COMMON_WEAK_PASSWORDS.has(lower)) {
    return 14;
  }

  // Detect Diceware-style separated passphrase (e.g., bakir-bozkir-bulut-48)
  const sepParts = trimmed.split(/[-._\s]+/).filter(Boolean);
  if (sepParts.length >= 3 && sepParts.every((p) => p.length >= 2)) {
    const wordParts = sepParts.filter((p) => /[a-zA-ZçğıöşüÇĞİÖŞÜ]/.test(p));
    const numParts = sepParts.filter((p) => /^\d+$/.test(p));
    if (wordParts.length >= 3) {
      // Conservative 10 bits per chosen word + ~6.5 bits per 2-digit number
      const phraseBits = wordParts.length * 10.5 + numParts.length * 6.5;
      return Math.round(Math.min(128, phraseBits));
    }
  }

  let poolSize = 0;
  if (/[a-z]/.test(trimmed)) poolSize += 26;
  if (/[A-Z]/.test(trimmed)) poolSize += 26;
  if (/[0-9]/.test(trimmed)) poolSize += 10;
  if (/[^a-zA-Z0-9\s]/.test(trimmed)) poolSize += 32;
  if (/\s/.test(trimmed)) poolSize += 1;

  if (poolSize === 0) return 0;

  let bits = trimmed.length * Math.log2(poolSize);

  // Penalize low unique character ratio (e.g., "aaaa1111")
  const uniqueChars = new Set(trimmed).size;
  const uniqueRatio = uniqueChars / trimmed.length;
  if (uniqueRatio < 0.55) {
    bits *= 0.55;
  } else if (uniqueRatio < 0.72) {
    bits *= 0.8;
  }

  // Penalize simple keyboard / numeric sequences
  if (/(0123|1234|2345|3456|4567|5678|6789|abcd|qwer|asdf|zxcv)/i.test(trimmed)) {
    bits -= 14;
  }

  // Penalize year suffixes like 2024/2025/2026 on short passwords
  if (trimmed.length <= 12 && /(19\d\d|20[0-3]\d)$/.test(trimmed)) {
    bits -= 10;
  }

  return Math.max(6, Math.round(Math.min(140, bits)));
}

export function classifyPasswordStrength(entropyBits: number): {
  label: PasswordHealthItem["strengthLabel"];
  level: 0 | 1 | 2 | 3 | 4;
} {
  if (entropyBits < 32) return { label: "Çok Zayıf", level: 0 };
  if (entropyBits < 50) return { label: "Zayıf", level: 1 };
  if (entropyBits < 68) return { label: "Orta", level: 2 };
  if (entropyBits < 92) return { label: "Güçlü", level: 3 };
  return { label: "Çok Güçlü", level: 4 };
}

export const OLD_PASSWORD_DAYS_THRESHOLD = 180;
export const WEAK_ENTROPY_BITS_THRESHOLD = 50;

/**
 * Audits all password-bearing vault entries for weak entropy, reuse across entries,
 * and age (>180 days), returning a 0..100 Security Score and item breakdown.
 */
export function auditVaultPasswords(
  entries: VaultEntry[],
  nowMs: number = Date.now()
): PasswordHealthReport {
  const candidates = entries.filter(
    (e) => typeof e.password === "string" && e.password.trim().length > 0
  );

  if (candidates.length === 0) {
    return {
      score: 100,
      totalChecked: 0,
      weakCount: 0,
      reusedCount: 0,
      oldCount: 0,
      strongCount: 0,
      averageEntropyBits: 0,
      items: [],
    };
  }

  const freq = new Map<string, number>();
  for (const entry of candidates) {
    const pw = entry.password ?? "";
    freq.set(pw, (freq.get(pw) ?? 0) + 1);
  }

  const items: PasswordHealthItem[] = [];
  let weakCount = 0;
  let reusedCount = 0;
  let oldCount = 0;
  let strongCount = 0;
  let entropySum = 0;
  let scoreAccumulator = 0;

  for (const entry of candidates) {
    const pw = entry.password ?? "";
    const entropyBits = calculateEntropyBits(pw);
    entropySum += entropyBits;

    const reuseGroupCount = freq.get(pw) ?? 1;
    const isReused = reuseGroupCount > 1;
    const isWeak =
      entropyBits < WEAK_ENTROPY_BITS_THRESHOLD || pw.length < 10;

    const refIso = entry.passwordUpdatedAt || entry.updatedAt || entry.createdAt;
    const refTime = Date.parse(refIso);
    const ageDays = Number.isFinite(refTime)
      ? Math.max(0, Math.floor((nowMs - refTime) / 86_400_000))
      : 0;
    const isOld = ageDays >= OLD_PASSWORD_DAYS_THRESHOLD;

    if (isWeak) weakCount++;
    if (isReused) reusedCount++;
    if (isOld) oldCount++;
    if (!isWeak && !isReused && !isOld && entropyBits >= 68) {
      strongCount++;
    }

    // Per-entry health contribution (0..100)
    let entryScore = Math.min(100, Math.round((entropyBits / 80) * 100));
    if (isWeak) entryScore = Math.min(entryScore, 42);
    if (isReused) entryScore -= 30;
    if (isOld) entryScore -= 12;
    entryScore = Math.max(0, Math.min(100, entryScore));
    scoreAccumulator += entryScore;

    items.push({
      entryId: entry.id,
      title: entry.title,
      username: entry.username || entry.networkSsid || entry.sshHost,
      type: entry.type,
      entropyBits,
      isWeak,
      isReused,
      reuseGroupCount,
      isOld,
      ageDays,
      strengthLabel: classifyPasswordStrength(entropyBits).label,
    });
  }

  // Sort most urgent issues first
  items.sort((a, b) => {
    const severity = (x: PasswordHealthItem) =>
      (x.isWeak ? 4 : 0) + (x.isReused ? 3 : 0) + (x.isOld ? 1 : 0);
    const diff = severity(b) - severity(a);
    if (diff !== 0) return diff;
    return a.entropyBits - b.entropyBits;
  });

  return {
    score: Math.round(scoreAccumulator / candidates.length),
    totalChecked: candidates.length,
    weakCount,
    reusedCount,
    oldCount,
    strongCount,
    averageEntropyBits: Math.round(entropySum / candidates.length),
    items,
  };
}
