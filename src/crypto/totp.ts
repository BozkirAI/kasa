import { toStrictBytes } from "./vaultCrypto";

export type TotpAlgorithm = "SHA-1" | "SHA-256" | "SHA-512";

export interface ParsedTotpConfig {
  secret: string;
  label?: string;
  issuer?: string;
  digits: number;
  period: number;
  algorithm: TotpAlgorithm;
}

export interface TotpResult {
  code: string;
  formattedCode: string;
  remainingSeconds: number;
  remainingMs: number;
  period: number;
  progress: number; // 1.0 -> 0.0
  counter: bigint;
}

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

/**
 * Decodes an RFC 4648 Base32 string (ignoring spaces, hyphens, case, and optional '=' padding).
 */
export function decodeBase32(input: string): Uint8Array<ArrayBuffer> {
  const cleaned = input
    .toUpperCase()
    .replace(/[\s-]+/g, "")
    .replace(/=+$/g, "");

  if (cleaned.length === 0) {
    throw new Error("Base32 gizli anahtarı boş olamaz.");
  }

  let bits = 0;
  let value = 0;
  const output: number[] = [];

  for (let i = 0; i < cleaned.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(cleaned[i]);
    if (idx === -1) {
      throw new Error(`Geçersiz Base32 karakteri: "${cleaned[i]}"`);
    }
    value = (value << 5) | idx;
    bits += 5;

    if (bits >= 8) {
      output.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }

  if (output.length === 0) {
    throw new Error("Base32 gizli anahtarı çok kısa.");
  }

  return toStrictBytes(Uint8Array.from(output));
}

export function encodeBase32(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let out = "";

  for (let i = 0; i < bytes.length; i++) {
    value = (value << 8) | bytes[i];
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }

  if (bits > 0) {
    out += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return out;
}

function normalizeAlgorithm(raw?: string | null): TotpAlgorithm {
  const upper = (raw ?? "SHA1").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (upper === "SHA256") return "SHA-256";
  if (upper === "SHA512") return "SHA-512";
  return "SHA-1";
}

/**
 * Parses either an `otpauth://totp/...` URI or a raw Base32 secret string.
 */
export function parseTotpInput(raw: string): ParsedTotpConfig {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new Error("TOTP anahtarı veya otpauth:// URI giriniz.");
  }

  if (trimmed.toLowerCase().startsWith("otpauth://")) {
    let url: URL;
    try {
      url = new URL(trimmed);
    } catch {
      throw new Error("Geçersiz otpauth:// URI biçimi.");
    }

    if (url.hostname.toLowerCase() !== "totp") {
      throw new Error("Yalnızca otpauth://totp/ (zamana dayalı 2FA) desteklenir.");
    }

    const secret = url.searchParams.get("secret")?.trim() ?? "";
    // Validate Base32 immediately
    decodeBase32(secret);

    const rawLabel = decodeURIComponent(url.pathname.replace(/^\/+/, ""));
    let issuer = url.searchParams.get("issuer")?.trim() || undefined;
    let label = rawLabel || undefined;

    if (rawLabel.includes(":")) {
      const [prefix, rest] = rawLabel.split(":", 2);
      if (!issuer && prefix.trim()) issuer = prefix.trim();
      label = rest.trim() || rawLabel;
    }

    const digitsParam = Number(url.searchParams.get("digits") ?? "6");
    const periodParam = Number(url.searchParams.get("period") ?? "30");
    const digits = digitsParam === 8 ? 8 : 6;
    const period =
      Number.isFinite(periodParam) && periodParam >= 10 && periodParam <= 120
        ? Math.floor(periodParam)
        : 30;

    return {
      secret: secret.toUpperCase().replace(/[\s-]+/g, ""),
      label,
      issuer,
      digits,
      period,
      algorithm: normalizeAlgorithm(url.searchParams.get("algorithm")),
    };
  }

  // Raw Base32 secret
  decodeBase32(trimmed);
  return {
    secret: trimmed.toUpperCase().replace(/[\s-]+/g, ""),
    digits: 6,
    period: 30,
    algorithm: "SHA-1",
  };
}

/**
 * Generates an RFC 6238 TOTP code from raw secret bytes using Web Crypto HMAC.
 */
export async function generateTotpFromBytes(
  secretBytes: Uint8Array,
  options?: {
    timestampMs?: number;
    period?: number;
    digits?: number;
    algorithm?: TotpAlgorithm;
  }
): Promise<TotpResult> {
  const timestampMs = options?.timestampMs ?? Date.now();
  const period = options?.period ?? 30;
  const digits = options?.digits ?? 6;
  const algorithm: TotpAlgorithm = options?.algorithm ?? "SHA-1";

  const periodMs = period * 1000;
  const counter = BigInt(Math.floor(timestampMs / periodMs));
  const elapsedMs = ((timestampMs % periodMs) + periodMs) % periodMs;
  const remainingMs = periodMs - elapsedMs;
  const remainingSeconds = Math.ceil(remainingMs / 1000);
  const progress = Math.max(0, Math.min(1, remainingMs / periodMs));

  const counterBuf = new ArrayBuffer(8);
  const counterView = new DataView(counterBuf);
  counterView.setBigUint64(0, counter, false); // Big-endian 8-byte counter

  const hmacKey = await globalThis.crypto.subtle.importKey(
    "raw",
    toStrictBytes(secretBytes),
    { name: "HMAC", hash: { name: algorithm } },
    false,
    ["sign"]
  );

  const signature = new Uint8Array(
    await globalThis.crypto.subtle.sign("HMAC", hmacKey, counterBuf)
  );

  // RFC 4226 §5.4 Dynamic Truncation
  const offset = signature[signature.length - 1] & 0x0f;
  const binaryCode =
    ((signature[offset] & 0x7f) << 24) |
    ((signature[offset + 1] & 0xff) << 16) |
    ((signature[offset + 2] & 0xff) << 8) |
    (signature[offset + 3] & 0xff);

  const mod = 10 ** digits;
  const code = String(binaryCode % mod).padStart(digits, "0");
  const formattedCode =
    digits === 6
      ? `${code.slice(0, 3)} ${code.slice(3)}`
      : `${code.slice(0, 4)} ${code.slice(4)}`;

  return {
    code,
    formattedCode,
    remainingSeconds,
    remainingMs,
    period,
    progress,
    counter,
  };
}

/**
 * Generates an RFC 6238 TOTP code from a Base32 string or otpauth:// URI.
 */
export async function generateTotp(
  secretOrUri: string,
  options?: {
    timestampMs?: number;
    period?: number;
    digits?: number;
    algorithm?: TotpAlgorithm;
  }
): Promise<TotpResult> {
  const parsed = parseTotpInput(secretOrUri);
  const secretBytes = decodeBase32(parsed.secret);
  return generateTotpFromBytes(secretBytes, {
    timestampMs: options?.timestampMs,
    period: options?.period ?? parsed.period,
    digits: options?.digits ?? parsed.digits,
    algorithm: options?.algorithm ?? parsed.algorithm,
  });
}
