import { beforeEach, describe, expect, it, vi } from "vitest";
import type { KDoc, KNode } from "./knowledge";

const state = vi.hoisted(() => ({ tree: undefined as KNode | undefined }));

vi.mock("./knowledge", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./knowledge")>()),
  getKnowledgeTree: () => state.tree,
}));

const { getGraphData } = await import("./knowledge-graph");

type NoteOptions = Partial<Pick<KDoc, "tags" | "body" | "concept">>;

const note = (id: string, title: string, depth: number, { tags = [], body = "", concept }: NoteOptions = {}, children: KNode[] = []): KNode => ({
  id,
  slug: id.split("/"),
  href: `/knowledge/dictionary/${id}`,
  name: id.split("/").at(-1) ?? id,
  category: "Frontend",
  depth,
  doc: { title, concept, source: "other", sources: [], tags, excerpt: "", body },
  children,
  docCount: 1,
});

const category = (id: string, children: KNode[]): KNode => ({
  id,
  slug: [id],
  href: `/knowledge/dictionary/${id}`,
  name: id,
  category: id,
  depth: 1,
  children,
  docCount: children.length,
});

const tree = (...categories: KNode[]): KNode => ({
  id: "",
  slug: [],
  href: "",
  name: "",
  category: "",
  depth: 0,
  children: categories,
  docCount: 0,
});

const linkKey = (l: { source: string; target: string }) => [l.source, l.target].sort().join("|");

beforeEach(() => {
  state.tree = undefined;
});

describe("getGraphData", () => {
  it("shouldHangEachNoteOffItsCategoryHubAndLinkTheHubsTogether", () => {
    state.tree = tree(
      category("Frontend", [note("Frontend/React", "React", 2), note("Frontend/Vue", "Vue", 2)]),
      category("Backend", [note("Backend/Go", "Go", 2)]),
    );

    const { nodes, links } = getGraphData();

    expect(nodes.map((n) => [n.id, n.kind])).toEqual([
      ["Frontend", "category"],
      ["Frontend/React", "doc"],
      ["Frontend/Vue", "doc"],
      ["Backend", "category"],
      ["Backend/Go", "doc"],
    ]);
    expect(links.filter((l) => l.kind === "member")).toEqual([
      { source: "Frontend", target: "Frontend/React", kind: "member" },
      { source: "Frontend", target: "Frontend/Vue", kind: "member" },
      { source: "Backend", target: "Backend/Go", kind: "member" },
    ]);
    expect(links.filter((l) => l.kind === "hub")).toEqual([{ source: "Frontend", target: "Backend", kind: "hub" }]);
  });

  it("shouldLabelANoteWithItsConceptOrACleanedTitle", () => {
    const cases: [string, string, string | undefined][] = [
      ["01 정렬(sorting)", "정렬", undefined],
      ["[Udemy] 빅오 소개", "빅오 소개", undefined],
      ["03_hash_table", "hash table", undefined],
      ["01", "01", undefined],
      ["정렬 (sorting)", "정렬 (sorting)", "짧은 이름"],
    ];
    state.tree = tree(
      category(
        "Algorithm",
        cases.map(([title, , concept], i) => note(`Algorithm/n${i}`, title, 2, { concept })),
      ),
    );

    const names = getGraphData().nodes.filter((n) => n.kind === "doc").map((n) => n.name);

    expect(names).toEqual(cases.map(([, expected, concept]) => concept ?? expected));
  });

  it("shouldLinkANoteToAnotherNoteItLinksToAsAReference", () => {
    state.tree = tree(
      category("Frontend", [
        note("Frontend/React", "React", 2, { body: "[Hooks](/knowledge/dictionary/Frontend/Hooks)" }),
        note("Frontend/Hooks", "Hooks", 2),
      ]),
    );

    const refs = getGraphData().links.filter((l) => l.kind === "reference");

    expect(refs).toEqual([{ source: "Frontend/React", target: "Frontend/Hooks", kind: "reference" }]);
  });

  it("shouldLinkAPairOnceEvenWhenBothNotesReferenceEachOtherAndShareTags", () => {
    state.tree = tree(
      category("Frontend", [
        note("Frontend/A", "A", 2, { tags: ["react", "hooks"], body: "[B](/knowledge/dictionary/Frontend/B)" }),
        note("Frontend/B", "B", 2, { tags: ["react", "hooks"], body: "[A](/knowledge/dictionary/Frontend/A)" }),
      ]),
    );

    const crossLinks = getGraphData().links.filter((l) => l.kind === "reference" || l.kind === "related");

    expect(crossLinks).toEqual([{ source: "Frontend/A", target: "Frontend/B", kind: "reference" }]);
  });

  it("shouldLinkNotesThatShareTwoOrMoreTagsIgnoringCase", () => {
    state.tree = tree(
      category("Frontend", [
        note("Frontend/A", "A", 2, { tags: ["React", "Hooks", "CSS"] }),
        note("Frontend/B", "B", 2, { tags: ["react", "hooks"] }),
        note("Frontend/C", "C", 2, { tags: ["react", "vue"] }),
      ]),
    );

    const related = getGraphData().links.filter((l) => l.kind === "related");

    expect(related.map(linkKey)).toEqual(["Frontend/A|Frontend/B"]);
  });

  it("shouldNotLinkAFolderOverviewWithItsOwnChildNotesAsAReference", () => {
    state.tree = tree(
      category("Frontend", [
        note("Frontend/React", "React", 2, { body: "[훅](/knowledge/dictionary/Frontend/React/Hooks)" }, [
          note("Frontend/React/Hooks", "Hooks", 3, { body: "[상위](/knowledge/dictionary/Frontend/React)" }),
        ]),
      ]),
    );

    const crossLinks = getGraphData().links.filter((l) => l.kind === "reference");

    expect(crossLinks).toEqual([]);
  });

  it("shouldIgnoreSelfLinksAndLinksToIdsThatAreNotNotes", () => {
    state.tree = tree(
      category("Frontend", [
        note("Frontend/React", "React", 2, {
          body: "[나](/knowledge/dictionary/Frontend/React) [없음](/knowledge/dictionary/Frontend/Missing)",
        }),
      ]),
    );

    const crossLinks = getGraphData().links.filter((l) => l.kind === "reference" || l.kind === "related");

    expect(crossLinks).toEqual([]);
  });
});
