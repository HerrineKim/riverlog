// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import useUrlState from "./useUrlState";

let mockSearch = "open=backend";
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(mockSearch),
}));

import UrlStateSync from "@/components/UrlStateSync";

function Probe({ param, fallback }: { param: string; fallback: string }) {
  const [value] = useUrlState(param, fallback);
  return createElement("span", { "data-testid": "val" }, value);
}

it("updates useUrlState when UrlStateSync observes a searchParams change", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  history.replaceState(null, "", "/knowledge/dictionary?open=backend");
  try {
    await act(async () =>
      root.render(createElement("div", null, createElement(UrlStateSync), createElement(Probe, { param: "open", fallback: "" }))),
    );
    expect(container.textContent).toBe("backend");

    mockSearch = "";
    history.replaceState(null, "", "/knowledge/dictionary");
    await act(async () =>
      root.render(createElement("div", null, createElement(UrlStateSync), createElement(Probe, { param: "open", fallback: "" }))),
    );
    expect(container.textContent).toBe("");

    mockSearch = "open=frontend";
    history.replaceState(null, "", "/knowledge/dictionary?open=frontend");
    await act(async () =>
      root.render(createElement("div", null, createElement(UrlStateSync), createElement(Probe, { param: "open", fallback: "" }))),
    );
    expect(container.textContent).toBe("frontend");
  } finally {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  }
});

it.each([undefined, "pushState"] as const)("records history with %s", (mode) => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const container = document.createElement("div");
  const root = createRoot(container);
  function Filter() {
    const [value, set] = useUrlState("tag", "", mode);
    return createElement("button", { onClick: () => set("test") }, value);
  }
  history.replaceState(null, "", "/blog?utm=x#a");
  const length = history.length;
  try {
    act(() => root.render(createElement(Filter)));
    act(() => container.querySelector("button")!.click());
    expect(container.textContent).toBe("test");
    expect(location.search + location.hash).toBe("?utm=x&tag=test#a");
    expect(history.length).toBe(length + (mode ? 1 : 0));
  } finally {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  }
});
