import { useEffect, useRef, useState } from "react";

const CIPHER_GLYPHS = "0123456789ABCDEF#$%&*?@!";

interface ScrambleSecretProps {
  value: string;
  revealed: boolean;
  animationsEnabled: boolean;
  className?: string;
}

/**
 * Displays a masked secret or resolves cryptographic cipher glyphs left-to-right
 * into the real value within ~260ms when revealed (respecting reduced-motion).
 */
export function ScrambleSecret({
  value,
  revealed,
  animationsEnabled,
  className = "",
}: ScrambleSecretProps) {
  const [display, setDisplay] = useState<string>(() =>
    revealed ? value : "•".repeat(Math.min(16, Math.max(8, value.length)))
  );
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    const mask = "•".repeat(Math.min(18, Math.max(8, value.length)));
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (!animationsEnabled || reduced || !value) {
      setDisplay(revealed ? value : mask);
      return;
    }

    if (!revealed) {
      // Quick scramble back to mask (130ms)
      const start = performance.now();
      const duration = 130;
      const step = (now: number) => {
        const progress = Math.min(1, (now - start) / duration);
        if (progress >= 1) {
          setDisplay(mask);
          return;
        }
        const maskedCount = Math.floor(progress * mask.length);
        let out = "";
        for (let i = 0; i < mask.length; i++) {
          out +=
            i < maskedCount
              ? "•"
              : CIPHER_GLYPHS[(i * 7 + Math.floor(now / 24)) % CIPHER_GLYPHS.length];
        }
        setDisplay(out);
        rafRef.current = requestAnimationFrame(step);
      };
      rafRef.current = requestAnimationFrame(step);
      return () => {
        if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      };
    }

    // Reveal scramble (260ms left-to-right cryptographic resolution)
    const start = performance.now();
    const duration = 260;
    const targetLen = value.length;

    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const settled = Math.floor(progress * targetLen);
      if (progress >= 1) {
        setDisplay(value);
        return;
      }
      let out = "";
      for (let i = 0; i < targetLen; i++) {
        if (i < settled) {
          out += value[i];
        } else {
          out +=
            CIPHER_GLYPHS[(i * 13 + Math.floor(now / 18)) % CIPHER_GLYPHS.length];
        }
      }
      setDisplay(out);
      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [value, revealed, animationsEnabled]);

  return (
    <span className={`font-mono-code break-all ${className}`}>{display}</span>
  );
}
