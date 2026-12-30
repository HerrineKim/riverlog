import { readBodyWithLimit } from "@/lib/ops/body";
import { authenticateIngestToken } from "@/lib/ops/auth";
import { MAX_INGEST_BYTES } from "@/lib/ops/contract";
import { handleIngest } from "@/lib/ops/ingest";
import { getOpsStore } from "@/lib/ops/store";

const OPS_HEADERS = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
};

export async function POST(request: Request) {
  const authHeader = request.headers.get("authorization");
  if (!authenticateIngestToken(authHeader)) {
    return Response.json({ error: "Unauthorized" }, { status: 401, headers: OPS_HEADERS });
  }

  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > MAX_INGEST_BYTES) {
      return Response.json({ error: "Payload too large" }, { status: 413, headers: OPS_HEADERS });
    }
  }

  const bodyRead = await readBodyWithLimit(request, MAX_INGEST_BYTES);
  if (!bodyRead.ok) {
    return Response.json(
      { error: bodyRead.error },
      { status: bodyRead.status, headers: OPS_HEADERS },
    );
  }

  const result = await handleIngest({
    authHeader,
    rawBody: bodyRead.text,
    contentLengthHeader,
    store: getOpsStore(),
  });

  if (result.status === 204) {
    return new Response(null, { status: 204, headers: OPS_HEADERS });
  }
  return Response.json({ error: result.error }, { status: result.status, headers: OPS_HEADERS });
}
