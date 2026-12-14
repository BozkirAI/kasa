import type { ResolvedTheme } from "../../types/vault";

interface BrandMarkProps {
  resolvedTheme: ResolvedTheme;
  compact?: boolean;
}

export function BrandMark({ resolvedTheme, compact = false }: BrandMarkProps) {
  const isDark = resolvedTheme === "dark";
  const bozkirSrc = isDark
    ? "./brand/bozkiredu-white.png"
    : "./brand/bozkiredu-black.png";
  const konplrSrc = isDark
    ? "./brand/konplr-white.png"
    : "./brand/konplr-black.png";

  return (
    <span className="inline-flex min-w-0 items-center gap-2 select-none sm:gap-2.5">
      <img
        src={bozkirSrc}
        alt="BozkırEdu"
        width={876}
        height={158}
        className="h-3.5 w-auto shrink-0 sm:h-5"
        decoding="async"
      />
      {!compact && (
        <>
          <span
            className="h-3.5 w-px shrink-0 sm:h-5"
            style={{ backgroundColor: "var(--border-hairline)" }}
            aria-hidden="true"
          />
          <img
            src={konplrSrc}
            alt="KonPLR"
            width={779}
            height={158}
            className="h-3.5 w-auto shrink-0 sm:h-5"
            decoding="async"
          />
        </>
      )}
    </span>
  );
}
