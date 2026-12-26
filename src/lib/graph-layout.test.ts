import { describe, expect, it } from "vitest";
import { placeGraph } from "./graph-layout";
import type { GraphLink, GraphNode } from "./knowledge-graph";

const node = (id: string, kind: GraphNode["kind"] = "doc"): GraphNode => ({
  id,
  name: id,
  kind,
  category: "Frontend",
  color: "#5eead4",
  tags: [],
  path: id,
  size: 4,
});

const nodes = [node("Frontend", "category"), node("Frontend/React"), node("Frontend/Vue"), node("Backend/Go")];
const links: GraphLink[] = [
  { source: "Frontend", target: "Frontend/React", kind: "member" },
  { source: "Frontend", target: "Frontend/Vue", kind: "member" },
  { source: "Frontend/React", target: "Frontend/Vue", kind: "related" },
];

describe("graph layout", () => {
  it("shouldPlaceEveryNodeInAFiniteSpotRoundedToOneDecimal", () => {
    const { nodes: placed } = placeGraph({ nodes, links });

    expect(placed.map((n) => n.id)).toEqual(nodes.map((n) => n.id));
    for (const n of placed) {
      for (const v of [n.x, n.y, n.z]) {
        expect(Number.isFinite(v)).toBe(true);
        expect(Math.round(v * 10) / 10).toBe(v);
      }
    }
  });

  it("shouldKeepEachNodesOwnFieldsAndPassTheLinksThrough", () => {
    const result = placeGraph({ nodes, links });

    expect(result.links).toEqual(links);
    result.nodes.forEach((n, i) => expect(n).toMatchObject(nodes[i]!));
  });

  it("shouldReturnTheSameLayoutForTheSameNotes", () => {
    expect(placeGraph({ nodes, links })).toEqual(placeGraph({ nodes, links }));
  });
});
