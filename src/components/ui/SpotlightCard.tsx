import { useCallback, useRef } from "react";

interface SpotlightCardProps extends React.HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
  children: React.ReactNode;
}

export function SpotlightCard({
  interactive = false,
  className = "",
  children,
  onPointerMove,
  ...rest
}: SpotlightCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType === "mouse" && cardRef.current) {
        const rect = cardRef.current.getBoundingClientRect();
        cardRef.current.style.setProperty("--spot-x", `${e.clientX - rect.left}px`);
        cardRef.current.style.setProperty("--spot-y", `${e.clientY - rect.top}px`);
      }
      onPointerMove?.(e);
    },
    [onPointerMove]
  );

  return (
    <div
      ref={cardRef}
      onPointerMove={handlePointerMove}
      className={`surface-card spotlight-card ${
        interactive ? "surface-card-interactive" : ""
      } ${className}`}
      {...rest}
    >
      <div className="relative z-10">{children}</div>
    </div>
  );
}
