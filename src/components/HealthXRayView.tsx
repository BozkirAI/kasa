import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Clock,
  CopyCheck,
  Pencil,
  ShieldCheck,
  ShieldX,
} from "lucide-react";
import { auditVaultPasswords } from "../lib/passwordTools";
import type { VaultEntry } from "../types/vault";
import { SlidingPillTabs } from "./ui/SlidingPillTabs";
import { SpotlightCard } from "./ui/SpotlightCard";

interface HealthXRayViewProps {
  entries: VaultEntry[];
  onEditEntry: (entryId: string) => void;
}

type AuditFilter = "all" | "weak" | "reused" | "old" | "strong";

const SCORE_RADIUS = 58;
const SCORE_CIRCUMFERENCE = 2 * Math.PI * SCORE_RADIUS;

export function HealthXRayView({ entries, onEditEntry }: HealthXRayViewProps) {
  const report = useMemo(() => auditVaultPasswords(entries), [entries]);
  const [filter, setFilter] = useState<AuditFilter>("all");
  const [animatedScore, setAnimatedScore] = useState(0);

  // Trigger spring fill on mount / report score change
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      setAnimatedScore(report.score);
    });
    return () => cancelAnimationFrame(raf);
  }, [report.score]);

  const filteredItems = useMemo(() => {
    return report.items.filter((item) => {
      if (filter === "weak") return item.isWeak;
      if (filter === "reused") return item.isReused;
      if (filter === "old") return item.isOld;
      if (filter === "strong")
        return !item.isWeak && !item.isReused && !item.isOld;
      return true;
    });
  }, [report.items, filter]);

  const scoreTone =
    report.score >= 80
      ? "var(--accent-safe)"
      : report.score >= 55
        ? "var(--accent-copper)"
        : "var(--accent-danger)";

  const dashOffset =
    SCORE_CIRCUMFERENCE * (1 - Math.max(0, Math.min(100, animatedScore)) / 100);

  return (
    <section className="space-y-6" aria-labelledby="health-xray-heading">
      <div className="space-y-1.5">
        <span
          className="font-mono-code inline-block rounded border px-2 py-0.5 text-[11px] font-semibold"
          style={{
            borderColor: "var(--border-hairline)",
            backgroundColor: "var(--surface-subtle)",
            color: "var(--ink-secondary)",
          }}
        >
          Yerel Entropi Denetimi · %100 Bellek İçi
        </span>
        <h2
          id="health-xray-heading"
          className="text-2xl font-bold tracking-tight"
        >
          Parola Sağlık Röntgeni
        </h2>
        <p
          className="prose-measure text-sm"
          style={{ color: "var(--ink-secondary)" }}
        >
          Kasandaki tüm giriş ve ağ parolaları bit entropisi, tekrar kullanımı
          ve 180 gün üzeri eskime kriterlerine göre cihaz içinde taranır.
        </p>
      </div>

      {/* Top Score Ring + Metric Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <SpotlightCard className="p-6 lg:col-span-5">
          <div className="flex flex-col items-center gap-5 sm:flex-row">
            <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
              <svg
                viewBox="0 0 140 140"
                width={140}
                height={140}
                className="-rotate-90"
                aria-hidden="true"
              >
                <circle
                  cx="70"
                  cy="70"
                  r={SCORE_RADIUS}
                  fill="none"
                  stroke="var(--border-hairline)"
                  strokeWidth="8"
                />
                <circle
                  cx="70"
                  cy="70"
                  r={SCORE_RADIUS}
                  fill="none"
                  stroke={scoreTone}
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={SCORE_CIRCUMFERENCE}
                  strokeDashoffset={dashOffset}
                  className="entropy-ring-progress"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span
                  className="font-mono-code text-3xl font-extrabold tabular-nums"
                  style={{ color: scoreTone }}
                >
                  {report.score}
                </span>
                <span
                  className="font-mono-code text-[10px] font-semibold uppercase"
                  style={{ color: "var(--ink-muted)" }}
                >
                  / 100 Skor
                </span>
              </div>
            </div>

            <div className="space-y-2 text-center sm:text-left">
              <h3 className="text-base font-bold tracking-tight">
                {report.score >= 85
                  ? "Kasa Sağlığı Yüksek"
                  : report.score >= 60
                    ? "İyileştirilecek Parolalar Var"
                    : "Kritik Parola Riskleri Bulundu"}
              </h3>
              <p
                className="text-xs leading-relaxed"
                style={{ color: "var(--ink-secondary)" }}
              >
                Toplam{" "}
                <strong className="font-mono-code tabular-nums">
                  {report.totalChecked}
                </strong>{" "}
                parola tarandı. Ortalama entropi{" "}
                <strong className="font-mono-code tabular-nums">
                  {report.averageEntropyBits} bit
                </strong>
                .
              </p>
              <p
                className="font-mono-code text-[11px]"
                style={{ color: "var(--ink-muted)" }}
              >
                Hedef: ≥ 68 bit benzersiz parola
              </p>
            </div>
          </div>
        </SpotlightCard>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:col-span-7">
          <SpotlightCard className="p-4">
            <div className="flex items-center justify-between">
              <span
                className="text-xs font-medium"
                style={{ color: "var(--ink-secondary)" }}
              >
                Zayıf
              </span>
              <ShieldX
                className="h-4 w-4"
                style={{
                  color:
                    report.weakCount > 0
                      ? "var(--accent-danger)"
                      : "var(--ink-muted)",
                }}
                aria-hidden="true"
              />
            </div>
            <p className="font-mono-code mt-3 text-2xl font-bold tabular-nums">
              {report.weakCount}
            </p>
            <p className="mt-1 text-[11px]" style={{ color: "var(--ink-muted)" }}>
              &lt; 50 bit entropi
            </p>
          </SpotlightCard>

          <SpotlightCard className="p-4">
            <div className="flex items-center justify-between">
              <span
                className="text-xs font-medium"
                style={{ color: "var(--ink-secondary)" }}
              >
                Tekrarlanan
              </span>
              <CopyCheck
                className="h-4 w-4"
                style={{
                  color:
                    report.reusedCount > 0
                      ? "var(--accent-copper)"
                      : "var(--ink-muted)",
                }}
                aria-hidden="true"
              />
            </div>
            <p className="font-mono-code mt-3 text-2xl font-bold tabular-nums">
              {report.reusedCount}
            </p>
            <p className="mt-1 text-[11px]" style={{ color: "var(--ink-muted)" }}>
              Ortak parola
            </p>
          </SpotlightCard>

          <SpotlightCard className="p-4">
            <div className="flex items-center justify-between">
              <span
                className="text-xs font-medium"
                style={{ color: "var(--ink-secondary)" }}
              >
                Eski
              </span>
              <Clock
                className="h-4 w-4"
                style={{
                  color:
                    report.oldCount > 0
                      ? "var(--accent-copper)"
                      : "var(--ink-muted)",
                }}
                aria-hidden="true"
              />
            </div>
            <p className="font-mono-code mt-3 text-2xl font-bold tabular-nums">
              {report.oldCount}
            </p>
            <p className="mt-1 text-[11px]" style={{ color: "var(--ink-muted)" }}>
              180+ gün önce
            </p>
          </SpotlightCard>

          <SpotlightCard className="p-4">
            <div className="flex items-center justify-between">
              <span
                className="text-xs font-medium"
                style={{ color: "var(--ink-secondary)" }}
              >
                Güçlü
              </span>
              <ShieldCheck
                className="h-4 w-4"
                style={{ color: "var(--accent-safe)" }}
                aria-hidden="true"
              />
            </div>
            <p className="font-mono-code mt-3 text-2xl font-bold tabular-nums">
              {report.strongCount}
            </p>
            <p className="mt-1 text-[11px]" style={{ color: "var(--ink-muted)" }}>
              Benzersiz &amp; taze
            </p>
          </SpotlightCard>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SlidingPillTabs<AuditFilter>
          ariaLabel="Parola sağlık filtresi"
          size="sm"
          value={filter}
          onChange={setFilter}
          items={[
            { id: "all", label: "Tümü", badge: report.totalChecked },
            { id: "weak", label: "Zayıf", badge: report.weakCount },
            { id: "reused", label: "Tekrar", badge: report.reusedCount },
            { id: "old", label: "Eski", badge: report.oldCount },
            { id: "strong", label: "Güçlü", badge: report.strongCount },
          ]}
        />
      </div>

      {/* Findings List */}
      {filteredItems.length === 0 ? (
        <div
          role="status"
          className="panel-frame p-8 text-center text-sm"
          style={{ color: "var(--ink-secondary)" }}
        >
          Bu filtrede gösterilecek kayıt bulunmuyor.
        </div>
      ) : (
        <ul role="list" className="space-y-2.5">
          {filteredItems.map((item) => (
            <li key={item.entryId}>
              <SpotlightCard className="p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-sm font-bold">
                        {item.title}
                      </h3>
                      <span
                        className="font-mono-code rounded border px-1.5 py-0.5 text-[11px] font-semibold tabular-nums"
                        style={{
                          borderColor: item.isWeak
                            ? "var(--accent-danger)"
                            : "var(--border-hairline)",
                          color: item.isWeak
                            ? "var(--accent-danger)"
                            : "var(--ink-secondary)",
                        }}
                      >
                        {item.entropyBits} bit · {item.strengthLabel}
                      </span>
                    </div>

                    {item.username && (
                      <p
                        className="font-mono-code truncate text-xs"
                        style={{ color: "var(--ink-muted)" }}
                      >
                        {item.username}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {item.isWeak && (
                        <span
                          className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold"
                          style={{
                            backgroundColor: "var(--accent-danger-bg)",
                            color: "var(--accent-danger)",
                          }}
                        >
                          <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                          Zayıf entropi
                        </span>
                      )}
                      {item.isReused && (
                        <span
                          className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold"
                          style={{
                            backgroundColor: "var(--accent-copper-bg)",
                            color: "var(--accent-copper)",
                          }}
                        >
                          <CopyCheck className="h-3 w-3" aria-hidden="true" />
                          {item.reuseGroupCount} hesapta aynı parola
                        </span>
                      )}
                      {item.isOld && (
                        <span
                          className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold"
                          style={{
                            backgroundColor: "var(--accent-copper-bg)",
                            color: "var(--accent-copper)",
                          }}
                        >
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          {item.ageDays} günlük parola
                        </span>
                      )}
                      {!item.isWeak && !item.isReused && !item.isOld && (
                        <span
                          className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold"
                          style={{
                            backgroundColor: "var(--accent-safe-bg)",
                            color: "var(--accent-safe)",
                          }}
                        >
                          <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                          Risk saptanmadı
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onEditEntry(item.entryId)}
                    className="pressable btn-subtle inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Düzenle / Yenile</span>
                  </button>
                </div>
              </SpotlightCard>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
