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
    function expectCollapsed() {
      expect(container.querySelector('button[data-category="web"]')?.getAttribute("aria-expanded")).toBe("false");
      for (const id of ["a", "b", "missing"]) {
        expect(container.querySelector(`a[href="/${id}"]`)).toBeNull();
      }
      expect(container.textContent).not.toContain("해당하는 노트가 없어요");
    }
    expectCollapsed();
    expect(container.textContent).toContain("검색 대기 중");
    await act(async () => first.resolve(new Response(null, { status: 503 })));
    expectCollapsed();
    expect(container.textContent).not.toContain("검색 대기 중");
    expect(container.textContent).toContain("검색할 수 없음");
    expect(container.querySelector('[role="alert"]')?.textContent).not.toContain("전체 목록");
    await act(async () => container.querySelector<HTMLButtonElement>('button[data-category="web"]')?.click());
    for (const id of ["a", "b", "missing"]) {
      expect(container.querySelector(`a[href="/${id}"]`)).toBeTruthy();
    }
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

it("collapses categories by default without fetching dictionary.json, syncs open state with URL, and shows matched counts on search", async () => {
  vi.resetModules();
  const { default: FreshDictionaryBrowser } = await import("./DictionaryBrowser");
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  const details = {
    "fe/react/hooks": { excerpt: "React hooks guide", tags: ["react"] },
    "fe/css/grid": { excerpt: "CSS grid layout", tags: ["css"] },
    "be/api": { excerpt: "REST API", tags: ["api"] },
  };
  const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(Response.json(details)));
  vi.stubGlobal("fetch", fetchMock);

  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  const makeLeaf = (id: string, name: string, category: string) => ({
    id,
    name,
    href: `/knowledge/dictionary/${id}`,
    category,
    color: "#5eead4",
    depth: 3,
    isDoc: true,
    docCount: 1,
    children: [],
  });
  const tree = {
    id: "",
    name: "Knowledge",
    href: "/knowledge/dictionary",
    category: "",
    color: "#5eead4",
    depth: 0,
    isDoc: false,
    docCount: 3,
    children: [
      {
        id: "fe",
        name: "Frontend",
        href: "/knowledge/dictionary/fe",
        category: "fe",
        color: "#5eead4",
        depth: 1,
        isDoc: false,
        docCount: 2,
        children: [
          {
            id: "fe/react",
            name: "React",
            href: "/knowledge/dictionary/fe/react",
            category: "fe",
            color: "#5eead4",
            depth: 2,
            isDoc: false,
            docCount: 1,
            children: [makeLeaf("fe/react/hooks", "Hooks", "fe")],
          },
          {
            id: "fe/css",
            name: "CSS",
            href: "/knowledge/dictionary/fe/css",
            category: "fe",
            color: "#5eead4",
            depth: 2,
            isDoc: false,
            docCount: 1,
            children: [makeLeaf("fe/css/grid", "Grid", "fe")],
          },
        ],
      },
      {
        id: "be",
        name: "Backend",
        href: "/knowledge/dictionary/be",
        category: "be",
        color: "#a78bfa",
        depth: 1,
        isDoc: false,
        docCount: 1,
        children: [makeLeaf("be/api", "REST API", "be")],
      },
    ],
  };

  history.replaceState(null, "", "/knowledge/dictionary");
  try {
    await act(async () => root.render(createElement(FreshDictionaryBrowser, { tree })));

    expect(container.querySelector('a[href="/knowledge/dictionary/fe/react/hooks"]')).toBeNull();
    expect(container.querySelector('a[href="/knowledge/dictionary/fe"]')).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();

    const feToggle = container.querySelector<HTMLButtonElement>('button[aria-expanded][data-category="fe"]');
    expect(feToggle?.getAttribute("aria-expanded")).toBe("false");

    await act(async () => feToggle?.click());
    expect(feToggle?.getAttribute("aria-expanded")).toBe("true");
    expect(location.search).toContain("open=fe");
    expect(container.querySelector('a[href="/knowledge/dictionary/fe/react/hooks"]')).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      history.replaceState(null, "", "/knowledge/dictionary?q=react");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    expect(container.querySelector('a[href="/knowledge/dictionary/fe/react/hooks"]')).toBeTruthy();
    expect(container.querySelector('a[href="/knowledge/dictionary/be/api"]')).toBeNull();
    const feCount = container.querySelector('[data-category-count="fe"]')?.textContent?.trim();
    expect(feCount).toBe("1");
    expect(container.textContent).toContain("1개 항목");
    expect(container.querySelector('button[data-category][aria-expanded]')).toBeNull();
    await act(async () => {
      const heading = container.querySelector<HTMLElement>('#cat-fe h2');
      heading?.click();
    });
    expect(location.search).not.toContain("open=be");
  } finally {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  }
});

it("clears error alert when a subsequent toggle fetch succeeds, ignores whitespace ?q= and invalid ?open=", async () => {
  vi.resetModules();
  const { default: FreshDictionaryBrowser } = await import("./DictionaryBrowser");
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  const details = { "fe/css/grid": { excerpt: "CSS grid layout", tags: ["css"] } };
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(new Response(null, { status: 500 }))
    .mockResolvedValueOnce(Response.json(details));
  vi.stubGlobal("fetch", fetchMock);

  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  const tree = {
    id: "",
    name: "Knowledge",
    href: "/knowledge/dictionary",
    category: "",
    color: "#5eead4",
    depth: 0,
    isDoc: false,
    docCount: 1,
    children: [
      {
        id: "fe",
        name: "Frontend",
        href: "/knowledge/dictionary/fe",
        category: "fe",
        color: "#5eead4",
        depth: 1,
        isDoc: false,
        docCount: 1,
        children: [
          {
            id: "fe/css/grid",
            name: "Grid",
            href: "/knowledge/dictionary/fe/css/grid",
            category: "fe",
            color: "#5eead4",
            depth: 2,
            isDoc: true,
            docCount: 1,
            children: [],
          },
        ],
      },
    ],
  };

  try {
    history.replaceState(null, "", "/knowledge/dictionary?q=%20");
    await act(async () => root.render(createElement(FreshDictionaryBrowser, { tree })));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(container.textContent).not.toContain("검색 대기 중");
    expect(container.textContent).toContain("1개 항목");

    await act(async () => {
      history.replaceState(null, "", "/knowledge/dictionary?open=nope,FE");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(container.querySelector('button[data-category="fe"]')?.getAttribute("aria-expanded")).toBe("false");

    await act(async () => container.querySelector<HTMLButtonElement>('button[data-category="fe"]')?.click());
    expect(container.querySelector('[role="alert"]')).toBeTruthy();
    await act(async () => container.querySelector<HTMLButtonElement>('button[data-category="fe"]')?.click());
    await act(async () => container.querySelector<HTMLButtonElement>('button[data-category="fe"]')?.click());
    expect(container.querySelector('[role="alert"]')).toBeNull();
    expect(container.textContent).toContain("CSS grid layout");
  } finally {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  }
});
