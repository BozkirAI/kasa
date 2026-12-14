import { describe, expect, it } from "vitest";
import {
  createEmptyVault,
  importEntriesFromCsv,
  mergeVaultData,
} from "../src/lib/vaultStorage";
import type { VaultEntry } from "../src/types/vault";

function makeEntry(overrides: Partial<VaultEntry> & { id: string }): VaultEntry {
  const baseTime = "2026-10-01T10:00:00.000Z";
  return {
    type: "login",
    title: "Örnek",
    favorite: false,
    folder: "Genel",
    tags: [],
    url: "https://example.org",
    username: "user@example.org",
    password: "Strong!Password#99",
    createdAt: baseTime,
    updatedAt: baseTime,
    passwordUpdatedAt: baseTime,
    ...overrides,
  };
}

describe("vaultStorage — .bkvault conflict-free merge and CSV import", () => {
  it("merges incoming vault entries without duplicates and resolves matching IDs by latest updatedAt", () => {
    const local = createEmptyVault("Yerel Kasa");
    local.entries = [
      makeEntry({
        id: "e1",
        title: "GitHub",
        password: "OldPassword!1",
        updatedAt: "2026-10-01T10:00:00.000Z",
      }),
      makeEntry({
        id: "e2",
        title: "Cloudflare",
        password: "KeepLocalNewer!2",
        updatedAt: "2026-11-15T10:00:00.000Z",
      }),
    ];

    const incoming = createEmptyVault("Diğer Cihaz");
    incoming.entries = [
      // Same ID, newer timestamp -> should update
      makeEntry({
        id: "e1",
        title: "GitHub",
        password: "NewerPassword!1",
        updatedAt: "2026-12-01T10:00:00.000Z",
      }),
      // Same ID, older timestamp -> should skip
      makeEntry({
        id: "e2",
        title: "Cloudflare",
        password: "StalePassword!2",
        updatedAt: "2026-10-05T10:00:00.000Z",
      }),
      // Different ID, identical content to updated e1 -> duplicate skipped
      makeEntry({
        id: "e1-dup",
        title: "GitHub",
        password: "NewerPassword!1",
        updatedAt: "2026-12-01T10:00:00.000Z",
      }),
      // Brand new distinct entry -> should add
      makeEntry({
        id: "e3",
        title: "Proton Mail",
        username: "deniz@proton.me",
        password: "BrandNew!Password#3",
        updatedAt: "2026-12-10T10:00:00.000Z",
      }),
    ];

    const { merged, stats } = mergeVaultData(local, incoming);
    expect(stats).toEqual({
      added: 1,
      updated: 1,
      skippedDuplicates: 2,
    });
    expect(merged.entries).toHaveLength(3);
    expect(merged.entries.find((e) => e.id === "e1")?.password).toBe(
      "NewerPassword!1"
    );
    expect(merged.entries.find((e) => e.id === "e2")?.password).toBe(
      "KeepLocalNewer!2"
    );
    expect(merged.entries.find((e) => e.id === "e3")?.title).toBe("Proton Mail");
  });

  it("imports Chrome CSV and Bitwarden CSV locally including quoted commas and TOTP", () => {
    const chromeCsv = [
      "name,url,username,password,note",
      'GitHub,https://github.com,deniz@bozkiredu.org,"P@ss,with,commas","Ana ""açık kaynak"" hesap"',
      ",https://dash.cloudflare.com,ops@bozkiredu.org,CfPass#2026,",
    ].join("\n");

    const chromeRes = importEntriesFromCsv(chromeCsv);
    expect(chromeRes.detectedSource).toBe("Chrome / Tarayıcı");
    expect(chromeRes.entries).toHaveLength(2);
    expect(chromeRes.entries[0].password).toBe("P@ss,with,commas");
    expect(chromeRes.entries[0].notes).toBe('Ana "açık kaynak" hesap');
    expect(chromeRes.entries[1].title).toBe("dash.cloudflare.com");

    const bwCsv = [
      "folder,favorite,type,name,notes,fields,reprompt,login_uri,login_username,login_password,login_totp",
      "Altyapı,1,login,Sunucu Paneli,SSH notu,,0,https://panel.bozkiredu.org,admin,Root#9988,JBSWY3DPEHPK3PXP",
      "Kurtarma,0,note,Yedek Kodlar,1234-5678,,,,,,,",
    ].join("\n");

    const bwRes = importEntriesFromCsv(bwCsv);
    expect(bwRes.detectedSource).toBe("Bitwarden");
    expect(bwRes.entries).toHaveLength(2);
    expect(bwRes.entries[0].favorite).toBe(true);
    expect(bwRes.entries[0].folder).toBe("Altyapı");
    expect(bwRes.entries[0].totpSecret).toBe("JBSWY3DPEHPK3PXP");
    expect(bwRes.entries[1].type).toBe("note");
  });
});
