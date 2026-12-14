import { describe, expect, it } from "vitest";
import {
  BKENC_HEADER_SIZE,
  BKENC_MAGIC,
  decryptFileBytes,
  encryptFileBytes,
  FileCryptoError,
  inspectBkencHeader,
} from "../src/crypto/fileCrypto";

describe("fileCrypto — .bkenc binary AES-256-GCM round-trip", () => {
  it("encrypts and decrypts arbitrary binary bytes losslessly byte-for-byte", async () => {
    // Include all 256 byte values repeated across 4096 bytes
    const original = new Uint8Array(4096);
    for (let i = 0; i < original.length; i++) {
      original[i] = i & 0xff;
    }

    const encrypted = await encryptFileBytes(
      original,
      { name: "gizli-rapor.pdf", mimeType: "application/pdf" },
      "DosyaParolasi!2026",
      { iterations: 100_000 }
    );

    const header = inspectBkencHeader(encrypted);
    expect(header.magic).toBe(BKENC_MAGIC);
    expect(header.iterations).toBe(100_000);
    expect(header.saltHex.length).toBe(32);
    expect(header.ivHex.length).toBe(24);
    expect(encrypted.byteLength).toBeGreaterThan(
      BKENC_HEADER_SIZE + original.byteLength
    );

    const decrypted = await decryptFileBytes(encrypted, "DosyaParolasi!2026");
    expect(decrypted.metadata.name).toBe("gizli-rapor.pdf");
    expect(decrypted.metadata.mimeType).toBe("application/pdf");
    expect(decrypted.metadata.size).toBe(original.byteLength);
    expect(decrypted.bytes.byteLength).toBe(original.byteLength);
    expect(Array.from(decrypted.bytes)).toEqual(Array.from(original));
  });

  it("handles empty files cleanly", async () => {
    const empty = new Uint8Array(0);
    const enc = await encryptFileBytes(
      empty,
      { name: "bos.txt", mimeType: "text/plain" },
      "BosDosya#1",
      { iterations: 100_000 }
    );
    const dec = await decryptFileBytes(enc, "BosDosya#1");
    expect(dec.bytes.byteLength).toBe(0);
    expect(dec.metadata.name).toBe("bos.txt");
  });

  it("rejects wrong password, tampered AAD header, and tampered ciphertext", async () => {
    const payload = new TextEncoder().encode("BozkırEdu Kasa gizli belge içeriği");
    const enc = await encryptFileBytes(
      payload,
      { name: "belge.txt", mimeType: "text/plain" },
      "GecerliParola#9",
      { iterations: 100_000 }
    );

    // Wrong password
    await expect(
      decryptFileBytes(enc, "HataliParola#9")
    ).rejects.toMatchObject({
      name: "FileCryptoError",
      code: "WRONG_PASSWORD",
    });

    // Tamper 1 byte in salt inside header (AAD-authenticated)
    const tamperedHeader = new Uint8Array(enc);
    tamperedHeader[15] ^= 0xff;
    await expect(
      decryptFileBytes(tamperedHeader, "GecerliParola#9")
    ).rejects.toBeInstanceOf(FileCryptoError);

    // Tamper 1 byte in ciphertext
    const tamperedCipher = new Uint8Array(enc);
    tamperedCipher[BKENC_HEADER_SIZE + 2] ^= 0x80;
    await expect(
      decryptFileBytes(tamperedCipher, "GecerliParola#9")
    ).rejects.toBeInstanceOf(FileCryptoError);

    // Invalid magic header
    const badMagic = new Uint8Array(enc);
    badMagic[0] = 0x00;
    expect(() => inspectBkencHeader(badMagic)).toThrow(FileCryptoError);
  });
});
