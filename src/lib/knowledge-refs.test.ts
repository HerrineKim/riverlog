import { beforeEach, describe, expect, it, vi } from "vitest";

const notes = new Map<string, { title: string; href: string }>();

vi.mock("./vault", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./vault")>()),
  resolveNote: (target: string) => notes.get(target),
}));

const { referencedIds } = await import("./knowledge-refs");

beforeEach(() => {
  notes.clear();
  notes.set("Algorithms", { title: "알고리즘", href: "/knowledge/dictionary/Algorithm/Algorithms" });
  notes.set("Blog Post", { title: "글", href: "/blog/Blog%20Post" });
});

describe("referencedIds", () => {
  it("shouldReturnTheNoteIdOfEveryDictionaryMarkdownLink", () => {
    expect(referencedIds("[React](/knowledge/dictionary/Frontend/React)")).toEqual(["Frontend/React"]);
  });

  it("shouldDropTheAnchorFromADictionaryLink", () => {
    expect(referencedIds("[훅](/knowledge/dictionary/Frontend/React#hooks)")).toEqual(["Frontend/React"]);
  });

  it("shouldDecodeEncodedIdsInDictionaryLinks", () => {
    expect(referencedIds("[CS](/knowledge/dictionary/Computer%20Science/OS)")).toEqual(["Computer Science/OS"]);
  });

  it("shouldIgnoreLinksOutsideTheDictionary", () => {
    const body = "[외부](https://example.com/knowledge/dictionary/x) [책](/books/clean-code) [태그](/knowledge/tags/react)";

    expect(referencedIds(body)).toEqual([]);
  });

  it("shouldResolveAWikilinkThroughTheNoteIndex", () => {
    expect(referencedIds("본문에서 [[Algorithms]]을 본다")).toEqual(["Algorithm/Algorithms"]);
  });

  it("shouldDropAliasHeadingAndEscapedPipeFromAWikilinkTarget", () => {
    const body = "[[Algorithms|알고리즘]] [[Algorithms#정렬]] [[Algorithms\\|별칭]]";

    expect(referencedIds(body)).toEqual(["Algorithm/Algorithms", "Algorithm/Algorithms", "Algorithm/Algorithms"]);
  });

  it("shouldTreatAnEmbedWikilinkLikeALink", () => {
    expect(referencedIds("![[Algorithms]]")).toEqual(["Algorithm/Algorithms"]);
  });

  it("shouldLeaveOutWikilinksThatDoNotResolveOrPointOutsideTheDictionary", () => {
    expect(referencedIds("[[없는 노트]] [[Blog Post]]")).toEqual([]);
  });
});
