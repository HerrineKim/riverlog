import { expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { getAllNodes } from "@/lib/knowledge";
import { site } from "@/lib/site";

it("reports the note modification date in the sitemap when available", () => {
  const node = getAllNodes().find(({ doc }) => doc?.updated && doc.updated !== doc.date);
  if (!node?.doc) throw new Error("Expected a note with a recorded modification date");

  const url = site.url + node.href.split("/").map(encodeURIComponent).join("/");
  expect(sitemap().find((entry) => entry.url === url)?.lastModified).toBe(node.doc.updated);
});
