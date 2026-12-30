import { makeFictionalStoreRecords } from "./fixture";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as ingestPost } from "@/app/api/ops/ingest/route";
import { MAX_INGEST_BYTES, type Snapshot } from "./contract";
import { handleIngest } from "./ingest";
import { createFileOpsStore, createMemoryOpsStore } from "./store";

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
      nowMs: Date.parse(makeSnapshot().collectedAt),
    });
    expect(resMissing.status).toBe(401);

    setupTokens();
    const resWrong = await handleIngest({
      authHeader: "Bearer wrong-token",
      rawBody: JSON.stringify(makeSnapshot("macbook")),
      contentLengthHeader: null,
      store,
      nowMs: Date.parse(makeSnapshot().collectedAt),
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
      nowMs: Date.parse(makeSnapshot().collectedAt),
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
      nowMs: Date.parse(makeSnapshot().collectedAt),
    });
    expect(badJson.status).toBe(400);

    const withExtra = { ...makeSnapshot("macbook"), secretLeak: "DO_NOT_ECHO" };
    const extraRes = await handleIngest({
      authHeader: `Bearer ${MACBOOK_TOKEN}`,
      rawBody: JSON.stringify(withExtra),
      contentLengthHeader: null,
      store,
      nowMs: Date.parse(makeSnapshot().collectedAt),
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
      nowMs: Date.parse(makeSnapshot().collectedAt),
    });
    expect(res.status).toBe(403);
  });

  it("enforces 20-minute per-host rate limit and returns 204 on success", async () => {
    setupTokens();
    const store = createMemoryOpsStore();
    const t0 = Date.parse(makeSnapshot().collectedAt);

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
      rawBody: JSON.stringify({
        ...makeSnapshot("mac-mini"),
        sources: [
          { id: "orca", ok: true },
          { id: "launchd", ok: true },
          { id: "claude-scheduled", ok: true },
        ],
      }),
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
      nowMs: Date.parse(makeSnapshot().collectedAt),
    });
    expect(res.status).toBe(500);
  });
});

describe("/api/ops/ingest POST route", () => {
  it("authenticates before reading request body stream", async () => {
    setupTokens();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array([1, 2, 3]));
        controller.close();
      },
    });
    const getReaderSpy = vi.spyOn(stream, "getReader");
    const req = new Request("http://localhost/api/ops/ingest", {
      method: "POST",
      headers: { authorization: "Bearer invalid-token" },
      body: stream,
      duplex: "half",
    } as RequestInit);

    const res = await ingestPost(req);
    expect(res.status).toBe(401);
    expect(getReaderSpy).not.toHaveBeenCalled();
  });

  it("aborts reading stream when payload exceeds 256KB", async () => {
    setupTokens();
    let chunksPulled = 0;
    const chunk = new Uint8Array(64 * 1024);
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        chunksPulled += 1;
        controller.enqueue(chunk);
        if (chunksPulled >= 10) controller.close();
      },
    });
    const req = new Request("http://localhost/api/ops/ingest", {
      method: "POST",
      headers: { authorization: `Bearer ${MACBOOK_TOKEN}` },
      body: stream,
      duplex: "half",
    } as RequestInit);

    const res = await ingestPost(req);
    expect(res.status).toBe(413);
    expect(chunksPulled).toBeLessThan(10);
  });
});

describe("createFileOpsStore error logging", () => {
  it("logs only error kind and host without secrets or URLs", async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "ops-store-err-"));
    const badFilePath = path.join(tmpDir, "macbook.json");
    await fs.writeFile(badFilePath, "{broken-json", "utf8");

    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const store = createFileOpsStore(tmpDir);
      const res = await store.readHost("macbook");
      expect(res.status).toBe("invalid");
      expect(spy).toHaveBeenCalledTimes(1);
      const logged = String(spy.mock.calls[0]?.[0] ?? "");
      expect(logged).toContain("host=macbook");
      expect(logged).toContain("error=SyntaxError");
      expect(logged).not.toContain("broken-json");
      expect(logged).not.toContain(tmpDir);
    } finally {
      spy.mockRestore();
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });
});

it("accepts 160 Unicode code points and rejects 161", async () => {
  setupTokens();
  const snapshot = makeSnapshot();
  for (const length of [160, 161]) {
    snapshot.settings.groups[0]!.items = [{ name: "sample", summary: "🌊".repeat(length) }];
    const result = await handleIngest({
      authHeader: `Bearer ${MACBOOK_TOKEN}`,
      rawBody: JSON.stringify(snapshot),
      contentLengthHeader: null,
      store: createMemoryOpsStore(),
      nowMs: Date.parse(snapshot.collectedAt),
    });
    expect(result.status).toBe(length === 160 ? 204 : 400);
  }
});

it.each(["", "{", "null", "{}", '{"storedAt":"bad","snapshot":{}}'])(
  "repairs invalid storage %j",
  async (raw) => {
    setupTokens();
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "ops-invalid-"));
    try {
      const store = createFileOpsStore(dir);
      await fs.writeFile(path.join(dir, "macbook.json"), raw);
      expect(await store.readHost("macbook")).toEqual({ status: "invalid" });
      const snapshot = makeSnapshot();
      expect(
        await handleIngest({
          authHeader: `Bearer ${MACBOOK_TOKEN}`,
          rawBody: JSON.stringify(snapshot),
          contentLengthHeader: null,
          store,
          nowMs: Date.parse(snapshot.collectedAt),
        }),
      ).toEqual({ status: 204 });
      expect(await store.readHost("macbook")).toMatchObject({ status: "ok", record: { snapshot } });
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  },
);

it.each([600000, 600001])("bounds clock skew at %i ms", async (skew) => {
  setupTokens();
  const snapshot = makeSnapshot();
  const result = await handleIngest({
    authHeader: `Bearer ${MACBOOK_TOKEN}`,
    rawBody: JSON.stringify(snapshot),
    contentLengthHeader: null,
    store: createMemoryOpsStore(),
    nowMs: Date.parse(snapshot.collectedAt) - skew,
  });
  expect(result.status).toBe(skew === 600000 ? 204 : 400);
});

it("never overwrites after a read error", async () => {
  setupTokens();
  const snapshot = makeSnapshot();
  const writeHost = vi.fn();
  const result = await handleIngest({
    authHeader: `Bearer ${MACBOOK_TOKEN}`,
    rawBody: JSON.stringify(snapshot),
    contentLengthHeader: null,
    store: { readHost: async () => ({ status: "error", message: "unavailable" }), writeHost },
    nowMs: Date.parse(snapshot.collectedAt),
  });
  expect(result.status).toBe(500);
  expect(writeHost).not.toHaveBeenCalled();
});

it.each(["duplicate id", "duplicate source", "empty sources", "invalid date"])(
  "rejects %s",
  async (kind) => {
    setupTokens();
    const snapshot = makeSnapshot();
    if (kind === "duplicate id") {
      const job = makeFictionalStoreRecords().macbook.snapshot.automations[0]!;
      snapshot.automations = [job, job];
    }
    if (kind === "duplicate source") snapshot.sources.push(snapshot.sources[0]!);
    if (kind === "empty sources") snapshot.sources = [];
    if (kind === "invalid date") snapshot.collectedAt = "2026-02-31T12:00:00+09:00";
    const result = await handleIngest({
      authHeader: `Bearer ${MACBOOK_TOKEN}`,
      rawBody: JSON.stringify(snapshot),
      contentLengthHeader: null,
      store: createMemoryOpsStore(),
      nowMs: Date.parse(makeSnapshot().collectedAt),
    });
    expect(result.status).toBe(400);
  },
);
