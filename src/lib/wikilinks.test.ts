import { unified } from "unified";
import remarkParse from "remark-parse";
import type { Image, Link, Paragraph, PhrasingContent, Root } from "mdast";
import { beforeEach, describe, expect, it, vi } from "vitest";

const notes = new Map<string, { title: string; href: string }>();
const files = new Map<string, string>();

vi.mock("./vault", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./vault")>()),
  resolveNote: (target: string) => notes.get(target),
  resolveAttachment: (ref: string) => files.get(ref.replace(/^!?\[\[|\]\]$/g, "").split("|")[0]!.trim()),
}));

const { remarkObsidian } = await import("./wikilinks");

/** Renders markdown to a flat list such as `text:…`, `link:[label](url)`, `image:![alt](url)`. */
function render(markdown: string): string[] {
  const processor = unified().use(remarkParse).use(remarkObsidian);
  const tree = processor.runSync(processor.parse(markdown)) as Root;
  const paragraph = tree.children.find((n): n is Paragraph => n.type === "paragraph");
  return (paragraph?.children ?? []).map(show);
}

function show(node: PhrasingContent): string {
  if (node.type === "text") return `text:${node.value}`;
  if (node.type === "image") return `image:![${(node as Image).alt}](${(node as Image).url})`;
  if (node.type === "link") {
    const link = node as Link;
    const label = link.children.map((c) => (c.type === "text" ? c.value : c.type)).join("");
    return `link:[${label}](${link.url})`;
  }
  return node.type;
}

beforeEach(() => {
  notes.clear();
  files.clear();
  notes.set("Algorithms", { title: "알고리즘", href: "/knowledge/dictionary/Algorithms" });
  files.set("diagram.png", "/attachments/diagram.png");
  files.set("paper.pdf", "/attachments/paper.pdf");
});

describe("wikilinks", () => {
  it("shouldLinkAResolvedNoteByItsTitle", () => {
    expect(render("[[Algorithms]]")).toEqual(["link:[알고리즘](/knowledge/dictionary/Algorithms)"]);
  });

  it("shouldUseTheAliasAsTheLinkLabel", () => {
    expect(render("[[Algorithms|정렬 노트]]")).toEqual(["link:[정렬 노트](/knowledge/dictionary/Algorithms)"]);
  });

  it("shouldPointAHeadingLinkAtTheSluggedAnchor", () => {
    expect(render("[[Algorithms#Big O Notation]]")).toEqual([
      "link:[알고리즘 › Big O Notation](/knowledge/dictionary/Algorithms#big-o-notation)",
    ]);
  });

  it("shouldRenderAnUnresolvedNoteAsPlainTextWithItsBaseName", () => {
    expect(render("[[folder/Unpublished.md]] 끝")).toEqual(["text:Unpublished 끝"]);
  });

  it("shouldLinkAHeadingInTheSamePageWhenNoNoteIsNamed", () => {
    expect(render("[[#Big O Notation]]")).toEqual(["link:[Big O Notation](#big-o-notation)"]);
  });

  it("shouldEmbedAnImageAttachmentWithAnEmbedPrefix", () => {
    expect(render("![[diagram.png|구조도]]")).toEqual(["image:![구조도](/attachments/diagram.png)"]);
  });

  it("shouldLinkANonImageAttachmentInsteadOfEmbeddingIt", () => {
    expect(render("![[paper.pdf]]")).toEqual(["link:[paper.pdf](/attachments/paper.pdf)"]);
  });
});
