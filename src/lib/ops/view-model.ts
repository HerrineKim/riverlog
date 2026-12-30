import type {
  Automation,
  AutomationKind,
  HostId,
  RunResult,
  Settings,
  SourceId,
} from "./contract";
import type { ReadHostResult } from "./store";

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const STALE_THRESHOLD_MS = 3 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const HALF_HOUR_MS = 30 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const SLOT_COUNT = 48;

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
  lastRunKst: string | null;
  nextRunKst: string | null;
  nextRunAtMs: number | null;
};

export type HighFreqBucketJob = {
  automationId: string;
  automationName: string;
  source: SourceId;
  count: number;
  failedCount: number;
  attentionCount: number;
  worstResult: RunResult | null;
};

export type HighFreqBucket = {
  hourIndex: number;
  labelKst: string;
  endLabelKst: string;
  totalRuns: number;
  failedCount: number;
  attentionCount: number;
  successCount: number;
  upcomingCount: number;
  worstResult: RunResult | null;
  isFuture: boolean;
  outOfRange: boolean;
  jobs: HighFreqBucketJob[];
};

export type TimelineEvent = {
  kind: "run" | "upcoming";
  automationId: string;
  automationName: string;
  source: SourceId;
  result: RunResult | null;
  atKst: string;
  positionPct: number;
};

export type DiscreteTimelineSlot = {
  slotIndex: number;
  startKst: string;
  endKst: string;
  positionPct: number;
  worstResult: RunResult | null;
  hasUpcoming: boolean;
  onlySkipped: boolean;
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
  highFreqJobCount: number;
  highFreqBuckets: HighFreqBucket[];
  discreteSlots: DiscreteTimelineSlot[];
  discreteRunCount: number;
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

export function effectiveResult(automation: Automation): RunResult | null {
  return automation.lastRun?.result ?? automation.recentRuns[0]?.result ?? null;
}

export function isAttentionResult(result: RunResult | null): boolean {
  return result === "started" || result === "skipped" || result === "unknown";
}

function severityRank(result: RunResult | null): number {
  switch (result) {
    case "failed":
      return 6;
    case "running":
      return 5;
    case "started":
      return 4;
    case "unknown":
      return 3;
    case "success":
      return 2;
    case "skipped":
      return 1;
    case null:
      return 0;
  }
}

function rowSortRank(result: RunResult | null): number {
  switch (result) {
    case "failed":
      return 0;
    case "running":
      return 1;
    case "started":
      return 2;
    case "unknown":
      return 3;
    case "skipped":
      return 4;
    case "success":
    case null:
      return 5;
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
  hostView: HostView,
  automations: Automation[],
  collectedAtIso: string | null,
  windowStartMs: number,
  windowEndMs: number,
  nowMs: number,
): HostTimelineLane {
  const collectedMs = collectedAtIso ? Date.parse(collectedAtIso) : Number.NaN;
  const unknownAfterPct =
    hostView.status === "ok" && hostView.isStale && Number.isFinite(collectedMs)
      ? timeToPct(collectedMs, windowStartMs, DAY_MS)
      : null;

  const highFreqBuckets: HighFreqBucket[] = Array.from({ length: 24 }, (_, index) => {
    const startMs = windowStartMs + index * HOUR_MS;
    return {
      hourIndex: index,
      labelKst: formatKstHour(startMs),
      endLabelKst: formatKstHour(startMs + HOUR_MS),
      totalRuns: 0,
      failedCount: 0,
      attentionCount: 0,
      successCount: 0,
      upcomingCount: 0,
      worstResult: null,
      isFuture: startMs >= nowMs,
      outOfRange: false,
      jobs: [],
    };
  });

  const bucketJobMaps = Array.from({ length: 24 }, () => new Map<string, HighFreqBucketJob>());
  const slotMap = new Map<number, DiscreteTimelineSlot>();
  let highFreqJobCount = 0;
  let discreteRunCount = 0;
  let upcomingCount = 0;
  let oldestHighFreqBoundaryMs: number | null = null;
  let hasTruncatedHighFreq = false;

  if (hostView.status !== "ok") {
    return {
      host,
      label: hostLabel(host),
      hostStatus: hostView.status,
      errorMessage: hostView.errorMessage,
      isStale: false,
      collectedAtKst: null,
      unknownAfterPct: null,
      highFreqJobCount: 0,
      highFreqBuckets,
      discreteSlots: [],
      discreteRunCount: 0,
      upcomingCount: 0,
    };
  }

  for (const automation of automations) {
    if (!automation.enabled) continue;
    const highFreq = isHighFrequency(automation, windowStartMs, windowEndMs);
    if (highFreq) {
      highFreqJobCount += 1;
      if (automation.recentRuns.length >= 14) {
        hasTruncatedHighFreq = true;
        for (const run of automation.recentRuns) {
          const ms = Date.parse(run.startedAt);
          if (Number.isFinite(ms)) {
            if (oldestHighFreqBoundaryMs === null || ms < oldestHighFreqBoundaryMs) {
              oldestHighFreqBoundaryMs = ms;
            }
          }
        }
      }
    }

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
        const jobMap = bucketJobMaps[idx];
        if (!bucket || !jobMap) continue;
        bucket.totalRuns += 1;
        if (run.result === "failed") bucket.failedCount += 1;
        else if (isAttentionResult(run.result)) bucket.attentionCount += 1;
        else if (run.result === "success") bucket.successCount += 1;
        if (severityRank(run.result) > severityRank(bucket.worstResult)) {
          bucket.worstResult = run.result;
        }
        const existingJob = jobMap.get(automation.id) ?? {
          automationId: automation.id,
          automationName: automation.name,
          source: automation.source,
          count: 0,
          failedCount: 0,
          attentionCount: 0,
          worstResult: null,
        };
        existingJob.count += 1;
        if (run.result === "failed") existingJob.failedCount += 1;
        else if (isAttentionResult(run.result)) existingJob.attentionCount += 1;
        if (severityRank(run.result) > severityRank(existingJob.worstResult)) {
          existingJob.worstResult = run.result;
        }
        jobMap.set(automation.id, existingJob);
      } else {
        discreteRunCount += 1;
        const slotIndex = Math.min(SLOT_COUNT - 1, Math.max(0, Math.floor((ms - windowStartMs) / HALF_HOUR_MS)));
        const slotStartMs = windowStartMs + slotIndex * HALF_HOUR_MS;
        const positionPct = timeToPct(ms, windowStartMs, DAY_MS);
        const slot = slotMap.get(slotIndex) ?? {
          slotIndex,
          startKst: formatKstTime(slotStartMs),
          endKst: formatKstTime(slotStartMs + HALF_HOUR_MS),
          positionPct: timeToPct(slotStartMs + HALF_HOUR_MS / 2, windowStartMs, DAY_MS),
          worstResult: null,
          hasUpcoming: false,
          onlySkipped: true,
          events: [],
        };
        slot.events.push({
          kind: "run",
          automationId: automation.id,
          automationName: automation.name,
          source: automation.source,
          result: run.result,
          atKst: formatKstDateTime(ms),
          positionPct,
        });
        if (run.result !== "skipped") slot.onlySkipped = false;
        if (severityRank(run.result) > severityRank(slot.worstResult)) {
          slot.worstResult = run.result;
        }
        slotMap.set(slotIndex, slot);
      }
    }

    const upcomingList =
      automation.kind === "once"
        ? []
        : automation.upcoming.length > 0
          ? automation.upcoming
          : automation.nextRunAt
            ? [automation.nextRunAt]
            : [];

    for (const iso of upcomingList) {
      const ms = Date.parse(iso);
      if (!Number.isFinite(ms) || ms <= nowMs || ms > windowEndMs) continue;
      if (highFreq) {
        const idx = Math.min(23, Math.max(0, Math.floor((ms - windowStartMs) / HOUR_MS)));
        const bucket = highFreqBuckets[idx];
        if (bucket) bucket.upcomingCount += 1;
        continue;
      }
      upcomingCount += 1;
      const slotIndex = Math.min(SLOT_COUNT - 1, Math.max(0, Math.floor((ms - windowStartMs) / HALF_HOUR_MS)));
      const slotStartMs = windowStartMs + slotIndex * HALF_HOUR_MS;
      const positionPct = timeToPct(ms, windowStartMs, DAY_MS);
      const slot = slotMap.get(slotIndex) ?? {
        slotIndex,
        startKst: formatKstTime(slotStartMs),
        endKst: formatKstTime(slotStartMs + HALF_HOUR_MS),
        positionPct: timeToPct(slotStartMs + HALF_HOUR_MS / 2, windowStartMs, DAY_MS),
        worstResult: null,
        hasUpcoming: false,
        onlySkipped: false,
        events: [],
      };
      slot.hasUpcoming = true;
      slot.onlySkipped = false;
      slot.events.push({
        kind: "upcoming",
        automationId: automation.id,
        automationName: automation.name,
        source: automation.source,
        result: null,
        atKst: formatKstDateTime(ms),
        positionPct,
      });
      slotMap.set(slotIndex, slot);
    }
  }

  for (let idx = 0; idx < highFreqBuckets.length; idx += 1) {
    const bucket = highFreqBuckets[idx]!;
    const bucketEndMs = windowStartMs + (idx + 1) * HOUR_MS;
    if (
      hasTruncatedHighFreq &&
      oldestHighFreqBoundaryMs !== null &&
      bucket.totalRuns === 0 &&
      !bucket.isFuture &&
      bucketEndMs <= oldestHighFreqBoundaryMs
    ) {
      bucket.outOfRange = true;
    }
    bucket.jobs = Array.from(bucketJobMaps[idx]!.values()).sort(
      (a, b) => severityRank(b.worstResult) - severityRank(a.worstResult) || b.count - a.count,
    );
  }

  const discreteSlots = Array.from(slotMap.values())
    .map((slot) => ({
      ...slot,
      events: slot.events.sort(
        (a, b) => severityRank(b.result) - severityRank(a.result) || a.positionPct - b.positionPct,
      ),
    }))
    .sort((a, b) => a.slotIndex - b.slotIndex);

  return {
    host,
    label: hostLabel(host),
    hostStatus: hostView.status,
    errorMessage: hostView.errorMessage,
    isStale: hostView.isStale,
    collectedAtKst: hostView.collectedAtKst,
    unknownAfterPct,
    highFreqJobCount,
    highFreqBuckets,
    discreteSlots,
    discreteRunCount,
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

function toAutomationRow(host: HostId, a: Automation): AutomationTableRow {
  const result = effectiveResult(a);
  const lastRunIso = a.lastRun?.startedAt ?? a.recentRuns[0]?.startedAt ?? null;
  const nextMs = a.nextRunAt ? Date.parse(a.nextRunAt) : Number.NaN;
  return {
    id: a.id,
    host,
    name: a.name,
    source: a.source,
    owner: a.owner,
    kind: a.kind,
    scheduleText: a.scheduleText,
    effectiveResult: result,
    lastRunKst: lastRunIso ? formatKstDateTime(lastRunIso) : null,
    nextRunKst: a.nextRunAt ? formatKstDateTime(a.nextRunAt) : null,
    nextRunAtMs: Number.isFinite(nextMs) ? nextMs : null,
  };
}

function collectExclusiveNames(
  aSettings: Settings,
  bSettings: Settings,
  groupId: "skills" | "plugins",
): string[] {
  const aItems = aSettings.groups.find((g) => g.id === groupId)?.items ?? [];
  const bSet = new Set((bSettings.groups.find((g) => g.id === groupId)?.items ?? []).map((i) => i.name));
  return aItems.filter((item) => !bSet.has(item.name)).map((item) => item.name);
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
      allRows.push(toAutomationRow("macbook", a));
    }
  }
  if (macMiniResult.status === "ok") {
    for (const a of macMiniResult.record.snapshot.automations) {
      allRows.push(toAutomationRow("mac-mini", a));
    }
  }

  const regularAutomations = allRows.filter((a) => {
    const snap = a.host === "macbook" ? macbookResult : macMiniResult;
    const raw = snap.status === "ok" ? snap.record.snapshot.automations.find((x) => x.id === a.id) : undefined;
    return Boolean(raw?.enabled) && a.kind !== "once";
  }).sort(compareRows);

  const onceAutomations = allRows.filter((a) => {
    const snap = a.host === "macbook" ? macbookResult : macMiniResult;
    const raw = snap.status === "ok" ? snap.record.snapshot.automations.find((x) => x.id === a.id) : undefined;
    return Boolean(raw?.enabled) && a.kind === "once";
  }).sort(compareRows);

  const disabledAutomations = allRows.filter((a) => {
    const snap = a.host === "macbook" ? macbookResult : macMiniResult;
    const raw = snap.status === "ok" ? snap.record.snapshot.automations.find((x) => x.id === a.id) : undefined;
    return raw ? !raw.enabled : false;
  });

  const failedAutomations = allRows
    .filter((a) => {
      const snap = a.host === "macbook" ? macbookResult : macMiniResult;
      const raw = snap.status === "ok" ? snap.record.snapshot.automations.find((x) => x.id === a.id) : undefined;
      return Boolean(raw?.enabled) && a.effectiveResult === "failed";
    })
    .sort(compareRows);

  const attentionAutomations = allRows
    .filter((a) => {
      const snap = a.host === "macbook" ? macbookResult : macMiniResult;
      const raw = snap.status === "ok" ? snap.record.snapshot.automations.find((x) => x.id === a.id) : undefined;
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

  const kstCurrentHourMs =
    Math.floor((nowMs + KST_OFFSET_MS) / HOUR_MS) * HOUR_MS - KST_OFFSET_MS;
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
      windowEndMs,
      nowMs,
    ),
    "mac-mini": buildHostLane(
      "mac-mini",
      hosts["mac-mini"],
      macMiniResult.status === "ok" ? macMiniResult.record.snapshot.automations : [],
      macMiniResult.status === "ok" ? macMiniResult.record.snapshot.collectedAt : null,
      windowStartMs,
      windowEndMs,
      nowMs,
    ),
  };

  let settingsDiff: SettingsDiff;
  let hostExclusiveItems: Record<HostId, HostExclusiveItems> | null = null;
  if (hosts.macbook.settings && hosts["mac-mini"].settings) {
    const mbRev = hosts.macbook.settings.revision;
    const mmRev = hosts["mac-mini"].settings.revision;
    settingsDiff =
      mbRev === mmRev
        ? { status: "same", revision: mbRev }
        : { status: "different", macbookRevision: mbRev, macMiniRevision: mmRev };
    hostExclusiveItems = {
      macbook: {
        skills: collectExclusiveNames(hosts.macbook.settings, hosts["mac-mini"].settings, "skills"),
        plugins: collectExclusiveNames(hosts.macbook.settings, hosts["mac-mini"].settings, "plugins"),
      },
      "mac-mini": {
        skills: collectExclusiveNames(hosts["mac-mini"].settings, hosts.macbook.settings, "skills"),
        plugins: collectExclusiveNames(hosts["mac-mini"].settings, hosts.macbook.settings, "plugins"),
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
