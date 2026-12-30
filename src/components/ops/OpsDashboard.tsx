import type { OpsDashboardModel } from "@/lib/ops/view-model";
import { OpsFilterTable } from "./OpsFilterTable";
import { OpsLogoutButton } from "./OpsLogoutButton";
import { OpsSettingsGroups } from "./OpsSettingsGroups";
import { kindLabel, resultMeta, sourceLabel, StatusBadge } from "./OpsStatusBadge";
import { OpsTimeline } from "./OpsTimeline";

function Failures({ items }: { items: OpsDashboardModel["failedAutomations"] }) {
  return (
    <ul className="divide-y divide-line rounded-xl border border-danger/40 bg-bg">
      {items.map((item) => (
        <li
          key={`${item.host}:${item.id}`}
          className="flex items-center justify-between gap-2 px-2 py-1 text-sm"
        >
          <div className="min-w-0">
            <span className="block break-all text-fg-strong">{item.name}</span>
            <span className="break-all text-xs text-muted">
              {item.host === "macbook" ? "MacBook" : "Mac mini"} · {sourceLabel(item.source)}
              {item.owner && ` · ${item.owner}`}
            </span>
          </div>
          <span className="shrink-0 text-xs text-muted tabular-nums">
            {item.lastRunKst?.slice(0, 11)}
            {item.subsequentResult && (
              <span className="block">이후 {resultMeta(item.subsequentResult).label}</span>
            )}
            {item.latestSkipped && <small className="block text-xs">이후 건너뜀</small>}
          </span>
        </li>
      ))}
    </ul>
  );
}
export function OpsDashboard({ model }: { model: OpsDashboardModel }) {
  const unreadable = model.failureSummary.kind === "unreadable";
  const partial = model.failureSummary.unverifiedReasons.length > 0;
  const { unchecked, unverifiedReasons } = model.failureSummary;
  const reasons = [...unverifiedReasons];
  if (unchecked) reasons.push(`결과 미확인 ${unchecked}개`);
  const hostList = [model.hosts.macbook, model.hosts["mac-mini"]];

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 space-y-5 px-3 py-4 sm:px-6">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold text-fg-strong">기기 자동화 · 설정 현황</h1>
          <p className="mt-1 font-mono text-xs text-muted tabular-nums">
            기준 시각: {model.generatedAtKst}
          </p>
        </div>
        <OpsLogoutButton />
      </header>

      <section aria-labelledby="ops-overview-heading" className="space-y-4">
        <h2 id="ops-overview-heading" className="text-sm font-semibold text-muted">
          지금 확인할 항목
        </h2>

        <div className="rounded-2xl border border-line bg-bg-elev p-4">
          {model.failureSummary.kind === "unreadable" ? (
            <div className="space-y-1.5 text-sm">
              <div className="flex items-center gap-2 font-semibold text-danger">
                <span aria-hidden>!</span>
                <span>두 기기의 데이터를 모두 읽지 못해 실패 여부를 확인할 수 없습니다.</span>
              </div>
              <ul className="list-disc pl-5 text-xs text-muted">
                {model.failureSummary.unverifiedReasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            </div>
          ) : model.failureSummary.kind === "failed" ? (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-danger">
                <span aria-hidden>✕</span>
                <span>
                  {partial && "읽은 범위에서 "}실패한 자동화 {model.failedAutomations.length}건
                </span>
              </div>
              <Failures items={model.failedAutomations.slice(0, 5)} />
              {model.failedAutomations.length > 5 && (
                <details>
                  <summary className="min-h-11 cursor-pointer text-sm leading-11">
                    실패 {model.failedAutomations.length - 5}건 더 보기
                  </summary>
                  <Failures items={model.failedAutomations.slice(5)} />
                </details>
              )}
              {reasons.length > 0 ? (
                <p className="text-xs text-muted">
                  확인하지 못한 범위: {reasons.join(" · ")}
                </p>
              ) : null}
            </div>
          ) : model.failureSummary.kind === "partial-ok" ? (
            <div className="space-y-1.5 text-sm">
              <div className="flex items-center gap-2 font-medium text-fg-strong">
                <span aria-hidden>◐</span>
                <span>확인한 범위에서 실패한 자동화 없음</span>
              </div>
              <p className="text-xs text-muted">
                확인하지 못한 범위: {reasons.join(" · ")}
              </p>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-sm font-medium text-accent">
              <span aria-hidden>●</span>
              <span>실패한 자동화 없음</span>
            </div>
          )}

          <ul className="mt-2 divide-y divide-line border-t border-line">
            {hostList.map((h) => (
              <li
                key={h.host}
                className="flex flex-wrap items-center justify-between gap-1 py-2 text-xs tabular-nums"
              >
                <strong>{h.label}</strong>
                <span>{h.collectedAtKst?.slice(0, 11)}</span>
                <span className={h.isStale || h.status !== "ok" ? "text-danger" : "text-accent"}>
                  {h.status !== "ok"
                    ? "못 읽음"
                    : h.isStale
                      ? `오래됨 · ${h.relativeAge}`
                      : `갱신 ${h.relativeAge}`}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <OpsTimeline
        partial={partial}
        rangeLabelKst={model.timeline.rangeLabelKst}
        nowKst={model.timeline.nowKst}
        nowPct={model.timeline.nowPct}
        ticks={model.timeline.ticks}
        lanes={model.timeline.lanes}
      />

      <section aria-labelledby="ops-automations-heading" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="ops-automations-heading" className="text-sm font-semibold text-muted">
            정기 자동화
          </h2>
          <p className="text-xs text-muted">
            ◐ 시작만 확인(결과 없음) · ⊘ 건너뜀(조건 미충족) · ? 결과 불명
          </p>
        </div>
        {unreadable ? (
          <p className="text-sm text-muted">정기 자동화 수를 확인할 수 없습니다.</p>
        ) : (
          <OpsFilterTable rows={model.regularAutomations} partial={partial} />
        )}
      </section>

      <section aria-labelledby="ops-secondary-heading" className="space-y-3">
        <h2 id="ops-secondary-heading" className="text-sm font-semibold text-muted">
          한 번만 실행 · 꺼진 자동화
        </h2>

        {unreadable ? (
          <p className="text-sm text-muted">일회성 작업과 꺼진 자동화 수를 확인할 수 없습니다.</p>
        ) : (
          <div className="space-y-2.5">
            <details className="border-b border-line">
              <summary className="flex min-h-11 cursor-pointer items-center justify-between text-sm font-medium text-fg-strong">
                <span>일회성 작업</span>
                <span className="font-mono text-xs text-muted tabular-nums">
                  {partial && "읽은 범위 "}
                  {model.onceAutomations.length}개
                </span>
              </summary>
              {model.onceAutomations.length === 0 ? (
                <p className="pb-3 text-xs text-muted">
                  {partial && "읽은 범위에 "}일회성 작업이 없습니다.
                </p>
              ) : (
                <ul className="divide-y divide-line border-t border-line text-sm">
                  {model.onceAutomations.map((row) => {
                    const deadlineText = row.scheduleText?.includes("늦어도")
                      ? row.scheduleText
                      : row.nextRunKst
                        ? `늦어도 ${row.nextRunKst}`
                        : (row.scheduleText ?? "일회성");
                    return (
                      <li
                        key={`${row.host}:${row.id}`}
                        className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-fg-strong break-words">{row.name}</div>
                          <div className="text-xs text-muted">
                            {row.host === "macbook" ? "MacBook" : "Mac mini"} ·{" "}
                            {sourceLabel(row.source)}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <StatusBadge result={row.effectiveResult} />
                          {row.subsequentResult && (
                            <span className="text-xs">이후 {resultMeta(row.subsequentResult).label}</span>
                          )}
                          <span className="font-mono text-xs text-muted tabular-nums">
                            {row.elapsedKst
                              ? `마감 ${row.elapsedKst.slice(0, 11)} 지남${row.lastRunKst ? "" : " · " + row.scheduleLabel}`
                              : deadlineText}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </details>

            <details className="border-b border-line">
              <summary className="flex min-h-11 cursor-pointer items-center justify-between text-sm font-medium text-fg-strong">
                <span>꺼진 자동화</span>
                <span className="font-mono text-xs text-muted tabular-nums">
                  {partial && "읽은 범위 "}
                  {model.disabledAutomations.length}개
                </span>
              </summary>
              {model.disabledAutomations.length === 0 ? (
                <p className="pb-3 text-xs text-muted">
                  {partial && "읽은 범위에 "}꺼진 자동화가 없습니다.
                </p>
              ) : (
                <ul className="divide-y divide-line border-t border-line text-sm">
                  {model.disabledAutomations.map((row) => (
                    <li
                      key={`${row.host}:${row.id}`}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-fg-strong break-words">{row.name}</div>
                        <div className="text-xs text-muted">
                          {row.host === "macbook" ? "MacBook" : "Mac mini"} ·{" "}
                          {sourceLabel(row.source)} · {row.scheduleText ?? kindLabel(row.kind)}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <StatusBadge result={row.effectiveResult} />
                        {row.subsequentResult && (
                          <span className="text-xs">이후 {resultMeta(row.subsequentResult).label}</span>
                        )}
                        {row.lastRunKst}
                      </div>
                      <span className="rounded-full border border-line bg-bg-sunken px-2.5 py-0.5 text-xs text-muted">
                        꺼짐
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </details>
          </div>
        )}
      </section>

      <section aria-labelledby="ops-settings-heading" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="ops-settings-heading" className="text-sm font-semibold text-muted">
            my-dev-settings 구성
          </h2>
          {model.settingsDiff.status === "same" ? (
            <span className="font-mono text-xs text-accent">
              두 맥 버전 같음 ({model.settingsDiff.revision})
            </span>
          ) : model.settingsDiff.status === "different" ? (
            <span className="font-mono text-xs text-danger">
              버전 차이 있음: MacBook {model.settingsDiff.macbookRevision} · Mac mini{" "}
              {model.settingsDiff.macMiniRevision}
            </span>
          ) : (
            <span className="text-xs text-muted">{model.settingsDiff.detail}</span>
          )}
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          {hostList.map((host) =>
            host.settings ? (
              <OpsSettingsGroups
                key={host.host}
                hostLabel={host.label}
                collectedAt={host.collectedAtKst}
                stale={host.isStale}
                settings={host.settings}
                exclusiveItems={model.hostExclusiveItems?.[host.host] ?? null}
              />
            ) : (
              <div
                key={host.host}
                className="rounded-2xl border border-line bg-bg-elev p-4 text-sm text-muted"
              >
                <div className="font-semibold text-fg-strong">{host.label}</div>
                <p className="mt-2 text-xs">
                  {host.status === "error"
                    ? `${host.errorMessage}`
                    : "기기 설정을 읽지 못했습니다."}
                </p>
              </div>
            ),
          )}
        </div>
      </section>
    </main>
  );
}
