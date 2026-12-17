import { useCallback, useEffect, useRef, useState } from "react";
import {
  decryptVault,
  encryptVault,
  encryptVaultWithKey,
  PBKDF2_ITERATIONS,
  wipeBytes,
} from "./crypto/vaultCrypto";
import { VaultGate } from "./components/VaultGate";
import { VaultWorkspace } from "./components/VaultWorkspace";
import {
  ClipboardTimerBar,
  type ClipboardBannerState,
} from "./components/ui/ClipboardTimerBar";
import { LockCipherCurtain } from "./components/ui/LockCipherCurtain";
import { createDemoVaultData } from "./lib/demoVault";
import { useI18n } from "./lib/i18n";
import { useTheme } from "./lib/theme";
import {
  loadPreferences,
  loadStoredEnvelope,
  mergeVaultData,
  savePreferences,
  saveStoredEnvelope,
} from "./lib/vaultStorage";
import type {
  AppPreferences,
  EncryptedVaultEnvelope,
  MergeStats,
  VaultData,
  VaultEntry,
} from "./types/vault";

async function writeClipboardText(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Fall back to execCommand below
    }
  }
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  try {
    document.execCommand("copy");
  } finally {
    textarea.remove();
  }
}

export function App() {
  const { locale, t } = useI18n();
  const [preferences, setPreferences] = useState<AppPreferences>(() =>
    loadPreferences()
  );
  const { themePreset, resolvedTheme, setThemePreset, toggleTheme } = useTheme(
    preferences.animationsEnabled
  );

  const [storedEnvelope, setStoredEnvelope] =
    useState<EncryptedVaultEnvelope | null>(() => loadStoredEnvelope());

  // Unlocked vault state — lives strictly in memory, never written unencrypted to disk
  const [unlockedVault, setUnlockedVault] = useState<VaultData | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);

  const cryptoKeyRef = useRef<CryptoKey | null>(null);
  const saltRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const iterationsRef = useRef<number>(PBKDF2_ITERATIONS);

  // Instant lock cipher curtain state (shown AFTER memory is already synchronously wiped)
  const [lockCurtain, setLockCurtain] = useState<{
    visible: boolean;
    reason: string;
  }>({ visible: false, reason: "" });

  // Auto-lock inactivity countdown
  const lastActivityRef = useRef<number>(Date.now());
  const [autoLockSecondsLeft, setAutoLockSecondsLeft] = useState<number>(
    preferences.autoLockMinutes * 60
  );

  // Clipboard 20-second auto-clear banner
  const [clipboardState, setClipboardState] =
    useState<ClipboardBannerState | null>(null);
  const clipboardTimerRef = useRef<number | null>(null);
  const clipboardEndAtRef = useRef<number>(0);

  // Sync Low-RAM / animations attributes on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (preferences.animationsEnabled) {
      delete root.dataset.animations;
    } else {
      root.dataset.animations = "off";
    }
    if (preferences.effectsEnabled) {
      delete root.dataset.effects;
    } else {
      root.dataset.effects = "off";
    }
    savePreferences(preferences);
  }, [preferences]);

  // Dismiss zero-flash boot ink curtain cleanly after first React paint
  useEffect(() => {
    const curtain = document.getElementById("boot-curtain");
    if (!curtain) return;
    requestAnimationFrame(() => {
      curtain.classList.add("boot-curtain-done");
      window.setTimeout(() => curtain.remove(), 360);
    });
  }, []);

  const updatePreferences = useCallback((patch: Partial<AppPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...patch }));
  }, []);

  const clearClipboardNow = useCallback(async () => {
    if (clipboardTimerRef.current !== null) {
      window.clearInterval(clipboardTimerRef.current);
      clipboardTimerRef.current = null;
    }
    await writeClipboardText("");
    setClipboardState({
      status: "cleared",
      label: "",
      remainingMs: 0,
      totalMs: 0,
    });
    window.setTimeout(() => {
      setClipboardState((prev) => (prev?.status === "cleared" ? null : prev));
    }, 2600);
  }, []);

  const handleCopySecret = useCallback(
    (value: string, label: string) => {
      void writeClipboardText(value);
      if (clipboardTimerRef.current !== null) {
        window.clearInterval(clipboardTimerRef.current);
        clipboardTimerRef.current = null;
      }

      if (!preferences.clipboardClearEnabled) {
        setClipboardState({
          status: "copied_no_timer",
          label,
          remainingMs: 0,
          totalMs: 0,
        });
        window.setTimeout(() => {
          setClipboardState((prev) =>
            prev?.status === "copied_no_timer" ? null : prev
          );
        }, 2500);
        return;
      }

      const totalMs = preferences.clipboardClearSeconds * 1000;
      clipboardEndAtRef.current = Date.now() + totalMs;
      setClipboardState({
        status: "counting",
        label,
        remainingMs: totalMs,
        totalMs,
      });

      clipboardTimerRef.current = window.setInterval(() => {
        const left = clipboardEndAtRef.current - Date.now();
        if (left <= 0) {
          void clearClipboardNow();
        } else {
          setClipboardState((prev) =>
            prev && prev.status === "counting"
              ? { ...prev, remainingMs: left }
              : prev
          );
        }
      }, 60);
    },
    [
      preferences.clipboardClearEnabled,
      preferences.clipboardClearSeconds,
      clearClipboardNow,
    ]
  );

  /**
   * Synchronous cryptographic memory wipe FIRST, then optional cipher curtain animation.
   */
  const lockVault = useCallback(
    (reason: string) => {
      // 1. Immediately wipe in-memory key references, salt bytes, and decrypted entries
      cryptoKeyRef.current = null;
      if (saltRef.current) {
        wipeBytes(saltRef.current);
        saltRef.current = null;
      }
      setUnlockedVault(null);
      setIsDemoMode(false);
      setStoredEnvelope(loadStoredEnvelope());

      // 2. If clipboard has an active secret countdown, wipe clipboard immediately on lock
      if (clipboardTimerRef.current !== null) {
        void clearClipboardNow();
      }

      // 3. Visual cipher curtain (never delays memory clearing)
      const reduced =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (preferences.animationsEnabled && !reduced) {
        setLockCurtain({ visible: true, reason });
        window.setTimeout(() => {
          setLockCurtain({ visible: false, reason: "" });
        }, 560);
      }
    },
    [preferences.animationsEnabled, clearClipboardNow]
  );

  // Global Ctrl+L / Cmd+L instant lock shortcut
  useEffect(() => {
    if (!unlockedVault) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "l") {
        e.preventDefault();
        lockVault(t("ws.lockReasonShortcut"));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [unlockedVault, lockVault, t]);

  // Inactivity auto-lock monitor
  useEffect(() => {
    if (!unlockedVault) return;
    const timeoutSec = preferences.autoLockMinutes * 60;
    lastActivityRef.current = Date.now();
    setAutoLockSecondsLeft(timeoutSec);

    let lastTouch = 0;
    const recordActivity = () => {
      const now = Date.now();
      if (now - lastTouch < 500) return;
      lastTouch = now;
      lastActivityRef.current = now;
    };

    const events = ["pointerdown", "keydown", "mousemove", "wheel", "touchstart"];
    for (const ev of events) {
      window.addEventListener(ev, recordActivity, { passive: true });
    }

    const interval = window.setInterval(() => {
      const elapsedSec = Math.floor((Date.now() - lastActivityRef.current) / 1000);
      const remaining = Math.max(0, timeoutSec - elapsedSec);
      setAutoLockSecondsLeft(remaining);
      if (remaining <= 0) {
        lockVault(t("ws.lockReasonIdle", { min: preferences.autoLockMinutes }));
      }
    }, 1000);

    return () => {
      window.clearInterval(interval);
      for (const ev of events) {
        window.removeEventListener(ev, recordActivity);
      }
    };
  }, [unlockedVault, preferences.autoLockMinutes, lockVault, t]);

  // Persist encrypted vault with fresh 12-byte IV on every mutation (skipped in Demo Mode)
  const persistVaultMutation = useCallback(
    async (nextData: VaultData) => {
      setUnlockedVault(nextData);
      if (isDemoMode) return;
      const key = cryptoKeyRef.current;
      const salt = saltRef.current;
      if (!key || !salt) return;
      const envelope = await encryptVaultWithKey(
        nextData,
        key,
        salt,
        iterationsRef.current
      );
      saveStoredEnvelope(envelope);
      setStoredEnvelope(envelope);
    },
    [isDemoMode]
  );

  const handleSaveEntry = useCallback(
    async (entry: VaultEntry) => {
      if (!unlockedVault) return;
      const exists = unlockedVault.entries.some((e) => e.id === entry.id);
      const nextEntries = exists
        ? unlockedVault.entries.map((e) => (e.id === entry.id ? entry : e))
        : [entry, ...unlockedVault.entries];
      await persistVaultMutation({
        ...unlockedVault,
        updatedAt: new Date().toISOString(),
        entries: nextEntries,
      });
    },
    [unlockedVault, persistVaultMutation]
  );

  const handleDeleteEntry = useCallback(
    async (entryId: string) => {
      if (!unlockedVault) return;
      await persistVaultMutation({
        ...unlockedVault,
        updatedAt: new Date().toISOString(),
        entries: unlockedVault.entries.filter((e) => e.id !== entryId),
      });
    },
    [unlockedVault, persistVaultMutation]
  );

  const handleToggleFavorite = useCallback(
    async (entryId: string) => {
      if (!unlockedVault) return;
      await persistVaultMutation({
        ...unlockedVault,
        updatedAt: new Date().toISOString(),
        entries: unlockedVault.entries.map((e) =>
          e.id === entryId ? { ...e, favorite: !e.favorite } : e
        ),
      });
    },
    [unlockedVault, persistVaultMutation]
  );

  const handleExportVault = useCallback(async () => {
    if (!unlockedVault) return;
    let envelopeToExport: EncryptedVaultEnvelope | null = null;

    if (!isDemoMode && cryptoKeyRef.current && saltRef.current) {
      envelopeToExport = await encryptVaultWithKey(
        unlockedVault,
        cryptoKeyRef.current,
        saltRef.current,
        iterationsRef.current
      );
    } else {
      // Demo mode export uses a clearly documented demo passphrase ("bozkiredu-demo-2026")
      const { envelope } = await encryptVault(
        unlockedVault,
        "bozkiredu-demo-2026"
      );
      envelopeToExport = envelope;
    }

    const json = JSON.stringify(envelopeToExport, null, 2);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const dateStamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `bozkiredu-kasa-${dateStamp}.bkvault`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }, [unlockedVault, isDemoMode]);

  const handleMergeIncomingVault = useCallback(
    async (incoming: VaultData): Promise<MergeStats> => {
      if (!unlockedVault) {
        return { added: 0, updated: 0, skippedDuplicates: 0 };
      }
      const { merged, stats } = mergeVaultData(unlockedVault, incoming);
      await persistVaultMutation(merged);
      return stats;
    },
    [unlockedVault, persistVaultMutation]
  );

  const handleImportCsvEntries = useCallback(
    async (entries: VaultEntry[]) => {
      if (!unlockedVault) return;
      const incomingVault: VaultData = {
        ...unlockedVault,
        entries,
      };
      const { merged } = mergeVaultData(unlockedVault, incomingVault);
      await persistVaultMutation(merged);
    },
    [unlockedVault, persistVaultMutation]
  );

  const handleChangeMasterPassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      if (!unlockedVault || isDemoMode || !storedEnvelope) {
        throw new Error("Ana parola yalnızca yerel şifreli kasada değiştirilebilir.");
      }
      // Verify current master password first
      await decryptVault(storedEnvelope, currentPassword);
      // Re-encrypt with brand-new 16-byte salt and 600,000 PBKDF2 iterations
      const { envelope, key, salt } = await encryptVault(
        unlockedVault,
        newPassword
      );
      if (saltRef.current) wipeBytes(saltRef.current);
      cryptoKeyRef.current = key;
      saltRef.current = salt;
      iterationsRef.current = PBKDF2_ITERATIONS;
      saveStoredEnvelope(envelope);
      setStoredEnvelope(envelope);
    },
    [unlockedVault, isDemoMode, storedEnvelope]
  );

  return (
    <>
      {unlockedVault ? (
        <VaultWorkspace
          vault={unlockedVault}
          isDemoMode={isDemoMode}
          preferences={preferences}
          themePreset={themePreset}
          resolvedTheme={resolvedTheme}
          autoLockSecondsLeft={autoLockSecondsLeft}
          onLockNow={lockVault}
          onExitDemoToCreate={() => lockVault(t("ws.lockReasonDemoExit"))}
          onToggleTheme={toggleTheme}
          onSelectTheme={setThemePreset}
          onUpdatePreferences={updatePreferences}
          onSaveEntry={handleSaveEntry}
          onDeleteEntry={handleDeleteEntry}
          onToggleFavorite={handleToggleFavorite}
          onCopySecret={handleCopySecret}
          onExportVault={handleExportVault}
          onMergeIncomingVault={handleMergeIncomingVault}
          onImportCsvEntries={handleImportCsvEntries}
          onChangeMasterPassword={
            isDemoMode ? undefined : handleChangeMasterPassword
          }
        />
      ) : (
        <VaultGate
          existingEnvelope={storedEnvelope}
          resolvedTheme={resolvedTheme}
          animationsEnabled={preferences.animationsEnabled}
          onToggleTheme={toggleTheme}
          onToggleLowRam={() => {
            const next = !preferences.animationsEnabled;
            updatePreferences({
              animationsEnabled: next,
              effectsEnabled: next,
            });
          }}
          onUnlockSuccess={({ data, key, salt, iterations, isDemo }) => {
            cryptoKeyRef.current = key;
            saltRef.current = salt;
            iterationsRef.current = iterations;
            setIsDemoMode(isDemo);
            setUnlockedVault(data);
          }}
          onOpenDemo={() => {
            cryptoKeyRef.current = null;
            saltRef.current = null;
            setIsDemoMode(true);
            setUnlockedVault(createDemoVaultData(locale));
          }}
          onVaultReset={() => {
            setStoredEnvelope(null);
          }}
        />
      )}

      <ClipboardTimerBar
        state={clipboardState}
        onClearNow={() => void clearClipboardNow()}
        onDismiss={() => setClipboardState(null)}
      />

      <LockCipherCurtain
        visible={lockCurtain.visible}
        reason={lockCurtain.reason}
      />
    </>
  );
}

export default App;
