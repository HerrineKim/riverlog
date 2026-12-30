import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST as login } from "@/app/api/ops/auth/login/route";
import { POST as logout } from "@/app/api/ops/auth/logout/route";
import { proxy } from "@/proxy";
import { resetLoginRateLimitForTests } from "./auth";
import { createVercelBlobOpsStore, getOpsStore } from "./store";
import { makeFictionalStoreRecords } from "./fixture";

const blob = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn() }));
vi.mock("@vercel/blob", () => blob);
const password = "fictional-password";
function request(origin = "https://example.test", input = password) {
  return new Request("https://example.test/api/ops/auth/login", {
    method: "POST",
    headers: { origin, host: "example.test", "content-type": "application/json" },
    body: JSON.stringify({ password: input }),
  });
}
beforeEach(() => {
  vi.stubEnv("OPS_PASSWORD", password);
  vi.stubEnv("OPS_SESSION_SECRET", "a".repeat(32));
  vi.stubEnv("OPS_LOCAL_STORE_DIR", undefined);
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", undefined);
});
afterEach(() => {
  resetLoginRateLimitForTests();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.resetAllMocks();
});
it("rejects cross-origin login", async () => {
  expect((await login(request("https://other.test"))).status).toBe(403);
});
it("blocks login after five failures", async () => {
  vi.useFakeTimers();
  for (let i = 0; i < 5; i++) {
    const result = login(request(undefined, "wrong"));
    await vi.runAllTimersAsync();
    expect((await result).status).toBe(401);
  }
  expect((await login(request())).status).toBe(429);
});
it("expires the session cookie on logout", async () => {
  const cookie = (await login(request())).cookies.getAll()[0]!;
  expect(cookie.value).toBeTruthy();
  expect((await logout(request())).cookies.get(cookie.name)).toMatchObject({
    value: "",
    maxAge: 0,
  });
});
it("writes private blobs", async () => {
  const record = makeFictionalStoreRecords().macbook;
  await createVercelBlobOpsStore().writeHost("macbook", record);
  expect(blob.put).toHaveBeenCalledWith(
    "ops/macbook.json",
    JSON.stringify(record),
    expect.objectContaining({ access: "private", allowOverwrite: true }),
  );
});
it("bypasses blob cache and validates stored data", async () => {
  const store = createVercelBlobOpsStore();
  blob.get.mockResolvedValueOnce({ stream: new Response("null").body }).mockResolvedValueOnce(null);
  expect(await store.readHost("macbook")).toEqual({ status: "invalid" });
  expect(blob.get).toHaveBeenCalledWith("ops/macbook.json", { access: "private", useCache: false });
  expect(await store.readHost("macbook")).toEqual({ status: "missing" });
});
it("reports blob read errors", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  blob.get.mockRejectedValue(new Error("unavailable"));
  expect(await createVercelBlobOpsStore().readHost("macbook")).toMatchObject({ status: "error" });
});
it("fails closed without storage", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  expect(await getOpsStore().readHost("macbook")).toMatchObject({ status: "error" });
});
it("sets private proxy headers", () => {
  const { headers } = proxy();
  expect(headers.get("cache-control")).toBe("private, no-store");
  expect(headers.get("x-robots-tag")).toBe("noindex, nofollow");
});

it("requires 32 secret characters", async () => {
  vi.stubEnv("OPS_SESSION_SECRET", "🌊".repeat(31));
  expect((await login(request())).status).toBe(503);
});
it("rejects oversized login streams without a length header", async () => {
  expect((await login(request(undefined, "🌊".repeat(1024)))).status).toBe(413);
});
it("ignores local paths on Vercel and logs missing storage", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubEnv("VERCEL", "1");
  vi.stubEnv("OPS_LOCAL_STORE_DIR", "fictional-unused");
  const store = getOpsStore();
  expect(log).toHaveBeenCalledWith("[ops-store] storage not configured");
  expect(await store.readHost("macbook")).toMatchObject({ status: "error" });
});
it("logs the blob error class without trusting message text", async () => {
  class StorageError extends Error {}
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  blob.get.mockRejectedValue(new StorageError("service not found"));
  expect(await createVercelBlobOpsStore().readHost("macbook")).toMatchObject({ status: "error" });
  expect(log).toHaveBeenCalledWith("[ops-store] read failed host=macbook error=StorageError");
});

it("limits concurrent login failures to five", async () => {
  vi.useFakeTimers();
  const pending = Promise.all(Array.from({ length: 30 }, () => login(request(undefined, "wrong"))));
  await vi.runAllTimersAsync();
  const responses = await pending;
  expect(responses.filter((r) => r.status === 401)).toHaveLength(5);
  expect(responses.filter((r) => r.status === 429)).toHaveLength(25);
});

it.each([
  ["null", "InvalidRecord"],
  ["{}", "InvalidRecord"],
  [JSON.stringify({ storedAt: new Date().toISOString(), snapshot: {} }), "InvalidSnapshot"],
  [JSON.stringify(makeFictionalStoreRecords()["mac-mini"]), "HostMismatch"],
])("rejects and logs invalid storage #%#", async (raw, kind) => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  blob.get.mockResolvedValueOnce({ stream: new Response(raw).body });
  expect(await createVercelBlobOpsStore().readHost("macbook")).toEqual({ status: "invalid" });
  expect(log).toHaveBeenCalledExactlyOnceWith(`[ops-store] read failed host=macbook error=${kind}`);
});
