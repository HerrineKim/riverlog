import { describe, expect, it } from "vitest";
import { excerptOf, extractToc, renderMarkdown } from "./markdown";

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

  it("shouldNumberTablesThatWouldOtherwiseShareAName", async () => {
    const html = await renderMarkdown(`${TABLE}\n문단\n\n| 항목 | 설명 |\n| --- | --- |\n| a | b |\n\n문단\n\n${TABLE}`);
    expect(html.match(/data-scroll-label="[^"]*"/g)).toEqual([
      'data-scroll-label="표 1: 원칙, 내용"',
      'data-scroll-label="표: 항목, 설명"',
      'data-scroll-label="표 2: 원칙, 내용"',
    ]);
  });

  it("shouldNumberTablesWithoutHeaderCellsByThemselves", async () => {
    const html = await renderMarkdown("<table><tr><td>a</td></tr></table>\n\n<table><tr><td>b</td></tr></table>");
    expect(html.match(/data-scroll-label="[^"]*"/g)).toEqual(['data-scroll-label="표 1"', 'data-scroll-label="표 2"']);
  });

  it("shouldNameACodeBlockAfterItsLanguage", async () => {
    expect(await renderMarkdown("```ts\nconst x = 1;\n```")).toMatch(/<pre [^>]*data-scroll-label="ts 코드"/);
    expect(await renderMarkdown("```\nplain\n```")).toMatch(/<pre [^>]*data-scroll-label="코드"/);
    expect(await renderMarkdown("```mermaid\nflowchart LR\n a --> b\n```")).toMatch(/<pre [^>]*data-scroll-label="mermaid 코드"/);
  });

  it("shouldNumberCodeBlocksThatWouldOtherwiseShareAName", async () => {
    const html = await renderMarkdown("```ts\na;\n```\n\n```bash\nb\n```\n\n```ts\nc;\n```");
    expect(html.match(/data-scroll-label="[^"]*"/g)).toEqual(['data-scroll-label="ts 코드 1"', 'data-scroll-label="bash 코드"', 'data-scroll-label="ts 코드 2"']);
  });
});

describe("renderMarkdown strikethrough", () => {
  it("shouldKeepRangeTildesAsText", async () => {
    const html = await renderMarkdown("팀은 1~2월에 인터뷰하고 3~4월에 만들었다.");
    expect(html).toBe("<p>팀은 1~2월에 인터뷰하고 3~4월에 만들었다.</p>");
  });

  it("shouldStrikeTextBetweenDoubleTildes", async () => {
    expect(await renderMarkdown("~~옛 값~~ 새 값")).toBe("<p><del>옛 값</del> 새 값</p>");
  });
});

describe("tildes in the table of contents and excerpts", () => {
  it("shouldKeepRangeTildesInHeadingTextWithoutChangingTheHeadingId", async () => {
    const markdown = "## 핵심 사례 3~5개를 ~~모은다~~ 준비한다";
    const [item] = extractToc(markdown);
    expect(item).toEqual({ id: "핵심-사례-35개를-모은다-준비한다", text: "핵심 사례 3~5개를 모은다 준비한다", depth: 2 });
    expect(await renderMarkdown(markdown)).toContain(`<h2 id="${item?.id}">`);
  });

  it("shouldKeepRangeTildesInExcerpts", () => {
    expect(excerptOf("사례 3~5개를 ~~모은다~~ 준비한다.")).toBe("사례 3~5개를 모은다 준비한다.");
  });
});
