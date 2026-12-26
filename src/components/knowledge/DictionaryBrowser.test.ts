// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import DictionaryBrowser from "./DictionaryBrowser";

it("keeps the URL search through a failed request and retries with summaries and tags", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  const details = { a: { excerpt: "First summary", tags: ["react"] }, b: { excerpt: "Second", tags: [] } };
  vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(Response.json(details)));
  const container = document.createElement("div");
  const root = createRoot(container);
  const node = { name: "Web", id: "web", href: "/web", category: "Web", depth: 1, docCount: 2, color: "red", isDoc: false };
  const children = Object.keys(details).map(id => ({ ...node, id, name: id, href: "/" + id, isDoc: true, depth: 2, children: [] }));
  const tree = { ...node, depth: 0, children: [{ ...node, children }] };
  history.replaceState(null, "", "/knowledge/dictionary?q=%23react");
  try {
    await act(async () => root.render(createElement(DictionaryBrowser, { tree })));
    const retry = container.querySelector<HTMLButtonElement>('[role="alert"] button');
    expect(retry).toBeTruthy();
    expect(container.querySelector("input")?.value).toBe("#react");
    await act(async () => retry?.click());
    expect(container.textContent).toContain("First summary");
    expect(container.textContent).not.toContain("Second");
    await act(async () => {
      history.replaceState(null, "", "?q=Second");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    expect(container.textContent).toContain("Second");
    expect(container.textContent).not.toContain("First summary");
  } finally {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  }
});
