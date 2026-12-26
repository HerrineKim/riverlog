// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import DictionaryBrowser from "./DictionaryBrowser";

it("keeps the URL search through a failed request and retries with summaries and tags", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  const details = { a: { excerpt: "First summary", tags: ["react"] }, b: { excerpt: "Second", tags: [] } };
  const first = Promise.withResolvers<Response>();
  vi.stubGlobal("fetch", vi.fn().mockReturnValueOnce(first.promise)
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(Response.json({ ...details, extra: details.a })));
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  const node = { name: "Web", id: "web", href: "/web", category: "Web", depth: 1, docCount: 3, color: "red", isDoc: false };
  const children = ["a", "b", "missing"].map(id => ({ ...node, id, name: id, href: "/" + id, isDoc: true, depth: 2, children: [] }));
  const tree = { ...node, depth: 0, children: [{ ...node, children }] };
  history.replaceState(null, "", "/knowledge/dictionary?q=%23react");
  try {
    await act(async () => root.render(createElement(DictionaryBrowser, { tree })));
    function expectOutline() {
      for (const id of ["a", "b", "missing"]) {
        expect(container.querySelector(`a[href="/${id}"]`)).toBeTruthy();
      }
      expect(container.textContent).not.toContain("해당하는 노트가 없어요");
    }
    expectOutline();
    expect(container.textContent).toContain("검색 대기 중");
    await act(async () => first.resolve(new Response(null, { status: 503 })));
    expectOutline();
    expect(container.textContent).not.toContain("검색 대기 중");
    expect(container.textContent).toContain("검색할 수 없음");
    for (let attempt = 0; attempt < 2; attempt++) {
      const retry = container.querySelector<HTMLButtonElement>('[role="alert"] button');
      if (!retry) throw new Error("Missing retry button");
      retry.focus();
      await act(async () => retry.click());
      expect(document.activeElement).toBe(container.querySelector("input"));
      expect(container.querySelector("input")?.value).toBe("#react");
    }
    expect(container.querySelector('a[href="/extra"]')).toBeNull();
    expect(container.textContent).toContain("First summary");
    expect(container.textContent).not.toContain("Second");
    await act(async () => {
      history.replaceState(null, "", "?q=Second");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    expect(container.textContent).toContain("Second");
    expect(container.textContent).not.toContain("First summary");
    await act(async () => root.render(null));
    await act(async () => root.render(createElement(DictionaryBrowser, { tree: { ...tree } })));
    expect(container.textContent).toContain("Second");
    expect(fetch).toHaveBeenCalledTimes(3);
  } finally {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  }
});
