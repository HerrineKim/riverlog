import crypto from "node:crypto";
import type { HostId } from "./contract";

const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;
const SESSION_MAX_AGE_MS = SESSION_MAX_AGE_SECONDS * 1000;
const MIN_PASSWORD_LENGTH = 16;
const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_MAX_FAILURES = 5;

type SessionPayload = {
  iat: number;
  exp: number;
  pv: string;
};

type FailureRecord = {
  count: number;
  firstAt: number;
};

const failureBuckets = new Map<string, FailureRecord>();

function getAuthSecrets(): { password: string; secret: string } | null {
  const password = process.env.OPS_PASSWORD ?? "";
  const secret = process.env.OPS_SESSION_SECRET ?? "";
  if (password.length < MIN_PASSWORD_LENGTH || [...secret].length < 32) {
    return null;
  }
  return { password, secret };
}

export function isOpsAuthConfigured(): boolean {
  return getAuthSecrets() !== null;
}

function hmacSha256(key: string, data: string): Buffer {
  return crypto.createHmac("sha256", key).update(data).digest();
}

function computePasswordVersion(password: string, secret: string): string {
  return hmacSha256(secret, `pv:${password}`).subarray(0, 16).toString("hex");
}

export function verifyOpsPassword(candidate: string): boolean {
  const creds = getAuthSecrets();
  if (!creds) return false;
  const expectedDigest = hmacSha256(creds.secret, `pw:${creds.password}`);
  const actualDigest = hmacSha256(creds.secret, `pw:${candidate}`);
  return crypto.timingSafeEqual(expectedDigest, actualDigest);
}

export function createSessionToken(nowMs = Date.now()): string | null {
  const creds = getAuthSecrets();
  if (!creds) return null;
  const payload: SessionPayload = {
    iat: nowMs,
    exp: nowMs + SESSION_MAX_AGE_MS,
    pv: computePasswordVersion(creds.password, creds.secret),
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sigB64 = hmacSha256(creds.secret, payloadB64).toString("base64url");
  return `${payloadB64}.${sigB64}`;
}

export function verifySessionToken(token: string | undefined, nowMs = Date.now()): boolean {
  if (!token) return false;
  const creds = getAuthSecrets();
  if (!creds) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return false;
  const expectedSig = hmacSha256(creds.secret, payloadB64);
  let actualSig: Buffer;
  try {
    actualSig = Buffer.from(sigB64, "base64url");
  } catch {
    return false;
  }
  if (actualSig.length !== expectedSig.length || !crypto.timingSafeEqual(expectedSig, actualSig)) {
    return false;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
  } catch {
    return false;
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return false;
  const record = parsed as Record<string, unknown>;
  if (
    typeof record.iat !== "number" ||
    typeof record.exp !== "number" ||
    typeof record.pv !== "string"
  ) {
    return false;
  }
  if (record.exp <= nowMs || record.iat > nowMs + 60_000) return false;
  const currentPv = computePasswordVersion(creds.password, creds.secret);
  const a = Buffer.from(record.pv, "utf8");
  const b = Buffer.from(currentPv, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  return true;
}

export function getCookieConfig(isSecureRequest: boolean) {
  return {
    name: isSecureRequest ? "__Host-ops_session" : "ops_session",
    httpOnly: true,
    secure: isSecureRequest,
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  };
}

export function isSecureRequestHeaders(headers: Headers, url?: string): boolean {
  const proto = headers.get("x-forwarded-proto");
  if (proto) return proto.split(",")[0]?.trim().toLowerCase() === "https";
  if (url?.startsWith("https://")) return true;
  return process.env.VERCEL === "1";
}

export function isSameOriginPost(headers: Headers): boolean {
  const secFetchSite = headers.get("sec-fetch-site");
  if (secFetchSite && secFetchSite !== "same-origin" && secFetchSite !== "none") {
    return false;
  }
  const origin = headers.get("origin");
  if (!origin) return false;
  const host = (headers.get("x-forwarded-host") ?? headers.get("host") ?? "").split(",")[0]?.trim();
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export function getClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return headers.get("x-real-ip")?.trim() || "unknown";
}

export function checkLoginRateLimit(
  key: string,
  nowMs = Date.now(),
): { allowed: boolean; retryAfterSeconds: number } {
  const rec = failureBuckets.get(key);
  if (!rec) return { allowed: true, retryAfterSeconds: 0 };
  if (nowMs - rec.firstAt >= RATE_WINDOW_MS) {
    failureBuckets.delete(key);
    return { allowed: true, retryAfterSeconds: 0 };
  }
  if (rec.count >= RATE_MAX_FAILURES) {
    const retryAfterSeconds = Math.ceil((RATE_WINDOW_MS - (nowMs - rec.firstAt)) / 1000);
    return { allowed: false, retryAfterSeconds: Math.max(1, retryAfterSeconds) };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordLoginFailure(key: string, nowMs = Date.now()): void {
  const rec = failureBuckets.get(key);
  for (const [ip, entry] of failureBuckets) {
    if (nowMs - entry.firstAt >= RATE_WINDOW_MS) failureBuckets.delete(ip);
  }
  if (!rec || nowMs - rec.firstAt >= RATE_WINDOW_MS) {
    failureBuckets.set(key, { count: 1, firstAt: nowMs });
    return;
  }
  rec.count += 1;
}

export function clearLoginFailures(key: string): void {
  failureBuckets.delete(key);
}

export function resetLoginRateLimitForTests(): void {
  failureBuckets.clear();
}

function matchSha256Hex(tokenDigest: Buffer, expectedHex: string | undefined): boolean {
  if (!expectedHex || !/^[0-9a-f]{64}$/.test(expectedHex)) return false;
  const expectedBuf = Buffer.from(expectedHex, "hex");
  return (
    expectedBuf.length === tokenDigest.length && crypto.timingSafeEqual(tokenDigest, expectedBuf)
  );
}

export function authenticateIngestToken(authHeader: string | null): HostId | null {
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
  const token = authHeader.slice(7);
  if (token.length === 0) return null;
  const digest = crypto.createHash("sha256").update(token, "utf8").digest();
  const isMacbook = matchSha256Hex(digest, process.env.OPS_INGEST_SHA256_MACBOOK);
  const isMacMini = matchSha256Hex(digest, process.env.OPS_INGEST_SHA256_MAC_MINI);
  if (isMacbook) return "macbook";
  if (isMacMini) return "mac-mini";
  return null;
}
