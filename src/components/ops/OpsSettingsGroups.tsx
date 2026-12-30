"use client";

import { useMemo, useState } from "react";
import type { Settings, SettingsGroupId } from "@/lib/ops/contract";
import { formatKstDateTime } from "@/lib/ops/view-model";

const GROUP_LABELS: Record<SettingsGroupId, string> = {
  rules: "규칙",
  guides: "가이드",
  skills: "스킬",
  bots: "봇",
  plugins: "플러그인",
  commands: "명령",
};

export function OpsSettingsGroups({
  hostLabel,
  settings,
}: {
  hostLabel: string;
  settings: Settings;
}) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();

  const filteredGroups = useMemo(
    () =>
      settings.groups.map((g) => ({
        ...g,
        filteredItems: q
          ? g.items.filter(
              (item) =>
                item.name.toLowerCase().includes(q) ||
                (item.summary?.toLowerCase().includes(q) ?? false),
            )
          : g.items,
      })),
    [settings.groups, q],
  );

  return (
    <div className="space-y-3 rounded-2xl border border-line bg-bg-elev p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-base font-semibold text-fg-strong">{hostLabel}</h3>
        <span className="font-mono text-xs text-muted">
          {settings.revision} · {formatKstDateTime(settings.revisionAt)}
        </span>
      </div>

      <dl className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
        <div className="rounded-lg bg-bg-sunken px-2.5 py-2">
          <dt className="text-muted">뒤처짐</dt>
          <dd className="mt-0.5 font-mono text-fg-strong tabular-nums">
            {settings.behindBy === null ? "모름" : `${settings.behindBy}커밋`}
          </dd>
        </div>
        <div className="rounded-lg bg-bg-sunken px-2.5 py-2">
          <dt className="text-muted">작업트리</dt>
          <dd className={`mt-0.5 font-medium ${settings.dirty ? "text-danger" : "text-fg-strong"}`}>
            {settings.dirty ? "미커밋 변경 있음" : "깨끗함"}
          </dd>
        </div>
        <div className="rounded-lg bg-bg-sunken px-2.5 py-2">
          <dt className="text-muted">동기화</dt>
          <dd className="mt-0.5 text-fg-strong">
            {settings.lastSync ? `${settings.lastSync.result}` : "기록 없음"}
          </dd>
        </div>
        <div className="rounded-lg bg-bg-sunken px-2.5 py-2">
          <dt className="text-muted">검증</dt>
          <dd className="mt-0.5 font-mono text-fg-strong tabular-nums">
            {settings.verify
              ? `ok ${settings.verify.ok} · fail ${settings.verify.failed}`
              : "기록 없음"}
          </dd>
        </div>
      </dl>

      <div>
        <div className="text-xs font-semibold text-muted">역할</div>
        {settings.roles.length === 0 ? (
          <p className="mt-1 text-xs text-muted">등록된 역할 없음</p>
        ) : (
          <ul className="mt-1.5 flex flex-wrap gap-1.5">
            {settings.roles.map((role) => (
              <li
                key={role}
                className="rounded-full border border-line bg-bg-sunken px-2.5 py-0.5 text-xs text-fg"
              >
                {role}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <input
          type="search"
          aria-label={`${hostLabel} 설정 항목 검색`}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="스킬·규칙·봇·플러그인 찾기"
          className="min-h-11 w-full rounded-lg border border-control bg-bg px-3 text-sm text-fg placeholder:text-muted pointer-coarse:text-base"
        />
      </div>

      <div className="space-y-2">
        {filteredGroups.map((group) => (
          <details
            key={group.id}
            open={q.length > 0 && group.filteredItems.length > 0}
            className="rounded-xl border border-line bg-bg px-3 py-2"
          >
            <summary className="flex min-h-11 cursor-pointer items-center justify-between text-sm font-medium text-fg-strong">
              <span>{GROUP_LABELS[group.id]}</span>
              <span className="font-mono text-xs text-muted tabular-nums">
                {q ? `${group.filteredItems.length} / ${group.items.length}개` : `${group.items.length}개`}
              </span>
            </summary>
            {group.filteredItems.length === 0 ? (
              <p className="pb-2 text-xs text-muted">항목이 없습니다.</p>
            ) : (
              <ul className="mt-1 max-h-60 space-y-1 overflow-y-auto border-t border-line pt-2 text-xs">
                {group.filteredItems.map((item) => (
                  <li key={item.name} className="flex flex-col gap-0.5 py-0.5">
                    <span className="font-mono text-fg-strong break-all">{item.name}</span>
                    {item.summary ? <span className="text-muted">{item.summary}</span> : null}
                  </li>
                ))}
              </ul>
            )}
          </details>
        ))}
      </div>
    </div>
  );
}
