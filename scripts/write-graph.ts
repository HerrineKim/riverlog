import { getAllNodes } from "../src/lib/knowledge";
import { DICTIONARY_URL } from "../src/lib/knowledge-dictionary";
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

const details = Object.fromEntries(
  getAllNodes().flatMap(({ id, doc }) => doc ? [[id, { excerpt: doc.excerpt, tags: doc.tags }]] : []),
);
writeFileSync(join("public", DICTIONARY_URL), JSON.stringify(details));
