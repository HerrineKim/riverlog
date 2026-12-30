import type { HostId, RunResult } from "@/lib/ops/contract";
import type { HighFreqBucket, HostTimelineLane } from "@/lib/ops/view-model";
import { resultMeta, sourceLabel } from "./OpsStatusBadge";

function bucketStyle(bucket: HighFreqBucket): string {
  if (bucket.totalRuns === 0) return "border-line bg-bg-sunken/50";
  if (bucket.failedCount > 0) return "border-danger bg-danger/25 text-danger";
  if (bucket.attentionCount > 0) return "border-dashed border-control bg-bg-sunken text-fg";
  return "border-accent/50 bg-accent-soft text-accent";
}

function pointGlyph(result: RunResult): { char: string; className: string } {
  switch (result) {
    case "failed":
      return { char: "✕", className: "z-20 size-5 rounded-full border border-danger bg-bg text-danger text-[11px]" };
    case "running":
      return { char: "◎", className: "z-10 size-5 rounded-full border border-accent bg-accent-soft text-fg-strong text-[11px]" };
    case "started":
      return { char: "◐", className: "z-10 size-5 rounded-full border border-control bg-bg text-fg text-[11px]" };
    case "skipped":
      return { char: "⊘", className: "z-10 size-5 rounded-full border border-control bg-bg text-muted text-[11px]" };
    case "unknown":
      return { char: "?", className: "z-10 size-5 rounded-full border border-line bg-bg text-muted text-[11px]" };
    case "success":
      return { char: "", className: "z-0 h-4 w-1 rounded-xs bg-accent/70" };
  }
}

export function OpsTimeline({
  rangeLabelKst,
  hourLabels,
  lanes,
}: {
  rangeLabelKst: string;
  hourLabels: { index: number; labelKst: string }[];
  lanes: Record<HostId, HostTimelineLane>;
}) {
  const tickIndices = [0, 6, 12, 18, 23];

  return (
    <section aria-labelledby="ops-timeline-heading" className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="ops-timeline-heading" className="text-sm font-semibold text-muted">
          24시간 실행 시간축 (KST)
        </h2>
        <span className="font-mono text-xs text-muted tabular-nums">{rangeLabelKst}</span>
      </div>

      <div className="space-y-4 rounded-2xl border border-line bg-bg-elev p-4">
        <div className="flex justify-between text-[11px] font-mono text-muted tabular-nums">
          {tickIndices.map((idx) => (
            <span key={idx}>{hourLabels[idx]?.labelKst ?? ""}</span>
          ))}
        </div>

        {(["macbook", "mac-mini"] as const).map((hostId) => {
          const lane = lanes[hostId];
          return (
            <div key={hostId} className="space-y-2 border-t border-line pt-3 first:border-t-0 first:pt-0">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-sm font-semibold text-fg-strong">{lane.label}</span>
                <span className="text-xs text-muted tabular-nums">
                  일반 실행 {lane.discreteRuns.length}건 · 고빈도 작업 {lane.highFreqJobCount}개
                </span>
              </div>

              {lane.highFreqJobCount > 0 ? (
                <div className="space-y-1">
                  <div className="text-[11px] text-muted">
                    고빈도(5~15분 주기) 시간대별 묶음
                  </div>
                  <div
                    className="grid gap-0.5"
                    style={{ gridTemplateColumns: "repeat(24, minmax(0, 1fr))" }}
                    role="list"
                    aria-label={`${lane.label} 고빈도 작업 24시간 묶음`}
                  >
                    {lane.highFreqBuckets.map((bucket) => {
                      const summary =
                        bucket.totalRuns === 0
                          ? `${bucket.labelKst} KST: 기록 없음`
                          : `${bucket.labelKst} KST: ${bucket.totalRuns}회 (실패 ${bucket.failedCount}, 주의 ${bucket.attentionCount})`;
                      return (
                        <div
                          key={bucket.hourIndex}
                          role="listitem"
                          title={summary}
                          aria-label={summary}
                          className={`flex h-6 items-center justify-center rounded-sm border text-[10px] font-mono tabular-nums ${bucketStyle(bucket)}`}
                        >
                          {bucket.failedCount > 0
                            ? "✕"
                            : bucket.totalRuns > 0
                              ? bucket.totalRuns > 9
                                ? "+"
                                : bucket.totalRuns
                              : ""}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              <div className="relative h-8 rounded-lg border border-line bg-bg-sunken/70">
                {lane.discreteRuns.length === 0 ? (
                  <div className="flex h-full items-center px-3 text-xs text-muted">
                    최근 24시간 일반 실행 기록 없음
                  </div>
                ) : (
                  lane.discreteRuns.map((run, idx) => {
                    const glyph = pointGlyph(run.result);
                    const meta = resultMeta(run.result);
                    const clampedPct = Math.min(97, Math.max(3, run.positionPct));
                    const label = `${run.automationName} · ${sourceLabel(run.source)} · ${meta.label} · ${run.startedAtKst}`;
                    return (
                      <span
                        key={`${run.automationId}-${idx}`}
                        title={label}
                        aria-label={label}
                        style={{ left: `${clampedPct}%` }}
                        className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 inline-flex items-center justify-center leading-none ${glyph.className}`}
                      >
                        {glyph.char}
                      </span>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
