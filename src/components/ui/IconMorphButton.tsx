interface IconMorphButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  active: boolean;
  idleIcon: React.ReactNode;
  activeIcon: React.ReactNode;
  label?: string;
  activeLabel?: string;
  variant?: "subtle" | "ink" | "outline";
}

export function IconMorphButton({
  active,
  idleIcon,
  activeIcon,
  label,
  activeLabel,
  variant = "subtle",
  className = "",
  ...rest
}: IconMorphButtonProps) {
  const variantClass =
    variant === "ink"
      ? "btn-ink"
      : variant === "outline"
        ? "btn-outline"
        : "btn-subtle";

  return (
    <button
      type="button"
      className={`pressable ${variantClass} inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold ${className}`}
      {...rest}
    >
      <span className="icon-morph-wrap" aria-hidden="true">
        <span className="icon-morph-layer" data-active={!active}>
          {idleIcon}
        </span>
        <span className="icon-morph-layer" data-active={active}>
          {activeIcon}
        </span>
      </span>
      {(label || activeLabel) && (
        <span>{active && activeLabel ? activeLabel : label}</span>
      )}
    </button>
  );
}
