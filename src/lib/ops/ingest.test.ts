import crypto from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { MAX_INGEST_BYTES, type Snapshot } from "./contract";
import { handleIngest } from "./ingest";
import { createMemoryOpsStore } from "./store";

const ORIGINAL_ENV = { ...process.env };
const MACBOOK_TOKEN = "fictional-macbook-token-32bytes";
const MAC_MINI_TOKEN = "fictional-macmini-token-32bytes";

function sha256(s: string): string {
  return crypto.createHash("sha256").update(s, "utf8").digest("hex");
}

function makeSnapshot(host: "macbook" | "mac-mini" = "macbook"): Snapshot {
  return {
    schemaVersion: 1,
    host,
    collectedAt: "2026-12-30T08:00:00+09:00",
    sources: [{ id: "orca", ok: true }],
    automations: [],
    settings: {
      revision: "abc1234",
      revisionAt: "2026-12-30T07:00:00+09:00",
      behindBy: 0,
      dirty: false,
      lastSync: null,
      verify: null,
      roles: ["test-role"],
      groups: [{ id: "skills", items: [] }],
    },
  };
}

function setupTokens() {
  process.env.OPS_INGEST_SHA256_MACBOOK = sha256(MACBOOK_TOKEN);
  process.env.OPS_INGEST_SHA256_MAC_MINI = sha256(MAC_MINI_TOKEN);
}

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
});

describe("handleIngest", () => {
  it("returns 401 when token hash env vars are missing or token does not match", async () => {
    const store = createMemoryOpsStore();
    delete process.env.OPS_INGEST_SHA256_MACBOOK;
    delete process.env.OPS_INGEST_SHA256_MAC_MINI;

    const resMissing = await handleIngest({
      authHeader: `Bearer ${MACBOOK_TOKEN}`,
      rawBody: JSON.stringify(makeSnapshot("macbook")),
      contentLengthHeader: null,
      store,
      nowMs: 1_700_000_000_000,
    });
    expect(resMissing.status).toBe(401);

    setupTokens();
    const resWrong = await handleIngest({
      authHeader: "Bearer wrong-token",
      rawBody: JSON.stringify(makeSnapshot("macbook")),
      contentLengthHeader: null,
      store,
      nowMs: 1_700_000_000_000,
    });
    expect(resWrong.status).toBe(401);
  });

  it("returns 413 when payload exceeds 256KB", async () => {
    setupTokens();
    const store = createMemoryOpsStore();
    const bigBody = "x".repeat(MAX_INGEST_BYTES + 1);
    const res = await handleIngest({
      authHeader: `Bearer ${MACBOOK_TOKEN}`,
      rawBody: bigBody,
      contentLengthHeader: null,
      store,
      nowMs: 1_700_000_000_000,
    });
    expect(res.status).toBe(413);
  });

  it("returns 400 on invalid JSON or unknown fields without echoing body values", async () => {
    setupTokens();
    const store = createMemoryOpsStore();
    const badJson = await handleIngest({
      authHeader: `Bearer ${MACBOOK_TOKEN}`,
      rawBody: "{not-json",
      contentLengthHeader: null,
      store,
      nowMs: 1_700_000_000_000,
    });
    expect(badJson.status).toBe(400);

    const withExtra = { ...makeSnapshot("macbook"), secretLeak: "DO_NOT_ECHO" };
    const extraRes = await handleIngest({
      authHeader: `Bearer ${MACBOOK_TOKEN}`,
      rawBody: JSON.stringify(withExtra),
      contentLengthHeader: null,
      store,
      nowMs: 1_700_000_000_000,
    });
    expect(extraRes.status).toBe(400);
    if (extraRes.status !== 204) {
      expect(extraRes.error).not.toContain("DO_NOT_ECHO");
    }
  });

  it("returns 403 when token host does not match payload host", async () => {
    setupTokens();
    const store = createMemoryOpsStore();
    const res = await handleIngest({
      authHeader: `Bearer ${MACBOOK_TOKEN}`,
      rawBody: JSON.stringify(makeSnapshot("mac-mini")),
      contentLengthHeader: null,
      store,
      nowMs: 1_700_000_000_000,
    });
    expect(res.status).toBe(403);
  });

  it("enforces 20-minute per-host rate limit and returns 204 on success", async () => {
    setupTokens();
    const store = createMemoryOpsStore();
    const t0 = 1_700_000_000_000;

    const first = await handleIngest({
      authHeader: `Bearer ${MACBOOK_TOKEN}`,
      rawBody: JSON.stringify(makeSnapshot("macbook")),
      contentLengthHeader: null,
      store,
      nowMs: t0,
    });
    expect(first.status).toBe(204);

    const tooSoon = await handleIngest({
      authHeader: `Bearer ${MACBOOK_TOKEN}`,
      rawBody: JSON.stringify(makeSnapshot("macbook")),
      contentLengthHeader: null,
      store,
      nowMs: t0 + 19 * 60 * 1000,
    });
    expect(tooSoon.status).toBe(429);

    const otherHost = await handleIngest({
      authHeader: `Bearer ${MAC_MINI_TOKEN}`,
      rawBody: JSON.stringify(makeSnapshot("mac-mini")),
      contentLengthHeader: null,
      store,
      nowMs: t0 + 1000,
    });
    expect(otherHost.status).toBe(204);

    const after20Min = await handleIngest({
      authHeader: `Bearer ${MACBOOK_TOKEN}`,
      rawBody: JSON.stringify(makeSnapshot("macbook")),
      contentLengthHeader: null,
      store,
      nowMs: t0 + 20 * 60 * 1000,
    });
    expect(after20Min.status).toBe(204);
  });

  it("returns 500 when storage read or write fails", async () => {
    setupTokens();
    const brokenStore = {
      async readHost() {
        return { status: "error" as const, message: "Storage read failed" };
      },
      async writeHost() {
        throw new Error("Storage write failed");
      },
    };
    const res = await handleIngest({
      authHeader: `Bearer ${MACBOOK_TOKEN}`,
      rawBody: JSON.stringify(makeSnapshot("macbook")),
      contentLengthHeader: null,
      store: brokenStore,
      nowMs: 1_700_000_000_000,
    });
    expect(res.status).toBe(500);
  });
});
