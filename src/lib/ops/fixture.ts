import type {
  Automation,
  HostId,
  Run,
  RunResult,
  SettingsGroup,
  Snapshot,
  SourceId,
  StoredSnapshot,
} from "./contract";

const SOURCES: SourceId[] = ["orca", "launchd", "github-actions", "claude-scheduled"];

function buildFictionalGroups(host: HostId): SettingsGroup[] {
  const extraSkill =
    host === "macbook"
      ? [
          {
            name: "fictional-macbook-only-skill",
            summary: "맥북 전용 가상 스킬",
          },
        ]
      : [
          {
            name: "fictional-mini-only-skill",
            summary: "Mac mini 전용 가상 스킬",
          },
        ];
  const extraPlugin =
    host === "macbook"
      ? [
          {
            name: "fictional-macbook-only-plugin",
            summary: "맥북 전용 가상 플러그인",
          },
        ]
      : [];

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
      items: [
        ...extraSkill,
        ...Array.from({ length: 199 }, (_, i) => ({
          name: `fictional-skill-${String(i + 1).padStart(3, "0")}`,
          summary: i % 3 === 0 ? `가상 스킬 기능 설명 ${i + 1}` : null,
        })),
      ],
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
      items: [
        ...extraPlugin,
        ...Array.from({ length: 4 }, (_, i) => ({
          name: `fictional-plugin-${i + 1}`,
          summary: `가상 플러그인 ${i + 1}`,
        })),
      ],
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
  const totalCount = 80;
  const onceStart = host === "macbook" ? 42 : 36;
  const disabledStart = 76;
  const list: Automation[] = [];

  for (let i = 0; i < totalCount; i += 1) {
    const isHighFreq = i < 4;
    const isOnce = i >= onceStart && i < disabledStart;
    const isDisabled = i >= disabledStart;
    const source = SOURCES[i % (host === "macbook" ? 4 : 2)]!;
    const everyMinutes = isHighFreq ? (i % 2 === 0 ? 5 : 15) : null;

    let result: RunResult | null = "success";
    if (host === "macbook" && i === 5) result = "failed";
    else if (host === "mac-mini" && i === 6) result = "failed";
    else if (i === 7) result = "running";
    else if (i === 8) result = null;
    else if (i % 16 === 0) result = "started";
    else if (i % 4 !== 3) result = "skipped";
    else if (i === 15) result = "unknown";

    const runMs = baseMs - (1 + (((i + 1) * 83) % 1440)) * 60_000;
    const recentRuns: Run[] =
      isOnce || result === null
        ? []
        : isHighFreq
          ? Array.from({ length: 14 }, (_, r): Run => {
              const t = baseMs - 60000 - r * (everyMinutes ?? 5) * 60_000;
              const rStatus: RunResult =
                host === "mac-mini" && i === 2 && r === 1
                  ? "failed"
                  : i === 0 && r % 4 === 1
                    ? "started"
                    : r % 4 !== 1
                      ? "skipped"
                      : "success";
              return {
                startedAt: new Date(t).toISOString(),
                finishedAt: rStatus === "started" ? null : new Date(t + 4000).toISOString(),
                result: rStatus,
              };
            })
          : [
              {
                startedAt: new Date(runMs).toISOString(),
                finishedAt:
                  result === "running" || result === "started" || i === 11
                    ? null
                    : new Date(runMs + 18_000).toISOString(),
                result,
              },
            ];

    const name =
      i === 4
        ? `${host}-가상-긴한글작업-주간-지식노트-연결-무결성-점검-및-요약-보고서-생성-자동화-${String(i + 1).padStart(2, "0")}`
        : `${host}-sample-job-${String(i + 1).padStart(2, "0")}`;

    const nextMs = everyMinutes ? baseMs + (everyMinutes - 1) * 60000 : runMs + 86400000;
    const upcomingAt = new Date(nextMs).toISOString();
    const local = new Date(nextMs + 9 * 3600000).toISOString();
    const time = local.slice(11, 16);
    list.push({
      id: (i + 1).toString(16).padStart(16, "0"),
      name,
      source,
      owner: i % 4 === 0 ? `fictional-bot-${(i % 3) + 1}` : null,
      kind: isOnce ? "once" : "recurring",
      enabled: !isDisabled,
      scheduleText: isOnce
        ? `늦어도 ${local.slice(5, 10).replace("-", "/")} ${time}`
        : everyMinutes
          ? `${everyMinutes}분마다`
          : `매일 ${time}`,
      everyMinutes,
      nextRunAt: isDisabled ? null : upcomingAt,
      upcoming: isDisabled
        ? []
        : isOnce || everyMinutes
          ? [upcomingAt]
          : Array.from({ length: 7 }, (_, d) => new Date(nextMs + d * 86400000).toISOString()),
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
    automations: makeAutomations("macbook", nowMs - 22 * 60000),
    settings: {
      revision: "f1a2b3c",
      revisionAt: new Date(nowMs - 3 * 3600_000).toISOString(),
      behindBy: 0,
      dirty: false,
      lastSync: null,
      verify: {
        at: new Date(nowMs - 24 * 60_000).toISOString(),
        ok: 24,
        attention: 1,
        failed: 0,
        unknown: 0,
      },
      roles: ["primary-workstation", "local-dev"],
      groups: buildFictionalGroups("macbook"),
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
    automations: makeAutomations("mac-mini", nowMs - 250 * 60000),
    settings: {
      revision: "d9e8c7b",
      revisionAt: new Date(nowMs - 14 * 3600_000).toISOString(),
      behindBy: 2,
      dirty: true,
      lastSync: {
        at: new Date(nowMs - 5 * 3600_000).toISOString(),
        result: "partial",
      },
      verify: {
        at: new Date(nowMs - 5 * 3600_000).toISOString(),
        ok: 21,
        attention: 2,
        failed: 1,
        unknown: 1,
      },
      roles: ["always-on-runner", "scheduled-worker"],
      groups: buildFictionalGroups("mac-mini"),
    },
  };

  return {
    macbook: {
      storedAt: new Date(nowMs - 21 * 60_000).toISOString(),
      snapshot: macbookSnap,
    },
    "mac-mini": {
      storedAt: new Date(nowMs - 4 * 3600_000 - 9 * 60_000).toISOString(),
      snapshot: macMiniSnap,
    },
  };
}
