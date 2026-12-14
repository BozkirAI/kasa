import { useCallback, useEffect, useState } from "react";
import type { ResolvedTheme, ThemePresetId } from "../types/vault";

export interface ThemeMeta {
  id: ThemePresetId;
  name: string;
  description: string;
  mode: ResolvedTheme;
  themeColor: string;
  swatches: [string, string, string];
}

export const THEME_PRESETS: ThemeMeta[] = [
  {
    id: "bw-dark",
    name: "OLED Siyah",
    description: "Saf OLED siyah zemin, keskin beyaz kontrast",
    mode: "dark",
    themeColor: "#000000",
    swatches: ["#000000", "#141414", "#ffffff"],
  },
  {
    id: "bw-light",
    name: "Beyaz / Siyah",
    description: "Saf monokrom aydınlık, editoryal yüksek keskinlik",
    mode: "light",
    themeColor: "#ffffff",
    swatches: ["#ffffff", "#f5f5f5", "#000000"],
  },
  {
    id: "paper",
    name: "Sıcak Kâğıt",
    description: "Göz yormayan krem kâğıt ve koyu mürekkep kontrastı",
    mode: "light",
    themeColor: "#f7f4ec",
    swatches: ["#f7f4ec", "#ede8dc", "#171411"],
  },
  {
    id: "terminal",
    name: "Kripto Terminal",
    description: "Antrasit güvenlik konsolu ve yumuşak fosfor vurgusu",
    mode: "dark",
    themeColor: "#070c09",
    swatches: ["#070c09", "#101a14", "#6ee7a8"],
  },
];

const PRESET_STORAGE_KEY = "bozkiredu-kasa-theme-preset";

function getThemeMeta(id: ThemePresetId): ThemeMeta {
  return THEME_PRESETS.find((t) => t.id === id) ?? THEME_PRESETS[0];
}

export function getInitialThemePreset(): ThemePresetId {
  try {
    const saved = localStorage.getItem(PRESET_STORAGE_KEY) as ThemePresetId | null;
    if (saved && THEME_PRESETS.some((t) => t.id === saved)) {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return "bw-dark";
}

function syncThemeColorMeta(color: string): void {
  const existing = document.getElementById(
    "theme-color-override"
  ) as HTMLMetaElement | null;
  if (existing) {
    existing.content = color;
  } else {
    const meta = document.createElement("meta");
    meta.name = "theme-color";
    meta.id = "theme-color-override";
    meta.content = color;
    document.head.appendChild(meta);
  }
}

export function applyThemePresetDirect(
  presetId: ThemePresetId,
  suppressTransitions: boolean
): ThemeMeta {
  const meta = getThemeMeta(presetId);
  const root = document.documentElement;
  const schemeMeta = document.querySelector<HTMLMetaElement>(
    'meta[name="color-scheme"]'
  );

  if (suppressTransitions) {
    root.setAttribute("data-theme-switching", "");
  }

  root.dataset.theme = meta.mode;
  root.dataset.preset = meta.id;
  if (schemeMeta) {
    schemeMeta.setAttribute("content", meta.mode);
  }
  syncThemeColorMeta(meta.themeColor);

  if (suppressTransitions) {
    void window.getComputedStyle(root).backgroundColor;
    requestAnimationFrame(() => {
      root.removeAttribute("data-theme-switching");
    });
  }

  return meta;
}

export function useTheme(animationsEnabled: boolean) {
  const [preset, setPresetState] = useState<ThemePresetId>(() =>
    typeof document === "undefined" ? "bw-dark" : getInitialThemePreset()
  );

  const activeMeta = getThemeMeta(preset);

  useEffect(() => {
    applyThemePresetDirect(preset, false);
  }, [preset]);

  const setThemePreset = useCallback(
    (nextId: ThemePresetId, origin?: { x: number; y: number }) => {
      const reducedMotion =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      const canUseViewTransition =
        animationsEnabled &&
        !reducedMotion &&
        typeof document.startViewTransition === "function";

      const commit = () => {
        const meta = applyThemePresetDirect(nextId, !canUseViewTransition);
        try {
          localStorage.setItem(PRESET_STORAGE_KEY, meta.id);
        } catch {
          // ignore
        }
        setPresetState(meta.id);
      };

      if (!canUseViewTransition) {
        commit();
        return;
      }

      const x = origin?.x ?? window.innerWidth - 40;
      const y = origin?.y ?? 28;
      const maxRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      );

      document.documentElement.setAttribute("data-vt-theme", "active");
      const transition = document.startViewTransition(commit);
      transition.ready
        .then(() => {
          document.documentElement.animate(
            {
              clipPath: [
                `circle(0px at ${x}px ${y}px)`,
                `circle(${maxRadius}px at ${x}px ${y}px)`,
              ],
            },
            {
              duration: 460,
              easing: "cubic-bezier(0.22, 1, 0.36, 1)",
              pseudoElement: "::view-transition-new(root)",
            }
          );
        })
        .catch(() => {
          // Ignore unsupported pseudoElement animation errors
        });

      transition.finished.finally(() => {
        document.documentElement.removeAttribute("data-vt-theme");
      });
    },
    [animationsEnabled]
  );

  const toggleTheme = useCallback(
    (event?: React.MouseEvent<HTMLElement>) => {
      const nextId: ThemePresetId =
        activeMeta.mode === "dark" ? "bw-light" : "bw-dark";
      const rect = event?.currentTarget?.getBoundingClientRect();
      const origin = rect
        ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
        : undefined;
      setThemePreset(nextId, origin);
    },
    [activeMeta.mode, setThemePreset]
  );

  return {
    themePreset: preset,
    resolvedTheme: activeMeta.mode,
    setThemePreset,
    toggleTheme,
  };
}
