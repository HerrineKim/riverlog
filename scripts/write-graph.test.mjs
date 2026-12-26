import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, it } from "vitest";
import { GRAPH_URL, isPackedGraph, unpackGraph } from "../src/lib/graph-wire";

it("publishes only visible graph nodes as a static asset at the map URL", () => {
  const cwd = mkdtempSync(join(tmpdir(), "riverlog-graph-"));
  try {
    const folder = join(cwd, "content/knowledge/Web");
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, "ssg.md"), "---\ntitle: SSG\n---\nStatic");
    writeFileSync(join(folder, "draft.md"), "---\npublish: false\n---\nPrivate");

    execFileSync(resolve("node_modules/.bin/jiti"), [resolve("scripts/write-graph.ts")], { cwd });
    const graph = JSON.parse(readFileSync(join(cwd, "public", GRAPH_URL), "utf8"));
    const details = JSON.parse(readFileSync(join(cwd, "public/knowledge/dictionary.json"), "utf8"));
    expect(details).toEqual({ "web/ssg": { excerpt: "Static", tags: [] } });
    expect(isPackedGraph(graph)).toBe(true);
    expect(unpackGraph(graph).nodes.map((node) => node.id)).toEqual(["web", "web/ssg"]);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
