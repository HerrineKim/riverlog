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
          startedAt: new Date(Date.parse("2026-12-30T07:55:00+09:00") - i * 5 * 60_000).toISOString(),
          finishedAt: new Date(Date.parse("2026-12-30T07:55:02+09:00") - i * 5 * 60_000).toISOString(),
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
      verify: { at: "2026-12-30T07:01:00+09:00", ok: 5, attention: 0, failed: 0, unknown: 0 },
      roles: [host === "macbook" ? "workstation" : "always-on-runner"],
      groups: [{ id: "skills", items: [{ name: "fictional-skill", summary: "Skill summary" }] }],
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
      { status: "ok", record: { storedAt: "2026-12-30T05:00:05+09:00", snapshot: macbook } },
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
    expect(model.hosts.macbook.errorMessage).toBe("Blob read timeout");
  });

  it("separates regular, once, and disabled automations and aggregates high-frequency runs into hourly buckets", () => {
    const macbook = makeHostSnapshot("macbook");
    const macMini = makeHostSnapshot("mac-mini", {
      settings: {
        ...makeHostSnapshot("mac-mini").settings,
        revision: "def5678",
      },
    });
    const model = buildOpsDashboardModel(
      { status: "ok", record: { storedAt: "2026-12-30T08:00:05+09:00", snapshot: macbook } },
      { status: "ok", record: { storedAt: "2026-12-30T08:00:05+09:00", snapshot: macMini } },
      nowMs,
    );

    expect(model.regularAutomations).toHaveLength(4);
    expect(model.onceAutomations).toHaveLength(2);
    expect(model.disabledAutomations).toHaveLength(2);
    expect(model.timeline.hours).toHaveLength(24);
    expect(model.timeline.lanes.macbook.highFreqBuckets.some((b) => b.totalRuns > 0)).toBe(true);
    expect(model.timeline.lanes.macbook.discreteRuns).toHaveLength(1);
    expect(model.settingsDiff.status).toBe("different");
  });
});
