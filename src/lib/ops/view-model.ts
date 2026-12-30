import type {
  Automation,
  HostId,
  RunResult,
  Settings,
  SourceId,
} from "./contract";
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

export type AutomationRow = Automation & {
  host: HostId;
  lastRunKst: string | null;
  nextRunKst: string | null;
};

export type HighFreqBucket = {
  hourIndex: number;
  labelKst: string;
  totalRuns: number;
  failedCount: number;
  attentionCount: number;
  successCount: number;
  worstResult: RunResult | null;
};

export type DiscreteRunPoint = {
  automationId: string;
  automationName: string;
  source: SourceId;
  result: RunResult;
  startedAtKst: string;
  positionPct: number;
};

export type HostTimelineLane = {
  host: HostId;
  label: string;
  highFreqJobCount: number;
  highFreqBuckets: HighFreqBucket[];
  discreteRuns: DiscreteRunPoint[];
};

export type TimelineHour = {
  index: number;
  labelKst: string;
};

export type SettingsDiff =
  | { status: "same"; revision: string }
  | { status: "different"; macbookRevision: string; macMiniRevision: string }
  | { status: "incomplete"; detail: string };

export type OpsDashboardModel = {
  generatedAtKst: string;
  hosts: Record<HostId, HostView>;
  failedAutomations: AutomationRow[];
  attentionAutomations: AutomationRow[];
  regularAutomations: AutomationRow[];
  onceAutomations: AutomationRow[];
  disabledAutomations: AutomationRow[];
  timeline: {
    rangeLabelKst: string;
    hours: TimelineHour[];
    lanes: Record<HostId, HostTimelineLane>;
  };
  settingsDiff: SettingsDiff;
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

function effectiveResult(automation: Automation): RunResult | null {
  return automation.lastRun?.result ?? automation.recentRuns[0]?.result ?? null;
}

function isAttentionResult(result: RunResult | null): boolean {
  return result === "started" || result === "skipped" || result === "unknown";
}

function severityRank(result: RunResult): number {
  switch (result) {
    case "failed":
      return 5;
    case "running":
      return 4;
    case "started":
      return 3;
    case "unknown":
      return 2;
    case "skipped":
      return 1;
    case "success":
      return 0;
  }
}

function isHighFrequency(automation: Automation, windowStartMs: number, windowEndMs: number): boolean {
  if (automation.everyMinutes !== null) return true;
  let countInWindow = 0;
  for (const run of automation.recentRuns) {
    const ms = Date.parse(run.startedAt);
    if (Number.isFinite(ms) && ms >= windowStartMs && ms <= windowEndMs) {
      countInWindow += 1;
    }
  }
  return countInWindow > 4;
}

function buildHostLane(
  host: HostId,
  automations: Automation[],
  windowStartMs: number,
  windowEndMs: number,
  hours: TimelineHour[],
): HostTimelineLane {
  const highFreqBuckets: HighFreqBucket[] = hours.map((h) => ({
    hourIndex: h.index,
    labelKst: h.labelKst,
    totalRuns: 0,
    failedCount: 0,
    attentionCount: 0,
    successCount: 0,
    worstResult: null,
  }));
  const discreteRuns: DiscreteRunPoint[] = [];
  let highFreqJobCount = 0;

  for (const automation of automations) {
    if (!automation.enabled) continue;
    const highFreq = isHighFrequency(automation, windowStartMs, windowEndMs);
    if (highFreq) highFreqJobCount += 1;

    const runsToPlot =
      automation.recentRuns.length > 0
        ? automation.recentRuns
        : automation.lastRun
          ? [automation.lastRun]
          : [];

    for (const run of runsToPlot) {
      const ms = Date.parse(run.startedAt);
      if (!Number.isFinite(ms) || ms < windowStartMs || ms > windowEndMs) continue;

      if (highFreq) {
        const idx = Math.min(23, Math.max(0, Math.floor((ms - windowStartMs) / HOUR_MS)));
        const bucket = highFreqBuckets[idx];
        if (!bucket) continue;
        bucket.totalRuns += 1;
        if (run.result === "failed") bucket.failedCount += 1;
        else if (isAttentionResult(run.result)) bucket.attentionCount += 1;
        else if (run.result === "success") bucket.successCount += 1;
        if (!bucket.worstResult || severityRank(run.result) > severityRank(bucket.worstResult)) {
          bucket.worstResult = run.result;
        }
      } else {
        const positionPct = Math.min(100, Math.max(0, ((ms - windowStartMs) / DAY_MS) * 100));
        discreteRuns.push({
          automationId: automation.id,
          automationName: automation.name,
          source: automation.source,
          result: run.result,
          startedAtKst: formatKstDateTime(ms),
          positionPct,
        });
      }
    }
  }

  discreteRuns.sort((a, b) => a.positionPct - b.positionPct);

  return {
    host,
    label: hostLabel(host),
    highFreqJobCount,
    highFreqBuckets,
    discreteRuns,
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
  if (readResult.status === "error") {
    return {
      host,
      label: hostLabel(host),
      status: "error",
      errorMessage: readResult.message,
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
  const isStale = Number.isFinite(collectedMs) ? nowMs - collectedMs > STALE_THRESHOLD_MS : true;
  const unreadSources = snap.sources.filter((s) => !s.ok).map((s) => s.id);
  const failedCount = snap.automations.filter((a) => a.enabled && effectiveResult(a) === "failed").length;

  return {
    host,
    label: hostLabel(host),
    status: "ok",
    errorMessage: null,
    collectedAtKst: formatKstDateTime(snap.collectedAt),
    relativeAge: formatRelativeAge(snap.collectedAt, nowMs),
    isStale,
    unreadSources,
    settings: snap.settings,
    automationCount: snap.automations.length,
    failedCount,
  };
}

function toAutomationRow(host: HostId, a: Automation): AutomationRow {
  return {
    ...a,
    host,
    lastRunKst: a.lastRun ? formatKstDateTime(a.lastRun.startedAt) : null,
    nextRunKst: a.nextRunAt ? formatKstDateTime(a.nextRunAt) : null,
  };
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

  const allRows: AutomationRow[] = [];
  if (macbookResult.status === "ok") {
    for (const a of macbookResult.record.snapshot.automations) {
      allRows.push(toAutomationRow("macbook", a));
    }
  }
  if (macMiniResult.status === "ok") {
    for (const a of macMiniResult.record.snapshot.automations) {
      allRows.push(toAutomationRow("mac-mini", a));
    }
  }

  const regularAutomations = allRows.filter((a) => a.enabled && a.kind !== "once");
  const onceAutomations = allRows.filter((a) => a.enabled && a.kind === "once");
  const disabledAutomations = allRows.filter((a) => !a.enabled);
  const failedAutomations = allRows.filter((a) => a.enabled && effectiveResult(a) === "failed");
  const attentionAutomations = allRows.filter((a) => a.enabled && isAttentionResult(effectiveResult(a)));

  const kstNowHourMs = Math.floor((nowMs + KST_OFFSET_MS) / HOUR_MS) * HOUR_MS - KST_OFFSET_MS + HOUR_MS;
  const windowEndMs = kstNowHourMs;
  const windowStartMs = windowEndMs - DAY_MS;

  const hours: TimelineHour[] = Array.from({ length: 24 }, (_, index) => ({
    index,
    labelKst: formatKstHour(windowStartMs + index * HOUR_MS),
  }));

  const lanes: Record<HostId, HostTimelineLane> = {
    macbook: buildHostLane(
      "macbook",
      macbookResult.status === "ok" ? macbookResult.record.snapshot.automations : [],
      windowStartMs,
      windowEndMs,
      hours,
    ),
    "mac-mini": buildHostLane(
      "mac-mini",
      macMiniResult.status === "ok" ? macMiniResult.record.snapshot.automations : [],
      windowStartMs,
      windowEndMs,
      hours,
    ),
  };

  let settingsDiff: SettingsDiff;
  if (hosts.macbook.settings && hosts["mac-mini"].settings) {
    const mbRev = hosts.macbook.settings.revision;
    const mmRev = hosts["mac-mini"].settings.revision;
    settingsDiff =
      mbRev === mmRev
        ? { status: "same", revision: mbRev }
        : { status: "different", macbookRevision: mbRev, macMiniRevision: mmRev };
  } else {
    settingsDiff = {
      status: "incomplete",
      detail: "두 맥 중 한쪽 이상의 설정을 읽지 못해 버전을 비교할 수 없습니다.",
    };
  }

  return {
    generatedAtKst: formatKstDateTime(nowMs),
    hosts,
    failedAutomations,
    attentionAutomations,
    regularAutomations,
    onceAutomations,
    disabledAutomations,
    timeline: {
      rangeLabelKst: `${formatKstDateTime(windowStartMs)} ~ ${formatKstDateTime(windowEndMs)}`,
      hours,
      lanes,
    },
    settingsDiff,
  };
}
