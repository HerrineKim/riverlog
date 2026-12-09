import { describe, expect, it } from "vitest";
import type { PlacedNode } from "./graph-layout";
import { isPackedGraph, packGraph, unpackGraph, type PackedGraph } from "./graph-wire";
import type { GraphLink } from "./knowledge-graph";

const BASE = "/knowledge/dictionary";

const nodes: PlacedNode[] = [
  { id: "Frontend", name: "Frontend", kind: "category", category: "Frontend", color: "#5eead4", href: `${BASE}/Frontend`, tags: [], path: "Frontend", size: 12, x: 1, y: 2, z: 3 },
  {
    id: "Frontend/React",
    name: "React",
    kind: "doc",
    category: "Frontend",
    color: "#5eead4",
    href: `${BASE}/Frontend/React`,
    excerpt: "컴포넌트로 화면을 만든다.",
    tags: ["react"],
    path: "Frontend › React",
    size: 4,
    x: -1.5,
    y: 0,
    z: 0.5,
  },
];
const links: GraphLink[] = [{ source: "Frontend", target: "Frontend/React", kind: "member" }];

/** What the browser gets: the packed graph after a trip through JSON. */
const sent = (): unknown => JSON.parse(JSON.stringify(packGraph({ nodes, links }, BASE)));

function parse(json: unknown): PackedGraph {
  if (!isPackedGraph(json)) throw new TypeError("not a packed graph");
  return json;
}

describe("graph wire format", () => {
  it("shouldRebuildTheGraphTheServerPacked", () => {
    expect(unpackGraph(parse(sent()))).toEqual({ nodes, links });
  });

  it("shouldRejectPayloadsThatAreNotAPackedGraph", () => {
    const packed = parse(sent());
    const [node] = packed.nodes;
    expect(
      [
        null,
        [],
        "graph",
        { ...packed, base: 1 },
        { ...packed, colors: { Frontend: 1 } },
        { ...packed, nodes: [{ ...node, tags: "react" }] },
        { ...packed, nodes: [{ ...node, x: "1" }] },
        { ...packed, nodes: [{ ...node, kind: "note" }] },
        { ...packed, nodes: [{ ...node, excerpt: 1 }] },
        { ...packed, links: [[0, 1]] },
        { ...packed, links: [[0, 1.5, 0]] },
      ].filter(isPackedGraph),
    ).toEqual([]);
  });

  it("shouldFailOnALinkOrColorThatPointsNowhere", () => {
    const packed = parse(sent());
    expect(() => unpackGraph({ ...packed, links: [[0, 5, 0]] })).toThrow(RangeError);
    expect(() => unpackGraph({ ...packed, links: [[0, 1, 9]] })).toThrow(RangeError);
    expect(() => unpackGraph({ ...packed, colors: {} })).toThrow(RangeError);
    expect(() => unpackGraph({ ...packed, nodes: packed.nodes.map((n) => ({ ...n, category: "constructor" })), links: [] })).toThrow(RangeError);
  });
});
