import type { Automation, AutomationKind, HostId, RunResult, Settings, SourceId } from "./contract";
import type { ReadHostResult } from "./store";

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const STALE_THRESHOLD_MS = 3 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export type HostView = {
  host: HostId;
  label: string;
  status: "ok" | "missing" | "error";
  errorMessage: string | null;
  collectedAtKst: string | null;
  relativeAge: string | null;
  isStale: boolean;
  unreadSources: SourceId[];
  settings: Settings | null;
  automationCount: number;
  failedCount: number;
};

export type AutomationTableRow = {
  id: string;
  host: HostId;
  name: string;
  source: SourceId;
  owner: string | null;
  kind: AutomationKind;
  scheduleText: string | null;
  effectiveResult: RunResult | null;
  subsequentResult: RunResult | null;
  latestSkipped: boolean;
  lastRunKst: string | null;
  scheduleLabel: string;
  elapsedKst: string | null;
  nextRunKst: string | null;
  nextRunAtMs: number | null;
};

export type FrequentJob = {
  id: string;
  name: string;
  scheduleText: string | null;
  results: RunResult[];
  lastRunKst: string | null;
  firstRunKst: string | null;
};

export type TimelineEvent = {
  kind: "run" | "upcoming";
  automationId: string;
  automationName: string;
  owner: string | null;
  scheduleLabel: string | null;
  source: SourceId;
  result: RunResult | null;
  atKst: string;
  positionPct: number;
};

export type DiscreteTimelineSlot = {
  slotIndex: number;
  startKst: string;
  endKst: string;
  hasUpcoming: boolean;
  events: TimelineEvent[];
};

export type HostTimelineLane = {
  host: HostId;
  label: string;
  hostStatus: "ok" | "missing" | "error";
  errorMessage: string | null;
  isStale: boolean;
  collectedAtKst: string | null;
  unknownAfterPct: number | null;
  frequent: FrequentJob[];
  discreteSlots: DiscreteTimelineSlot[];
  discreteRunCount: number;
  skippedCount: number;
  upcomingCount: number;
};

export type TimelineTick = {
  labelKst: string;
  positionPct: number;
};

export type SettingsDiff =
  | { status: "same"; revision: string }
  | { status: "different"; macbookRevision: string; macMiniRevision: string }
  | { status: "incomplete"; detail: string };

export type HostExclusiveItems = {
  skills: string[];
  plugins: string[];
};

export type FailureSummary = {
  kind: "ok" | "partial-ok" | "failed" | "unreadable";
  unverifiedReasons: string[];
};

export type OpsDashboardModel = {
  generatedAtKst: string;
  hosts: Record<HostId, HostView>;
  failureSummary: FailureSummary;
  failedAutomations: AutomationTableRow[];
  attentionAutomations: AutomationTableRow[];
  regularAutomations: AutomationTableRow[];
  onceAutomations: AutomationTableRow[];
  disabledAutomations: AutomationTableRow[];
  timeline: {
    rangeLabelKst: string;
    nowKst: string;
    nowPct: number;
    ticks: TimelineTick[];
    lanes: Record<HostId, HostTimelineLane>;
  };
  settingsDiff: SettingsDiff;
  hostExclusiveItems: Record<HostId, HostExclusiveItems> | null;
};

function toKstDate(isoOrMs: string | number): Date | null {
  const ms = typeof isoOrMs === "number" ? isoOrMs : Date.parse(isoOrMs);
  if (!Number.isFinite(ms)) return null;
  return new Date(ms + KST_OFFSET_MS);
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function formatKstHour(isoOrMs: string | number): string {
  const d = toKstDate(isoOrMs);
  if (!d) return "-";
  return `${pad2(d.getUTCHours())}:00`;
}

export function formatKstTime(isoOrMs: string | number): string {
  const d = toKstDate(isoOrMs);
  if (!d) return "-";
  return `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`;
}

export function formatKstDateTime(isoOrMs: string | number): string {
  const d = toKstDate(isoOrMs);
  if (!d) return "-";
  const mm = pad2(d.getUTCMonth() + 1);
  const dd = pad2(d.getUTCDate());
  const hh = pad2(d.getUTCHours());
  const min = pad2(d.getUTCMinutes());
  return `${mm}.${dd} ${hh}:${min} KST`;
}

export function formatRelativeAge(fromIso: string, nowMs: number): string {
  const ms = Date.parse(fromIso);
  if (!Number.isFinite(ms)) return "-";
  const diffMin = Math.max(0, Math.floor((nowMs - ms) / 60_000));
  if (diffMin < 1) return "방금 전";
  if (diffMin < 60) return `${diffMin}분 전`;
  const diffHours = Math.floor(diffMin / 60);
  const remMin = diffMin % 60;
  if (diffHours < 24) return remMin > 0 ? `${diffHours}시간 ${remMin}분 전` : `${diffHours}시간 전`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}일 전`;
}

function hostLabel(host: HostId): string {
  return host === "macbook" ? "MacBook" : "Mac mini";
}

function sourceLabelKo(source: SourceId): string {
  switch (source) {
    case "orca":
      return "Orca";
    case "launchd":
      return "launchd";
    case "github-actions":
      return "GitHub Actions";
    case "claude-scheduled":
      return "Claude 예약";
  }
}

function history(a: Automation) {
  const last = a.lastRun;
  const runs = last
    ? [last, ...a.recentRuns.filter((r) => Date.parse(r.startedAt) !== Date.parse(last.startedAt))]
    : [...a.recentRuns];
  return runs.sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt));
}

function effectiveRun(runs: Automation["recentRuns"]) {
  return (
    runs.find((r) => r.result === "success" || r.result === "failed") ??
    runs.find((r) => r.result !== "skipped") ??
    runs[0]
  );
}

export function effectiveResult(a: Automation) {
  return effectiveRun(history(a))?.result ?? null;
}

export function isAttentionResult(result: RunResult | null) {
  return result === "started" || result === "unknown";
}

function rowSortRank(result: RunResult | null): number {
  switch (result) {
    case "failed":
      return 0;
    case "running":
      return 1;
    case "started":
    case "unknown":
      return 2;
    case "skipped":
    case "success":
    case null:
      return 3;
  }
}

function compareRows(a: AutomationTableRow, b: AutomationTableRow): number {
  const rankDiff = rowSortRank(a.effectiveResult) - rowSortRank(b.effectiveResult);
  if (rankDiff !== 0) return rankDiff;
  const aNext = a.nextRunAtMs ?? Number.POSITIVE_INFINITY;
  const bNext = b.nextRunAtMs ?? Number.POSITIVE_INFINITY;
  if (aNext !== bNext) return aNext - bNext;
  return a.name.localeCompare(b.name, "ko");
}

function timeToPct(ms: number, windowStartMs: number, spanMs: number): number {
  return Math.min(100, Math.max(0, ((ms - windowStartMs) / spanMs) * 100));
}

function scheduleLabel(ms: number, collectedMs: number, nowMs: number) {
  if (ms < collectedMs) return "실행 여부 불명";
  return ms <= nowMs ? "수집 뒤 예정" : "다음 실행";
}

function buildHostLane(
  host: HostId,
  hostView: HostView,
  automations: Automation[],
  collectedAtIso: string | null,
  windowStartMs: number,
  nowMs: number,
): HostTimelineLane {
  const collectedMs = collectedAtIso ? Date.parse(collectedAtIso) : Number.NaN;
  const unknownAfterPct =
    hostView.status === "ok" && collectedMs < nowMs
      ? timeToPct(collectedMs, windowStartMs, DAY_MS)
      : null;

  const frequent: FrequentJob[] = [];
  const discreteSlots: DiscreteTimelineSlot[] = Array.from({ length: 24 }, (_, slotIndex) => ({
    slotIndex,
    startKst: formatKstHour(windowStartMs + slotIndex * HOUR_MS),
    endKst: formatKstHour(windowStartMs + (slotIndex + 1) * HOUR_MS),
    hasUpcoming: false,
    events: [],
  }));
  let discreteRunCount = 0;
  let skippedCount = 0;
  let upcomingCount = 0;
  for (const a of automations) {
    if (!a.enabled) continue;
    const runs = history(a);
    if (a.everyMinutes !== null) {
      const recent = runs.slice(0, 14);
      const newest = recent[0],
        oldest = recent.at(-1);
      frequent.push({
        id: a.id,
        name: a.name,
        scheduleText: a.scheduleText,
        results: recent.map((r) => r.result).reverse(),
        lastRunKst: newest ? formatKstDateTime(newest.startedAt) : null,
        firstRunKst: oldest ? formatKstDateTime(oldest.startedAt) : null,
      });
      continue;
    }
    function append(iso: string, result: RunResult | null) {
      const ms = Date.parse(iso);
      const slot = discreteSlots[Math.floor((ms - windowStartMs) / HOUR_MS)];
      if (!slot) return;
      if (result === null) {
        slot.hasUpcoming = true;
        upcomingCount++;
      } else if (result === "skipped") skippedCount++;
      else discreteRunCount++;
      slot.events.push({
        kind: result === null ? "upcoming" : "run",
        automationId: a.id,
        automationName: a.name,
        owner: a.owner,
        scheduleLabel: result === null ? scheduleLabel(ms, collectedMs, nowMs) : null,
        source: a.source,
        result,
        atKst: formatKstDateTime(ms),
        positionPct: timeToPct(ms, windowStartMs, DAY_MS),
      });
    }
    for (const run of runs) append(run.startedAt, run.result);
    if (a.kind !== "once") {
      const upcoming = a.upcoming.length ? a.upcoming : a.nextRunAt ? [a.nextRunAt] : [];
      for (const iso of upcoming) append(iso, null);
    }
  }
  return {
    host,
    label: hostLabel(host),
    hostStatus: hostView.status,
    errorMessage: hostView.errorMessage,
    isStale: hostView.isStale,
    collectedAtKst: hostView.collectedAtKst,
    unknownAfterPct,
    frequent,
    discreteSlots,
    discreteRunCount,
    skippedCount,
    upcomingCount,
  };
}

function buildHostView(host: HostId, readResult: ReadHostResult, nowMs: number): HostView {
  if (readResult.status === "missing") {
    return {
      host,
      label: hostLabel(host),
      status: "missing",
      errorMessage: null,
      collectedAtKst: null,
      relativeAge: null,
      isStale: false,
      unreadSources: [],
      settings: null,
      automationCount: 0,
      failedCount: 0,
    };
  }
  if (readResult.status === "error" || readResult.status === "invalid") {
    return {
      host,
      label: hostLabel(host),
      status: "error",
      errorMessage: "저장소에서 기기 데이터를 읽지 못했습니다.",
      collectedAtKst: null,
      relativeAge: null,
      isStale: false,
      unreadSources: [],
      settings: null,
      automationCount: 0,
      failedCount: 0,
    };
  }

  const snap = readResult.record.snapshot;
  const collectedMs = Date.parse(snap.collectedAt);
  const isStale = Number.isFinite(collectedMs)
    ? nowMs - Math.min(collectedMs, Date.parse(readResult.record.storedAt)) > STALE_THRESHOLD_MS
    : true;
  const unreadSources = snap.sources.filter((s) => !s.ok).map((s) => s.id);
  const failedCount = snap.automations.filter(
    (a) => a.enabled && effectiveResult(a) === "failed",
  ).length;

  return {
    host,
    label: hostLabel(host),
    status: "ok",
    errorMessage: null,
    collectedAtKst: formatKstDateTime(snap.collectedAt),
    relativeAge: formatRelativeAge(
      collectedMs <= Date.parse(readResult.record.storedAt)
        ? snap.collectedAt
        : readResult.record.storedAt,
      nowMs,
    ),
    isStale,
    unreadSources,
    settings: snap.settings,
    automationCount: snap.automations.length,
    failedCount,
  };
}

function toAutomationRow(
  host: HostId,
  a: Automation,
  collectedAt: string,
  nowMs: number,
): AutomationTableRow {
  const runs = history(a);
  const run = effectiveRun(runs);
  const lastRunIso = run?.startedAt;
  const nextMs = a.nextRunAt ? Date.parse(a.nextRunAt) : Number.NaN;
  return {
    id: a.id,
    host,
    name: a.name,
    source: a.source,
    owner: a.owner,
    kind: a.kind,
    scheduleText: a.scheduleText,
    effectiveResult: run?.result ?? null,
    subsequentResult:
      runs.find(
        (r) =>
          r !== run &&
          r.result !== "skipped" &&
          run &&
          Date.parse(r.startedAt) > Date.parse(run.startedAt),
      )?.result ?? null,
    latestSkipped: runs[0]?.result === "skipped" && run !== runs[0],
    lastRunKst: lastRunIso ? formatKstDateTime(lastRunIso) : null,
    scheduleLabel: scheduleLabel(nextMs, Date.parse(collectedAt), nowMs),
    elapsedKst: nextMs <= nowMs ? formatKstDateTime(nextMs) : null,
    nextRunKst: nextMs > nowMs ? formatKstDateTime(nextMs) : null,
    nextRunAtMs: nextMs > nowMs ? nextMs : null,
  };
}

function collectExclusiveNames(
  aSettings: Settings,
  bSettings: Settings,
  groupId: "skills" | "plugins",
): string[] {
  const aItems = aSettings.groups.find((g) => g.id === groupId)?.items ?? [];
  const bSet = new Set(
    (bSettings.groups.find((g) => g.id === groupId)?.items ?? []).map((i) => i.name),
  );
  return aItems
    .filter((item) => item.name !== "[숨김]" && !bSet.has(item.name))
    .map((item) => item.name);
}

export function buildOpsDashboardModel(
  macbookResult: ReadHostResult,
  macMiniResult: ReadHostResult,
  nowMs = Date.now(),
): OpsDashboardModel {
  const hosts: Record<HostId, HostView> = {
    macbook: buildHostView("macbook", macbookResult, nowMs),
    "mac-mini": buildHostView("mac-mini", macMiniResult, nowMs),
  };

  const allRows: AutomationTableRow[] = [];
  if (macbookResult.status === "ok") {
    for (const a of macbookResult.record.snapshot.automations) {
      allRows.push(toAutomationRow("macbook", a, macbookResult.record.snapshot.collectedAt, nowMs));
    }
  }
  if (macMiniResult.status === "ok") {
    for (const a of macMiniResult.record.snapshot.automations) {
      allRows.push(
        toAutomationRow("mac-mini", a, macMiniResult.record.snapshot.collectedAt, nowMs),
      );
    }
  }

  const regularAutomations = allRows
    .filter((a) => {
      const snap = a.host === "macbook" ? macbookResult : macMiniResult;
      const raw =
        snap.status === "ok"
          ? snap.record.snapshot.automations.find((x) => x.id === a.id)
          : undefined;
      return Boolean(raw?.enabled) && a.kind !== "once";
    })
    .sort(compareRows);

  const onceAutomations = allRows
    .filter((a) => {
      const snap = a.host === "macbook" ? macbookResult : macMiniResult;
      const raw =
        snap.status === "ok"
          ? snap.record.snapshot.automations.find((x) => x.id === a.id)
          : undefined;
      return Boolean(raw?.enabled) && a.kind === "once";
    })
    .sort(compareRows);

  const disabledAutomations = allRows.filter((a) => {
    const snap = a.host === "macbook" ? macbookResult : macMiniResult;
    const raw =
      snap.status === "ok"
        ? snap.record.snapshot.automations.find((x) => x.id === a.id)
        : undefined;
    return raw ? !raw.enabled : false;
  });

  const failedAutomations = allRows
    .filter((a) => {
      const snap = a.host === "macbook" ? macbookResult : macMiniResult;
      const raw =
        snap.status === "ok"
          ? snap.record.snapshot.automations.find((x) => x.id === a.id)
          : undefined;
      return Boolean(raw?.enabled) && a.effectiveResult === "failed";
    })
    .sort(compareRows);

  const attentionAutomations = allRows
    .filter((a) => {
      const snap = a.host === "macbook" ? macbookResult : macMiniResult;
      const raw =
        snap.status === "ok"
          ? snap.record.snapshot.automations.find((x) => x.id === a.id)
          : undefined;
      return Boolean(raw?.enabled) && isAttentionResult(a.effectiveResult);
    })
    .sort(compareRows);

  const unverifiedReasons: string[] = [];
  for (const h of [hosts.macbook, hosts["mac-mini"]]) {
    if (h.status === "missing") {
      unverifiedReasons.push(`${h.label} 데이터 없음`);
    } else if (h.status === "error") {
      unverifiedReasons.push(`${h.label} 저장소 읽기 실패`);
    } else {
      if (h.isStale) {
        unverifiedReasons.push(`${h.label} 오래된 데이터 (${h.relativeAge ?? "3시간 초과"})`);
      }
      if (h.unreadSources.length > 0) {
        unverifiedReasons.push(
          `${h.label} 일부 출처 못 읽음 (${h.unreadSources.map(sourceLabelKo).join(", ")})`,
        );
      }
    }
  }

  const unchecked = [...regularAutomations, ...onceAutomations].filter(
    (row) =>
      row.subsequentResult ||
      (row.effectiveResult !== "success" && row.effectiveResult !== "failed"),
  ).length;
  if (unchecked) unverifiedReasons.push(`결과 미확인 ${unchecked}개`);

  let failureSummary: FailureSummary;
  if (hosts.macbook.status !== "ok" && hosts["mac-mini"].status !== "ok") {
    failureSummary = { kind: "unreadable", unverifiedReasons };
  } else if (failedAutomations.length > 0) {
    failureSummary = { kind: "failed", unverifiedReasons };
  } else if (unverifiedReasons.length > 0) {
    failureSummary = { kind: "partial-ok", unverifiedReasons };
  } else {
    failureSummary = { kind: "ok", unverifiedReasons: [] };
  }

  const kstCurrentHourMs = Math.floor((nowMs + KST_OFFSET_MS) / HOUR_MS) * HOUR_MS - KST_OFFSET_MS;
  const windowStartMs = kstCurrentHourMs - 12 * HOUR_MS;
  const windowEndMs = kstCurrentHourMs + 12 * HOUR_MS;
  const nowPct = timeToPct(nowMs, windowStartMs, DAY_MS);

  const ticks: TimelineTick[] = [0, 6, 12, 18, 24].map((offsetHours) => ({
    labelKst: formatKstHour(windowStartMs + offsetHours * HOUR_MS),
    positionPct: (offsetHours / 24) * 100,
  }));

  const lanes: Record<HostId, HostTimelineLane> = {
    macbook: buildHostLane(
      "macbook",
      hosts.macbook,
      macbookResult.status === "ok" ? macbookResult.record.snapshot.automations : [],
      macbookResult.status === "ok" ? macbookResult.record.snapshot.collectedAt : null,
      windowStartMs,
      nowMs,
    ),
    "mac-mini": buildHostLane(
      "mac-mini",
      hosts["mac-mini"],
      macMiniResult.status === "ok" ? macMiniResult.record.snapshot.automations : [],
      macMiniResult.status === "ok" ? macMiniResult.record.snapshot.collectedAt : null,
      windowStartMs,
      nowMs,
    ),
  };

  let settingsDiff: SettingsDiff;
  let hostExclusiveItems: Record<HostId, HostExclusiveItems> | null = null;
  if (hosts.macbook.settings && hosts["mac-mini"].settings) {
    const mbRev = hosts.macbook.settings.revision;
    const mmRev = hosts["mac-mini"].settings.revision;
    settingsDiff =
      mbRev.startsWith(mmRev) || mmRev.startsWith(mbRev)
        ? { status: "same", revision: mbRev }
        : {
            status: "different",
            macbookRevision: mbRev,
            macMiniRevision: mmRev,
          };
    hostExclusiveItems = {
      macbook: {
        skills: collectExclusiveNames(hosts.macbook.settings, hosts["mac-mini"].settings, "skills"),
        plugins: collectExclusiveNames(
          hosts.macbook.settings,
          hosts["mac-mini"].settings,
          "plugins",
        ),
      },
      "mac-mini": {
        skills: collectExclusiveNames(hosts["mac-mini"].settings, hosts.macbook.settings, "skills"),
        plugins: collectExclusiveNames(
          hosts["mac-mini"].settings,
          hosts.macbook.settings,
          "plugins",
        ),
      },
    };
  } else {
    settingsDiff = {
      status: "incomplete",
      detail: "두 맥 중 한쪽 이상의 설정을 읽지 못해 버전을 비교할 수 없습니다.",
    };
  }

  return {
    generatedAtKst: formatKstDateTime(nowMs),
    hosts,
    failureSummary,
    failedAutomations,
    attentionAutomations,
    regularAutomations,
    onceAutomations,
    disabledAutomations,
    timeline: {
      rangeLabelKst: `${formatKstDateTime(windowStartMs)} ~ ${formatKstDateTime(windowEndMs)}`,
      nowKst: formatKstTime(nowMs),
      nowPct,
      ticks,
      lanes,
    },
    settingsDiff,
    hostExclusiveItems,
  };
}
