import { useCallback, useLayoutEffect, useRef, useState } from "react";

export interface PillTabItem<T extends string> {
  id: T;
  label: string;
  badge?: string | number;
  icon?: React.ReactNode;
}

interface SlidingPillTabsProps<T extends string> {
  items: readonly PillTabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  className?: string;
  size?: "sm" | "md";
}

export function SlidingPillTabs<T extends string>({
  items,
  value,
  onChange,
  ariaLabel,
  className = "",
  size = "md",
}: SlidingPillTabsProps<T>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const [pill, setPill] = useState<{ x: number; w: number; ready: boolean }>({
    x: 0,
    w: 0,
    ready: false,
  });

  const measure = useCallback(() => {
    const container = containerRef.current;
    const activeEl = buttonRefs.current.get(value);
    if (!container || !activeEl) return;
    setPill({
      x: activeEl.offsetLeft,
      w: activeEl.offsetWidth,
      ready: true,
    });
  }, [value]);

  useLayoutEffect(() => {
    measure();
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(container);
    return () => ro.disconnect();
  }, [measure, items.length]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const idx = items.findIndex((i) => i.id === value);
    if (idx === -1) return;
    let nextIdx = -1;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % items.length;
    else if (e.key === "ArrowLeft")
      nextIdx = (idx - 1 + items.length) % items.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = items.length - 1;

    if (nextIdx !== -1) {
      e.preventDefault();
      const next = items[nextIdx];
      onChange(next.id);
      buttonRefs.current.get(next.id)?.focus();
    }
  };

  return (
    <div
      ref={containerRef}
      role="tablist"
      aria-label={ariaLabel}
      onKeyDown={handleKeyDown}
      className={`thin-scroll relative inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-lg border p-1 ${className}`}
      style={{
        borderColor: "var(--border-hairline)",
        backgroundColor: "var(--surface-subtle)",
      }}
    >
      {/* Shared sliding active pill (GPU transform only + CSS linear() spring physics) */}
      <span
        aria-hidden="true"
        className="sliding-pill-indicator"
        style={{
          width: "100px",
          opacity: pill.ready ? 1 : 0,
          transform: `translate3d(${pill.x}px, 0, 0) scaleX(${pill.w / 100})`,
        }}
      />

      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            ref={(el) => {
              if (el) buttonRefs.current.set(item.id, el);
              else buttonRefs.current.delete(item.id);
            }}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(item.id)}
            className={`pressable relative z-10 inline-flex shrink-0 items-center gap-1.5 rounded-md font-semibold whitespace-nowrap transition-colors ${
              size === "sm"
                ? "px-2.5 py-1.5 text-xs"
                : "px-3 py-1.5 text-xs sm:text-sm"
            }`}
            style={{
              color: active ? "var(--inv-ink)" : "var(--ink-secondary)",
            }}
          >
            {item.icon && (
              <span className="inline-flex shrink-0" aria-hidden="true">
                {item.icon}
              </span>
            )}
            <span>{item.label}</span>
            {item.badge !== undefined && item.badge !== "" && (
              <span
                className="font-mono-code rounded px-1.5 py-0.5 text-[10px] leading-none tabular-nums"
                style={{
                  backgroundColor: active
                    ? "color-mix(in srgb, var(--inv-ink) 16%, transparent)"
                    : "var(--surface-elevated)",
                  color: active ? "var(--inv-ink)" : "var(--ink-muted)",
                }}
              >
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
