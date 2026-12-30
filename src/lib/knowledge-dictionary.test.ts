import { describe, expect, it } from "vitest";
import type { LiteNode } from "@/components/knowledge/types";
import { withDetails, countMatchingNotes, flattenNotes, groupByInitial, initialOf, sortByDate, type FlatNote } from "./knowledge-dictionary";

function lite(id: string, over: Partial<LiteNode> = {}, children: LiteNode[] = []): LiteNode {
  const parts = id.split("/");
  return {
    id,
    name: parts.at(-1) ?? "",
    href: `/knowledge/dictionary/${id}`,
    category: parts[0] ?? "",
    color: "#000",
    depth: id ? parts.length : 0,
    tags: [],
    isDoc: children.length === 0,
    docCount: 1,
    children,
    ...over,
  };
}

const note = (name: string, over: Partial<LiteNode> = {}): FlatNote => ({ node: lite(name, { name, ...over }), trail: [] });
const names = (notes: FlatNote[]) => notes.map((f) => f.node.name);

describe("initialOf", () => {
  it("shouldUseTheInitialConsonantOfAHangulSyllable", () => {
    expect(["리액트", "훅", "알고리즘"].map(initialOf)).toEqual(["ㄹ", "ㅎ", "ㅇ"]);
  });

  it("shouldFoldADoubledHangulInitialIntoItsPlainConsonant", () => {
    expect(["까치", "따옴표", "빵", "쌍둥이", "짝"].map(initialOf)).toEqual(["ㄱ", "ㄷ", "ㅂ", "ㅅ", "ㅈ"]);
  });

  it("shouldUppercaseALatinInitial", () => {
    expect(initialOf("react")).toBe("R");
  });

  it("shouldSkipLeadingSpacesAndPunctuation", () => {
    expect(initialOf("  「책」 읽기")).toBe("ㅊ");
    expect(initialOf("(React) Hooks")).toBe("R");
  });

  it("shouldFileDigitsAndTitlesWithoutLettersUnderHash", () => {
    expect(["3D 지도", "", "..."].map(initialOf)).toEqual(["#", "#", "#"]);
  });
});

describe("flattenNotes", () => {
  it("shouldListNotesInTreeOrderWithTheFoldersAboveThem", () => {
    const tree = lite("", { name: "Knowledge", isDoc: false }, [
      lite("Frontend", { isDoc: true }, [
        lite("Frontend/React", { isDoc: false }, [lite("Frontend/React/hooks")]),
        lite("Frontend/loose"),
      ]),
    ]);

    const flat = flattenNotes(tree);

    expect(flat.map((f) => [f.node.name, f.trail])).toEqual([
      ["Frontend", []],
      ["hooks", ["Frontend", "React"]],
      ["loose", ["Frontend"]],
    ]);
  });

  it("shouldLeaveOutTheRootEvenWhenItHasANote", () => {
    const tree = lite("", { name: "Knowledge", isDoc: true }, [lite("A")]);

    expect(names(flattenNotes(tree))).toEqual(["A"]);
  });
});

describe("groupByInitial", () => {
  it("shouldOrderHangulGroupsBeforeLatinBeforeHash", () => {
    const groups = groupByInitial(["React", "하늘", "3D", "가방", "Axios"].map((n) => note(n)));

    expect(groups.map(([k]) => k)).toEqual(["ㄱ", "ㅎ", "A", "R", "#"]);
  });

  it("shouldSortNotesInAGroupByNameWithNumbersInNumericOrder", () => {
    const groups = groupByInitial(["노트 10", "노트 2", "나무"].map((n) => note(n)));

    expect(groups.map(([, notes]) => names(notes))).toEqual([["나무", "노트 2", "노트 10"]]);
  });

  it("shouldLeaveTheGivenListInItsOriginalOrder", () => {
    const notes = ["하늘", "가방"].map((n) => note(n));

    groupByInitial(notes);

    expect(names(notes)).toEqual(["하늘", "가방"]);
  });
});

describe("sortByDate", () => {
  const notes = [
    note("older", { created: "2026-01-01", updated: "2026-05-01" }),
    note("undated"),
    note("newer", { created: "2026-03-01", updated: "2026-04-01" }),
  ];

  it("shouldPutNewestFirstAndUndatedNotesLast", () => {
    expect(names(sortByDate(notes, "created", true))).toEqual(["newer", "older", "undated"]);
  });

  it("shouldPutOldestFirstAndStillKeepUndatedNotesLast", () => {
    expect(names(sortByDate(notes, "created", false))).toEqual(["older", "newer", "undated"]);
  });

  it("shouldSortByTheChosenDateKey", () => {
    expect(names(sortByDate(notes, "updated", true))).toEqual(["older", "newer", "undated"]);
  });

  it("shouldBreakDateTiesByNameInBothDirections", () => {
    const tied = [note("나", { created: "2026-02-02" }), note("가", { created: "2026-02-02" })];

    expect(names(sortByDate(tied, "created", true))).toEqual(["가", "나"]);
    expect(names(sortByDate(tied, "created", false))).toEqual(["가", "나"]);
  });

  it("shouldOrderUndatedNotesByName", () => {
    const undated = [note("나"), note("가")];

    expect(names(sortByDate(undated, "created", true))).toEqual(["가", "나"]);
  });

  it("shouldLeaveTheGivenListInItsOriginalOrder", () => {
    sortByDate(notes, "created", true);

    expect(names(notes)).toEqual(["older", "undated", "newer"]);
  });
});

it("keeps excerpts and tags out of the server-rendered dictionary tree", async () => {
  const { getKnowledgeTree } = await import("./knowledge");
  const { toLite } = await import("./knowledge-lite");
  const notes = flattenNotes(toLite(getKnowledgeTree()));
  expect(notes.length).toBeGreaterThan(0);
  expect(notes.some(({ node }) => "excerpt" in node || "tags" in node)).toBe(false);
});

it("joins only matching details across deployments and keeps the HTML outline", () => {
  const outline = lite("", {}, [lite("old"), lite("kept")]);
  const detail = { excerpt: "Summary", tags: ["react"] };
  expect(withDetails(outline, { kept: detail, added: detail }).children)
    .toEqual([lite("old"), lite("kept", detail)]);
  expect(() => withDetails(outline, [])).toThrow("Invalid dictionary");
});

describe("countMatchingNotes", () => {
  it("counts matching notes per category and topic including folder index notes", () => {
    const tree = lite("", { name: "Knowledge", isDoc: false, docCount: 4 }, [
      lite("Frontend", { isDoc: true, docCount: 3 }, [
        lite("Frontend/React", { isDoc: false, docCount: 2 }, [
          lite("Frontend/React/hooks"),
          lite("Frontend/React/context"),
        ]),
      ]),
      lite("Backend", { isDoc: false, docCount: 1 }, [lite("Backend/http")]),
    ]);

    expect(countMatchingNotes(tree, null)).toBe(4);

    const matches = new Set(["Frontend", "Frontend/React/hooks"]);
    const [fe, be] = tree.children;
    expect(countMatchingNotes(fe!, matches)).toBe(2);
    expect(countMatchingNotes(fe!.children[0]!, matches)).toBe(1);
    expect(countMatchingNotes(be!, matches)).toBe(0);
    const totalByCategory = tree.children.reduce((sum, cat) => sum + countMatchingNotes(cat, matches), 0);
    expect(totalByCategory).toBe(flattenNotes(tree).filter((f) => matches.has(f.node.id)).length);
  });

  it("keeps the sum of category counts equal to matched occurrences when a note appears in two places", () => {
    const shared = lite("shared/note", { name: "Shared Note" });
    const tree = lite("", { name: "Knowledge", isDoc: false, docCount: 2 }, [
      lite("Frontend", { isDoc: false, docCount: 1 }, [shared]),
      lite("Backend", { isDoc: false, docCount: 1 }, [shared]),
    ]);

    const matches = new Set(["shared/note"]);
    const matched = flattenNotes(tree).filter((f) => matches.has(f.node.id));
    const totalByCategory = tree.children.reduce((sum, cat) => sum + countMatchingNotes(cat, matches), 0);
    expect(totalByCategory).toBe(2);
    expect(totalByCategory).toBe(matched.length);
  });
});
