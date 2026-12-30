import { isRecord } from "@/lib/guards";

export const MAX_INGEST_BYTES = 256 * 1024;

export type HostId = "macbook" | "mac-mini";
export type SourceId = "orca" | "launchd" | "github-actions" | "claude-scheduled";
export type AutomationKind = "recurring" | "once" | "event" | "always-on";
export type RunResult = "success" | "failed" | "running" | "started" | "skipped" | "unknown";
export type SettingsGroupId = "rules" | "guides" | "skills" | "bots" | "plugins" | "commands";
export type SyncResult = "success" | "failed" | "partial";

export type Source = {
  id: SourceId;
  ok: boolean;
};

export type Run = {
  startedAt: string;
  finishedAt: string | null;
  result: RunResult;
};

export type Automation = {
  id: string;
  name: string;
  source: SourceId;
  owner: string | null;
  kind: AutomationKind;
  enabled: boolean;
  scheduleText: string | null;
  everyMinutes: number | null;
  nextRunAt: string | null;
  upcoming: string[];
  lastRun: Run | null;
  recentRuns: Run[];
};

export type SettingsItem = {
  name: string;
  summary: string | null;
};

export type SettingsGroup = {
  id: SettingsGroupId;
  items: SettingsItem[];
};

export type Settings = {
  revision: string;
  revisionAt: string;
  behindBy: number | null;
  dirty: boolean;
  lastSync: { at: string; result: SyncResult } | null;
  verify: { at: string; ok: number; attention: number; failed: number; unknown: number } | null;
  roles: string[];
  groups: SettingsGroup[];
};

export type Snapshot = {
  schemaVersion: 1;
  host: HostId;
  collectedAt: string;
  sources: Source[];
  automations: Automation[];
  settings: Settings;
};

export type StoredSnapshot = {
  storedAt: string;
  snapshot: Snapshot;
};

const HOSTS = new Set<string>(["macbook", "mac-mini"]);
const SOURCES = new Set<string>(["orca", "launchd", "github-actions", "claude-scheduled"]);
const KINDS = new Set<string>(["recurring", "once", "event", "always-on"]);
const RESULTS = new Set<string>(["success", "failed", "running", "started", "skipped", "unknown"]);
const SYNC_RESULTS = new Set<string>(["success", "failed", "partial"]);
const GROUP_IDS = new Set<string>(["rules", "guides", "skills", "bots", "plugins", "commands"]);

const ISO_TZ_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

function hasOnlyKeys(obj: Record<string, unknown>, allowed: readonly string[]): boolean {
  const allowedSet = new Set(allowed);
  for (const key of Object.keys(obj)) {
    if (!allowedSet.has(key)) return false;
  }
  for (const key of allowed) {
    if (!(key in obj)) return false;
  }
  return true;
}

export function isIsoWithTimezone(value: unknown): value is string {
  if (
    typeof value !== "string" ||
    value.length > 64 ||
    !ISO_TZ_RE.test(value) ||
    !Number.isFinite(Date.parse(value))
  )
    return false;
  const date = value.slice(0, 10);
  return new Date(date).toISOString().slice(0, 10) === date && value.slice(11, 13) !== "24";
}

function isBoundedString(value: unknown, maxLen: number): value is string {
  return typeof value === "string" && [...value].length <= maxLen;
}

function isNullableBoundedString(value: unknown, maxLen: number): value is string | null {
  return value === null || isBoundedString(value, maxLen);
}

function isNonNegativeInt(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function validateRun(raw: unknown): raw is Run {
  if (!isRecord(raw)) return false;
  if (!hasOnlyKeys(raw, ["startedAt", "finishedAt", "result"])) return false;
  if (!isIsoWithTimezone(raw.startedAt)) return false;
  if (raw.finishedAt !== null && !isIsoWithTimezone(raw.finishedAt)) return false;
  if (typeof raw.result !== "string" || !RESULTS.has(raw.result)) return false;
  return true;
}

function validateSource(raw: unknown): raw is Source {
  if (!isRecord(raw)) return false;
  if (!hasOnlyKeys(raw, ["id", "ok"])) return false;
  if (typeof raw.id !== "string" || !SOURCES.has(raw.id)) return false;
  if (typeof raw.ok !== "boolean") return false;
  return true;
}

function validateAutomation(raw: unknown): raw is Automation {
  if (!isRecord(raw)) return false;
  if (
    !hasOnlyKeys(raw, [
      "id",
      "name",
      "source",
      "owner",
      "kind",
      "enabled",
      "scheduleText",
      "everyMinutes",
      "nextRunAt",
      "upcoming",
      "lastRun",
      "recentRuns",
    ])
  ) {
    return false;
  }
  if (!isBoundedString(raw.id, 64) || raw.id.length === 0) return false;
  if (!isBoundedString(raw.name, 120) || raw.name.length === 0) return false;
  if (typeof raw.source !== "string" || !SOURCES.has(raw.source)) return false;
  if (!isNullableBoundedString(raw.owner, 60)) return false;
  if (typeof raw.kind !== "string" || !KINDS.has(raw.kind)) return false;
  if (typeof raw.enabled !== "boolean") return false;
  if (!isNullableBoundedString(raw.scheduleText, 80)) return false;
  if (
    raw.everyMinutes !== null &&
    (typeof raw.everyMinutes !== "number" ||
      !Number.isFinite(raw.everyMinutes) ||
      raw.everyMinutes <= 0)
  ) {
    return false;
  }
  if (raw.nextRunAt !== null && !isIsoWithTimezone(raw.nextRunAt)) return false;
  if (
    !Array.isArray(raw.upcoming) ||
    raw.upcoming.length > 28 ||
    !raw.upcoming.every(isIsoWithTimezone)
  ) {
    return false;
  }
  if (raw.lastRun !== null && !validateRun(raw.lastRun)) return false;
  if (
    !Array.isArray(raw.recentRuns) ||
    raw.recentRuns.length > 14 ||
    !raw.recentRuns.every(validateRun)
  ) {
    return false;
  }
  return true;
}

function validateSettingsItem(raw: unknown): raw is SettingsItem {
  if (!isRecord(raw)) return false;
  if (!hasOnlyKeys(raw, ["name", "summary"])) return false;
  if (!isBoundedString(raw.name, 80) || raw.name.length === 0) return false;
  if (!isNullableBoundedString(raw.summary, 160)) return false;
  return true;
}

function validateSettingsGroup(raw: unknown): raw is SettingsGroup {
  if (!isRecord(raw)) return false;
  if (!hasOnlyKeys(raw, ["id", "items"])) return false;
  if (typeof raw.id !== "string" || !GROUP_IDS.has(raw.id)) return false;
  if (
    !Array.isArray(raw.items) ||
    raw.items.length > 400 ||
    !raw.items.every(validateSettingsItem)
  ) {
    return false;
  }
  return true;
}

function validateSettings(raw: unknown): raw is Settings {
  if (!isRecord(raw)) return false;
  if (
    !hasOnlyKeys(raw, [
      "revision",
      "revisionAt",
      "behindBy",
      "dirty",
      "lastSync",
      "verify",
      "roles",
      "groups",
    ])
  ) {
    return false;
  }
  if (!isBoundedString(raw.revision, 64) || raw.revision.length === 0) return false;
  if (!isIsoWithTimezone(raw.revisionAt)) return false;
  if (raw.behindBy !== null && !isNonNegativeInt(raw.behindBy)) return false;
  if (typeof raw.dirty !== "boolean") return false;
  if (raw.lastSync !== null) {
    if (!isRecord(raw.lastSync) || !hasOnlyKeys(raw.lastSync, ["at", "result"])) return false;
    if (!isIsoWithTimezone(raw.lastSync.at)) return false;
    if (typeof raw.lastSync.result !== "string" || !SYNC_RESULTS.has(raw.lastSync.result))
      return false;
  }
  if (raw.verify !== null) {
    if (
      !isRecord(raw.verify) ||
      !hasOnlyKeys(raw.verify, ["at", "ok", "attention", "failed", "unknown"])
    ) {
      return false;
    }
    if (!isIsoWithTimezone(raw.verify.at)) return false;
    if (
      !isNonNegativeInt(raw.verify.ok) ||
      !isNonNegativeInt(raw.verify.attention) ||
      !isNonNegativeInt(raw.verify.failed) ||
      !isNonNegativeInt(raw.verify.unknown)
    ) {
      return false;
    }
  }
  if (
    !Array.isArray(raw.roles) ||
    raw.roles.length > 20 ||
    !raw.roles.every((r) => isBoundedString(r, 80) && r.length > 0)
  ) {
    return false;
  }
  if (
    !Array.isArray(raw.groups) ||
    raw.groups.length > 6 ||
    !raw.groups.every(validateSettingsGroup)
  ) {
    return false;
  }
  return true;
}

export function validateSnapshot(
  raw: unknown,
): { ok: true; data: Snapshot } | { ok: false; error: string } {
  if (!isRecord(raw)) return { ok: false, error: "Invalid snapshot payload" };
  if (
    !hasOnlyKeys(raw, [
      "schemaVersion",
      "host",
      "collectedAt",
      "sources",
      "automations",
      "settings",
    ])
  ) {
    return { ok: false, error: "Invalid snapshot fields" };
  }
  if (raw.schemaVersion !== 1) return { ok: false, error: "Unsupported schema version" };
  if (typeof raw.host !== "string" || !HOSTS.has(raw.host))
    return { ok: false, error: "Invalid host" };
  if (!isIsoWithTimezone(raw.collectedAt)) return { ok: false, error: "Invalid collectedAt" };
  if (
    !Array.isArray(raw.sources) ||
    raw.sources.length === 0 ||
    raw.sources.length > 4 ||
    !raw.sources.every(validateSource) ||
    new Set(raw.sources.map((s) => s.id)).size !== raw.sources.length
  ) {
    return { ok: false, error: "Invalid sources" };
  }
  if (
    !Array.isArray(raw.automations) ||
    raw.automations.length > 300 ||
    !raw.automations.every(validateAutomation) ||
    new Set(raw.automations.map((a) => a.id)).size !== raw.automations.length
  ) {
    return { ok: false, error: "Invalid automations" };
  }
  if (!validateSettings(raw.settings)) {
    return { ok: false, error: "Invalid settings" };
  }
  return { ok: true, data: raw as Snapshot };
}
