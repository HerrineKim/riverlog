import { NextResponse } from "next/server";
import { getCookieConfig, isSameOriginPost, isSecureRequestHeaders } from "@/lib/ops/auth";

const OPS_HEADERS = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
};

export async function POST(request: Request) {
  if (!isSameOriginPost(request.headers)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403, headers: OPS_HEADERS });
  }

  const isSecure = isSecureRequestHeaders(request.headers, request.url);
  const cookieCfg = getCookieConfig(isSecure);
  const response = NextResponse.json({ ok: true }, { status: 200, headers: OPS_HEADERS });
  response.cookies.set(cookieCfg.name, "", {
    httpOnly: cookieCfg.httpOnly,
    secure: cookieCfg.secure,
    sameSite: cookieCfg.sameSite,
    path: cookieCfg.path,
    maxAge: 0,
  });
  return response;
}
