import { afterEach, describe, expect, it, vi } from "vitest";
import { adminFetch, errorMessage } from "./client";

const hasSha = (data: unknown): data is { sha: string } => typeof data === "object" && data !== null && "sha" in data && typeof data.sha === "string";

const respond = (status: number, body: string) => vi.stubGlobal("fetch", vi.fn(async () => new Response(body, { status })));

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("adminFetch", () => {
  it("shouldReturnTheParsedBodyOnSuccess", async () => {
    respond(200, JSON.stringify({ sha: "abc" }));
    await expect(adminFetch("/api/admin/books/x", { method: "GET" }, hasSha)).resolves.toEqual({ sha: "abc" });
  });

  it("shouldRejectASuccessfulReplyThatFailsTheGuard", async () => {
    respond(200, JSON.stringify({ sha: 1 }));
    await expect(adminFetch("/api/admin/books/x", { method: "GET" }, hasSha)).rejects.toThrow("서버 응답을 읽지 못했습니다.");
    respond(200, "<!doctype html>");
    await expect(adminFetch("/api/admin/books/x", { method: "GET" }, hasSha)).rejects.toThrow("서버 응답을 읽지 못했습니다.");
  });

  it("shouldResolveWithTheUncheckedBodyWhenNoGuardIsGiven", async () => {
    respond(200, JSON.stringify({ ok: true }));
    await expect(adminFetch("/api/admin/books/x", { method: "DELETE" })).resolves.toEqual({ ok: true });
    respond(200, "");
    await expect(adminFetch("/api/admin/books/x", { method: "DELETE" })).resolves.toEqual({});
  });

  it("shouldThrowTheServersErrorMessage", async () => {
    respond(409, JSON.stringify({ error: "다른 곳에서 먼저 수정됐습니다." }));
    await expect(adminFetch("/api/admin/books/x", { method: "PATCH", body: {} })).rejects.toThrow("다른 곳에서 먼저 수정됐습니다.");
  });

  it("shouldFallBackToTheStatusWhenTheBodyHasNoUsableMessage", async () => {
    respond(500, "Internal Server Error");
    await expect(adminFetch("/api/admin/books", { method: "POST", body: {} })).rejects.toThrow("요청에 실패했습니다 (500).");
    respond(502, JSON.stringify({ error: { code: 1 } }));
    await expect(adminFetch("/api/admin/books", { method: "POST", body: {} })).rejects.toThrow("요청에 실패했습니다 (502).");
    respond(400, JSON.stringify({ error: "" }));
    await expect(adminFetch("/api/admin/books", { method: "POST", body: {} })).rejects.toThrow("요청에 실패했습니다 (400).");
  });
});

describe("errorMessage", () => {
  it("shouldUseTheMessageOfAnError", () => {
    expect(errorMessage(new TypeError("Failed to fetch"))).toBe("Failed to fetch");
  });

  it("shouldGiveAReadableMessageForAnythingElse", () => {
    expect(errorMessage("boom")).toBe("요청에 실패했습니다.");
    expect(errorMessage(undefined)).toBe("요청에 실패했습니다.");
    expect(errorMessage(new Error(""))).toBe("요청에 실패했습니다.");
  });
});
