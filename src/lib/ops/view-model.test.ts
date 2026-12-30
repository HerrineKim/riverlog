import { describe, expect, it } from "vitest";
import type { Snapshot } from "./contract";
import { buildOpsDashboardModel, formatKstDateTime, formatKstHour } from "./view-model";

function makeHostSnapshot(host: "macbook" | "mac-mini", overrides?: Partial<Snapshot>): Snapshot {
  return {
    schemaVersion: 1,
    host,
    collectedAt: "2026-12-30T08:00:00+09:00",
    sources: [
      { id: "orca", ok: true },
      { id: "launchd", ok: true },
    ],
    automations: [
      {
        id: `${host}-daily`,
        name: `${host}-fictional-daily`,
        source: "orca",
        owner: "fictional-bot",
        kind: "recurring",
        enabled: true,
        scheduleText: "매일 07:00",
        everyMinutes: null,
        nextRunAt: "2026-12-31T07:00:00+09:00",
        upcoming: ["2026-12-31T07:00:00+09:00"],
        lastRun: {
          startedAt: "2026-12-30T07:00:00+09:00",
          finishedAt: "2026-12-30T07:01:00+09:00",
          result: "success",
        },
        recentRuns: [
          {
            startedAt: "2026-12-30T07:00:00+09:00",
            finishedAt: "2026-12-30T07:01:00+09:00",
            result: "success",
          },
        ],
      },
      {
        id: `${host}-freq`,
        name: `${host}-fictional-5m`,
        source: "launchd",
        owner: null,
        kind: "recurring",
        enabled: true,
        scheduleText: "5분마다",
        everyMinutes: 5,
        nextRunAt: "2026-12-30T08:05:00+09:00",
        upcoming: ["2026-12-30T08:05:00+09:00"],
        lastRun: {
          startedAt: "2026-12-30T07:55:00+09:00",
          finishedAt: "2026-12-30T07:55:02+09:00",
          result: "success",
        },
        recentRuns: Array.from({ length: 14 }, (_, i) => ({
          startedAt: new Date(
            Date.parse("2026-12-30T07:55:00+09:00") - i * 5 * 60_000,
          ).toISOString(),
          finishedAt: new Date(
            Date.parse("2026-12-30T07:55:02+09:00") - i * 5 * 60_000,
          ).toISOString(),
          result: i === 2 ? "failed" : "success",
        })),
      },
      {
        id: `${host}-once`,
        name: `${host}-fictional-once`,
        source: "orca",
        owner: null,
        kind: "once",
        enabled: true,
        scheduleText: "2026-12-31 09:00 한 번",
        everyMinutes: null,
        nextRunAt: "2026-12-31T09:00:00+09:00",
        upcoming: ["2026-12-31T09:00:00+09:00"],
        lastRun: null,
        recentRuns: [],
      },
      {
        id: `${host}-disabled`,
        name: `${host}-fictional-disabled`,
        source: "launchd",
        owner: null,
        kind: "recurring",
        enabled: false,
        scheduleText: "매일 03:00",
        everyMinutes: null,
        nextRunAt: null,
        upcoming: [],
        lastRun: {
          startedAt: "2026-12-29T03:00:00+09:00",
          finishedAt: "2026-12-29T03:00:10+09:00",
          result: "failed",
        },
        recentRuns: [],
      },
    ],
    settings: {
      revision: "abc1234",
      revisionAt: "2026-12-30T06:00:00+09:00",
      behindBy: 0,
      dirty: false,
      lastSync: { at: "2026-12-30T07:00:00+09:00", result: "success" },
      verify: {
        at: "2026-12-30T07:01:00+09:00",
        ok: 5,
        attention: 0,
        failed: 0,
        unknown: 0,
      },
      roles: [host === "macbook" ? "workstation" : "always-on-runner"],
      groups: [
        {
          id: "skills",
          items: [{ name: "fictional-skill", summary: "Skill summary" }],
        },
      ],
    },
    ...overrides,
  };
}

describe("KST formatting", () => {
  it("formats UTC ISO timestamps in Asia/Seoul (KST)", () => {
    expect(formatKstHour("2026-12-29T23:00:00Z")).toBe("08:00");
    expect(formatKstDateTime("2026-12-29T23:15:00Z")).toBe("12.30 08:15 KST");
  });
});

describe("buildOpsDashboardModel", () => {
  const nowMs = Date.parse("2026-12-30T08:30:00+09:00");

  it("marks host stale when collectedAt is older than 3 hours and separates unread sources", () => {
    const macbook = makeHostSnapshot("macbook", {
      collectedAt: "2026-12-30T05:00:00+09:00",
      sources: [
        { id: "orca", ok: true },
        { id: "claude-scheduled", ok: false },
      ],
      settings: {
        ...makeHostSnapshot("macbook").settings,
        lastSync: null,
      },
    });
    macbook.automations[0]!.lastRun = {
      startedAt: "2026-12-30T04:00:00+09:00",
      finishedAt: null,
      result: "success",
    };
    const model = buildOpsDashboardModel(
      {
        status: "ok",
        record: { storedAt: "2026-12-30T05:00:05+09:00", snapshot: macbook },
      },
      { status: "missing" },
      nowMs,
    );

    expect(model.hosts.macbook.status).toBe("ok");
    expect(model.hosts.macbook.isStale).toBe(true);
    expect(model.hosts.macbook.unreadSources).toEqual(["claude-scheduled"]);
    expect(model.hosts.macbook.settings?.lastSync).toBeNull();
    expect(model.hosts["mac-mini"].status).toBe("missing");
  });

  it("preserves storage read errors instead of treating them as empty", () => {
    const model = buildOpsDashboardModel(
      { status: "error", message: "Blob read timeout" },
      { status: "missing" },
      nowMs,
    );
    expect(model.hosts.macbook.status).toBe("error");
    expect(model.hosts.macbook.errorMessage).toBe("저장소에서 기기 데이터를 읽지 못했습니다.");
  });

  it("separates regular, once, and disabled automations and keeps high-frequency histories separate", () => {
    const macbook = makeHostSnapshot("macbook");
    const macMini = makeHostSnapshot("mac-mini", {
      settings: {
        ...makeHostSnapshot("mac-mini").settings,
        revision: "def5678",
      },
    });
    const model = buildOpsDashboardModel(
      {
        status: "ok",
        record: { storedAt: "2026-12-30T08:00:05+09:00", snapshot: macbook },
      },
      {
        status: "ok",
        record: { storedAt: "2026-12-30T08:00:05+09:00", snapshot: macMini },
      },
      nowMs,
    );

    expect(model.regularAutomations).toHaveLength(4);
    expect(model.onceAutomations).toHaveLength(2);
    expect(model.disabledAutomations).toHaveLength(2);
    expect(model.timeline.lanes.macbook.frequent).toHaveLength(1);
    expect(model.timeline.lanes.macbook.frequent[0]?.results).toHaveLength(14);
    expect(model.timeline.lanes.macbook.discreteRunCount).toBe(1);
    expect(model.settingsDiff.status).toBe("different");
  });

  it("reports unreadable or partial failure summary when hosts are missing, stale, or have unread sources", () => {
    const okSnap = makeHostSnapshot("macbook");
    const unreadableBoth = buildOpsDashboardModel(
      { status: "missing" },
      { status: "error", message: "Storage read failed" },
      nowMs,
    );
    expect(unreadableBoth.failureSummary.kind).toBe("unreadable");

    const oneMissingNoFail = buildOpsDashboardModel(
      {
        status: "ok",
        record: { storedAt: "2026-12-30T08:00:05+09:00", snapshot: okSnap },
      },
      { status: "missing" },
      nowMs,
    );
    expect(oneMissingNoFail.failureSummary.kind).toBe("partial-ok");
    expect(oneMissingNoFail.failureSummary.unverifiedReasons.length).toBeGreaterThan(0);

    const freshBoth = makeHostSnapshot("mac-mini");
    for (const snapshot of [freshBoth, okSnap]) snapshot.automations[2]!.enabled = false;
    const allClear = buildOpsDashboardModel(
      {
        status: "ok",
        record: { storedAt: "2026-12-30T08:00:05+09:00", snapshot: okSnap },
      },
      {
        status: "ok",
        record: { storedAt: "2026-12-30T08:00:05+09:00", snapshot: freshBoth },
      },
      nowMs,
    );
    expect(allClear.failureSummary.kind).toBe("ok");
    expect(allClear.failureSummary.unverifiedReasons).toEqual([]);
  });

  it("marks missing/error timeline lanes as unreadable and stale lanes with unknownAfterPct", () => {
    const staleMacbook = makeHostSnapshot("macbook", {
      collectedAt: "2026-12-30T04:00:00+09:00",
    });
    const model = buildOpsDashboardModel(
      {
        status: "ok",
        record: {
          storedAt: "2026-12-30T04:00:05+09:00",
          snapshot: staleMacbook,
        },
      },
      { status: "missing" },
      nowMs,
    );
    expect(model.timeline.lanes.macbook.hostStatus).toBe("ok");
    expect(model.timeline.lanes.macbook.isStale).toBe(true);
    expect(model.timeline.lanes.macbook.unknownAfterPct).not.toBeNull();
    expect(model.timeline.lanes["mac-mini"].hostStatus).toBe("missing");
  });

  it("aligns timeline ticks to exact 0-100% coordinates and shows oldest results first", () => {
    const macbook = makeHostSnapshot("macbook");
    const model = buildOpsDashboardModel(
      {
        status: "ok",
        record: { storedAt: "2026-12-30T08:00:05+09:00", snapshot: macbook },
      },
      { status: "missing" },
      nowMs,
    );
    const ticks = model.timeline.ticks;
    expect(ticks[0]?.positionPct).toBe(0);
    expect(ticks[ticks.length - 1]?.positionPct).toBe(100);
    expect(model.timeline.nowPct).toBeGreaterThan(0);
    expect(model.timeline.nowPct).toBeLessThan(100);
    expect(model.timeline.lanes.macbook.frequent[0]?.results[11]).toBe("failed");
  });

  it("unifies effectiveResult and separates null lastRun from unknown", () => {
    const macbook = makeHostSnapshot("macbook");
    macbook.automations[0]!.lastRun = null;
    macbook.automations[0]!.recentRuns = [
      {
        startedAt: "2026-12-30T07:00:00+09:00",
        finishedAt: "2026-12-30T07:01:00+09:00",
        result: "started",
      },
    ];
    const model = buildOpsDashboardModel(
      {
        status: "ok",
        record: { storedAt: "2026-12-30T08:00:05+09:00", snapshot: macbook },
      },
      { status: "missing" },
      nowMs,
    );
    const row = model.regularAutomations.find((r) => r.id === "macbook-daily");
    expect(row?.effectiveResult).toBe("started");
  });

  it("includes upcoming runs in timeline slots, sorts rows by severity and nextRun, and finds exclusive skills/plugins", () => {
    const macbook = makeHostSnapshot("macbook");
    macbook.automations[0]!.upcoming = ["2026-12-30T11:30:00+09:00"];
    macbook.automations[0]!.nextRunAt = "2026-12-30T11:30:00+09:00";
    macbook.automations[1]!.lastRun = {
      startedAt: "2026-12-30T07:55:00+09:00",
      finishedAt: "2026-12-30T07:55:02+09:00",
      result: "failed",
    };
    macbook.settings.groups = [
      {
        id: "skills",
        items: [
          { name: "shared-skill", summary: null },
          { name: "mb-only-skill", summary: null },
        ],
      },
      { id: "plugins", items: [{ name: "mb-only-plugin", summary: null }] },
    ];

    const macMini = makeHostSnapshot("mac-mini");
    macMini.settings.groups = [
      {
        id: "skills",
        items: [
          { name: "shared-skill", summary: null },
          { name: "mm-only-skill", summary: null },
        ],
      },
      { id: "plugins", items: [] },
    ];

    const model = buildOpsDashboardModel(
      {
        status: "ok",
        record: { storedAt: "2026-12-30T08:00:05+09:00", snapshot: macbook },
      },
      {
        status: "ok",
        record: { storedAt: "2026-12-30T08:00:05+09:00", snapshot: macMini },
      },
      nowMs,
    );

    expect(model.timeline.lanes.macbook.upcomingCount).toBeGreaterThan(0);
    expect(model.timeline.lanes.macbook.discreteSlots.some((s) => s.hasUpcoming)).toBe(true);
    expect(model.regularAutomations[0]?.effectiveResult).toBe("failed");
    expect(model.hostExclusiveItems?.macbook.skills).toEqual(["mb-only-skill"]);
    expect(model.hostExclusiveItems?.["mac-mini"].skills).toEqual(["mm-only-skill"]);
    expect(model.hostExclusiveItems?.macbook.plugins).toEqual(["mb-only-plugin"]);
  });

  it("does not treat omitted github-actions source on mac-mini as unread and excludes once jobs from regular timeline upcoming", () => {
    const macMini = makeHostSnapshot("mac-mini", {
      sources: [
        { id: "orca", ok: true },
        { id: "launchd", ok: true },
        { id: "claude-scheduled", ok: true },
      ],
    });
    macMini.automations[2]!.upcoming = ["2026-12-30T11:30:00+09:00"];
    macMini.automations[2]!.nextRunAt = "2026-12-30T11:30:00+09:00";

    const model = buildOpsDashboardModel(
      {
        status: "ok",
        record: {
          storedAt: "2026-12-30T08:00:05+09:00",
          snapshot: makeHostSnapshot("macbook"),
        },
      },
      {
        status: "ok",
        record: { storedAt: "2026-12-30T08:00:05+09:00", snapshot: macMini },
      },
      nowMs,
    );

    expect(model.hosts["mac-mini"].unreadSources).toEqual([]);
    expect(model.failureSummary.kind).toBe("ok");
    expect(model.failureSummary.unverifiedReasons).toEqual([]);
    const miniUpcomingIds = model.timeline.lanes["mac-mini"].discreteSlots.flatMap((s) =>
      s.events.filter((e) => e.kind === "upcoming").map((e) => e.automationId),
    );
    expect(miniUpcomingIds).not.toContain("mac-mini-once");
  });
});

it("keeps the newest actual run across both histories and separates skipped jobs", () => {
  const snapshot = makeHostSnapshot("macbook");
  const daily = snapshot.automations[0]!;
  const failed = {
    startedAt: snapshot.collectedAt,
    finishedAt: null,
    result: "failed",
  } as const;
  const skipped = {
    ...failed,
    startedAt: "2026-12-30T08:15:00+09:00",
    result: "skipped",
  } as const;
  snapshot.collectedAt = skipped.startedAt;
  const frequent = snapshot.automations[1]!;
  frequent.nextRunAt = "2026-12-30T08:20:00+09:00";
  frequent.upcoming = [frequent.nextRunAt];
  daily.lastRun = skipped;
  daily.recentRuns.push(failed);
  const read = () =>
    buildOpsDashboardModel(
      { status: "ok", record: { snapshot, storedAt: snapshot.collectedAt } },
      { status: "missing" },
      Date.parse(skipped.startedAt),
    );
  expect(read().failedAutomations[0]).toMatchObject({
    lastRunKst: "12.30 08:00 KST",
    latestSkipped: true,
  });
  daily.lastRun = failed;
  daily.recentRuns = [skipped];
  expect(read().hosts.macbook.failedCount).toBe(1);
  daily.lastRun = skipped;
  expect(read().attentionAutomations).toEqual([]);
  expect(read().regularAutomations.map((row) => row.effectiveResult)).toEqual([
    "success",
    "skipped",
  ]);
  daily.recentRuns = snapshot.automations[1]!.recentRuns;
  expect(read().timeline.lanes.macbook).toMatchObject({ discreteRunCount: 14, skippedCount: 1 });
});

it("treats the current instant as elapsed and sorts elapsed times after future runs", () => {
  const snapshot = makeHostSnapshot("macbook");
  const at = "2026-12-30T08:05:00+09:00";
  const once = snapshot.automations[2]!;
  once.nextRunAt = at;
  once.scheduleText = "늦어도 12/30 08:05";
  once.upcoming = [at];
  const dashboard = (offset: number) =>
    buildOpsDashboardModel(
      { status: "ok", record: { storedAt: snapshot.collectedAt, snapshot } },
      { status: "missing" },
      Date.parse(at) + offset,
    );
  expect(dashboard(-1).regularAutomations[0]?.nextRunAtMs).toBe(Date.parse(at));
  for (const offset of [0, 1, 4 * 3600_000]) {
    const model = dashboard(offset);
    expect(model.regularAutomations.map((row) => row.id)).toEqual([
      "macbook-daily",
      "macbook-freq",
    ]);
    for (const row of [model.regularAutomations[1], model.onceAutomations[0]]) {
      expect(row).toMatchObject({ elapsedKst: formatKstDateTime(at), nextRunKst: null });
    }
  }
});

it.each(["running", "unknown", "started"] as const)("retains failure during %s", (result) => {
  const snapshot = makeHostSnapshot("macbook");
  const daily = snapshot.automations[0]!;
  daily.recentRuns[0]!.result = "failed";
  daily.lastRun = { startedAt: snapshot.collectedAt, finishedAt: null, result };
  const model = buildOpsDashboardModel(
    { status: "ok", record: { snapshot, storedAt: snapshot.collectedAt } },
    { status: "invalid" },
  );
  expect(model.failedAutomations[0]).toMatchObject({ id: daily.id, subsequentResult: result });
  expect(model.hosts["mac-mini"].status).toBe("error");
});

it("qualifies the summary when enabled results are missing", () => {
  const read = (host: Snapshot["host"]) => {
    const snapshot = makeHostSnapshot(host);
    snapshot.automations = snapshot.automations.slice(0, 1);
    snapshot.automations[0]!.lastRun = null;
    snapshot.automations[0]!.recentRuns = [];
    return { status: "ok" as const, record: { snapshot, storedAt: snapshot.collectedAt } };
  };
  expect(
    buildOpsDashboardModel(
      read("macbook"),
      read("mac-mini"),
      Date.parse("2026-12-30T08:00:00+09:00"),
    ).failureSummary,
  ).toEqual({ kind: "partial-ok", unverifiedReasons: [], unchecked: 2 });
});

it("preserves schedule boundaries and actual run times", () => {
  const snapshot = makeHostSnapshot("macbook");
  const [daily, freq] = snapshot.automations;
  daily!.nextRunAt = "2026-12-30T08:15:00+09:00";
  daily!.upcoming = [daily!.nextRunAt];
  freq!.scheduleText = "평일 오전 5분 간격";
  const now = Date.parse(snapshot.collectedAt) + 3600000;
  const build = () =>
    buildOpsDashboardModel(
      { status: "ok", record: { snapshot, storedAt: snapshot.collectedAt } },
      { status: "missing" },
      now,
    );
  const lane = build().timeline.lanes.macbook;
  expect(lane.frequent[0]).toMatchObject({
    scheduleText: freq!.scheduleText,
    firstRunKst: "12.30 06:50 KST",
    lastRunKst: "12.30 07:55 KST",
  });
  expect(lane.unknownAfterPct).toBeCloseTo((100 * 11) / 24);
  expect(lane.discreteSlots.flatMap((s) => s.events)).toContainEqual(
    expect.objectContaining({ scheduleLabel: "수집 뒤 예정" }),
  );
  const row = () => build().regularAutomations.find((a) => a.id === daily!.id);
  expect(row()?.scheduleLabel).toBe("수집 뒤 예정");
  daily!.nextRunAt = "2026-12-30T07:59:00+09:00";
  expect(row()?.scheduleLabel).toBe("실행 여부 불명");
  daily!.nextRunAt = "2026-12-30T09:01:00+09:00";
  expect(row()?.scheduleLabel).toBe("다음 실행");
});

it("matches revision prefixes and excludes hidden names", () => {
  const read = (host: Snapshot["host"]) => {
    const snapshot = makeHostSnapshot(host);
    snapshot.settings.revision = host === "macbook" ? "abc1234" : "abc12345";
    if (host === "macbook")
      snapshot.settings.groups
        .find((g) => g.id === "skills")!
        .items.push({ name: "[숨김]", summary: null });
    return { status: "ok" as const, record: { snapshot, storedAt: snapshot.collectedAt } };
  };
  const model = buildOpsDashboardModel(read("macbook"), read("mac-mini"));
  expect(model.settingsDiff.status).toBe("same");
  expect(model.hostExclusiveItems?.macbook.skills).not.toContain("[숨김]");
});

it("uses the earlier storage time when the collector clock is ahead", () => {
  const snapshot = makeHostSnapshot("macbook");
  const model = buildOpsDashboardModel(
    { status: "ok", record: { storedAt: "2026-12-30T04:00:00+09:00", snapshot } },
    { status: "missing" },
    Date.parse(snapshot.collectedAt),
  );
  expect(model.hosts.macbook).toMatchObject({ isStale: true, relativeAge: "4시간 전" });
});

function dashboardFor(snapshot: Snapshot, now = Date.parse(snapshot.collectedAt)) {
  const storedAt = snapshot.collectedAt;
  return buildOpsDashboardModel(
    { status: "ok", record: { snapshot, storedAt } },
    { status: "ok", record: { snapshot: makeHostSnapshot("mac-mini", { automations: [] }), storedAt } },
    now,
  );
}

it.each([
  ["recurring", null, 1],
  ["once", null, 0],
  ["event", null, 0],
  ["always-on", null, 0],
  ["recurring", "skipped", 0],
  ["recurring", "running", 0],
  ["event", "running", 0],
  ["always-on", "running", 0],
  ["once", "running", 0],
  ["event", "unknown", 1],
  ["always-on", "started", 1],
] as const)("counts unchecked %s with %s", (kind, result, unchecked) => {
  const snapshot = makeHostSnapshot("macbook");
  const job = snapshot.automations[0]!;
  snapshot.automations = [{ ...job, kind, recentRuns: [],
    lastRun: result ? { startedAt: snapshot.collectedAt, finishedAt: null, result } : null }];
  expect(dashboardFor(snapshot).failureSummary).toEqual({
    kind: unchecked ? "partial-ok" : "ok", unchecked, unverifiedReasons: [],
  });
});

it("counts only overdue one-off jobs without records", () => {
  const snapshot = makeHostSnapshot("macbook");
  const once = snapshot.automations[2]!;
  snapshot.automations = [once];
  once.nextRunAt = snapshot.collectedAt;
  expect(dashboardFor(snapshot, Date.parse(snapshot.collectedAt) + 1).failureSummary.unchecked).toBe(1);
  once.nextRunAt = null;
  expect(dashboardFor(snapshot).failureSummary.unchecked).toBe(0);
});

it("counts started after success even with a later skip", () => {
  const snapshot = makeHostSnapshot("macbook");
  const job = snapshot.automations[0]!;
  job.recentRuns.unshift({ startedAt: "2026-12-30T07:45:00+09:00", finishedAt: null, result: "started" });
  job.lastRun = { startedAt: snapshot.collectedAt, finishedAt: null, result: "skipped" };
  expect(dashboardFor(snapshot).failureSummary).toEqual({
    kind: "partial-ok", unchecked: 1, unverifiedReasons: [],
  });
});

it("sorts running after success before started", () => {
  const snapshot = makeHostSnapshot("macbook");
  const [daily, freq] = snapshot.automations;
  daily!.lastRun = { startedAt: snapshot.collectedAt, finishedAt: null, result: "running" };
  freq!.lastRun = { startedAt: snapshot.collectedAt, finishedAt: null, result: "started" };
  freq!.recentRuns = [];
  expect(dashboardFor(snapshot).regularAutomations.map((r) => r.id)).toEqual([daily!.id, freq!.id]);
});

it("keeps future schedules upcoming when the collector clock is ahead", () => {
  const snapshot = makeHostSnapshot("macbook");
  const job = snapshot.automations[0]!;
  job.nextRunAt = "2026-12-30T07:56:00+09:00";
  job.upcoming = [job.nextRunAt];
  const model = dashboardFor(snapshot, Date.parse(snapshot.collectedAt) - 9 * 60000);
  expect(model.timeline.lanes.macbook.discreteSlots.flatMap((s) => s.events)).toContainEqual(
    expect.objectContaining({ scheduleLabel: "다음 실행", automationId: job.id }),
  );
});
