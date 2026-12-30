import { describe, expect, it } from "vitest";
import { MAX_INGEST_BYTES, validateSnapshot } from "./contract";

function makeValidSnapshot() {
  return {
    schemaVersion: 1,
    host: "macbook",
    collectedAt: "2026-12-30T08:00:00+09:00",
    sources: [
      { id: "orca", ok: true },
      { id: "launchd", ok: false },
    ],
    automations: [
      {
        id: "0123456789abcdef",
        name: "fictional-daily-sync",
        source: "orca",
        owner: "fictional-bot",
        kind: "recurring",
        enabled: true,
        scheduleText: "매일 08:00",
        everyMinutes: null,
        nextRunAt: "2026-12-31T08:00:00+09:00",
        upcoming: ["2026-12-31T08:00:00+09:00"],
        lastRun: {
          startedAt: "2026-12-30T08:00:00+09:00",
          finishedAt: "2026-12-30T08:01:00+09:00" as string | null,
          result: "success",
        },
        recentRuns: [
          {
            startedAt: "2026-12-30T08:00:00+09:00",
            finishedAt: "2026-12-30T08:01:00+09:00" as string | null,
            result: "success",
          },
        ],
      },
    ],
    settings: {
      revision: "a1b2c3d",
      revisionAt: "2026-12-30T07:30:00+09:00",
      behindBy: 0,
      dirty: false,
      lastSync: { at: "2026-12-30T07:35:00+09:00", result: "success" } as { at: string; result: string } | null,
      verify: { at: "2026-12-30T07:36:00+09:00", ok: 12, attention: 1, failed: 0, unknown: 0 },
      roles: ["primary-workstation"],
      groups: [
        {
          id: "skills",
          items: [{ name: "fictional-skill", summary: "Fictional summary" }],
        },
      ],
    },
  };
}

describe("validateSnapshot", () => {
  it("accepts a valid v1 snapshot including finishedAt: null and lastSync: null", () => {
    const snap = makeValidSnapshot();
    snap.automations[0]!.lastRun!.finishedAt = null;
    snap.settings.lastSync = null;
    const result = validateSnapshot(snap);
    expect(result.ok).toBe(true);
  });

  it("exports 256KB max ingest size", () => {
    expect(MAX_INGEST_BYTES).toBe(256 * 1024);
  });

  it("rejects non-object roots", () => {
    expect(validateSnapshot(null).ok).toBe(false);
    expect(validateSnapshot([]).ok).toBe(false);
    expect(validateSnapshot("str").ok).toBe(false);
  });

  it("rejects unknown fields at root, source, automation, run, settings, and group item levels", () => {
    const rootExtra = { ...makeValidSnapshot(), extra: "secret-leak" };
    const rootRes = validateSnapshot(rootExtra);
    expect(rootRes.ok).toBe(false);
    if (!rootRes.ok) expect(rootRes.error).not.toContain("secret-leak");

    const sourceExtra = makeValidSnapshot();
    (sourceExtra.sources[0] as Record<string, unknown>).extra = 1;
    expect(validateSnapshot(sourceExtra).ok).toBe(false);

    const autoExtra = makeValidSnapshot();
    (autoExtra.automations[0] as Record<string, unknown>).command = "rm -rf";
    const autoRes = validateSnapshot(autoExtra);
    expect(autoRes.ok).toBe(false);
    if (!autoRes.ok) expect(autoRes.error).not.toContain("rm -rf");

    const runExtra = makeValidSnapshot();
    (runExtra.automations[0]!.recentRuns[0] as Record<string, unknown>).stdout = "hi";
    expect(validateSnapshot(runExtra).ok).toBe(false);

    const settingsExtra = makeValidSnapshot();
    (settingsExtra.settings as Record<string, unknown>).env = {};
    expect(validateSnapshot(settingsExtra).ok).toBe(false);

    const itemExtra = makeValidSnapshot();
    (itemExtra.settings.groups[0]!.items[0] as Record<string, unknown>).path = "/Users/x";
    expect(validateSnapshot(itemExtra).ok).toBe(false);
  });

  it("rejects timestamps without timezone", () => {
    const snap = makeValidSnapshot();
    snap.collectedAt = "2026-12-30T08:00:00";
    expect(validateSnapshot(snap).ok).toBe(false);
  });

  it("rejects invalid enum values", () => {
    const badHost = { ...makeValidSnapshot(), host: "linux-box" };
    expect(validateSnapshot(badHost).ok).toBe(false);

    const badResult = makeValidSnapshot();
    (badResult.automations[0]!.lastRun as Record<string, unknown>).result = "error";
    expect(validateSnapshot(badResult).ok).toBe(false);
  });

  it("enforces string and array length limits", () => {
    const longName = makeValidSnapshot();
    longName.automations[0]!.name = "a".repeat(121);
    expect(validateSnapshot(longName).ok).toBe(false);

    const tooManyAutomations = makeValidSnapshot();
    tooManyAutomations.automations = Array.from({ length: 301 }, (_, i) => ({
      ...tooManyAutomations.automations[0]!,
      id: `id-${i}`,
    }));
    expect(validateSnapshot(tooManyAutomations).ok).toBe(false);
  });
});
