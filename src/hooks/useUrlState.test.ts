// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import useUrlState from "./useUrlState";

function Probe({ param, fallback }: { param: string; fallback: string }) {
  const [value] = useUrlState(param, fallback);
  return createElement("span", { "data-testid": "val" }, value);
}

it("updates state when history.pushState or replaceState changes the URL externally", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  history.replaceState(null, "", "/knowledge/dictionary?open=backend");
  try {
    await act(async () => root.render(createElement(Probe, { param: "open", fallback: "" })));
    expect(container.textContent).toBe("backend");

    await act(async () => {
      window.history.pushState(null, "", "/knowledge/dictionary");
      await Promise.resolve();
    });
    expect(container.textContent).toBe("");

    await act(async () => {
      window.history.replaceState(null, "", "/knowledge/dictionary?open=frontend");
      await Promise.resolve();
    });
    expect(container.textContent).toBe("frontend");
  } finally {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  }
});
