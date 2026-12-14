import { Check, Lock, ShieldAlert, Unlock } from "lucide-react";

interface VaultWheelDialProps {
  status: "locked" | "deriving" | "unlocked" | "error";
  size?: number;
}

const OUTER_TICKS = Array.from({ length: 36 }, (_, i) => i * 10);
const INNER_TICKS = Array.from({ length: 12 }, (_, i) => i * 30);

export function VaultWheelDial({
  status,
  size = 216,
}: VaultWheelDialProps) {
  const accentColor =
    status === "error"
      ? "var(--accent-danger)"
      : status === "unlocked"
        ? "var(--accent-safe)"
        : status === "deriving"
          ? "var(--accent-copper)"
          : "var(--ink-primary)";

  const stateClass =
    status === "deriving"
      ? "vault-wheel-deriving"
      : status === "locked"
        ? ""
        : "vault-wheel-idle";

  return (
    <div
      className={`relative mx-auto flex items-center justify-center ${stateClass}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 220 220"
        width={size}
        height={size}
        className="overflow-visible"
      >
        {/* Outer precision mechanical ring */}
        <g className="vault-wheel-outer">
          <circle
            cx="110"
            cy="110"
            r="100"
            fill="none"
            stroke="var(--border-hairline)"
            strokeWidth="1.5"
          />
          <circle
            cx="110"
            cy="110"
            r="96"
            fill="none"
            stroke={accentColor}
            strokeWidth="1"
            strokeDasharray="18 10 4 10"
            opacity="0.65"
          />
          {OUTER_TICKS.map((deg) => {
            const major = deg % 90 === 0;
            return (
              <line
                key={deg}
                x1="110"
                y1={major ? "10" : "13"}
                x2="110"
                y2="20"
                stroke={major ? accentColor : "var(--ink-muted)"}
                strokeWidth={major ? "2" : "1"}
                transform={`rotate(${deg} 110 110)`}
              />
            );
          })}
        </g>

        {/* Middle counter-rotating tumbler ring */}
        <g className="vault-wheel-middle">
          <circle
            cx="110"
            cy="110"
            r="74"
            fill="none"
            stroke="var(--border-hairline)"
            strokeWidth="1.25"
          />
          <circle
            cx="110"
            cy="110"
            r="69"
            fill="none"
            stroke={accentColor}
            strokeWidth="2.2"
            strokeDasharray="34 20 12 20"
            strokeLinecap="round"
            opacity="0.82"
          />
          {INNER_TICKS.map((deg) => (
            <line
              key={deg}
              x1="110"
              y1="38"
              x2="110"
              y2="45"
              stroke="var(--ink-secondary)"
              strokeWidth="1.25"
              transform={`rotate(${deg} 110 110)`}
            />
          ))}
        </g>

        {/* Inner cipher rotor */}
        <g className="vault-wheel-inner">
          <circle
            cx="110"
            cy="110"
            r="48"
            fill="var(--surface-subtle)"
            stroke={accentColor}
            strokeWidth="1.5"
            strokeDasharray="16 6"
          />
        </g>

        {/* Static center core */}
        <circle
          cx="110"
          cy="110"
          r="34"
          fill="var(--surface-page)"
          stroke={accentColor}
          strokeWidth="1.5"
        />
      </svg>

      {/* Center icon */}
      <div
        className="absolute inset-0 flex items-center justify-center"
        style={{ color: accentColor }}
      >
        {status === "error" ? (
          <ShieldAlert className="h-7 w-7" strokeWidth={1.9} />
        ) : status === "unlocked" ? (
          <Check className="h-7 w-7" strokeWidth={2.2} />
        ) : status === "deriving" ? (
          <Unlock className="h-7 w-7" strokeWidth={1.9} />
        ) : (
          <Lock className="h-7 w-7" strokeWidth={1.9} />
        )}
      </div>
    </div>
  );
}
