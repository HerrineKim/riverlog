import type { PlacedNode } from "./graph-layout";
import { isRecord, isStringArray } from "./guards";
import type { GraphLink } from "./knowledge-graph";

/**
 * The map has ~27k links, so spelling each one as two note paths made /knowledge a 3 MB page.
 * On the wire a link is [source index, target index, kind index] into the node list.
 * A node's href is always `base/id` and its color is its category's, so both are rebuilt
 * in the browser instead of repeated on ~1,000 nodes. This module runs on both sides,
 * so the base URL travels in the payload rather than being imported from the server-only vault.
 */
/** Served by app/knowledge/graph.json/route.ts. */
export const GRAPH_URL = "/knowledge/graph.json";

const KINDS: GraphLink["kind"][] = ["member", "related", "hub", "reference"];

type WireNode = Omit<PlacedNode, "href" | "color">;

export type PackedGraph = {
  base: string;
  colors: Record<string, string>;
  nodes: WireNode[];
  links: [number, number, number][];
};

export function packGraph({ nodes, links }: { nodes: PlacedNode[]; links: GraphLink[] }, base: string): PackedGraph {
  const index = new Map(nodes.map((n, i) => [n.id, i]));
  const colors: Record<string, string> = {};
  const wire = nodes.map(({ href, color, ...n }) => {
    if (href !== `${base}/${n.id}`) throw new Error(`graph-wire: ${n.id} has href ${href}, not ${base}/${n.id}`);
    if ((colors[n.category] ??= color) !== color) throw new Error(`graph-wire: category ${n.category} has two colors`);
    return n;
  });
  return { base, colors, nodes: wire, links: links.map((l) => [index.get(l.source)!, index.get(l.target)!, KINDS.indexOf(l.kind)]) };
}

const isCoordinate = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

function isWireNode(value: unknown): value is WireNode {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    (value.kind === "category" || value.kind === "doc") &&
    typeof value.category === "string" &&
    (value.excerpt === undefined || typeof value.excerpt === "string") &&
    isStringArray(value.tags) &&
    typeof value.path === "string" &&
    isCoordinate(value.size) &&
    isCoordinate(value.x) &&
    isCoordinate(value.y) &&
    isCoordinate(value.z)
  );
}

const isWireLink = (value: unknown): value is [number, number, number] =>
  Array.isArray(value) && value.length === 3 && value.every(Number.isInteger);

/** graph.json arrives as unknown JSON; this checks its shape, and unpackGraph checks that the indexes resolve. */
export function isPackedGraph(value: unknown): value is PackedGraph {
  return (
    isRecord(value) &&
    typeof value.base === "string" &&
    isRecord(value.colors) &&
    Object.values(value.colors).every((color) => typeof color === "string") &&
    Array.isArray(value.nodes) &&
    value.nodes.every(isWireNode) &&
    Array.isArray(value.links) &&
    value.links.every(isWireLink)
  );
}

function at<T>(list: readonly T[], index: number, what: string): T {
  const item = list[index];
  if (item === undefined) throw new RangeError(`graph-wire: no ${what} at ${index}`);
  return item;
}

export function unpackGraph({ base, colors, nodes: wire, links }: PackedGraph): { nodes: PlacedNode[]; links: GraphLink[] } {
  const nodes = wire.map((n) => {
    const color = Object.hasOwn(colors, n.category) ? colors[n.category] : undefined;
    if (color === undefined) throw new RangeError(`graph-wire: category ${n.category} has no color`);
    return { ...n, href: `${base}/${n.id}`, color };
  });
  return {
    nodes,
    links: links.map(([s, t, k]) => ({ source: at(nodes, s, "node").id, target: at(nodes, t, "node").id, kind: at(KINDS, k, "link kind") })),
  };
}
