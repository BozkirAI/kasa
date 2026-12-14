import type { EncryptedVaultEnvelope, VaultData } from "../types/vault";

export const VAULT_FORMAT_ID = "bozkiredu-kasa-v1" as const;
export const VAULT_KDF_ID = "PBKDF2-HMAC-SHA256" as const;
export const VAULT_CIPHER_ID = "AES-256-GCM" as const;
export const PBKDF2_ITERATIONS = 600_000;
export const SALT_BYTE_LENGTH = 16;
export const IV_BYTE_LENGTH = 12;
export const AES_KEY_BITS = 256;

export type VaultCryptoErrorCode =
  | "WRONG_PASSWORD"
  | "CORRUPTED_VAULT"
  | "UNSUPPORTED_FORMAT"
  | "CRYPTO_UNAVAILABLE";

export class VaultCryptoError extends Error {
  readonly code: VaultCryptoErrorCode;

  constructor(code: VaultCryptoErrorCode, message: string) {
    super(message);
    this.name = "VaultCryptoError";
    this.code = code;
  }
}

function getSubtleCrypto(): SubtleCrypto {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new VaultCryptoError(
      "CRYPTO_UNAVAILABLE",
      "Tarayıcıda Web Crypto API (crypto.subtle) kullanılamıyor. Güvenli (HTTPS veya localhost) bağlam gerekir."
    );
  }
  return subtle;
}

export function randomBytes(length: number): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(new ArrayBuffer(length));
  globalThis.crypto.getRandomValues(out);
  return out;
}

export function toStrictBytes(input: Uint8Array): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(new ArrayBuffer(input.byteLength));
  out.set(input);
  return out;
}

export function wipeBytes(buf: Uint8Array | null | undefined): void {
  if (!buf) return;
  buf.fill(0);
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  try {
    const binary = atob(b64.trim());
    const out = new Uint8Array(new ArrayBuffer(binary.length));
    for (let i = 0; i < binary.length; i++) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch {
    throw new VaultCryptoError(
      "CORRUPTED_VAULT",
      "Şifreli veri Base64 biçiminde çözülemedi."
    );
  }
}

function buildVaultAad(
  format: string,
  kdf: string,
  iterations: number,
  cipher: string,
  saltB64: string
): Uint8Array<ArrayBuffer> {
  const encoded = new TextEncoder().encode(
    `${format}|${kdf}|${iterations}|${cipher}|${saltB64}`
  );
  return toStrictBytes(encoded);
}

/**
 * Derives a non-extractable 256-bit AES-GCM CryptoKey from master password and 16-byte salt
 * using PBKDF2-HMAC-SHA256 (default 600,000 iterations).
 */
export async function deriveVaultKey(
  masterPassword: string,
  salt: Uint8Array,
  iterations: number = PBKDF2_ITERATIONS
): Promise<CryptoKey> {
  if (!masterPassword) {
    throw new VaultCryptoError("WRONG_PASSWORD", "Ana parola boş olamaz.");
  }
  if (salt.byteLength !== SALT_BYTE_LENGTH) {
    throw new VaultCryptoError(
      "CORRUPTED_VAULT",
      "Geçersiz salt uzunluğu (16 bayt bekleniyor)."
    );
  }
  if (!Number.isInteger(iterations) || iterations < 100_000) {
    throw new VaultCryptoError(
      "UNSUPPORTED_FORMAT",
      "PBKDF2 iterasyon sayısı minimum güvenlik sınırının altında."
    );
  }

  const subtle = getSubtleCrypto();
  const passwordBytes = toStrictBytes(new TextEncoder().encode(masterPassword));

  try {
    const baseKey = await subtle.importKey(
      "raw",
      passwordBytes,
      "PBKDF2",
      false,
      ["deriveKey"]
    );

    return await subtle.deriveKey(
      {
        name: "PBKDF2",
        salt: toStrictBytes(salt),
        iterations,
        hash: "SHA-256",
      },
      baseKey,
      {
        name: "AES-GCM",
        length: AES_KEY_BITS,
      },
      false, // Non-extractable: raw key material cannot be read back from Web Crypto
      ["encrypt", "decrypt"]
    );
  } finally {
    wipeBytes(passwordBytes);
  }
}

/**
 * Encrypts vault JSON using an already derived in-memory CryptoKey and a fresh 12-byte IV.
 */
export async function encryptVaultWithKey(
  data: VaultData,
  key: CryptoKey,
  salt: Uint8Array,
  iterations: number = PBKDF2_ITERATIONS
): Promise<EncryptedVaultEnvelope> {
  const subtle = getSubtleCrypto();
  const iv = randomBytes(IV_BYTE_LENGTH);
  const saltB64 = bytesToBase64(salt);
  const aad = buildVaultAad(
    VAULT_FORMAT_ID,
    VAULT_KDF_ID,
    iterations,
    VAULT_CIPHER_ID,
    saltB64
  );

  const plaintextBytes = toStrictBytes(
    new TextEncoder().encode(JSON.stringify(data))
  );

  try {
    const cipherBuf = await subtle.encrypt(
      {
        name: "AES-GCM",
        iv,
        additionalData: aad,
        tagLength: 128,
      },
      key,
      plaintextBytes
    );

    return {
      format: VAULT_FORMAT_ID,
      kdf: VAULT_KDF_ID,
      iterations,
      cipher: VAULT_CIPHER_ID,
      salt: saltB64,
      iv: bytesToBase64(iv),
      ciphertext: bytesToBase64(new Uint8Array(cipherBuf)),
      updatedAt: new Date().toISOString(),
    };
  } finally {
    wipeBytes(plaintextBytes);
  }
}

/**
 * Full password-based encryption: generates a fresh 16-byte salt (unless provided),
 * derives the 256-bit key via PBKDF2-HMAC-SHA256, and seals the vault with AES-256-GCM.
 */
export async function encryptVault(
  data: VaultData,
  masterPassword: string,
  options?: { salt?: Uint8Array; iterations?: number }
): Promise<{
  envelope: EncryptedVaultEnvelope;
  key: CryptoKey;
  salt: Uint8Array<ArrayBuffer>;
}> {
  const iterations = options?.iterations ?? PBKDF2_ITERATIONS;
  const salt = options?.salt
    ? toStrictBytes(options.salt)
    : randomBytes(SALT_BYTE_LENGTH);
  const key = await deriveVaultKey(masterPassword, salt, iterations);
  const envelope = await encryptVaultWithKey(data, key, salt, iterations);
  return { envelope, key, salt };
}

export function validateEnvelopeStructure(
  candidate: unknown
): EncryptedVaultEnvelope {
  if (!candidate || typeof candidate !== "object") {
    throw new VaultCryptoError(
      "CORRUPTED_VAULT",
      "Kasa dosyası geçerli bir JSON nesnesi değil."
    );
  }
  const env = candidate as Partial<EncryptedVaultEnvelope>;
  if (
    env.format !== VAULT_FORMAT_ID ||
    env.kdf !== VAULT_KDF_ID ||
    env.cipher !== VAULT_CIPHER_ID
  ) {
    throw new VaultCryptoError(
      "UNSUPPORTED_FORMAT",
      "Desteklenmeyen kasa biçimi veya şifreleme paketi."
    );
  }
  if (
    typeof env.salt !== "string" ||
    typeof env.iv !== "string" ||
    typeof env.ciphertext !== "string" ||
    typeof env.iterations !== "number"
  ) {
    throw new VaultCryptoError(
      "CORRUPTED_VAULT",
      "Kasa zarfında eksik kriptografik alanlar var."
    );
  }
  return env as EncryptedVaultEnvelope;
}

/**
 * Decrypts and authenticates an EncryptedVaultEnvelope with the master password.
 * Returns both the decrypted VaultData and the non-extractable in-memory CryptoKey.
 */
export async function decryptVault(
  rawEnvelope: unknown,
  masterPassword: string
): Promise<{
  data: VaultData;
  key: CryptoKey;
  salt: Uint8Array<ArrayBuffer>;
  iterations: number;
}> {
  const envelope = validateEnvelopeStructure(rawEnvelope);
  const salt = base64ToBytes(envelope.salt);
  const iv = base64ToBytes(envelope.iv);
  const ciphertext = base64ToBytes(envelope.ciphertext);

  if (salt.byteLength !== SALT_BYTE_LENGTH || iv.byteLength !== IV_BYTE_LENGTH) {
    throw new VaultCryptoError(
      "CORRUPTED_VAULT",
      "Kasa salt veya IV boyutları geçersiz."
    );
  }

  const key = await deriveVaultKey(masterPassword, salt, envelope.iterations);
  const subtle = getSubtleCrypto();
  const aad = buildVaultAad(
    envelope.format,
    envelope.kdf,
    envelope.iterations,
    envelope.cipher,
    envelope.salt
  );

  let plainBuf: ArrayBuffer;
  try {
    plainBuf = await subtle.decrypt(
      {
        name: "AES-GCM",
        iv,
        additionalData: aad,
        tagLength: 128,
      },
      key,
      ciphertext
    );
  } catch {
    throw new VaultCryptoError(
      "WRONG_PASSWORD",
      "Ana parola hatalı veya kasa dosyası değiştirilmiş."
    );
  }

  const plainBytes = new Uint8Array(plainBuf);
  try {
    const jsonText = new TextDecoder().decode(plainBytes);
    const parsed = JSON.parse(jsonText) as Partial<VaultData>;
    if (
      !parsed ||
      parsed.schemaVersion !== 1 ||
      !Array.isArray(parsed.entries)
    ) {
      throw new VaultCryptoError(
        "CORRUPTED_VAULT",
        "Çözülen kasa içeriği beklenen şemayla uyuşmuyor."
      );
    }
    return {
      data: parsed as VaultData,
      key,
      salt,
      iterations: envelope.iterations,
    };
  } catch (err) {
    if (err instanceof VaultCryptoError) throw err;
    throw new VaultCryptoError(
      "CORRUPTED_VAULT",
      "Kasa içeriği okunamadı."
    );
  } finally {
    wipeBytes(plainBytes);
  }
}
