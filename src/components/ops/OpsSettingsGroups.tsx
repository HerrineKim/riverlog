"use client";

import { useMemo, useState } from "react";
import type { Settings, SettingsGroupId } from "@/lib/ops/contract";
import { formatKstDateTime, type HostExclusiveItems } from "@/lib/ops/view-model";
import { syncResultMeta } from "./OpsStatusBadge";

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
  collectedAt,
  stale,
  settings,
  exclusiveItems,
}: {
  hostLabel: string;
  collectedAt: string | null;
  stale: boolean;
  settings: Settings;
  exclusiveItems: HostExclusiveItems | null;
}) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();

  const exclusiveSkills = useMemo(
    () => new Set(exclusiveItems?.skills ?? []),
    [exclusiveItems?.skills],
  );
  const exclusivePlugins = useMemo(
    () => new Set(exclusiveItems?.plugins ?? []),
    [exclusiveItems?.plugins],
  );

  const filteredGroups = useMemo(
    () =>
      settings.groups.map((g) => ({
        ...g,
        filteredItems: g.items
          .map((item, index) => ({ ...item, index }))
          .filter(
            (item) =>
              !q ||
              item.name.toLowerCase().includes(q) ||
              (item.summary?.toLowerCase().includes(q) ?? false),
          ),
      })),
    [settings.groups, q],
  );

  const syncMeta = settings.lastSync ? syncResultMeta(settings.lastSync.result) : null;

  return (
    <div className="space-y-2 border-t border-line py-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-base font-semibold text-fg-strong">
          {hostLabel}{" "}
          <span className="text-xs font-normal text-muted">
            {stale && "오래됨 · "}수집 {collectedAt}
          </span>
        </h3>
        <span className="font-mono text-xs text-muted">
          {settings.revision} · {formatKstDateTime(settings.revisionAt)}
        </span>
      </div>

      <dl className="grid grid-cols-2 gap-1 text-xs sm:grid-cols-4">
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
          <dd className="mt-0.5">
            {syncMeta && settings.lastSync ? (
              <div className="space-y-0.5">
                <div className={`font-medium ${syncMeta.className}`}>
                  <span aria-hidden>{syncMeta.symbol} </span>
                  {syncMeta.label}
                </div>
                <div className="font-mono text-xs text-muted tabular-nums">
                  {formatKstDateTime(settings.lastSync.at)}
                </div>
              </div>
            ) : (
              <span className="text-muted">기록 없음</span>
            )}
          </dd>
        </div>
        <div className="rounded-lg bg-bg-sunken px-2.5 py-2">
          <dt className="text-muted">검증</dt>
          <dd className="mt-0.5">
            {settings.verify ? (
              <div className="space-y-0.5">
                <div className="font-mono text-fg-strong tabular-nums">
                  정상 {settings.verify.ok} · 확인 {settings.verify.attention} ·{" "}
                  <span
                    className={settings.verify.failed > 0 ? "font-semibold text-danger" : undefined}
                  >
                    실패 {settings.verify.failed}
                  </span>{" "}
                  · 불명 {settings.verify.unknown}
                </div>
                <div className="font-mono text-xs text-muted tabular-nums">
                  {formatKstDateTime(settings.verify.at)}
                </div>
              </div>
            ) : (
              <span className="text-muted">기록 없음</span>
            )}
          </dd>
        </div>
      </dl>

      <div>
        <div className="text-xs font-semibold text-muted">역할</div>
        {settings.roles.length === 0 ? (
          <p className="mt-1 text-xs text-muted">등록된 역할 없음</p>
        ) : (
          <ul className="mt-1.5 flex flex-wrap gap-1.5">
            {settings.roles.map((role, index) => (
              <li
                key={index}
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

      <div className="grid grid-cols-2 gap-x-4">
        {filteredGroups.map((group) => {
          const hiddenCount = group.items.filter((item) => item.name === "[숨김]").length;
          const exclusiveSet =
            group.id === "skills"
              ? exclusiveSkills
              : group.id === "plugins"
                ? exclusivePlugins
                : null;
          const exclusiveCount = exclusiveSet ? exclusiveSet.size : 0;

          return (
            <details
              key={group.id}
              open={q.length > 0 && group.filteredItems.length > 0}
              className="min-w-0 border-b border-line open:col-span-2"
            >
              <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 text-sm font-medium text-fg-strong">
                <span>
                  {GROUP_LABELS[group.id]}
                  {hiddenCount > 0 && (
                    <span className="block text-xs text-muted">이름 숨김 {hiddenCount}개</span>
                  )}
                  {exclusiveCount > 0 ? (
                    <span className="block text-xs font-normal text-accent">
                      이 기기에만 {exclusiveCount}개
                    </span>
                  ) : null}
                </span>
                <span className="font-mono text-xs text-muted tabular-nums">
                  {q
                    ? `${group.filteredItems.length} / ${group.items.length}개`
                    : `${group.items.length}개`}
                </span>
              </summary>
              {group.filteredItems.length === 0 ? (
                <p className="pb-2 text-xs text-muted">항목이 없습니다.</p>
              ) : (
                <ul className="mt-1 max-h-60 space-y-1 overflow-y-auto border-t border-line pt-2 text-xs">
                  {group.filteredItems.map((item) => {
                    const isExclusive = exclusiveSet?.has(item.name) ?? false;
                    return (
                      <li key={item.index} className="flex flex-col gap-0.5 py-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-fg-strong break-all">{item.name}</span>
                          {isExclusive ? (
                            <span className="rounded-full border border-accent/40 bg-accent-soft px-1.5 py-0.2 text-xs text-accent">
                              {hostLabel}에만 있음
                            </span>
                          ) : null}
                        </div>
                        {item.summary ? <span className="text-muted">{item.summary}</span> : null}
                      </li>
                    );
                  })}
                </ul>
              )}
            </details>
          );
        })}
      </div>
    </div>
  );
}
