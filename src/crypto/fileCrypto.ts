import {
  deriveVaultKey,
  IV_BYTE_LENGTH,
  PBKDF2_ITERATIONS,
  randomBytes,
  SALT_BYTE_LENGTH,
  toStrictBytes,
  wipeBytes,
} from "./vaultCrypto";

export const BKENC_MAGIC = "BKENC001";
const MAGIC_BYTES = new TextEncoder().encode(BKENC_MAGIC); // 8 bytes
export const BKENC_HEADER_SIZE = 8 + 4 + SALT_BYTE_LENGTH + IV_BYTE_LENGTH; // 40 bytes

export interface BkencFileMetadata {
  name: string;
  mimeType: string;
  size: number;
  encryptedAt: string;
}

export interface BkencHeaderInfo {
  magic: string;
  iterations: number;
  saltHex: string;
  ivHex: string;
  payloadSize: number;
}

export type FileCryptoErrorCode =
  | "INVALID_HEADER"
  | "WRONG_PASSWORD"
  | "CORRUPTED_PAYLOAD"
  | "EMPTY_PASSWORD";

export class FileCryptoError extends Error {
  readonly code: FileCryptoErrorCode;

  constructor(code: FileCryptoErrorCode, message: string) {
    super(message);
    this.name = "FileCryptoError";
    this.code = code;
  }
}

function bytesToHex(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, "0");
  }
  return out;
}

export function inspectBkencHeader(data: Uint8Array): BkencHeaderInfo {
  if (data.byteLength < BKENC_HEADER_SIZE + 20) {
    throw new FileCryptoError(
      "INVALID_HEADER",
      "Dosya geçerli bir .bkenc kapsayıcısı için çok kısa."
    );
  }

  for (let i = 0; i < MAGIC_BYTES.length; i++) {
    if (data[i] !== MAGIC_BYTES[i]) {
      throw new FileCryptoError(
        "INVALID_HEADER",
        "Geçersiz dosya imzası. Yalnızca BozkırEdu .bkenc dosyaları çözülebilir."
      );
    }
  }

  const view = new DataView(data.buffer, data.byteOffset, BKENC_HEADER_SIZE);
  const iterations = view.getUint32(8, false);
  if (iterations < 100_000) {
    throw new FileCryptoError(
      "INVALID_HEADER",
      "Dosya başlığındaki PBKDF2 iterasyon değeri güvenli değil."
    );
  }

  const salt = data.subarray(12, 12 + SALT_BYTE_LENGTH);
  const iv = data.subarray(
    12 + SALT_BYTE_LENGTH,
    12 + SALT_BYTE_LENGTH + IV_BYTE_LENGTH
  );

  return {
    magic: BKENC_MAGIC,
    iterations,
    saltHex: bytesToHex(salt),
    ivHex: bytesToHex(iv),
    payloadSize: data.byteLength - BKENC_HEADER_SIZE,
  };
}

/**
 * Encrypts raw binary bytes + original file metadata into a self-contained .bkenc binary container.
 * Header (40 bytes): [8B magic "BKENC001"][4B iterations u32 BE][16B salt][12B iv]
 * Entire header is authenticated as AES-256-GCM AAD so any header modification fails decryption.
 */
export async function encryptFileBytes(
  rawBytes: Uint8Array,
  meta: { name: string; mimeType?: string },
  password: string,
  options?: { iterations?: number }
): Promise<Uint8Array<ArrayBuffer>> {
  if (!password) {
    throw new FileCryptoError("EMPTY_PASSWORD", "Dosya şifreleme parolası boş olamaz.");
  }

  const iterations = options?.iterations ?? PBKDF2_ITERATIONS;
  const salt = randomBytes(SALT_BYTE_LENGTH);
  const iv = randomBytes(IV_BYTE_LENGTH);

  const header = new Uint8Array(new ArrayBuffer(BKENC_HEADER_SIZE));
  header.set(MAGIC_BYTES, 0);
  const headerView = new DataView(header.buffer);
  headerView.setUint32(8, iterations, false);
  header.set(salt, 12);
  header.set(iv, 12 + SALT_BYTE_LENGTH);

  const metadata: BkencFileMetadata = {
    name: meta.name || "dosya",
    mimeType: meta.mimeType || "application/octet-stream",
    size: rawBytes.byteLength,
    encryptedAt: new Date().toISOString(),
  };
  const metaBytes = new TextEncoder().encode(JSON.stringify(metadata));

  const innerPlain = new Uint8Array(
    new ArrayBuffer(4 + metaBytes.byteLength + rawBytes.byteLength)
  );
  const innerView = new DataView(innerPlain.buffer);
  innerView.setUint32(0, metaBytes.byteLength, false);
  innerPlain.set(metaBytes, 4);
  innerPlain.set(rawBytes, 4 + metaBytes.byteLength);

  try {
    const key = await deriveVaultKey(password, salt, iterations);
    const cipherBuf = await globalThis.crypto.subtle.encrypt(
      {
        name: "AES-GCM",
        iv,
        additionalData: header,
        tagLength: 128,
      },
      key,
      innerPlain
    );

    const cipherBytes = new Uint8Array(cipherBuf);
    const out = new Uint8Array(
      new ArrayBuffer(BKENC_HEADER_SIZE + cipherBytes.byteLength)
    );
    out.set(header, 0);
    out.set(cipherBytes, BKENC_HEADER_SIZE);
    return out;
  } finally {
    wipeBytes(innerPlain);
  }
}

/**
 * Authenticates and decrypts a .bkenc binary container back to its exact original bytes and metadata.
 */
export async function decryptFileBytes(
  containerBytes: Uint8Array,
  password: string
): Promise<{
  bytes: Uint8Array<ArrayBuffer>;
  metadata: BkencFileMetadata;
  header: BkencHeaderInfo;
}> {
  if (!password) {
    throw new FileCryptoError("EMPTY_PASSWORD", "Çözme parolası boş olamaz.");
  }

  const headerInfo = inspectBkencHeader(containerBytes);
  const header = toStrictBytes(containerBytes.subarray(0, BKENC_HEADER_SIZE));
  const salt = toStrictBytes(containerBytes.subarray(12, 12 + SALT_BYTE_LENGTH));
  const iv = toStrictBytes(
    containerBytes.subarray(
      12 + SALT_BYTE_LENGTH,
      12 + SALT_BYTE_LENGTH + IV_BYTE_LENGTH
    )
  );
  const ciphertext = toStrictBytes(containerBytes.subarray(BKENC_HEADER_SIZE));

  const key = await deriveVaultKey(password, salt, headerInfo.iterations);

  let plainBuf: ArrayBuffer;
  try {
    plainBuf = await globalThis.crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv,
        additionalData: header,
        tagLength: 128,
      },
      key,
      ciphertext
    );
  } catch {
    throw new FileCryptoError(
      "WRONG_PASSWORD",
      "Parola yanlış veya .bkenc dosya başlığı/içeriği bozulmuş."
    );
  }

  const plainBytes = new Uint8Array(plainBuf);
  if (plainBytes.byteLength < 4) {
    throw new FileCryptoError(
      "CORRUPTED_PAYLOAD",
      "Çözülen dosya gövdesi eksik."
    );
  }

  const view = new DataView(plainBuf);
  const metaLen = view.getUint32(0, false);
  if (4 + metaLen > plainBytes.byteLength) {
    throw new FileCryptoError(
      "CORRUPTED_PAYLOAD",
      "Dosya üstveri uzunluğu geçersiz."
    );
  }

  try {
    const metaJson = new TextDecoder().decode(
      plainBytes.subarray(4, 4 + metaLen)
    );
    const metadata = JSON.parse(metaJson) as BkencFileMetadata;
    const rawOut = toStrictBytes(plainBytes.subarray(4 + metaLen));
    return {
      bytes: rawOut,
      metadata,
      header: headerInfo,
    };
  } catch {
    throw new FileCryptoError(
      "CORRUPTED_PAYLOAD",
      "Dosya üstverisi okunamadı."
    );
  } finally {
    wipeBytes(plainBytes);
  }
}
