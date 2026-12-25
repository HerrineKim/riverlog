import { describe, expect, it } from "vitest";
import { currentNavItem, NAV_ITEMS } from "./nav";

describe("header menu", () => {
  it("shouldSendKnowledgeToTheDictionary", () => {
    expect(NAV_ITEMS.find((item) => item.label === "Knowledge")?.href).toBe("/knowledge/dictionary");
  });

  it.each(["/knowledge", "/knowledge/overview", "/knowledge/dictionary", "/knowledge/dictionary/frontend/react", "/knowledge/tags", "/knowledge/tags/react"])(
    "shouldMarkKnowledgeAsCurrentOn %s",
    (pathname) => {
      expect(currentNavItem(pathname)?.label).toBe("Knowledge");
    },
  );

  it.each([
    ["/", "About"],
    ["/blog/some-post", "Blog"],
    ["/books/want", "Books"],
    ["/portfolio", "Portfolio"],
  ])("shouldMark %s as %s", (pathname, label) => {
    expect(currentNavItem(pathname)?.label).toBe(label);
  });

  it.each(["/knowledgeable", "/admin"])("shouldMarkNothingOn %s", (pathname) => {
    expect(currentNavItem(pathname)).toBeUndefined();
  });
});
