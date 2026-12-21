import { placeGraph } from "@/lib/graph-layout";
import { packGraph } from "@/lib/graph-wire";
import { getGraphData } from "@/lib/knowledge-graph";
import { KNOWLEDGE_BASE } from "@/lib/vault";

/**
 * The mind map's nodes and links as a static file. Inlined, they were ~1 MB and sent twice (HTML and RSC)
 * on /knowledge. As a file, the browser fetches them only when the map opens and can revalidate with an ETag.
 */
export const dynamic = "force-static";

export function GET() {
  return Response.json(packGraph(placeGraph(getGraphData()), KNOWLEDGE_BASE));
}
