import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { placeGraph } from "../src/lib/graph-layout";
import { GRAPH_URL, packGraph } from "../src/lib/graph-wire";
import { getGraphData } from "../src/lib/knowledge-graph";
import { KNOWLEDGE_BASE } from "../src/lib/vault";

const file = join("public", GRAPH_URL);
const graph = packGraph(placeGraph(getGraphData()), KNOWLEDGE_BASE);
mkdirSync(dirname(file), { recursive: true });
writeFileSync(file, JSON.stringify(graph));
