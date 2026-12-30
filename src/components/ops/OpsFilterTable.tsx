"use client";

import { useMemo, useState } from "react";
import type { HostId, SourceId } from "@/lib/ops/contract";
import type { AutomationTableRow } from "@/lib/ops/view-model";
import { kindLabel, resultMeta, sourceLabel, StatusBadge } from "./OpsStatusBadge";

type StatusFilter =
  "skipped" | "all" | "failed" | "attention" | "no-record" | "running" | "success";

function scheduledTime(row: AutomationTableRow, compact = false) {
  if (row.kind === "always-on") return "상시";
  if (row.elapsedKst) return `${row.elapsedKst.slice(0, 11)} 지남 · ${row.scheduleLabel}`;
  if (!row.nextRunKst) return "미정";
  return `다음 실행 ${compact ? row.nextRunKst.slice(0, 11) : row.nextRunKst}`;
}

export function OpsFilterTable({
  rows,
  partial,
}: {
  rows: AutomationTableRow[];
  partial: boolean;
}) {
  const [hostFilter, setHostFilter] = useState<"all" | HostId>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sourceFilter, setSourceFilter] = useState<"all" | SourceId>("all");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (hostFilter !== "all" && row.host !== hostFilter) return false;
      if (sourceFilter !== "all" && row.source !== sourceFilter) return false;
      const res = row.subsequentResult ?? row.effectiveResult;
      if (statusFilter === "skipped" && res !== "skipped") return false;
      if (statusFilter === "failed" && row.effectiveResult !== "failed") return false;
      if (statusFilter === "running" && res !== "running") return false;
      if (statusFilter === "success" && res !== "success") return false;
      if (statusFilter === "no-record" && res !== null) return false;
      if (statusFilter === "attention" && res !== "started" && res !== "unknown") {
        return false;
      }
      if (q) {
        const hay = `${row.name} ${row.owner ?? ""} ${row.scheduleText ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rows, hostFilter, statusFilter, sourceFilter, query]);

  const [expanded, setExpanded] = useState(false);
  const filtering =
    hostFilter !== "all" ||
    sourceFilter !== "all" ||
    statusFilter !== "all" ||
    Boolean(query.trim());
  const priority = filtered.filter(
    (r) =>
      r.subsequentResult ||
      (r.effectiveResult && !["skipped", "success"].includes(r.effectiveResult)),
  );
  const visible = filtering || expanded || !priority.length ? filtered : priority;
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-row sm:flex-wrap sm:items-center">
        <div className="col-span-2 flex flex-wrap gap-1.5" role="group" aria-label="기기 거르기">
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
              className={`min-h-11 rounded-full border px-2 text-xs font-medium transition ${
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
          className="min-h-11 min-w-0 rounded-lg border border-control bg-bg-elev px-3 text-sm text-fg pointer-coarse:text-base"
        >
          <option value="all">모든 상태</option>
          <option value="failed">실패만</option>
          <option value="attention">결과 확인 필요</option>
          <option value="skipped">건너뜀</option>
          <option value="no-record">기록 없음</option>
          <option value="running">실행 중</option>
          <option value="success">성공</option>
        </select>

        <select
          aria-label="출처 거르기"
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value as "all" | SourceId)}
          className="min-h-11 min-w-0 rounded-lg border border-control bg-bg-elev px-3 text-sm text-fg pointer-coarse:text-base"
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
          className="col-span-2 min-h-11 min-w-0 flex-1 rounded-lg border border-control bg-bg-elev px-3 text-sm text-fg placeholder:text-muted pointer-coarse:text-base sm:max-w-xs"
        />
      </div>

      <p role="status" className="text-xs text-muted">
        {partial && "읽은 범위에서 "}표시 {visible.length}개 / {partial ? "확인" : "전체"}{" "}
        {rows.length}개 (실패 · 실행 중 · 결과 확인 필요 · 다음 실행 가까운 순)
      </p>

      {visible.length === 0 ? (
        <p className="rounded-xl border border-line bg-bg-elev px-4 py-6 text-center text-sm text-muted">
          {partial && "읽은 범위에서 "}
          {rows.length === 0 ? "정기 자동화가 없습니다." : "조건에 맞는 자동화가 없습니다."}
        </p>
      ) : (
        <>
          <div className="hidden overflow-x-auto rounded-2xl border border-line bg-bg-elev md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs text-muted">
                  <th scope="col" className="px-4 py-3 font-semibold">
                    기기
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    이름 · 출처
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    일정
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    마지막 결과 · 시각
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    실행 예정 시각
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {visible.map((row) => (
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
                          {row.lastRunKst}
                          {row.subsequentResult && (
                            <span className="block">
                              이후 {resultMeta(row.subsequentResult).label}
                            </span>
                          )}
                          {row.latestSkipped && (
                            <small className="block text-xs">이후 건너뜀</small>
                          )}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-muted tabular-nums whitespace-nowrap">
                      {scheduledTime(row)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="divide-y divide-line md:hidden">
            {visible.map((row) => (
              <li key={row.host + row.id} className="py-1.5 text-xs tabular-nums text-muted">
                <div className="flex items-start justify-between gap-1">
                  <span className="min-w-0 break-all text-fg">{row.name}</span>
                  <span className="shrink-0">
                    {row.lastRunKst?.slice(0, 11)} <StatusBadge result={row.effectiveResult} />
                  </span>
                </div>
                <div className="break-words">
                  {row.host === "macbook" ? "MacBook" : "Mac mini"} ·{" "}
                  {row.owner && `${row.owner} · `}
                  {row.scheduleText ?? kindLabel(row.kind)} · {scheduledTime(row, true)}{" "}
                  {row.subsequentResult && `· 이후 ${resultMeta(row.subsequentResult).label}`}
                  {row.latestSkipped && "· 이후 건너뜀"}
                </div>
              </li>
            ))}
          </ul>
          {!filtering && priority.length > 0 && filtered.length > priority.length && (
            <button
              type="button"
              aria-expanded={expanded}
              className="min-h-11 w-full cursor-pointer rounded-lg border border-control text-sm text-accent"
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? "접기" : `나머지 ${filtered.length - priority.length}개 보기`}
            </button>
          )}
        </>
      )}
    </div>
  );
}
