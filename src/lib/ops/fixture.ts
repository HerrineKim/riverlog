import type {
  Automation,
  HostId,
  RunResult,
  SettingsGroup,
  Snapshot,
  SourceId,
  StoredSnapshot,
} from "./contract";

const SOURCES: SourceId[] = ["orca", "launchd", "github-actions", "claude-scheduled"];

function buildFictionalGroups(): SettingsGroup[] {
  return [
    {
      id: "rules",
      items: Array.from({ length: 8 }, (_, i) => ({
        name: `fictional-rule-${String(i + 1).padStart(2, "0")}`,
        summary: `가상 규칙 요약 ${i + 1}`,
      })),
    },
    {
      id: "guides",
      items: Array.from({ length: 6 }, (_, i) => ({
        name: `fictional-guide-${String(i + 1).padStart(2, "0")}`,
        summary: `가상 가이드 설명 ${i + 1}`,
      })),
    },
    {
      id: "skills",
      items: Array.from({ length: 200 }, (_, i) => ({
        name: `fictional-skill-${String(i + 1).padStart(3, "0")}`,
        summary: i % 3 === 0 ? `가상 스킬 기능 설명 ${i + 1}` : null,
      })),
    },
    {
      id: "bots",
      items: Array.from({ length: 5 }, (_, i) => ({
        name: `fictional-bot-${i + 1}`,
        summary: `가상 봇 역할 ${i + 1}`,
      })),
    },
    {
      id: "plugins",
      items: Array.from({ length: 4 }, (_, i) => ({
        name: `fictional-plugin-${i + 1}`,
        summary: `가상 플러그인 ${i + 1}`,
      })),
    },
    {
      id: "commands",
      items: Array.from({ length: 10 }, (_, i) => ({
        name: `fictional-cmd-${i + 1}`,
        summary: null,
      })),
    },
  ];
}

function makeAutomations(host: HostId, baseMs: number): Automation[] {
  const list: Automation[] = [];
  for (let i = 0; i < 80; i += 1) {
    const isHighFreq = i < 6;
    const isOnce = i >= 68 && i < 74;
    const isDisabled = i >= 74;
    const source = SOURCES[i % SOURCES.length]!;
    const everyMinutes = isHighFreq ? (i % 2 === 0 ? 5 : 15) : null;

    let result: RunResult = "success";
    if (host === "macbook" && i === 7) result = "failed";
    else if (host === "mac-mini" && i === 12) result = "failed";
    else if (i === 15) result = "running";
    else if (i === 19) result = "started";
    else if (i === 23) result = "skipped";
    else if (i === 27) result = "unknown";

    const runMs = baseMs - ((i * 23) % 1320) * 60_000;
    const recentRuns = isOnce
      ? []
      : isHighFreq
        ? Array.from({ length: 14 }, (_, r) => {
            const t = baseMs - r * (everyMinutes ?? 5) * 60_000;
            const rStatus: RunResult = host === "mac-mini" && i === 2 && r === 4 ? "failed" : "success";
            return {
              startedAt: new Date(t).toISOString(),
              finishedAt: new Date(t + 4000).toISOString(),
              result: rStatus,
            };
          })
        : [
            {
              startedAt: new Date(runMs).toISOString(),
              finishedAt:
                result === "running" || result === "started" || i === 9
                  ? null
                  : new Date(runMs + 18_000).toISOString(),
              result,
            },
          ];

    list.push({
      id: `${host}-auto-${String(i + 1).padStart(3, "0")}`,
      name: `${host}-sample-job-${String(i + 1).padStart(2, "0")}`,
      source,
      owner: i % 4 === 0 ? `fictional-bot-${(i % 3) + 1}` : null,
      kind: isOnce ? "once" : i % 11 === 0 ? "event" : i % 17 === 0 ? "always-on" : "recurring",
      enabled: !isDisabled,
      scheduleText: isOnce
        ? "내일 09:00 한 번"
        : isHighFreq
          ? `${everyMinutes}분마다`
          : `매일 ${String((i * 3) % 24).padStart(2, "0")}:${String((i * 7) % 60).padStart(2, "0")}`,
      everyMinutes,
      nextRunAt: isDisabled ? null : new Date(baseMs + ((i + 1) * 15) * 60_000).toISOString(),
      upcoming: isDisabled ? [] : [new Date(baseMs + ((i + 1) * 15) * 60_000).toISOString()],
      lastRun: recentRuns[0] ?? null,
      recentRuns,
    });
  }
  return list;
}

export function makeFictionalStoreRecords(nowMs = Date.now()): Record<HostId, StoredSnapshot> {
  const macbookSnap: Snapshot = {
    schemaVersion: 1,
    host: "macbook",
    collectedAt: new Date(nowMs - 22 * 60_000).toISOString(),
    sources: [
      { id: "orca", ok: true },
      { id: "launchd", ok: true },
      { id: "github-actions", ok: true },
      { id: "claude-scheduled", ok: true },
    ],
    automations: makeAutomations("macbook", nowMs),
    settings: {
      revision: "f1a2b3c",
      revisionAt: new Date(nowMs - 3 * 3600_000).toISOString(),
      behindBy: 0,
      dirty: false,
      lastSync: null,
      verify: { at: new Date(nowMs - 24 * 60_000).toISOString(), ok: 24, attention: 1, failed: 0, unknown: 0 },
      roles: ["primary-workstation", "local-dev"],
      groups: buildFictionalGroups(),
    },
  };

  const macMiniSnap: Snapshot = {
    schemaVersion: 1,
    host: "mac-mini",
    collectedAt: new Date(nowMs - 4 * 3600_000 - 10 * 60_000).toISOString(),
    sources: [
      { id: "orca", ok: true },
      { id: "launchd", ok: true },
      { id: "claude-scheduled", ok: false },
    ],
    automations: makeAutomations("mac-mini", nowMs),
    settings: {
      revision: "d9e8c7b",
      revisionAt: new Date(nowMs - 14 * 3600_000).toISOString(),
      behindBy: 2,
      dirty: true,
      lastSync: { at: new Date(nowMs - 5 * 3600_000).toISOString(), result: "partial" },
      verify: { at: new Date(nowMs - 5 * 3600_000).toISOString(), ok: 21, attention: 2, failed: 1, unknown: 1 },
      roles: ["always-on-runner", "scheduled-worker"],
      groups: buildFictionalGroups(),
    },
  };

  return {
    macbook: { storedAt: new Date(nowMs - 21 * 60_000).toISOString(), snapshot: macbookSnap },
    "mac-mini": { storedAt: new Date(nowMs - 4 * 3600_000 - 9 * 60_000).toISOString(), snapshot: macMiniSnap },
  };
}
