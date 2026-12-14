import { useCallback, useState } from "react";
import { Check, Copy, Plus, RefreshCw } from "lucide-react";
import {
  calculateEntropyBits,
  classifyPasswordStrength,
  generatePassphrase,
  generateRandomPassword,
  type PassphraseOptions,
  type RandomPasswordOptions,
} from "../lib/passwordTools";
import { IconMorphButton } from "./ui/IconMorphButton";
import { SlidingPillTabs } from "./ui/SlidingPillTabs";
import { SpotlightCard } from "./ui/SpotlightCard";

interface GeneratorViewProps {
  onCopySecret: (value: string, label: string) => void;
  onUseInNewEntry: (password: string) => void;
}

type GeneratorMode = "random" | "passphrase";

export function GeneratorView({
  onCopySecret,
  onUseInNewEntry,
}: GeneratorViewProps) {
  const [mode, setMode] = useState<GeneratorMode>("random");
  const [randomOpts, setRandomOpts] = useState<RandomPasswordOptions>({
    length: 20,
    uppercase: true,
    lowercase: true,
    numbers: true,
    symbols: true,
    excludeAmbiguous: true,
  });
  const [phraseOpts, setPhraseOpts] = useState<PassphraseOptions>({
    wordCount: 4,
    language: "tr",
    separator: "-",
    capitalize: false,
    includeNumber: true,
  });

  const [value, setValue] = useState<string>(() =>
    generateRandomPassword({
      length: 20,
      uppercase: true,
      lowercase: true,
      numbers: true,
      symbols: true,
      excludeAmbiguous: true,
    })
  );
  const [copied, setCopied] = useState(false);

  const regenerate = useCallback(
    (
      nextMode: GeneratorMode = mode,
      rOpts: RandomPasswordOptions = randomOpts,
      pOpts: PassphraseOptions = phraseOpts
    ) => {
      const next =
        nextMode === "random"
          ? generateRandomPassword(rOpts)
          : generatePassphrase(pOpts);
      setValue(next);
      setCopied(false);
    },
    [mode, randomOpts, phraseOpts]
  );

  const entropyBits = calculateEntropyBits(value);
  const strength = classifyPasswordStrength(entropyBits);

  const handleCopy = () => {
    onCopySecret(value, "Üretilen parola");
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <section className="space-y-6" aria-labelledby="generator-heading">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <span
            className="font-mono-code inline-block rounded border px-2 py-0.5 text-[11px] font-semibold"
            style={{
              borderColor: "var(--border-hairline)",
              backgroundColor: "var(--surface-subtle)",
              color: "var(--ink-secondary)",
            }}
          >
            crypto.getRandomValues · Sapmasız CSPRNG
          </span>
          <h2 id="generator-heading" className="text-2xl font-bold tracking-tight">
            Kriptografik Parola &amp; Kelime Dizisi Üretici
          </h2>
          <p
            className="prose-measure text-sm"
            style={{ color: "var(--ink-secondary)" }}
          >
            Donanım rastgeleliğiyle yüksek entropili karakter parolaları veya
            akılda kalıcı Türkçe/İngilizce Diceware kelime dizileri üret.
          </p>
        </div>

        <SlidingPillTabs<GeneratorMode>
          ariaLabel="Parola üretici modu"
          value={mode}
          onChange={(next) => {
            setMode(next);
            regenerate(next, randomOpts, phraseOpts);
          }}
          items={[
            { id: "random", label: "Rastgele Karakter" },
            { id: "passphrase", label: "Kelime Dizisi (Diceware)" },
          ]}
        />
      </div>

      {/* Generated Result Display */}
      <SpotlightCard className="p-6">
        <div className="space-y-4">
          <div
            className="flex flex-wrap items-center justify-between gap-4 rounded-xl border px-4 py-4"
            style={{
              borderColor: "var(--border-strong)",
              backgroundColor: "var(--surface-subtle)",
            }}
          >
            <code className="font-mono-code text-lg font-bold break-all sm:text-2xl">
              {value}
            </code>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => regenerate()}
                className="pressable btn-subtle inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold"
                aria-label="Yeni parola üret"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Yenile</span>
              </button>
              <IconMorphButton
                active={copied}
                idleIcon={<Copy className="h-3.5 w-3.5" />}
                activeIcon={<Check className="h-3.5 w-3.5" />}
                label="Kopyala"
                activeLabel="Kopyalandı"
                variant="ink"
                className="px-3.5 py-2"
                onClick={handleCopy}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className="flex items-center gap-1"
                aria-label={`Parola gücü: ${strength.label}`}
              >
                {[0, 1, 2, 3].map((idx) => (
                  <span
                    key={idx}
                    className="h-1.5 w-8 rounded-full"
                    style={{
                      backgroundColor:
                        idx < Math.max(1, strength.level)
                          ? strength.level >= 3
                            ? "var(--accent-safe)"
                            : strength.level === 2
                              ? "var(--accent-copper)"
                              : "var(--accent-danger)"
                          : "var(--surface-elevated)",
                    }}
                  />
                ))}
              </div>
              <span className="font-mono-code text-xs font-semibold tabular-nums">
                {entropyBits} bit · {strength.label}
              </span>
            </div>

            <button
              type="button"
              onClick={() => onUseInNewEntry(value)}
              className="pressable btn-outline inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Yeni Giriş Kaydında Kullan</span>
            </button>
          </div>
        </div>
      </SpotlightCard>

      {/* Controls */}
      <div className="panel-frame p-5 sm:p-6">
        {mode === "random" ? (
          <div className="space-y-5">
            <div>
              <div className="mb-2 flex items-center justify-between text-xs font-semibold">
                <label htmlFor="gen-length">Uzunluk</label>
                <span className="font-mono-code tabular-nums">
                  {randomOpts.length} karakter
                </span>
              </div>
              <input
                id="gen-length"
                type="range"
                min={10}
                max={64}
                value={randomOpts.length}
                onChange={(e) => {
                  const next = { ...randomOpts, length: Number(e.target.value) };
                  setRandomOpts(next);
                  regenerate("random", next, phraseOpts);
                }}
                className="w-full accent-[var(--ink-primary)]"
              />
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {(
                [
                  ["uppercase", "Büyük Harfler (A–Z)"],
                  ["lowercase", "Küçük Harfler (a–z)"],
                  ["numbers", "Rakamlar (0–9)"],
                  ["symbols", "Semboller (!@#$)"],
                  ["excludeAmbiguous", "Benzerleri Hariç Tut (I, l, 1, O, 0)"],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex cursor-pointer items-center gap-2.5 rounded-lg border p-3 text-xs font-medium"
                  style={{
                    borderColor: "var(--border-hairline)",
                    backgroundColor: "var(--surface-subtle)",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={randomOpts[key]}
                    onChange={(e) => {
                      const next = { ...randomOpts, [key]: e.target.checked };
                      setRandomOpts(next);
                      regenerate("random", next, phraseOpts);
                    }}
                    className="h-4 w-4 accent-[var(--ink-primary)]"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <div className="mb-2 flex items-center justify-between text-xs font-semibold">
                  <label htmlFor="phrase-words">Kelime Sayısı</label>
                  <span className="font-mono-code tabular-nums">
                    {phraseOpts.wordCount} kelime
                  </span>
                </div>
                <input
                  id="phrase-words"
                  type="range"
                  min={3}
                  max={8}
                  value={phraseOpts.wordCount}
                  onChange={(e) => {
                    const next = {
                      ...phraseOpts,
                      wordCount: Number(e.target.value),
                    };
                    setPhraseOpts(next);
                    regenerate("passphrase", randomOpts, next);
                  }}
                  className="w-full accent-[var(--ink-primary)]"
                />
              </div>

              <div>
                <span className="mb-2 block text-xs font-semibold">
                  Kelime Listesi Dili
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ["tr", "Türkçe (Örn. bakir-bozkir)"],
                      ["en", "İngilizce (Örn. amber-falcon)"],
                    ] as const
                  ).map(([lang, label]) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => {
                        const next = { ...phraseOpts, language: lang };
                        setPhraseOpts(next);
                        regenerate("passphrase", randomOpts, next);
                      }}
                      className={`pressable px-3 py-2 text-xs font-semibold ${
                        phraseOpts.language === lang ? "btn-ink" : "btn-subtle"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="phrase-sep"
                  className="mb-1.5 block text-xs font-semibold"
                >
                  Ayırıcı
                </label>
                <select
                  id="phrase-sep"
                  value={phraseOpts.separator}
                  onChange={(e) => {
                    const next = {
                      ...phraseOpts,
                      separator: e.target.value as PassphraseOptions["separator"],
                    };
                    setPhraseOpts(next);
                    regenerate("passphrase", randomOpts, next);
                  }}
                  className="field-input font-mono-code"
                >
                  <option value="-">Tire (-)</option>
                  <option value=".">Nokta (.)</option>
                  <option value="_">Alt çizgi (_)</option>
                  <option value=" ">Boşluk</option>
                </select>
              </div>

              <label
                className="flex cursor-pointer items-center gap-2.5 self-end rounded-lg border p-3 text-xs font-medium"
                style={{
                  borderColor: "var(--border-hairline)",
                  backgroundColor: "var(--surface-subtle)",
                }}
              >
                <input
                  type="checkbox"
                  checked={phraseOpts.capitalize}
                  onChange={(e) => {
                    const next = {
                      ...phraseOpts,
                      capitalize: e.target.checked,
                    };
                    setPhraseOpts(next);
                    regenerate("passphrase", randomOpts, next);
                  }}
                  className="h-4 w-4 accent-[var(--ink-primary)]"
                />
                <span>Baş Harfleri Büyüt</span>
              </label>

              <label
                className="flex cursor-pointer items-center gap-2.5 self-end rounded-lg border p-3 text-xs font-medium"
                style={{
                  borderColor: "var(--border-hairline)",
                  backgroundColor: "var(--surface-subtle)",
                }}
              >
                <input
                  type="checkbox"
                  checked={phraseOpts.includeNumber}
                  onChange={(e) => {
                    const next = {
                      ...phraseOpts,
                      includeNumber: e.target.checked,
                    };
                    setPhraseOpts(next);
                    regenerate("passphrase", randomOpts, next);
                  }}
                  className="h-4 w-4 accent-[var(--ink-primary)]"
                />
                <span>Sonuna Sayı Ekle (-48)</span>
              </label>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
