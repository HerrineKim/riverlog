import crypto from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import {
  authenticateIngestToken,
  checkLoginRateLimit,
  createSessionToken,
  getCookieConfig,
  isOpsAuthConfigured,
  isSameOriginPost,
  recordLoginFailure,
  resetLoginRateLimitForTests,
  verifyOpsPassword,
  verifySessionToken,
} from "./auth";

const ORIGINAL_ENV = { ...process.env };

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
  resetLoginRateLimitForTests();
});

describe("ops auth configuration and password verification", () => {
  it("closes login when OPS_PASSWORD or OPS_SESSION_SECRET is missing or password is under 16 chars", () => {
    delete process.env.OPS_PASSWORD;
    delete process.env.OPS_SESSION_SECRET;
    expect(isOpsAuthConfigured()).toBe(false);
    expect(verifyOpsPassword("anything")).toBe(false);

    process.env.OPS_PASSWORD = "short-password";
    process.env.OPS_SESSION_SECRET = "x".repeat(32);
    expect(isOpsAuthConfigured()).toBe(false);
    expect(verifyOpsPassword("short-password")).toBe(false);

    process.env.OPS_PASSWORD = "1234567890123456";
    expect(isOpsAuthConfigured()).toBe(true);
    expect(verifyOpsPassword("1234567890123456")).toBe(true);
    expect(verifyOpsPassword("wrong")).toBe(false);
  });
});

describe("session token signing and verification", () => {
  it("creates and verifies a 30-day signed session token", () => {
    process.env.OPS_PASSWORD = "correct-horse-battery-staple";
    process.env.OPS_SESSION_SECRET = "fictional-super-secret-signing-key";
    const now = 1_700_000_000_000;
    const token = createSessionToken(now);
    expect(token).not.toBeNull();
    expect(verifySessionToken(token!, now + 1000)).toBe(true);
    expect(verifySessionToken(token!, now + 30 * 24 * 60 * 60 * 1000 + 1)).toBe(false);
  });

  it("rejects tampered tokens", () => {
    process.env.OPS_PASSWORD = "correct-horse-battery-staple";
    process.env.OPS_SESSION_SECRET = "fictional-super-secret-signing-key";
    const now = 1_700_000_000_000;
    const token = createSessionToken(now)!;
    const [payload, sig] = token.split(".");
    const tampered = `${payload}.${sig!.slice(0, -2)}aa`;
    expect(verifySessionToken(tampered, now + 1000)).toBe(false);
    expect(verifySessionToken("invalid", now)).toBe(false);
  });

  it("invalidates previous cookies when OPS_PASSWORD changes", () => {
    process.env.OPS_PASSWORD = "first-password-16chars";
    process.env.OPS_SESSION_SECRET = "fictional-super-secret-signing-key";
    const now = 1_700_000_000_000;
    const token = createSessionToken(now)!;
    expect(verifySessionToken(token, now + 1000)).toBe(true);

    process.env.OPS_PASSWORD = "second-password-16chars";
    expect(verifySessionToken(token, now + 1000)).toBe(false);
  });
});

describe("cookie config, same-origin POST, and rate limiting", () => {
  it("uses __Host- prefix and Secure on HTTPS, and ops_session without Secure on local HTTP", () => {
    const httpsCookie = getCookieConfig(true);
    expect(httpsCookie.name).toBe("__Host-ops_session");
    expect(httpsCookie.secure).toBe(true);
    expect(httpsCookie.httpOnly).toBe(true);
    expect(httpsCookie.sameSite).toBe("lax");
    expect(httpsCookie.path).toBe("/");
    expect(httpsCookie.maxAge).toBe(30 * 24 * 60 * 60);

    const httpCookie = getCookieConfig(false);
    expect(httpCookie.name).toBe("ops_session");
    expect(httpCookie.secure).toBe(false);
    expect(httpCookie.httpOnly).toBe(true);
    expect(httpCookie.sameSite).toBe("lax");
  });

  it("validates same-origin POST headers", () => {
    const good = new Headers({ origin: "https://riverlog.me", host: "riverlog.me" });
    expect(isSameOriginPost(good)).toBe(true);

    const badOrigin = new Headers({ origin: "https://evil.example", host: "riverlog.me" });
    expect(isSameOriginPost(badOrigin)).toBe(false);

    const missingOrigin = new Headers({ host: "riverlog.me" });
    expect(isSameOriginPost(missingOrigin)).toBe(false);

    const crossSite = new Headers({
      origin: "https://riverlog.me",
      host: "riverlog.me",
      "sec-fetch-site": "cross-site",
    });
    expect(isSameOriginPost(crossSite)).toBe(false);
  });

  it("blocks after repeated login failures within window", () => {
    const now = 1_700_000_000_000;
    expect(checkLoginRateLimit("1.2.3.4", now).allowed).toBe(true);
    for (let i = 0; i < 5; i += 1) {
      recordLoginFailure("1.2.3.4", now + i * 1000);
    }
    expect(checkLoginRateLimit("1.2.3.4", now + 6000).allowed).toBe(false);
    expect(checkLoginRateLimit("1.2.3.4", now + 16 * 60 * 1000).allowed).toBe(true);
  });
});

describe("authenticateIngestToken", () => {
  it("rejects when env hashes are missing or token is invalid", () => {
    delete process.env.OPS_INGEST_SHA256_MACBOOK;
    delete process.env.OPS_INGEST_SHA256_MAC_MINI;
    expect(authenticateIngestToken("Bearer abc")).toBeNull();

    const macbookToken = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
    process.env.OPS_INGEST_SHA256_MACBOOK = crypto
      .createHash("sha256")
      .update(macbookToken, "utf8")
      .digest("hex");
    expect(authenticateIngestToken(null)).toBeNull();
    expect(authenticateIngestToken("Basic abc")).toBeNull();
    expect(authenticateIngestToken("Bearer wrong")).toBeNull();
    expect(authenticateIngestToken(`Bearer ${macbookToken}`)).toBe("macbook");
  });
});

it("prunes expired failures when another address fails", () => {
  for (let i = 0; i < 5; i++) recordLoginFailure("first", 1000);
  expect(checkLoginRateLimit("first", 1001).allowed).toBe(false);
  recordLoginFailure("second", 1000 + 15 * 60000);
  expect(checkLoginRateLimit("first", 1001).allowed).toBe(true);
});

it("invalidates all cookies after signing key rotation", () => {
  process.env.OPS_PASSWORD = "fictional-password";
  process.env.OPS_SESSION_SECRET = "a".repeat(32);
  const token = createSessionToken();
  expect(verifySessionToken(token!)).toBe(true);
  process.env.OPS_SESSION_SECRET = "b".repeat(32);
  expect(verifySessionToken(token!)).toBe(false);
});
