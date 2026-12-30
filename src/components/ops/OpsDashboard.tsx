import type { OpsDashboardModel } from "@/lib/ops/view-model";
import { OpsFilterTable } from "./OpsFilterTable";
import { OpsLogoutButton } from "./OpsLogoutButton";
import { OpsSettingsGroups } from "./OpsSettingsGroups";
import { kindLabel, sourceLabel, StatusBadge } from "./OpsStatusBadge";
import { OpsTimeline } from "./OpsTimeline";

export function OpsDashboard({ model }: { model: OpsDashboardModel }) {
  const hostList = [model.hosts.macbook, model.hosts["mac-mini"]];

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-4 py-6 sm:px-6">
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
                <span>실패한 자동화 {model.failedAutomations.length}건</span>
              </div>
              <ul className="divide-y divide-line rounded-xl border border-danger/40 bg-bg">
                {model.failedAutomations.map((item) => (
                  <li
                    key={`${item.host}:${item.id}`}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-sm"
                  >
                    <div className="min-w-0">
                      <span className="font-medium text-fg-strong break-words">{item.name}</span>
                      <span className="ml-2 text-xs text-muted">
                        {item.host === "macbook" ? "MacBook" : "Mac mini"} · {sourceLabel(item.source)}
                      </span>
                    </div>
                    <span className="font-mono text-xs text-muted tabular-nums">
                      {item.lastRunKst ?? "기록 없음"}
                    </span>
                  </li>
                ))}
              </ul>
              {model.failureSummary.unverifiedReasons.length > 0 ? (
                <p className="text-xs text-muted">
                  확인하지 못한 범위: {model.failureSummary.unverifiedReasons.join(" · ")}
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
                확인하지 못한 범위: {model.failureSummary.unverifiedReasons.join(" · ")}
              </p>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-sm font-medium text-accent">
              <span aria-hidden>●</span>
              <span>실패한 자동화 없음</span>
            </div>
          )}

          <div className="mt-4 grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
            {hostList.map((host) => (
              <div
                key={host.host}
                className="flex flex-col gap-1 rounded-xl border border-line bg-bg px-3.5 py-3 text-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-fg-strong">{host.label}</span>
                  {host.status === "error" ? (
                    <span className="rounded-full border border-danger/60 px-2.5 py-0.5 text-xs font-medium text-danger">
                      ✕ 저장소 읽기 실패
                    </span>
                  ) : host.status === "missing" ? (
                    <span className="rounded-full border border-line px-2.5 py-0.5 text-xs font-medium text-muted">
                      ? 데이터 없음
                    </span>
                  ) : host.isStale ? (
                    <span className="rounded-full border border-danger/60 px-2.5 py-0.5 text-xs font-medium text-danger">
                      ! 오래된 데이터 (3시간 초과)
                    </span>
                  ) : (
                    <span className="rounded-full border border-accent/40 bg-accent-soft px-2.5 py-0.5 text-xs font-medium text-accent">
                      ● 최신 ({host.relativeAge})
                    </span>
                  )}
                </div>

                {host.status === "ok" ? (
                  <div className="space-y-1 text-xs text-muted">
                    <div className="font-mono tabular-nums">
                      마지막 갱신: {host.collectedAtKst} · 자동화 {host.automationCount}개
                    </div>
                    {host.unreadSources.length > 0 ? (
                      <div className="font-medium text-fg">
                        일부 출처 못 읽음: {host.unreadSources.map(sourceLabel).join(", ")}
                      </div>
                    ) : null}
                  </div>
                ) : host.status === "error" ? (
                  <p className="text-xs text-danger">{host.errorMessage}</p>
                ) : (
                  <p className="text-xs text-muted">
                    이 기기에서 아직 수집 데이터가 올라오지 않아 못 읽었습니다.
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      <OpsTimeline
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
            ◐ 시작만 확인(결과 없음) · ⊘ 건너뜀(조건 미충족) · ? 결과 불명 · — 기록 없음
          </p>
        </div>
        <OpsFilterTable rows={model.regularAutomations} />
      </section>

      <section aria-labelledby="ops-secondary-heading" className="space-y-3">
        <h2 id="ops-secondary-heading" className="text-sm font-semibold text-muted">
          한 번만 실행 · 꺼진 자동화
        </h2>

        <div className="space-y-2.5">
          <details className="rounded-2xl border border-line bg-bg-elev px-4 py-2">
            <summary className="flex min-h-11 cursor-pointer items-center justify-between text-sm font-medium text-fg-strong">
              <span>한 번만 도는 대기</span>
              <span className="font-mono text-xs text-muted tabular-nums">
                {model.onceAutomations.length}개
              </span>
            </summary>
            {model.onceAutomations.length === 0 ? (
              <p className="pb-3 text-xs text-muted">대기 중인 일회성 작업이 없습니다.</p>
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
                          {row.host === "macbook" ? "MacBook" : "Mac mini"} · {sourceLabel(row.source)}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge result={row.effectiveResult} />
                        <span className="font-mono text-xs text-muted tabular-nums">
                          {deadlineText}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </details>

          <details className="rounded-2xl border border-line bg-bg-elev px-4 py-2">
            <summary className="flex min-h-11 cursor-pointer items-center justify-between text-sm font-medium text-fg-strong">
              <span>꺼진 자동화</span>
              <span className="font-mono text-xs text-muted tabular-nums">
                {model.disabledAutomations.length}개
              </span>
            </summary>
            {model.disabledAutomations.length === 0 ? (
              <p className="pb-3 text-xs text-muted">꺼진 자동화가 없습니다.</p>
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
                        {row.host === "macbook" ? "MacBook" : "Mac mini"} · {sourceLabel(row.source)} ·{" "}
                        {row.scheduleText ?? kindLabel(row.kind)}
                      </div>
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
                    ? `설정을 읽지 못했습니다: ${host.errorMessage}`
                    : "수집된 설정 데이터가 없습니다."}
                </p>
              </div>
            ),
          )}
        </div>
      </section>
    </main>
  );
}
