import { describe, expect, it } from "vitest";
import { renderMarkdown } from "./markdown";

const TABLE = "| 원칙 | 내용 |\n| --- | --- |\n| 짧게 | 10개 이하 |\n";

describe("renderMarkdown tables", () => {
  it("shouldWrapEachTableInItsOwnScrollContainer", async () => {
    const html = await renderMarkdown(`${TABLE}\n문단\n\n${TABLE}`);
    expect(html.match(/<div class="table-scroll"[^>]*><table>/g)).toHaveLength(2);
    expect(html.match(/<\/table><\/div>/g)).toHaveLength(2);
  });
});

describe("renderMarkdown scroll region labels", () => {
  it("shouldNameATableScrollerAfterItsHeaderCells", async () => {
    expect(await renderMarkdown(TABLE)).toContain('<div class="table-scroll" data-scroll-label="표: 원칙, 내용"><table>');
  });

  it("shouldNameACodeBlockAfterItsLanguage", async () => {
    expect(await renderMarkdown("```ts\nconst x = 1;\n```")).toMatch(/<pre [^>]*data-scroll-label="ts 코드"/);
    expect(await renderMarkdown("```\nplain\n```")).toMatch(/<pre [^>]*data-scroll-label="코드"/);
    expect(await renderMarkdown("```mermaid\nflowchart LR\n a --> b\n```")).toMatch(/<pre [^>]*data-scroll-label="mermaid 코드"/);
  });
});
