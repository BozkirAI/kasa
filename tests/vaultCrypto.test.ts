import { describe, expect, it } from "vitest";
import {
  base64ToBytes,
  bytesToBase64,
  decryptVault,
  encryptVault,
  encryptVaultWithKey,
  PBKDF2_ITERATIONS,
  VaultCryptoError,
} from "../src/crypto/vaultCrypto";
import { createDemoVaultData } from "../src/lib/demoVault";

describe("vaultCrypto — PBKDF2-HMAC-SHA256 + AES-256-GCM", () => {
  it("encrypts and decrypts a vault with production 600,000 PBKDF2 iterations and non-extractable key", async () => {
    const sample = createDemoVaultData();
    const masterPassword = "BozkirEdu-Ana-Parola-2026!#";

    const { envelope, key, salt } = await encryptVault(sample, masterPassword);

    expect(envelope.format).toBe("bozkiredu-kasa-v1");
    expect(envelope.kdf).toBe("PBKDF2-HMAC-SHA256");
    expect(envelope.iterations).toBe(PBKDF2_ITERATIONS);
    expect(PBKDF2_ITERATIONS).toBe(600_000);
    expect(envelope.cipher).toBe("AES-256-GCM");
    expect(base64ToBytes(envelope.salt).byteLength).toBe(16);
    expect(base64ToBytes(envelope.iv).byteLength).toBe(12);
    expect(key.extractable).toBe(false);
    expect(salt.byteLength).toBe(16);

    // Ensure plaintext secrets never leak into the serialized envelope
    const rawSerialized = JSON.stringify(envelope);
    expect(rawSerialized).not.toContain("JBSWY3DPEHPK3PXP");
    expect(rawSerialized).not.toContain("bakir-bozkir-bulut");

    const decrypted = await decryptVault(envelope, masterPassword);
    expect(decrypted.data).toEqual(sample);
    expect(decrypted.key.extractable).toBe(false);
    expect(decrypted.iterations).toBe(600_000);
  });

  it("rejects wrong master password with VaultCryptoError(WRONG_PASSWORD)", async () => {
    const sample = createDemoVaultData();
    const { envelope } = await encryptVault(sample, "DogruParola!99", {
      iterations: 100_000,
    });

    await expect(
      decryptVault(envelope, "YanlisParola!99")
    ).rejects.toMatchObject({
      name: "VaultCryptoError",
      code: "WRONG_PASSWORD",
    });
  });

  it("generates a fresh 12-byte IV on every save with the same derived key", async () => {
    const sample = createDemoVaultData();
    const { envelope: first, key, salt } = await encryptVault(
      sample,
      "TestParola!123",
      { iterations: 100_000 }
    );
    const second = await encryptVaultWithKey(sample, key, salt, 100_000);

    expect(first.iv).not.toBe(second.iv);
    expect(first.ciphertext).not.toBe(second.ciphertext);
    expect(base64ToBytes(second.iv).byteLength).toBe(12);

    const decoded = await decryptVault(second, "TestParola!123");
    expect(decoded.data).toEqual(sample);
  });

  it("detects ciphertext bit-flip and header AAD tampering", async () => {
    const sample = createDemoVaultData();
    const { envelope } = await encryptVault(sample, "ButunlukTesti#42", {
      iterations: 100_000,
    });

    // Flip 1 bit in ciphertext
    const ctBytes = base64ToBytes(envelope.ciphertext);
    ctBytes[0] ^= 0x01;
    const tamperedCt = { ...envelope, ciphertext: bytesToBase64(ctBytes) };

    await expect(
      decryptVault(tamperedCt, "ButunlukTesti#42")
    ).rejects.toBeInstanceOf(VaultCryptoError);

    // Tamper with AAD-bound iterations field
    const tamperedHeader = { ...envelope, iterations: 100_001 };
    await expect(
      decryptVault(tamperedHeader, "ButunlukTesti#42")
    ).rejects.toBeInstanceOf(VaultCryptoError);
  });
});
