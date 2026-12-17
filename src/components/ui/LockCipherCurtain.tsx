import { Lock } from "lucide-react";
import { useI18n } from "../../lib/i18n";

interface LockCipherCurtainProps {
  visible: boolean;
  reason: string;
}

const CIPHER_LINES = [
  "9F4A 2C8E D10B 77A3 5E19 C840 3B2F 88D1 6A90 4F7C E21B",
  "3A71 F09C 82D4 B51E 6C08 9D2A 1F44 7E8B A350 C912 4D66",
  "C81E 49B7 0F3D 62A5 E970 1B48 8C23 D5F1 70A9 3E64 B182",
  "5D09 A4E2 7B61 C38F 2094 F7D6 4A15 9E8C 61B0 D437 8F2A",
  "7E2B 91C4 3F80 A6D5 48E1 C079 B324 5F6A 8D1E 0C93 6A47",
];

export function LockCipherCurtain({ visible, reason }: LockCipherCurtainProps) {
  const { t } = useI18n();
  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="assertive"
      className="lock-curtain-overlay fixed inset-0 z-[70] flex flex-col items-center justify-center px-6 text-center"
      style={{
        backgroundColor: "var(--surface-page)",
        color: "var(--ink-primary)",
      }}
    >
      <div
        className="font-mono-code pointer-events-none absolute inset-0 flex flex-col justify-center gap-4 overflow-hidden px-4 text-center text-xs tracking-widest opacity-15 select-none"
        aria-hidden="true"
      >
        {CIPHER_LINES.map((line, idx) => (
          <div key={idx} className="whitespace-nowrap">
            {line} {line}
          </div>
        ))}
      </div>

      <div className="lock-badge-seat relative z-10 flex flex-col items-center gap-3">
        <div
          className="flex h-16 w-16 items-center justify-center rounded-2xl border-2"
          style={{
            borderColor: "var(--border-strong)",
            backgroundColor: "var(--inv-bg)",
            color: "var(--inv-ink)",
          }}
        >
          <Lock className="h-7 w-7" strokeWidth={2.2} />
        </div>
        <p className="text-lg font-bold tracking-tight">{t("curtain.title")}</p>
        <p
          className="font-mono-code text-xs"
          style={{ color: "var(--ink-secondary)" }}
        >
          {t("curtain.sub", { reason })}
        </p>
      </div>
    </div>
  );
}
