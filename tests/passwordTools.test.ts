import { describe, expect, it } from "vitest";
import {
  auditVaultPasswords,
  calculateEntropyBits,
  generatePassphrase,
  generateRandomPassword,
} from "../src/lib/passwordTools";
import type { VaultEntry } from "../src/types/vault";

describe("passwordTools — generator, entropy, and health X-Ray", () => {
  it("generates cryptographic random passwords obeying character sets and length", () => {
    const pw = generateRandomPassword({
      length: 24,
      uppercase: true,
      lowercase: true,
      numbers: true,
      symbols: true,
      excludeAmbiguous: true,
    });

    expect(pw.length).toBe(24);
    expect(/[A-Z]/.test(pw)).toBe(true);
    expect(/[a-z]/.test(pw)).toBe(true);
    expect(/[0-9]/.test(pw)).toBe(true);
    expect(/[^a-zA-Z0-9]/.test(pw)).toBe(true);
    expect(/[Il1O0|`'"]/.test(pw)).toBe(false);
  });

  it("generates Turkish and English Diceware passphrases with optional numbers", () => {
    const tr = generatePassphrase({
      wordCount: 4,
      language: "tr",
      separator: "-",
      capitalize: false,
      includeNumber: true,
    });
    const parts = tr.split("-");
    expect(parts.length).toBe(5);
    expect(/^\d{2}$/.test(parts[4])).toBe(true);

    const en = generatePassphrase({
      wordCount: 5,
      language: "en",
      separator: ".",
      capitalize: true,
      includeNumber: false,
    });
    const enParts = en.split(".");
    expect(enParts.length).toBe(5);
    expect(enParts.every((w) => /^[A-Z][a-z]+$/.test(w))).toBe(true);
  });

  it("scores weak, reused, and old passwords accurately in Health X-Ray", () => {
    expect(calculateEntropyBits("123456")).toBeLessThan(20);
    expect(calculateEntropyBits("okul2025")).toBeLessThan(20);
    expect(calculateEntropyBits("K9#mP2!vQ8$rL5@xT4&nW7")).toBeGreaterThan(90);
    expect(calculateEntropyBits("bakir-bozkir-bulut-48-kalkan")).toBeGreaterThan(45);

    const now = Date.UTC(2026, 11, 14);
    const recentIso = new Date(now - 5 * 86_400_000).toISOString();
    const oldIso = new Date(now - 220 * 86_400_000).toISOString();

    const entries: VaultEntry[] = [
      {
        id: "1",
        type: "login",
        title: "Güçlü Hesap",
        favorite: false,
        folder: "Genel",
        tags: [],
        password: "K9#mP2!vQ8$rL5@xT4&nW7",
        createdAt: recentIso,
        updatedAt: recentIso,
        passwordUpdatedAt: recentIso,
      },
      {
        id: "2",
        type: "login",
        title: "Zayıf & Tekrar 1",
        favorite: false,
        folder: "Genel",
        tags: [],
        password: "okul2025",
        createdAt: oldIso,
        updatedAt: oldIso,
        passwordUpdatedAt: oldIso,
      },
      {
        id: "3",
        type: "login",
        title: "Zayıf & Tekrar 2",
        favorite: false,
        folder: "Genel",
        tags: [],
        password: "okul2025",
        createdAt: recentIso,
        updatedAt: recentIso,
        passwordUpdatedAt: recentIso,
      },
    ];

    const report = auditVaultPasswords(entries, now);
    expect(report.totalChecked).toBe(3);
    expect(report.weakCount).toBe(2);
    expect(report.reusedCount).toBe(2);
    expect(report.oldCount).toBe(1);
    expect(report.strongCount).toBe(1);
    expect(report.score).toBeLessThan(50);

    // Pure strong unique vault scores 100
    const strongReport = auditVaultPasswords([entries[0]], now);
    expect(strongReport.score).toBe(100);
    expect(strongReport.weakCount).toBe(0);
    expect(strongReport.reusedCount).toBe(0);
    expect(strongReport.oldCount).toBe(0);
  });
});
