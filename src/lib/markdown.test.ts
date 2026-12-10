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
