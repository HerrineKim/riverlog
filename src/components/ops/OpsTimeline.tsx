"use client";
import { useState } from "react";
import type { RunResult } from "@/lib/ops/contract";
import type { OpsDashboardModel, TimelineEvent } from "@/lib/ops/view-model";
import { resultMeta } from "./OpsStatusBadge";

type Timeline = OpsDashboardModel["timeline"];
const fills: Record<RunResult, string> = {
  failed: "bg-danger",
  running: "bg-fg-strong",
  success: "bg-accent",
  started: "bg-muted",
  unknown: "bg-[repeating-linear-gradient(135deg,var(--fg-strong)_0_2px,var(--bg-elev)_2px_4px)]",
  skipped: "bg-control",
};
const order: RunResult[] = ["failed", "running", "started", "unknown", "success", "skipped"];

function Bar({ events, maximum }: { events: TimelineEvent[]; maximum: number }) {
  const planned = events.filter((e) => e.kind === "upcoming").length;
  const height = (count: number) => `${(count * 76) / maximum}%`;
  return (
    <>
      {events.some((e) => e.result === "failed") && (
        <span className="text-sm font-bold text-danger">✕</span>
      )}
      {order.map((result) => {
        const count = events.filter((e) => e.result === result).length;
        return (
          count > 0 && (
            <span key={result} style={{ height: height(count) }} className={fills[result]} />
          )
        );
      })}
      {planned > 0 && (
        <span style={{ height: height(planned) }} className="border border-muted border-dashed" />
      )}
    </>
  );
}

function Chart({ timeline, step }: { timeline: Timeline; step: number }) {
  const lanes = Object.values(timeline.lanes).map((lane) => ({
    ...lane,
    slots: lane.discreteSlots
      .filter((s) => s.slotIndex % step === 0)
      .map((s) => {
        const group = lane.discreteSlots.slice(s.slotIndex, s.slotIndex + step);
        return {
          label: s.startKst + " ~ " + group.at(-1)?.endKst,
          events: group
            .flatMap((slot) => slot.events)
            .sort((a, b) => a.positionPct - b.positionPct),
        };
      }),
  }));
  const maximum = Math.max(1, ...lanes.flatMap((l) => l.slots.map((s) => s.events.length)));
  const [focus, setFocus] = useState<Record<string, number>>({});
  const [selected, select] = useState("");
  return (
    <div
      className={
        step === 4
          ? "-mx-1 sm:hidden"
          : step === 2
            ? "hidden sm:max-[72rem]:block"
            : "hidden min-[72rem]:block"
      }
    >
      {lanes.map((lane) => {
        const current = lane.slots.find((slot) => selected === lane.host + slot.label);
        return (
          <div key={lane.host} className="mt-3">
            <h3 className="flex flex-wrap items-baseline gap-x-3 text-sm font-semibold">
              {lane.label}
              <span className="text-xs font-normal text-muted">
                {lane.hostStatus !== "ok"
                  ? "못 읽음"
                  : `지난 실행 ${lane.discreteRunCount}건 · 건너뜀 ${lane.skippedCount}건 · 예정 ${lane.upcomingCount}건`}
              </span>
              {lane.unknownAfterPct !== null && (
                <span className="text-xs text-muted">{lane.collectedAtKst} 이후 아직 모름</span>
              )}
            </h3>
            {lane.hostStatus === "ok" && (
              <>
                <div className="relative flex h-24 border-b border-control">
                  {lane.unknownAfterPct !== null && (
                    <div
                      aria-hidden
                      className="pointer-events-none absolute inset-y-0 border-l border-dashed border-muted bg-muted/15"
                      style={{
                        left: lane.unknownAfterPct + "%",
                        right: 100 - timeline.nowPct + "%",
                      }}
                    />
                  )}
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-y-0 z-10 border-l border-fg"
                    style={{ left: timeline.nowPct + "%" }}
                  />
                  {lane.slots.map((slot, i) => {
                    const id = lane.host + slot.label;
                    const label = `${lane.label} ${slot.label}, ${slot.events.length}건${slot.events.some((e) => e.result === "failed") ? ", 실패 포함" : ""}`;
                    return (
                      <button
                        key={id}
                        data-slot={i}
                        type="button"
                        aria-label={label}
                        title={label}
                        aria-expanded={selected === id}
                        tabIndex={i === (focus[lane.host] ?? 12 / step) ? 0 : -1}
                        onFocus={() => setFocus((prev) => ({ ...prev, [lane.host]: i }))}
                        onKeyDown={(e) => {
                          const next =
                            e.key === "ArrowLeft"
                              ? e.currentTarget.previousElementSibling
                              : e.key === "ArrowRight"
                                ? e.currentTarget.nextElementSibling
                                : null;
                          if (next instanceof HTMLButtonElement) {
                            e.preventDefault();
                            next.focus();
                          }
                        }}
                        onClick={() => select(selected === id ? "" : id)}
                        className="relative flex min-w-0 flex-1 cursor-pointer flex-col justify-end px-1 hover:bg-muted/15 focus-visible:z-20 focus-visible:outline-2 focus-visible:outline-accent aria-expanded:bg-accent-soft sm:px-[0.8%]"
                      >
                        <Bar events={slot.events} maximum={maximum} />
                      </button>
                    );
                  })}
                </div>
                <div className="relative mt-1 h-4 text-xs tabular-nums text-muted">
                  {timeline.ticks.map((t) => (
                    <span
                      key={t.positionPct}
                      data-tick={t.positionPct}
                      className="absolute w-max whitespace-nowrap"
                      style={{
                        left: t.positionPct + "%",
                        transform: `translateX(-${t.positionPct === 0 ? 0 : t.positionPct === 100 ? 100 : 50}%)`,
                      }}
                    >
                      {t.labelKst}
                    </span>
                  ))}
                </div>
                <div aria-live="polite">
                  {current && (
                    <div className="mt-2 rounded-lg bg-bg-elev p-3 text-xs">
                      <strong>
                        {current.label} · {current.events.length}건
                      </strong>
                      {current.events.map((event, i) => (
                        <div key={i} className="mt-1 flex gap-2">
                          <span className="min-w-0 flex-1 break-all">
                            {event.automationName}
                            {event.owner && ` · ${event.owner}`}
                          </span>
                          <span className={event.result === "failed" ? "text-danger" : ""}>
                            {event.result ? resultMeta(event.result).label : event.scheduleLabel}
                          </span>
                          <span>{event.atKst.slice(6, 11)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function OpsTimeline(timeline: Timeline & { partial: boolean }) {
  const jobs = Object.values(timeline.lanes)
    .flatMap((lane) => lane.frequent.map((job) => ({ ...job, host: lane.label })))
    .sort((a, b) => Number(b.results.includes("failed")) - Number(a.results.includes("failed")));
  return (
    <section aria-label="24시간 시간축">
      <h2 className="text-base font-semibold">
        24시간 실행 현황{" "}
        <span className="text-xs font-normal text-muted">현재 {timeline.nowKst} KST</span>
      </h2>
      <p className="text-xs text-muted">{timeline.rangeLabelKst}</p>
      <div className="mt-2 flex flex-wrap gap-x-3 text-xs text-muted">
        {order.map((r) => (
          <span key={r}>
            <span className={`mr-1 inline-block size-2.5 ${fills[r]}`} />
            {r === "failed" ? "✕ " : ""}
            {resultMeta(r).label}
          </span>
        ))}
        <span>
          <span className="mr-1 inline-block size-2.5 border border-dashed border-muted" />
          예정
        </span>
      </div>
      {jobs.length > 0 && (
        <p className="mt-1 text-xs text-muted">
          {timeline.partial && "읽은 범위에서 "}자주 도는 작업 {jobs.length}개는 아래에 따로
          표시합니다.
        </p>
      )}
      <Chart timeline={timeline} step={1} />
      <Chart timeline={timeline} step={2} />
      <Chart timeline={timeline} step={4} />
      {jobs.length > 0 && (
        <div className="mt-5">
          <h3 className="text-sm font-semibold">
            자주 도는 작업{" "}
            <span className="text-xs font-normal text-muted">최근 14회까지 · 오른쪽이 최신</span>
          </h3>
          <ul className="mt-1 divide-y divide-line">
            {jobs.map((j) => (
              <li
                key={j.host + j.id}
                className="grid grid-cols-[1fr_auto] items-center gap-x-2 py-1 text-xs text-muted md:grid-cols-[2fr_1fr_2fr_1fr_1fr]"
              >
                <span className="break-all text-fg">
                  {j.name} · {j.host}
                </span>
                <span>{j.scheduleText ?? "일정 미정"}</span>
                <span
                  className="flex gap-0.5"
                  role="img"
                  aria-label={j.results.map((r) => resultMeta(r).label).join(", ") || "기록 없음"}
                >
                  {j.results.map((r, i) => (
                    <span
                      key={i}
                      title={resultMeta(r).label}
                      className={`h-4 w-2.5 text-center font-bold text-bg md:w-4 ${fills[r]}`}
                    >
                      {r === "failed" ? "✕" : ""}
                    </span>
                  ))}
                </span>
                <span>
                  {j.firstRunKst && j.results.length > 1
                    ? `첫 기록 ${j.firstRunKst.slice(0, 11)}`
                    : ""}
                </span>
                <span className="max-md:col-span-2">
                  {j.lastRunKst ? `마지막 ${j.lastRunKst.slice(0, 11)}` : "기록 없음"}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
