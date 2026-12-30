import { authenticateIngestToken } from "./auth";
import { MAX_INGEST_BYTES, validateSnapshot } from "./contract";
import type { OpsStore } from "./store";

const TWENTY_MINUTES_MS = 20 * 60 * 1000;

export type IngestParams = {
  authHeader: string | null;
  rawBody: string;
  contentLengthHeader: string | null;
  store: OpsStore;
  nowMs?: number;
};

export type IngestResult =
  | { status: 204 }
  | { status: 400 | 401 | 403 | 413 | 429 | 500; error: string };

export async function handleIngest({
  authHeader,
  rawBody,
  contentLengthHeader,
  store,
  nowMs = Date.now(),
}: IngestParams): Promise<IngestResult> {
  const tokenHost = authenticateIngestToken(authHeader);
  if (!tokenHost) {
    return { status: 401, error: "Unauthorized" };
  }

  if (contentLengthHeader) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > MAX_INGEST_BYTES) {
      return { status: 413, error: "Payload too large" };
    }
  }

  if (Buffer.byteLength(rawBody, "utf8") > MAX_INGEST_BYTES) {
    return { status: 413, error: "Payload too large" };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return { status: 400, error: "Invalid JSON" };
  }

  const validated = validateSnapshot(parsed);
  if (!validated.ok) {
    return { status: 400, error: validated.error };
  }

  if (validated.data.host !== tokenHost) {
    return { status: 403, error: "Host mismatch" };
  }

  if (Date.parse(validated.data.collectedAt) > nowMs + 10 * 60_000) {
    return { status: 400, error: "Invalid collectedAt" };
  }

  const existing = await store.readHost(tokenHost);
  if (existing.status === "error") {
    return { status: 500, error: "Storage error" };
  }
  if (existing.status === "ok") {
    const lastStoredMs = Date.parse(existing.record.storedAt);
    if (Number.isFinite(lastStoredMs) && nowMs - lastStoredMs < TWENTY_MINUTES_MS) {
      return { status: 429, error: "Too many requests" };
    }
  }

  try {
    await store.writeHost(tokenHost, {
      storedAt: new Date(nowMs).toISOString(),
      snapshot: validated.data,
    });
  } catch {
    return { status: 500, error: "Storage error" };
  }

  return { status: 204 };
}
