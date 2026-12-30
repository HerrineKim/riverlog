import { NextResponse } from "next/server";
import {
  checkLoginRateLimit,
  clearLoginFailures,
  createSessionToken,
  getClientIp,
  getCookieConfig,
  isOpsAuthConfigured,
  isSameOriginPost,
  isSecureRequestHeaders,
  recordLoginFailure,
  verifyOpsPassword,
} from "@/lib/ops/auth";

const OPS_HEADERS = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function POST(request: Request) {
  if (!isSameOriginPost(request.headers)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403, headers: OPS_HEADERS });
  }

  if (!isOpsAuthConfigured()) {
    return NextResponse.json({ error: "Login disabled" }, { status: 503, headers: OPS_HEADERS });
  }

  const clientIp = getClientIp(request.headers);
  const limit = checkLoginRateLimit(clientIp);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many attempts" },
      {
        status: 429,
        headers: {
          ...OPS_HEADERS,
          "Retry-After": String(limit.retryAfterSeconds),
        },
      },
    );
  }

  let password = "";
  const contentType = request.headers.get("content-type") ?? "";
  try {
    if (contentType.includes("application/json")) {
      const body = (await request.json()) as { password?: unknown };
      if (typeof body?.password === "string") password = body.password;
    } else {
      const formData = await request.formData();
      const raw = formData.get("password");
      if (typeof raw === "string") password = raw;
    }
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400, headers: OPS_HEADERS });
  }

  if (!verifyOpsPassword(password)) {
    recordLoginFailure(clientIp);
    await sleep(450);
    return NextResponse.json({ error: "Invalid credentials" }, { status: 401, headers: OPS_HEADERS });
  }

  clearLoginFailures(clientIp);
  const token = createSessionToken();
  if (!token) {
    return NextResponse.json({ error: "Login disabled" }, { status: 503, headers: OPS_HEADERS });
  }

  const isSecure = isSecureRequestHeaders(request.headers, request.url);
  const cookieCfg = getCookieConfig(isSecure);
  const response = NextResponse.json({ ok: true }, { status: 200, headers: OPS_HEADERS });
  response.cookies.set(cookieCfg.name, token, {
    httpOnly: cookieCfg.httpOnly,
    secure: cookieCfg.secure,
    sameSite: cookieCfg.sameSite,
    path: cookieCfg.path,
    maxAge: cookieCfg.maxAge,
  });
  return response;
}
