import { handleIngest } from "@/lib/ops/ingest";
import { getOpsStore } from "@/lib/ops/store";

const OPS_HEADERS = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
};

export async function POST(request: Request) {
  let rawBody = "";
  try {
    rawBody = await request.text();
  } catch {
    return Response.json({ error: "Invalid request body" }, { status: 400, headers: OPS_HEADERS });
  }

  const result = await handleIngest({
    authHeader: request.headers.get("authorization"),
    rawBody,
    contentLengthHeader: request.headers.get("content-length"),
    store: getOpsStore(),
  });

  if (result.status === 204) {
    return new Response(null, { status: 204, headers: OPS_HEADERS });
  }
  return Response.json({ error: result.error }, { status: result.status, headers: OPS_HEADERS });
}
