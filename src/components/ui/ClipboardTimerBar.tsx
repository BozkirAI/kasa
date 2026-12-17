import { Check, ClipboardCheck, Trash2 } from "lucide-react";
import { useI18n } from "../../lib/i18n";

export interface ClipboardBannerState {
  status: "counting" | "cleared" | "copied_no_timer";
  label: string;
  remainingMs: number;
  totalMs: number;
}

interface ClipboardTimerBarProps {
  state: ClipboardBannerState | null;
  onClearNow: () => void;
  onDismiss: () => void;
}

export function ClipboardTimerBar({
  state,
  onClearNow,
  onDismiss,
}: ClipboardTimerBarProps) {
  const { t } = useI18n();
  if (!state) return null;

  const progress =
    state.status === "counting" && state.totalMs > 0
      ? Math.max(0, Math.min(1, state.remainingMs / state.totalMs))
      : 0;
  const secondsLeft = Math.ceil(state.remainingMs / 1000);
  const isCleared = state.status === "cleared";

  return (
    <div
      role="status"
      aria-live="polite"
      className="panel-frame fixed right-4 bottom-4 z-50 w-[min(22rem,calc(100vw-2rem))] overflow-hidden p-3.5"
      style={{
        borderColor: isCleared ? "var(--accent-safe)" : "var(--border-strong)",
      }}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
            style={{
              backgroundColor: isCleared
                ? "var(--accent-safe-bg)"
                : "var(--surface-subtle)",
              color: isCleared ? "var(--accent-safe)" : "var(--ink-primary)",
            }}
            aria-hidden="true"
          >
            {isCleared ? (
              <Check className="h-4 w-4" strokeWidth={2.5} />
            ) : (
              <ClipboardCheck className="h-4 w-4" />
            )}
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold">
              {isCleared
                ? t("clip.clearedTitle")
                : t("clip.copiedTitle", { label: state.label })}
            </p>
            <p
              className="font-mono-code text-[11px] tabular-nums"
              style={{ color: "var(--ink-muted)" }}
            >
              {isCleared
                ? t("clip.clearedSub")
                : state.status === "counting"
                  ? t("clip.countingSub", { sec: secondsLeft })
                  : t("clip.timerOffSub")}
            </p>
          </div>
        </div>

        {state.status === "counting" ? (
          <button
            type="button"
            onClick={onClearNow}
            className="pressable btn-subtle inline-flex shrink-0 items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold"
            aria-label={t("clip.clearNowAria")}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t("clip.clearNowBtn")}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onDismiss}
            className="pressable btn-subtle shrink-0 px-2.5 py-1 text-[11px] font-semibold"
          >
            {t("common.ok")}
          </button>
        )}
      </div>

      {state.status === "counting" && (
        <div
          className="mt-3 h-1 w-full overflow-hidden rounded-full"
          style={{ backgroundColor: "var(--surface-elevated)" }}
          aria-hidden="true"
        >
          <div
            className="h-full w-full origin-left rounded-full"
            style={{
              backgroundColor:
                secondsLeft <= 5 ? "var(--accent-copper)" : "var(--ink-primary)",
              transform: `scaleX(${progress})`,
            }}
          />
        </div>
      )}
    </div>
  );
}
