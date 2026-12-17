import { describe, expect, it } from "vitest";
import { createDemoVaultData } from "../src/lib/demoVault";
import { MESSAGES, translate, type TranslationKey } from "../src/lib/i18n";

describe("i18n — Turkish & English dictionaries", () => {
  it("keeps 100% key parity and non-empty strings across tr and en", () => {
    const trKeys = Object.keys(MESSAGES.tr).sort();
    const enKeys = Object.keys(MESSAGES.en).sort();

    expect(enKeys).toEqual(trKeys);

    for (const key of trKeys as TranslationKey[]) {
      expect(MESSAGES.tr[key].trim().length).toBeGreaterThan(0);
      expect(MESSAGES.en[key].trim().length).toBeGreaterThan(0);
    }
  });

  it("interpolates placeholders accurately in both locales", () => {
    expect(translate("tr", "clip.countingSub", { sec: 18 })).toBe(
      "18 sn içinde otomatik temizlenecek"
    );
    expect(translate("en", "clip.countingSub", { sec: 18 })).toBe(
      "Auto-clearing in 18s"
    );
    expect(
      translate("en", "set.mergeOk", { added: 2, updated: 1, skipped: 3 })
    ).toBe("Merge complete: 2 added, 1 updated, 3 duplicates skipped.");
  });

  it("provides localized in-memory demo vaults for tr and en", () => {
    const trDemo = createDemoVaultData("tr");
    const enDemo = createDemoVaultData("en");

    expect(trDemo.entries.length).toBe(enDemo.entries.length);
    expect(enDemo.vaultName).toContain("Demo Vault");
    expect(trDemo.vaultName).toContain("Demo Kasası");
    expect(enDemo.entries.some((e) => Boolean(e.totpSecret))).toBe(true);
  });
});
