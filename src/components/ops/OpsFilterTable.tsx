"use client";

import { useMemo, useState } from "react";
import type { HostId, SourceId } from "@/lib/ops/contract";
import type { AutomationTableRow } from "@/lib/ops/view-model";
import { kindLabel, sourceLabel, StatusBadge } from "./OpsStatusBadge";

type StatusFilter = "all" | "failed" | "attention" | "no-record" | "running" | "success";

export function OpsFilterTable({ rows }: { rows: AutomationTableRow[] }) {
  const [hostFilter, setHostFilter] = useState<"all" | HostId>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sourceFilter, setSourceFilter] = useState<"all" | SourceId>("all");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (hostFilter !== "all" && row.host !== hostFilter) return false;
      if (sourceFilter !== "all" && row.source !== sourceFilter) return false;
      const res = row.effectiveResult;
      if (statusFilter === "failed" && res !== "failed") return false;
      if (statusFilter === "running" && res !== "running") return false;
      if (statusFilter === "success" && res !== "success") return false;
      if (statusFilter === "no-record" && res !== null) return false;
      if (
        statusFilter === "attention" &&
        res !== "started" &&
        res !== "skipped" &&
        res !== "unknown"
      ) {
        return false;
      }
      if (q) {
        const hay = `${row.name} ${row.owner ?? ""} ${row.scheduleText ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rows, hostFilter, statusFilter, sourceFilter, query]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="기기 거르기">
          {(
            [
              ["all", "전체 기기"],
              ["macbook", "MacBook"],
              ["mac-mini", "Mac mini"],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setHostFilter(val)}
              aria-pressed={hostFilter === val}
              className={`min-h-11 rounded-full border px-3.5 text-xs font-medium transition ${
                hostFilter === val
                  ? "border-accent bg-accent-soft text-accent"
                  : "border-control bg-bg-elev text-fg hover:border-accent"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <select
          aria-label="결과 상태 거르기"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
          className="min-h-11 rounded-lg border border-control bg-bg-elev px-3 text-sm text-fg pointer-coarse:text-base"
        >
          <option value="all">모든 상태</option>
          <option value="failed">실패만</option>
          <option value="attention">주의 (시작만 확인·건너뜀·결과 불명)</option>
          <option value="no-record">기록 없음</option>
          <option value="running">실행 중</option>
          <option value="success">성공</option>
        </select>

        <select
          aria-label="출처 거르기"
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value as "all" | SourceId)}
          className="min-h-11 rounded-lg border border-control bg-bg-elev px-3 text-sm text-fg pointer-coarse:text-base"
        >
          <option value="all">모든 출처</option>
          <option value="orca">Orca</option>
          <option value="launchd">launchd</option>
          <option value="github-actions">GitHub Actions</option>
          <option value="claude-scheduled">Claude 예약</option>
        </select>

        <input
          type="search"
          aria-label="자동화 이름 검색"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="이름·담당·일정 검색"
          className="min-h-11 min-w-0 flex-1 rounded-lg border border-control bg-bg-elev px-3 text-sm text-fg placeholder:text-muted pointer-coarse:text-base sm:max-w-xs"
        />
      </div>

      <p className="text-xs text-muted">
        표시 {filtered.length}개 / 전체 {rows.length}개 (실패 · 실행 중 · 주의 · 다음 실행 가까운 순)
      </p>

      {filtered.length === 0 ? (
        <p className="rounded-xl border border-line bg-bg-elev px-4 py-6 text-center text-sm text-muted">
          조건에 맞는 정기 자동화가 없습니다.
        </p>
      ) : (
        <>
          <div className="hidden overflow-x-auto rounded-2xl border border-line bg-bg-elev md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs text-muted">
                  <th className="px-4 py-3 font-semibold">기기</th>
                  <th className="px-4 py-3 font-semibold">이름 · 출처</th>
                  <th className="px-4 py-3 font-semibold">일정</th>
                  <th className="px-4 py-3 font-semibold">마지막 결과 · 시각</th>
                  <th className="px-4 py-3 font-semibold">다음 실행</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((row) => (
                  <tr key={`${row.host}:${row.id}`} className="align-top hover:bg-bg-sunken/50">
                    <td className="px-4 py-3 whitespace-nowrap text-xs font-medium text-muted">
                      {row.host === "macbook" ? "MacBook" : "Mac mini"}
                    </td>
                    <td className="min-w-0 px-4 py-3">
                      <div className="font-medium text-fg-strong break-words">{row.name}</div>
                      <div className="mt-0.5 text-xs text-muted">
                        {sourceLabel(row.source)}
                        {row.owner ? ` · ${row.owner}` : ""}
                        {row.kind !== "recurring" ? ` · ${kindLabel(row.kind)}` : ""}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-fg whitespace-nowrap">
                      {row.scheduleText ?? kindLabel(row.kind)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge result={row.effectiveResult} />
                        <span className="font-mono text-xs text-muted tabular-nums">
                          {row.lastRunKst ?? "기록 없음"}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-muted tabular-nums whitespace-nowrap">
                      {row.nextRunKst ?? "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="space-y-2.5 md:hidden">
            {filtered.map((row) => (
              <li
                key={`${row.host}:${row.id}`}
                className="rounded-xl border border-line bg-bg-elev p-3.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs text-muted">
                      {row.host === "macbook" ? "MacBook" : "Mac mini"} · {sourceLabel(row.source)}
                    </div>
                    <div className="mt-0.5 font-medium text-fg-strong break-words">{row.name}</div>
                  </div>
                  <StatusBadge result={row.effectiveResult} />
                </div>
                <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                  <div>
                    <dt className="text-muted">일정</dt>
                    <dd className="text-fg">{row.scheduleText ?? kindLabel(row.kind)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">마지막 시각</dt>
                    <dd className="font-mono text-fg tabular-nums">{row.lastRunKst ?? "기록 없음"}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">다음 실행</dt>
                    <dd className="font-mono text-fg tabular-nums">{row.nextRunKst ?? "-"}</dd>
                  </div>
                  {row.owner ? (
                    <div>
                      <dt className="text-muted">담당</dt>
                      <dd className="text-fg break-words">{row.owner}</dd>
                    </div>
                  ) : null}
                </dl>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
