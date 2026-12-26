import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import IntentLink from "./IntentLink";

it("keeps public pages from prefetching every link in the viewport", () => {
  const directImports = readdirSync("src", { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".tsx") && !file.includes("/admin/") && file !== "components/IntentLink.tsx")
    .filter((file) => /['"]next\/link['"]/.test(readFileSync(join("src", file), "utf8")));
  expect(directImports).toEqual([]);
});

vi.mock("next/link", () => ({
  default: ({ prefetch }: { prefetch?: boolean | null }) => prefetch === false ? "idle" : "prefetch",
}));

it("disables Next.js prefetch before interaction", () => {
  expect(renderToStaticMarkup(createElement(IntentLink, { href: "/books" }, "Books"))).toBe("idle");
});

it("disables viewport prefetch on each public Next form", () => {
  for (const file of readdirSync("src", { recursive: true, encoding: "utf8" })) {
    if (!file.endsWith(".tsx") || file.includes("/admin/")) continue;
    const source = readFileSync(join("src", file), "utf8");
    const name = source.match(/import\s+(\w+)\s+from\s+["']next\/form["']/)?.[1];
    if (!name) continue;
    for (const [tag] of source.matchAll(new RegExp(`<${name}\\b[^>]*>`, "g"))) {
      expect(tag, file).toMatch(/\bprefetch=\{false\}/);
    }
  }
});
