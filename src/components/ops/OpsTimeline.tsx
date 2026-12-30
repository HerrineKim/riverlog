"use client";

import { useState } from "react";
import type { HostId, RunResult } from "@/lib/ops/contract";
import type {
  DiscreteTimelineSlot,
  HighFreqBucket,
  HostTimelineLane,
  TimelineTick,
} from "@/lib/ops/view-model";
import { resultMeta, sourceLabel, StatusBadge } from "./OpsStatusBadge";

type SelectedDetail =
  | { kind: "slot"; host: HostId; hostLabel: string; slot: DiscreteTimelineSlot }
  | { kind: "bucket"; host: HostId; hostLabel: string; bucket: HighFreqBucket };

function bucketStyle(bucket: HighFreqBucket): string {
  if (bucket.outOfRange) return "border-dashed border-line/70 bg-bg text-muted/60";
  if (bucket.isFuture && bucket.upcomingCount > 0 && bucket.totalRuns === 0) {
    return "border-dashed border-accent/60 bg-bg text-accent";
  }
  if (bucket.totalRuns === 0) return "border-line bg-bg-sunken/50 text-muted";
  if (bucket.failedCount > 0) return "border-danger bg-danger/25 text-danger font-semibold";
  if (bucket.attentionCount > 0) return "border-dashed border-control bg-bg-sunken text-fg";
  return "border-accent/50 bg-accent-soft text-accent";
}

function slotMarker(slot: DiscreteTimelineSlot): { char: string; className: string } {
  if (slot.worstResult === "failed") {
    return {
      char: "✕",
      className: "z-30 size-6 rounded-full border-2 border-danger bg-bg text-danger text-xs font-bold",
    };
  }
  if (slot.worstResult === "running") {
    return {
      char: "◎",
      className: "z-20 size-5 rounded-full border border-accent bg-accent-soft text-fg-strong text-[11px]",
    };
  }
  if (slot.worstResult === "started" || slot.worstResult === "unknown") {
    return {
      char: slot.worstResult === "started" ? "◐" : "?",
      className: "z-20 size-5 rounded-full border border-control bg-bg text-fg text-[11px]",
    };
  }
  if (slot.worstResult === null && slot.hasUpcoming) {
    return {
      char: "◇",
      className: "z-10 size-5 rounded-full border border-dashed border-accent bg-bg text-accent text-[11px]",
    };
  }
  if (slot.onlySkipped) {
    return {
      char: "",
      className: "z-0 size-2 rounded-full bg-muted/45",
    };
  }
  return {
    char: "",
    className: "z-10 h-4 w-1.5 rounded-xs bg-accent/75",
  };
}

function summarizeResult(result: RunResult | null): string {
  return resultMeta(result).label;
}

export function OpsTimeline({
  rangeLabelKst,
  nowKst,
  nowPct,
  ticks,
  lanes,
}: {
  rangeLabelKst: string;
  nowKst: string;
  nowPct: number;
  ticks: TimelineTick[];
  lanes: Record<HostId, HostTimelineLane>;
}) {
  const [selected, setSelected] = useState<SelectedDetail | null>(null);

  return (
    <section aria-labelledby="ops-timeline-heading" className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="ops-timeline-heading" className="text-sm font-semibold text-muted">
          24시간 실행 · 예정 시간축 (KST, 앞뒤 12시간)
        </h2>
        <span className="font-mono text-xs text-muted tabular-nums">{rangeLabelKst}</span>
      </div>

      <div className="space-y-4 rounded-2xl border border-line bg-bg-elev p-4">
        <div className="mx-2 relative h-5 text-[11px] font-mono text-muted tabular-nums">
          {ticks
            .filter((tick) => Math.abs(tick.positionPct - nowPct) >= 14)
            .map((tick) => {
              const alignClass =
                tick.positionPct === 0
                  ? "translate-x-0"
                  : tick.positionPct === 100
                    ? "-translate-x-full"
                    : "-translate-x-1/2";
              return (
                <span
                  key={`${tick.positionPct}-${tick.labelKst}`}
                  style={{ left: `${tick.positionPct}%` }}
                  className={`absolute top-0 whitespace-nowrap ${alignClass}`}
                >
                  {tick.labelKst}
                </span>
              );
            })}
          <span
            style={{ left: `${nowPct}%` }}
            className="absolute top-0 -translate-x-1/2 whitespace-nowrap font-semibold text-fg-strong"
          >
            지금 {nowKst}
          </span>
        </div>

        {(["macbook", "mac-mini"] as const).map((hostId) => {
          const lane = lanes[hostId];
          return (
            <div key={hostId} className="space-y-2 border-t border-line pt-3 first:border-t-0 first:pt-0">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-sm font-semibold text-fg-strong">{lane.label}</span>
                {lane.hostStatus === "ok" ? (
                  <span className="text-xs text-muted tabular-nums">
                    실행 {lane.discreteRunCount}건 · 예정 {lane.upcomingCount}건 · 자주 도는 작업{" "}
                    {lane.highFreqJobCount}개
                  </span>
                ) : (
                  <span className="text-xs font-medium text-danger">못 읽음</span>
                )}
              </div>

              {lane.hostStatus !== "ok" ? (
                <div className="flex min-h-12 items-center rounded-lg border border-dashed border-danger/50 bg-bg-sunken/60 px-3 text-xs text-muted">
                  {lane.hostStatus === "error"
                    ? "저장소 읽기 실패로 시간축을 못 읽었습니다."
                    : "아직 수집된 데이터가 없어 시간축을 못 읽었습니다."}
                </div>
              ) : (
                <>
                  {lane.highFreqJobCount > 0 ? (
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
                        <span>자주 도는 작업(하루 4회 초과) 시간대별 묶음</span>
                        <span>점선: 기록 범위 밖 · ◇: 예정</span>
                      </div>
                      <div
                        className="mx-2 grid gap-0.5"
                        style={{ gridTemplateColumns: "repeat(24, minmax(0, 1fr))" }}
                        role="list"
                        aria-label={`${lane.label} 자주 도는 작업 24시간 묶음`}
                      >
                        {lane.highFreqBuckets.map((bucket) => {
                          const isSelected =
                            selected?.kind === "bucket" &&
                            selected.host === hostId &&
                            selected.bucket.hourIndex === bucket.hourIndex;
                          const label = bucket.outOfRange
                            ? `${bucket.labelKst} KST: 최근 기록 14개 범위 밖`
                            : bucket.totalRuns === 0 && bucket.upcomingCount > 0
                              ? `${bucket.labelKst} KST: 예정 ${bucket.upcomingCount}건`
                              : bucket.totalRuns === 0
                                ? `${bucket.labelKst} KST: 실행 기록 없음`
                                : `${bucket.labelKst} KST: ${bucket.totalRuns}회 (실패 ${bucket.failedCount}, 주의 ${bucket.attentionCount})`;
                          return (
                            <button
                              key={bucket.hourIndex}
                              type="button"
                              aria-label={label}
                              aria-pressed={isSelected}
                              onClick={() =>
                                setSelected(
                                  isSelected
                                    ? null
                                    : { kind: "bucket", host: hostId, hostLabel: lane.label, bucket },
                                )
                              }
                              className={`flex h-7 min-w-0 items-center justify-center rounded-sm border text-[10px] font-mono tabular-nums transition ${bucketStyle(bucket)} ${
                                isSelected ? "ring-2 ring-accent" : ""
                              }`}
                            >
                              {bucket.outOfRange
                                ? "·"
                                : bucket.failedCount > 0
                                  ? "✕"
                                  : bucket.totalRuns > 0
                                    ? bucket.totalRuns
                                    : bucket.upcomingCount > 0
                                      ? "◇"
                                      : ""}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}

                  <div className="mx-2 relative h-11 rounded-lg border border-line bg-bg-sunken/70">
                    {lane.unknownAfterPct !== null && nowPct > lane.unknownAfterPct ? (
                      <div
                        style={{
                          left: `${lane.unknownAfterPct}%`,
                          width: `${nowPct - lane.unknownAfterPct}%`,
                        }}
                        aria-label={`마지막 수집(${lane.collectedAtKst}) 이후 아직 모름 구간`}
                        className="absolute inset-y-0 border-x border-dashed border-danger/50 bg-danger/10"
                      >
                        <span className="hidden px-1 text-[10px] text-danger sm:inline">아직 모름</span>
                      </div>
                    ) : null}

                    <div
                      style={{ left: `${nowPct}%` }}
                      aria-hidden
                      className="pointer-events-none absolute inset-y-0 z-10 border-l-2 border-dashed border-fg/55"
                    />

                    {lane.discreteSlots.length === 0 ? (
                      <div className="flex h-full items-center px-3 text-xs text-muted">
                        앞뒤 12시간 내 일반 실행·예정 없음
                      </div>
                    ) : (
                      lane.discreteSlots.map((slot) => {
                        const marker = slotMarker(slot);
                        const isSelected =
                          selected?.kind === "slot" &&
                          selected.host === hostId &&
                          selected.slot.slotIndex === slot.slotIndex;
                        const slotLabel = `${lane.label} ${slot.startKst}~${slot.endKst} KST: ${slot.events.length}건 (${slot.worstResult ? summarizeResult(slot.worstResult) : "예정"})`;
                        return (
                          <button
                            key={slot.slotIndex}
                            type="button"
                            aria-label={slotLabel}
                            aria-pressed={isSelected}
                            onClick={() =>
                              setSelected(
                                isSelected
                                  ? null
                                  : { kind: "slot", host: hostId, hostLabel: lane.label, slot },
                              )
                            }
                            style={{ left: `${slot.positionPct}%` }}
                            className="absolute top-1/2 flex min-h-11 min-w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center focus:outline-none"
                          >
                            <span
                              className={`inline-flex items-center justify-center leading-none ${marker.className} ${
                                isSelected ? "ring-2 ring-accent" : ""
                              }`}
                            >
                              {marker.char}
                            </span>
                          </button>
                        );
                      })
                    )}
                  </div>
                </>
              )}
            </div>
          );
        })}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-[11px] text-muted">
          <span>
            ✕ 실패 · ◎ 실행 중 · ◐ 시작만 확인 · ? 결과 불명 · ━ 성공 · · 건너뜀 · ◇ 예정
          </span>
          <span>점이나 시간대 칸을 누르면 상세 목록이 열립니다.</span>
        </div>

        {selected ? (
          <div className="rounded-xl border border-accent/50 bg-bg p-3 text-xs">
            <div className="flex items-center justify-between gap-2 border-b border-line pb-2">
              <div className="font-semibold text-fg-strong">
                {selected.kind === "slot"
                  ? `${selected.hostLabel} · ${selected.slot.startKst} ~ ${selected.slot.endKst} KST (${selected.slot.events.length}건)`
                  : `${selected.hostLabel} · ${selected.bucket.labelKst} ~ ${selected.bucket.endLabelKst} KST 자주 도는 작업`}
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="min-h-8 rounded-md border border-control px-2.5 text-xs text-fg hover:border-accent"
              >
                닫기
              </button>
            </div>

            {selected.kind === "slot" ? (
              <ul className="mt-2 divide-y divide-line">
                {selected.slot.events.map((ev, idx) => (
                  <li
                    key={`${ev.automationId}-${ev.kind}-${idx}`}
                    className="flex flex-wrap items-center justify-between gap-2 py-1.5"
                  >
                    <div className="min-w-0">
                      <span className="font-medium text-fg-strong break-words">{ev.automationName}</span>
                      <span className="ml-2 text-muted">{sourceLabel(ev.source)}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {ev.kind === "upcoming" ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-dashed border-accent px-2 py-0.5 text-[11px] text-accent">
                          ◇ 예정
                        </span>
                      ) : (
                        <StatusBadge result={ev.result} />
                      )}
                      <span className="font-mono text-muted tabular-nums">{ev.atKst}</span>
                    </div>
                  </li>
                ))}
              </ul>
            ) : selected.bucket.outOfRange ? (
              <p className="mt-2 text-muted">
                최근 실행 기록은 작업당 최대 14개까지만 저장되므로 이 시간대는 기록 범위 밖입니다.
              </p>
            ) : selected.bucket.jobs.length === 0 ? (
              <p className="mt-2 text-muted">
                {selected.bucket.upcomingCount > 0
                  ? `이 시간대에 예정된 자주 도는 작업이 ${selected.bucket.upcomingCount}건 있습니다.`
                  : "이 시간대에 실행된 자주 도는 작업이 없습니다."}
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-line">
                {selected.bucket.jobs.map((job) => (
                  <li
                    key={job.automationId}
                    className="flex flex-wrap items-center justify-between gap-2 py-1.5"
                  >
                    <div className="min-w-0">
                      <span className="font-medium text-fg-strong break-words">{job.automationName}</span>
                      <span className="ml-2 text-muted">{sourceLabel(job.source)}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge result={job.worstResult} />
                      <span className="font-mono text-muted tabular-nums">
                        {job.count}회 (실패 {job.failedCount}, 주의 {job.attentionCount})
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}
      </div>
    </section>
  );
}
