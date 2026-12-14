import { describe, expect, it } from "vitest";
import {
  decodeBase32,
  encodeBase32,
  generateTotp,
  generateTotpFromBytes,
  parseTotpInput,
} from "../src/crypto/totp";

describe("RFC 6238 TOTP generator", () => {
  // Official RFC 6238 Appendix B SHA-1 test seed: ASCII "12345678901234567890"
  const rfcSeedBytes = new TextEncoder().encode("12345678901234567890");
  const rfcSeedBase32 = encodeBase32(rfcSeedBytes); // GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ

  it("matches official RFC 6238 Appendix B SHA-1 8-digit test vectors", async () => {
    const vectors: Array<[number, string]> = [
      [59, "94287082"],
      [1_111_111_109, "07081804"],
      [1_111_111_111, "14050471"],
      [1_234_567_890, "89005924"],
      [2_000_000_000, "69279037"],
    ];

    for (const [unixSec, expected] of vectors) {
      const result = await generateTotpFromBytes(rfcSeedBytes, {
        timestampMs: unixSec * 1000,
        period: 30,
        digits: 8,
        algorithm: "SHA-1",
      });
      expect(result.code).toBe(expected);
    }
  });

  it("matches 6-digit RFC 6238 truncation via Base32 secret", async () => {
    const res1 = await generateTotp(rfcSeedBase32, {
      timestampMs: 59 * 1000,
      digits: 6,
      period: 30,
    });
    expect(res1.code).toBe("287082");
    expect(res1.formattedCode).toBe("287 082");

    const res2 = await generateTotp(rfcSeedBase32, {
      timestampMs: 1_234_567_890 * 1000,
      digits: 6,
      period: 30,
    });
    expect(res2.code).toBe("005924");
    expect(res2.formattedCode).toBe("005 924");
  });

  it("parses otpauth://totp URIs and spaced lowercase Base32 secrets", () => {
    const parsedUri = parseTotpInput(
      "otpauth://totp/GitHub:deniz@bozkiredu.org?secret=jbsw-y3dp-ehpk-3pxp&issuer=GitHub&digits=6&period=30&algorithm=SHA1"
    );
    expect(parsedUri.secret).toBe("JBSWY3DPEHPK3PXP");
    expect(parsedUri.issuer).toBe("GitHub");
    expect(parsedUri.label).toBe("deniz@bozkiredu.org");
    expect(parsedUri.digits).toBe(6);
    expect(parsedUri.period).toBe(30);
    expect(parsedUri.algorithm).toBe("SHA-1");

    const decoded = decodeBase32("gezd gnbv gy3t qojq");
    expect(new TextDecoder().decode(decoded)).toBe("1234567890");
  });

  it("rejects invalid Base32 characters and non-totp URIs", () => {
    expect(() => parseTotpInput("INVALID!@#$")).toThrow();
    expect(() =>
      parseTotpInput("otpauth://hotp/Test?secret=JBSWY3DPEHPK3PXP")
    ).toThrow();
  });
});
