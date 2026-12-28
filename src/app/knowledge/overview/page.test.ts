import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import KnowledgeOverviewPage from "./page";

vi.mock("@/lib/knowledge", () => ({
  getKnowledgeTree: () => ({ children: [] }),
  knowledgeStats: () => ({ categories: 0, notes: 0 }),
  getTags: () => [],
  categoryColor: () => "#000000",
  tagHref: (tag: string) => `/knowledge/tags/${tag}`,
}));
vi.mock("@/lib/knowledge-overview", () => ({ fieldSummaries: () => [], recentNotes: () => [] }));
vi.mock("@/components/SiteFooter", () => ({ default: () => null }));
vi.mock("@/components/knowledge/ViewSwitch", () => ({ default: () => null }));

it("renders the overview without a field tile when there are no fields", () => {
  const html = renderToStaticMarkup(createElement(KnowledgeOverviewPage));
  expect(html).toContain("0개 분야");
  expect(html).not.toContain("전체의");
});
